"use client";

import { useState } from "react";
import Glyph from "@/components/ui/Glyph";
import ReplaySeal from "@/components/ReplaySeal";
import permits from "../../public/recount/perm.json";
import rentals from "../../public/recount/strpa.json";
import permitRows from "../../public/recount/perm.rows.json";
import rentalRows from "../../public/recount/strpa.rows.json";
import { count as countPermits } from "@/generated/recount/perm.count";
import { count as countRentals } from "@/generated/recount/strpa.count";

// The two counters are unmodified copies of the ones Tickerz publishes for independent recounts.
const SOURCE = "https://github.com/tickerzhq/tickerz-open/blob/617f64c9120fae4fec965a21b5388365aa00cc5b/oracle/src/data/typeshi/factory";
const INDEXES = [
  { ...permits, rows: permitRows, count: countPermits, name: "permit filings" },
  { ...rentals, rows: rentalRows, count: countRentals, name: "rental applications" },
];
type Index = (typeof INDEXES)[number];
type Run = { counts: Map<string, number>; omitted: boolean; mismatch?: string };
const month = Array.from({ length: 31 }, (_, i) => "2026-10-" + String(i + 1).padStart(2, "0"));
const date = (period: string) => "Oct " + Number(period.slice(-2));
const integer = (n: number) => n.toLocaleString("en-US");

function recount(index: Index, omitted: boolean): Run {
  // Drop a real record on the busiest date in a local copy. Always compare to the untouched register.
  const peak = index.reported.reduce((a, b) => a.value >= b.value ? a : b);
  const records: Record<string, string>[] = index.rows.slice();
  if (omitted) {
    const row = records.findIndex((r) => r[index.field].startsWith(peak.period));
    if (row >= 0) records.splice(row, 1);
  }
  const counts = index.count(JSON.stringify(records), { since: index.start, today: "2026-11-01" });
  const reported = new Map(index.reported.map(({ period, value }) => [period, value]));
  const mismatch = month.find((day) => counts.get(day) !== reported.get(day));
  return { counts, omitted, mismatch };
}

function Chart({ index, run }: { index: Index; run: Run | null }) {
  const [cursor, setCursor] = useState<number | null>(null);
  const recorded = new Map(index.reported.map(({ period, value }) => [period, value]));
  const high = Math.ceil(Math.max(...recorded.values()) / 10) * 10;
  const active = cursor ?? (run?.mismatch ? month.indexOf(run.mismatch) : -1);
  const value = (day: string) => run ? run.counts.get(day) : recorded.get(day);
  const label = (day: string) => `${date(day)} · ${value(day) ?? "No reading"}`;

  return (
    <div className="mt-4">
      <div className="relative h-28 pr-7 sm:h-32">
        {[high, high / 2, 0].map((n) => (
          <div key={n} className="pointer-events-none absolute right-0 left-0 flex -translate-y-1/2 items-center" style={{ top: `${100 - (n / high) * 100}%` }}>
            <span className="grow border-0 border-t border-dashed border-line-strong" />
            <span className="w-7 text-right font-mono text-label text-ink-3">{n}</span>
          </div>
        ))}
        <div className="relative flex h-full items-end gap-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-text sm:gap-1">
          {month.map((day, i) => {
            const v = value(day);
            const changed = day === run?.mismatch;
            return (
              <span key={day} aria-hidden="true"
                className={`grow rounded-t-[2px] transition-[height,opacity] motion-reduce:transition-none ${changed ? "bg-error" : v === undefined ? "bg-ink-3" : "bg-brand-text"} ${active === -1 || active === i || changed ? "" : "opacity-45"}`}
                style={{ height: v === undefined ? "2px" : `${(v / high) * 100}%` }}
              />
            );
          })}
          <input aria-label="Inspect daily readings" type="range" min={0} max={month.length - 1}
            value={Math.max(active, 0)} aria-valuetext={label(month[Math.max(active, 0)])}
            className="absolute inset-0 m-0 h-full w-full cursor-crosshair opacity-0"
            onChange={(e) => setCursor(Number(e.target.value))}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setCursor(Math.max(0, Math.min(30, Math.floor(((e.clientX - rect.left) / rect.width) * 31))));
            }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") setCursor(null); }}
            onFocus={() => setCursor((current) => current ?? Math.max(active, 0))}
            onBlur={() => setCursor(null)} />
        </div>
      </div>
      <div className="mt-2 flex justify-between pr-7 font-mono text-label text-ink-3" aria-hidden="true">
        <span>Oct 1</span>
        <span className={active >= 0 ? "text-brand-text" : ""}>{active >= 0 ? label(month[active]) : "Oct 16"}</span>
        <span>Oct 31</span>
      </div>
    </div>
  );
}

