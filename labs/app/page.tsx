import Glyph from "./Glyph";
import Search from "./Search";
import Field from "./Field";
import Study from "./Study";
import Terminal from "./Terminal";
import Rounds from "./Rounds";
import transfer from "../public/transfer.json";
import first from "../public/transfer-first.json";
import neural from "../public/neural.json";
import memory from "../public/memory.json";
import audit from "../public/audit.json";
import rules from "../public/rules.json";
import {results} from "./results";
import LedgerFigure from "./LedgerFigure";
import {question,line,projects,agents} from "./content/home";


const ts="https://typeshi.tickerz.com";
const repo="https://github.com/tickerzhq/typeshi/tree/main/labs";
const format=(x:number)=>x.toLocaleString("en-US");
const pct=(x:number,total=neural.totals.total)=>(x*100/total).toFixed(1)+"%";
const claim=first.claim,live=first.result.live;
const voted=first.liveVoters.weekday>=3&&first.liveVoters.weekend>=3;
const change=(g:number)=>g>0?g.toFixed(1)+"% lower":g<0?(-g).toFixed(1)+"% higher":"No change";
const n=neural.totals,m=memory.totals;
const lab="https://labs.tickerz.com";
const wrong=rules.candidates[3].first!;
const data=[
  {name:"Signals",link:"#neural",action:"Compare four examples",rows:[
    [pct(n.partners),"Original partners"],[pct(n.strangers),"Strangers"],[pct(n.random4),"Four random examples"],[pct(n.chosen4),"Four chosen examples"],[pct(n.random8),"Eight random examples"],[pct(n.latent16),"16 examples, wider signal"]]},
  {name:"Memory",link:"#research",action:"Change the groups",rows:[
    [format(memory.n),"Simulated worlds"],["120","Generations after contact"],[pct(m.direct,m.total),"No dictionary"],[pct(m.originalHits,m.total),"Old dictionary"],[pct(m.freshHits,m.total),"Fresh dictionary"]]},
  {name:"typeshi",link:"#typeshi",action:"See the first mismatch",rows:[
    [String(rules.candidates.length),"Versions compiled"],[String(rules.candidates[2].weeks),"Weeks checked per version"],[String(rules.candidates.filter(c=>!c.differences).length),"Matched every week"],[format(audit.tests),"Input checks"],[format(audit.passed),"Checks passed"]]}
];
const links=[["Research","Methods","/methods","Results","/#results","Source",repo],["Agents","Research index","/research.json","API","/openapi.json","Challenge","/api/challenge"],["Machine text","llms.txt","/llms.txt","Full text","/llms-full.txt","agents.txt","/agents.txt"],["Tickerz","Indexes","https://tickerz.com/x","Developers","https://tickerz.com/docs","typeshi",ts]];
const graph={"@context":"https://schema.org","@graph":[{"@type":"WebSite",name:"Tickerz Labs",url:lab+"/"},
  ...[["transfer","Forecast transfer","Hold one portal out and test a rule learned from the others."],["neural","Can strangers learn each other’s signals?","Four chosen examples versus random examples across independently trained small networks."],["migration","Migration and meaning","Route success after exchanging members in 128 simulated worlds."],["memory","Updating a dictionary","Comparison of translation strategies 120 generations after contact."],["rules","Replaying the claims rule","Comparison of 23 typeshi counter variants against 18 published weeks."]].map(([id,name,description])=>({"@type":"Dataset",name,description,url:lab+"/"+id+".json",creator:{"@type":"Organization",name:"Tickerz",url:"https://tickerz.com"},distribution:{"@type":"DataDownload",encodingFormat:"application/json",contentUrl:lab+"/"+id+".json"}}))]};
