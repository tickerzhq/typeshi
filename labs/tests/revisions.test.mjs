import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
test("replay ships the checked series and preserves the two controls",()=>{
  const raw=readFileSync("public/virgil-revisions.json","utf8");
  const page=readFileSync("public/virgil-replay.html","utf8");
  assert.ok(page.includes(raw));
  assert.equal(createHash("sha256").update(page).digest("hex"),"72c5d2741ba497ecfd92c15dcb78c140475101b2534af615f5c98bc3a3d405b2");
  const series=JSON.parse(raw);
  for(const [k,n,w,l,changes] of [["ruc",379,75,81,18],["cpi",378,93,97,34]]){
    const rows=series[k].cases;
    assert.equal(new Set(rows.map(r=>r[0])).size,n);
    assert.equal(rows.length,n);
    assert.equal(rows.filter(r=>r[1]).length,w);
    assert.equal(rows.filter(r=>r[2]).length,l);
    assert.equal(rows.filter(r=>r[1]!==r[2]).length,changes);
  }
});
