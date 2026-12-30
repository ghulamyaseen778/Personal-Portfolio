export const ports = {
  Application: 8080,
  Database: 5432,
  MinIO: 9000,
  Other: 8000,
};
export type Role = keyof typeof ports;
export const faults = {
  healthy: "Healthy",
  forward: "Missing outbound route",
  reverse: "Missing return route",
  device: "Missing local interface",
  blocked: "Firewall drops TCP",
  stopped: "Service stopped",
};
export type Fault = keyof typeof faults;
// Each child owns one point-to-point link. Local is always the parent end.
export type Edge = {
  id: number;
  parent: number;
  name: string;
  role: Role;
  local: string;
  remote: string;
  port: number;
  fault: Fault;
};
export type Network = { root: string; edges: Edge[] };

export function draft(net: Network, parent: number, role: Role): Edge {
  const id = Math.max(0, ...net.edges.map((e) => e.id)) + 1;
  const used = new Set(net.edges.flatMap((e) => [e.local, e.remote]));
  let n = 1;
  while (used.has("192.0.2." + n) || used.has("192.0.2." + (n + 1))) n += 2;
  return {
    id,
    parent,
    name: role + " " + id,
    role,
    local: "192.0.2." + n,
    remote: "192.0.2." + (n + 1),
    port: ports[role],
    fault: "healthy",
  };
}

export function demo(): Network {
  const net: Network = { root: "Gateway", edges: [] };
  net.edges.push({
    ...draft(net, 0, "Application"),
    name: "Blue",
    fault: "reverse",
  });
  net.edges.push({ ...draft(net, 0, "Application"), name: "Green" });
  net.edges.push({ ...draft(net, 1, "Database"), name: "Records" });
  net.edges.push({ ...draft(net, 2, "MinIO"), name: "Files" });
  return net;
}

function unicast(ip: string) {
  const parts = ip.split(".");
  const first = Number(parts[0]);
  return (
    parts.length === 4 &&
    first > 0 &&
    first < 224 &&
    first !== 127 &&
    parts.every((s) => /^(0|[1-9]\d{0,2})$/.test(s) && Number(s) <= 255)
  );
}

export function validate(net: Network, e: Edge) {
  const others = net.edges.filter((x) => x.id !== e.id);
  if (
    !net.root ||
    !e.name ||
    [net.root, ...others.map((x) => x.name)].some(
      (n) => n.toLowerCase() === e.name.toLowerCase(),
    )
  )
    return "Give each server a unique name.";
  if (e.parent && e.role === "Application")
    return "Connect applications directly to the load balancer.";
  if (
    e.parent !== 0 &&
    !others.some((x) => x.id === e.parent && x.role === "Application")
  )
    return "Select a load balancer or application as the source.";
  if (
    e.parent === e.id ||
    (e.role !== "Application" && others.some((x) => x.parent === e.id))
  )
    return "Remove dependent servers before changing this role.";
  if (!unicast(e.local) || !unicast(e.remote))
    return "Enter two valid unicast IPv4 addresses without prefixes.";
  const ips = others.flatMap((x) => [x.local, x.remote]);
  if (e.local === e.remote || ips.includes(e.local) || ips.includes(e.remote))
    return "Each tunnel endpoint needs its own address.";
  if (!Number.isInteger(e.port) || e.port < 1 || e.port > 65535)
    return "Choose a port from 1 to 65535.";
  return "";
}

export function endpoint(e: Edge, reverse: boolean) {
  const [src, dst] = reverse ? [e.remote, e.local] : [e.local, e.remote];
  const dev = "ipsec" + e.id;
  const missing = e.fault === (reverse ? "reverse" : "forward");
  return {
    src,
    dst,
    dev,
    missing,
    lookup: "ip route get " + dst,
    replace: "ip route replace " + dst + "/32 dev " + dev + " src " + src,
    output:
      missing || (!reverse && e.fault === "device")
        ? dst + " via default dev eth0"
        : dst + " dev " + dev + " src " + src,
  };
}

export const diagnoses = {
  healthy:
    "The request and reply crossed the tunnel. The service accepted TCP.",
  forward: "The sender selected its default gateway. Inspect the local route.",
  reverse: "The request arrived. Inspect the route back on the remote server.",
  device:
    "The local XFRM interface is absent. Restore the interface and address before installing the route.",
  blocked:
    "ICMP returns, but TCP receives no reply. Check the receiver’s input rule for this port.",
  stopped:
    "The host returned a TCP reset. Check whether the service is listening on the private address.",
};

export function probe(e: Edge) {
  const ping = ["healthy", "stopped", "blocked"].includes(e.fault);
  const tcp =
    e.fault === "healthy"
      ? "Connected"
      : e.fault === "stopped"
        ? "Refused"
        : "Timeout";
  return { ping, tcp, message: diagnoses[e.fault] };
}

// Each attached service is required. Try eligible application branches in order.
export function request(net: Network) {
  const trace: string[] = [];
  for (const app of net.edges.filter(
    (e) => !e.parent && e.role === "Application",
  )) {
    const failed = [app, ...net.edges.filter((e) => e.parent === app.id)].find(
      (e) => e.fault !== "healthy",
    );
    if (!failed) return [...trace, "200 OK via " + app.name];
    trace.push(
      app.name +
        " → " +
        (failed === app ? "upstream" : failed.name) +
        " · " +
        probe(failed).tcp,
    );
  }
  return [
    ...trace,
    trace.length
      ? "503 · No healthy application"
      : "Add an application to the load balancer first.",
  ];
}
