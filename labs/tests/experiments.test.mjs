import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync as read} from "node:fs";
import {challenge,grade,parseSeed} from "../engine/round.ts";
import {neural} from "../engine/neural.ts";
import {audit} from "../engine/audit.ts";
import {choose,record,propose} from "../worker/research.mjs";
const json=name=>JSON.parse(read("public/"+name+".json"));
test("shared engine and real counter match the typeshi sources",()=>{
  for(const source of ["ecology","contact","world-run","translation","translate","signals"])
    assert.deepEqual(read("engine/"+source+".ts"),read("../site/src/lib/"+source+".ts"));
  assert.deepEqual(read("engine/claims.ts"),read("../rules/layoffs/count.ts"));
});
test("reproduce raw results and aggregates",()=>{
  for(const name of ["neural","memory"]){
    const {rows,totals}=json(name);
    assert.equal(rows.length,4096);
    for(const [k,v] of Object.entries(totals))assert.equal(rows.reduce((n,r)=>n+r[k],0),v);
    for(const i of [0,1,99,4095]){
      const row=rows[i];
      if(name==="neural")assert.deepEqual(neural(row.seed),row);
      else assert.equal(grade(row.seed,"0123").freshHits,row.freshHits);
    }
  }
  assert.equal(json("rules").candidates.filter(r=>!r.differences).length,1);
  for(const [i,row] of json("audit").rows.entries()){
    assert.deepEqual(audit(i+1),row);assert.equal(row.passed,4);
  }
  const d=json("migration");
  assert.equal(d.worlds.length,128);
  assert.deepEqual([3,4].map(i=>d.worlds.filter(w=>w.runs[i].at(-1)[1]<w.runs[i].at(-1)[0]).length),[2,73]);
});
test("reject invalid inputs and learn only after scoring",async()=>{
  for(const s of ["","-2","123456789","1a"])assert.equal(parseSeed(s),null);
  assert.throws(()=>grade(1,"1111"));
  const task=challenge(2),state={recent:[],history:{},count:0};
  const decision=choose(state,task,null);
  assert.equal(decision.picked,"fresh");
  assert.equal(await propose({run:async()=>({response:"0021"})},task),null);
  assert.equal(await propose({run:async()=>({choices:[{message:{content:'{"code":"1302"}'}}]})},task),"1302");
  assert.equal(await propose({run:async()=>({response:{code:"0123"}})},task),"0123");
  const score=grade(2,"0123");
  record(state,task,null,decision,{...score,originalHits:38400},"test");
  assert.equal(state.recent[0].hits.model,null);
  assert.equal(choose(state,task,null).picked,"original");
});
