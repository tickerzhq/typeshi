import {writeFileSync} from "node:fs";
import {neural} from "../engine/neural.ts";
import {grade} from "../engine/round.ts";
const name=process.argv[2];
if(!["neural","memory"].includes(name))throw Error("Choose neural or memory");
const start=10001,n=4096;
const rows=Array.from({length:n},(_,i)=>{
  if(name==="neural")return neural(start+i);
  const {seed,originalHits,freshHits,switched,route}=grade(start+i,"0123");
  return {seed,originalHits,freshHits,switched,direct:route.baseline,total:route.total};
});
const totals=Object.fromEntries(Object.keys(rows[0]).filter(k=>k!=="seed").map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]));
console.log(totals);
writeFileSync(new URL("../public/"+name+".json",import.meta.url),JSON.stringify({start,n,totals,rows})+"\n");
