// The transfer replay again, on first published counts only. Tickerz serves them at /api/virgil/inputs as
// settlement_value and proof_day: the value as first sealed and the UTC day it was sealed. The research
// histories behind transfer.json can include later revisions; these rows cannot.
import assert from "node:assert/strict";
import {candidates,score,policy} from "./transfer.mjs";

const loss = (y,q) => [1,5,9].reduce((sum,a,i)=>{
  const d=2*(y-q[i]);
  return sum+Math.max(a*d,(a-10)*d);
},0);
const empty=()=>({n:0,base:0,blend:0});
const weekend=day=>[0,6].includes(new Date(day+"T00:00:00Z").getUTCDay());

// Stricter than score(): a forecast for a day may use only counts whose proof day is at least seven days earlier.
export function scoreLive(rows,start,end) {
  const totals={weekday:empty(),weekend:empty()};
  for(const [day,y] of rows) {
    if(day<start || day>=end) continue;
    const cut=Date.parse(day)-7*86400000;
    const q=candidates(rows.filter(r=>Date.parse(r[2])<=cut).map(([d,v])=>[d,v]),day);
    if(!q) continue;
    const row=totals[weekend(day)?"weekend":"weekday"];
    row.n++;
    row.base+=loss(y,q.base);
    row.blend+=loss(y,q.blend);
  }
  return totals;
}

const total=(fit,policy)=>{
  const row={n:0,base:0,transfer:0,alwaysBlend:0};
  for(const bucket of ["weekday","weekend"]){
    const t=fit[bucket];
    row.n+=t.n;
    row.base+=t.base;
    row.alwaysBlend+=t.blend;
    row.transfer+=t[policy[bucket].method];
  }
  return row;
};

// Equal weight per series, the same summary as the Labs and Reality Gym pages.
export function summary(scores) {
  const series=scores.filter(s=>s.n>0);
  const gain=key=>series.length?Math.round(1000*series.reduce((v,s)=>v+(s.base-s[key])/s.base,0)/series.length)/10:null;
  return {series:series.length,n:series.reduce((v,s)=>v+s.n,0),
    transferWins:series.filter(s=>s.transfer<s.base).length,transferGain:gain("transfer"),
    blendWins:series.filter(s=>s.alwaysBlend<s.base).length,blendGain:gain("alwaysBlend")};
}

export function firstCounts(inputs,claim) {
  assert.equal(inputs.schema,"virgil-inputs/1");
  const research=claim.sources.map(s=>s.ticker);
  const sources=inputs.indices.filter(i=>i.period==="day").map(i=>{
    assert.match(i.domain,/^[a-z0-9.-]+$/);
    // [period, first published count, proof day]. A row without a proof is not a first count and is dropped.
    const rows=i.rows.filter(r=>r[2]!==null).map(r=>[r[0],r[2],r[3]]);
    let last="";
    for(const [day,y,proof] of rows){
      assert.ok(last<day && day<=proof && Number.isFinite(y));
      last=day;
    }
    const points=rows.map(([d,v])=>[d,v]);
    return {ticker:i.ticker,domain:i.domain,firstCounts:rows.length,
      fit:score(points,...claim.training),test:score(points,...claim.test),live:scoreLive(rows,...claim.test)};
  }).filter(s=>s.firstCounts>0);
  const covered=research.filter(t=>sources.some(s=>s.ticker===t));
  const portals=[...new Set(sources.map(s=>s.domain))].sort();
  const policies=Object.fromEntries(portals.map(host=>[host,policy(sources,host)]));
  const scores=sources.map(s=>({ticker:s.ticker,...total(s.test,policies[s.domain])}));
  const live=sources.map(s=>({ticker:s.ticker,...total(s.live,policies[s.domain])}));
  const voters=bucket=>new Set(sources.filter(s=>s.fit[bucket].n>=8).map(s=>s.domain)).size;
  return {schema:"tickerz-transfer-first/1",read_at:inputs.read_at,inputs_sha256:inputs.sha256,
    claim:{snapshot:claim.snapshot,...summary(claim.scores)},
    research:{series:research.length,withFirstCounts:covered.length},
    training:claim.training,test:claim.test,lagDays:claim.lagDays,loss:claim.loss,
    voters:{weekday:voters("weekday"),weekend:voters("weekend")},
    sources,policies,scores,live,
    result:{sealed:summary(scores),live:summary(live)}};
}
