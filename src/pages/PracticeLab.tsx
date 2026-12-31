import { quizOrder } from "../practice/routingQuiz";
import SocialLinks from "../components/SocialLinks";
import RoutingLab from "./RoutingLab";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import {
  FiArrowLeft,
  FiArrowUpRight,
  FiArrowRight,
  FiCheckCircle,
  FiRefreshCcw,
  FiTerminal,
  FiZap,
} from "react-icons/fi";
import NotFound from "./NotFound";
import { blogs } from "../blog";
import { getLab } from "../practice/labs";
import {
  demoQueries,
  orderSummaryQuery,
  executeQuery,
  sampleOrders,
  sampleUsers,
  type PlaygroundQuery,
} from "../practice/mongoSimulator";
import { absoluteUrl, SITE_NAME } from "../config/site";
import styles from "./Practice.module.css";

const scenarios: Record<
  string,
  {
    title: string;
    route: string;
    expected: string;
    explanation: string;
    response: object;
  }[]
> = {
  "mongodb-vps-ubuntu-setup": [
    {
      title: "Authenticated read",
      route: "GET /api/users",
      expected: "200",
      explanation:
        "An application account with read access can query its database.",
      response: { status: 200, data: [{ id: 1, name: "Ali" }] },
    },
    {
      title: "Unprivileged admin action",
      route: "POST /admin/users",
      expected: "403",
      explanation:
        "A readWrite application account must not manage MongoDB users.",
      response: { status: 403, error: "not authorized on admin" },
    },
  ],
  "mongodb-automated-backup-recovery": [
    {
      title: "Archive checksum verified",
      route: "POST /backups/verify",
      expected: "200",
      explanation:
        "Hash and archive integrity checks pass; restoration still needs a test.",
      response: {
        status: 200,
        sha256: "verified",
        archive: "valid",
        restoreTest: "not yet run",
      },
    },
    {
      title: "Isolated restore test",
      route: "POST /backups/restore-test",
      expected: "200",
      explanation:
        "The archive is restored to a disposable database rather than production.",
      response: {
        status: 200,
        database: "restore_test",
        productionModified: false,
      },
    },
  ],
  "production-ci-cd-github-actions-vps-docker": [
    {
      title: "Healthy deployment",
      route: "GET /health",
      expected: "200",
      explanation:
        "A health check returns OK and the release can remain active.",
      response: { status: 200, healthy: true, release: "candidate" },
    },
    {
      title: "Rollback on failed health",
      route: "GET /health?version=broken",
      expected: "503",
      explanation:
        "The failed release should trigger rollback to the last healthy revision.",
      response: { status: 503, healthy: false, rollbackRecommended: true },
    },
  ],
  "vps-load-balancer-nginx-multiple-servers": [
    {
      title: "Healthy upstream",
      route: "GET /api/status",
      expected: "200",
      explanation: "The request reaches a healthy backend.",
      response: { status: 200, upstream: "app-1", healthy: true },
    },
    {
      title: "App 1 offline",
      route: "GET /api/status?app1=down",
      expected: "200",
      explanation: "Failover can route the request to another healthy backend.",
      response: { status: 200, upstream: "app-2", failover: true },
    },
  ],
  "ipsec-vps-tunnel-single-multiple-servers": [
    {
      title: "Private endpoint",
      route: "GET 10.0.0.2:8080",
      expected: "200",
      explanation:
        "The simulated internal tunnel route reaches the private application.",
      response: { status: 200, tunnel: "up", route: "private" },
    },
    {
      title: "Dead peer",
      route: "GET 10.0.0.2:8080?peer=down",
      expected: "504",
      explanation:
        "When a peer is unreachable, the application must handle timeouts.",
      response: { status: 504, error: "simulated tunnel timeout" },
    },
  ],
  "vps-server-setup-from-zero": [
    {
      title: "TLS request",
      route: "GET https://app.example.test",
      expected: "200",
      explanation: "The proxy serves a simulated HTTPS request.",
      response: { status: 200, scheme: "https", application: "healthy" },
    },
    {
      title: "Blocked DB port",
      route: "GET public-ip:27017",
      expected: "403",
      explanation:
        "A public firewall should refuse access to the private database port.",
      response: { status: 403, firewall: "blocked", port: 27017 },
    },
  ],
};