export default function TickerzRecount() {
  const [index, setIndex] = useState(INDEXES[0]);
  const [run, setRun] = useState<Run | null>(null);
  const slug = index.ticker.toLowerCase();
  const discrepancy = run?.mismatch;
  const total = run ? [...run.counts.values()].reduce((sum, n) => sum + n, 0) : index.reported.reduce((sum, r) => sum + r.value, 0);
  const reading = index.reported.find((d) => d.period === discrepancy);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="text-small text-ink-2">New Orleans · October 2026</div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Tickerz index">
          {INDEXES.map((item) => (
            <button key={item.ticker} type="button" aria-pressed={index === item}
              onClick={() => { if (item !== index) { setIndex(item); setRun(null); } }}
              className="min-h-11 cursor-pointer rounded-control border border-transparent bg-transparent px-2 text-body text-ink-2 hover:bg-hover aria-pressed:border-line-strong aria-pressed:bg-raised aria-pressed:text-brand-text">
              <code className="text-small">${item.ticker}</code>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="text-title leading-tight tracking-tight tabular-nums">{integer(total)}</span>
        {run?.omitted ? (
          <span className="inline-flex min-h-11 items-center text-body text-ink-2">rows in your copy</span>
        ) : (
          <a href={`https://tickerz.com/x/${slug}`} className="inline-flex min-h-11 items-center gap-1 text-body text-ink-2 no-underline hover:underline">
            {index.name}<Glyph name="out" />
          </a>
        )}
      </div>
      <div className="my-2 flex flex-wrap gap-x-4 font-mono text-code leading-relaxed">
        <code><span className="text-brand-text">period day</span> = {index.field};</code>
        <code className="text-brand-text">count rows;</code>
      </div>
      <Chart key={slug} index={index} run={run} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <button type="button" onClick={() => setRun(recount(index, !!run && !run.omitted))}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border-0 bg-brand px-4 text-body font-medium text-on-brand hover:bg-brand-hover">
          <Glyph name={!run ? "play" : run.omitted ? "reset" : "remove"} />{!run ? "Run recount" : run.omitted ? "Restore row" : "Remove one row"}
        </button>
        <div role="status" className="min-w-0 text-small">
          {!run ? (
            <span className="text-ink-2">{index.reported.length} reported days</span>
          ) : discrepancy ? (
            <span className="flex items-center gap-2 text-error"><Glyph name="warning" />
              {date(discrepancy)} · {run.counts.get(discrepancy) ?? "Missing"} here, {reading?.value ?? "missing"} on Tickerz
            </span>
          ) : (
            <span className="flex items-center gap-2 text-brand-text"><Glyph name="done" />
              All {run.counts.size} days match Tickerz
            </span>
          )}
        </div>
      </div>
      <p className="mt-3 mb-0 text-small text-ink-2">
        <a href={`/recount/${slug}.rows.json`} download>City rows</a>{" · "}
        <a href={`/recount/${slug}.shi`} download>Rule</a>{" · "}
        <a href={`${SOURCE}/${slug}.count.ts`}>Counter</a>{" · "}
        <a href={`/recount/${slug}.json`} download>Tickerz snapshot</a>
      </p>
      <p className="mt-1 mb-0 text-small text-ink-2">
        <a href="/recount/october.lean" download>Download the Lean proof</a> to check the original daily counts against the archived dates.
        {run?.omitted && " Your edit stays outside the proof."}
        <ReplaySeal />
      </p>
      {index.reported.length < month.length && <p className="mt-1 mb-0 text-small text-ink-2">Gaps are dates without a reported count.</p>}
    </div>
  );
}
