import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {firstCounts,scoreLive} from "../engine/first-counts.mjs";
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const packet=read("public/transfer-first.json");

test("the first count packet is what the engine makes from the committed read",()=>{
  assert.deepEqual(read("public/transfer-first.json"),JSON.parse(JSON.stringify(firstCounts(read("engine/inputs.json"),read("public/transfer.json")))));
});

// The numbers the Labs page, the methods page and the Reality Gym show. A new read that moves them fails here first.
test("the published claim and the first count result",()=>{
  assert.deepEqual(packet.claim,{snapshot:"2026-12-13",series:14,n:1054,transferWins:11,transferGain:5.3,blendWins:11,blendGain:5.3});
  assert.deepEqual(packet.research,{series:14,withFirstCounts:0});
  assert.deepEqual(packet.voters,{weekday:2,weekend:2});
  assert.deepEqual(packet.liveVoters,{weekday:0,weekend:0});
  assert.equal(packet.withFirstCounts,11);
  assert.deepEqual(packet.result.live,{series:6,n:210,transferWins:0,transferGain:0,blendWins:1,blendGain:-20.4});
  assert.deepEqual(packet.result.sealed,{series:6,n:496,transferWins:0,transferGain:0,blendWins:1,blendGain:-2.2});
  assert.equal(packet.read_at,"2026-12-14T19:49:12.057Z");
});

test("a live forecast cannot use a count sealed less than seven days before its day",()=>{
  const day=i=>new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10);
  const rows=Array.from({length:40},(_,i)=>[day(i),i+1,day(i+1)]);
  assert.equal(scoreLive(rows,day(35),day(36)).weekday.n+scoreLive(rows,day(35),day(36)).weekend.n,1);
  // A day recorded more than seven days late is not a first published count and is not scored.
  const slow=rows.map(([d,v],i)=>[d,v,i===35?day(39):day(i+1)]);
  assert.equal(scoreLive(slow,day(35),day(36)).weekday.n+scoreLive(slow,day(35),day(36)).weekend.n,1);
  const slower=rows.map(([d,v],i)=>[d,v,i===35?day(39+5):day(i+1)]);
  assert.equal(scoreLive(slower,day(35),day(36)).weekday.n+scoreLive(slower,day(35),day(36)).weekend.n,0);
  // Every count sealed late: nothing was known in time, so nothing is scored.
  const late=rows.map(([d,v])=>[d,v,day(39)]);
  const t=scoreLive(late,day(35),day(36));
  assert.equal(t.weekday.n+t.weekend.n,0);
});
