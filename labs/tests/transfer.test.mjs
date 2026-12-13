import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {candidates,score,policy} from "../engine/transfer.mjs";
const packet=JSON.parse(readFileSync("public/transfer.json","utf8"));
test("a portal cannot teach itself and the later test cannot vote",()=>{
  for(const [domain,decision] of Object.entries(packet.policies)){
    const donors=packet.sources.filter(s=>s.domain!==domain).map(({domain,fit})=>({domain,fit}));
    assert.deepEqual(policy(donors,domain),decision);
    assert.deepEqual(policy(packet.sources.slice().reverse(),domain),decision);
  }
  const row={n:8,base:12,blend:8};
  const donors=["A","B","C"].map(domain=>({domain,fit:{weekday:row,weekend:row}}));
  assert.equal(policy(Array(12).fill(donors[0]),"other").weekday.method,"base");
  assert.equal(policy(donors,"other").weekday.method,"blend");
  assert.equal(policy(donors,"B").weekday.method,"base");
});
test("the holdout compares both controls on the very same observations",()=>{
  for(const s of packet.sources){
    const row=packet.scores.find(r=>r.ticker===s.ticker);
    for(const k of ["base","n"])assert.equal(row[k],s.test.weekday[k]+s.test.weekend[k]);
    assert.equal(row.alwaysBlend,s.test.weekday.blend+s.test.weekend.blend);
    assert.equal(row.transfer,["weekday","weekend"].reduce((n,k)=>n+s.test[k][packet.policies[s.domain][k].method],0));
  }
});
test("a week of separation, no zeroes for absent dates, no future observations",()=>{
  const ds=Array.from({length:35},(_,i)=>[new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),i+1]);
  assert.equal(candidates(ds.slice(0,27),"2026-02-04"),null);
  const q=candidates(ds,"2026-02-04");
  assert.deepEqual(q,{base:[3,14,26],blend:[5,14,27]});
  assert.deepEqual(candidates(ds.slice(0,28),"2026-02-04"),q);
  assert.equal(score(ds,"2026-02-04","2026-02-05").weekday.n,1);
  assert.equal(score(ds.slice(0,34),"2026-02-04","2026-02-05").weekday.n,0);
});
