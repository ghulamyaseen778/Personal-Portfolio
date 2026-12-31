// A small, deterministic /32 routing model. No host calls or shell evaluation.
export const ports = {
  "Load balancer": 443,
  Application: 8080,
  Database: 5432,
  MinIO: 9000,
  Other: 8000,
};
export type Role = keyof typeof ports;
export type Device = {
  id: number;
  up: boolean;
  ip: string;
  mtu: number;
  routes: Record<string, string>;
};
export type Host = {
  name: string;
  role: Role;
  port: number;
  running: boolean;
  devices: Record<string, Device>;
  startup: Record<string, Device>;
  blocked: string[];
};
export type End = {
  host: string;
  ip: string;
  dev: string;
  id: number;
  sent: number;
};
export type Tunnel = {
  name: string;
  a: End;
  b: End;
  ike: boolean;
  child: boolean;
  generation: number;
  capture: string[];
};
export type Network = { hosts: Host[]; links: Tunnel[] };
export const empty = (): Network => ({ hosts: [], links: [] });
export const server = (name: string, role: Role, port = ports[role]): Host => ({
  name,
  role,
  port,
  running: true,
  devices: {},
  startup: {},
  blocked: [],
});
export function host(net: Network, name: string) {
  const h = net.hosts.find((h) => h.name === name);
  if (!h) throw Error("Unknown server");
  return h;
}
export const links = (net: Network, name: string) =>
  net.links.filter((t) => t.a.host === name || t.b.host === name);
export const ends = (t: Tunnel, name: string) =>
  t.a.host === name ? [t.a, t.b] : [t.b, t.a];
const validName = (s: string) =>
  /^[A-Za-z][\w.-]{0,28}$/.test(s) && !(s in Object.prototype);
export function checkServer(net: Network, h: Host, old = "") {
  if (!validName(h.name))
    return "Start with a letter. Use up to 29 letters, digits, dots, underscores or hyphens.";
  if (
    net.hosts.some(
      (x) => x.name !== old && x.name.toLowerCase() === h.name.toLowerCase(),
    )
  )
    return "That server already exists. Use Connect to add another tunnel to it.";
  if (!Number.isInteger(h.port) || h.port < 1 || h.port > 65535)
    return "Choose a TCP port between 1 and 65535.";
  return "";
}
const validIP = (ip: string) => {
  const p = ip.split(".");
  return (
    p.length === 4 &&
    Number(p[0]) > 0 &&
    Number(p[0]) < 224 &&
    p[0] !== "127" &&
    p.every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && Number(x) < 256)
  );
};
const validID = (id: number) =>
  Number.isInteger(id) && id > 0 && id <= 4294967295;
const validDev = (dev: string) =>
  validName(dev) && dev.length <= 15 && !["eth0", "lo"].includes(dev);
