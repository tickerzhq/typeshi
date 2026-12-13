// The public GET handler can only read. Only the timer can invoke the model or write.
const model="@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const origin="https://labs.tickerz.com";
const key="results-v1";
const options=["0123","0132","0213","0231","0312","0321","1023","1032","1203","1230","1302","1320","2013","2031","2103","2130","2301","2310","3012","3021","3102","3120","3201","3210"];
const strategies=["original","fresh","direct","model"];

async function get(path) {
  const response=await fetch(origin+path,{headers:{"User-Agent":"tickerz-agent/labs (+https://labs.tickerz.com/methods)"}});
  if(!response.ok)throw Error("Labs returned "+response.status);
  return response.json();
}

export async function propose(ai,{examples,original}) {
  const pairs=examples.map(([a,b])=>a+"->"+b).join(", ");
  const prompt="Translate 4 signals. Old code "+original+". Today's example pairs (input->output): "+pairs+". Give a new code that matches as many pairs as possible. Digit at position i is output for input i (zero indexed). Use digits 0 1 2 3 exactly once each. Return the four-digit code.";
  try {
    const output=await ai.run(model,{messages:[{role:"user",content:prompt}],max_tokens:16,temperature:0,
      response_format:{type:"json_schema",json_schema:{type:"object",properties:{code:{type:"string",enum:options}},required:["code"]}}});
    const value=output.response??output.choices?.[0]?.message?.content;
    const code=(typeof value==="string"?JSON.parse(value):value)?.code;
    if(options.includes(code))return code;
  }catch{/* A missed model turn must never become a synthetic model result. */}
  return null;
}

export function choose(state,challenge,code) {
  const conflicts=challenge.examples.filter(([a,b])=>Number(challenge.original[a])!==b).length;
  const stats=state.history[conflicts]??{};
  const average=k=>stats[k]?.n ? stats[k].hits/stats[k].n : -1;
  // Use only earlier rounds. Break ties in favor of the fresh fit.
  const picked=strategies.reduce((a,b)=> (b!=="model"||code)&&average(b)>average(a)?b:a,"fresh");
  return {conflicts,picked};
}

export function record(state,task,code,decision,score,at){
  const {conflicts,picked}=decision;
  const stats=state.history[conflicts]??={};
  const hits={original:score.originalHits,fresh:score.freshHits,direct:score.route.baseline,model:code?score.route.hits:null};
  for(const k of strategies) {
    if(hits[k]===null)continue;
    const tally=stats[k]??={n:0,hits:0};
    tally.n++; tally.hits+=hits[k];
  }
  const row={at,model,seed:task.seed,examples:task.examples,original:task.original,fresh:score.fresh,code,switched:score.switched,
    conflicts,picked,hits:{...hits,learned:hits[picked]},total:score.route.total};
  state.count++;state.model=model;
  state.recent=[row,...state.recent].slice(0,48);
  return state;
}

export default {
  async scheduled(event,env) {
    const seed=Math.floor(event.scheduledTime/120000);
    const state=await env.LOG.get(key,"json")??{version:1,model,count:0,recent:[],history:{}};
    if(state.recent[0]?.seed>=seed)return;
    const task=await get("/api/challenge?seed="+seed);
    const [code,extra]=await Promise.all([propose(env.AI,task),get("/api/experiments?seed="+seed)]);
    const decision=choose(state,task,code);
    const score=await get("/api/score?seed="+seed+"&map="+(code??"0123"));
    if(task.seed!==seed||score.seed!==seed||score.route.total!==38400)throw Error("Inconsistent round");
    if(extra.seed!==seed)throw Error("Wrong experiment seed");
    record(state,task,code,decision,score,new Date().toISOString());
    Object.assign(state.recent[0],{neural:extra.neural,rule:extra.rule});
    await env.LOG.put(key,JSON.stringify(state));
  },
  async fetch(request,env){
    if(request.method!=="GET"||new URL(request.url).pathname!=="/runs")return new Response(null,{status:404});
    const data=await env.LOG.get(key,{cacheTtl:60});
    return new Response(data??'{"count":0,"recent":[]}',{headers:{
      "Content-Type":"application/json","Cache-Control":"public, max-age=30","Access-Control-Allow-Origin":"*"}});
  }
};
