import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
const read=path=>readFileSync(path,"utf8");
const names=text=>new Set([...text.matchAll(/(--tk-[a-z0-9-]+)\s*:/g)].map(m=>m[1]));
const tokens=read("app/tokens.css"),bundle=read("public/tickerz.css"),style=read("app/style.css");

test("token values come only from the tickerz tokens.json copy",()=>{
  assert.match(tokens.split("\n")[0],/^\/\* tickerz packages\/tokens\/tokens\.json sha256 [0-9a-f]{64}, copied by labs\/scripts\/tokens\.mjs/);
  const set=names(tokens);
  assert.ok(set.has("--tk-bg") && set.has("--tk-space-4") && set.has("--tk-size-ui"));
  // No selector in the bundle sets a token that tokens.css sets under the same selector. Overrides of their own stay.
  const norm=sel=>sel.replace(/\/\*[\s\S]*?\*\//g,"").replace(/["'\s]/g,"");
  const pairs=text=>[...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([,sel,body])=>[...names(body)].map(n=>norm(sel)+" "+n));
  const own=new Set(pairs(tokens));
  assert.deepEqual(pairs(bundle).filter(p=>own.has(p)),[]);
  assert.match(bundle,/:root\[data-dir=cvd\][^{]*\{--tk-up:var\(--tk-dir-up\);--tk-down:var\(--tk-dir-down\)\}/);
  assert.match(read("app/layout.tsx"),/import "\.\/tokens\.css";\nimport "\.\/style\.css";/);
});

test("the Labs stylesheet sets no color, spacing or type size by hand",()=>{
  assert.doesNotMatch(style,/#[0-9a-f]{3,8}\b|\b(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/i);
  for(const [,prop,value] of style.matchAll(/(?<=[{;])([a-z-]+):([^;}]+)/g)){
    if(/^(margin|padding|gap|row-gap|column-gap|font-size)/.test(prop)) assert.doesNotMatch(value,/\d+px/,prop+":"+value);
  }
  const defined=new Set([...names(tokens),...names(bundle),...names(style)]);
  for(const [,name] of style.matchAll(/var\((--tk-[a-z0-9-]+)/g)) assert.ok(defined.has(name),name);
});

test("every token the homepage bundle reads without a fallback is defined",()=>{
  // A step tokens.json retires would otherwise leave the bundle reading nothing, and its spacing would drop to zero.
  // Set inline by a tickerz component, not by a token: --tk-stack-dwell by StackShowcase, which Labs does not render.
  const inline=["--tk-stack-dwell"];
  const defined=new Set([...names(tokens),...names(bundle),...names(style),...inline]);
  for(const [,name] of bundle.matchAll(/var\((--tk-[a-z0-9-]+)\)/g)) assert.ok(defined.has(name),name);
});

// Where a tickerz checkout sits beside typeshi (or TICKERZ_DIR names one), Labs must match its tokens.json exactly.
const tickerz=process.env.TICKERZ_DIR??"../../tickerz";
test("Labs matches the tickerz checkout",{skip:!existsSync(tickerz+"/packages/tokens/tokens.json")&&"no tickerz checkout"},()=>{
  execFileSync(process.execPath,["scripts/tokens.mjs",tickerz,"--check"],{stdio:"pipe"});
});
