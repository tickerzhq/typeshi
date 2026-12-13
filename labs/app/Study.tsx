"use client";
import { useState, useEffect, useRef } from "react";
import { animate } from "motion/mini";
import { ArrowUpRightIcon as Out } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { LinkSimpleIcon as LinkIcon } from "@phosphor-icons/react/dist/ssr/LinkSimple";
import { CaretDownIcon as Caret } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { generations, percentages, rates } from "./rates";


const full = generations.length - 1;
const half = percentages.indexOf(50);
const fmt = (n:number) => n.toLocaleString("en-US");
const labels = ["No dictionary", "Original dictionary", "Updated dictionary"];

function Bars({values}:{values:number[]}){
  const bars=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const playback = animate(bars.current!.querySelectorAll("strong"),{opacity:[.4,1]},{duration:.22});
    return ()=>playback.stop();
  },[values]);
  return <div ref={bars} className="bars" aria-live="polite" aria-atomic="true">
    {labels.map((label,i)=><div className="row" key={label}>
      <div>{label} <strong>{Math.round(values[i])}</strong></div>
      <div aria-hidden="true" className="track"><div style={{transform:"scaleX("+values[i]/100+")"}}/></div>
    </div>)}
  </div>
}

export default function Study(){

  const [mix,setMix] = useState(half);
  const [step,setStep] = useState(full);
  const [share,setShare] = useState("");
  const [fallback,setFallback] = useState("");
  useEffect(()=>{
    const q = new URLSearchParams(location.search);
    const i = percentages.findIndex(n=>String(n)===q.get("mix"));
    const j = generations.findIndex(n=>String(n)===q.get("g"));
    if(i>=0 && j>=0){setMix(i);setStep(j);}
  },[]);
  const result = rates[mix][step];

  const value = percentages[mix];
  const year = generations[step];
  const url = "/?mix="+value+"&g="+year+"#research";
  async function copy(){
    try {await navigator.clipboard.writeText(location.origin+url);setShare(url);}
    catch {setFallback(url);}
  }
  return <>
    <section className="tk-sec tk-rule tk-rs" id="research" aria-labelledby="study-title">
      <div className="split">
        <div>
          <h2 className="tk-h2" id="study-title">When does the dictionary get in the way?</h2>
          <p className="copy">Two groups invent signals for directions. We make a dictionary, then swap some of their members. As their signals change, the old dictionary can give bad directions, like a GPS with an old map.</p>
          <div className="controls">
            <label>Members who switch <b>{value}%</b>
              <input type="range" min="0" max={percentages.length-1} value={mix} aria-valuetext={value+" percent"} onChange={e=>setMix(+e.target.value)}/>
            </label>
            <label>Generations later <b>{fmt(year)}</b>
              <input type="range" min="0" max={full} value={step} aria-valuetext={fmt(year)+" generations"} onChange={e=>setStep(+e.target.value)}/>
            </label>
          </div>
        </div>
        <div className="study-chart">
          <h2 className="chart-label">Trips completed out of 100</h2>
          <Bars values={result}/>
          <p className="takeaway">{step===0 ? "The groups haven’t switched yet." :
            result[1] < result[0] ? "They do better without the original dictionary." : "The original dictionary still helps."}</p>
        </div>
      </div>
      <div className="details">
        <details><summary>How we tested it <Caret/></summary>
          <p>We ran 128 simulated worlds. Each had two groups of 80 agents. After 120 generations apart, we matched their most common signals for north, east and south. That gave us a dictionary. West stayed hidden.</p>
          <p>We swapped the selected share of each group once. At each snapshot we counted trips starting west followed by a different direction. We tested every pair in both directions. That’s 4,915,200 trips per setting. The bars show the average, rounded to whole trips.</p>
          <p>The updated dictionary uses three fresh examples. This is a test of four signals in a simulation. Whether the same thing happens in larger AI systems is an open question.</p>
          <a href="https://github.com/tickerzhq/typeshi/blob/main/labs/scripts/replay.mjs">Replay code <Out/></a>
        </details>
        <div><button onClick={copy}><LinkIcon/>{share===url ? "Link copied" : "Share result"}</button><a href="/migration.json" download>Data <Out/></a></div>
      </div>
      {fallback===url && <input className="manual" aria-label="Share result link" readOnly onFocus={e=>e.target.select()} value={location.origin+url}/>}
    </section>
  </>
}
