import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
test("replay ships the checked series and preserves the two controls",()=>{
  const raw=readFileSync("public/virgil-revisions.json","utf8");
  const page=readFileSync("public/virgil-replay.html","utf8");
  assert.ok(page.includes(raw));
  assert.equal(createHash("sha256").update(page).digest("hex"),"451a2e96b4ff94747b9c570ebb01ead8b30d2e6f20f20951a783e491435f9998");
  const series=JSON.parse(raw);
  for(const [k,n,w,l,changes] of [["ipt",380,110,100,78],["ruc",379,75,81,18],["cpi",378,93,97,34]]){
    const rows=series[k].cases;
    assert.equal(new Set(rows.map(r=>r[0])).size,n);
    assert.equal(rows.length,n);
    assert.equal(rows.filter(r=>r[1]).length,w);
    assert.equal(rows.filter(r=>r[2]).length,l);
    assert.equal(rows.filter(r=>r[1]!==r[2]).length,changes);
  }
});
