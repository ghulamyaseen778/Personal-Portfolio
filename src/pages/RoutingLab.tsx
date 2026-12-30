import { useState, type ReactNode } from "react";
import {
  FiServer,
  FiDatabase,
  FiHardDrive,
  FiGitBranch,
  FiPlus,
  FiPlay,
  FiTerminal,
  FiEdit2,
} from "react-icons/fi";
import {
  demo,
  draft,
  validate,
  ports,
  faults,
  endpoint,
  probe,
  request,
  type Role,
  type Network,
  type Edge,
  type Fault,
} from "../practice/routing";
import s from "./RoutingLab.module.css";

const icons = {
  Application: FiServer,
  Database: FiDatabase,
  MinIO: FiHardDrive,
  Other: FiServer,
};

function Editor({
  net,
  initial,
  save,
  cancel,
}: {
  net: Network;
  initial: Edge;
  save: (e: Edge) => void;
  cancel: () => void;
}) {
  const [form, set] = useState(initial);
  const [error, report] = useState("");
  const editing = net.edges.some((e) => e.id === form.id);
  function patch(change: Partial<Edge>) {
    set({ ...form, ...change });
    report("");
  }
  return (
    <form
      className={s.panel}
      onSubmit={(event) => {
        event.preventDefault();
        const clean = {
          ...form,
          name: form.name.trim(),
          local: form.local.trim(),
          remote: form.remote.trim(),
        };
        const message = validate(net, clean);
        if (message) report(message);
        else save(clean);
      }}
    >
      <h3>{editing ? "Edit server" : "Connect a server"}</h3>
      <div className={s.fields}>
        <label>
          Server type
          <select
            value={form.role}
            onChange={(event) => {
              const role = event.target.value as Role;
              patch({
                role,
                port: ports[role],
                parent: role === "Application" ? 0 : form.parent,
                name:
                  form.name === form.role + " " + form.id
                    ? role + " " + form.id
                    : form.name,
              });
            }}
          >
            {Object.keys(ports).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Server name
          <input
            required
            maxLength={32}
            value={form.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          Connect from
          <select
            value={form.parent}
            onChange={(e) => patch({ parent: Number(e.target.value) })}
          >
            <option value={0}>{net.root}</option>
            {form.role !== "Application" &&
              net.edges
                .filter((e) => e.role === "Application" && e.id !== form.id)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
          </select>
        </label>
        <label>
          Service port
          <input
            required
            type="number"
            min={1}
            max={65535}
            value={form.port || ""}
            onChange={(e) => patch({ port: Number(e.target.value) })}
          />
        </label>
        <label>
          Local IP · source
          <input
            required
            value={form.local}
            onChange={(e) => patch({ local: e.target.value })}
          />
        </label>
        <label>
          Remote IP · server
          <input
            required
            value={form.remote}
            onChange={(e) => patch({ remote: e.target.value })}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className={s.warn}>
          {error}
        </p>
      )}
      <div className={s.row}>
        <button className={s.primary}>
          {editing ? "Save changes" : "Connect server"}
        </button>
        <button type="button" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Inspector({
  edge,
  source,
  change,
  edit,
  remove,
  hasChildren,
}: {
  edge: Edge;
  source: string;
  change: (fault: Fault) => void;
  edit: () => void;
  remove: () => void;
  hasChildren: boolean;
}) {
  const [reverse, side] = useState(false);
  const [command, type] = useState("");
  const [log, print] = useState("");
  const host = endpoint(edge, reverse);
  const result = probe(edge);
  function run() {
    const cmd = command.trim().replace(/\s+/g, " ");
    if (cmd === host.lookup) return print(host.output);
    if (cmd !== host.replace)
      return print(
        "Check the destination, device and source for this host. Use the command hint for supported syntax.",
      );
    if (!reverse && edge.fault === "device")
      return print("Device missing. Restore the interface first.");
    if (!host.missing)
      return print(
        "This route already exists. Check the other host or test the service.",
      );
    change("healthy");
    print("Route installed. Run the link test again.");
    type("");
  }
  return (
    <section className={s.panel}>
      <div className={s.row}>
        <h3>
          {source} → {edge.name}
        </h3>
        <button onClick={edit}>
          <FiEdit2 /> Edit
        </button>
        {!hasChildren && <button onClick={remove}>Remove</button>}
      </div>
      <div className={s.path}>
        <div>
          Local IP<b>{edge.local}</b>
        </div>
        <span>{host.dev}</span>
        <div>
          Remote IP<b>{edge.remote}</b>
        </div>
      </div>
      <div className={s.row}>
        <label>
          Link condition
          <select
            value={edge.fault}
            onChange={(e) => {
              change(e.target.value as Fault);
              print("");
              type("");
              side(false);
            }}
          >
            {Object.entries(faults).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          className={s.primary}
          onClick={() =>
            print(
              "Ping · " +
                (result.ping ? "Reply" : "Timeout") +
                "\nTCP " +
                edge.port +
                " · " +
                result.tcp +
                "\n" +
                result.message,
            )
          }
        >
          <FiPlay /> Test link
        </button>
      </div>
      <div className={s.shell}>
        <div className={s.row}>
          <FiTerminal />
          <strong>Simulated shell</strong>
          {[source, edge.name].map((name, i) => (
            <button
              key={name}
              aria-pressed={reverse === !!i}
              onClick={() => {
                side(!!i);
                type("");
                print("");
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <pre role="status">
          {log || "Test the link, then inspect the route on each host."}
        </pre>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
          className={s.row}
        >
          <input
            aria-label="Simulated command"
            spellCheck={false}
            value={command}
            placeholder={host.lookup}
            onChange={(e) => type(e.target.value)}
          />
          <button>Run</button>
        </form>
        <div className={s.row}>
          <button
            onClick={() => {
              type(host.lookup);
              print(host.output);
            }}
          >
            Inspect route
          </button>
          {edge.fault === "device" && !reverse && (
            <button
              onClick={() => {
                change("forward");
                print(
                  "Interface and address restored. Install the local route.",
                );
              }}
            >
              Restore interface
            </button>
          )}
          {["blocked", "stopped"].includes(edge.fault) && (
            <button
              onClick={() => {
                change("healthy");
                print("Service configuration updated. Test again.");
              }}
            >
              {edge.fault === "blocked" ? "Allow service TCP" : "Start service"}
            </button>
          )}
        </div>
        <details>
          <summary>Command hint</summary>
          <p>
            Run this on the host missing its route. The destination is the
            opposite end of this link.
          </p>
          <button onClick={() => type(host.replace)}>{host.replace}</button>
        </details>
      </div>
    </section>
  );
}

export default function RoutingLab() {
  const [net, set] = useState<Network>(demo);
  const [selected, select] = useState(1);
  const [form, edit] = useState<Edge | null>(null);
  const [trace, show] = useState<string[]>([]);
  const [root, rename] = useState<string | null>(null);
  const edge = net.edges.find((e) => e.id === selected);
  function choose(id: number) {
    select(id);
    edit(null);
    rename(null);
  }
  function update(next: Network, id: number) {
    set(next);
    choose(id);
    show([]);
  }
  function save(next: Edge) {
    update(
      {
        ...net,
        edges: [...net.edges.filter((e) => e.id !== next.id), next].sort(
          (a, b) => a.id - b.id,
        ),
      },
      next.id,
    );
  }
  function reset(blank: boolean) {
    if (
      !window.confirm("Replace this practice network and discard your changes?")
    )
      return;
    update(blank ? { root: "", edges: [] } : demo(), blank ? 0 : 1);
    if (blank) rename("");
  }
  function node(e: Edge): ReactNode {
    const Icon = icons[e.role];
    return (
      <div key={e.id} className={s.branch}>
        <button aria-pressed={selected === e.id} onClick={() => choose(e.id)}>
          <Icon />
          <span>
            {e.name}
            <small>
              {e.role} · {e.remote}:{e.port}
            </small>
          </span>
          <small className={e.fault === "healthy" ? s.good : s.warn}>
            {e.fault === "healthy" ? "Ready" : "Fault"}
          </small>
        </button>
        {net.edges.filter((x) => x.parent === e.id).map(node)}
      </div>
    );
  }
  const duplicate = net.edges.some(
    (e) => e.name.toLowerCase() === root?.trim().toLowerCase(),
  );
  return (
    <section id="sandbox" className={s.lab}>
      <div className={s.row}>
        <strong>Local simulation</strong>
        <button onClick={() => reset(true)}>Start blank</button>
        <button onClick={() => reset(false)}>Reset example</button>
      </div>
      <p>
        Use fictional addresses. Commands stay in this tab. Refreshing restores
        the example.
      </p>
      <div className={s.grid}>
        <div className={s.map}>
          {net.root && (
            <>
              <button
                className={s.root}
                onClick={() => {
                  choose(0);
                  rename(net.root);
                }}
              >
                <FiGitBranch />
                <span>
                  {net.root}
                  <small>Load balancer</small>
                </span>
                <FiEdit2 />
              </button>
              {net.edges.filter((e) => !e.parent).map(node)}
              <button
                className={s.add}
                onClick={() => {
                  choose(0);
                  edit(draft(net, 0, "Application"));
                }}
              >
                <FiPlus /> Add server
              </button>
              <button className={s.primary} onClick={() => show(request(net))}>
                <FiPlay /> Send request
              </button>
              <pre role="status">{trace.join("\n")}</pre>
              <p>
                Applications are tried in order. Each requires all its attached
                services. Direct service links are tested separately.
              </p>
            </>
          )}
          {!net.root && (
            <p>
              First create a load balancer. Add applications, then attach a
              database, MinIO or another service. Each link has its own pair of
              IPs.
            </p>
          )}
        </div>
        {root !== null ? (
          <form
            className={s.panel}
            onSubmit={(e) => {
              e.preventDefault();
              if (root.trim() && !duplicate)
                update({ ...net, root: root.trim() }, net.edges[0]?.id || 0);
            }}
          >
            <label>
              Load balancer name
              <input
                maxLength={32}
                required
                placeholder="Gateway"
                value={root}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            {duplicate && <p role="alert">That name is already used.</p>}
            <button className={s.primary} disabled={!root.trim() || duplicate}>
              {net.root ? "Save name" : "Create load balancer"}
            </button>
          </form>
        ) : form ? (
          <Editor
            key={form.id}
            net={net}
            initial={form}
            save={save}
            cancel={() => choose(edge?.id || net.edges[0]?.id || 0)}
          />
        ) : edge ? (
          <Inspector
            key={edge.id}
            source={
              net.edges.find((e) => e.id === edge.parent)?.name || net.root
            }
            edge={edge}
            edit={() => edit(edge)}
            change={(fault) => save({ ...edge, fault })}
            hasChildren={net.edges.some((x) => x.parent === edge.id)}
            remove={() => {
              const edges = net.edges.filter((e) => e.id !== edge.id);
              update({ ...net, edges }, edges[0]?.id || 0);
            }}
          />
        ) : (
          <p>Select Add server to configure the first connection.</p>
        )}
      </div>
    </section>
  );
}