export function draft(net: Network, from: string, to: string): Tunnel {
  let n = 1;
  const all = net.links.flatMap((t) => [t.a, t.b]);
  const prefix = () => "10.80." + Math.floor(n / 64) + ".";
  const addr = (i: number) => prefix() + ((n % 64) * 4 + i);
  while (
    net.links.some((t) => t.name === "link" + n) ||
    all.some((e) => e.ip === addr(1) || e.ip === addr(2))
  )
    n++;
  function end(name: string, i: number) {
    let id = 100 + n;
    const devices = net.hosts.find((h) => h.name === name)?.devices || {};
    while (
      all.some(
        (e) => e.host === name && (e.id === id || e.dev === "ipsec" + id),
      ) ||
      Object.values(devices).some((d) => d.id === id) ||
      devices["ipsec" + id]
    )
      id++;
    return { host: name, ip: addr(i), dev: "ipsec" + id, id, sent: 0 };
  }
  return {
    name: "link" + n,
    a: end(from, 1),
    b: end(to, 2),
    ike: false,
    child: false,
    generation: 0,
    capture: [],
  };
}
export function checkLink(net: Network, t: Tunnel) {
  if (!validName(t.name) || net.links.some((x) => x.name === t.name))
    return "Use a unique tunnel name starting with a letter.";
  if (
    t.a.host === t.b.host ||
    [t.a, t.b].some((e) => !net.hosts.some((h) => h.name === e.host))
  )
    return "Choose two different servers.";
  if (t.a.ip === t.b.ip) return "Use a different address for each end.";
  for (const e of [t.a, t.b]) {
    const devices = host(net, e.host).devices;
    const all = net.links.flatMap((x) => [x.a, x.b]);
    if (
      !validIP(e.ip) ||
      all.some((x) => x.ip === e.ip) ||
      net.hosts.some((h) => Object.values(h.devices).some((d) => d.ip === e.ip))
    )
      return e.host + " needs a unique IPv4 address without /32.";
    if (
      !validDev(e.dev) ||
      devices[e.dev] ||
      all.some((x) => x.host === e.host && x.dev === e.dev)
    )
      return e.host + " needs an unused interface name (1–15 characters).";
    if (
      !validID(e.id) ||
      Object.values(devices).some((d) => d.id === e.id) ||
      all.some((x) => x.host === e.host && x.id === e.id)
    )
      return e.host + " needs an unused interface ID from 1 to 4294967295.";
  }
  return "";
}
function negotiate(t: Tunnel, child = true) {
  t.ike = true;
  t.child = child;
  t.generation++;
  t.a.sent = t.b.sent = 0;
  t.capture = [];
}
export function connect(
  net: Network,
  t: Tunnel,
  configure = true,
  initiate = true,
) {
  const error = checkLink(net, t);
  if (error) throw Error(error);
  net.links.push(t);
  if (configure)
    for (const [e, r] of [
      [t.a, t.b],
      [t.b, t.a],
    ]) {
      const h = host(net, e.host);
      h.devices[e.dev] = {
        id: e.id,
        ip: e.ip,
        mtu: 1400,
        up: true,
        routes: { [r.ip]: e.ip },
      };
      h.startup[e.dev] = structuredClone(h.devices[e.dev]);
    }
  if (initiate) negotiate(t);
}
export function disconnect(net: Network, t: Tunnel) {
  for (const e of [t.a, t.b]) {
    const h = host(net, e.host);
    delete h.devices[e.dev];
    delete h.startup[e.dev];
    h.blocked = h.blocked.filter((key) => !key.startsWith(e.dev + " "));
  }
  net.links = net.links.filter((x) => x.name !== t.name);
}
export function demo() {
  const net = empty();
  net.hosts.push(
    server("Gateway", "Load balancer"),
    server("Blue", "Application"),
    server("Green", "Application"),
    server("Records", "Database"),
  );
  for (const app of ["Blue", "Green"]) connect(net, draft(net, "Gateway", app));
  for (const app of ["Blue", "Green"]) connect(net, draft(net, app, "Records"));
  const { a, b } = net.links[0];
  delete host(net, b.host).devices[b.dev].routes[a.ip];
  return net;
}
// Request direction is independent of which endpoint initiated IKE.
export function clientFirst(net: Network, t: Tunnel) {
  const a = host(net, t.a.host).role,
    b = host(net, t.b.host).role;
  return b === "Load balancer" ||
    (a !== "Load balancer" && a !== "Application" && b === "Application")
    ? [t.b, t.a]
    : [t.a, t.b];
}
const key = (e: End, r: End, port: number) =>
  [e.dev, r.ip, e.ip, port].join(" ");
