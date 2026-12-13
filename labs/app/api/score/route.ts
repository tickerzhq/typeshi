import { grade, parseSeed } from "../../../engine/round";
import { validCode } from "../../../engine/world-run";
export function GET(request:Request){
  const q=new URL(request.url).searchParams;
  const seed=parseSeed(q.get("seed")),map=q.get("map");
  if(!seed||!map||!validCode(map))return Response.json({error:"Supply seed 1 to 99999999 and map, a permutation of 0123"},{status:400});
  return Response.json(grade(seed,map),{headers:{"Cache-Control":"public, s-maxage=3600","X-Robots-Tag":"noindex"}});
}
