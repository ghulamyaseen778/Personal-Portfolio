import { useState } from "react";
import { FiArrowUpRight, FiPlay, FiTerminal } from "react-icons/fi";
import { SiJavascript } from "react-icons/si";
import {
  executeQuery,
  orderSummaryQuery,
  sampleOrders,
} from "../practice/mongoSimulator";
import styles from "./OrderDemo.module.css";

function summarize(status: string) {
  const [summary] = executeQuery(orderSummaryQuery(status));
  if (!summary) return "No matches";
  return (
    String(summary.count) +
    (summary.count === 1 ? " order" : " orders") +
    " · Total " +
    String(summary.total)
  );
}

export default function OrderDemo() {
  const [data, setData] = useState(false);
  const [status, setStatus] = useState("PAID");
  const [result, setResult] = useState("");
  const lines = [
    <span key="comment" className={styles.comment}>
      // Sum orders by payment status
    </span>,
    <>
      db.orders.<b>aggregate</b>([
    </>,
    <>
      {"  { "}
      <em>$match</em>
      {": { status: "}
      <select
        aria-label="Payment status"
        value={status}
        onChange={(e) => {
          setStatus(e.target.value);
          setResult("");
        }}
      >
        {["PAID", "PENDING"].map((s) => (
          <option key={s} value={s}>
            "{s}"
          </option>
        ))}
      </select>
      {" } },"}
    </>,
    <>
      {"  { "}
      <em>$group</em>
      {": {"}
    </>,
    <>
      {"      _id: "}
      <i>null</i>,
    </>,
    <>
      {"      count: { "}
      <em>$sum</em>
      {": "}
      <i>1</i>
      {" },"}
    </>,
    <>
      {"      total: { "}
      <em>$sum</em>
      {": "}
      <strong>"$total"</strong>
      {" }"}
    </>,
    "  } }",
    "])",
  ];
  return (
    <div
      className={styles.editor}
      role="region"
      aria-label="Interactive MongoDB example"
    >
      <div className={styles.tabs}>
        <button aria-pressed={!data} onClick={() => setData(false)}>
          <SiJavascript /> orders.js
        </button>
        <button aria-pressed={data} onClick={() => setData(true)}>
          <span>{"{ }"}</span> data.json
        </button>
        <a
          href={
            "/practice/mongodb-queries-operators-aggregation-guide?orders=" +
            status +
            "#sandbox"
          }
        >
          Sandbox <FiArrowUpRight />
        </a>
      </div>
      {data ? (
        <pre tabIndex={0}>{JSON.stringify(sampleOrders, null, 2)}</pre>
      ) : (
        <div className={styles.source}>
          {lines.map((line, index) => (
            <div key={index}>
              <span aria-hidden="true">{index + 1}</span>
              <code>{line}</code>
            </div>
          ))}
        </div>
      )}
      <div className={styles.console}>
        <output>
          <FiTerminal /> {result || "Local sample data"}
        </output>
        <button
          onClick={() => {
            setResult(summarize(status));
            setData(false);
          }}
        >
          <FiPlay /> Run query
        </button>
      </div>
    </div>
  );
}
