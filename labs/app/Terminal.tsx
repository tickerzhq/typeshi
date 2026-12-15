"use client";
import Glyph from "./Glyph";
import {useState} from "react";
import {Tabs} from "@base-ui/react/tabs";
export default function Terminal({data}:{data:{name:string,link:string,rows:string[][],action:string}[]}){
  const [min,setMin]=useState(false);
  return <div className="tk-hero-term">
    <Tabs.Root className="tk-tm" defaultValue={0} data-min={min?"":undefined}>
      <div className="tk-tm-bar">
        <span className="tk-tm-name">{min?"Experiments":""}</span>
        <Tabs.List className="tk-tm-tabs" aria-label="Experiments" hidden={min}>
          {data.map((d,i)=><Tabs.Tab key={i} value={i}>{d.name}</Tabs.Tab>)}
        </Tabs.List>
        <div className="tk-tm-win"><button aria-expanded={!min} aria-label={min?"Restore results":"Minimise results"} onClick={()=>setMin(!min)}>{min?<Glyph name="more"/>:<Glyph name="less"/>}</button></div>
      </div>
      {!min&&data.map((d,i)=><Tabs.Panel value={i} key={i} className="tk-tm-panel">
        <ol className="tk-tm-lines">{d.rows.map(([number,text])=><li key={text}><a href={d.link}><b>{number}</b><span>{text}</span></a></li>)}</ol>
        <a className="tk-tm-all" href={d.link}>{d.action} <Glyph name="out"/></a>
      </Tabs.Panel>)}
    </Tabs.Root>
  </div>
}
