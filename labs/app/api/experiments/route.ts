import {neural} from "../../../engine/neural";
import {audit} from "../../../engine/audit";
import {parseSeed} from "../../../engine/round";
export function GET(request:Request){
  const seed=parseSeed(new URL(request.url).searchParams.get("seed"));
  if(!seed)return Response.json({error:"Supply seed 1 to 99999999"},{status:400});
  return Response.json({seed,neural:neural(seed),rule:audit(seed)},{headers:{"Cache-Control":"public, s-maxage=3600","X-Robots-Tag":"noindex"}});
}
