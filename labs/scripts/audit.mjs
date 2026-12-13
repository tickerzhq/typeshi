import {audit} from "../engine/audit.ts";
import {writeFileSync} from "node:fs";
import weeks from "../engine/weeks.json" with {type:"json"};
const rows=Array.from({length:weeks.length*53},(_,i)=>audit(i+1));
const tests=rows.length*4;
const passed=rows.reduce((s,r)=>s+r.passed,0);
writeFileSync(new URL("../public/audit.json",import.meta.url),JSON.stringify({tests,passed,rows})+"\n");
console.log({tests,passed});
if(tests!==passed)process.exitCode=1;