export function issue(net: Network, e: End, r: End) {
  const d = host(net, e.host).devices[e.dev];
  if (!d) return "missing interface";
  if (d.id !== e.id) return "wrong interface ID";
  if (!d.up) return "interface down";
  if (d.ip !== e.ip) return "missing or incorrect address";
  if (d.routes[r.ip] !== e.ip) return "missing route";
  return "";
}
export function health(net: Network, t: Tunnel) {
  if (!t.child) return t.ike ? "IKE only" : "Down";
  if (issue(net, t.a, t.b) || issue(net, t.b, t.a)) return "Path fault";
  const [client, service] = clientFirst(net, t);
  const h = host(net, service.host);
  if (h.blocked.includes(key(service, client, h.port))) return "Filtered";
  return h.running ? "Ready" : "Stopped";
}
export function testLink(
  net: Network,
  t: Tunnel,
  name: string,
  port = 0,
  count = 1,
) {
  const [e, r] = ends(t, name);
  const target = host(net, r.host);
  const proto = port ? "TCP " + port : "ICMP";
  const timeout = port ? "Connection timed out" : "100% packet loss";
  const report = (out: string, back = "") => {
    t.capture = [
      e.ip + " > " + r.ip + " " + proto + " " + out,
      ...(back ? [r.ip + " > " + e.ip + " " + proto + " " + back] : []),
    ];
  };
  t.capture = [];
  if (!t.child || issue(net, e, r)) return timeout;
  e.sent += count;
  const problem = issue(net, r, e);
  if (problem && problem !== "missing route") return timeout;
  report(port ? "SYN" : "echo request");
  if (problem || target.blocked.includes(key(r, e, port))) return timeout;
  r.sent += count;
  const open = target.running && target.port === port;
  report(
    port ? "SYN" : "echo request",
    port ? (open ? "SYN-ACK" : "RST") : "echo reply",
  );
  return port
    ? open
      ? "Connected"
      : "Connection refused"
    : count + " transmitted, " + count + " received, 0% packet loss";
}
export function request(net: Network, gateway: string) {
  if (!host(net, gateway).running)
    return gateway + " · Load balancer service is stopped";
  const log: string[] = [];
  const outbound = (name: string) =>
    net.links.filter((t) => clientFirst(net, t)[0].host === name);
  for (const t of outbound(gateway)) {
    const app = clientFirst(net, t)[1].host;
    if (host(net, app).role !== "Application") continue;
    let ok = true;
    for (const x of [t, ...outbound(app)]) {
      const [client, target] = clientFirst(net, x);
      const result = testLink(net, x, client.host, host(net, target.host).port);
      log.push(client.host + " → " + target.host + " · " + result);
      if (result !== "Connected") {
        ok = false;
        break;
      }
    }
    if (ok) return [...log, "200 OK via " + app].join("\n");
  }
  return [
    ...log,
    log.length
      ? "503 · No healthy application"
      : "Connect an application to this load balancer.",
  ].join("\n");
}
export function commands(net: Network, t: Tunnel, name: string) {
  const [e, r] = ends(t, name);
  const port = host(net, r.host).port;
  const d = host(net, name).devices[e.dev];
  const rule =
    " in on " +
    e.dev +
    " from " +
    r.ip +
    " to " +
    e.ip +
    " port " +
    host(net, name).port +
    " proto tcp";
  return {
    "Show tunnels": "swanctl --list-sas",
    Connections: "swanctl --list-conns",
    Initiate: "swanctl --initiate --child " + t.name + "-net",
    Terminate: "swanctl --terminate --ike " + t.name,
    Rekey: "swanctl --rekey --child " + t.name + "-net",
    Interfaces: "ip -d link show type xfrm",
    Addresses: "ip -br addr",
    Policies: "ip xfrm policy",
    Rules: "ip rule show",
    "Exact route": "ip route show table main exact " + r.ip + "/32",
    Routes: "ip route show table all",
    Lookup: "ip route get " + r.ip,
    "Delete interface": "ip link del " + e.dev,
    "Add interface": "ip link add " + e.dev + " type xfrm if_id " + e.id,
    "Assign address": "ip addr add " + e.ip + "/32 dev " + e.dev,
    "Set MTU": "ip link set dev " + e.dev + " mtu 1400",
    "Bring up": "ip link set dev " + e.dev + " up",
    "Remove route": "ip route del " + r.ip + "/32 dev " + e.dev,
    "Repair route":
      "ip route replace " + r.ip + "/32 dev " + e.dev + " src " + e.ip,
    Ping: "ping -c 3 " + r.ip,
    TCP: "nc -zv -w 5 " + r.ip + " " + port,
    HTTP: "curl --max-time 5 -i http://" + r.ip + ":" + port + "/health",
    Listeners: "ss -lntp",
    Firewall: "ufw status numbered",
    "Allow TCP": "ufw allow" + rule,
    "Drop TCP": "ufw deny" + rule,
    Capture:
      "tcpdump -ni " +
      e.dev +
      " -c 6 'host " +
      r.ip +
      " and tcp port " +
      port +
      "'",
    "Stop service": "systemctl stop service",
    "Start service": "systemctl start service",
    "Save startup": "lab save",
    Reboot: "lab reboot",
    "Bring down": "ip link set dev " + e.dev + " down",
    "Remove address": "ip addr del " + (d?.ip || e.ip) + "/32 dev " + e.dev,
  };
}
export function hint(net: Network, t: Tunnel, name: string) {
  const [local, peer] = ends(t, name);
  for (const [e, r] of [
    [local, peer],
    [peer, local],
  ]) {
    const h = host(net, e.host),
      d = h.devices[e.dev],
      c = commands(net, t, e.host);
    const step = (why: string, cmd: string) => ({ name: e.host, why, cmd });
    if (!t.child)
      return step("The tunnel needs an installed CHILD_SA.", c.Initiate);
    if (!d) {
      const other = Object.keys(h.devices).find(
        (dev) => h.devices[dev].id === e.id,
      );
      if (other)
        return step(
          "The interface ID is already attached to " +
            other +
            ". Check that device before removing it.",
          "ip -d link show dev " + other,
        );
      return step(
        "Create the XFRM device with the configured ID.",
        c["Add interface"],
      );
    }
    if (d.id !== e.id)
      return step(
        "The interface ID differs from the policy. Remove the incorrect device first.",
        c["Delete interface"],
      );
    if (d.ip !== e.ip)
      return d.ip
        ? step("Remove the incorrect address.", c["Remove address"])
        : step("Assign this server’s own address.", c["Assign address"]);
    if (!d.up) return step("Bring the device up.", c["Bring up"]);
    if (!d.routes[r.ip])
      return step(
        "Route to " + r.host + " using the source owned by " + e.host + ".",
        c["Repair route"],
      );
    if (h.blocked.includes(key(e, r, h.port)))
      return step(
        "Allow inbound service traffic from " + r.host + ".",
        c["Allow TCP"],
      );
    if (!h.running)
      return step("Start the listener on " + h.name + ".", c["Start service"]);
  }
  return {
    name,
    why: "The path is configured. Test the service on " + peer.host + ".",
    cmd: commands(net, t, name).TCP,
  };
}

