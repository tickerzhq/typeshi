"use client";

import { useRef, useState } from "react";
import { csvColumns, localReplay } from "@/lib/csvReplay";
import type { LeanReplayRequest } from "@/lib/types";
import controls from "./Playground.module.css";

export default function CsvPicker({ onApply }: { onApply: (input: LeanReplayRequest) => void }) {
  const read = useRef(0);
  const [columns, setColumns] = useState<ReturnType<typeof csvColumns>>([]);
  const [choice, setChoice] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const column = columns[choice];

  async function select(file?: File) {
    const current = ++read.current;
    setColumns([]);
    setError("");
    setBusy(false);
    if (!file) return;
    if (file.size > 1_048_576) {
      setError("Choose a CSV file of 1 MiB or less.");
      return;
    }
    setBusy(true);
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (current !== read.current) return;
      const parsed = csvColumns(text);
      setColumns(parsed);
      setChoice(Math.max(0, parsed.findIndex((c) => !c.error)));
    } catch (err) {
      if (current === read.current)
        setError(err instanceof TypeError || !(err instanceof Error) ? "Choose a readable UTF-8 CSV file." : err.message);
    } finally {
      if (current === read.current) setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 rounded-card border border-line-strong bg-raised p-4 sm:p-6">
      <p className="m-0 max-w-[70ch] text-ink-2">
        Choose up to 512 rows with a header, one record per line. Use a comma-separated UTF-8 file with dates
        like <code>2026-10-24</code> or ISO timestamps. The file stays on this device.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid min-w-0 max-w-full gap-2 text-small text-ink-2">
          Local CSV file
          <input type="file" accept=".csv,text/csv" onChange={(event) => select(event.target.files?.[0])}
            className="min-h-11 w-full min-w-0 cursor-pointer truncate font-sans text-body text-ink file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-control file:border file:border-line-strong file:bg-sunk file:px-4 file:font-sans file:text-small file:text-ink file:hover:bg-hover" />
        </label>
        {column && (
          <label className="grid min-w-0 max-w-full gap-2 text-small text-ink-2">
            Date column
            <select value={choice} onChange={(event) => setChoice(Number(event.target.value))}
              className="min-h-11 w-full min-w-0 max-w-full cursor-pointer rounded-control border border-line-strong bg-sunk px-3 font-sans text-body text-ink">
              {columns.map((c, i) => <option key={i} value={i}>{c.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {busy && <div role="status">Reading dates…</div>}
      {(error || column?.error) && <div role="alert" className="text-error">{error || column.error}</div>}
      {column && !column.error && (
        <>
          <p className="m-0 max-w-[70ch] text-ink-2">
            <strong className="text-ink">{column.dates.length} {column.dates.length === 1 ? "row" : "rows"}.</strong>{" "}
            Each row counts once on its written date, without time zone conversion. The receipt hashes a new CSV
            containing only these dates. Anyone you share the proof with can see the dates and counts.
          </p>
          <button type="button" className={`${controls.btn} ${controls.primary} min-h-11 justify-self-start`}
            onClick={() => onApply(localReplay(column.dates))}>
            Count and generate proof
          </button>
        </>
      )}
    </div>
  );
}
