import {handleMarket} from "../lib/market";
import {env} from "cloudflare:workers";

async function equalSecret(a:string,b:string){
 const enc=new TextEncoder();
 const [x,y]=await Promise.all([crypto.subtle.digest("SHA-256",enc.encode(a)),crypto.subtle.digest("SHA-256",enc.encode(b))]);
 const xx=new Uint8Array(x),yy=new Uint8Array(y);let diff=0;
 for(let i=0;i<xx.length;i++)diff|=xx[i]^yy[i];return diff===0;
}
export default {
 async fetch(request:Request){
  const key=String(env.PROXY_KEY||""),provided=request.headers.get("x-ofitral-proxy-key")||"";
  if(!key||!await equalSecret(key,provided))return new Response("Forbidden",{status:403});
  const url=new URL(request.url);
  if(!["/api/market","/api/demo/market"].includes(url.pathname))return new Response("Not found",{status:404});
  const origin=request.headers.get("origin");
  if(request.method==="POST"&&origin!==String(env.APP_ORIGIN||""))return new Response("Forbidden",{status:403});
  return handleMarket(request);
 }
};
