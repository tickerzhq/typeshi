export const dynamic="force-static";
export function GET(){
  const origin="https://labs.tickerz.com";
  return Response.json({linkset:[{anchor:origin+"/api/challenge",
    "service-desc":[{href:origin+"/openapi.json",type:"application/json"}],
    "service-doc":[{href:origin+"/methods",type:"text/html"}]}]},{headers:{"Content-Type":"application/linkset+json"}});
}
