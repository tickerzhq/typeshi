import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { veil } from "../wordless/run.mjs";
import { apply, asked, held, hidden, lines, NESTED, rivals, train } from "../nested/world.mjs";
import { gate, gradeAnswer, prompts, regrade } from "../nested/run.mjs";

// A hand-written notation for the same world, so the whole path is checked without a model.
const glyph = { inc: "+", dbl: "=", neg: "~", sq: "^", rev: "<", sort: "/", tail: "!", pos: ">", even: "%", big: "#" };
const say = (p) => p.map((s) => typeof s === "string" ? glyph[s] : {
  keep: () => `?${glyph[s[1]]}`, pick: () => `${glyph[s[1]]}[${say(s[2])}|${say(s[3])}]`, rep: () => `${"*".repeat(s[1])}[${say(s[2])}]`,
  until: () => `@${glyph[s[1]]}[${say(s[2])}]`, both: () => `&[${say(s[1])}|${say(s[2])}]`,
}[s[0]]()).join("");
const source = `function run(p,l){const g=[...p];let i=0;const A={"+":l=>l.map(x=>x+1),"=":l=>l.map(x=>x*2),"~":l=>l.map(x=>0-x),"^":l=>l.map(x=>x*x),"<":l=>[...l].reverse(),"/":l=>[...l].sort((a,b)=>a-b),"!":l=>l.slice(1)},P={">":x=>x>0,"%":x=>x%2===0,"#":x=>x>5};
const body=()=>{i++;const a=seq();if(g[i]==="|"){i++;const b=seq();i++;return[a,b]}i++;return[a]};
const seq=()=>{const f=[];while(i<g.length&&g[i]!=="]"&&g[i]!=="|"){const c=g[i++];if(A[c])f.push(A[c]);else if(c==="?"){const q=P[g[i++]];f.push(l=>l.filter(q))}else if(P[c]){const[a,b]=body();f.push(l=>l.flatMap(x=>P[c](x)?a([x]):b([x])))}else if(c==="*"){let n=1;while(g[i]==="*"){n++;i++}const[a]=body();f.push(l=>{for(let k=0;k<n;k++)l=a(l);return l})}else if(c==="@"){const q=P[g[i++]],[a]=body();f.push(l=>l.map(x=>{for(let k=0;k<99&&!q(x);k++)[x]=a([x]);return x}))}else if(c==="&"){const[a,b]=body();f.push(l=>[...a(l),...b(l)])}else throw 1}return l=>f.reduce((v,h)=>h(v),l)};return seq()(l)}`;
const inv = { source, programs: train.map(say), exam: [] }, raw = (a) => "work\n```json\n" + JSON.stringify(a) + "\n```";
const text = (p) => JSON.stringify(p), out = (p, ls) => { try { return ls.map((l) => text(apply(p, l))).join(); } catch { return null; } };

test("nothing asked was shown, and nothing shown has one form inside another", () => {
  const deep = (p) => p.reduce((d, s) => Math.max(d, typeof s === "string" || s[0] === "keep" ? 0 : 1 + Math.max(...s.slice(1).filter(Array.isArray).map(deep))), 0);
  for (const h of held) assert.ok(!train.some((t) => out(t, hidden(0)) === out(h, hidden(0))), text(h));
  assert.ok(train.every((t) => deep(t) <= 1));
  assert.ok(held.slice(0, NESTED).every((h) => deep(h) === 1) && held.slice(NESTED).every((h) => deep(h) === 2 || text(h).includes('["both",[["rep"')));
});
test("a language with one symbol per operation cannot say most of what is asked", () => {
  const say = new Set(), want = held.map((h, k) => out(h, hidden(k).slice(0, 6)));
  for (const p of lines(4)) held.forEach((_, k) => { if (!say.has(k) && out(p, hidden(k).slice(0, 6)) === want[k]) say.add(k); });
  assert.deepEqual([...say].sort((a, b) => a - b), [2, 3, 7]);
});
test("no question has a second answer among the programs of one form", () => {
  // Every eleventh rival here. All of them were tried before the first run (README).
  const want = held.map((h, k) => asked(k).map((l) => text(apply(h, l)))); let n = 0;
  for (const r of rivals()) if (n++ % 11 === 0) held.forEach((h, k) => {
    let fits = true; try { for (let i = 0; i < want[k].length && fits; i++) fits = text(apply(r, asked(k)[i])) === want[k][i]; } catch { fits = false; }
    if (fits) assert.equal(out(r, hidden(k)), out(h, hidden(k)), `${text(r)} fits question ${k + 1}`);
  });
});
test("a right notation passes the gate and right answers score full marks through the veil", () => {
  assert.deepEqual(gate(inv, "given"), []);
  assert.equal(gate({ ...inv, programs: ["=", ...inv.programs.slice(1)] }, "given").length, 1);
  const v = veil(inv, 5), right = held.map((h) => v.hide(say(h)));
  assert.equal(gradeAnswer(inv, "given", 5, "veiled", raw(right)).ok.filter(Boolean).length, 16);
  assert.equal(gradeAnswer(inv, "given", 5, "veiled", raw([right[1], ...right.slice(1)])).ok.filter(Boolean).length, 15);
  for (const a of ["no idea", raw(null), raw([])]) assert.equal(gradeAnswer(inv, "given", 5, "veiled", a).ok.filter(Boolean).length, 0);
});
test("in the free world an exam cannot be padded, repeated or use a new symbol", () => {
  const free = { ...inv, exam: held.map(say) }, why = (k, p) => gate({ ...free, exam: free.exam.map((e, i) => (i === k ? p : e)) }, "free").filter((w) => w.startsWith(`asked ${k + 1}:`));
  assert.deepEqual(gate({ ...free, programs: [...free.programs] }, "free").filter((w) => !/^asked \d+: shorter/.test(w)), []);
  assert.equal(why(0, "+=~¤")[0], "asked 1: a symbol that no shown program has");
  assert.ok(why(0, free.programs[10]).some((w) => w.includes("the same as another")));
  assert.ok(why(0, "%[^|+]~~").some((w) => w.includes("does nothing") || w.includes("the same")));
});
test("the controls keep the marks and lose what they are for", () => {
  const p = prompts(inv, "given", 5), v = veil(inv, 5), programs = (t) => t.split("\n\nNow the other way")[0].split("\n\n").slice(1).map((b) => b.split("\n")[0]);
  const real = inv.programs.map(v.hide), sorted = (s) => [...s].sort().join("");
  assert.deepEqual(programs(p.veiled), real); assert.deepEqual(programs(p.scrambled), real);
  programs(p.jumbled).forEach((q, k) => { assert.equal(sorted(q), sorted(real[k])); if (new Set(real[k]).size > 1) assert.notEqual(q, real[k]); });
  for (const arm of ["veiled", "jumbled", "scrambled"]) assert.ok(!p[arm].includes("function run"));
});
const RESULTS = new URL("../nested/results.json", import.meta.url);
test("the committed results are what the raw answers grade to", { skip: !existsSync(RESULTS) }, () => {
  assert.deepEqual(regrade(), JSON.parse(readFileSync(RESULTS, "utf8")));
});
