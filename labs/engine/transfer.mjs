// A transferable decision, not an exchange of raw rows or model weights.
// For integer counts the sum of three pinball losses times 60 is an integer,
// including for a 50:50 blend. This lets a second implementation compare exactly.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";

export const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const weekday = day => new Date(day + "T00:00:00Z").getUTCDay();
const group = day => [0,6].includes(weekday(day)) ? "weekend" : "weekday";
const quantiles = values => {
  const sorted = values.slice().sort((a,b)=>a-b);
  return [1,5,9].map(n=>sorted[Math.ceil(n*sorted.length/10)-1]);
};
export function candidates(points,day) {
  const eligible = points.filter(([date])=>Date.parse(date)<=Date.parse(day)-7*86400000);
  const same = eligible.filter(([date])=>weekday(date)===weekday(day)).slice(-8);
  if(eligible.length<28 || same.length<4) return null;
  const base=quantiles(eligible.slice(-28).map(p=>p[1]));
  const calendar=quantiles(same.map(p=>p[1]));
  return {base,blend:base.map((v,i)=>(v+calendar[i])/2)};
}
const loss = (y,q) => [1,5,9].reduce((sum,a,i)=>{
  const d=2*(y-q[i]);
  return sum+Math.max(a*d,(a-10)*d);
},0);

export function score(points,start,end) {
  const empty=()=>({n:0,base:0,blend:0});
  const totals={weekday:empty(),weekend:empty()};
  for(const [day,y] of points) {
    if(day<start || day>=end) continue;
    const q=candidates(points,day);
    if(!q) continue;
    const row=totals[group(day)];
    row.n++;
    row.base+=loss(y,q.base);
    row.blend+=loss(y,q.blend);
  }
  return totals;
}

// Within a portal each series gets one vote. A portal abstains on a tie.
export function policy(sources,exclude) {
  const decisions={};
  for(const bucket of ["weekday","weekend"]) {
    const votes=new Map();
    for(const s of sources) {
      if(s.domain===exclude) continue;
      const {n,base,blend}=s.fit[bucket];
      if(n<8) continue;
      votes.set(s.domain,(votes.get(s.domain)??0)+Math.sign(base-blend));
    }
    const yes=[],no=[];
    for(const [domain,vote] of votes) {
      if(vote>0) yes.push(domain);
      if(vote<0) no.push(domain);
    }
    decisions[bucket]={yes:yes.sort(),no:no.sort(),method:yes.length>=3 && yes.length>no.length?"blend":"base"};
  }
  return decisions;
}

export function experiment(catalog,read) {
  assert.equal(catalog.schema,"tickerz-counts/1");
  const sources=catalog.rules.filter(r=>r.kind==="research" && r.files.history).map(r=>{
    const {ticker,domain}=r;
    assert.match(ticker,/^[A-Z0-9]+$/);
    const file=name=>read(ticker.toLowerCase()+"/"+name);
    const raw=file("history.json");
    const h=JSON.parse(raw),rule=file("rule.json").trimEnd(),spec=JSON.parse(rule);
    const binding=JSON.parse(file("count.ts").match(/^export const BINDINGS_JSON = (.+);$/m)[1]);
    assert.equal(hash(binding),r.counter_hash);
    assert.equal(JSON.parse(binding).rule_hash,r.rule_hash);
    assert.equal(hash(rule),r.rule_hash);
    assert.equal(h.rule_hash,r.rule_hash);
    assert.equal(spec.ticker,ticker);
    assert.equal(spec.cadence,"day");
    assert.equal(h.ticker,ticker);
    assert.equal(h.generated_on,catalog.generated_on);
    assert.equal(new URL(h.publisher).hostname,domain);
    assert.equal(h.publisher,spec.query.file);
    assert.equal(h.points.length,r.observations);
    assert.equal(h.points.at(-1)[0],r.through);
    let last="";
    for(const [day,y] of h.points) {
      assert.ok(last<day && day<h.generated_on && new Date(day).toISOString().slice(0,10)===day);
      assert.ok(Number.isSafeInteger(y) && y>0 && y<=50000);
      last=day;
    }
    return {ticker,domain,rule_hash:r.rule_hash,counter_hash:r.counter_hash,history_sha256:hash(raw),
      fit:score(h.points,"2026-06-01","2026-09-01"),test:score(h.points,"2026-09-01","2026-12-01")};
  });
  assert.ok(sources.length && new Set(sources.map(s=>s.ticker)).size===sources.length);
  const portals=[...new Set(sources.map(s=>s.domain))].sort();
  const policies=Object.fromEntries(portals.map(host=>[host,policy(sources,host)]));
  const scores=sources.map(s=>{
    const row={ticker:s.ticker,n:0,base:0,transfer:0,alwaysBlend:0};
    for(const bucket of ["weekday","weekend"]){
      const t=s.test[bucket];
      row.n+=t.n;
      row.base+=t.base;
      row.alwaysBlend+=t.blend;
      row.transfer+=t[policies[s.domain][bucket].method];
    }
    return row;
  });
  return {schema:"tickerz-transfer/1",snapshot:catalog.generated_on,training:["2026-06-01","2026-09-01"],
    test:["2026-09-01","2026-12-01"],lagDays:7,loss:"mean pinball x 60",sources,policies,scores};
}
