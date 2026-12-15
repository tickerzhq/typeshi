"use client";

import Disclosure from "@/components/ui/Disclosure";
import inheritance from "../../public/lab/inheritance.json";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Study } from "@/lib/translation";
import { score } from "@/lib/contact";
import { readRemix } from "@/lib/remix";
import SignalKeys from "./SignalKeys";
import SignalReplay from "./SignalReplay";
import Glyph from "./ui/Glyph";
import ContactArt from "./ContactArt";

const names = ["north", "east", "south", "west"];
const arrow = "grid size-11 cursor-pointer place-items-center rounded-full border-none bg-transparent text-ink-2 hover:bg-hover hover:text-ink";
const rate = ({hits,total}: {hits:number;total:number}) => (100 * hits/total).toFixed(1) + "%";

export default function ContactDemo({ worlds }: Pick<Study, "worlds">) {
  const [index, setIndex] = useState(0);
  const [translated, setTranslated] = useState(false);
  const [custom, setCustom] = useState<string | null>(null);
  useEffect(() => {
    const shared = readRemix(location.search);
    if (shared) {
      setIndex(shared.seed - 1);
      setCustom(shared.map);
    }
  }, []);
  const world = worlds[index];
  const manual = useMemo(() => custom ? { map: custom, ...score(world.seed, custom).route } : null, [custom, world.seed]);
  const round = translated ? world.rounds[3] : manual ?? world.rounds[0];
  const active = translated || !!manual;
  const sent = [world.send[3], world.send[0]];
  const received = sent.map(s => Number(round.map[s]));
  const path = received.map(s => world.read[s]);
  const match = path[0] === 3 && path[1] === 0;
  return (
    <div id="contact" className="home-half overflow-hidden rounded-card border border-line-strong bg-terminal [overflow-wrap:anywhere] md:row-span-2 md:grid md:grid-rows-subgrid md:self-stretch">
      <div className="@container self-center">
        <div className="flex flex-wrap items-center justify-between gap-x-1 border-b border-line py-1 pl-4 @[26rem]:pr-3 @[26rem]:pl-6">
          <Link href={`/world?seed=${world.seed}&g=120`} className="inline-flex min-h-11 items-center gap-1 text-small font-medium no-underline hover:text-brand-text">First contact <span className="hidden @[20rem]:flex"><Glyph name="out" /></span></Link>
          <div className="ml-auto flex max-w-full items-center font-mono text-label text-ink-2">
            <button className={arrow} aria-label="Previous world" onClick={() => setIndex((index+worlds.length-1)%worlds.length)}><Glyph name="back" /></button>
            <span className="min-w-[9ch] text-center @[20rem]:min-w-[15ch]"><span className="sr-only @[20rem]:not-sr-only">World </span>{world.seed} / {worlds.length}</span>
            <button className={arrow} aria-label="Next world" onClick={() => setIndex((index+1)%worlds.length)}><Glyph name="next" /></button>
          </div>
        </div>
        <div>
          <div className="mx-auto max-w-[36rem] pt-2" aria-live="polite" aria-atomic="true">
            <ContactArt key={world.seed + round.map} path={path} seed={world.seed} sent={sent} received={received} />
            <div className="grid grid-cols-2 gap-y-1 pb-3 text-center text-small">
              <div><span className="block text-ink-2">Agent A sends</span><span className="text-brand-text">West, then north</span></div>
              <div><span className="block text-ink-2">Agent B reads</span><span className={match ? "text-brand-text" : "text-warn"}>{names[path[0]][0].toUpperCase()+names[path[0]].slice(1)}, then {names[path[1]]}</span></div>
            </div>
          </div>
          <SignalKeys key={world.seed+"-"+translated} map={round.map} examples={world.examples} onChange={map => {
            setTranslated(false);
            setCustom(map);
          }} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-raised px-4 py-3 @[26rem]:px-6 @[26rem]:py-4">
            <div>
              <div role="status" className="flex items-center gap-1 text-section font-medium leading-tight tracking-tight tabular-nums @[26rem]:gap-2">
                {active && <><span className="text-small font-normal text-ink-2 @[26rem]:text-subhead">{rate(world.rounds[0])}</span><Glyph name="next" className="text-ink-3" /></>}
                <span className={!active ? "" : round.hits < world.rounds[0].hits ? "text-warn" : "text-brand-text"}>{rate(round)}</span>
              </div>
              <p className="m-0 text-small text-ink-2"><a href="#findings">{active ? "Routes, before and after" : "Routes, no translator"}</a></p>
            </div>
            <button onClick={() => setTranslated(!translated)} aria-label={translated ? "Undo translation" : "Translate signals"}
              className="inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-line-strong bg-page px-3 text-small font-medium text-ink transition-colors hover:border-brand-text hover:bg-hover @[26rem]:px-4">
              <Glyph name={translated ? "reset" : "shuffle"} />
              <span>{translated ? "Undo" : "Translate"}<span className="hidden @[21rem]:inline">{translated ? " translation" : " signals"}</span></span>
            </button>
          </div>
        </div>
      </div>
      {active && <SignalReplay key={world.seed + "-" + round.map + "-" + translated} seed={world.seed}
        map={round.map} manual={!translated} reference={rate(world.rounds[3])} difference={round.hits - world.rounds[3].hits} reset={() => setCustom(null)} />}
    </div>
  );
}

