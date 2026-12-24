"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import data from "../../public/proven.json";
import {load, run} from "../../engine/x86.mjs";
import Bytes from "./Bytes";

const start = data.refusals.day;
const format = (n: number) => n.toLocaleString("en-US");
const date = (day: string) => new Date(day + "T00:00:00Z").toLocaleDateString("en-US", {month: "long", day: "numeric", timeZone: "UTC"});
const after = (day: string) => new Date(Date.parse(day + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
const first = Uint8Array.from(atob(data.program), (c) => c.charCodeAt(0));
const marked = [...new Set(data.days.flatMap((d) => d.changes.map(([i]) => i)))];
const blank = new Date(data.days[0].day + "T00:00:00Z").getUTCDay();

// The breaks in the order the page offers them, each with its button and what the answer comes to in plain words.
const names: Record<string, [button: string, why: string]> = {
  answer: ["The answer", "The proof gives the rule’s own count, so it does not fit a claim of one more."],
  limit: ["The size limit", "The proof needs the limit, so it does not fit a claim without one."],
  rule: ["The rule", "Lean built the program for the new rule, and it is not this program."],
  program: ["The program", "Lean built the program for the rule, and its bytes are not these."],
  hole: ["The proof", "Lean alone only warns about this and ends without an error. The check that ships with the program refuses it, because the list of axioms now names sorryAx, the mark of a missing proof."],
};
// The program runs on the page's own thread, one step at a time. A file twice the size of the real one stays quick.
const LIMIT = 64_000;
const breaks = Object.keys(names).map((name) => data.refusals.breaks.find((b) => b.name === name)!);

type Answer = {file: string; day: string; fail: boolean} & ({printed: string; status: number; steps: number; read: number} | {error: string});

export default function Counter() {
  const [day, setDay] = useState(start);
  const [file, setFile] = useState(data.rows);
  const [fail, setFail] = useState(false);
  const [answer, setAnswer] = useState<Answer>();
  const [broken, setBroken] = useState(breaks[0].name);
  const box = useRef<HTMLTextAreaElement>(null);
  const item = data.days.find((d) => d.day === day)!;
  const bytes = useMemo(() => {
    const bytes = first.slice();
    for (const [i, b] of item.changes) bytes[i] = b;
    return bytes;
  }, [item]);
  const program = useMemo(() => load(bytes), [bytes]);

  useEffect(() => {
    // A pause while someone types, then the whole file again.
    const wait = setTimeout(() => {
      try {
        const input = new TextEncoder().encode(file);
        if (input.length > LIMIT) throw new Error(`the file is over ${format(LIMIT)} bytes, more than this page reads at once`);
        setAnswer({file, day, fail, ...run(program, input, fail ? {failAt: Math.floor(input.length / 2) + 1} : {})});
      } catch (error) {
        setAnswer({file, day, fail, error: (error as Error).message});
      }
    }, 60);
    return () => clearTimeout(wait);
  }, [program, file, day, fail]);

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
  const now = answer?.file === file && answer.day === day && answer.fail === fail ? answer : undefined;
  const said = breaks.find((b) => b.name === broken)!;
  // A button with nothing to do stays in place for the keyboard, so pressing it never loses the reader's spot.
  const action = (ready: boolean, act: () => void) => ({type: "button" as const, "aria-disabled": !ready, onClick: () => { if (ready) act(); }});

  return <>
    <div className="proven-tool">
      <section aria-labelledby="proven-rule">
        <h2 id="proven-rule">A rule</h2>
        <p>Count the rows whose filing date begins with {date(day)}, 2026.</p>
        <fieldset className="proven-days">
          <legend>October 2026</legend>
          <div>
            {data.days.map((d, i) => <button key={d.day} type="button" aria-pressed={d.day === day} aria-label={date(d.day)}
              style={i ? undefined : {gridColumnStart: blank + 1}} onClick={() => { setDay(d.day); show(file, d.day); }}>{i + 1}</button>)}
          </div>
        </fieldset>
        <code>{item.sentence}</code>
      </section>
      <section aria-labelledby="proven-program">
        <h2 id="proven-program">becomes a program</h2>
        <p>This is all of it, {format(bytes.length)} bytes. Only the marked ones differ between these days.</p>
        <Bytes program={bytes} marked={marked} label={`The ${format(bytes.length)} bytes of the program for ${date(day)}, drawn in order. ${marked.length} of them differ between days.`}/>
      </section>
      <section aria-labelledby="proven-answer">
        <h2 id="proven-answer">with a proven answer</h2>
        <div className="proven-answer" aria-live="polite">
          <strong>{!now ? "…" : "error" in now ? "Stopped" : now.status !== 0 ? "No answer" : format(Number(now.printed))}</strong>
          <p>{!now ? "The program is reading the file."
            : "error" in now ? `The page stopped the program: ${now.error}.`
            : now.status !== 0 ? `A read failed after ${format(now.read)} bytes. The program printed nothing and ended with status ${now.status}, so half a file never becomes a count.`
            : Number(now.printed) === -1 ? "Minus 1 means the column is gone. The program refuses to call that zero."
            : changed ? `Counted from your file. For the real one Tickerz published ${format(item.published)}.`
            : `Tickerz published ${format(item.published)} for ${date(day)}.`}</p>
        </div>
        <p className="proven-note">Lean {data.refusals.lean} checked the proof: for any file under 2^61 bytes, the program prints the rule’s count, or nothing if a read fails.</p>
      </section>
    </div>

    <h2>Change the file</h2>
    <label className="proven-file" htmlFor="rows">The program reads this file. Change any row: the count changes and the proof still holds, because it was never about one file.</label>
    <textarea id="rows" ref={box} rows={7} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={file} onChange={(e) => setFile(e.target.value)}/>
    <div className="proven-actions">
      <button {...action(file.includes("\n" + day), () => setFile(file.replace("\n" + day, "\n" + after(day))))}>Move one row to {date(after(day))}</button>
      <button {...action(file.startsWith("filingdate\n"), () => { setFile(file.replace("filingdate", "date")); if (box.current) box.current.scrollTop = 0; })}>Rename the column</button>
      <button type="button" aria-pressed={fail} onClick={() => setFail(!fail)}>Fail a read halfway</button>
      <button {...action(changed || fail, () => { setFile(data.rows); setFail(false); show(data.rows, day); })}>Restore the file</button>
    </div>
    <p>{!now ? "The program is reading the file." : "error" in now ? "The page stopped the program." : now.status !== 0 ? "Now it prints nothing." : `Now it prints ${format(Number(now.printed))}.`}</p>

    <h2>Break the proof</h2>
    <p>Lean gets the program and its proof together. Choose what to change in the {date(data.refusals.day)} program and see why it is refused.</p>
    <div className="proven-actions" role="group" aria-label="What to break">
      {breaks.map((b) => <button key={b.name} type="button" aria-pressed={b.name === broken} onClick={() => setBroken(b.name)}>{names[b.name][0]}</button>)}
    </div>
    <div aria-live="polite">
      <p>{said.what}</p>
      <p><b>{said.exit ? "Lean refused it." : "The check refused it. Lean did not."}</b> {names[said.name][1]}</p>
    </div>
    <pre tabIndex={0} aria-label="What Lean said">{said.said}</pre>
    <p className="proven-note">Lean’s own words, recorded from Lean {data.refusals.lean} on {data.refusals.recorded}. This page does not run Lean.</p>
  </>;
}
