import assert from "node:assert/strict";
const base=process.env.OFITRAL_TEST_URL||"http://127.0.0.1:8787";
assert.ok(["127.0.0.1","localhost"].includes(new URL(base).hostname));
async function call(path,body,cookie="",expected=200,proxy=true){
 const r=await fetch(base+path,{method:body?"POST":"GET",headers:{...(proxy?{"x-ofitral-proxy-key":"local-development-only"}:{}),origin:"http://localhost:5173",cookie,...(body?{"content-type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const text=await r.text();assert.equal(r.status,expected,text.slice(0,300));
 return {data:expected===403?null:JSON.parse(text),cookie:r.headers.get("set-cookie")?.split(";")[0]||cookie};
}
const prod="/api/market",demo="/api/demo/market";
await call(prod+"?view=me",null,"",403,false);
const real=(await call(prod+"?view=public")).data.records;
assert.equal(real.filter(x=>x.kind==="product").length,0);
const samples=(await call(demo+"?view=public")).data.records;
assert.equal(samples.filter(x=>x.kind==="product").length,120);
assert.ok(samples.filter(x=>x.kind==="review").every(x=>x.ownerId==="public"&&!x.parentId));
const demoLogin=await call(demo,{action:"login",email:"admin@ofitral.demo",password:"Ofitral@2026"});
assert.ok(demoLogin.cookie.startsWith("ofitral_demo_session="));
assert.equal((await call(prod+"?view=me",null,demoLogin.cookie)).data.user,null);
const email="test-"+crypto.randomUUID()+"@example.test",password="A-secure-test-password-123";
await call(prod,{action:"register",email,password,name:"Teste",role:"admin"});
const login=await call(prod,{action:"login",email,password});
assert.equal(login.data.user.role,"comprador");
await call(prod,{action:"admin",id:"plan-1",status:"suspenso"},login.cookie,403);
await call(prod,{action:"changePassword",current:password,password:"Another-secure-password-123"},login.cookie);
await call(prod,{action:"login",email,password:"Another-secure-password-123"});
assert.equal((await call(demo+"?view=me",null,login.cookie)).data.user,null);
console.log("Isolamento, autenticação, permissões e alteração de senha verificados.");
