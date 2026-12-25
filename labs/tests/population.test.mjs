import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {census,gather,talk} from "../engine/population.ts";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");

test("agents that only talk to neighbours lose most of their languages, and the same seed replays",()=>{
  const run=seed=>{const p=gather(24,12,seed);const start=census(p).languages;for(let i=0;i<200;i++)talk(p);return [start,census(p).languages]};
  for(const seed of [1,2,3]){const [a,b]=run(seed);assert.ok(a>150&&b<a/8,`${a} to ${b}`);assert.deepEqual(run(seed),[a,b])}
});
test("no agent is ever without a mark, and marks are only ever learned from another agent",()=>{
  const p=gather(10,10,7),born=new Set(p.knows.flat());
  for(let i=0;i<60;i++)talk(p);
  assert.ok(p.knows.every(k=>k.length>0&&k.every(m=>born.has(m))));
});
test("Labs and tock press the same marks into the same clay",()=>{
  assert.equal(read("../app/marks.ts"),read("../../site/src/lib/marks.ts"));
  assert.equal(read("../app/clay.ts"),read("../../site/src/components/clay.ts").replace('"@/lib/marks"','"./marks"'));
});
