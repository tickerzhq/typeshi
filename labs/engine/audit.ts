import {count} from "./claims.ts";
import weeks from "./weeks.json" with {type:"json"};

export function audit(seed:number) {
  const {rows,date,n}=weeks[seed%weeks.length];
  const index=Math.floor(seed/weeks.length)%rows.length;
  const run=(lines:string[])=>count("st,rptdate,c3\n"+lines.join("\n"),{today:"2026-12-07"}).get(date)??null;
  const missing=rows.filter((_,i)=>i!==index);
  const conflict=rows[index].replace(/\d+$/,v=>String(Number(v)+1));
  const actual=[run([...rows.slice(index),...rows.slice(0,index)]),run([...rows,rows[index]]),run(missing),run([...rows,conflict])];
  const expected=[n,n,null,null];
  return {date,region:rows[index].split(",")[0].replaceAll('"',""),checks:["rotate","repeat","omit","conflict"],actual,expected,
    passed:actual.filter((v,i)=>v===expected[i]).length};
}