function MongoSandbox() {
  const [params] = useSearchParams();
  const [source, setSource] = useState(() => {
    const status = params.get("orders");
    const query =
      status === "PAID" || status === "PENDING"
        ? orderSummaryQuery(status)
        : demoQueries[0].query;
    return JSON.stringify(query, null, 2);
  });
  const [output, setOutput] = useState<object | null>(null);
  const [error, setError] = useState("");
  const run = () => {
    try {
      if (source.length > 12000)
        throw new Error("Input is too large for the learning simulator.");
      const parsed: PlaygroundQuery = JSON.parse(source);
      const result = executeQuery(parsed);
      setOutput({ matched: result.length, documents: result });
      setError("");
    } catch (err) {
      setOutput(null);
      setError(err instanceof Error ? err.message : "Unable to execute query.");
    }
  };
  return (
    <div className={styles.sandbox} id="sandbox">
      <div className={styles.sandboxIntro}>
        <FiTerminal />
        <div>
          <h2>MongoDB Query Sandbox</h2>
          <p>
            Runs a supported subset of MongoDB JSON query operators and
            aggregation stages on fixed, local sample data. No actual database
            or JavaScript evaluation.
          </p>
        </div>
      </div>
      <div className={styles.presets}>
        {demoQueries.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => {
              setSource(JSON.stringify(preset.query, null, 2));
              setOutput(null);
              setError("");
            }}
          >
            {preset.name}
          </button>
        ))}
      </div>
      <div className={styles.sandboxGrid}>
        <div>
          <label htmlFor="mongodb-query">Query JSON</label>
          <textarea
            id="mongodb-query"
            spellCheck={false}
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setOutput(null);
              setError("");
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") run();
            }}
            rows={17}
          />
          <button type="button" className={styles.primary} onClick={run}>
            <FiZap /> Run simulation · Ctrl / ⌘ + Enter
          </button>
        </div>
        <div>
          <label htmlFor="mongodb-result">Result</label>
          <pre id="mongodb-result" className={styles.output} aria-live="polite">
            {error
              ? "Error: " + error
              : output
                ? JSON.stringify(output, null, 2)
                : "Choose a preset or edit the query, then run it.\n\nAvailable sample collections:\nusers (" +
                  sampleUsers.length +
                  " records)\norders (" +
                  sampleOrders.length +
                  " records)"}
          </pre>
        </div>
      </div>
      <p className={styles.note}>
        Supported: $eq, $ne, $gt, $gte, $lt, $lte, $in, $nin, $and, $or, $nor,
        $exists, $all, $size, $regex, basic $match, $group, $sort, $project,
        $set, $unwind, $count, $skip and $limit. Unsupported operators fail
        visibly. This is not a complete mongosh interpreter.
      </p>
      <details>
        <summary>View sample data</summary>
        <pre className={styles.sample}>
          {JSON.stringify(
            { users: sampleUsers, orders: sampleOrders },
            null,
            2,
          )}
        </pre>
      </details>
    </div>
  );
}

function ScenarioSandbox({ slug }: { slug: string }) {
  const items = scenarios[slug] || [];
  const [selected, setSelected] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <div className={styles.sandbox} id="sandbox">
      <div className={styles.sandboxIntro}>
        <FiTerminal />
        <div>
          <h2>Server-Side Sandbox</h2>
          <p>
            Walk through simulated requests and see how a backend should behave.
            This does not send network requests or execute shell commands.
          </p>
        </div>
      </div>
      <div className={styles.presets}>
        {items.map((item, i) => (
          <button
            type="button"
            key={item.title}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            {item.title}
          </button>
        ))}
      </div>
      {selected !== null && (
        <div aria-live="polite" className={styles.scenarioResult}>
          <code>{items[selected].route}</code>
          <span>Expected HTTP {items[selected].expected}</span>
          <pre className={styles.output}>
            {JSON.stringify(items[selected].response, null, 2)}
          </pre>
          <p>{items[selected].explanation}</p>
        </div>
      )}
    </div>
  );
}

const mongo = "mongodb-queries-operators-aggregation-guide";
const modules = blogs.filter((b) => getLab(b.slug));
const routingSlug = "ipsec-route-repair";
const storageKey = (slug: string) =>
  (slug === routingSlug ? "portfolio-quiz-v2:" : "portfolio-quiz-v1:") + slug;

function newAttempt() {
  return {
    seed: Math.floor(Math.random() * 4294967296),
    answers: [] as number[],
  };
}

