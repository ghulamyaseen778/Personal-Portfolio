import test from "node:test";
import assert from "node:assert/strict";
import {
  empty,
  server,
  host,
  draft,
  connect,
  disconnect,
  links,
  demo,
  commands,
  execute,
  hint,
  checkLink,
  request,
  health,
} from "../src/practice/routing.ts";

function manual() {
  const net = empty();
  net.hosts.push(
    server("Client", "Application"),
    server("Storage", "Database", 27017),
  );
  const t = draft(net, "Client", "Storage");
  t.b.id = 77;
  t.b.dev = "ipsecStorage";
  connect(net, t, false, false);
  return {
    net,
    t,
    run: (name, cmd) => execute(net, name, cmd),
    cmd: (name) => commands(net, t, name),
  };
}
test("start a profile and manually build both interfaces, with independent IDs", () => {
  const { net, t, run, cmd } = manual();
  assert.match(run("Client", "swanctl --list-conns"), /link1-net/);
  assert.match(run("Client", "swanctl --list-sas"), /No active/);
  run("Client", "swanctl --initiate --ike link1");
  assert.equal(health(net, t), "IKE only");
  run("Storage", cmd("Storage").Initiate);
  assert.match(run("Storage", "ip xfrm policy"), /0x4d/);
  assert.equal(health(net, t), "Path fault");
  for (const name of ["Client", "Storage"]) {
    const c = cmd(name);
    for (const action of [
      "Add interface",
      "Assign address",
      "Set MTU",
      "Bring up",
      "Repair route",
    ])
      run(name, c[action]);
    assert.match(run(name, c.Interfaces), /UP mtu 1400/);
  }
  assert.equal(health(net, t), "Ready");
  assert.match(run("Client", cmd("Client").TCP), /27017 · Connected/);
  assert.match(
    run("Storage", cmd("Storage")["Show tunnels"]),
    /in 1 packets · out 1/,
  );
  assert.match(run("Client", cmd("Client").Capture), /SYN-ACK/);
  run("Storage", cmd("Storage").Rekey);
  assert.match(run("Client", "swanctl --list-sas"), /in 0 packets/);
  run("Client", cmd("Client").Terminate);
  assert.equal(health(net, t), "Down");
});
test("hints switch to the correct server and progress through a broken ID", () => {
  const { net, t, run, cmd } = manual();
  run("Client", cmd("Client").Initiate);
  run("Client", "ip link add ipsec101 type xfrm if_id 99");
  assert.equal(hint(net, t, "Client").cmd, "ip link del ipsec101");
  for (let i = 0; i < 9; i++) {
    const tip = hint(net, t, "Client");
    run(tip.name, tip.cmd);
  }
  assert.equal(health(net, t), "Ready");
  assert.match(run("Client", "ip route get " + t.a.ip), /dev lo/);
  assert.match(
    run("Client", "ip route get " + t.b.ip + " from " + t.a.ip),
    /dev ipsec101/,
  );
  assert.match(
    run(
      "Client",
      "ip route replace " + t.b.ip + "/32 dev ipsec101 src " + t.b.ip,
    ),
    /Invalid source/,
  );
});
test("one-way counters distinguish missing return route from a local failure", () => {
  const net = demo(),
    t = net.links[0];
  assert.match(
    execute(net, "Gateway", commands(net, t, "Gateway").Ping),
    /100% packet loss/,
  );
  assert.equal(t.a.sent, 3);
  assert.equal(t.b.sent, 0);
  const tip = hint(net, t, "Gateway");
  assert.equal(tip.name, "Blue");
  execute(net, tip.name, tip.cmd);
  assert.match(
    execute(net, "Gateway", commands(net, t, "Gateway").Ping),
    /3 received/,
  );
});
test("two application IP pairs share a database, while filtering one link only fails over", () => {
  const net = demo(),
    t = net.links[2];
  execute(net, "Blue", commands(net, net.links[0], "Blue")["Repair route"]);
  assert.equal(links(net, "Records").length, 2);
  assert.match(request(net, "Gateway"), /200 OK via Blue/);
  const c = commands(net, t, "Records");
  execute(net, "Records", c["Drop TCP"]);
  assert.match(
    execute(net, "Blue", commands(net, t, "Blue").Ping),
    /3 received/,
  );
  assert.match(request(net, "Gateway"), /200 OK via Green/);
  execute(net, "Records", c["Stop service"]);
  assert.match(request(net, "Gateway"), /503/);
  execute(net, "Records", c["Start service"]);
  execute(net, "Records", c["Allow TCP"]);
  assert.match(request(net, "Gateway"), /200 OK via Blue/);
  assert.match(execute(net, "Records", "swanctl --list-sas"), /link4-net/);
  disconnect(net, t);
  assert.equal(links(net, "Records").length, 1);
  assert.match(
    execute(net, "Green", commands(net, net.links[2], "Green").TCP),
    /Connected/,
  );
});
test("link validation enforces unique addresses and per-host interface IDs", () => {
  const net = demo();
  const t = draft(net, "Gateway", "Records");
  t.b.id = net.links[2].b.id;
  assert.match(checkLink(net, t), /interface ID/);
  t.b.id = 900;
  t.b.ip = net.links[1].a.ip;
  assert.match(checkLink(net, t), /unique IPv4/);
  t.b.ip = "10.0.0.999";
  assert.match(checkLink(net, t), /IPv4/);
  t.b.ip = "10.0.0.1";
  assert.equal(checkLink(net, t), "");
  t.b.host = t.a.host;
  assert.match(checkLink(net, t), /different/);
});
test("startup snapshots survive a simulated reboot, runtime changes do not", () => {
  const net = demo(),
    t = net.links[1],
    name = "Green",
    c = commands(net, t, name);
  execute(net, name, c["Remove route"]);
  execute(net, name, c.Reboot);
  assert.equal(t.ike, false);
  execute(net, name, c.Initiate);
  assert.equal(health(net, t), "Ready");
  execute(net, name, c["Remove route"]);
  execute(net, name, c["Save startup"]);
  execute(net, name, c["Repair route"]);
  execute(net, name, c.Reboot);
  execute(net, name, c.Initiate);
  assert.equal(health(net, t), "Path fault");
});
test("unknown inputs cannot execute external commands or modify the network", () => {
  const net = demo(),
    before = structuredClone(net);
  for (const cmd of [
    "ip link del eth0",
    "ip route del default",
    "ping example.com",
    "curl https://example.com",
    "ip link add constructor type xfrm if_id 6",
    "sudo rm -rf /",
    "ip link set dev __proto__ up",
  ]) {
    execute(net, "Blue", cmd);
  }
  assert.deepEqual(net, before);
  assert.equal({}.up, undefined);
  assert.equal(host(net, "Records").role, "Database");
});

