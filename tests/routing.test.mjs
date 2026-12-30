import test from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  draft,
  validate,
  endpoint,
  probe,
  request,
} from "../src/practice/routing.ts";

test("only the remote host needs the missing return route", () => {
  const [link] = demo().edges;
  assert.equal(endpoint(link, false).missing, false);
  const remote = endpoint(link, true);
  assert.equal(remote.missing, true);
  assert.equal(
    remote.replace,
    "ip route replace 192.0.2.1/32 dev ipsec1 src 192.0.2.2",
  );
  assert.match(remote.output, /eth0/);
  link.fault = "healthy";
  assert.match(endpoint(link, true).output, /ipsec1 src 192.0.2.2/);
});

test("service failures leave ICMP intact while path failures interrupt both", () => {
  const [link] = demo().edges;
  for (const fault of ["device", "reverse", "forward"]) {
    const result = probe({ ...link, fault });
    assert.equal(result.ping, false);
    assert.equal(result.tcp, "Timeout");
  }
  assert.equal(probe({ ...link, fault: "blocked" }).ping, true);
  assert.equal(probe({ ...link, fault: "blocked" }).tcp, "Timeout");
  assert.equal(probe({ ...link, fault: "stopped" }).tcp, "Refused");
});

test("failover includes the state of attached dependencies", () => {
  const net = demo();
  assert.equal(request(net).at(-1), "200 OK via Green");
  net.edges[3].fault = "blocked";
  assert.match(request(net).at(-1), /^503/);
  net.edges[0].fault = "healthy";
  assert.equal(request(net).at(-1), "200 OK via Blue");
  net.edges[2].fault = "stopped";
  assert.match(request(net).at(-1), /^503/);
});

test("custom links use independent endpoints and reject invalid changes", () => {
  const net = demo();
  const link = draft(net, 2, "Other");
  assert.equal(validate(net, link), "");
  for (const changes of [
    { local: link.remote },
    { remote: "192.0.2.1" },
    { remote: "999.1.1.2" },
    { port: 65536 },
    { port: 0 },
    { parent: 3 },
    { name: "blue" },
    { role: "Application" },
  ])
    assert.ok(validate(net, { ...link, ...changes }));
  assert.ok(validate(net, { ...net.edges[0], role: "Other" }));
  assert.equal(validate(net, net.edges[1]), "");
});
