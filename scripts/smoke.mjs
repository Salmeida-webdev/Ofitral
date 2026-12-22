import assert from "node:assert/strict";
const base=process.env.OFITRAL_TEST_URL||"http://127.0.0.1:4191";
if(!["127.0.0.1","localhost"].includes(new URL(base).hostname))throw Error("Teste permitido apenas em localhost.");
async function call(body,cookie="",path="/api/market",expected=200){
 const r=await fetch(base+path,body?{method:"POST",headers:{"content-type":"application/json",cookie},body:JSON.stringify(body)}:{headers:{cookie}});
 const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return {data,cookie:r.headers.get("set-cookie")?.split(";")[0]||cookie};
}
async function login(role){return (await call({action:"login",email:role+"@ofitral.demo",password:"Ofitral@2026"})).cookie}
const pub=(await call(null,"","/api/market?view=public")).data.records;
assert.equal(pub.filter(x=>x.kind==="product").length,120);
assert.equal(pub.filter(x=>x.kind==="service").length,80);
const buyer=await login("comprador"),pro=await login("profissional"),mediator=await login("mediador"),admin=await login("admin"),other=await login("cliente2");
const ws=async c=>(await call(null,c,"/api/market?view=workspace")).data;
await call({action:"admin",id:"pro-1",status:"suspenso"},buyer,"/api/market",403);
const key=crypto.randomUUID();
const checkout={action:"checkout",key,ids:["product-1","product-2"]};
await call(checkout,buyer);await call(checkout,buyer);
let buyerWs=await ws(buyer);
const orders=buyerWs.records.filter(x=>x.kind==="order"&&x.parentId?.includes(key));
assert.equal(orders.length,2);assert.equal(orders.reduce((s,x)=>s+x.data.amount,0),10000);
const a=orders.find(x=>x.data.amount===4000),b=orders.find(x=>x.data.amount===6000);assert.ok(a&&b);
await call({action:"ticket",id:a.id},other,"/api/market",403);
await call({action:"create",kind:"dispute",parentId:a.id,data:{reason:"Teste de contestação"}},buyer);
let aw=await ws(admin),dispute=aw.records.find(x=>x.kind==="dispute"&&x.parentId===a.id);
assert.ok(dispute);assert.equal(aw.records.find(x=>x.id===b.id).status,"concluido");
await call({action:"resolve",id:dispute.id,refund:1000,decision:"Reembolso parcial de teste"},mediator);
aw=await ws(admin);assert.equal(aw.records.find(x=>x.id===a.id).data.net,2550);
assert.equal(aw.records.find(x=>x.id===b.id).data.net,5100);
await call({action:"resolve",id:dispute.id,refund:1000,decision:"Duplicado"},mediator,"/api/market",400);
const demand=(await call({action:"create",kind:"demand",data:{title:"Projeto de teste",description:"Briefing de teste",category:"Identidade visual",budget:50000,days:10}},buyer)).data.id;
const proposal=(await call({action:"create",kind:"proposal",parentId:demand,data:{description:"Entrega de teste",price:45000,days:8}},pro)).data.id;
await call({action:"transition",id:proposal,status:"contraproposta",price:42000,note:"Ajuste"},buyer);
await call({action:"transition",id:proposal,status:"aceita"},pro);
buyerWs=await ws(buyer);const order=buyerWs.records.find(x=>x.kind==="order"&&x.parentId===proposal);assert.ok(order);assert.equal(order.data.amount,42000);
await call({action:"transition",id:order.id,status:"em_producao"},pro);
async function upload(c){const f=new FormData();f.append("file",new Blob(["Entrega de teste"],{type:"text/plain"}),"entrega.txt");f.append("orderId",order.id);const r=await fetch(base+"/api/market",{method:"POST",headers:{cookie:c},body:f});const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d.fileId}
let file=await upload(pro);
await call({action:"transition",id:order.id,status:"aguardando_aprovacao",fileId:file},pro);
await call({action:"transition",id:order.id,status:"revisao"},buyer);
file=await upload(pro);await call({action:"transition",id:order.id,status:"aguardando_aprovacao",fileId:file},pro);
await call({action:"transition",id:order.id,status:"concluido"},buyer);
const ticket=(await call({action:"ticket",id:order.id},buyer)).data.url;
const dl=await fetch(base+ticket,{headers:{cookie:buyer}});assert.equal(dl.status,200);assert.equal(await dl.text(),"Entrega de teste");
const denied=await fetch(base+ticket,{headers:{cookie:other}});assert.equal(denied.status,403);
// Galeria pública e referência privada no armazenamento R2 local.
async function sendFile(c,purpose){
 const bytes=await (await import("node:fs/promises")).readFile(new URL("../public/media/cover-01.webp",import.meta.url));
 const f=new FormData();f.append("file",new Blob([bytes],{type:"image/webp"}),"capa.webp");f.append("purpose",purpose);
 const r=await fetch(base+"/api/market",{method:"POST",headers:{cookie:c},body:f});const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d.fileId;
}
const gallery=await sendFile(pro,"gallery");
assert.equal((await fetch(base+"/api/market?image="+gallery)).status,404);
const listing=(await call({action:"create",kind:"product",data:{title:"Galeria de teste",description:"Descrição de teste",category:"Design",price:4000,license:"license-1",gallery:[gallery]}},pro)).data.id;
assert.ok(listing);
assert.equal((await fetch(base+"/api/market?image="+gallery)).status,200);
const reference=await sendFile(buyer,"reference");
const referenced=(await call({action:"create",kind:"demand",data:{title:"Referência de teste",description:"Briefing",category:"Design",budget:50000,days:10,referenceId:reference}},buyer)).data.id;
assert.equal((await fetch(base+"/api/market?attachment="+referenced,{headers:{cookie:pro}})).status,200);
assert.equal((await fetch(base+"/api/market?attachment="+referenced,{headers:{cookie:other}})).status,403);
const mixedKey=crypto.randomUUID();
await call({action:"checkout",key:mixedKey,ids:["product-1","product-41"]},buyer);
const mixed=(await ws(buyer)).records.find(x=>x.kind==="order"&&x.parentId?.includes(mixedKey));
assert.ok(mixed);assert.equal(mixed.data.items.length,2);
await call({action:"cancelItem",id:mixed.id,itemId:"product-1"},buyer);
const updated=(await ws(buyer)).records.find(x=>x.id===mixed.id);
assert.equal(updated.data.refunded,4000);assert.equal(updated.status,"concluido");
await call({action:"cancelItem",id:mixed.id,itemId:"product-1"},buyer,"/api/market",400);
await call({action:"ticket",id:mixed.id,itemId:"product-1"},buyer,"/api/market",403);
await call({action:"create",kind:"dispute",parentId:mixed.id,data:{reason:"Contestação restante"}},buyer);
const partial=(await ws(admin)).records.find(x=>x.kind==="dispute"&&x.parentId===mixed.id);
await call({action:"resolve",id:partial.id,refund:1000,decision:"Reembolso adicional"},mediator);
assert.equal((await ws(buyer)).records.find(x=>x.id===mixed.id).data.refunded,5000);
await call({action:"subscribe",planId:"plan-1"},buyer);
const sub=(await ws(buyer)).records.find(x=>x.kind==="subscription"&&x.status==="ativa");assert.ok(sub);
await call({action:"cancelSubscription",id:sub.id},buyer);
console.log("OK: catálogo, autenticação, permissões, checkout 40+60, idempotência, disputa parcial, proposta, entrega privada, revisão e assinatura.");
