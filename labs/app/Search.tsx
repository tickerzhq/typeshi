"use client";
import {useRef,useState,useEffect} from "react";
import {MagnifyingGlassIcon as Glass} from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import {XIcon} from "@phosphor-icons/react/dist/ssr/X";
import {ArrowRightIcon} from "@phosphor-icons/react/dist/ssr/ArrowRight";

const links=[["Check old answers on currencies and time zones","/inheritance"],["Virgil forecast replay and revisions","/virgil-replay.html"],["Quant layer and the paper record","/quant"],["AI experiments and typeshi shortcuts","#evolution"],["Teaching a new partner","#neural"],["Latest rounds with Llama","#rounds"],["Memory and changing signals","#research"],["Checking typeshi programs","#typeshi"],["Forecast transfer with Virgil","#transfer"],["Projects","#projects"],["Connect your agent","#agents"],["Methods and datasets","/methods"],["OpenAPI","/openapi.json"],["Tickerz","https://tickerz.com"]];
export default function Search(){
 const ref=useRef<HTMLDialogElement>(null);
 const [q,setQ]=useState("");
 const matches=links.filter(([name])=>name.toLowerCase().includes(q.trim().toLowerCase()));
 function open(){setQ("");ref.current?.showModal();ref.current?.querySelector("input")?.focus()}
 useEffect(()=>{
   const shortcut=(e:KeyboardEvent)=>{
     if(!ref.current?.open&&(e.key==="/"||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"))&&!(e.target instanceof HTMLInputElement)){
       e.preventDefault();open();
     }
   };
   document.addEventListener("keydown",shortcut);
   return ()=>document.removeEventListener("keydown",shortcut);
 },[]);
 return <>
   <button className="lab-search" onClick={open} aria-haspopup="dialog" aria-label="Search Labs" aria-keyshortcuts="/ Control+k Meta+k"><Glass/><span>Search</span><kbd>/</kbd></button>
   <dialog ref={ref} className="lab-dialog" aria-label="Search Labs" onClick={e=>{if(e.target===ref.current)ref.current?.close()}}>
     <div>
       <div className="lab-input"><Glass/><input placeholder="Search Labs" aria-label="Search topics" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")ref.current?.querySelector("a")?.click()}}/>
       <button aria-label="Close" onClick={()=>ref.current?.close()}><XIcon/></button></div>
       {matches.map(([label,url])=><a href={url} key={url} onClick={()=>ref.current?.close()}>{label}<ArrowRightIcon/></a>)}
       {!matches.length&&<p>No matching topics.</p>}
     </div>
   </dialog>
 </>
}
