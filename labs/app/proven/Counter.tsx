"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import data from "../../public/proven.json";
import {load, run} from "../../engine/x86.mjs";

const start = data.refusals.day;
const format = (n: number) => n.toLocaleString("en-US");
const date = (day: string) => new Date(day + "T00:00:00Z").toLocaleDateString("en-US", {month: "long", day: "numeric", timeZone: "UTC"});
const after = (day: string) => new Date(Date.parse(day + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
const first = Uint8Array.from(atob(data.program), (c) => c.charCodeAt(0));
const breaks = data.refusals.breaks.filter((b) => b.name !== "control");
const names: Record<string, string> = {rule: "The rule", program: "The program", answer: "The answer", limit: "The size limit", hole: "The proof"};
const blank = new Date(data.days[0].day + "T00:00:00Z").getUTCDay();

type Answer = {file: string; day: string} & ({printed: number; steps: number; read: number} | {error: string});

export default function Counter() {
  const [day, setDay] = useState(start);
  const [file, setFile] = useState(data.rows);
  const [answer, setAnswer] = useState<Answer>();
  const [broken, setBroken] = useState(breaks[0].name);
  const box = useRef<HTMLTextAreaElement>(null);
  const item = data.days.find((d) => d.day === day)!;
  const program = useMemo(() => {
    const bytes = first.slice();
    for (const [i, b] of item.changes) bytes[i] = b;
    return load(bytes);
  }, [item]);

  useEffect(() => {
    // A pause while someone types, then the whole file again.
    const wait = setTimeout(() => {
      try {
        const {printed, steps, read} = run(program, new TextEncoder().encode(file));
        setAnswer({file, day, printed: Number(printed), steps, read});
      } catch (error) {
        setAnswer({file, day, error: (error as Error).message});
      }
    }, 60);
    return () => clearTimeout(wait);
  }, [program, file, day]);

  // Bring the day's first row to the top of the box.
  const show = (text: string, to: string) => {
    const el = box.current, at = text.indexOf("\n" + to);
    if (!el || at < 0) return;
    const line = text.slice(0, at + 1).split("\n").length - 1;
    const pad = parseFloat(getComputedStyle(el).paddingTop);
    el.scrollTop = pad + (line * (el.scrollHeight - 2 * pad)) / text.split("\n").length;
  };
  useEffect(() => show(data.rows, start), []);

  const changed = file !== data.rows;
  const now = answer?.file === file && answer.day === day ? answer : undefined;
  const move = file.includes("\n" + day);
  const said = breaks.find((b) => b.name === broken)!;

  return <>
    <fieldset className="proven-days">
      <legend>October 2026</legend>
      <div>
        {data.days.map((d, i) => <button key={d.day} type="button" aria-pressed={d.day === day} aria-label={date(d.day)}
          style={i ? undefined : {gridColumnStart: blank + 1}} onClick={() => { setDay(d.day); show(file, d.day); }}>{i + 1}</button>)}
      </div>
    </fieldset>

    <p className="proven-rule">{item.sentence}</p>

    <div className="proven-answer" aria-live="polite">
      <strong>{!now ? "…" : "error" in now ? "Stopped" : format(now.printed)}</strong>
      <p>{!now ? "The program is reading the file."
        : "error" in now ? `The page stopped the program: ${now.error}.`
        : now.printed === -1 ? "Minus 1 means the column is gone. The program refuses to call that zero."
        : `The program printed this after reading ${format(now.read)} bytes in ${format(now.steps)} instructions.`}</p>
      <p>{changed ? `This is no longer the file Tickerz counted. It published ${format(item.published)} for ${date(day)}. The proof still holds, because it was never about one file.`
        : `Tickerz published ${format(item.published)} for ${date(day)}.`}</p>
    </div>

    <label className="proven-file" htmlFor="rows">The file it reads. Change any row.</label>
    <textarea id="rows" ref={box} rows={7} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={file} onChange={(e) => setFile(e.target.value)}/>
    <div className="proven-actions">
      <button type="button" disabled={!move} onClick={() => setFile(file.replace("\n" + day, "\n" + after(day)))}>Move one row to {date(after(day))}</button>
      <button type="button" disabled={!file.startsWith("filingdate\n")} onClick={() => { setFile(file.replace("filingdate", "date")); if (box.current) box.current.scrollTop = 0; }}>Rename the column</button>
      <button type="button" disabled={!changed} onClick={() => { setFile(data.rows); show(data.rows, day); }}>Restore the file</button>
    </div>

    <h2>Now break something else</h2>
    <p>Lean gets the program and its proof together. Choose what to break in the {date(data.refusals.day)} program and read what Lean said.</p>
    <div className="proven-actions" role="group" aria-label="What to break">
      {breaks.map((b) => <button key={b.name} type="button" aria-pressed={b.name === broken} onClick={() => setBroken(b.name)}>{names[b.name]}</button>)}
    </div>
    <div aria-live="polite">
      <p><b>Refused.</b> {said.what}</p>
      <pre tabIndex={0} aria-label="What Lean said">{said.said}</pre>
    </div>
    <p className="proven-note">Recorded from Lean {data.refusals.lean} on {data.refusals.recorded}. This page does not run Lean.</p>
  </>;
}
