import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { initSync, transpile } from "../src/wasm/typeshi_wasm.js";
import { infer, translationStudy } from "../src/lib/translation.ts";
import { handoff } from "../src/lib/handoff.ts";
import { lexicon } from "../src/lib/symbols.ts";
import { evolveRing, initial } from "../src/lib/ring.ts";

const read = path => readFileSync(new URL("../public/"+path,import.meta.url));
const maps = JSON.parse(read("openapi.json")).components.schemas.SignalMap.enum;
initSync({module:read("typeshi.wasm")});

test("every prefix uses only its examples and agrees with the public replay", () => {
  const { totals, improved, worse, worlds } = translationStudy();
  assert.equal(improved,123);
  assert.equal(worse,0);
  assert.deepEqual(totals.map(r => r.hits),[297426,926134,2228861,4292686]);
  const scores = Object.fromEntries(maps.map(m => [m,JSON.parse(read("lab/contact/"+m+".json"))]));
  for (const {seed,examples,rounds} of worlds) {
    for (const [n,r] of rounds.entries()) {
      const count = m => examples.slice(0,n).filter(([x,y]) => Number(m[x])===y).length;
      assert.equal(r.map, maps.find(m => count(m)===Math.max(...maps.map(count))));
      assert.equal(r.hits, scores[r.map][seed-1].route.hits);
      assert.equal(r.total, scores[r.map][seed-1].route.total);
    }
  }
  assert.equal(infer([]),"0123");
});

test("all signal permutations compile and the proof rejects an incorrect inverse", () => {
  for (const invalid of ["", "2100", "0124", "0123\n"]) assert.throws(()=>handoff(invalid));
  const proofs = maps.map(m => {
    const { source, proof } = handoff(m);
    assert.equal(JSON.parse(transpile(source,false)).ok,true);
    return proof.replaceAll("TypeshiTranslation", "Translation"+m);
  });
  if (process.env.TYPESHI_LEAN) {
    const check = input => spawnSync(process.env.TYPESHI_LEAN,["--stdin"],{input,encoding:"utf8"});
    const result = check(proofs.join("\n"));
    assert.equal(result.status,0,result.stdout + result.stderr);
    assert.equal(check(handoff("0231").proof.replace("reverse := table 0 3 1 2","reverse := table 0 1 2 3")).status,1);
  }
});

test("the dictionary saves 135 bits including its table and each program drives the ring", () => {
  const {words,raw,encoded,used} = lexicon();
  assert.deepEqual([raw,encoded,used],[12288,12153,27]);
  assert.equal(new Set(words.map(w=>w.outputs)).size,8);
  for (const w of words) {
    assert.equal(JSON.parse(transpile(w.source,false)).ok,true);
    const rows=evolveRing(w.outputs,initial);
    assert.equal(rows.length,39);
    for(const [t,row] of rows.slice(0,-1).entries()) {
      const padded=[...row.slice(-2),...row,...row.slice(0,2)].join("");
      assert.deepEqual(rows[t+1],row.map((_,x)=>Number(w.outputs[parseInt(padded.slice(x,x+5),2)])));
    }
  }
});

test("the inheritance snapshots replay the same tasks before and after contact", {timeout:90000}, async () => {
  const {report} = await import("./inheritance.mjs");
  const frozen = JSON.parse(read("lab/inheritance.json"));
  assert.deepEqual(report(),frozen);
  assert.equal(frozen.summary[0].apart.saved,4292686);
  assert.deepEqual(frozen.summary[0].mixed,frozen.summary[0].apart);
  const {apart,mixed}=frozen.summary.at(-1);
  assert.ok(apart.saved>apart.plain);
  assert.ok(mixed.saved<mixed.plain && mixed.updated>mixed.plain);
});

test("swapping two outputs preserves reversibility and reaches every translator", async () => {
  const {swapSignals, readRemix, remixLink} = await import("../src/lib/remix.ts");
  const reachable = new Set(["0123"]);
  for (const map of reachable) {
    for (let i = 0; i < 4; i++) for (let j = i+1; j < 4; j++) {
      const next = swapSignals(map,i,j);
      assert.equal(swapSignals(next,i,j),map);
      reachable.add(next);
    }
    for (const seed of [1,128]) {
      const url = new URL(remixLink(seed,map),"https://typeshi.tickerz.com");
      assert.deepEqual(readRemix(url.search),{seed,map});
    }
  }
  assert.deepEqual([...reachable].sort(), [...maps].sort());
  for (const invalid of ["", "?world=0&signals=0123", "?world=129&signals=0123", "?world=2&signals=0023", "?world=1e2&signals=0123"]) {
    assert.equal(readRemix(invalid), null);
  }
  assert.throws(() => swapSignals("0123",0,4));
});

test("a custom translator stays fixed across both simulated histories", async () => {
  const {follow} = await import("../src/lib/inheritance.ts");
  const replay = follow(1,"0213");
  assert.equal(replay.length,18);
  assert.ok(replay.every(r=>r.inherited==="0213"));
  assert.equal(replay[0].saved,12402);
  assert.equal(replay.at(-1).saved,12483);
  assert.deepEqual(follow(1,"0231"),follow(1));
  assert.throws(()=>follow(129,"0213"));
});
