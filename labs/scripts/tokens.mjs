// Labs takes every design token from tickerz packages/tokens/tokens.json, never from a copy.
//   node scripts/tokens.mjs [tickerz checkout]          writes app/tokens.css and strips token values from public/tickerz.css
//   node scripts/tokens.mjs [tickerz checkout] --check  exits 1 when either file is not what that checkout makes
// The checkout defaults to TICKERZ_DIR, then ../../tickerz. Run npm run tokens there first: app/tokens.css is a byte
// copy of its src/app/tokens.css (generated from tokens.json) under one line naming the tokens.json hash.
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const labs=join(dirname(fileURLToPath(import.meta.url)),"..");
const args=process.argv.slice(2);
const check=args.includes("--check");
const tickerz=args.find(a=>!a.startsWith("--"))??process.env.TICKERZ_DIR??join(labs,"../../tickerz");
const json=join(tickerz,"packages/tokens/tokens.json"),css=join(tickerz,"src/app/tokens.css");
if(!existsSync(json)||!existsSync(css)) { console.error("No tickerz checkout at "+tickerz+". Pass its path or set TICKERZ_DIR."); process.exit(2); }

export const names=text=>new Set([...text.matchAll(/(--tk-[a-z0-9-]+)\s*:/g)].map(m=>m[1]));
const sha=createHash("sha256").update(readFileSync(json)).digest("hex");
const tokens=`/* tickerz packages/tokens/tokens.json sha256 ${sha}, copied by labs/scripts/tokens.mjs. Do not edit. */\n`+readFileSync(css,"utf8");
// The deployed homepage bundle keeps its component rules; every value a token sets comes from tokens.css instead.
const bundlePath=join(labs,"public/tickerz.css");
// Strip a declaration only where tokens.css sets the same name under the same selector (quotes and spaces ignored), so an
// override such as the colour vision rule on :root[data-dir=cvd] stays.
const norm=sel=>sel.replace(/\/\*[\s\S]*?\*\//g,"").replace(/["'\s]/g,"");
const declared=new Set();
for(const [,sel,body] of tokens.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for(const name of names(body)) declared.add(norm(sel)+" "+name);
// Steps tokens.json retires move to what tickerz moved them to: the fluid section and section-sm steps (retired Dec 15
// 2026) became --tk-section, the one rhythm app/style.css sets from --tk-space-rhythm and --tk-space-rhythm-phone.
const retired={"--tk-space-section-sm":"--tk-section","--tk-space-section":"--tk-section"};
const bundle=readFileSync(bundlePath,"utf8").replace(/var\((--tk-[a-z0-9-]+)\)/g,(all,name)=>retired[name]?`var(${retired[name]})`:all).replace(/([^{}]+)\{([^{}]*)\}/g,(all,sel,body)=>
  sel+"{"+body.replace(/(?<=^|;)(--tk-[a-z0-9-]+):[^;}]*;?/g,(decl,name)=>declared.has(norm(sel)+" "+name)?"":decl)+"}");
const out=[[join(labs,"app/tokens.css"),tokens],[bundlePath,bundle]];
const stale=out.filter(([path,text])=>!existsSync(path)||readFileSync(path,"utf8")!==text).map(([path])=>path);
if(check) {
  if(stale.length) { console.error("Out of date with "+json+":\n"+stale.join("\n")+"\nRun npm run tokens in labs."); process.exit(1); }
  console.log("Labs tokens match tokens.json "+sha.slice(0,12));
} else for(const [path,text] of out) writeFileSync(path,text);
