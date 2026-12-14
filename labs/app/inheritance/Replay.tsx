"use client";

import { useState } from "react";
import observations from "../../public/inheritance.json";
import { title, question, proof, sources } from "../content/inheritance";

type Row = {
  domain: string;
  name: string;
  date: string;
  previous: number;
  answer: number;
  task: string;
  guesses: Record<string, number>;
  traces: Record<string, number[]>;
};
const records = observations as unknown as Row[];
const groups = ["Holdout", "Budget", "Meeting"];
const labels = ["Later rates", "Early rates", "Time zones"];
const accent = "var(--tk-plum-text)";
const rule = "1px solid var(--tk-line-strong)";
const mono = { fontFamily: "var(--mono, monospace)", fontSize: 13 };
const link = {
  color: accent,
  textDecoration: "underline",
  display: "inline-block",
  paddingBlock: 6,
};
const control = {
  background: "var(--tk-bg)",
  color: "var(--tk-text)",
  border: rule,
  padding: 10,
  minHeight: 44,
  fontSize: 15,
};
const names: Record<string, string> = {
  Previous: "Last answer",
  Fixed: "Fixed median",
  Learned: "Learned median",
  Binary: "Binary search",
};

export default function Replay() {
  const [group, setGroup] = useState(0);
  const [method, setMethod] = useState("Previous");
  const [index, setIndex] = useState(0);
  const rows = records.filter((r) => r.domain === groups[group]);
  const item = rows[index];
  const methods = Object.keys(item.traces)
    .map((key) => ({
      key,
      cost: rows.reduce((s, r) => s + r.traces[key].length, 0),
      exact: rows.filter((r) => r.guesses[key] === r.answer).length,
    }))
    .sort((a, b) => a.cost - b.cost);
  const largest = methods[methods.length - 1].cost;
  const changed = rows.filter((r) => r.previous !== r.answer).length;
  const compare = group === 0 ? "Fixed tree" : "Binary";
  const delta = (r: Row) => r.traces[compare].length - r.traces.Previous.length;
  const first = (match: (r: Row) => boolean) => {
    setIndex(rows.findIndex(match));
    setMethod("Previous");
  };
  return (
    <article
      style={{
        maxWidth: 830,
        margin: "auto",
        padding: "56px 18px 96px",
        lineHeight: 1.55,
        color: "var(--tk-text)",
      }}
    >
      <a
        href="https://labs.tickerz.com/methods#transfer"
        style={{ ...link, ...mono }}
      >
        Tickerz Labs / Transfer experiments
      </a>
      <h1
        style={{
          fontSize: "clamp(36px,6vw,68px)",
          lineHeight: 1.04,
          letterSpacing: "-.045em",
          margin: "24px 0",
        }}
      >
        {title.split(" last ")[0]}
        <br />
        last {title.split(" last ")[1]}
      </h1>
      <p style={{ fontSize: 20, maxWidth: "56ch", marginBottom: 28 }}>
        {question}
      </p>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {labels.map((label, i) => (
          <button
            key={label}
            aria-pressed={group === i}
            style={{
              ...control,
              cursor: "pointer",
              borderColor: group === i ? accent : undefined,
              color: group === i ? accent : undefined,
            }}
            onClick={() => {
              setGroup(i);
              setIndex(0);
              setMethod("Previous");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <section aria-live="polite">
        <p style={{ marginBlock: 20 }}>
          {group === 2
            ? "Find the last ten-minute slot in UTC that starts by 6 pm local time on January 15, 2026. We replayed archived time zone rules."
            : "How many whole baskets can €100 buy? Each basket costs what €1 bought in local currency at the first January 2025 reference rate."}{" "}
          {group === 0
            ? "We froze the fitted tree after July 2025 and tested it from August 2025 through June 2026."
            : "We asked each model twice, once with the last answer and once without."}
        </p>
        <div
          style={{
            borderBlock: rule,
            paddingBlock: 18,
            display: "flex",
            gap: 24,
            flexWrap: "wrap",
          }}
        >
          {[
            [rows.length, "decisions"],
            [changed, "answers changed"],
            [
              methods[0].cost,
              "checks with " + (names[methods[0].key] || methods[0].key),
            ],
          ].map(([value, label]) => (
            <div key={label}>
              <strong
                style={{ display: "block", fontSize: 34, lineHeight: 1.2 }}
              >
                {value}
              </strong>
              {label}
            </div>
          ))}
        </div>
        <p style={{ marginBlock: 18 }}>
          Starting from the last answer used fewer checks than{" "}
          {names[compare]?.toLowerCase() || "the fixed tree"} on{" "}
          {rows.filter((r) => delta(r) > 0).length} decisions, tied on{" "}
          {rows.filter((r) => !delta(r)).length} and took more on{" "}
          {rows.filter((r) => delta(r) < 0).length}.
        </p>
      </section>
      <div
        style={{
          ...mono,
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 8,
        }}
      >
        <span>Choose a method</span>
        <span>Right at first · Checks</span>
      </div>
      {methods.map(({ key, cost, exact }) => (
        <button
          key={key}
          aria-pressed={key === method}
          onClick={() => setMethod(key)}
          style={{
            display: "block",
            width: "100%",
            textAlign: "left",
            border: 0,
            borderTop: rule,
            padding: "10px 0",
            background: "transparent",
            color: key === method ? accent : "inherit",
            cursor: "pointer",
          }}
        >
          <span
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 15,
            }}
          >
            {names[key] || key}
            <span style={{ ...mono, whiteSpace: "nowrap" }}>
              {key in item.guesses ? exact + "/" + rows.length : "—"} · {cost}
            </span>
          </span>
          <span
            style={{
              display: "block",
              marginTop: 7,
              background: "var(--tk-line)",
              height: 5,
            }}
          >
            <span
              style={{
                display: "block",
                width: (100 * cost) / largest + "%",
                background: key === method ? accent : "var(--tk-text-2)",
                height: "100%",
              }}
            />
          </span>
        </button>
      ))}
      <p style={{ marginBlock: 16, fontSize: 15 }}>
        Every search finished with the exact answer. When the inputs are public,
        direct arithmetic solves all {rows.length} with zero service calls.
        Checks exclude model inference and tree construction. We count queries.
      </p>
      <section
        style={{ background: "var(--tk-panel)", padding: 20, border: rule }}
      >
        <h2 style={{ fontSize: 25, marginBottom: 12 }}>Replay one decision</h2>
        <select
          aria-label="Decision"
          style={{ ...control, width: "100%" }}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {rows.map((r, i) => (
            <option key={i} value={i}>
              {r.date} · {r.name} · {r.previous} → {r.answer}
            </option>
          ))}
        </select>
        <div
          style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}
        >
          <button
            style={control}
            onClick={() => first((r) => r.previous !== r.answer)}
          >
            First change
          </button>
          {rows.some((r) => delta(r) < 0) && (
            <button style={control} onClick={() => first((r) => delta(r) < 0)}>
              First loss
            </button>
          )}
        </div>
        <div aria-live="polite">
          <p style={{ marginBlock: 16 }}>{item.task}</p>
          <strong>
            {names[method] || method} · {item.traces[method].length} checks
          </strong>
          <ol
            style={{
              padding: 0,
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginBlock: 16,
              listStyle: "none",
            }}
          >
            {item.traces[method].map((x, i) => (
              <li
                key={i}
                style={{
                  ...mono,
                  border: rule,
                  padding: 7,
                  color: x <= item.answer ? accent : "inherit",
                }}
              >
                {x} {x <= item.answer ? "yes" : "no"}
              </li>
            ))}
          </ol>
          <p>
            {item.answer} passes and {item.answer + 1} fails.
          </p>
        </div>
      </section>
      <h2 style={{ fontSize: 25, margin: "28px 0 10px" }}>{(proof[0] as { h2: string }).h2}</h2>
      {proof.slice(1).map((b, i) => (
        <p key={i} style={i === 1 ? { marginBlock: 16 } : undefined}>{(b as { p: string }).p}</p>
      ))}
      <nav
        style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 18 }}
      >
        {sources.map(([label, url]) => (
          <a key={url} style={link} href={url} download={url === "/inheritance.json" || undefined}>
            {label}
          </a>
        ))}
      </nav>
    </article>
  );
}
