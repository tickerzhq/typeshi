import Glyph from "./Glyph";
import Population from "./Population";
import Study from "./Study";
import {Bar,Drawer,End,Plate} from "./Plate";
import Rounds from "./Rounds";
import transfer from "../public/transfer.json";
import first from "../public/transfer-first.json";
import neural from "../public/neural.json";
import rules from "../public/rules.json";
import {results} from "./results";
import LedgerFigure from "./LedgerFigure";
import {question,line,projects,agents} from "./content/home";


const ts="https://tock.tickerz.com";
const repo="https://github.com/tickerzhq/tock/tree/main/labs";
const format=(x:number)=>x.toLocaleString("en-US");
const pct=(x:number,total=neural.totals.total)=>(x*100/total).toFixed(1)+"%";
const claim=first.claim,live=first.result.live;
const voted=first.liveVoters.weekday>=3&&first.liveVoters.weekend>=3;
const change=(g:number)=>g>0?g.toFixed(1)+"% lower":g<0?(-g).toFixed(1)+"% higher":"No change";
const n=neural.totals;
const lab="https://labs.tickerz.com";
const wrong=rules.candidates[3].first!;
const graph={"@context":"https://schema.org","@graph":[{"@type":"WebSite",name:"Tickerz Labs",url:lab+"/"},
  ...[["transfer","Forecast transfer","Hold one portal out and test a rule learned from the others."],["neural","Can strangers learn each other’s signals?","Four chosen examples versus random examples across independently trained small networks."],["migration","Migration and meaning","Route success after exchanging members in 128 simulated worlds."],["memory","Updating a dictionary","Comparison of translation strategies 120 generations after contact."],["rules","Replaying the claims rule","Comparison of 23 tock counter variants against 18 published weeks."]].map(([id,name,description])=>({"@type":"Dataset",name,description,url:lab+"/"+id+".json",creator:{"@type":"Organization",name:"Tickerz",url:"https://tickerz.com"},distribution:{"@type":"DataDownload",encodingFormat:"application/json",contentUrl:lab+"/"+id+".json"}}))]};
export default function Home(){
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(graph)}}/>
    <Bar/>
    <main id="main" tabIndex={-1} className="tk-home">
      <Plate page="/" title={question} go="#population" label="Watch them find one">{line}</Plate>
      <Population title="Everyone starts with their own."/>
      <section id="results" className="drawers lab-ledger" aria-label="Results">
        {results.map(r=><Drawer key={r.id} id={"result-"+r.id} title={<><strong>{r.value}</strong><span>{r.unit}</span></>}>
          <h3><a href={r.page}>{r.question}</a></h3>
          <p className="lab-means">{r.means}</p>
          <LedgerFigure figure={r.figure}/>
          <p>{r.compare}</p><p>{r.method}</p>
          <a href={r.data}>{r.data.slice(1)}</a>
        </Drawer>)}
      </section>
      <div className="drawers">
      <Drawer id="neural" title="Can strangers understand each other?">
        <p className="copy">Two tiny neural networks learned to tell each other which lights were on. When we swapped partners, almost every message came through wrong.</p>
        <dl className="tk-rec-grid">{[[n.strangers,"Messages strangers understood on their own"],[n.random4,"With four random examples"],[n.chosen4,"With four examples picked to tell signals apart"]].map(([x,label])=><div key={label}><dt>{label}</dt><dd>{pct(Number(x))}</dd></div>)}</dl>
        <p className="copy">Our program chose examples that made the signals easy to tell apart. Four of those beat eight random examples ({pct(n.random8)}).</p>
        <a className="tk-sec-more" href="/methods#signals">How we tested {format(neural.n)} swaps <Glyph name="next"/></a>
      </Drawer>
      <Rounds/>
      <Study/>
      <Drawer id="tock" title="Can we catch a bad rewrite?">
        <div className="split"><div>
          <p className="copy">We tried {rules.candidates.length} versions of the tock rule that counts US unemployment claims. Only one matched Tickerz’s record for all {rules.candidates[2].weeks} weeks.</p>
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
      </Drawer>
      <Drawer id="transfer" title="Does a forecasting rule travel?">
        <div className="split"><div>
          <p className="copy">We left one data portal out at a time. The others decided whether forecasts should give more weight to the same day of the week. We tested their choice on later counts from the missing portal.</p>
          <a className="tk-sec-more" href="/methods#transfer">How tock and Virgil check the result <Glyph name="next"/></a>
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
      </Drawer>
      <Drawer id="projects" title="Try it yourself">
        <ul className="tk-who-grid">{projects.map(([title,copy,cta,url])=><li key={url}><a href={url}><h3>{title}</h3><p>{copy}</p><span className="tk-who-go">{cta}<Glyph name="next"/></span></a></li>)}</ul>
      </Drawer>
      <Drawer id="agents" title="Connect your agent">
        <ul className="tk-rs-list">{agents.map(([label,url])=><li key={url}><a href={url}><h3>{label}</h3></a></li>)}</ul>
      </Drawer>
      </div>
    </main>
    <End from="/"/>
  </>
}