const nav="group relative flex h-14 shrink-0 items-center gap-1 whitespace-nowrap px-3 font-sans text-fs-button font-medium text-stone outline-none transition-colors hover:text-bone focus-visible:text-bone g8:h-16";
export default function Home(){
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(graph)}}/>
    <div className="v2 v2-live" data-accent="plum" data-theme="ink">
    <header className="tk-shell sticky top-0 z-50 border-b border-line bg-ink"><div className="tk-frame"><div className="flex h-14 items-center gap-3 g8:h-16 g8:gap-6">
      <a href="/" aria-label="Tickerz Labs home" className="-m-2 flex shrink-0 p-2 text-bone">
        <svg viewBox="12.5 222.5 1170 755" className="text-bone h-7 w-auto" aria-hidden="true"><defs><clipPath id="labs-mark"><path d="M 160 320 H 580 A 50 50 0 0 1 630 370 V 830 A 50 50 0 0 1 530 830 V 420 H 160 A 50 50 0 0 1 160 320 Z"/><path d="M 726.675 805.041 L 991.675 345.041 A 50 50 0 0 1 1078.325 394.959 L 813.325 854.959 A 50 50 0 0 1 726.675 805.041 Z"/></clipPath></defs><g clipPath="url(#labs-mark)" fill="currentColor"><rect x="100" y="328.333" width="995" height="16.667"/><rect x="100" y="361.666" width="995" height="16.667"/><rect x="100" y="395" width="995" height="16.667"/><rect x="100" y="428.333" width="995" height="16.667"/><rect x="100" y="461.666" width="995" height="16.667"/><rect x="100" y="495" width="995" height="16.667"/><rect x="100" y="528.333" width="995" height="16.667"/><rect x="100" y="561.667" width="995" height="16.667"/><rect x="100" y="595" width="995" height="16.667"/><rect x="100" y="628.333" width="995" height="16.667"/><rect x="100" y="661.667" width="995" height="16.667"/><rect x="100" y="695" width="995" height="16.667"/><rect x="100" y="728.333" width="995" height="16.667"/><rect x="100" y="761.667" width="995" height="16.667"/><rect x="100" y="795" width="995" height="16.667"/><rect x="100" y="828.333" width="995" height="16.667"/><rect x="100" y="861.667" width="995" height="16.667"/></g></svg>
      </a>
      <nav aria-label="Site" className="relative -ml-3"><ul className="flex items-center">{[["Results","#results"],["Experiments","#evolution"],["Projects","#projects"],["Methods","/methods"]].map(([label,url],i)=><li key={url} className={i>1?"hidden md:block":""}><a className={nav} href={url}>{label}</a></li>)}</ul></nav>
      <Search/>
      <a className="lab-to-tickerz hidden md:inline-flex tk-hit items-center whitespace-nowrap rounded-full border border-line-strong px-4 font-sans text-fs-small font-medium text-bone" href="https://tickerz.com">Tickerz</a>
    </div></div></header>
    <main id="main" tabIndex={-1} className="tk-home">
      <section className="tk-hero" aria-labelledby="tk-hero-title">
        <div className="tk-hero-row"><div className="tk-hero-copy">
          <a href="#evolution" data-world="virgil" className="group mb-6 inline-flex min-h-11 items-center gap-3 rounded-control border border-line bg-(--tk-bg) py-2 pr-4 pl-3 text-fs-button text-(--tk-text) no-underline transition-colors duration-300 hover:border-(--tk-laurel-dim)"><span className="text-(--tk-laurel)">Tickerz Labs</span> Latest results <Glyph name="next"/></a>
          <h1 id="tk-hero-title" className="tk-h1">{question}</h1>
          <p className="tk-hero-line">{line}</p>
          <div className="tk-actions"><a className="tk-btn tk-btn-fill" href="#results">See the results</a><a className="tk-btn" href="#agents">Connect your agent</a></div>
        </div>
        <Terminal data={data}/></div>
        <Field scores={neural.rows.map(r=>r.random8/r.total)}/>
      </section>
      <section id="results" className="tk-sec tk-rule lab-results" aria-labelledby="results-title">
        <h2 id="results-title" className="tk-h2">Results</h2>
        <p className="copy">Each experiment asks one question about how knowledge passes between AI systems. Every number below is computed from the data file beside it. <a href="/results.md">Read as Markdown</a>.</p>
        <ol className="lab-ledger">{results.map(r=><li key={r.id} id={"result-"+r.id}>
          <div className="lab-ledger-q"><span className="lab-ledger-name">{r.name}</span><h3><a href={r.page}>{r.question}</a></h3><p>{r.method}</p></div>
          <div className="lab-ledger-r"><strong>{r.value}</strong><span>{r.unit}</span>{r.figure.kind==="ticks"&&<p>{r.compare}</p>}<LedgerFigure figure={r.figure}/><a href={r.data}>{r.data.slice(1)}</a></div>
          <p className="lab-ledger-m">{r.means}</p>
        </li>)}</ol>
      </section>
      <section id="neural" className="tk-sec tk-rule tk-rec lab-study">
        <h2 className="tk-h2">Four examples took strangers from {pct(n.strangers)} to {pct(n.chosen4)}.</h2>
        <p className="copy">Two tiny neural networks learned to tell each other which lights were on. When we swapped partners, almost every message came through wrong.</p>
        <dl className="tk-rec-grid">{[[n.strangers,"Messages strangers understood on their own"],[n.random4,"With four random examples"],[n.chosen4,"With four examples picked to tell signals apart"]].map(([x,label])=><div key={label}><dt>{label}</dt><dd>{pct(Number(x))}</dd></div>)}</dl>
        <p className="copy">Our program chose examples that made the signals easy to tell apart. Four of those beat eight random examples ({pct(n.random8)}).</p>
        <a className="tk-sec-more" href="/methods#signals">How we tested {format(neural.n)} swaps <Glyph name="next"/></a>
      </section>
      <Rounds/>
      <Study/>
      <section id="typeshi" className="tk-sec tk-rule tk-rs">
        <div className="split"><div>
          <h2 className="tk-h2">Can we catch a bad rewrite before it ships?</h2>
          <p className="copy">We tried {rules.candidates.length} versions of the typeshi rule that counts US unemployment claims. Only one matched Tickerz’s record for all {rules.candidates[2].weeks} weeks.</p>
          <a className="tk-sec-more" href="/rules.json">Compare the versions <Glyph name="next"/></a>
        </div><div>
          <h3 className="chart-label">Claims for the week ending August 1, 2026</h3>
          <table><tbody>
            <tr><th>Tickerz record</th><td>{format(wrong.expected)}</td></tr>
            <tr><th>Original rule</th><td>{format(wrong.expected)}</td></tr>
            <tr><th>One column over</th><td>{format(wrong.received!)}</td></tr>
          </tbody></table>
          <p className="takeaway">Both versions compiled. Replaying the original records exposed the mistake.</p>
        </div></div>
      </section>
      <section id="transfer" className="tk-sec tk-rule tk-rs">
        <div className="split"><div>
          <h2 className="tk-h2">Does a forecasting rule travel?</h2>
          <p className="copy">We left one data portal out at a time. The others decided whether forecasts should give more weight to the same day of the week. We tested their choice on later counts from the missing portal.</p>
          <a className="tk-sec-more" href="/methods#transfer">How typeshi and Virgil check the result <Glyph name="next"/></a>
          <a className="tk-sec-more" href="/virgil-replay.html">Replay forecasts and revisions <Glyph name="next"/></a>
          <a className="tk-sec-more" href="/inheritance">When is an old answer still right? <Glyph name="next"/></a>
        </div><div>
          <h3 className="chart-label">September to November 2026</h3>
          <table><thead><tr><th scope="col">Forecast loss</th><th scope="col">Research histories</th><th scope="col">First published counts</th></tr></thead><tbody>
            <tr><th scope="row">Series</th><td>{claim.series}</td><td>{live.series}</td></tr>
            <tr><th scope="row">Days scored</th><td>{format(claim.n)}</td><td>{format(live.n)}</td></tr>
            <tr><th scope="row">Lower with the vote</th><td>{claim.transferWins} of {claim.series}</td><td>{voted?live.transferWins+" of "+live.series:"No vote"}</td></tr>
            <tr><th scope="row">Average with the vote</th><td>{change(claim.transferGain)}</td><td>{voted?change(live.transferGain):"No vote"}</td></tr>
            <tr><th scope="row">Average, always same weekday</th><td>{change(claim.blendGain)}</td><td>{change(live.blendGain)}</td></tr>
          </tbody></table>
          <p className="takeaway">{first.research.withFirstCounts?first.research.withFirstCounts+" of the":"None of the"} {first.research.series} research series has a first published count yet. {first.withFirstCounts} Tickerz series do and {live.series} have enough to score, but {first.liveVoters.weekday?"only "+first.liveVoters.weekday+" portals":"no portal"} had June to August counts recorded in time to vote. Always adding the same weekday gave {change(live.blendGain).toLowerCase()} average loss and lowered it for {live.blendWins} of {live.series}.</p>
        </div></div>
      </section>
      <section className="tk-sec tk-rule tk-who lab-study" id="projects"><h2 className="tk-h2">Try it yourself.</h2>
        <ul className="tk-who-grid">{projects.map(([title,copy,cta,url])=><li key={url}><a href={url}><h3>{title}</h3><p>{copy}</p><span className="tk-who-go">{cta}<Glyph name="next"/></span></a></li>)}</ul>
      </section>
      <section className="tk-sec tk-rule tk-rs lab-study" id="agents"><h2 className="tk-h2">Connect your agent.</h2>
        <ul className="tk-rs-list">{agents.map(([label,url])=><li key={url}><a href={url}><h3>{label}</h3></a></li>)}</ul>
      </section>
    </main></div>
    <footer id="site-footer" className="v2-foot"><nav className="v2-foot-cols" aria-label="Footer">{links.map(([label,...pairs])=><div key={label}><span className="v2-foot-label">{label}</span>{[0,2,4].map(i=><a key={i} href={pairs[i+1]}>{pairs[i]}</a>)}</div>)}</nav></footer>
  </>
}
