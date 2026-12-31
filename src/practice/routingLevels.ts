import {
  commands,
  connect,
  demo,
  draft,
  empty,
  execute,
  host,
  server,
  testLink,
  type Network,
} from "./routing.ts";

type Action =
  keyof ReturnType<typeof commands> | "IKE only" | "Wrong ID" | "Wrong IP";
type Fault = [number, "a" | "b", Action];
type Level = {
  title: string;
  goal: string;
  setup: "web" | "files" | "database" | "cluster";
  faults: Fault[];
  startup?: boolean;
};

export const levels: Level[] = [
  {
    title: "First connection",
    goal: "Gateway and Blue have a tunnel profile. Start the tunnel so Gateway can reach Blue.",
    setup: "web",
    faults: [[0, "a", "Terminate"]],
  },
  {
    title: "A sleeping interface",
    goal: "The tunnel is active but Blue’s interface is down. Bring it up and test the connection.",
    setup: "web",
    faults: [[0, "b", "Bring down"]],
  },
  {
    title: "Lost route",
    goal: "Blue sends database traffic through the default gateway. Restore its private route to Records.",
    setup: "database",
    faults: [[0, "a", "Remove route"]],
  },
  {
    title: "No reply",
    goal: "Requests reach Blue, but replies go the wrong way. Fix the return path to Gateway.",
    setup: "web",
    faults: [[0, "b", "Remove route"]],
  },
  {
    title: "Closed port",
    goal: "Blue can ping Files, but the MinIO port refuses connections. Get the service running.",
    setup: "files",
    faults: [[0, "b", "Stop service"]],
  },
  {
    title: "Ping works, TCP fails",
    goal: "The database is running. Allow Blue to reach its TCP port through the tunnel.",
    setup: "database",
    faults: [[0, "b", "Drop TCP"]],
  },
  {
    title: "Missing address",
    goal: "Blue lost its local address and route. Restore both so it can reach Files.",
    setup: "files",
    faults: [[0, "a", "Remove address"]],
  },
  {
    title: "IKE only",
    goal: "The peers agreed on IKE but have no data tunnel. Install the child association for Records.",
    setup: "database",
    faults: [[0, "a", "IKE only"]],
  },
  {
    title: "Wrong private IP",
    goal: "Files has the wrong address on its interface. Match its tunnel profile and repair the route back to Blue.",
    setup: "files",
    faults: [[0, "b", "Wrong IP"]],
  },
  {
    title: "ID mismatch",
    goal: "Gateway has the wrong XFRM ID. Rebuild its interface with the ID in the policy and restore traffic.",
    setup: "web",
    faults: [[0, "a", "Wrong ID"]],
  },
  {
    title: "Missing device",
    goal: "Records lost the whole tunnel interface. Restore the device, address and route on Records.",
    setup: "database",
    faults: [[0, "b", "Delete interface"]],
  },
  {
    title: "Shared database",
    goal: "Blue can use Records, but Green cannot. Restore Green’s access without breaking Blue’s connection.",
    setup: "cluster",
    faults: [[3, "b", "Drop TCP"]],
  },
  {
    title: "Hidden failover",
    goal: "Gateway still returns 200 through Green. Repair both broken links on Blue’s path so either application can serve requests.",
    setup: "cluster",
    faults: [
      [0, "b", "Remove route"],
      [2, "a", "Bring down"],
    ],
  },
  {
    title: "After a reboot",
    goal: "Repair Blue’s database route. On Blue, save the working startup configuration with lab save. The check also tests a simulated reboot.",
    setup: "database",
    faults: [
      [0, "a", "Remove route"],
      [0, "a", "Save startup"],
    ],
    startup: true,
  },
  {
    title: "Full recovery",
    goal: "Restore both applications and their shared database. Check all four tunnels, even after the first request succeeds.",
    setup: "cluster",
    faults: [
      [0, "a", "Terminate"],
      [1, "b", "Bring down"],
      [2, "b", "Delete interface"],
      [3, "a", "Remove route"],
      [3, "b", "Stop service"],
    ],
  },
];

function baseline(level: Level) {
  if (level.setup === "cluster") {
    const n = demo();
    const t = n.links[0];
    execute(n, t.b.host, commands(n, t, t.b.host)["Repair route"]);
    return n;
  }
  const n = empty();
  const app = server("Blue", "Application");
  if (level.setup === "web")
    n.hosts.push(server("Gateway", "Load balancer"), app);
  else
    n.hosts.push(
      app,
      level.setup === "files"
        ? server("Files", "MinIO")
        : server("Records", "Database"),
    );
  connect(n, draft(n, n.hosts[0].name, n.hosts[1].name));
  return n;
}

export function scenario(level: Level) {
  const n = baseline(level);
  for (const [i, side, action] of level.faults) {
    const t = n.links[i],
      end = t[side],
      name = end.host;
    const cmds = commands(n, t, name);
    if (action === "IKE only") {
      execute(n, name, cmds.Terminate);
      execute(n, name, "swanctl --initiate --ike " + t.name);
    } else if (action === "Wrong ID") host(n, name).devices[end.dev].id = 909;
    else if (action === "Wrong IP")
      execute(n, name, "ip addr replace 192.0.2.90/32 dev " + end.dev);
    else execute(n, name, cmds[action]);
  }
  return n;
}

// Probe a copy so grading never changes the user's counters or startup state.
export function checkLevel(level: Level, network: Network) {
  const n = structuredClone(network),
    expected = baseline(level);
  const failures: string[] = [];
  for (const h of expected.hosts) {
    const actual = n.hosts.find((x) => x.name === h.name);
    if (
      !actual ||
      actual.role !== h.role ||
      actual.port !== h.port ||
      !actual.running
    )
      failures.push(
        "Restore " +
          h.name +
          " with its original service on port " +
          h.port +
          ".",
      );
  }
  for (const link of expected.links) {
    const t = n.links.find((x) => x.name === link.name);
    const pair = link.a.host + " → " + link.b.host;
    if (
      !t ||
      !(["a", "b"] as const).every((side) => {
        const e = t[side],
          p = link[side];
        return (
          e.host === p.host && e.ip === p.ip && e.id === p.id && e.dev === p.dev
        );
      })
    ) {
      failures.push(
        "Restore the original " + pair + " tunnel or restart the level.",
      );
      continue;
    }
    const port = host(expected, t.b.host).port;
    const result = testLink(n, t, t.a.host, port);
    if (result !== "Connected") failures.push(pair + " · " + result);
    else if (level.startup) {
      execute(n, t.a.host, "lab reboot");
      execute(n, t.a.host, commands(n, t, t.a.host).Initiate);
      if (testLink(n, t, t.a.host, port) !== "Connected")
        failures.push(
          "The route disappears after reboot. Run lab save on Blue.",
        );
    }
  }
  return failures;
}