function readAttempt(slug: string) {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey(slug)) || "null");
    const attempt = slug === routingSlug ? data : { seed: 0, answers: data };
    const questions = getLab(slug)!.challenges;
    if (
      attempt &&
      Number.isInteger(attempt.seed) &&
      Array.isArray(attempt.answers) &&
      attempt.answers.every(
        (a: number, i: number) =>
          Number.isInteger(a) && questions[i]?.options[a] !== undefined,
      )
    )
      return attempt as ReturnType<typeof newAttempt>;
  } catch {
    /* Storage is optional. */
  }
  return newAttempt();
}

function Quiz({ slug }: { slug: string }) {
  const [attempt, setAttempt] = useState(() => readAttempt(slug));
  const { answers, seed } = attempt;
  const random = slug === routingSlug;
  const questions = random ? quizOrder(seed) : getLab(slug)!.challenges;
  const [selected, setSelected] = useState<number>();
  const [index, setIndex] = useState(() =>
    Math.min(answers.length, questions.length - 1),
  );
  const challenge = questions[index];
  const checked = index < answers.length;
  const correct = answers.filter(
    (value, i) => value === questions[i].answer,
  ).length;
  const complete = answers.length === questions.length;
  function save(next: number[], nextSeed = seed) {
    const updated = { answers: next, seed: nextSeed };
    setAttempt(updated);
    try {
      localStorage.setItem(
        storageKey(slug),
        JSON.stringify(random ? updated : next),
      );
    } catch {
      /* Continue in memory. */
    }
  }
  function go(next: number) {
    setIndex(next);
    setSelected(undefined);
    document.getElementById("quiz")?.focus();
  }
  function reset() {
    save([], newAttempt().seed);
    go(0);
  }
  return (
    <section id="quiz" tabIndex={-1} className={styles.quiz}>
      <div className={styles.quizTop}>
        <span>
          {random
            ? "IPsec quiz · Shuffled"
            : challenge.difficulty + " · " + challenge.topic}
        </span>
        <span>
          Question {index + 1} / {questions.length}
        </span>
      </div>
      <progress
        value={answers.length}
        max={questions.length}
        aria-label="Checked answers"
      />
      <h2>{challenge.title}</h2>
      <p>{challenge.question}</p>
      <div className={styles.choices}>
        {challenge.options.map((option, i) => (
          <button
            type="button"
            key={option}
            disabled={checked}
            aria-pressed={(checked ? answers[index] : selected) === i}
            className={
              checked && i === challenge.answer
                ? styles.right
                : checked && answers[index] === i
                  ? styles.wrong
                  : ""
            }
            onClick={() => setSelected(i)}
          >
            <b>{String.fromCharCode(65 + i)}</b>
            {option}
            {checked && i === challenge.answer && (
              <FiCheckCircle aria-label="Correct answer" />
            )}
          </button>
        ))}
      </div>
      <div role="status">
        {checked && (
          <div className={styles.feedback}>
            <strong>
              {answers[index] === challenge.answer
                ? "Correct."
                : "The answer is " +
                  String.fromCharCode(65 + challenge.answer) +
                  "."}
            </strong>{" "}
            {challenge.rationale}
            {challenge.explanation && <p>{challenge.explanation}</p>}
            {complete && (
              <p>
                Quiz complete. You scored {correct} out of {questions.length}.
              </p>
            )}
          </div>
        )}
      </div>
      <div className={styles.controls}>
        {!complete && (
          <button onClick={reset}>
            <FiRefreshCcw /> {random ? "Shuffle & restart" : "Reset"}
          </button>
        )}
        <span>
          Score {correct} / {questions.length}
        </span>
        {!checked ? (
          <button
            className={styles.primary}
            disabled={selected === undefined}
            onClick={() => save([...answers, selected!])}
          >
            Check answer
          </button>
        ) : complete ? (
          <button className={styles.primary} onClick={reset}>
            {random ? "Shuffle & try again" : "Try again"}
          </button>
        ) : (
          <button className={styles.primary} onClick={() => go(index + 1)}>
            Next question <FiArrowRight />
          </button>
        )}
      </div>
    </section>
  );
}

