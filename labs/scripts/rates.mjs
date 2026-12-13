import { readFileSync,writeFileSync } from "node:fs";
const data = JSON.parse(readFileSync(new URL("../public/migration.json",import.meta.url),"utf8"));
const {percentages,generations,trialsPerSnapshot,worlds} = data;
const rates = percentages.map((_,p)=>generations.map((_,g)=>data.metrics.map((_,m)=>
  worlds.reduce((n,w)=>n+w.runs[p][g][m],0)*100/(worlds.length*trialsPerSnapshot))));
writeFileSync(new URL("../app/rates.ts",import.meta.url),"// Generated from public/migration.json by scripts/rates.mjs\n"+
  Object.entries({generations,percentages,rates}).map(([name,v])=>"export const "+name+" = "+JSON.stringify(v)+";\n").join(""));
