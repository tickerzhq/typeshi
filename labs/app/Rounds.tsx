"use client";
import Glyph from "./Glyph";
import {useEffect,useState} from "react";

import Evolution,{type Research} from "./Evolution";
import {byConflicts,learner,strategies} from "./content/live";

const labels={original:"Old dictionary",fresh:"Fresh dictionary",direct:"No dictionary",model:"Llama"};
type Strategy=keyof typeof labels;
type Row={hits:Record<Strategy|"learned",number|null>,neural:{chosen4:number,random4:number},rule:{passed:number},seed:number,at:string,examples:number[][],original:string,fresh:string,code:string|null,picked:Strategy,total:number,switched:boolean};
type Feed={research?:Research,count:number,recent:Row[],history?:Parameters<typeof byConflicts>[0]};
const short={original:"Old",fresh:"Fresh",direct:"None",model:"Llama"};
const pct=(x:number|null)=>x==null?"—":x.toFixed(1)+"%";
export default function Rounds(){
  const [feed,setFeed]=useState<Feed>();
  const [failed,setFailed]=useState(false);
  const [pin,setPin]=useState<Row>();
  useEffect(()=>{
    const controller=new AbortController();
    async function refresh(){
      if(document.hidden)return;
      try{
        const r=await fetch("/api/runs",{signal:controller.signal});
        if(!r.ok)throw Error();
        setFeed(await r.json());setFailed(false);
      }catch{if(!controller.signal.aborted)setFailed(true)}
    }
    refresh();const timer=setInterval(refresh,60000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
  },[]);
  const row=pin??feed?.recent[0];
  const table=feed?.history?byConflicts(feed.history):[];
  const record=feed?.recent.length&&feed.recent.every(r=>r.hits.learned!=null)?learner(feed.recent as never):null;
  return <><Evolution research={feed?.research} failed={failed}/>
    <section className="tk-sec tk-rule tk-rs" id="rounds" aria-labelledby="round-title">
    <div className="split">
      <div>
        <h2 className="tk-h2" id="round-title">When should AI change its mind?</h2>
        <p className="copy">Three clues. An old dictionary. We ask Llama to translate, then race its answer against three simple rules.</p>
        {row&&<p className="copy">The groups used <b>{row.examples.map(pair=>pair.join("→")).join(" · ")}</b>. {row.switched?"Half the agents switched groups.":"Everyone stayed in their group."}</p>}
        <div className="tk-actions"><a className="tk-btn" href="/methods">How it works</a><a href="/api/runs">Round data <Glyph name="download"/></a></div>
      </div>
      <div className="round">
        {row?<><label>Round
          <select value={pin?.seed??""} onChange={e=>setPin(feed?.recent.find(r=>r.seed===Number(e.target.value)))}>
            <option value="">Latest of {feed?.count.toLocaleString("en-US")}</option>
            {pin&&!feed?.recent.some(r=>r.seed===pin.seed)&&<option value={pin.seed}>{pin.seed}</option>}
            {feed?.recent.map(r=><option key={r.seed} value={r.seed}>{r.seed}</option>)}
          </select></label>
          <time dateTime={row.at}>{new Date(row.at).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"})}</time>
          <table><thead><tr><th>Strategy</th><th>Code</th><th>Success</th></tr></thead><tbody>
            {(Object.keys(labels) as Strategy[]).map(k=><tr key={k}><th>{labels[k]}</th>
            <td>{{original:row.original,direct:"0123",fresh:row.fresh,model:row.code??"—"}[k]}</td>
            <td>{row.hits[k]==null?"No answer":(100*row.hits[k]/row.total).toFixed(1)+"%"}</td></tr>)}
          </tbody></table>
          <p className="takeaway">Before seeing the score, our program picked <b>{labels[row.picked].toLowerCase()}</b> based on past rounds. It starts with the fresh dictionary.</p>
          <p className="takeaway">Same round · Neural test {row.neural.chosen4}/64 chosen, {row.neural.random4}/64 random · typeshi {row.rule.passed}/4 checks passed</p>
        </>:!failed&&<p className="copy">{feed?"Waiting for the first result.":"Checking the latest round…"}</p>}
        {failed&&<p className="copy">We couldn’t refresh the results. We’ll try again in a minute.</p>}
      </div>
    </div>
    {table.length>0&&record&&<div className="split learned">
      <div>
        <h3 className="chart-label">Across all {feed!.count.toLocaleString("en-US")} rounds</h3>
        <p className="copy">Each round hands the program the running totals of every round before it, grouped by how many of the three examples disagree with the old dictionary. It picks the rule with the best total for that group. In the last {record.rounds} rounds it picked the fresh dictionary {feed!.recent.filter(r=>r.picked==="fresh").length} times.</p>
        <p className="takeaway">In the last {record.rounds} rounds it found {pct(record.learned)} of routes, choosing before it saw any score. Picking the best rule after seeing each score would have found {pct(record.hindsight)}. It matched that rule in {record.matched} of {record.rounds}.</p>
      </div>
      <div><table aria-label="Successful trips by examples that disagree with the old dictionary, all rounds">
        <thead><tr><th scope="col">Disagree</th><th scope="col">Rounds</th>{strategies.map(s=><th scope="col" key={s}>{short[s]}</th>)}</tr></thead>
        <tbody>{table.map(t=><tr key={t.conflicts}><th scope="row">{t.conflicts} of 3</th><td>{t.rounds.toLocaleString("en-US")}</td>{strategies.map(s=><td key={s}>{pct(t.rates[s])}</td>)}</tr>)}</tbody>
      </table></div>
    </div>}
  </section></>
}
