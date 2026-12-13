"use client";
import {useEffect,useState} from "react";

import Evolution,{type Research} from "./Evolution";

const labels={original:"Old dictionary",fresh:"Fresh dictionary",direct:"No dictionary",model:"Llama"};
type Strategy=keyof typeof labels;
type Row={neural:{chosen4:number,random4:number},rule:{passed:number},seed:number,at:string,examples:number[][],original:string,fresh:string,code:string|null,picked:Strategy,total:number,switched:boolean,hits:Record<Strategy,number|null>};
type Feed={research?:Research,count:number,recent:Row[]};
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
  return <><Evolution research={feed?.research} failed={failed}/>
    <section className="tk-sec tk-rule tk-rs" id="rounds" aria-labelledby="round-title">
    <div className="split">
      <div>
        <h2 className="tk-h2" id="round-title">When should AI change its mind?</h2>
        <p className="copy">Three clues. An old dictionary. We ask Llama to translate, then race its answer against three simple rules.</p>
        {row&&<p className="copy">The groups used <b>{row.examples.map(pair=>pair.join("→")).join(" · ")}</b>. {row.switched?"Half the agents switched groups.":"Everyone stayed in their group."}</p>}
        <div className="tk-actions"><a className="tk-btn" href="/methods">How it works</a><a href="/api/runs">Round data ↗</a></div>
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
  </section></>
}
