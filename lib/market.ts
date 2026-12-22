import {serviceOption} from "./packages";
import {env as workerEnv} from "cloudflare:workers";
import platformConfig from "./platform-config.json";
import {buildDemoSeed} from "./demo-seed";
type Row={id:string;kind:string;owner_id:string;other_id:string|null;parent_id:string|null;status:string;data:string;created_at:string;updated_at:string;last_action?:string};
type User={id:string;email:string;name:string;role:string;salt:string;password_hash:string;active:number};
type Data=Record<string,any>;
const enc=new TextEncoder();
const now=()=>new Date().toISOString();
const uid=()=>crypto.randomUUID();
const hex=(b:ArrayBuffer|Uint8Array)=>Array.from(new Uint8Array(b instanceof Uint8Array?b.buffer:b),x=>x.toString(16).padStart(2,"0")).join("");
async function digest(s:string){return hex(await crypto.subtle.digest("SHA-256",enc.encode(s)))}
async function passwordHash(password:string,salt:string){
 const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
 return hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode(salt),iterations:100000},key,256));
}
function fail(message:string,status=400):never{throw new Response(JSON.stringify({error:message}),{status,headers:{"content-type":"application/json"}})}
function json(value:unknown,headers:HeadersInit={}){return Response.json(value,{headers:{"Cache-Control":"no-store",...headers}})}
function clean(r:Row){return {id:r.id,kind:r.kind,ownerId:r.owner_id,otherId:r.other_id,parentId:r.parent_id,status:r.status,data:JSON.parse(r.data),createdAt:r.created_at,updatedAt:r.updated_at}}
function publicClean(r:Row){
 const item=clean(r),d={...item.data};
 if(r.kind==="demand"&&d.fileId)d.hasAttachment=true;
 for(const k of ["fileId","deliveries","history","email","phone","objectKey","internal","notes"])delete d[k];
 return {...item,data:d,...(r.kind==="review"?{parentId:null,ownerId:"public"}:{})};
}
function str(v:unknown,max=500){return typeof v==="string"?v.trim().slice(0,max):""}
function required(v:unknown,max=500){const s=str(v,max);if(!s)fail("Preencha os campos obrigatórios.");return s}
function cents(v:unknown){const n=Number(v);if(!Number.isSafeInteger(n)||n<0||n>100000000)fail("Valor inválido.");return n}
async function initialize(db:D1Database, demo:boolean){
 if(await db.prepare("SELECT value FROM settings WHERE key='seed-v1'").first())return;
 const salt=demo?uid():"";
 const seed=demo?buildDemoSeed(salt,await passwordHash("Ofitral@2026",salt)):null;
 const sets=demo?[
  {table:"users",cols:["id","email","name","role","salt","password_hash","active"],rows:seed!.users},
  {table:"records",cols:["id","kind","owner_id","other_id","parent_id","status","data","created_at","updated_at"],rows:seed!.records},
  {table:"ledger",cols:["id","user_id","order_id","bucket","amount","created_at"],rows:seed!.ledger}
 ]:[{table:"records",cols:["id","kind","owner_id","other_id","parent_id","status","data","created_at","updated_at"],rows:platformConfig}];
 for(const set of sets){
  for(let i=0;i<set.rows.length;i+=100){
   const values=JSON.stringify(set.rows.slice(i,i+100));
   const fields=set.cols.map(c=>"json_extract(value,'$."+c+"')").join(",");
   await db.prepare("INSERT OR IGNORE INTO "+set.table+" ("+set.cols.join(",")+") SELECT "+fields+" FROM json_each(?)").bind(values).run();
  }
 }
 await db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('seed-v1','ready')").run();
}
async function sessionUser(db:D1Database,req:Request):Promise<User|null>{
 const token=sessionToken(req);
 if(!token)return null;
 return await db.prepare("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>? AND u.active=1").bind(await digest(token),Date.now()).first<User>();
}
function demoRequest(req:Request){return new URL(req.url).pathname.startsWith("/api/demo/")}
function sessionName(req:Request){return demoRequest(req)?"ofitral_demo_session":"ofitral_session"}
function sessionToken(req:Request){const prefix=sessionName(req)+"=";return (req.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(prefix))?.slice(prefix.length)}
function cookie(token:string,req:Request,expire=false){return sessionName(req)+"="+token+"; Path=/; HttpOnly; SameSite=Strict; "+(new URL(req.url).protocol==="https:"?"Secure; ":"")+"Max-Age="+(expire?0:28800)}
function stmt(db:D1Database,sql:string,...args:any[]){return db.prepare(sql).bind(...args)}
async function getRow(db:D1Database,id:string,kind?:string){
 const r=await stmt(db,"SELECT * FROM records WHERE id=?",id).first<Row>();
 if(!r||(kind&&r.kind!==kind))fail("Registro não encontrado.",404);return r;
}
function insertRecord(db:D1Database,id:string,kind:string,owner:string,status:string,data:Data,parent:string|null=null,other:string|null=null){
 const t=now();return stmt(db,"INSERT INTO records(id,kind,owner_id,other_id,parent_id,status,data,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)",id,kind,owner,other,parent,status,JSON.stringify(data),t,t);
}
function auditStmt(db:D1Database,u:User,action:string,target:string){return stmt(db,"INSERT INTO audit(id,actor,action,target,created_at) VALUES(?,?,?,?,?)",uid(),u.id,action,target,now())}
function ledgerStmt(db:D1Database,id:string,user:string,order:string,bucket:string,amount:number){return stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) VALUES(?,?,?,?,?,?)",id,user,order,bucket,amount,now())}
function participant(r:Row,u:User){return r.owner_id===u.id||r.other_id===u.id||u.role==="admin"||u.role==="mediador"}
function publicKinds(){return ["product","service","professional","category","license","plan"]}
export async function handleMarket(req:Request):Promise<Response>{
 try{
 const demo=demoRequest(req),env=workerEnv;
 const db=(demo?env.DB_DEMO:env.DB) as D1Database;if(!db)fail("Banco indisponível.",503);
 const url=new URL(req.url);
 if(req.method==="POST"){
  const origin=req.headers.get("origin"),allowed=String(env.APP_ORIGIN||url.origin);if(origin&&origin!==allowed)fail("Origem inválida.",403);
 }
 await initialize(db,demo);
 const user=await sessionUser(db,req);
 if(req.method==="GET"){
  const image=url.searchParams.get("image");
  if(image){
   const linked=await stmt(db,"SELECT r.id FROM records r,json_each(r.data,'$.gallery') g WHERE r.kind IN ('product','service') AND r.status='ativo' AND g.value=? LIMIT 1",image).first();
   if(!linked)fail("Imagem indisponível.",404);
   const f=await stmt(db,"SELECT * FROM files WHERE id=?",image).first<any>();
   if(!f||!["image/png","image/jpeg","image/webp"].includes(f.mime))fail("Imagem indisponível.",404);
   const obj=await env.BUCKET?.get(f.object_key);if(!obj)fail("Imagem indisponível.",404);
   return new Response(obj.body,{headers:{"Content-Type":f.mime,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox"}});
  }
  const attachment=url.searchParams.get("attachment");
  if(attachment){
   if(!user)fail("Entre para baixar.",401);
   const r=await getRow(db,attachment),d=JSON.parse(r.data);
   if(r.kind==="demand"){
    if(r.owner_id!==user.id&&!(user.role==="profissional"&&r.status==="aberta")&&user.role!=="admin")fail("Sem acesso ao arquivo.",403);
   }else if(!["message","dispute"].includes(r.kind)||!(participant(r,user)))fail("Sem acesso ao arquivo.",403);
   if(user.role==="mediador"&&!await stmt(db,"SELECT id FROM records WHERE kind='dispute' AND parent_id=?",r.parent_id).first())fail("Sem acesso ao arquivo.",403);
   if(!d.fileId)fail("Arquivo não encontrado.",404);
   const f=await stmt(db,"SELECT * FROM files WHERE id=?",d.fileId).first<any>();if(!f)fail("Arquivo não encontrado.",404);
   const obj=await env.BUCKET?.get(f.object_key);if(!obj)fail("Arquivo indisponível.",404);
   return new Response(obj.body,{headers:{"Content-Type":f.mime,"Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(f.name),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }
  const download=url.searchParams.get("download");
  if(download){
   if(!user)fail("Entre para baixar.",401);
   const ticket=await getRow(db,download,"ticket"),d=JSON.parse(ticket.data);
   if(ticket.owner_id!==user.id||Number(d.expires)<Date.now())fail("Link expirado ou sem acesso.",403);
   if(d.fileId){
    const f=await stmt(db,"SELECT * FROM files WHERE id=?",d.fileId).first<any>();if(!f)fail("Arquivo não encontrado.",404);
    const obj=await env.BUCKET?.get(f.object_key);if(!obj)fail("Arquivo indisponível.",404);
    return new Response(obj.body,{headers:{"Content-Type":f.mime,"Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(f.name),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
   }
   const title=str(d.title,100).replace(/[<>&"']/g,"");
   const colors=[["#173e48","#e8ac58","#f3eadc"],["#443272","#d39ac4","#f4eaf7"],["#953f30","#f5be73","#fff1dd"],["#23594b","#9cc8ab","#edf2e7"]];
   const [ink,accent,paper]=colors[(Number(d.cover)||0)%colors.length];
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><title>'+title+'</title><g id="fundo"><rect width="1200" height="800" fill="'+paper+'"/><rect x="48" y="48" width="1104" height="704" rx="24" fill="'+ink+'"/></g><g id="formas"><circle cx="920" cy="280" r="160" fill="'+accent+'"/><path d="M760 500 Q950 340 1100 530 L1100 650 L760 650Z" fill="'+paper+'"/></g><g id="textos" fill="'+paper+'" font-family="Arial,sans-serif"><text x="100" y="150" font-size="22" letter-spacing="4">MODELO EDITÁVEL</text><text x="100" y="310" font-size="38">'+title.slice(0,34)+'</text><text x="100" y="395" font-size="26">Seu título principal</text><text x="100" y="445" font-size="20">Adicione aqui a descrição do projeto.</text><text x="100" y="690" font-size="16">Ofitral · Modelo Ofitral</text></g></svg>';
   return new Response(svg,{headers:{"Content-Type":"image/svg+xml","Content-Disposition":'attachment; filename="ofitral-modelo.svg"',"Cache-Control":"private, no-store"}});
  }
  const view=url.searchParams.get("view")||"public";
  if(view==="me")return json({user:user?{id:user.id,name:user.name,email:user.email,role:user.role}:null});
  if(view==="public"){
   const q=await stmt(db,"SELECT * FROM records WHERE (kind IN ('product','service') AND status='ativo' AND EXISTS(SELECT 1 FROM records p WHERE p.id=records.owner_id AND p.kind='professional' AND p.status='ativo') OR kind IN ('professional','category','license','plan') AND status IN ('ativo','publicado') OR kind='demand' AND status='aberta' OR kind='review' AND status='publicada') ORDER BY created_at DESC").all<Row>();
   return json({records:q.results.map(publicClean)});
  }
  if(view==="workspace"){
   if(!user)fail("Entre para continuar.",401);
   const due=await stmt(db,"SELECT * FROM records WHERE kind='subscription' AND owner_id=? AND status='ativa' AND CAST(json_extract(data,'$.expires') AS INTEGER)<=?",user.id,Date.now()).all<Row>();
   for(const r of due.results){
    const d=JSON.parse(r.data);
    if(d.renew){const periods=Math.floor((Date.now()-Number(d.expires))/(30*86400000))+1;d.expires=Number(d.expires)+periods*30*86400000;d.renewals=(d.renewals||0)+periods}
    await stmt(db,"UPDATE records SET status=?,data=?,updated_at=? WHERE id=? AND status='ativa'",d.renew?"ativa":"expirada",JSON.stringify(d),now(),r.id).run();
   }
   let rows:Row[]=[];
   if(user.role==="admin")rows=(await db.prepare("SELECT * FROM records WHERE kind NOT IN ('ticket') ORDER BY created_at DESC").all<Row>()).results;
   else if(user.role==="mediador")rows=(await db.prepare("SELECT * FROM records WHERE kind='dispute' OR (kind IN ('order','message') AND (id IN (SELECT parent_id FROM records WHERE kind='dispute') OR parent_id IN (SELECT parent_id FROM records WHERE kind='dispute'))) ORDER BY created_at DESC").all<Row>()).results;
   else rows=(await stmt(db,"SELECT * FROM records WHERE (owner_id=? OR other_id=?) AND kind NOT IN ('ticket') ORDER BY created_at DESC",user.id,user.id).all<Row>()).results;
   if(user.role==="profissional"){
    const open=await db.prepare("SELECT * FROM records WHERE kind='demand' AND status='aberta'").all<Row>();
    rows=[...rows,...open.results.filter(r=>!rows.some(x=>x.id===r.id))];
   }
   const l=user.role==="admin"?await db.prepare("SELECT * FROM ledger ORDER BY created_at DESC").all():await stmt(db,"SELECT * FROM ledger WHERE user_id=? ORDER BY created_at DESC",user.id).all();
   const a=user.role==="admin"?await db.prepare("SELECT * FROM audit ORDER BY created_at DESC LIMIT 200").all():{results:[]};
   const users=user.role==="admin"?(await db.prepare("SELECT id,email,name,role,active FROM users ORDER BY name").all()).results:[];
   return json({user:{id:user.id,name:user.name,email:user.email,role:user.role},records:rows.map(clean),ledger:l.results,audit:a.results,users});
  }
  fail("Consulta inválida.");
 }
 if(req.method!=="POST")fail("Método inválido.",405);
 const type=req.headers.get("content-type")||"";
 if(type.includes("multipart/form-data")){
  if(!user)fail("Entre para enviar arquivos.",401);
  const form=await req.formData(),file=form.get("file"),orderId=str(form.get("orderId"),100)||null,purpose=str(form.get("purpose"),30);
  if(!(file instanceof File)||file.size>10*1024*1024||file.size===0)fail("Arquivo inválido ou maior que 10 MB.");
  if(!["image/png","image/jpeg","image/webp","application/pdf","image/svg+xml","application/zip","text/plain"].includes(file.type))fail("Formato não permitido.");
  if(orderId){const order=await getRow(db,orderId,"order");if(order.owner_id!==user.id&&order.other_id!==user.id){if(user.role!=="mediador"||!await stmt(db,"SELECT id FROM records WHERE kind='dispute' AND parent_id=?",order.id).first())fail("Sem acesso ao pedido.",403)}}
  else if(purpose==="reference"){if(user.role!=="comprador")fail("Acesso de comprador necessário.",403)}
  else if(user.role!=="profissional")fail("Somente profissionais podem enviar produtos.",403);
  if(purpose==="gallery"){
   if(!["image/png","image/jpeg","image/webp"].includes(file.type))fail("Formato de imagem inválido.");
   const h=new Uint8Array(await file.slice(0,12).arrayBuffer());
   const png=h[0]===137&&h[1]===80&&h[2]===78&&h[3]===71,jpg=h[0]===255&&h[1]===216&&h[2]===255,webp=String.fromCharCode(...h.slice(0,4))==="RIFF"&&String.fromCharCode(...h.slice(8,12))==="WEBP";
   if(!(file.type==="image/png"&&png||file.type==="image/jpeg"&&jpg||file.type==="image/webp"&&webp))fail("Conteúdo de imagem inválido.");
  }
  const id=uid(),key=(demo?"demo/":"production/")+"private/"+user.id+"/"+id;if(!env.BUCKET)fail("Armazenamento indisponível.",503);
  await env.BUCKET.put(key,file.stream(),{httpMetadata:{contentType:file.type}});
  await stmt(db,"INSERT INTO files(id,owner_id,order_id,object_key,name,mime,size) VALUES(?,?,?,?,?,?,?)",id,user.id,orderId,key,file.name,file.type,file.size).run();
  return json({fileId:id,name:file.name});
 }
 if(!type.includes("application/json"))fail("Formato inválido.",415);
 const b=await req.json() as Data;const action=str(b.action,50);
 if(action==="login"){
  const email=required(b.email,200).toLowerCase(),password=required(b.password,200);
  const ip=await digest((req.headers.get("cf-connecting-ip")||"local")+":"+email);
  const limitKey="login:"+ip;
  const limit=await stmt(db,"SELECT value FROM settings WHERE key=?",limitKey).first<{value:string}>();
  if(limit){const v=JSON.parse(limit.value);if(v.until>Date.now()&&v.count>=12)fail("Muitas tentativas. Aguarde 15 minutos.",429)}
  const u=await stmt(db,"SELECT * FROM users WHERE email=? AND active=1",email).first<User>();
  if(!u||await passwordHash(password,u.salt)!==u.password_hash){
   const v=limit?JSON.parse(limit.value):null;const next=v&&v.until>Date.now()?{count:v.count+1,until:v.until}:{count:1,until:Date.now()+900000};
   await stmt(db,"INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)",limitKey,JSON.stringify(next)).run();fail("E-mail ou senha inválidos.",401);
  }
  const token=uid()+uid();
  await db.batch([stmt(db,"DELETE FROM settings WHERE key=?",limitKey),stmt(db,"DELETE FROM sessions WHERE expires<?",Date.now()),stmt(db,"INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)",await digest(token),u.id,Date.now()+28800000),auditStmt(db,u,"login",u.id)]);
  return json({user:{id:u.id,name:u.name,email:u.email,role:u.role}},{"Set-Cookie":cookie(token,req)});
 }
 if(action==="quoteCoupon"){
  const code=required(b.code,30).toUpperCase();
  const c=await stmt(db,"SELECT data FROM records WHERE kind='coupon' AND status='ativo' AND upper(json_extract(data,'$.name'))=?",code).first<{data:string}>();
  if(!c)fail("Cupom inválido.");return json({code,percent:Number(JSON.parse(c.data).percent)});
 }
 if(action==="register"){
  const email=required(b.email,200).toLowerCase(),name=required(b.name,100),pass=required(b.password,200),role=b.role==="profissional"?"profissional":"comprador";
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||pass.length<10)fail("Informe e-mail válido e senha com pelo menos 10 caracteres.");
  if(await stmt(db,"SELECT id FROM users WHERE email=?",email).first())fail("E-mail já cadastrado.");
  const id=uid(),salt=uid(),hash=await passwordHash(pass,salt);
  await db.batch([stmt(db,"INSERT INTO users(id,email,name,role,salt,password_hash,active) VALUES(?,?,?,?,?,?,1)",id,email,name,role,salt,hash),insertRecord(db,id,role==="profissional"?"professional":"buyer",id,role==="profissional"?"pendente":"ativo",{name,category:str(b.category)||"Identidade visual",skills:[str(b.category)||"Identidade visual"],bio:"Novo perfil",rating:"Novo",available:true,cover:0,avatar:0,onTime:100,response:1,completed:0})]);
  return json({ok:true});
 }
 if(!user)fail("Entre para continuar.",401);
 if(action==="changePassword"){
  const old=required(b.current,200),next=required(b.password,200);
  if(next.length<12)fail("Use uma senha com pelo menos 12 caracteres.");
  if(await passwordHash(old,user.salt)!==user.password_hash)fail("Senha atual incorreta.",403);
  const salt=uid(),hash=await passwordHash(next,salt);
  await db.batch([stmt(db,"UPDATE users SET salt=?,password_hash=? WHERE id=?",salt,hash,user.id),stmt(db,"DELETE FROM sessions WHERE user_id=? AND token_hash<>?",user.id,await digest(sessionToken(req)||"")),auditStmt(db,user,"alterar senha",user.id)]);
  return json({ok:true});
 }
 if(action==="logout"){
  const token=sessionToken(req);
  if(token)await stmt(db,"DELETE FROM sessions WHERE token_hash=?",await digest(token)).run();
  return json({ok:true},{"Set-Cookie":cookie("",req,true)});
 }
 if(action==="create"){
  const kind=str(b.kind,30),d=b.data||{};
  if(!["product","service","demand","proposal","message","review","dispute","favorite"].includes(kind))fail("Tipo inválido.");
  let status="ativo",data:Data={},parent:string|null=null,other:string|null=null;
  if(kind==="product"||kind==="service"){
   if(user.role!=="profissional")fail("Acesso de profissional necessário.",403);
   const profile=await getRow(db,user.id,"professional");if(profile.status!=="ativo")fail("Perfil aguardando aprovação.",403);
   data={title:required(d.title,120),description:required(d.description,2000),category:required(d.category,80),price:cents(d.price),cover:Math.max(0,Math.min(199,Number(d.cover)||0)),days:Math.max(1,Math.min(90,Number(d.days)||5)),revisions:2,license:required(d.license||"license-1",40),versions:["1.0"],fileId:str(d.fileId,100)||null};
   if(!demo&&kind==="product"&&!data.fileId)fail("Envie o arquivo do produto.");
   if(data.fileId){const f=await stmt(db,"SELECT owner_id FROM files WHERE id=?",data.fileId).first<{owner_id:string}>();if(f?.owner_id!==user.id)fail("Arquivo inválido.",403)}
   data.gallery=[];
   for(const id of (Array.isArray(d.gallery)?d.gallery:[]).slice(0,5)){
    const f=await stmt(db,"SELECT owner_id,mime FROM files WHERE id=?",str(id,100)).first<any>();
    if(f?.owner_id!==user.id||!["image/png","image/jpeg","image/webp"].includes(f.mime))fail("Imagem inválida.",403);data.gallery.push(id);
   }
  }else if(kind==="demand"){
   if(user.role!=="comprador")fail("Acesso de comprador necessário.",403);
   data={title:required(d.title,120),description:required(d.description,2000),category:required(d.category,80),budget:cents(d.budget),days:Math.max(1,Math.min(365,Number(d.days)||7)),skills:[str(d.category,80)]};status="aberta";
   if(d.referenceId){const f=await stmt(db,"SELECT owner_id FROM files WHERE id=?",str(d.referenceId,100)).first<any>();if(f?.owner_id!==user.id)fail("Referência inválida.",403);data.fileId=d.referenceId}
  }else if(kind==="proposal"){
   if(user.role!=="profissional")fail("Acesso de profissional necessário.",403);
   const profile=await getRow(db,user.id,"professional");if(profile.status!=="ativo")fail("Perfil aguardando aprovação.",403);
   const demand=await getRow(db,required(b.parentId,100),"demand");if(demand.status!=="aberta")fail("Demanda encerrada.");
   parent=demand.id;other=demand.owner_id;status="enviada";
   data={title:"Proposta para "+JSON.parse(demand.data).title,description:required(d.description,2000),price:cents(d.price),days:Math.max(1,Number(d.days)||7),stages:["Briefing","Criação","Entrega"],validDays:7,history:[{action:"enviada",at:now()}]};
  }else if(kind==="message"){
   const order=await getRow(db,required(b.parentId,100),"order");if(![order.owner_id,order.other_id].includes(user.id)&&!(user.role==="mediador"&&await stmt(db,"SELECT id FROM records WHERE kind='dispute' AND parent_id=?",order.id).first()))fail("Sem acesso.",403);
   parent=order.id;other=order.owner_id===user.id?order.other_id:order.owner_id;data={text:required(d.text,3000)};status="enviada";
   if(d.fileId){const f=await stmt(db,"SELECT * FROM files WHERE id=?",str(d.fileId,100)).first<any>();if(!f||f.owner_id!==user.id||f.order_id!==order.id)fail("Arquivo inválido.",403);data.fileId=f.id}
  }else if(kind==="review"){
   const order=await getRow(db,required(b.parentId,100),"order");if(order.other_id!==user.id||order.status!=="concluido")fail("Avaliação indisponível.",403);
   if(await stmt(db,"SELECT id FROM records WHERE kind='review' AND parent_id=?",order.id).first())fail("Pedido já avaliado.");
   parent=order.id;other=order.owner_id;status="publicada";data={rating:Math.max(1,Math.min(5,Number(d.rating)||5)),quality:Math.max(1,Math.min(5,Number(d.rating)||5)),timeliness:Math.max(1,Math.min(5,Number(d.rating)||5)),communication:Math.max(1,Math.min(5,Number(d.rating)||5)),comment:required(d.comment,1000)};
  }else if(kind==="dispute"){
   const order=await getRow(db,required(b.parentId,100),"order");if(order.other_id!==user.id||!["em_producao","aguardando_aprovacao","concluido","entregue","revisao"].includes(order.status))fail("Pedido indisponível para disputa.",403);
   const od=JSON.parse(order.data),id=uid(),mark=uid();
   if(await stmt(db,"SELECT id FROM records WHERE kind='dispute' AND parent_id=?",order.id).first())fail("Pedido já possui disputa registrada.");
   data={title:"Contestação de pedido",reason:required(d.reason,1500),amount:od.amount-Number(od.refunded||0),orderId:order.id,evidence:str(d.evidence,2000)};
   if(d.fileId){const f=await stmt(db,"SELECT * FROM files WHERE id=?",str(d.fileId,100)).first<any>();if(!f||f.owner_id!==user.id||f.order_id!==order.id)fail("Arquivo inválido.",403);data.fileId=f.id}
   const bucket=order.status==="concluido"?"disponivel":"pendente";
   const result=await db.batch([
    stmt(db,"UPDATE records SET status='em_disputa',last_action=?,updated_at=? WHERE id=? AND status=?",mark,now(),order.id,order.status),
    stmt(db,"INSERT INTO records(id,kind,owner_id,other_id,parent_id,status,data,created_at,updated_at) SELECT ?,'dispute',?,?,?,'aberta',?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",id,user.id,order.owner_id,order.id,JSON.stringify(data),now(),now(),order.id,mark),
    stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,?, ?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),order.owner_id,order.id,bucket,-od.net,now(),order.id,mark),
    stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,'bloqueado',?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),order.owner_id,order.id,od.net,now(),order.id,mark),
    auditStmt(db,user,"disputa",order.id)
   ]);if(!result[0].meta.changes)fail("Pedido já atualizado.");return json({ok:true,id});
  }else if(kind==="favorite"){
   const r=await getRow(db,required(b.parentId,100));if(!["product","service","professional"].includes(r.kind))fail("Item inválido.");
   const id="fav-"+user.id+"-"+r.id;
   if(await stmt(db,"SELECT id FROM records WHERE id=?",id).first())await stmt(db,"DELETE FROM records WHERE id=?",id).run();
   else await insertRecord(db,id,kind,user.id,"ativo",{title:JSON.parse(r.data).title||JSON.parse(r.data).name},r.id).run();
   return json({ok:true});
  }
  const id=uid();const ops=[insertRecord(db,id,kind,user.id,status,data,parent,other),auditStmt(db,user,"criar "+kind,id)];
  if((kind==="message"||kind==="proposal")&&other)ops.push(insertRecord(db,uid(),"notification",other,"nao_lida",{title:kind==="message"?"Nova mensagem":"Nova proposta",targetId:parent},id));
  await db.batch(ops);return json({ok:true,id});
 }
 if(action==="checkout"){
  if(user.role!=="comprador")fail("Acesso de comprador necessário.",403);
  const key=required(b.key,100),checkoutId="checkout-"+user.id+"-"+key;
  if(await stmt(db,"SELECT id FROM records WHERE id=?",checkoutId).first())return json({ok:true,id:checkoutId});
  const ids=Array.isArray(b.ids)?[...new Set<string>(b.ids.map((x:unknown)=>str(x,100)))]:[];
  if(!ids.length||ids.length>12)fail("Selecione de 1 a 12 itens.");
  const items:Row[]=[];for(const id of ids){
   const [base,tier,express]=id.split("~");const r=await getRow(db,base);
   if(!["product","service"].includes(r.kind)||r.status!=="ativo")fail("Item indisponível.");
   if(tier!==undefined){if(r.kind!=="service"||!["0","1","2"].includes(tier)||!["0","1"].includes(express))fail("Pacote inválido.");r.data=JSON.stringify(serviceOption(JSON.parse(r.data),Number(tier),express==="1"))}
   if(items.some(x=>x.id===r.id))fail("Selecione apenas um pacote por serviço.");items.push(r)
  }
  const coupon=str(b.coupon,30).toUpperCase();let discountRate=0;
  if(coupon){const c=await stmt(db,"SELECT data FROM records WHERE kind='coupon' AND status='ativo' AND upper(json_extract(data,'$.name'))=?",coupon).first<{data:string}>();if(!c)fail("Cupom inválido.");discountRate=Number(JSON.parse(c.data).percent)/100}
  const groups=new Map<string,Row[]>();for(const r of items)groups.set(r.owner_id,[...(groups.get(r.owner_id)||[]),r]);
  const ops:D1PreparedStatement[]=[insertRecord(db,checkoutId,"checkout",user.id,"pago",{items:ids,coupon})];
  for(const [pro,group] of groups){
   const orderId=uid(),list=group.map(r=>({id:r.id,...JSON.parse(r.data),kind:r.kind}));
   const gross=list.reduce((s,x)=>s+Number(x.price),0),amount=Math.round(gross*(1-discountRate));
   const profile=await getRow(db,pro,"professional");if(profile.status!=="ativo")fail("Profissional indisponível.");const plan=await stmt(db,"SELECT data FROM records WHERE kind='subscription' AND owner_id=? AND status='ativa'",pro).first<{data:string}>();
   const platform=await stmt(db,"SELECT data FROM records WHERE kind='platform' LIMIT 1").first<{data:string}>();
   const baseRate=platform?Number(JSON.parse(platform.data).commission??15):15;
   const rate=plan?Number(JSON.parse(plan.data).commission??baseRate):baseRate;
   const commission=Math.round(amount*rate/100),net=amount-commission,instant=group.every(x=>x.kind==="product");
   const status=instant?"concluido":"aguardando_informacoes";
   ops.push(insertRecord(db,orderId,"order",pro,status,{title:list.map(x=>x.title).join(" + "),items:list.map(x=>({id:x.id,title:x.title,fileId:x.fileId||null,kind:x.kind,price:x.price,packageName:x.packageName,express:x.express})),productId:group[0].id,cover:list[0].cover,amount,commission,net,days:list[0].days||7,revisions:list[0].revisions||2,usedRevisions:0,history:[{action:"Pagamento registrado",at:now()}]},checkoutId,user.id));
   ops.push(ledgerStmt(db,uid(),pro,orderId,instant?"disponivel":"pendente",net));
  }
  ops.push(auditStmt(db,user,"checkout",checkoutId));
  try{await db.batch(ops)}catch(e){if(await stmt(db,"SELECT id FROM records WHERE id=?",checkoutId).first())return json({ok:true,id:checkoutId});throw e}
  return json({ok:true,id:checkoutId});
 }
 if(action==="cancelItem"){
  const r=await getRow(db,required(b.id,100),"order"),d=JSON.parse(r.data);
  if(r.other_id!==user.id||!["concluido","aguardando_informacoes","em_producao","aguardando_aprovacao","revisao"].includes(r.status))fail("Cancelamento indisponível.",403);
  const items=Array.isArray(d.items)?d.items:[],item=items.find((i:any)=>i.id===b.itemId);
  if(!item||item.cancelled)fail("Item indisponível.");
  const active=items.filter((i:any)=>!i.cancelled),gross=active.reduce((s:number,i:any)=>s+Number(i.price||1),0);
  const amount=active.length===1?Number(d.amount)-Number(d.refunded||0):Math.round((Number(d.amount)-Number(d.refunded||0))*Number(item.price||1)/gross);
  const remaining=Number(d.amount)-Number(d.refunded||0)-amount,net=remaining===0?Number(d.net):Math.round(Number(d.net)*amount/(remaining+amount));
  const bucket=r.status==="concluido"?"disponivel":"pendente",mark=uid();
  item.cancelled=true;d.refunded=Number(d.refunded||0)+amount;d.net-=net;d.commission=remaining-d.net;
  d.history=[...(d.history||[]),{action:"Item cancelado",at:now(),note:item.title}];
  const ops=[
   stmt(db,"UPDATE records SET data=?,status=?,last_action=?,updated_at=? WHERE id=? AND status=? AND (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=? AND bucket=?)>=? AND last_action IS ?",JSON.stringify(d),remaining?r.status:"reembolsado",mark,now(),r.id,r.status,r.owner_id,bucket,net,r.last_action||null),
   stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),r.owner_id,r.id,bucket,-net,now(),r.id,mark),
   auditStmt(db,user,"cancelar item",r.id)
  ];
  const res=await db.batch(ops);if(!res[0].meta.changes)fail("Saldo indisponível ou pedido atualizado.",409);return json({ok:true});
 }
 if(action==="transition"){
  const r=await getRow(db,required(b.id,100)),d=JSON.parse(r.data),next=str(b.status,40),mark=uid();
  if(r.kind==="order"){
   const pro=r.owner_id===user.id,buyer=r.other_id===user.id;
   const allowed=(pro&&((r.status==="aguardando_informacoes"&&next==="em_producao")||(["em_producao","revisao"].includes(r.status)&&next==="aguardando_aprovacao")))||
    (buyer&&r.status==="aguardando_aprovacao"&&["concluido","revisao"].includes(next)&&!(next==="revisao"&&d.usedRevisions>=d.revisions));
   if(!allowed)fail("Transição não permitida.",403);
   if(next==="revisao")d.usedRevisions=(d.usedRevisions||0)+1;
   if(b.fileId){const f=await stmt(db,"SELECT * FROM files WHERE id=?",str(b.fileId,100)).first<any>();if(!f||f.owner_id!==user.id||f.order_id!==r.id)fail("Arquivo inválido.",403);d.deliveries=[...(d.deliveries||[]),f.id]}
   d.history=[...(d.history||[]),{action:next,at:now(),note:str(b.note,1000)}];
   const ops=[stmt(db,"UPDATE records SET status=?,data=?,last_action=?,updated_at=? WHERE id=? AND status=?",next,JSON.stringify(d),mark,now(),r.id,r.status)];
   if(next==="concluido")for(const [bucket,amount] of [["pendente",-d.net],["disponivel",d.net]] as [string,number][])
    ops.push(stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),r.owner_id,r.id,bucket,amount,now(),r.id,mark));
   const recipient=pro?r.other_id:r.owner_id;
   if(recipient)ops.push(stmt(db,"INSERT INTO records(id,kind,owner_id,parent_id,status,data,created_at,updated_at) SELECT ?,'notification',?,?,'nao_lida',?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),recipient,r.id,JSON.stringify({title:"Pedido atualizado",targetId:r.id,status:next}),now(),now(),r.id,mark));
   ops.push(auditStmt(db,user,"pedido "+next,r.id));
   const result=await db.batch(ops);if(!result[0].meta.changes)fail("Pedido atualizado por outra pessoa.",409);return json({ok:true});
  }
  if(r.kind==="proposal"){
   const buyer=r.other_id===user.id,pro=r.owner_id===user.id;
   const allowed=(buyer&&r.status==="enviada"&&["aceita","recusada","contraproposta"].includes(next))||
    (pro&&r.status==="contraproposta"&&["aceita","recusada","enviada"].includes(next));
   if(!allowed)fail("Sem acesso à proposta.",403);
   if(next==="contraproposta"){d.counterPrice=cents(b.price);d.counterNote=str(b.note,1000)}
   if(pro&&next==="enviada"){d.price=cents(b.price);d.counterPrice=null}
   d.history=[...(d.history||[]),{action:next,at:now(),note:str(b.note,1000)}];
   const ops:D1PreparedStatement[]=[];
   if(next==="aceita"){
    const demand=await getRow(db,r.parent_id||"","demand");if(demand.status!=="aberta")fail("Demanda encerrada.");
    ops.push(stmt(db,"UPDATE records SET status='encerrada',last_action=?,updated_at=? WHERE id=? AND status='aberta'",mark,now(),demand.id));
    ops.push(stmt(db,"UPDATE records SET status=?,data=?,last_action=?,updated_at=? WHERE id=? AND status=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",next,JSON.stringify(d),mark,now(),r.id,r.status,demand.id,mark));
    const orderId=uid(),amount=cents(r.status==="contraproposta"?d.counterPrice:d.price),commission=Math.round(amount*.15),net=amount-commission;
    const orderData={title:d.title,amount,commission,net,days:d.days,revisions:2,usedRevisions:0,history:[{action:"Proposta aceita",at:now()}]};
    ops.push(stmt(db,"INSERT INTO records(id,kind,owner_id,other_id,parent_id,status,data,created_at,updated_at) SELECT ?,'order',?,?,?,'aguardando_informacoes',?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",orderId,r.owner_id,r.other_id,r.id,JSON.stringify(orderData),now(),now(),r.id,mark));
    ops.push(stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,'pendente',?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),r.owner_id,orderId,net,now(),r.id,mark));
   }else ops.push(stmt(db,"UPDATE records SET status=?,data=?,last_action=?,updated_at=? WHERE id=? AND status=?",next,JSON.stringify(d),mark,now(),r.id,r.status));
   ops.push(auditStmt(db,user,"proposta "+next,r.id));const res=await db.batch(ops);
   if(!res[0].meta.changes||(next==="aceita"&&!res[1].meta.changes))fail("Proposta já atualizada.",409);return json({ok:true});
  }
  fail("Transição inválida.");
 }
 if(action==="readNotification"){
  const r=await getRow(db,required(b.id,100),"notification");if(r.owner_id!==user.id)fail("Sem acesso.",403);
  await stmt(db,"UPDATE records SET status='lida',updated_at=? WHERE id=?",now(),r.id).run();return json({ok:true});
 }
 if(action==="reviewAction"){
  const r=await getRow(db,required(b.id,100),"review"),d=JSON.parse(r.data);
  if(b.mode==="reply"){
   if(r.other_id!==user.id)fail("Sem acesso.",403);d.reply=required(b.text,1000);
   await stmt(db,"UPDATE records SET data=?,updated_at=? WHERE id=?",JSON.stringify(d),now(),r.id).run();
  }else if(b.mode==="report"){
   if(!["comprador","profissional"].includes(user.role))fail("Sem acesso.",403);
   await insertRecord(db,uid(),"report",user.id,"aberta",{title:"Denúncia de avaliação",reason:required(b.text,1000)},r.id).run();
  }else fail("Ação inválida.");
  return json({ok:true});
 }
 if(action==="closeDemand"){
  const r=await getRow(db,required(b.id,100),"demand");if(r.owner_id!==user.id||r.status!=="aberta")fail("Sem acesso.",403);
  await db.batch([stmt(db,"UPDATE records SET status='encerrada',updated_at=? WHERE id=? AND status='aberta'",now(),r.id),auditStmt(db,user,"encerrar demanda",r.id)]);return json({ok:true});
 }
 if(action==="resolve"){
  if(!["mediador","admin"].includes(user.role))fail("Acesso de mediação necessário.",403);
  const dispute=await getRow(db,required(b.id,100),"dispute");if(dispute.status!=="aberta")fail("Disputa encerrada.");
  const order=await getRow(db,dispute.parent_id||"","order");if(order.status!=="em_disputa")fail("Pedido fora de disputa.");
  const d=JSON.parse(order.data),dd=JSON.parse(dispute.data),refund=cents(b.refund);
  const available=Number(d.amount)-Number(d.refunded||0);
  if(refund>available||available<=0)fail("Reembolso excede o total.");
  const remaining=available-refund,newNet=Math.round(d.net*remaining/available),mark=uid();
  const oldNet=d.net;d.net=newNet;d.commission=remaining-newNet;d.refunded=Number(d.refunded||0)+refund;d.history=[...(d.history||[]),{action:"Disputa resolvida",at:now()}];dd.decision=required(b.decision,1500);dd.refund=refund;
  const ops=[
   stmt(db,"UPDATE records SET status='resolvida',data=?,last_action=?,updated_at=? WHERE id=? AND status='aberta'",JSON.stringify(dd),mark,now(),dispute.id),
   stmt(db,"UPDATE records SET status=?,data=?,updated_at=? WHERE id=? AND status='em_disputa' AND EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",remaining?"concluido":"reembolsado",JSON.stringify(d),now(),order.id,dispute.id,mark),
   stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,'bloqueado',?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),order.owner_id,order.id,-oldNet,now(),dispute.id,mark),
   stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,'disponivel',?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND last_action=?)",uid(),order.owner_id,order.id,newNet,now(),dispute.id,mark),
   auditStmt(db,user,"resolver disputa",dispute.id)
  ];
  const res=await db.batch(ops);if(!res[0].meta.changes)fail("Disputa já resolvida.",409);return json({ok:true});
 }
 if(action==="subscribe"){
  if(!["comprador","profissional"].includes(user.role))fail("Perfil sem planos.",403);
  const plan=await getRow(db,required(b.planId,100),"plan"),p=JSON.parse(plan.data);if(p.audience!==user.role)fail("Plano incompatível.");
  const old=await stmt(db,"SELECT * FROM records WHERE kind='subscription' AND owner_id=? AND status='ativa'",user.id).first<Row>();
  const oldData=old?JSON.parse(old.data):null;
  const fraction=oldData?Math.max(0,Math.min(1,(Number(oldData.expires)-Date.now())/(30*86400000))):0;
  const prorated=oldData?Math.round((p.price-Number(oldData.price||0))*fraction):Number(p.price);
  const ops:D1PreparedStatement[]=[];if(old)ops.push(stmt(db,"UPDATE records SET status='cancelada',updated_at=? WHERE id=?",now(),old.id));
  ops.push(insertRecord(db,uid(),"subscription",user.id,"ativa",{planId:plan.id,name:p.name,price:p.price,commission:p.commission,downloads:p.downloads,expires:oldData&&Number(oldData.expires)>Date.now()?oldData.expires:Date.now()+30*86400000,prorated,renew:true}),auditStmt(db,user,"assinatura",plan.id));
  await db.batch(ops);return json({ok:true,prorated});
 }
 if(action==="subscriptionState"){
  if(user.role!=="admin")fail("Acesso administrativo necessário.",403);
  const r=await getRow(db,required(b.id,100),"subscription"),status=b.active?"ativa":"suspensa";
  await db.batch([stmt(db,"UPDATE records SET status=?,updated_at=? WHERE id=?",status,now(),r.id),auditStmt(db,user,"estado de assinatura",r.id)]);return json({ok:true});
 }
 if(action==="cancelSubscription"){
  const r=await getRow(db,required(b.id,100),"subscription");if(r.owner_id!==user.id)fail("Sem acesso.",403);
  await stmt(db,"UPDATE records SET status='cancelada',updated_at=? WHERE id=?",now(),r.id).run();return json({ok:true});
 }
 if(action==="withdraw"){
  if(user.role!=="profissional")fail("Sem acesso.",403);
  const amount=cents(b.amount);if(amount<1)fail("Valor inválido.");
  const id=uid(),entry=uid();
  const result=await db.batch([
   stmt(db,"INSERT INTO ledger(id,user_id,order_id,bucket,amount,created_at) SELECT ?,?,?,'disponivel',?,? WHERE (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE user_id=? AND bucket='disponivel')>=?",entry,user.id,id,-amount,now(),user.id,amount),
   stmt(db,"INSERT INTO records(id,kind,owner_id,status,data,created_at,updated_at) SELECT ?,'withdrawal',?,'simulado',?,?,? WHERE EXISTS(SELECT 1 FROM ledger WHERE id=?)",id,user.id,JSON.stringify({amount}),now(),now(),entry),
   auditStmt(db,user,"solicitar saque",id)
  ]);if(!result[0].meta.changes)fail("Saldo insuficiente.");return json({ok:true});
 }
 if(action==="ticket"){
  const order=await getRow(db,required(b.id,100),"order");if(order.other_id!==user.id||order.status!=="concluido")fail("Download indisponível.",403);
  const d=JSON.parse(order.data);let fileId=str(b.fileId,100)||null;
  const item=b.itemId?(d.items||[]).find((i:any)=>i.id===b.itemId&&!i.cancelled&&i.kind==="product"):null;
  if(b.itemId&&!item)fail("Item indisponível.",403);
  if(item)fileId=item.fileId||null;
  const sub=await stmt(db,"SELECT data FROM records WHERE kind='subscription' AND owner_id=? AND status='ativa' AND CAST(json_extract(data,'$.expires') AS INTEGER)>? LIMIT 1",user.id,Date.now()).first<{data:string}>();
  const max=sub?Number(JSON.parse(sub.data).downloads||3):3;
  const month=new Date().toISOString().slice(0,7);
  const count=await stmt(db,"SELECT COUNT(*) AS n FROM records WHERE kind='ticket' AND owner_id=? AND substr(created_at,1,7)=?",user.id,month).first<{n:number}>();
  if(Number(count?.n||0)>=max)fail("Limite mensal de downloads do plano atingido.");
  if(fileId){const f=await stmt(db,"SELECT * FROM files WHERE id=?",fileId).first<any>();if(!f||!(f.order_id===order.id||(d.items||[]).some((x:any)=>x.fileId===fileId&&!x.cancelled)))fail("Arquivo sem acesso.",403)}
  else if(!item)fileId=d.items?.find((x:any)=>!x.cancelled)?.fileId||d.deliveries?.at(-1)||null;
  const id=uid();await insertRecord(db,id,"ticket",user.id,"ativo",{fileId,title:item?.title||d.title,cover:d.cover,expires:Date.now()+300000}).run();
  return json({url:(demo?"/api/demo/market":"/api/market")+"?download="+id});
 }
 if(action==="edit"){
  const r=await getRow(db,required(b.id,100));if(r.owner_id!==user.id||!["product","service","demand","professional"].includes(r.kind))fail("Sem acesso.",403);
  const d=JSON.parse(r.data),v=b.data||{};
  if(r.kind==="professional"){d.bio=required(v.description,2000);d.available=Boolean(v.available);d.category=required(v.category,80)}
  else {d.title=required(v.title,120);d.description=required(v.description,2000);if(r.kind==="demand"){d.budget=cents(v.price);d.days=Math.max(1,Number(v.days)||7)}else{d.price=cents(v.price);d.versions=[...(d.versions||[]),String((d.versions?.length||1)+1)+".0"];if(v.fileId){const f=await stmt(db,"SELECT owner_id FROM files WHERE id=?",str(v.fileId,100)).first<any>();if(f?.owner_id!==user.id)fail("Arquivo inválido.");d.fileId=v.fileId}
   if(Array.isArray(v.gallery)&&v.gallery.length){for(const id of v.gallery.slice(0,5)){const f=await stmt(db,"SELECT owner_id,mime FROM files WHERE id=?",str(id,100)).first<any>();if(f?.owner_id!==user.id||!["image/png","image/jpeg","image/webp"].includes(f.mime))fail("Imagem inválida.")}d.gallery=v.gallery.slice(0,5)}}}
  await db.batch([stmt(db,"UPDATE records SET data=?,updated_at=? WHERE id=?",JSON.stringify(d),now(),r.id),auditStmt(db,user,"editar "+r.kind,r.id)]);return json({ok:true});
 }
 if(action==="adminUser"){
  if(user.role!=="admin")fail("Acesso administrativo necessário.",403);
  const id=required(b.id,100);if(id===user.id)fail("Não é possível alterar a própria conta por esta ação.");
  if(b.role){
   const target=await stmt(db,"SELECT role FROM users WHERE id=?",id).first<{role:string}>();
   if(!target||!["comprador","mediador"].includes(target.role)||!["comprador","mediador"].includes(b.role))fail("Alteração de perfil inválida.");
   await db.batch([stmt(db,"UPDATE users SET role=? WHERE id=?",b.role,id),stmt(db,"DELETE FROM sessions WHERE user_id=?",id),auditStmt(db,user,"alterar perfil",id)]);return json({ok:true});
  }
  const active=b.active?1:0;
  await db.batch([stmt(db,"UPDATE users SET active=? WHERE id=?",active,id),...(!active?[stmt(db,"DELETE FROM sessions WHERE user_id=?",id)]:[]),auditStmt(db,user,"estado de usuário",id)]);return json({ok:true});
 }
 if(action==="adminRecord"){
  if(user.role!=="admin")fail("Acesso administrativo necessário.",403);
  const kind=str(b.kind,30),d=b.data||{};if(!["category","coupon","platform"].includes(kind))fail("Tipo inválido.");
  const data:Data={name:required(d.name,80)};
  if(kind==="category")data.subcategories=str(d.subcategories,500).split(",").map((s:string)=>s.trim()).filter(Boolean);
  if(kind==="coupon"){data.name=data.name.toUpperCase();data.percent=Number(d.percent);if(!/^[A-Z0-9_-]{3,30}$/.test(data.name)||!Number.isInteger(data.percent)||data.percent<1||data.percent>100)fail("Cupom inválido.");}
  if(kind==="platform"){data.description=str(d.description,500);data.commission=Number(d.percent);if(!Number.isInteger(data.commission)||data.commission<0||data.commission>100)fail("Comissão inválida.");}
  const id=str(b.id,100)||uid();
  if(b.id){const r=await getRow(db,id,kind);await db.batch([stmt(db,"UPDATE records SET data=?,updated_at=? WHERE id=?",JSON.stringify(data),now(),r.id),auditStmt(db,user,"editar "+kind,id)]);}
  else await db.batch([insertRecord(db,id,kind,user.id,"ativo",data),auditStmt(db,user,"criar "+kind,id)]);
  return json({ok:true,id});
 }
 if(action==="admin"){
  if(user.role!=="admin")fail("Acesso administrativo necessário.",403);
  const r=await getRow(db,required(b.id,100));const status=str(b.status,30);
  if(!["professional","product","service","demand","review","category","coupon","plan","report"].includes(r.kind)||!["ativo","suspenso","publicada","oculta","encerrada","resolvida"].includes(status))fail("Alteração inválida.");
  await db.batch([stmt(db,"UPDATE records SET status=?,updated_at=? WHERE id=?",status,now(),r.id),auditStmt(db,user,"moderação "+status,r.id)]);return json({ok:true});
 }
 fail("Ação desconhecida.");
 }catch(e){
  if(e instanceof Response)return e;
  console.error("Ofitral API error",e instanceof Error?e.message:"unknown");
  return Response.json({error:"Não foi possível concluir a operação."},{status:500});
 }
}
