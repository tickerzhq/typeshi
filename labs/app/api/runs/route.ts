export const dynamic="force-dynamic";
export async function GET(){
  try {
    const response=await fetch("https://tickerz-labs-research.samikirberg.workers.dev/runs",{cache:"no-store",signal:AbortSignal.timeout(6000)});
    if(response.ok)return Response.json(await response.json(),{headers:{"Cache-Control":"public, s-maxage=45, stale-while-revalidate=30"}});
  }catch{}
  return Response.json({error:"Research feed unavailable"},{status:503});
}
