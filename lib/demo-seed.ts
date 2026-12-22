import coverMap from "./cover-map.json";
export function buildDemoSeed(salt:string,password_hash:string){
const now=Date.now(), day=86400000;
const names=Array.from({length:40},(_,i)=>"Estúdio "+["Aurora","Cais","Vértice","Brisa","Prisma","Orla","Traço","Lume"][i%8]+" "+String(Math.floor(i/8)+1).padStart(2,"0"));
const cats=["Identidade visual","Redes sociais","Apresentações","Vídeo e motion","Ilustração","Documentos","Landing pages","Publicidade","UI/UX","Conteúdo"];
const items=["Sistema de identidade","Kit de posts","Apresentação comercial","Pacote de motion","Coleção de ilustrações","Modelos editoriais","Template de landing page","Campanha publicitária","Biblioteca de interface","Kit de conteúdo"];
const styles=["Editorial","Essencial","Contemporâneo","Aurora","Orla","Forma","Horizonte","Prisma","Norte","Estúdio","Vértice","Latitude"];
const desc=["Um sistema visual versátil com aplicações editáveis e arquivos organizados.","Peças prontas para adaptar a marcas e campanhas digitais.","Material profissional com componentes reutilizáveis e guia de aplicação."];
const records:Record<string,unknown>[]=[],users:Record<string,unknown>[]=[],ledger:Record<string,unknown>[]=[];
function record(id:string,kind:string,owner:string,status:string,data:unknown,parent:string|null=null,other:string|null=null,ago=0){
 const date=new Date(now-ago*day).toISOString();
 records.push({id,kind,owner_id:owner,other_id:other,parent_id:parent,status,data:JSON.stringify(data),created_at:date,updated_at:date});
}
function user(id:string,name:string,role:string,email:string){
 users.push({id,email,name,role,salt,password_hash,active:1});
}
for(let i=0;i<40;i++){
 const id="pro-"+(i+1),name=names[i];
 user(id,name,"profissional",i===0?"profissional@ofitral.demo":"criador"+(i+1)+"@ofitral.demo");
 record(id,"professional",id,"ativo",{name,category:cats[i%10],skills:[cats[i%10],cats[(i+3)%10]],bio:"Especialista em "+cats[i%10].toLowerCase()+" para marcas e projetos digitais.",rating:(4.7+(i%4)*.1).toFixed(1),onTime:92+i%9,response:1+i%5,available:i%7!==6,avatar:i,cover:coverMap[i%10][4+Math.floor(i/10)],completed:12+i*3},null,null,100-i);
}
for(let i=0;i<200;i++){
 const id="buyer-"+(i+1),name="Comprador "+String(i+1).padStart(3,"0");
 user(id,name,"comprador",i===0?"comprador@ofitral.demo":"cliente"+(i+1)+"@ofitral.demo");
 record(id,"buyer",id,"ativo",{name},null,null,100-i%90);
}
user("mediator-1","Mediação Ofitral","mediador","mediador@ofitral.demo");
user("admin-1","Administração Ofitral","admin","admin@ofitral.demo");
for(let i=0;i<10;i++)record("cat-"+i,"category","admin-1","ativo",{name:cats[i],subcategories:["Editorial","Digital","Personalizado"]});
for(let i=0;i<4;i++)record("license-"+i,"license","admin-1","ativo",{name:["Pessoal","Comercial","Estúdio","Estendida"][i],terms:["Uso pessoal sem revenda.","Uso comercial em um projeto.","Uso comercial em até dez projetos do estúdio.","Uso comercial ampliado em até cinquenta projetos."][i]});
for(let i=0;i<6;i++)record("plan-"+i,"plan","admin-1","ativo",{name:["Comprador Essencial","Comprador Plus","Comprador Pro","Criador Essencial","Criador Plus","Criador Pro"][i],audience:i<3?"comprador":"profissional",price:[0,3900,7900,0,5900,11900][i],downloads:[3,20,100,5,30,100][i],commission:[15,15,15,15,12,9][i]});
record("coupon-1","coupon","admin-1","ativo",{name:"OFITRAL10",percent:10});
record("platform-1","platform","admin-1","ativo",{name:"Ofitral",commission:15,description:"Marketplace criativo"});
for(let i=0;i<120;i++){
 const cat=i%10,pro="pro-"+(i%40+1);
 record("product-"+(i+1),"product",pro,"ativo",{title:items[cat]+" "+styles[Math.floor(i/10)],category:cats[cat],price:i===1?6000:4000+(i%13)*1700,cover:coverMap[cat][Math.floor(i/10)],description:desc[i%3],license:"license-1",featured:i<9,versions:["1.0"],rating:(4.6+(i%5)*.1).toFixed(1)},null,null,80-i%70);
}
for(let i=0;i<80;i++){
 const cat=i%10,pro="pro-"+(i%40+1);
 record("service-"+(i+1),"service",pro,"ativo",{title:cats[cat]+" sob medida · "+styles[Math.floor(i/10)],category:cats[cat],price:18000+(i%9)*4500,cover:coverMap[cat][12+Math.floor(i/10)],description:"Criação personalizada com acompanhamento e entrega de arquivos finais.",days:3+i%10,revisions:2,packages:["Básico","Intermediário","Avançado"],rating:"4.9"},null,null,60-i%50);
}
for(let i=0;i<60;i++)record("demand-"+(i+1),"demand","buyer-"+(i%200+1),i%4===0?"encerrada":"aberta",{title:"Preciso de "+cats[i%10].toLowerCase()+" para "+styles[i%12],description:"Projeto para lançamento digital com referências e entregas editáveis.",category:cats[i%10],budget:25000+i%10*15000,days:7+i%14,skills:[cats[i%10]]},null,null,50-i%45);
for(let i=0;i<200;i++)record("proposal-"+(i+1),"proposal","pro-"+(i%40+1),i%5===0?"aceita":"enviada",{title:"Proposta criativa",price:30000+i%20*8000,days:5+i%12,description:"Pesquisa, criação e entrega em etapas.",stages:["Briefing","Criação","Entrega"],validDays:7}, "demand-"+(i%60+1),"buyer-"+(i%60+1),25-i%24);
for(let i=0;i<600;i++){
 const p=i%120,pro="pro-"+(p%40+1),buyer="buyer-"+(i%200+1),amount=p===1?6000:4000+(p%13)*1700;
 const status=i<25?"em_disputa":i<40?"reembolsado":i<100?"em_producao":i<120?"aguardando_aprovacao":"concluido";
 const id="order-"+(i+1),commission=Math.round(amount*.15);
 const ago=Math.floor(i*365/600);
 record(id,"order",pro,status,{title:items[p%10]+" "+styles[Math.floor(p/10)],productId:"product-"+(p+1),cover:coverMap[p%10][Math.floor(p/10)],amount,commission,net:amount-commission,revisions:2,usedRevisions:0,days:7,history:[{action:"Pedido criado",at:new Date(now-ago*day).toISOString()}]},null,buyer,ago);
 const bucket=status==="concluido"?"disponivel":status==="em_disputa"?"bloqueado":status==="reembolsado"?"estornado":"pendente";
 ledger.push({id:"seed-ledger-"+i,user_id:pro,order_id:id,bucket,amount:bucket==="estornado"?0:amount-commission,created_at:new Date(now-ago*day).toISOString()});
 if(i<25)record("dispute-"+(i+1),"dispute",buyer,"aberta",{title:"Revisão de entrega",reason:"Entrega em análise",amount,orderId:id,history:[]},id,pro,ago);
 if(i>=120&&i<470)record("review-"+i,"review",buyer,"publicada",{rating:4+i%2,quality:5,timeliness:4+i%2,communication:5,comment:["Ótima comunicação e entrega bem organizada.","Resultado alinhado ao briefing.","Trabalho cuidadoso e profissional."][i%3]},id,pro,ago);
}
return {users,records,ledger};
}
