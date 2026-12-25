import Reveal from "./Reveal";
import Search from "./Search";
import Blocks from "./content/Blocks";
import type {Block} from "./content/blocks";

// The same layout as tock's (site/src/components/Plate.tsx), on pale ground: a page is one carved object, one big line
// and one way in, and what it also knows stays closed until asked for.
export const things={
  "/":["circle","Labs","A ring of marked stones"],
  "/inheritance":["line","Inheritance","Five stones, one mark, a little lost on each"],
  "/methods":["tools","Methods","Four pointed tools for pressing marks"],
  "/quant":["weights","Quant","Five stone weights, large to small"],
  "/proven":["drilled","Proven","A clay tablet drilled with holes"],
} as const;
type Page=keyof typeof things;
const order:Page[]=["/","/inheritance","/methods","/quant"];

export function Carving({of,first=false}:{of:Page;first?:boolean}){
  const [object,,about]=things[of];
  return <img src={`/objects/${object}-900.avif`} srcSet={`/objects/${object}-900.avif 900w, /objects/${object}-1500.avif 1500w`} sizes="(min-width: 900px) 60vw, 120vw" width={1500} height={1500} alt={about} loading={first?"eager":"lazy"} fetchPriority={first?"high":undefined} decoding="async"/>;
}
export function Plate({page,title,children,go,label}:{page:Page;title:string;children?:React.ReactNode;go:string;label:string}){
  return <section className="plate">
    <div className="plate-art"><Carving of={page} first/></div>
    <div className="plate-copy"><h1>{title}</h1>{children&&<p>{children}</p>}<a className="plate-go" href={go}>{label}</a></div>
  </section>;
}
export function Drawer({id,title,side,children}:{id?:string;title:React.ReactNode;side?:string;children:React.ReactNode}){
  return <details className="drawer" id={id}><summary><h2>{title}</h2>{side&&<span className="drawer-side">{side}</span>}<span className="drawer-sign" aria-hidden="true"/></summary><div className="drawer-in">{children}</div></details>;
}
/** A page's words, one drawer a heading. What comes before the first heading is its own drawer. */
export function Chapters({blocks,first="In short"}:{blocks:Block[];first?:string}){
  const parts:{title:string;id?:string;blocks:Block[]}[]=[];
  for(const b of blocks){
    if("h2" in b)parts.push({title:b.h2,id:b.id,blocks:[]});
    else{if(!parts.length)parts.push({title:first,blocks:[]});parts.at(-1)!.blocks.push(b);}
  }
  return <div className="drawers methods">{parts.map(p=><Drawer key={p.title} id={p.id} title={p.title}><Blocks blocks={p.blocks}/></Drawer>)}</div>;
}
export function Bar(){
  return <header className="lab-bar"><a href="/" aria-label="Tickerz Labs home"><svg viewBox="12.5 222.5 1170 755" className="text-bone h-7 w-auto" aria-hidden="true"><defs><clipPath id="labs-mark"><path d="M 160 320 H 580 A 50 50 0 0 1 630 370 V 830 A 50 50 0 0 1 530 830 V 420 H 160 A 50 50 0 0 1 160 320 Z"/><path d="M 726.675 805.041 L 991.675 345.041 A 50 50 0 0 1 1078.325 394.959 L 813.325 854.959 A 50 50 0 0 1 726.675 805.041 Z"/></clipPath></defs><g clipPath="url(#labs-mark)" fill="currentColor"><rect x="100" y="328.333" width="995" height="16.667"/><rect x="100" y="361.666" width="995" height="16.667"/><rect x="100" y="395" width="995" height="16.667"/><rect x="100" y="428.333" width="995" height="16.667"/><rect x="100" y="461.666" width="995" height="16.667"/><rect x="100" y="495" width="995" height="16.667"/><rect x="100" y="528.333" width="995" height="16.667"/><rect x="100" y="561.667" width="995" height="16.667"/><rect x="100" y="595" width="995" height="16.667"/><rect x="100" y="628.333" width="995" height="16.667"/><rect x="100" y="661.667" width="995" height="16.667"/><rect x="100" y="695" width="995" height="16.667"/><rect x="100" y="728.333" width="995" height="16.667"/><rect x="100" y="761.667" width="995" height="16.667"/><rect x="100" y="795" width="995" height="16.667"/><rect x="100" y="828.333" width="995" height="16.667"/><rect x="100" y="861.667" width="995" height="16.667"/></g></svg>Labs</a><nav aria-label="Site"><a className="wide" href="/#results">Results</a><a className="wide" href="/methods">Methods</a><a href="https://tock.tickerz.com">Tock</a><a className="wide" href="https://tickerz.com">Tickerz</a><Search/></nav></header>;
}
export function End({from}:{from:Page}){
  const next=order[(order.indexOf(from)+1)%order.length],name=things[next][1];
  const links=[["Research","Methods","/methods","Inheritance","/inheritance","Quant","/quant","Results as Markdown","/results.md","Source","https://github.com/tickerzhq/tock/tree/main/labs"],["Agents","Research index","/research.json","API","/openapi.json","Challenge","/api/challenge"],["Machine text","llms.txt","/llms.txt","Full text","/llms-full.txt","agents.txt","/agents.txt"],["Tickerz","Indexes","https://tickerz.com/x","Developers","https://tickerz.com/docs","tock","https://tock.tickerz.com"]];
  return <>
    <a className="onward" href={next}><Carving of={next}/><span style={{"--n":name.length} as React.CSSProperties}>{name}</span></a>
    <footer id="site-footer" className="drawers"><nav aria-label="Footer"><Drawer title="Everything"><div className="lab-all">{links.map(([label,...pairs])=><div key={label}><span>{label}</span>{pairs.map((p,i)=>i%2?null:<a key={p} href={pairs[i+1]}>{p}</a>)}</div>)}</div></Drawer></nav>
      <p className="lab-foot">Tickerz Labs, a <a href="https://tickerz.com">Tickerz</a> project</p></footer>
    <Reveal/>
  </>;
}