// Only parse the documented lab grammar. Never pass input to a shell or a network API.
export function execute(net: Network, name: string, input: string): string {
  const h = host(net, name),
    all = links(net, name);
  const cmd = input
    .trim()
    .replace(/^sudo\s+/, "")
    .replace(/\s+2>\/dev\/null$/, "")
    .replace(/\s+/g, " ");
  const parts = cmd.split(" ");
  const last = parts.at(-1)!;
  const after = (flag: string) =>
    parts.includes(flag) ? parts[parts.indexOf(flag) + 1] : "";
  const devices = Object.entries(h.devices);
  const device = (dev: string) =>
    Object.hasOwn(h.devices, dev) ? h.devices[dev] : undefined;
  const find = (ip: string) => all.find((t) => ends(t, name)[1].ip === ip);
  const route = (dev: string, ip: string, src: string) =>
    ip + " dev " + dev + " src " + src;
  const routes = devices.flatMap(([dev, d]) =>
    Object.entries(d.routes).map(
      ([ip, src]) => route(dev, ip, src) + (d.up ? "" : " linkdown"),
    ),
  );
  const noDevice = "Cannot find device on " + name + ". Try ip -br addr.";
  const syntax =
    "Unsupported syntax. Type help or choose a command from the guide.";
  if (/^swanctl --list-(sas|conns) --ike [\w.-]+$/.test(cmd)) {
    const t = all.find((x) => x.name === last);
    if (!t) return "No matching connection";
    return execute({ ...net, links: [t] }, name, parts.slice(0, 2).join(" "));
  }
  if (/^ip (?:-d )?link show (?:dev )?[\w.-]+$/.test(cmd)) {
    const d = device(last);
    return d
      ? last +
          " " +
          (d.up ? "UP" : "DOWN") +
          " mtu " +
          d.mtu +
          " xfrm if_id 0x" +
          d.id.toString(16)
      : noDevice;
  }
  if (cmd === "help")
    return (
      "Simulated commands · select a link for exact examples\n" +
      "ip -br addr | ip -d link show type xfrm | ip rule show | ip xfrm policy\n" +
      "ip link add DEV type xfrm if_id ID | ip link set dev DEV up/down | ip link del DEV\n" +
      "ip addr add LOCAL/32 dev DEV | ip route get PEER | ip route show table all\n" +
      "ip route add/replace/del PEER/32 dev DEV src LOCAL\n" +
      "swanctl --list-conns / --list-sas / --initiate --child NAME / --terminate --ike NAME / --rekey --child NAME\n" +
      "ping -c 3 PEER | nc -zv -w 5 PEER PORT | ss -lntp | curl http://PEER:PORT/ | tcpdump -ni DEV\n" +
      "ufw status | systemctl status service | lab save | lab reboot | clear"
    );
  if (cmd === "lab save") {
    h.startup = structuredClone(h.devices);
    return "Saved interface and route snapshot for " + name + ".";
  }
  if (cmd === "lab reboot") {
    h.devices = structuredClone(h.startup);
    h.running = true;
    for (const t of all) {
      t.ike = t.child = false;
      t.capture = [];
    }
    return name + " restored its startup snapshot. Reinitiate its tunnels.";
  }
  if (cmd === "ip rule show")
    return "0: from all lookup local\n32766: from all lookup main\n32767: from all lookup default";
  if (/^ip (?:-br )?(?:a|addr|address)(?: show)?$/.test(cmd))
    return [
      "lo UP loopback",
      ...devices.map(
        ([dev, d]) =>
          dev +
          " " +
          (d.up ? "UP" : "DOWN") +
          " " +
          (d.ip ? d.ip + "/32" : "unassigned"),
      ),
    ].join("\n");
  if (/^ip (?:-d |-br )?link(?: show)?(?: type xfrm)?$/.test(cmd))
    return (
      devices
        .map(
          ([dev, d]) =>
            dev +
            " " +
            (d.up ? "UP" : "DOWN") +
            " mtu " +
            d.mtu +
            " xfrm if_id 0x" +
            d.id.toString(16) +
            " (" +
            d.id +
            ")",
        )
        .join("\n") || "No XFRM devices"
    );
  if (cmd === "ip xfrm state")
    return (
      all
        .filter((t) => t.child)
        .map((t) => {
          const [e, r] = ends(t, name);
          return (
            t.name +
            "-net #" +
            t.generation +
            " mode tunnel if_id 0x" +
            e.id.toString(16) +
            " · in " +
            r.sent +
            " packets · out " +
            e.sent +
            " packets"
          );
        })
        .join("\n") || "No installed states"
    );
  if (cmd === "ip xfrm policy")
    return (
      all
        .filter((t) => t.child)
        .map((t) => {
          const [e, r] = ends(t, name);
          return ["out", "in"]
            .map(
              (dir) =>
                "src " +
                (dir === "out" ? e.ip : r.ip) +
                "/32 dst " +
                (dir === "out" ? r.ip : e.ip) +
                "/32 dir " +
                dir +
                " if_id 0x" +
                e.id.toString(16) +
                " mode tunnel",
            )
            .join("\n");
        })
        .join("\n") || "No installed policies"
    );
  if (
    /^ip (route|r)( show| list)?( table (all|main))?( exact [\d.]+\/32)?$/.test(
      cmd,
    )
  ) {
    if (after("exact"))
      return (
        routes.find((x) => x.startsWith(last.split("/")[0] + " ")) ||
        "No matching route"
      );
    return [
      "default via gateway dev eth0",
      ...routes,
      ...(last === "all"
        ? devices
            .filter(([, d]) => d.ip)
            .map(([, d]) => "local " + d.ip + " dev lo table local")
        : []),
    ].join("\n");
  }
  let m = cmd.match(/^ip (?:route|r) get ([\d.]+)(?: from ([\d.]+))?$/);
  if (m) {
    const [, ip, src] = m;
    if (!validIP(ip)) return "Invalid destination";
    if (src && !devices.some(([, d]) => d.ip === src))
      return "Source address is not assigned here.";
    if (devices.some(([, d]) => d.ip === ip))
      return "local " + ip + " dev lo src " + ip;
    const match = devices.find(([, d]) => d.routes[ip]);
    return match
      ? route(match[0], ip, src || match[1].routes[ip]) +
          (match[1].up ? "" : " linkdown")
      : ip + " via default dev eth0";
  }
  m = cmd.match(
    /^ip link add (?:dev )?(\S+)(?: dev eth0)? type xfrm if_id (\S+)$/,
  );
  if (m) {
    const [, dev, raw] = m,
      id = Number(raw);
    if (!validDev(dev) || !validID(id) || !/^(?:\d+|0x[\da-f]+)$/i.test(raw))
      return "Invalid device name or interface ID";
    if (h.devices[dev] || devices.some(([, d]) => d.id === id))
      return "Device or interface ID already in use";
    h.devices[dev] = { id, up: false, ip: "", mtu: 1500, routes: {} };
    return dev + " created · DOWN";
  }
  m = cmd.match(
    /^ip link (del|delete|set) (?:dev )?(\S+)(?: (up|down|mtu \d+)(?: (up|down))?)?$/,
  );
  if (m) {
    const [, action, dev, option, state] = m,
      d = device(dev);
    if (!d) return noDevice;
    if (action !== "set") {
      if (option) return syntax;
      delete h.devices[dev];
      return dev + " deleted with its routes";
    }
    if (!option) return syntax;
    if (option.startsWith("mtu")) {
      const mtu = Number(option.slice(4));
      if (mtu < 68 || mtu > 65535) return "Invalid MTU";
      d.mtu = mtu;
    } else if (state) return syntax;
    if (state || !option.startsWith("mtu")) d.up = (state || option) === "up";
    return dev + " " + (d.up ? "UP" : "DOWN") + " mtu " + d.mtu;
  }
  m = cmd.match(
    /^ip (?:addr|address|a) (add|replace|del) ([\d.]+)(?:\/32)? dev (\S+)$/,
  );
  if (m) {
    const [, action, ip, dev] = m,
      d = device(dev);
    if (!d) return noDevice;
    if (action === "del") {
      if (d.ip !== ip) return "Address not assigned";
      d.ip = "";
      d.routes = {};
      return "Address removed";
    }
    if (
      !validIP(ip) ||
      net.hosts.some((x) =>
        Object.values(x.devices).some((y) => y !== d && y.ip === ip),
      )
    )
      return "Invalid or duplicate address";
    if (d.ip && action === "add")
      return "This lab supports one /32 per device. Use ip addr replace.";
    if (d.ip !== ip) d.routes = {};
    d.ip = ip;
    return dev + " " + ip + "/32";
  }
  m = cmd.match(
    /^ip (?:route|r) (replace|add|del|delete) ([\d.]+)(?:\/32)?(?: dev (\S+))?(?: src ([\d.]+))?$/,
  );
  if (m) {
    const [, action, ip, dev, src] = m;
    const old = devices.find(([, d]) => d.routes[ip]);
    if (action.startsWith("del")) {
      if (!old || (dev && old[0] !== dev) || (src && old[1].routes[ip] !== src))
        return "No matching route";
      delete old[1].routes[ip];
      return "Route removed";
    }
    const d = device(dev);
    if (!d) return noDevice;
    if (!validIP(ip) || devices.some(([, x]) => x.ip === ip))
      return "Choose the peer address as the destination.";
    if (!d.up) return "Device is down";
    if (!d.ip || (src && src !== d.ip))
      return (
        "Invalid source. Use the address owned by " + name + " on " + dev + "."
      );
    if (old && action === "add") return "Route exists. Use replace.";
    if (old) delete old[1].routes[ip];
    d.routes[ip] = d.ip;
    return route(dev, ip, d.ip);
  }
  if (
    [
      "swanctl --list-sas",
      "swanctl -l",
      "swanctl --list-conns",
      "ipsec statusall",
    ].includes(cmd)
  ) {
    const config = cmd.endsWith("conns");
    return (
      all
        .filter((t) => config || t.ike)
        .map((t) => {
          const [e, r] = ends(t, name);
          return (
            t.name +
            ": " +
            (config ? "CONFIGURED" : "ESTABLISHED") +
            " IKEv2 · " +
            r.host +
            "\n  local " +
            e.ip +
            "/32 remote " +
            r.ip +
            "/32\n  " +
            t.name +
            "-net · " +
            (config
              ? "configured"
              : t.child
                ? "INSTALLED #" + t.generation
                : "inactive") +
            " if_id 0x" +
            e.id.toString(16) +
            (config || !t.child
              ? ""
              : "\n  in " + r.sent + " packets · out " + e.sent + " packets")
          );
        })
        .join("\n") || (config ? "No configured tunnels" : "No active IKE SAs")
    );
  }
  m = cmd.match(/^swanctl --(initiate|terminate|rekey) --(child|ike) (\S+)$/);
  if (m) {
    const [, act, kind, value] = m,
      t = all.find(
        (x) => value === (kind === "child" ? x.name + "-net" : x.name),
      );
    if (!t) return "Unknown " + kind + " name. Run swanctl --list-conns.";
    const child = kind === "child",
      active = child ? t.child : t.ike;
    if (act === "initiate") {
      if (active) return value + " already active";
      negotiate(t, child);
      return child
        ? "IKE established · CHILD_SA installed"
        : "IKE established · initiate the child for data traffic";
    }
    if (!active) return "Association is inactive";
    if (act === "terminate") {
      t.child = false;
      if (!child) t.ike = false;
      t.capture = [];
      return value + " terminated";
    }
    if (child) negotiate(t);
    return value + " rekeyed";
  }
  if (["ss -lntp", "ss -ltnp", "ss -tlnp"].includes(cmd))
    return h.running
      ? "LISTEN 0 511 *:" + h.port + " " + h.role
      : "No service listener";
  m = cmd.match(/^systemctl (start|stop|restart|status) service$/);
  if (m) {
    if (m[1] !== "status") h.running = m[1] !== "stop";
    return h.name + " service · " + (h.running ? "active" : "inactive");
  }
  if (/^ufw status(?: numbered| verbose)?$/.test(cmd))
    return (
      "Active · simulated links allow TCP unless denied\n" +
      h.blocked.map((b, i) => "[" + (i + 1) + "] DENY " + b).join("\n")
    );
  m = cmd.match(
    /^ufw (allow|deny) in on (\S+) from ([\d.]+) to ([\d.]+) port (\d+) proto tcp$/,
  );
  if (m) {
    const [, act, dev, src, dst, p] = m,
      t = find(src);
    if (
      !t ||
      ends(t, name)[0].ip !== dst ||
      ends(t, name)[0].dev !== dev ||
      Number(p) < 1 ||
      Number(p) > 65535
    )
      return "Check receiving device, addresses and port.";
    const k = key(ends(t, name)[0], ends(t, name)[1], Number(p));
    h.blocked = h.blocked.filter((x) => x !== k);
    if (act === "deny") h.blocked.push(k);
    return "Updated ingress rule · " + act + " " + p;
  }
  if (cmd.startsWith("tcpdump ")) {
    const dev = after("-ni") || after("-i") || after("-nni");
    const t = all.find((x) => ends(x, name)[0].dev === dev);
    if (!t || !h.devices[dev]) return noDevice;
    const port = cmd.match(/port (\d+)/)?.[1],
      ip = cmd.match(/host ([\d.]+)/)?.[1];
    return (
      "Last simulated probe on " +
      dev +
      "\n" +
      (t.capture
        .filter(
          (line) =>
            (!port || line.includes("TCP " + port + " ")) &&
            (!ip || line.split(" ").includes(ip)),
        )
        .join("\n") || "No matching packets")
    );
  }
  if (["ping", "nc", "curl"].includes(parts[0])) {
    const url = last.match(/^http:\/\/([\d.]+|localhost)(?::(\d+))?(?:\/.*)?$/);
    const http = parts[0] === "curl",
      ping = parts[0] === "ping";
    if (http && !url) return syntax;
    const ip = http ? url![1] : ping ? last : parts.at(-2)!;
    const port = ping ? 0 : Number(http ? url![2] || 80 : last);
    const count = Number(after("-c") || 1);
    if (
      (!ping && (!Number.isInteger(port) || port < 1 || port > 65535)) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 100
    )
      return "Check port or count (1–100)";
    const self =
      ip === "localhost" ||
      ip === "127.0.0.1" ||
      devices.some(([, d]) => d.ip === ip);
    const t = find(ip);
    if (!self && !t) return "No simulated peer for " + ip;
    const target = self ? h : host(net, ends(t!, name)[1].host);
    const result = self
      ? ping
        ? "Local reply via lo"
        : h.port === port && h.running
          ? "Connected"
          : "Connection refused"
      : testLink(net, t!, name, port, count);
    if (http && result === "Connected")
      return target.role === "Database"
        ? "TCP connected · database protocol, no HTTP response"
        : "HTTP/1.1 200 OK · simulated service";
    return ip + (port ? ":" + port : "") + " · " + result;
  }
  return syntax;
}
