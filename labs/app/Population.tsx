"use client";
import {useEffect,useRef,useState} from "react";
import {census,gather,talk,type Population as Crowd} from "../engine/population";
import {pressed} from "./Tablet";

/** A wall of agents, a tablet each, each with its own mark for one thing, talking until few languages are left. */
export default function Population({title}:{title:string}){
  const field=useRef<HTMLDivElement>(null);
  const crowd=useRef<Crowd|null>(null),mine=useRef(0);
  const [now,setNow]=useState({agents:0,languages:0,yours:0}),[paused,setPaused]=useState(false),[seed,setSeed]=useState(0);

  const show=()=>{
    const c=crowd.current,el=field.current;
    if(!c||!el)return;
    const {languages,most,speakers}=census(c);
    c.knows.forEach(([bits],i)=>{
      const cell=el.children[i] as HTMLElement|undefined;
      if(!cell)return;
      const b=String(bits),kind=mine.current&&bits===mine.current?"basalt":bits===most&&speakers.get(most)!>1?"clay":"bone";
      if(cell.dataset.bits!==b){cell.dataset.bits=b;cell.querySelector("path")!.setAttribute("d",pressed(bits));}
      if(cell.dataset.kind!==kind)cell.dataset.kind=kind;
    });
    setNow({agents:c.knows.length,languages,yours:mine.current?speakers.get(mine.current)??0:0});
  };

  // As many agents as fit, on tablets large enough to read.
  useEffect(()=>{
    const el=field.current!;
    const settle=()=>{
      const w=el.clientWidth,h=el.clientHeight,size=w<600?64:w<1100?80:92,wide=Math.max(4,Math.floor(w/size)),tall=Math.max(3,Math.floor(h/(w/wide)));
      if(crowd.current?.wide===wide&&crowd.current.tall===tall)return;
      const c=crowd.current=gather(wide,tall,seed||1+Math.floor(Math.random()*1e9));
      mine.current=0;
      el.style.gridTemplateColumns=`repeat(${wide},1fr)`;
      el.replaceChildren(...c.knows.map(()=>{const s=document.createElement("span");s.className="tablet";s.innerHTML='<svg viewBox="-1.7 -1.7 3.4 3.4"><path/></svg>';return s;}));
      if(matchMedia("(prefers-reduced-motion: reduce)").matches){for(let i=0;i<40;i++)talk(c);setPaused(true);}
      show();
    };
    crowd.current=null;
    settle();
    const size=new ResizeObserver(settle);
    size.observe(el);
    return ()=>size.disconnect();
  },[seed]);

  useEffect(()=>{
    if(paused)return;
    let seen=true;
    const here=new IntersectionObserver(([e])=>{seen=e.isIntersecting});
    here.observe(field.current!);
    const t=setInterval(()=>{if(!seen||document.hidden||!crowd.current)return;talk(crowd.current);show();},320);
    return ()=>{clearInterval(t);here.disconnect()};
  },[paused]);

  // A visitor's language: the agents touched and those beside them hear only it.
  const teach=(e:React.PointerEvent)=>{
    const c=crowd.current,el=field.current;
    if(!c||!el||(e.type==="pointermove"&&!(e.buttons&1)))return;
    const b=el.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)/b.width*c.wide),y=Math.floor((e.clientY-b.top)/(b.width/c.wide));
    if(!mine.current){const {speakers}=census(c);let m=0;do m=1+Math.floor(Math.random()*255);while(speakers.has(m));mine.current=m;}
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const i=(y+dy)*c.wide+x+dx;if(x+dx>=0&&x+dx<c.wide&&y+dy>=0&&y+dy<c.tall)c.knows[i]=[mine.current];}
    show();
  };

  return <section id="population" className="pop" aria-labelledby="pop-title">
    <div className="pop-head"><h2 id="pop-title">{title}</h2>
      <p className="pop-count"><strong>{now.languages||"\u00a0"}</strong> <span>{now.languages===1?"language":"languages"} left among {now.agents}</span></p></div>
    <div ref={field} className="pop-field" aria-hidden="true" onPointerDown={teach} onPointerMove={teach}/>
    <div className="pop-foot">
      <p className="pop-yours" role="status">{now.yours?<><strong>{now.yours}</strong> <span>speak yours</span></>:<span>Touch the wall to teach them yours.</span>}</p>
      <div className="pop-do"><button onClick={()=>setPaused(!paused)}>{paused?"Play":"Pause"}</button><button className="pop-main" onClick={()=>{setSeed(1+Math.floor(Math.random()*1e9));setPaused(false)}}>Start over</button></div>
    </div>
  </section>;
}
