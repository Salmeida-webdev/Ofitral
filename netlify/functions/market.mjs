export default async function market(request) {
 const url=new URL(request.url);
 if(!["/api/market","/api/demo/market"].includes(url.pathname))return new Response("Not found",{status:404});
 if(!["GET","POST"].includes(request.method))return new Response("Method not allowed",{status:405});
 const upstream=process.env.OFITRAL_API_URL, key=process.env.OFITRAL_PROXY_KEY;
 if(!upstream||!key)return Response.json({error:"Serviço indisponível."},{status:503});
 const headers=new Headers({"x-ofitral-proxy-key":key});
 for(const name of ["cookie","content-type","origin"]) {const value=request.headers.get(name);if(value)headers.set(name,value)}
 try {
  const target=new URL(url.pathname+url.search,upstream);
  const response=await fetch(target,{method:request.method,headers,...(request.method==="POST"?{body:request.body,duplex:"half"}:{}),redirect:"error"});
  const outgoing=new Headers({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"});
  for(const name of ["content-type","content-disposition","set-cookie","content-security-policy"]) {const value=response.headers.get(name);if(value)outgoing.set(name,value)}
  return new Response(response.body,{status:response.status,headers:outgoing});
 }catch{return Response.json({error:"Serviço temporariamente indisponível."},{status:502})}
}
export const config={path:["/api/market","/api/demo/market"]};