function Catalog() {
  const [term, setTerm] = useState("");
  const filtered = modules.filter((b) =>
    [
      b.title,
      b.category,
      ...b.tags,
      getLab(b.slug)!.title,
      getLab(b.slug)!.summary,
    ]
      .join(" ")
      .toLowerCase()
      .includes(term.trim().toLowerCase()),
  );
  const total = modules.reduce(
    (sum, b) => sum + getLab(b.slug)!.challenges.length,
    0,
  );
  return (
    <>
      <section className={styles.hero}>
        <span className={styles.kicker}>Engineering exercises</span>
        <h1>
          Practice Lab<span>.</span>
        </h1>
        <p>
          Pick a topic and check your answers as you go. This browser saves your
          progress when storage is available.
        </p>
      </section>
      <section className={styles.feature}>
        <div>
          <span className={styles.kicker}>12 missions</span>
          <h2>MongoDB Query Quest</h2>
          <p>Choose operators and watch each stage change the results.</p>
        </div>
        <div>
          <Link className={styles.primary} to="/practice/mongodb-quest">
            Open quest <FiArrowRight />
          </Link>
          <Link to={"/practice/" + mongo + "#sandbox"}>
            Free query sandbox <FiArrowUpRight />
          </Link>
        </div>
      </section>
      <div className={styles.toolbar}>
        <h2>
          {modules.length} quizzes · {total} questions
        </h2>
        <input
          type="search"
          aria-label="Search quizzes"
          placeholder="Search by topic"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </div>
      {!filtered.length && (
        <p role="status">
          No quizzes found.{" "}
          <button onClick={() => setTerm("")}>Clear search</button>
        </p>
      )}
      {filtered.map(({ slug, category }) => {
        const lab = getLab(slug)!;
        const count = readAttempt(slug).answers.length;
        return (
          <Link className={styles.card} key={slug} to={"/practice/" + slug}>
            <span className={styles.kicker}>{category}</span>
            <div>
              <h3>{lab.title}</h3>
              <p>{lab.summary}</p>
            </div>
            <span>
              {count === lab.challenges.length
                ? "Review"
                : count
                  ? "Resume"
                  : "Start"}{" "}
              · {count}/{lab.challenges.length} <FiArrowRight />
            </span>
          </Link>
        );
      })}
    </>
  );
}

export default function PracticeLab() {
  const { slug } = useParams();
  const lab = slug ? getLab(slug) : undefined;
  if (slug && !lab) return <NotFound />;
  return (
    <main
      className={
        slug === "ipsec-route-repair"
          ? styles.page + " " + styles.network
          : styles.page
      }
    >
      <Helmet>
        <title>
          {lab ? lab.title : "Practice Lab"} | {SITE_NAME}
        </title>
        <meta
          name="description"
          content={
            lab?.summary ||
            "Practice MongoDB, React, deployment and networking with quizzes and local simulations."
          }
        />
        <link
          rel="canonical"
          href={absoluteUrl(slug ? "/practice/" + slug : "/practice")}
        />
      </Helmet>
      <header className={styles.topbar}>
        <Link to={slug ? "/practice" : "/"}>
          <FiArrowLeft /> {slug ? "Practice Lab" : "Portfolio"}
        </Link>
        <Link to={slug ? "/blog/" + slug : "/blog"}>
          {slug ? "Read article" : "Articles"} <FiArrowRight />
        </Link>
      </header>
      {lab && slug ? (
        <div className={styles.lesson}>
          <section className={styles.hero}>
            <span className={styles.kicker}>Practice Lab</span>
            <h1>{lab.title}</h1>
            <p>{lab.summary}</p>
            <div className={styles.subLinks}>
              {slug === "ipsec-route-repair" && (
                <a href="#quiz">Take the 60-question quiz ↓</a>
              )}
              {slug === mongo && (
                <Link to="/practice/mongodb-quest">
                  Query Quest <FiArrowUpRight />
                </Link>
              )}
              {(slug === mongo || scenarios[slug]) && (
                <a href="#sandbox">
                  {slug === mongo ? "Query sandbox" : "Server scenarios"} ↓
                </a>
              )}
            </div>
          </section>
          {slug === "ipsec-route-repair" && <RoutingLab />}
          <Quiz key={slug} slug={slug} />
          {slug === mongo ? (
            <MongoSandbox />
          ) : (
            <ScenarioSandbox key={slug} slug={slug} />
          )}
        </div>
      ) : (
        <Catalog />
      )}
      <SocialLinks standalone />
    </main>
  );
}
