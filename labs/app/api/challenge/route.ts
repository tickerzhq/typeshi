import { challenge, parseSeed } from "../../../engine/round";
export const dynamic="force-dynamic";
export function GET(request:Request) {
  const q=new URL(request.url).searchParams;
  const seed=q.has("seed") ? parseSeed(q.get("seed")) : Math.floor(Date.now()/120000);
  if(!seed)return Response.json({error:"Use a seed from 1 to 99999999"},{status:400});
  return Response.json(challenge(seed),{headers:{"Cache-Control":"public, s-maxage=15","X-Robots-Tag":"noindex"}});
}
