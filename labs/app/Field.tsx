"use client";
import { useEffect,useRef,useState } from "react";
import { PauseIcon } from "@phosphor-icons/react/dist/ssr/Pause";
import { PlayIcon } from "@phosphor-icons/react/dist/ssr/Play";

export default function Field({scores}:{scores:number[]}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [paused,setPaused]=useState(true);
  useEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    const change=()=>setPaused(media.matches);
    change();media.addEventListener("change",change);
    return ()=>media.removeEventListener("change",change);
  },[]);
  useEffect(()=>{
    const el=canvas.current!,ctx=el.getContext("2d")!;
    let raf=0,last=-100,visible=true;
    function paint(now:number){
      raf=0;
      if(!visible||document.hidden)return;
      if(now-last>=33||paused){
        last=now;
        const w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio,2);
        if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
          el.width=Math.round(w*d);el.height=Math.round(h*d);
        }
        ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
        ctx.fillStyle=getComputedStyle(el).getPropertyValue("--tk-text");
        const scale=w<600?.6:1,t=paused?0:now/6000;
        for(let x=0;x*24*scale<w;x++){
          let next=0;
          for(let j=-3;j*29*scale<h;j++){
            const y=(29*j+((x*2654435761)>>>0)%29)*scale;
            if(y<next)continue;
            const wave=(2+Math.cos(x*.22+j*.12-t)+Math.sin(x*.09-j*.45+t*1.5))/4;
            const height=Math.round(5*scores[(x*131+j+scores.length)%scores.length]*wave**4);
            ctx.globalAlpha=height?.85:.22;
            ctx.fillRect(x*24*scale,y,w<600?2:3,height?height*14.5*scale:w<600?2:3);
            next=y+(height*14.5+8)*scale;
          }
        }
      }
      if(!paused)raf=requestAnimationFrame(paint);
    }
    const draw=()=>{cancelAnimationFrame(raf);last=-100;raf=requestAnimationFrame(paint)};
    const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;draw()});
    const resize=new ResizeObserver(draw);
    observer.observe(el);resize.observe(el);document.addEventListener("visibilitychange",draw);
    return ()=>{observer.disconnect();resize.disconnect();cancelAnimationFrame(raf);document.removeEventListener("visibilitychange",draw)};
  },[scores,paused]);
  return <div className="tk-hero-field">
    <canvas ref={canvas} className="tk-fld" aria-hidden="true"/>
    <div className="tk-hero-chip"><a className="tk-hero-chip-link" href="#neural"><span><b>{scores.length.toLocaleString("en-US")}</b> network swaps</span></a>
    <button aria-label={paused?"Play animation":"Pause animation"} onClick={()=>setPaused(!paused)}>{paused?<PlayIcon/>:<PauseIcon/>}</button></div>
  </div>
}