const action = "inline-flex min-h-11 items-center gap-1 text-small no-underline hover:underline";
type LinkData = { href:string; label:string };

export function Results({ study, title, description, later, takeaway, explore, guest }: {
  study: Omit<Study,"worlds"> & { count: number };
  title:string; description:string; later:string; takeaway:string;
  explore:LinkData; guest:LinkData;
}) {
  const [future, setFuture] = useState(false);
  const [step, setStep] = useState(inheritance.summary.length-1);
  const {totals, improved, count, worse} = study;
  const {generation, apart, mixed} = inheritance.summary[step];
  const elapsed = (generation - inheritance.summary[0].generation).toLocaleString("en-US");
  return (
    <section id="findings" aria-labelledby="findings-h" data-sec="" className="frame pt-8 md:pt-12">
      <div className="home-row">
        <div className="home-copy">
          <h2 id="findings-h" className="m-0 text-section font-medium leading-tight tracking-tight">{future ? later : title}</h2>
          <p className="mt-3 mb-2 max-w-[43ch] text-lede text-ink-2">{future ? takeaway : description}</p>
          <div className="flex flex-wrap gap-x-5">
            <button type="button" aria-controls="scores" aria-expanded={future} onClick={() => setFuture(!future)}
              className={`${action} cursor-pointer border-none bg-transparent p-0 font-medium text-brand-text`}>
              {future ? <><Glyph name="back" /> First results</> : <>1,000 generations later <Glyph name="next" /></>}
            </button>
            <Link className={`${action} text-ink-2`} href={guest.href}>{guest.label} <Glyph name="next" /></Link>
          </div>
        </div>
        <div id="scores" className="home-half">
          {future ? (
            <>
              <table className="w-full table-fixed border-collapse text-right text-small tabular-nums">
                <caption className="pb-2 text-left text-ink-2" aria-live="polite">Routes completed · +{elapsed} generations</caption>
                <thead><tr><th scope="col" className="w-2/5 text-left font-normal">Translator</th><th scope="col" className="font-normal">Apart</th><th scope="col" className="font-normal">Mixed</th></tr></thead>
                <tbody>{(["plain","saved","updated"] as const).map((key,i) =>
                  <tr key={key} className="border-t border-line">
                    <th scope="row" className="py-2 text-left font-normal">{["None","Inherited","Relearned"][i]}</th>
                    {[apart,mixed].map((counts,j) => <td key={j} className={i===1 ? (counts.saved < counts.plain ? "text-warn" : "text-brand-text") : ""}>
                      {rate({hits:counts[key],total:counts.total})}
                    </td>)}
                  </tr>
                )}</tbody>
              </table>
              <input type="range" min={0} max={inheritance.summary.length-1} value={step} onChange={e=>setStep(+e.target.value)}
                aria-label="Generations since translation" aria-valuetext={elapsed+" generations"} className="m-0 block h-11 w-full cursor-pointer accent-brand" />
              <p className="m-0 text-small text-ink-2">Drag to compare nine snapshots. Each new translator gets the same three directions in the current signals. <a href="/lab/inheritance.json">Raw counts</a> · <a href="https://github.com/tickerzhq/typeshi/blob/main/site/scripts/inheritance.mjs">Replay code</a></p>
            </>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap justify-between gap-1 border-b border-line pb-3 text-small font-medium text-ink-2"><span>Shared examples</span><span>Routes completed</span></div>
              {totals.map((round, n) => <div key={n} className="grid min-h-10 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 font-mono text-small">
                <span>{n}</span>
                <span className="block h-3 overflow-hidden rounded-tag bg-raised"><span className={n === 3 ? "block h-full rounded-tag bg-brand" : "block h-full rounded-tag bg-ink-3"} style={{width:rate(round)}} /></span>
                <span className={`min-w-[6ch] text-right ${n===3 ? "text-brand-text" : ""}`}>{rate(round)}</span>
              </div>)}
              <details className="mt-3 border-t border-line text-small text-ink-2">
                <Disclosure>How we tested {count} worlds</Disclosure>
                <p>Two groups of 80 simulated agents evolved apart for 120 generations. We matched their most common signals for north, east and south, in that order. We kept west hidden.</p>
                <p>Each route starts west, then takes one other direction. Both steps must work for the same pair. The picture shows the first pair. The chart counts all {totals[0].total.toLocaleString("en-US")} routes in both directions.</p>
                <p>Three examples helped in {improved} worlds, tied in {count-improved-worse} and hurt in {worse}. The translator tries all 24 ways to pair four signals and picks the first best fit. This tests a small, fixed vocabulary.</p>
                <p><Link href={explore.href}>{explore.label}</Link> · <a href="/api/contact/results">All results (JSON)</a> · <a href="/api/contact">Try your own translator</a> · <a href="https://github.com/tickerzhq/typeshi/blob/main/site/src/lib/translation.ts">Source</a></p>
              </details>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
