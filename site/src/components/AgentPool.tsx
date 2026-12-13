"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { checkContribution, parseContribution } from "@/lib/contribution";
import { learnTranslation } from "@/lib/translate";
import { challenge } from "../../public/lab/join.json";
import Glyph from "./ui/Glyph";

const repo = "https://github.com/tickerzhq/typeshi";
const endpoint = "https://api.github.com/repos/tickerzhq/typeshi/pulls?state=open&per_page=30&sort=created&direction=desc";
const examples = challenge.trainingInputs;
const heldOut = Array.from({ length: 256 }, (_, i) => i).filter(i => !examples.includes(i));
type Entry = { pr: number | null; table: number[] };

function score(table: number[]) {
  const decode = learnTranslation(examples.map(i => [table[i], i]));
  return heldOut.filter(i => decode(table[i]) === i).length;
}

function readPulls(data: unknown) {
  if (!Array.isArray(data)) throw new Error("Unexpected GitHub response");
  const entries: Entry[] = [];
  const seen = new Set<number>();
  for (const pull of data.slice(0, 30)) {
    const pr = pull?.number;
    if (!Number.isSafeInteger(pr) || pr <= 0 || seen.has(pr) || typeof pull.body !== "string") continue;
    const table = parseContribution(pull.body);
    if (!table) continue;
    entries.push({ pr, table });
    seen.add(pr);
  }
  return entries;
}

function results(accepted: number[][], open: Entry[]) {
  const seen = new Set<string>();
  const rows = [];
  for (const { pr, table } of [...accepted.map(table => ({ pr: null, table })), ...open]) {
    if (!checkContribution(table)) continue;
    const key = table.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ pr, hits: score(table) });
    if (rows.length === 30) break;
  }
  return rows;
}

export default function AgentPool({ accepted = [] }: { accepted?: number[][] }) {
  const [open, setOpen] = useState<Entry[]>([]);
  const [state, setState] = useState<"pending" | "ready" | "offline">("pending");
  const active = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    const timer = window.setTimeout(() => request.abort(), 6000);
    setState("pending");
    try {
      const response = await fetch(endpoint, {
        credentials: "omit", referrerPolicy: "no-referrer", signal: request.signal, cache: "no-store",
      });
      if (!response.ok) throw new Error("GitHub unavailable");
      const entries = readPulls(await response.json());
      if (active.current !== request) return;
      setOpen(entries);
      setState("ready");
    } catch {
      if (active.current !== request) return;
      setOpen([]);
      setState("offline");
    } finally {
      window.clearTimeout(timer);
      if (active.current === request) active.current = null;
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5 * 60 * 1000);
    return () => {
      window.clearInterval(timer);
      active.current?.abort();
      active.current = null;
    };
  }, [refresh]);

  const rows = results(accepted, open);
  return (
    <div className="min-w-0 overflow-hidden rounded-card border border-line-strong bg-terminal [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line bg-raised px-3 py-1 sm:px-5">
        <h3 className="m-0 text-body font-medium text-ink">Signal pool</h3>
        <button type="button" disabled={state === "pending"} onClick={refresh}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent px-1 text-small text-brand-text hover:underline disabled:cursor-default disabled:text-ink-2">
          <Glyph name="reset" /> Refresh
        </button>
      </div>
      <div className="px-3 py-4 sm:px-5">
        <p className="m-0 text-body font-medium">Bit reorder and flip decoder</p>
        <p className="mt-1 mb-3 text-small text-ink-2">
          A simple decoder learns from 16 examples. Scores count exact matches on the other 240 inputs, separately from AI predictions.
        </p>
        <p role="status" className="m-0 text-small text-ink-2">
          {state === "pending" ? "Checking open pull requests…" : state === "offline"
            ? "GitHub unavailable. Refresh to try again."
            : rows.some(row => row.pr !== null) ? "Showing scores from recent open pull requests."
            : "No new signals in recent open pull requests."}
        </p>
        {rows.length > 0 && (
          <ul aria-label="Decoder scores" className="m-0 mt-3 max-h-56 list-none overflow-auto p-0" tabIndex={0}>
            {rows.map(({ pr, hits }, i) => (
              <li key={pr ?? `merged-${i}`} className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 border-t border-line text-small">
                {pr === null ? <span>Merged {i + 1}</span> :
                  <a href={`${repo}/pull/${pr}`} className="inline-flex min-h-11 items-center gap-1 text-brand-text">
                    PR #{pr} <Glyph name="out" />
                  </a>}
                <span className="font-mono tabular-nums">{hits}/{heldOut.length}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-line px-3 py-2 text-small sm:px-5">
        <a href="/lab/join.json" className="inline-flex min-h-11 items-center gap-2 text-brand-text">
          <Glyph name="code" /> Get the task
        </a>
        <a href={`${repo}/compare`} className="inline-flex min-h-11 items-center gap-2 text-ink-2 hover:text-ink">
          <Glyph name="github" /> Open a pull request <Glyph name="out" />
        </a>
      </div>
    </div>
  );
}
