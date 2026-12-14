"use client";

import { useId, useRef, useState } from "react";
import Glyph from "@/components/ui/Glyph";
import { compiler } from "@/lib/compiler";
import { LOCAL_TERMS } from "@/lib/csvReplay";
import type { LeanReplayRequest, LeanReplayResult } from "@/lib/types";
import CopyButton from "./CopyButton";
import CsvPicker from "./CsvPicker";
import controls from "./Playground.module.css";
import s from "./LeanReplay.module.css";

const SCOPE = "Lean checks daily row counts against the normalized dates in the proof. CSV parsing and source authenticity are outside that check.";

function receipt(input: LeanReplayRequest, result: Extract<LeanReplayResult, { ok: true }>) {
  return JSON.stringify({
    ticker: result.ticker,
    window: { start_inclusive: input.since, end_exclusive: input.today },
    readings: result.readings,
    sha256: { rule: result.rule_hash, counter_bindings: result.code_hash, csv_bytes: result.source_hash },
    lean: { scope: SCOPE, checked: false, proof: result.proof },
  }, null, 2);
}

export default function LeanReplay({ example }: { example: LeanReplayRequest }) {
  const id = useId();
  const next = useRef(0);
  const [input, setInput] = useState(example);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<LeanReplayResult | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [local, setLocal] = useState(false);

  function set(values: LeanReplayRequest) {
    next.current++;
    setInput(values);
    setResult(null);
    setPending(false);
  }

  async function generate(values: LeanReplayRequest) {
    const request = ++next.current;
    setPending(true);
    setResult(null);
    try {
      const replay = await compiler().leanReplay(values);
      if (request === next.current) setResult(replay);
    } catch {
      if (request === next.current) setResult({ ok: false, error: "The browser compiler couldn't load. Reload and try again.", diags: [] });
    } finally {
      if (request === next.current) setPending(false);
    }
  }

  function download(name: string, data: string, type: string) {
    const url = URL.createObjectURL(new Blob([data], { type: `${type};charset=utf-8` }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className={s.replay} aria-label="Daily row-count replay">
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className={`${controls.btn} min-h-11`} aria-expanded={choosing}
          onClick={() => setChoosing(!choosing)}>
          <Glyph name={choosing ? "close" : "upload"} />{choosing ? "Cancel" : local ? "Choose another CSV" : "Try your own CSV"}
        </button>
        <p className="m-0 max-w-[65ch] text-small text-ink-2" id={`${id}-sample`}>
          {choosing ? "Pick a date column and typeshi writes the counting rule for you."
            : local ? "The receipt hashes the CSV shown here. Imported dates keep their original calendar day."
            : "This archived two-day sample of New Orleans permit filings may differ from current city records. You can also paste a daily rule and up to 512 dated rows."}
        </p>
      </div>
      {choosing ? <CsvPicker onApply={(values) => {
        setChoosing(false);
        setLocal(true);
        set(values);
        void generate(values);
      }} /> : <>
      <form onSubmit={(event) => { event.preventDefault(); void generate(input); }} aria-describedby={`${id}-sample`}>
        <div className={s.panes}>
          <label className={s.pane}>
            <span>TypeShi rule <code>.shi</code></span>
            <textarea value={input.src} spellCheck={false} autoCapitalize="off" maxLength={65_536} required onChange={(event) => set({ ...input, src: event.target.value })} />
          </label>
          <label className={s.pane}>
            <span>Source rows <code>.csv</code></span>
            <textarea value={input.csv} spellCheck={false} autoCapitalize="off" maxLength={1_048_576} required onChange={(event) => set({ ...input, csv: event.target.value })} />
          </label>
        </div>
        <div className={s.controls}>
          <label>Start date <input type="date" required value={input.since} onChange={(event) => set({ ...input, since: event.target.value })} /></label>
          <label>As-of date <input type="date" required value={input.today} onChange={(event) => set({ ...input, today: event.target.value })} /></label>
          <div className={s.actions}>
            <button type="submit" className={`${controls.btn} ${controls.primary}`} disabled={pending}>Generate Lean proof</button>
            <button type="button" className={controls.btn} onClick={() => { setLocal(false); set(example); }}>Reset example</button>
          </div>
        </div>
        <p className={s.note}>The start date is included. The as-of date is excluded.</p>
      </form>
      <div className={s.status} role="status">
        {pending ? "Generating proof…" : result?.ok ? `Generated replay for $${result.ticker} with ${result.readings.length} daily readings.` : ""}
      </div>
      {result && !result.ok && <pre className={s.error} role="alert">{result.diags.length ? result.diags.map((d) => d.rendered.trimEnd()).join("\n\n") : result.error}</pre>}
      {result?.ok && (
        <section className={s.result} aria-labelledby={`${id}-result`}>
          <header className={s.resultHead}>
            <h2 id={`${id}-result`}>${result.ticker} readings</h2>
            <div className={s.actions}>
              <CopyButton className={controls.btn} text={result.proof} label="Lean proof" />
              {local && <>
                <button type="button" className={controls.btn} onClick={() => download("local.shi", input.src, "text/plain")}>Download .shi</button>
                <button type="button" className={controls.btn} onClick={() => download("dates.csv", input.csv, "text/csv")}>Download .csv</button>
              </>}
              <button type="button" className={controls.btn} onClick={() => download("replay.lean", result.proof, "text/plain")}>Download .lean</button>
              <button type="button" className={controls.btn} onClick={() => download("receipt.json", receipt(input, result), "application/json")}>
                Download receipt (.json)
              </button>
            </div>
          </header>
          <div className={s.tally}>
            <table>
              <thead><tr><th scope="col">Date</th><th scope="col">Rows</th></tr></thead>
              <tbody>{result.readings.map(({ period, value }) => <tr key={period}><td><time dateTime={period}>{period}</time></td><td>{value}</td></tr>)}</tbody>
            </table>
            {!result.readings.length && <p className={s.note}>No dated rows fall inside this window.</p>}
          </div>
          <p className={s.note}>The unsigned receipt bundles the date range, readings, hashes and Lean proof. The browser exports these files without running Lean.</p>
          <p className={s.note}>To check the proof, run <code>lean replay.lean</code> with Lean 4.36.0. {SCOPE}</p>
          <pre className={s.proof} aria-label="Generated Lean source" tabIndex={0}><code>{result.proof}</code></pre>
          <details className={s.details}>
            <summary>Replay hashes</summary>
            <dl>
              <div><dt>Rule</dt><dd><code>{result.rule_hash}</code></dd></div>
              <div><dt>Counter bindings</dt><dd><code>{result.code_hash}</code></dd></div>
              <div><dt>CSV bytes</dt><dd><code>{result.source_hash}</code></dd></div>
            </dl>
          </details>
        </section>
      )}
      </>}
      <p id="local-terms" className="mb-0 mt-6 text-small text-ink-2">For imported data, the generated rule uses these terms. {LOCAL_TERMS}</p>
    </section>
  );
}