test("starting at the database still makes it a dependency of the app", () => {
  const net = empty();
  net.hosts.push(
    server("Front", "Load balancer"),
    server("App", "Application"),
    server("Shared", "Database"),
  );
  connect(net, draft(net, "App", "Front"));
  connect(net, draft(net, "Shared", "App"));
  assert.match(request(net, "Front"), /App → Shared · Connected/);
  execute(net, "Shared", "systemctl stop service");
  assert.match(request(net, "Front"), /503/);
});
test("article and terminal lookups respond to the current host", () => {
  const net = demo();
  const cmd = (x) => execute(net, "Gateway", x);
  assert.match(cmd("ip -d link show type xfrm"), /ipsec102/);
  assert.match(
    cmd("ip route show table main exact 10.80.0.5/32"),
    /No matching/,
  );
  assert.match(cmd("ip route show table main exact 10.80.0.6/32"), /ipsec101/);
  assert.match(cmd("swanctl --list-sas --ike link2"), /Green/);
  assert.match(
    cmd(
      'curl --max-time 5 -i -H "Host: example.test" http://10.80.0.10:8080/health',
    ),
    /200 OK/,
  );
  assert.match(cmd("ip xfrm state"), /out 1 packets/);
});

test("every generated guide command is recognized by the simulator", () => {
  const net = demo();
  for (const link of net.links)
    for (const name of [link.a.host, link.b.host]) {
      for (const [action, cmd] of Object.entries(commands(net, link, name))) {
        const copy = structuredClone(net);
        const result = execute(copy, name, cmd);
        assert.doesNotMatch(
          result,
          /Unsupported syntax|Unknown child|Unknown ike/,
          action + " " + cmd,
        );
      }
    }
});
