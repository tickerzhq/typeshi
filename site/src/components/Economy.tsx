"use client";

import { useState } from "react";
import { count as jobs } from "@/generated/recount/jobs.count";
import { count as unemp } from "@/generated/recount/unemp.count";
import { count as cpi } from "@/generated/recount/cpi.count";
import { count as core } from "@/generated/recount/corecpi.count";
import bls from "../../public/recount/bls.json";
import snapshot from "../../public/recount/economy.json";
import Glyph from "./ui/Glyph";

const counters = { JOBS: jobs, UNEMP: unemp, CPI: cpi, CORECPI: core };
const dates = snapshot[0].reported.map(({ period }) => period);
const release = JSON.stringify(bls);
const rows = snapshot.map(({ ticker, reported }) => {
  const values = counters[ticker as keyof typeof counters](release, { since: dates[0], today: "2026-12-13" });
  return { ticker, values, matches: reported.filter(({ period, value }) => values.get(period) === value).length };
});
const matched = rows.reduce((n, row) => n + row.matches, 0);
const total = dates.length * rows.length;
const month = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function format(name: string, value: number | undefined) {
  if (value === undefined) return "No reading";
  const change = name !== "UNEMP" && value > 0 ? "+" : "";
  return change + (name === "JOBS" ? value.toLocaleString("en-US") : value.toFixed(1) + "%");
}

export default function Economy({ series }: { series: { ticker: string; label: string }[] }) {
  const [date, setDate] = useState(dates[dates.length - 1]);
  return (
    <section aria-label="U.S. economy" className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <span className="font-mono text-code text-ink-3">U.S. economy</span>
        <select className="min-h-11 max-w-full cursor-pointer border-0 bg-page font-sans text-small text-ink" aria-label="Economic release month" value={date} onChange={(e) => setDate(e.target.value)}>
          {dates.slice().reverse().map((d) => <option key={d} value={d}>{month.format(new Date(d))}</option>)}
        </select>
      </div>
      <ul className="@container m-0 list-none border-t border-line p-0" aria-live="polite">
        {series.map(({ ticker, label }) => (
          <li key={ticker} className="border-b border-line">
            <a href={`https://tickerz.com/x/${ticker.toLowerCase()}`} className="group grid min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-2 text-small no-underline @[20em]:grid-cols-[8ch_minmax(0,1fr)_auto_auto] sm:text-body">
              <code className="text-brand-text">${ticker}</code>
              <span className="col-span-full row-start-2 text-ink-2 group-hover:text-ink @[20em]:col-span-1 @[20em]:row-start-auto">{label}</span>
              <span className="ml-auto font-mono tabular-nums">{format(ticker, rows.find((r) => r.ticker === ticker)?.values.get(date))}</span>
              <Glyph name="out" className="text-ink-3 group-hover:text-ink" />
            </a>
          </li>
        ))}
      </ul>
      <p className="mb-0 mt-3 text-small text-ink-2">
        <span className={matched === total ? "text-brand-text" : "text-error"}>{matched} of {total} readings match Tickerz.</span>{" "}
        <a href="/recount/bls.json" download>BLS data</a> · <a href="/recount/economy.json" download>Tickerz data</a>
      </p>
      <p className="mb-0 mt-1 text-small text-ink-3">January to November 2026, including revisions through Dec 13.</p>
    </section>
  );
}
