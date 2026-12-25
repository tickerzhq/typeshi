"use client";
import {useEffect,useRef,useState} from "react";
import {census,gather,talk,type Population as Crowd} from "../engine/population";
import {STROKES,strokePath} from "./marks";

const PATHS=STROKES.map(strokePath);
const pressed=(bits:number)=>PATHS.filter((_,i)=>(bits>>i)&1).join("");

/** The opening of Labs: a wall of agents, each with its own mark for one thing, talking until few languages are left. */
export default function Population({title,line}:{title:string;line:string}){
  const page=useRef<HTMLElement>(null),canvas=useRef<HTMLCanvasElement>(null),field=useRef<HTMLDivElement>(null);
  const crowd=useRef<Crowd|null>(null),mine=useRef(0);
  const [now,setNow]=useState({agents:0,languages:0,yours:0,rounds:0}),[paused,setPaused]=useState(false),[flat,setFlat]=useState(false),[seed,setSeed]=useState(0);

  const show=useRef(()=>{});
  show.current=()=>{
    const c=crowd.current,el=field.current;
    if(!c||!el)return;
    const {languages,most,speakers}=census(c);
    c.knows.forEach(([bits],i)=>{
      const cell=el.children[i] as HTMLElement|undefined;
      if(!cell)return;
      const b=String(bits),p=mine.current&&bits===mine.current?"mine":bits===most&&speakers.get(most)!>1?"true":"soft";
      if(cell.dataset.bits!==b){cell.dataset.bits=b;if(flat)cell.querySelector("path")!.setAttribute("d",pressed(bits));}
      if(cell.dataset.pale!==p)cell.dataset.pale=p;
    });
    setNow(n=>({agents:c.knows.length,languages,yours:mine.current?speakers.get(mine.current)??0:0,rounds:n.rounds}));
  };

  // As many agents as fit the space the page leaves for them.
  useEffect(()=>{
    const el=field.current!;
    const settle=()=>{
      const w=el.clientWidth,h=el.clientHeight,size=w<600?36:w<1100?46:53,wide=Math.max(4,Math.floor(w/size)),tall=Math.max(3,Math.floor(h/(w/wide)));
      if(crowd.current?.wide===wide&&crowd.current.tall===tall)return;
      const c=crowd.current=gather(wide,tall,seed||1+Math.floor(Math.random()*1e9));
      mine.current=0;
      el.style.gridTemplateColumns=`repeat(${wide},1fr)`;
      el.replaceChildren(...c.knows.map(()=>{const s=document.createElement("span");s.innerHTML='<svg viewBox="-1.25 -1.25 2.5 2.5"><path/></svg>';return s;}));
      if(matchMedia("(prefers-reduced-motion: reduce)").matches){for(let i=0;i<40;i++)talk(c);setPaused(true);}
      setNow(n=>({...n,rounds:0}));
      show.current();
    };
    crowd.current=null;
    settle();
    const size=new ResizeObserver(settle);
    size.observe(el);
    return ()=>size.disconnect();
  },[seed]);

  useEffect(()=>{show.current()},[flat]);

  useEffect(()=>{
    if(paused)return;
    let seen=true;
    const here=new IntersectionObserver(([e])=>{seen=e.isIntersecting});
    here.observe(field.current!);
    const t=setInterval(()=>{if(!seen||document.hidden||!crowd.current)return;talk(crowd.current);setNow(n=>({...n,rounds:n.rounds+1}));show.current();},220);
    return ()=>{clearInterval(t);here.disconnect()};
  },[paused]);

  useEffect(()=>{
    let stop=false,off=()=>{};
    import("./clay").then(({light})=>{if(stop)return;try{off=light(page.current!,canvas.current!,true,()=>setFlat(true))}catch{setFlat(true)}});
    return ()=>{stop=true;off()};
  },[]);

  // A visitor's language: the agents touched and those beside them hear only it.
  const teach=(e:React.PointerEvent)=>{
    const c=crowd.current,el=field.current;
    if(!c||!el||(e.type==="pointermove"&&!(e.buttons&1)))return;
    const b=el.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)/b.width*c.wide),y=Math.floor((e.clientY-b.top)/(b.width/c.wide));
    if(!mine.current){const {speakers}=census(c);let m=0;do m=1+Math.floor(Math.random()*255);while(speakers.has(m));mine.current=m;}
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const i=(y+dy)*c.wide+x+dx;if(x+dx>=0&&x+dx<c.wide&&y+dy>=0&&y+dy<c.tall)c.knows[i]=[mine.current];}
    show.current();
  };

  return <section ref={page} className="pop" data-flat={flat||undefined} aria-labelledby="tk-hero-title">
    <canvas ref={canvas} className="pop-wall" aria-hidden="true"/>
    <div className="pop-head">
      <h1 id="tk-hero-title">{title}</h1>
      <p>{line}</p>
    </div>
    <div ref={field} className="pop-field" aria-hidden="true" onPointerDown={teach} onPointerMove={teach}/>
    <div className="pop-foot">
      <p className="pop-count"><strong>{now.languages||"\u00a0"}</strong><span>{now.languages===1?"language":"languages"} left, {now.agents} agents</span></p>
      <p className="pop-yours" role="status">{now.yours?<><strong>{now.yours}</strong><span>speak yours</span></>:<span>Touch the wall to teach them a language of your own.</span>}</p>
      <div className="pop-do"><button onClick={()=>setPaused(!paused)}>{paused?"Play":"Pause"}</button><button className="pop-main" onClick={()=>{setSeed(1+Math.floor(Math.random()*1e9));setPaused(false)}}>Start over</button></div>
    </div>
  </section>;
}
