// Compare only counters emitted by the local typeshi executable, never arbitrary JS.
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../../",import.meta.url));
const read=p=>readFileSync(join(root,p),"utf8");
const data=read("tests/fixtures/rules/ar539-from-2026-08-01.csv");
const expected=read("tests/fixtures/rules/layoffs-prints-from-2026-08-01.csv").trim().split("\n").slice(1).map(line=>line.split(","));
const tmp=mkdtempSync(join(tmpdir(),"typeshi-replay-"));
async function check(path) {
  const dest=join(tmp,"counter"+(++index)+".ts");
  const emitted=execFileSync(process.env.TYPESHI??join(root,"target/debug/typeshi"),["rule",path,"--emit","ts"],{encoding:"utf8",cwd:root});
  writeFileSync(dest,emitted);
  const {count,CODE_HASH,BINDINGS_JSON}=await import(pathToFileURL(dest));
  const values=count(data,{since:"2026-08-01",today:"2026-12-07"});
  const failures=expected.filter(([,period,value])=>values.get(period)!==Number(value)).map(([,period,value])=>({period,expected:Number(value),received:values.get(period)??null}));
  const dates=new Set(expected.map(r=>r[1]));
  for(const [period,received] of values)if(!dates.has(period))failures.push({period,expected:null,received});
  return {column:JSON.parse(BINDINGS_JSON).value,codeHash:CODE_HASH,weeks:expected.length,differences:failures.length,first:failures[0]??null};
}
let index=0;
try {
  if(process.argv[2]){
    const report=await check(resolve(process.argv[2]));
    console.log(JSON.stringify(report,null,2));
    if(report.differences)process.exitCode=1;
  }else{
    const candidates=[];
    for(let column=1;column<=23;column++){
      const path=join(tmp,"layoffs.shi");
      writeFileSync(path,read("rules/layoffs.shi").replace("= c3;","= c"+column+";"));
      candidates.push(await check(path))
    }
    if(candidates[2].differences||!candidates[3].differences)throw Error("Reference or negative control failed");
    writeFileSync(join(root,"labs/public/rules.json"),JSON.stringify({ticker:"LAYOFFS",asOf:"2026-12-07",candidates},null,2)+"\n");
    console.log(candidates[2],candidates[3]);
  }
}finally{rmSync(tmp,{recursive:true,force:true})}
