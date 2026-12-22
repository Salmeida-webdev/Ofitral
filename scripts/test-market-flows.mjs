const original=globalThis.fetch;
globalThis.fetch=(input,init={})=>{
 const url=new URL(String(input));
 if(!["localhost","127.0.0.1"].includes(url.hostname))throw Error("Apenas localhost.");
 url.pathname=url.pathname.replace(/^\/api\/market/,"/api/demo/market");
 const headers=new Headers(init.headers);
 headers.set("x-ofitral-proxy-key","local-development-only");headers.set("origin","http://localhost:5173");
 return original(url,{...init,headers});
};
process.env.OFITRAL_TEST_URL="http://127.0.0.1:8787";
await import("./smoke.mjs");
