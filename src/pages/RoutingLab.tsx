import { levels, scenario, checkLevel } from "../practice/routingLevels";
import { useState, useRef } from "react";
import {
  FiServer,
  FiDatabase,
  FiHardDrive,
  FiGitBranch,
  FiPlus,
  FiPlay,
  FiTerminal,
  FiArrowRight,
  FiEdit2,
  FiLink,
  FiHelpCircle,
} from "react-icons/fi";
import {
  demo,
  empty,
  server,
  ports,
  checkServer,
  checkLink,
  connect,
  disconnect,
  draft,
  links,
  ends,
  clientFirst,
  host,
  health,
  issue,
  commands,
  execute,
  hint,
  request,
  type Host,
  type Role,
  type Network,
  type Tunnel,
  type End,
} from "../practice/routing";
import s from "./RoutingLab.module.css";

const icons = {
  "Load balancer": FiGitBranch,
  Application: FiServer,
  Database: FiDatabase,
  MinIO: FiHardDrive,
  Other: FiServer,
};
const storage = "portfolio-ipsec-v3";
function restore(): Network {
  try {
    const n = JSON.parse(localStorage.getItem(storage) || "null");
    if (
      n &&
      Array.isArray(n.hosts) &&
      Array.isArray(n.links) &&
      n.hosts.every(
        (h: Host) => Object.hasOwn(ports, h.role) && h.devices && h.startup,
      ) &&
      n.links.every((t: Tunnel) => host(n, t.a.host) && host(n, t.b.host))
    )
      return n;
  } catch {
    /* Storage is optional. */
  }
  return demo();
}
type Editor = { kind: "server" | "link"; original?: string };
type Save = (net: Network, name: string, link?: string) => void;
type FormProps = {
  net: Network;
  name: string;
  original?: string;
  save: Save;
  cancel: () => void;
};
function ServerForm({ net, original, save, cancel }: FormProps) {
  const [h, set] = useState(() =>
    original
      ? host(net, original)
      : server("", net.hosts.length ? "Application" : "Load balancer"),
  );
  const [error, report] = useState("");
  return (
    <form
      className={s.form}
      onSubmit={(ev) => {
        ev.preventDefault();
        const next = structuredClone(net);
        const reason = checkServer(next, h, original);
        if (reason) return report(reason);
        if (original) {
          Object.assign(host(next, original), h);
          for (const link of next.links)
            for (const e of [link.a, link.b])
              if (e.host === original) e.host = h.name;
        } else next.hosts.push(h);
        save(next, h.name);
      }}
    >
      <h3>{original ? "Edit server" : "Add server"}</h3>
      <p>
        Each server has one service. Assign its private IPs when you connect it
        to other servers.
      </p>
      <div className={s.fields}>
        <label>
          Role
          <select
            value={h.role}
            onChange={(e) => {
              const role = e.target.value as Role;
              set({ ...h, role, port: ports[role] });
            }}
          >
            {Object.keys(ports).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Server name
          <input
            required
            maxLength={29}
            placeholder="e.g. Atlas"
            value={h.name}
            onChange={(e) => set({ ...h, name: e.target.value.trim() })}
          />
        </label>
        <label>
          TCP port
          <input
            type="number"
            min="1"
            max="65535"
            required
            value={h.port || ""}
            onChange={(e) => set({ ...h, port: Number(e.target.value) })}
          />
        </label>
        <label>
          Service
          <select
            value={h.running ? "Running" : "Stopped"}
            onChange={(e) =>
              set({ ...h, running: e.target.value === "Running" })
            }
          >
            <option>Running</option>
            <option>Stopped</option>
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className={s.row}>
        <button className={s.primary}>
          {original ? "Save server" : "Create server"}
        </button>
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        {original && (
          <button
            type="button"
            className={s.danger}
            onClick={() => {
              if (
                !window.confirm("Remove " + original + " and all its tunnels?")
              )
                return;
              const next = structuredClone(net);
              for (const t of links(next, original)) disconnect(next, t);
              next.hosts = next.hosts.filter((x) => x.name !== original);
              save(next, next.hosts[0]?.name || "");
            }}
          >
            Delete server
          </button>
        )}
      </div>
    </form>
  );
}

function LinkForm({ net, name, original, save, cancel }: FormProps) {
  const existing = net.links.find((x) => x.name === original);
  const [t, set] = useState(
    () =>
      existing ||
      draft(net, name, net.hosts.find((h) => h.name !== name)!.name),
  );
  const [auto, configure] = useState(true),
    [start, initiate] = useState(true);
  const [error, report] = useState("");
  function endpoint(side: "a" | "b") {
    const e = t[side];
    function patch(value: Partial<End>) {
      set({ ...t, [side]: { ...e, ...value } });
      report("");
    }
    return (
      <fieldset>
        <legend>
          {side === "a" ? "Endpoint A" : "Endpoint B"} · {e.host}
        </legend>
        <label>
          Server
          <select
            value={e.host}
            onChange={(ev) => patch({ host: ev.target.value })}
          >
            {net.hosts.map((h) => (
              <option key={h.name} value={h.name}>
                {h.name} · {h.role}
              </option>
            ))}
          </select>
        </label>
        <label>
          {e.host} private IP
          <input
            required
            value={e.ip}
            onChange={(ev) => patch({ ip: ev.target.value.trim() })}
          />
        </label>
        <label>
          {e.host} interface
          <input
            required
            maxLength={15}
            value={e.dev}
            onChange={(ev) => patch({ dev: ev.target.value.trim() })}
          />
        </label>
        <label>
          {e.host} interface ID
          <input
            required
            type="number"
            min="1"
            max="4294967295"
            value={e.id || ""}
            onChange={(ev) => patch({ id: Number(ev.target.value) })}
          />
        </label>
      </fieldset>
    );
  }
  return (
    <form
      className={s.form}
      onSubmit={(ev) => {
        ev.preventDefault();
        const next = structuredClone(net);
        if (existing)
          disconnect(
            next,
            next.links.find((l) => l.name === original)!,
          );
        const message = checkLink(next, t);
        if (message) return report(message);
        const fresh = structuredClone(t);
        fresh.a.sent = fresh.b.sent = fresh.generation = 0;
        fresh.capture = [];
        fresh.ike = fresh.child = false;
        connect(next, fresh, auto, start);
        save(next, t.a.host, t.name);
      }}
    >
      <h3>{original ? "Reconfigure tunnel" : "Connect existing servers"}</h3>
      <p>
        Choose the same database for each application. Each connection needs a
        fresh pair of private IPs. Interface IDs must be unique on each server
        and can differ across the link.
      </p>
      <label>
        Tunnel name
        <input
          required
          maxLength={29}
          value={t.name}
          onChange={(e) => set({ ...t, name: e.target.value.trim() })}
        />
      </label>
      <div className={s.fields}>
        {endpoint("a")}
        {endpoint("b")}
      </div>
      <p>
        On {t.a.host}, local is {t.a.ip} and remote is {t.b.ip}. On {t.b.host},
        local is {t.b.ip} and remote is {t.a.ip}.
      </p>
      <label className={s.check}>
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => configure(e.target.checked)}
        />
        Create both interfaces, addresses and routes at startup
      </label>
      <label className={s.check}>
        <input
          type="checkbox"
          checked={start}
          onChange={(e) => initiate(e.target.checked)}
        />
        Initiate tunnel now
      </label>
      {!auto && (
        <p>
          Manual mode creates only the connection profile. Use the terminal on
          both servers to configure the devices.
        </p>
      )}
      {existing && (
        <p>
          Saving recreates this link and resets its devices, rules and counters.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className={s.row}>
        <button className={s.primary}>
          {existing ? "Rebuild tunnel" : "Create tunnel"}
        </button>
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        {existing && (
          <button
            className={s.danger}
            type="button"
            onClick={() => {
              if (!window.confirm("Remove this tunnel and both devices?"))
                return;
              const next = structuredClone(net);
              disconnect(
                next,
                next.links.find((x) => x.name === original)!,
              );
              save(next, name);
            }}
          >
            Remove tunnel
          </button>
        )}
      </div>
    </form>
  );
}

const groups = {
  Inspect: [
    "Show tunnels",
    "Connections",
    "Interfaces",
    "Addresses",
    "Policies",
    "Rules",
    "Routes",
    "Exact route",
    "Lookup",
    "Listeners",
    "Firewall",
    "Capture",
  ],
  Tunnel: ["Initiate", "Terminate", "Rekey"],
  Interface: [
    "Add interface",
    "Assign address",
    "Set MTU",
    "Bring up",
    "Bring down",
    "Remove address",
    "Delete interface",
  ],
  Route: ["Lookup", "Repair route", "Remove route"],
  Test: [
    "Ping",
    "TCP",
    "HTTP",
    "Drop TCP",
    "Allow TCP",
    "Stop service",
    "Start service",
  ],
  Startup: ["Save startup", "Reboot"],
} as const;
type Group = keyof typeof groups;
const notes: Record<Group, string> = {
  Inspect:
    "Lists show the selected host. Capture replays its last matching link probe.",
  Tunnel:
    "Initiate installs a child association. Rekey resets its packet counters and keeps routes.",
  Interface:
    "An interface ID belongs to one host. Match the configured policy on that side.",
  Route:
    "Use the other server’s private IP as the destination and your own IP as src.",
  Test: "Firewall rules apply to incoming TCP on this link. Stopping a service affects every client of this server.",
  Startup:
    "Lab commands only. Save snapshots this host’s devices and routes. Reboot restores them and disconnects its tunnels. Initiate each tunnel again.",
};
type Entry = { name: string; cmd: string; result: string };
const progressKey = "ipsec-levels-v1";
function readProgress(): number[] {
  try {
    const ids = JSON.parse(localStorage.getItem(progressKey) || "[]");
    if (Array.isArray(ids))
      return levels.flatMap((_, i) => (ids.includes(i) ? [i] : []));
  } catch {
    /* Session-only progress. */
  }
  return [];
}

export default function RoutingLab() {
  const [active, setActive] = useState<number | null>(null);
  const [done, mark] = useState(readProgress);
  const [feedback, report] = useState<string[] | null>(null);
  const [expanded, expand] = useState(true);
  const free = useRef<Network | null>(null);
  const level = active === null ? null : levels[active];
  const [net, set] = useState(restore);
  const [name, select] = useState(net.hosts[0]?.name || "");
  const [link, pick] = useState("");
  const [editor, edit] = useState<Editor | null>(null);
  const [log, write] = useState<Entry[]>([]);
  const [input, type] = useState("");
  const [group, tab] = useState<Group>("Inspect");
  const [tips, toggle] = useState(false);
  const [saved, persist] = useState(true);
  const [trace, show] = useState("");
  const [historyIndex, index] = useState(0);
  const work = useRef<HTMLDivElement>(null);
  function reveal() {
    if (window.matchMedia("(max-width:880px)").matches)
      requestAnimationFrame(() =>
        work.current?.scrollIntoView({ block: "start" }),
      );
  }
  function openForm(mode: Editor) {
    edit(mode);
    reveal();
  }
  const consoleRef = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const current = net.hosts.find((h) => h.name === name);
  const connected = links(net, name);
  const t = connected.find((l) => l.name === link) || connected[0];
  const [local, remote] = t ? ends(t, name) : [];
  const guide = t ? commands(net, t, name) : null;
  const tip = t && hint(net, t, name);
  const gateway =
    current?.role === "Load balancer"
      ? current
      : net.hosts.find((h) => h.role === "Load balancer");
  function store(next: Network) {
    set(next);
    show("");
    report(null);
    if (level) return;
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      persist(true);
    } catch {
      persist(false);
    }
  }
  function choose(who: string, id = "") {
    select(who);
    pick(id);
    edit(null);
    type("");
    index(0);
  }
  function save(next: Network, who: string, id = "") {
    store(next);
    choose(who, id);
    write([]);
  }
  function switchLab(i: number | null) {
    if (active === null) free.current = net;
    const entry = i === null ? null : levels[i];
    const next = entry ? scenario(entry) : free.current || restore();
    const target = entry ? next.links[entry.faults[0][0]] : null;
    setActive(i);
    set(next);
    choose(target?.a.host || next.hosts[0]?.name || "", target?.name);
    write([]);
    show("");
    report(null);
    toggle(false);
    tab("Inspect");
    expand(i === null);
  }
  function grade() {
    if (!level || active === null) return;
    const errors = checkLevel(level, net);
    report(errors);
    if (errors.length || done.includes(active)) return;
    const completed = [...done, active];
    mark(completed);
    try {
      localStorage.setItem(progressKey, JSON.stringify(completed));
    } catch {
      persist(false);
    }
  }
  function reset(blank: boolean) {
    if (
      !window.confirm(
        "Replace your free-build network? Your completed levels will be kept.",
      )
    )
      return;
    const next = blank ? empty() : demo();
    setActive(null);
    free.current = null;
    set(next);
    choose(next.hosts[0]?.name || "");
    write([]);
    show("");
    report(null);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      persist(true);
    } catch {
      persist(false);
    }
    expand(false);
    toggle(false);
    tab("Inspect");
    if (blank) openForm({ kind: "server" });
  }
  function insert(text: string) {
    type(text);
    index(0);
    field.current?.focus();
  }
  function run(text: string, who = name) {
    if (!text.trim()) return;
    if (text.trim() === "clear") {
      write([]);
      type("");
      return;
    }
    const next = structuredClone(net);
    const entries = text
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter((x) => x && !x.startsWith("#"))
      .map((cmd) => ({ name: who, cmd, result: execute(next, who, cmd) }));
    store(next);
    write((prev) => [...prev, ...entries].slice(-50));
    type("");
    index(0);
    requestAnimationFrame(() => {
      const el = consoleRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
  function endpoint(e: End, peer: End) {
    const d = host(net, e.host).devices[e.dev];
    const fault = issue(net, e, peer);
    return (
      <button
        className={s.endpoint}
        aria-pressed={e.host === name}
        onClick={() => choose(e.host, t.name)}
      >
        <small>
          {e.host === name ? "LOCAL · TERMINAL" : "REMOTE · SWITCH HERE"}
        </small>
        <strong>{e.host}</strong>
        <code>{e.ip}</code>
        <span>
          {e.dev} · ID {e.id}
        </span>
        <span>
          {d
            ? "MTU " + d.mtu + " · " + (d.up ? "UP" : "DOWN")
            : "Device absent"}
        </span>
        <span className={fault ? s.warn : s.good}>
          {fault || "Route ready"}
        </span>
      </button>
    );
  }
  const props = {
    net,
    name,
    original: editor?.original,
    save,
    cancel: () => edit(null),
  };
  return (
    <section className={s.lab} id="sandbox">
      <div className={s.toolbar}>
        <span>
          <b>{level ? "Practice level" : "Free build"}</b> ·{" "}
          {level
            ? "Your free build is kept separately"
            : saved
              ? "Saved in this browser"
              : "Session only"}
        </span>
        <div className={s.row}>
          {level && (
            <button onClick={() => switchLab(null)}>Back to free build</button>
          )}
          <button onClick={() => reset(true)}>Start blank</button>
          <button onClick={() => reset(false)}>Reset example</button>
        </div>
      </div>
      <p>
        This browser simulates a subset of Linux and strongSwan. Use fictional
        addresses. No commands reach real servers.
      </p>
      <section className={s.levels} aria-label="Practice levels">
        <div className={s.toolbar}>
          <h3>
            Practice levels{" "}
            <span className={s.good}>
              {done.length} / {levels.length} solved
            </span>
          </h3>
          <button aria-expanded={expanded} onClick={() => expand(!expanded)}>
            {expanded ? "Hide levels" : "Choose any level"}
          </button>
        </div>
        {expanded && (
          <>
            <p>
              All levels are open. Select one to load a fresh scenario.
              Switching levels resets the exercise and keeps your free build.
            </p>
            <div className={s.levelGrid}>
              {levels.map((item, i) => (
                <button
                  key={item.title}
                  aria-pressed={i === active}
                  onClick={() => switchLab(i)}
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {item.title}
                  {done.includes(i) && <span aria-label="Solved">✓</span>}
                </button>
              ))}
            </div>
          </>
        )}
        {level && active !== null && (
          <div className={s.mission}>
            <div aria-live="polite">
              <strong>
                Level {active + 1} · {level.title}
              </strong>
              <p>{level.goal}</p>
            </div>
            <div className={s.row}>
              <button className={s.primary} onClick={grade}>
                Check repair
              </button>
              <button onClick={() => switchLab(active)}>Restart level</button>
              {active < levels.length - 1 && (
                <button onClick={() => switchLab(active + 1)}>
                  Next level <FiArrowRight />
                </button>
              )}
            </div>
            {feedback && (
              <div role="status" className={feedback.length ? s.warn : s.good}>
                {feedback.length
                  ? feedback.map((msg) => <div key={msg}>{msg}</div>)
                  : "Solved! All required connections passed."}
              </div>
            )}
          </div>
        )}
      </section>
      <details className={s.intro}>
        <summary>How to practice · local and remote IPs</summary>
        <ol>
          <li>
            Choose a tunnel. Local means the server whose terminal is open.
            Remote means the other endpoint of this tunnel. Select either card
            to change sides.
          </li>
          <li>
            In the example, test Gateway → Blue. Run Show tunnels, compare the
            counters, then inspect each side’s route. Show hint gives the next
            command on the correct server.
          </li>
          <li>
            To practice setup, create two servers and choose Connect. Uncheck
            both options. Build the interfaces and routes on each side, then
            initiate the child from either server.
          </li>
          <li>
            To share a database, create it once. Connect each application to
            that same server with separate addresses and IDs. Test the database
            port from each application.
          </li>
        </ol>
        <p>
          The model uses one /32 per device, one service per server and
          preconfigured IKE credentials. The firewall models individual TCP
          allow or deny rules. Packet counts represent probes. Startup snapshots
          are lab controls.
        </p>
      </details>
      <div className={s.layout}>
        <aside className={s.sidebar}>
          <div className={s.toolbar}>
            <h3>Servers · {net.hosts.length}</h3>
            <button onClick={() => openForm({ kind: "server" })}>
              <FiPlus /> Add server
            </button>
          </div>
          {net.hosts.map((h) => {
            const Icon = icons[h.role];
            return (
              <button
                key={h.name}
                className={s.item}
                aria-pressed={h === current}
                onClick={() => {
                  choose(h.name);
                  reveal();
                }}
              >
                <Icon />
                <span>
                  <b>{h.name}</b>
                  <small>
                    {h.role} · :{h.port}
                  </small>
                </span>
                <small className={h.running ? s.good : s.warn}>
                  {h.running ? links(net, h.name).length + " links" : "Off"}
                </small>
              </button>
            );
          })}
          {current && (
            <button
              onClick={() => openForm({ kind: "server", original: name })}
            >
              <FiEdit2 /> Edit {name}
            </button>
          )}
          <div className={s.toolbar}>
            <h3>Tunnels · {net.links.length}</h3>
            <button
              disabled={net.hosts.length < 2}
              onClick={() => openForm({ kind: "link" })}
            >
              <FiLink /> Connect
            </button>
          </div>
          {net.hosts.length < 2 ? (
            <p>Add at least two servers to connect a tunnel.</p>
          ) : (
            <p>Connect an application to an existing database to share it.</p>
          )}
          {net.links.map((x) => {
            const status = health(net, x);
            const [client, service] = clientFirst(net, x);
            return (
              <button
                key={x.name}
                className={s.item}
                aria-pressed={x === t}
                onClick={() => {
                  choose(
                    [x.a.host, x.b.host].includes(name) ? name : client.host,
                    x.name,
                  );
                  reveal();
                }}
              >
                <span>
                  <b>
                    {client.host} <FiArrowRight /> {service.host}
                  </b>
                  <small>
                    {x.name} ·{" "}
                    {x.child ? "Installed" : x.ike ? "IKE only" : "Idle"}
                  </small>
                </span>
                <small className={status === "Ready" ? s.good : s.warn}>
                  {status}
                </small>
              </button>
            );
          })}
          {gateway && (
            <>
              <button
                className={s.primary}
                onClick={() => {
                  const next = structuredClone(net);
                  const output = request(next, gateway.name);
                  store(next);
                  show(output);
                }}
              >
                <FiPlay /> Send request via {gateway.name}
              </button>
              <p>
                Tries applications in order. Each needs all its outgoing service
                links.
              </p>
              {trace && <pre role="status">{trace}</pre>}
            </>
          )}
        </aside>
        <div ref={work} className={s.work}>
          {editor?.kind === "server" ? (
            <ServerForm key={editor.original || "add"} {...props} />
          ) : editor?.kind === "link" ? (
            <LinkForm key={editor.original || "connect"} {...props} />
          ) : !current ? (
            <p>Add a load balancer to start.</p>
          ) : (
            <>
              {t && guide ? (
                <div className={s.panel}>
                  <div className={s.toolbar}>
                    <h3>
                      {t.name}{" "}
                      <span className={t.child ? s.good : s.warn}>
                        {t.child
                          ? "· CHILD_SA installed"
                          : t.ike
                            ? "· IKE only"
                            : "· Inactive"}
                      </span>
                    </h3>
                    <button
                      onClick={() =>
                        openForm({ kind: "link", original: t.name })
                      }
                    >
                      <FiEdit2 /> Edit tunnel
                    </button>
                  </div>
                  <div className={s.pair}>
                    {endpoint(local, remote)}
                    {endpoint(remote, local)}
                  </div>
                  <p>
                    <b>{name}</b> sends from <code>{local.ip}</code> to{" "}
                    <b>{remote.host}</b> at <code>{remote.ip}</code>. Select the
                    other endpoint to reverse the view.
                  </p>
                  <div className={s.toolbar}>
                    <span className={s.mono}>
                      IN {t.child ? remote.sent : 0} · OUT{" "}
                      {t.child ? local.sent : 0} packets
                    </span>
                    <div className={s.row}>
                      <button
                        onClick={() =>
                          run(t.child ? guide.Terminate : guide.Initiate)
                        }
                      >
                        {t.child ? "Terminate" : "Initiate tunnel"}
                      </button>
                      <button onClick={() => run(guide.Ping)}>Ping</button>
                      <button
                        className={s.primary}
                        onClick={() => run(guide.TCP)}
                      >
                        Test TCP
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p>
                  {name} has no links. Add another server and select Connect.
                </p>
              )}
              <div className={s.console}>
                <div className={s.toolbar}>
                  <b>
                    <FiTerminal /> {name}
                  </b>
                  <div className={s.row}>
                    <button onClick={() => run("swanctl --list-sas")}>
                      Show tunnels
                    </button>
                    <button onClick={() => run("clear")}>Clear</button>
                  </div>
                </div>
                <div
                  ref={consoleRef}
                  role="log"
                  className={s.history}
                  tabIndex={0}
                >
                  {!log.length && (
                    <pre>
                      Type help or use the guide. Enter runs the commands on
                      this server. Shift + Enter adds a line. ↑ and ↓ recall
                      commands.
                    </pre>
                  )}
                  {log.map((entry, i) => (
                    <div key={i}>
                      <code>
                        {entry.name} $ {entry.cmd}
                      </code>
                      <pre>{entry.result}</pre>
                    </div>
                  ))}
                </div>
                <form
                  className={s.row}
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    run(input);
                  }}
                >
                  <span>{name} $</span>
                  <textarea
                    rows={2}
                    ref={field}
                    aria-label="Terminal command"
                    autoComplete="off"
                    maxLength={4096}
                    spellCheck={false}
                    placeholder="help"
                    value={input}
                    onChange={(ev) => {
                      type(ev.target.value);
                      index(0);
                    }}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" && !ev.shiftKey) {
                        ev.preventDefault();
                        run(input);
                        return;
                      }
                      if (
                        input.includes("\n") ||
                        !["ArrowUp", "ArrowDown"].includes(ev.key)
                      )
                        return;
                      ev.preventDefault();
                      const i = Math.min(
                        log.length,
                        Math.max(
                          0,
                          historyIndex + (ev.key === "ArrowUp" ? 1 : -1),
                        ),
                      );
                      index(i);
                      type(i ? log[log.length - i].cmd : "");
                    }}
                  />
                  <button className={s.primary}>Run</button>
                </form>
              </div>
              {guide && tip && (
                <div className={s.panel}>
                  <div className={s.toolbar}>
                    <h3>Command guide</h3>
                    <button aria-expanded={tips} onClick={() => toggle(!tips)}>
                      <FiHelpCircle /> {tips ? "Hide hint" : "Show hint"}
                    </button>
                  </div>
                  {tips && (
                    <div className={s.tip}>
                      <b>On {tip.name}</b>
                      <p>{tip.why}</p>
                      <button
                        onClick={() => {
                          choose(tip.name, t.name);
                          insert(tip.cmd);
                        }}
                      >
                        {tip.cmd}
                      </button>
                    </div>
                  )}
                  <div className={s.row}>
                    {(Object.keys(groups) as Group[]).map((g) => (
                      <button
                        key={g}
                        aria-pressed={group === g}
                        onClick={() => tab(g)}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  <p>
                    {notes[group]} Select a command to fill the prompt, then
                    press Run.
                  </p>
                  <div className={s.list}>
                    {groups[group].map((k) => (
                      <button key={k} onClick={() => insert(guide[k])}>
                        <span>{k}</span>
                        <code>{guide[k]}</code>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
