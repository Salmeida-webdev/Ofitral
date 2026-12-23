"use client";
import {rankProfessionals} from "../lib/recommendations";
import {serviceOption,packageNames} from "../lib/packages";
import React,{useEffect,useMemo,useState,useRef} from "react";
import {Search,ShoppingBag,Menu,X,ArrowUpRight,ArrowRight,ChevronDown,ChevronRight,Heart,Star,SlidersHorizontal,Grid2X2,Palette,PanelsTopLeft,Presentation,Clapperboard,PenTool,FileText,Monitor, Megaphone,Layers,PenLine,Users,BriefcaseBusiness,LayoutDashboard,Wallet,MessageCircle,Package,ClipboardList,ShieldCheck,Settings,LogOut,Plus,Download,Check,Clock,CalendarDays,BarChart3,FolderOpen,Bookmark,Scale,Send,Upload,Eye,CheckCircle2,AlertCircle,Compass, Sparkles,RefreshCw, CreditCard, FileCheck, ListFilter, Menu as MenuIcon, Crown, Activity, LockKeyhole, Pencil, BadgeCheck, CircleDollarSign, LayoutGrid, MonitorSmartphone} from "lucide-react";
type Item={id:string;kind:string;ownerId:string;otherId:string|null;parentId:string|null;status:string;data:Record<string,any>;createdAt:string;updatedAt:string};
type User={id:string;name:string;email:string;role:string};
type Workspace={user:User;records:Item[];ledger:any[];audit:any[];users?:any[]};
const roleNames:Record<string,string>={comprador:"Comprador",profissional:"Profissional",mediador:"Mediador",admin:"Administrador"};
const demo=[["comprador","comprador@ofitral.demo"],["profissional","profissional@ofitral.demo"],["mediador","mediador@ofitral.demo"],["admin","admin@ofitral.demo"]];
const categoryIcons=[Palette,PanelsTopLeft,Presentation,Clapperboard,PenTool,FileText,Monitor,Megaphone,Layers,PenLine];
const fallbackCategories=["Identidade visual","Redes sociais","Apresentações","Vídeo e motion","Ilustração","Documentos","Landing pages","Publicidade","UI/UX","Conteúdo"];
const statusNames:Record<string,string>={ativo:"Ativo",pendente:"Pendente",aberta:"Aberta",encerrada:"Encerrada",enviada:"Enviada",aceita:"Aceita",recusada:"Recusada",contraproposta:"Contraproposta",concluido:"Concluído",em_producao:"Em produção",aguardando_aprovacao:"Aguardando aprovação",aguardando_informacoes:"Aguardando informações",em_disputa:"Em disputa",revisao:"Revisão",reembolsado:"Reembolsado",resolvida:"Resolvida",publicada:"Publicada",ativa:"Ativa",cancelada:"Cancelada",suspenso:"Suspenso",oculta:"Oculta",simulado:"Registrado",pago:"Pago"};
const money=(n:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format((Number(n)||0)/100);
const date=(s:string)=>new Date(s).toLocaleDateString("pt-BR");
const cover=(n:number=0)=>"/media/cover-"+String((Math.max(0,Number(n)||0)%200)+1).padStart(2,"0")+".webp";
const isDemo=()=>typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("ambiente")==="demo";
const apiPath=()=>isDemo()?"/api/demo/market":"/api/market";
const imageFor=(d:Record<string,any>)=>d.gallery?.[0]?apiPath()+"?image="+d.gallery[0]:cover(d.cover);
const heroSlides=[
 {src:"/editorial/studio-ofitral.webp",title:"Estúdio Ofitral",subtitle:"Curadoria criativa",alt:"Composição editorial de impressos e materiais de design em tons quentes"},
 {src:cover(151),title:"Seleção visual",subtitle:"Design e identidade",alt:"Peça de design da seleção Ofitral"},
 {src:cover(165),title:"Seleção de conteúdo",subtitle:"Projetos editoriais",alt:"Peça editorial da seleção Ofitral"},
 {src:cover(182),title:"Seleção digital",subtitle:"Experiências digitais",alt:"Peça digital da seleção Ofitral"}
];
const initials=(s:string)=>s.split(" ").slice(0,2).map(x=>x[0]).join("").toUpperCase();
const tones=["#006C78","#b35c3c","#60488a","#3e6481","#81602f","#516f55"];
const numericId=(s:string)=>{const tail=s.split("-").at(-1)||"";return /^\d+$/.test(tail)?Number(tail):9999};
async function request(body?:any):Promise<any>{
 const r=await fetch(apiPath()+(body?"":"?view=public"),body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
 const v:any=await r.json();if(!r.ok)throw new Error(v.error||"Falha na operação.");return v;
}
function Brand({light=false}:{light?:boolean}){return <span className={"brand "+(light?"light":"")}><img src="/brand.svg" alt=""/><strong>Ofitral</strong></span>}
function Avatar({name,i=0,size=34}:{name:string;i?:number;size?:number}){if(i>=1&&i<=40)return <img className="avatar portrait" src={"/portraits/pro-"+String(i).padStart(2,"0")+".webp"} alt={name} style={{width:size,height:size}}/>;return <span className="avatar" style={{background:tones[i%tones.length],width:size,height:size,fontSize:size*.34}}>{initials(name)}</span>}
function Badge({status}:{status:string}){const good=["ativo","ativa","concluido","aceita","resolvida","publicada","pago"].includes(status),bad=["em_disputa","reembolsado","suspenso","oculta","recusada"].includes(status);return <span className={"badge "+(good?"good":bad?"bad":"wait")}>{statusNames[status]||status.replaceAll("_"," ")}</span>}
function Empty({title="Nenhum registro encontrado",children}:{title?:string;children?:React.ReactNode}){return <div className="empty"><FolderOpen size={32}/><h3>{title}</h3>{children||<p>Experimente ajustar os filtros ou criar um registro.</p>}</div>}
const modules:Record<string,[string,string,any][]>={
 comprador:[["Visão geral","overview",LayoutDashboard],["Desempenho","performance",BarChart3],["Minhas compras","purchases",ShoppingBag],["Contratações","contracts",BriefcaseBusiness],["Minhas demandas","demand",ClipboardList],["Propostas recebidas","proposal",FileCheck],["Favoritos","favorite",Heart],["Biblioteca","library",FolderOpen],["Mensagens","message",MessageCircle],["Notificações","notification",Bookmark],["Assinatura","subscription",Crown],["Pagamentos","checkout",CreditCard],["Disputas","dispute",Scale],["Avaliações","review",Star],["Configurações","settings",Settings]],
 profissional:[["Visão geral","overview",LayoutDashboard],["Minha vitrine","profile",BadgeCheck],["Produtos digitais","product",Package],["Serviços","service",BriefcaseBusiness],["Oportunidades","demand",Compass],["Propostas","proposal",FileCheck],["Pedidos","order",ShoppingBag],["Agenda de entregas","agenda",CalendarDays],["Mensagens","message",MessageCircle],["Notificações","notification",Bookmark],["Carteira","wallet",Wallet],["Assinatura","subscription",Crown],["Avaliações","review",Star],["Configurações","settings",Settings]],
 mediador:[["Visão geral","overview",LayoutDashboard],["Desempenho","performance",BarChart3],["Disputas","dispute",Scale],["Pedidos relacionados","order",ShoppingBag],["Mensagens","message",MessageCircle]],
 admin:[["Visão geral","overview",LayoutDashboard],["Profissionais","professional",Users],["Produtos","product",Package],["Serviços","service",BriefcaseBusiness],["Pedidos","order",ShoppingBag],["Demandas","demand",ClipboardList],["Assinaturas","subscription",Crown],["Financeiro","wallet",Wallet],["Disputas","dispute",Scale],["Avaliações","review",Star],["Denúncias","report",ShieldCheck],["Categorias","category",Layers],["Usuários","users",Users],["Cupons","coupon",Bookmark],["Transações","checkout",CreditCard],["Configurações gerais","platform",Settings],["Auditoria","audit",ShieldCheck],["Relatórios","performance",BarChart3]]
};
const moduleKind:Record<string,string>={purchases:"order",contracts:"order",library:"order",agenda:"order",profile:"professional",wallet:"ledger",performance:"order",settings:"professional"};
export default function Marketplace(){
 const [route,setRoute]=useState("/"),[publicRows,setPublicRows]=useState<Item[]>([]),[me,setMe]=useState<User|null>(null),[ws,setWs]=useState<Workspace|null>(null);
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[modal,setModal]=useState<any>(null),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const [cart,setCart]=useState<string[]>([]),[search,setSearch]=useState(""),[mobile,setMobile]=useState(false),[role,setRole]=useState("comprador"),[email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [filter,setFilter]=useState("Todas"),[sort,setSort]=useState("featured"),[maxPrice,setMaxPrice]=useState(""),[minRating,setMinRating]=useState(""),[maxDays,setMaxDays]=useState("");
 const [tab,setTab]=useState("products"),[limit,setLimit]=useState(12),[sidebar,setSidebar]=useState(false);
 const [coupon,setCoupon]=useState(""),[applied,setApplied]=useState<{code:string;percent:number}|null>(null),[chartMonth,setChartMonth]=useState("");
 const [heroIndex,setHeroIndex]=useState(0);
 const heroSlide=heroSlides[heroIndex];
 const changeHero=(step:number)=>setHeroIndex(i=>(i+step+heroSlides.length)%heroSlides.length);
 const [galleryIndex,setGalleryIndex]=useState(0);
 const [tier,setTier]=useState(0),[express,setExpress]=useState(false),[compare,setCompare]=useState<string[]>([]);
 const [selectedCover,setSelectedCover]=useState(0),[coverPage,setCoverPage]=useState(0);
 useEffect(()=>{if(modal?.type==="form"){setSelectedCover(0);setCoverPage(0)}},[modal]);
 const categories=useMemo(()=>{const list=publicRows.filter(x=>x.kind==="category").sort((a,b)=>numericId(a.id)-numericId(b.id)).map(x=>x.data.name as string);return list.length?list:fallbackCategories},[publicRows]);
 const [recommend,setRecommend]=useState({category:"Identidade visual",budget:"1000",days:"10"});
 const noticeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const toast=(s:string)=>{setNotice(s);if(noticeTimer.current)clearTimeout(noticeTimer.current);noticeTimer.current=setTimeout(()=>setNotice(""),3500)};
 const go=(p:string)=>{if(location.hash.slice(1)===p){setRoute(p);window.scrollTo(0,0)}else location.hash=p;setMobile(false);setSidebar(false);setModal(null);setTier(0);setExpress(false);setGalleryIndex(0)};
 async function refresh(){
  const [a,b]=await Promise.all([request(),fetch(apiPath()+"?view=me").then(r=>r.json() as Promise<any>)]);
  setPublicRows(a.records||[]);setMe(b.user||null);
  if(b.user){const r=await fetch(apiPath()+"?view=workspace");if(r.ok)setWs(await r.json());else setWs(null)}else setWs(null);
 }
 useEffect(()=>{
  const sync=()=>{setRoute(location.hash.slice(1)||"/");setLimit(12);window.scrollTo(0,0)};
  sync();window.addEventListener("hashchange",sync);
  const params=new URLSearchParams(location.search);
  const requestedProfile=isDemo()?demo.find(([r])=>r===params.get("perfil")):undefined;
  if(requestedProfile){
   setRole(requestedProfile[0]);setEmail(requestedProfile[1]);setPassword("Ofitral@2026");setModal({type:"login"});
   params.delete("perfil");
   history.replaceState(history.state,"",location.pathname+"?"+params.toString()+location.hash);
  }
  try{setCart(JSON.parse(localStorage.getItem("ofitral-cart")||"[]"))}catch{}
  refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false));
  return()=>window.removeEventListener("hashchange",sync);
 },[]);
 useEffect(()=>{localStorage.setItem("ofitral-cart",JSON.stringify(cart))},[cart]);
 const act=async(body:any,success="Operação concluída.")=>{
  setBusy(true);try{const v=await request(body);await refresh();setModal(null);toast(success);return v}catch(e:any){toast(e.message);return null}finally{setBusy(false)}
 };
 const loginOpen=()=>{setRole("comprador");setEmail(isDemo()?demo[0][1]:"");setPassword(isDemo()?"Ofitral@2026":"");setModal({type:"login"})};
 const selectDemoProfile=(profile:string)=>{
  const account=demo.find(([r])=>r===profile);
  if(!account)return;
  if(!isDemo()){
   const url=new URL("/",location.origin);
   url.searchParams.set("ambiente","demo");url.searchParams.set("perfil",profile);
   location.assign(url.toString());return;
  }
  setRole(account[0]);setEmail(account[1]);setPassword("Ofitral@2026");
 };
 const requireRole=(wanted?:string)=>{if(!me){loginOpen();return false}if(wanted&&me.role!==wanted){toast("Entre com o perfil "+roleNames[wanted]+".");return false}return true};
 const fav=async(id:string)=>{if(!requireRole())return;await act({action:"create",kind:"favorite",parentId:id},"Favoritos atualizados.")};
 const addCart=(id:string)=>{const base=id.split("~")[0];setCart([...cart.filter(x=>x.split("~")[0]!==base),id]);toast("Adicionado ao carrinho.")};
 const pros=useMemo(()=>publicRows.filter(x=>x.kind==="professional"),[publicRows]);
 const proName=(id:string)=>pros.find(x=>x.id===id)?.data.name||"Profissional";
 const path=route.split("?")[0],parts=path.split("/").filter(Boolean),query=new URLSearchParams(route.split("?")[1]||"").get("q")||"";
 const area=parts[0]==="area",module=parts[1]||"overview";
 const goCatalog=(kind="products",q="")=>{setFilter("Todas");setTab(kind);go("/catalog?type="+kind+(q?"&q="+encodeURIComponent(q):""))};
 useEffect(()=>{if(parts[0]==="catalog"){const p=new URLSearchParams(route.split("?")[1]||"");setTab(p.get("type")||"products");setSearch(p.get("q")||"")}},[route]);
 const selected=publicRows.find(x=>x.id===parts[1])||ws?.records.find(x=>x.id===parts[1]);
 const favoriteIds=new Set(ws?.records.filter(x=>x.kind==="favorite").map(x=>x.parentId)||[]);
 const filtered=useMemo(()=>{
  let list=publicRows.filter(x=>tab==="all"?["product","service","professional"].includes(x.kind):x.kind===(tab==="services"?"service":"product"));
  if(filter!=="Todas")list=list.filter(x=>x.data.category===filter);
  if(query)list=list.filter(x=>((x.data.title||x.data.name||"")+" "+x.data.category+" "+proName(x.ownerId)).toLowerCase().includes(query.toLowerCase()));
  if(maxPrice)list=list.filter(x=>x.kind==="professional"||x.data.price<=Number(maxPrice)*100);
  if(minRating)list=list.filter(x=>Number(x.data.rating)>=Number(minRating));
  if(maxDays&&tab==="services")list=list.filter(x=>x.data.days<=Number(maxDays));
  return list.sort((a,b)=>sort==="price"?a.data.price-b.data.price:sort==="rating"?Number(b.data.rating)-Number(a.data.rating):numericId(a.id)-numericId(b.id));
 },[publicRows,tab,filter,query,sort,maxPrice,minRating,maxDays,pros]);
 function ProductCard({item:x}:{item:Item}){
  const d=x.data;return <article className="product-card">
   <div className="product-image"><button className="image-link" onClick={()=>go("/item/"+x.id)} aria-label={"Abrir "+d.title}><img loading="lazy" src={imageFor(d)} alt={d.title}/></button>
    <span className="image-tag">{x.kind==="service"?"Serviço":"Produto digital"}</span>
    <button className={"heart "+(favoriteIds.has(x.id)?"selected":"")} onClick={()=>fav(x.id)} aria-label="Favoritar"><Heart size={18} fill={favoriteIds.has(x.id)?"currentColor":"none"}/></button>
   </div>
   <div className="product-body"><span className="eyebrow">{d.category}</span><button className="card-title" onClick={()=>go("/item/"+x.id)}>{d.title}</button>
   <button className="author" onClick={()=>go("/professional/"+x.ownerId)}><Avatar name={proName(x.ownerId)} i={numericId(x.ownerId)}/><span>{proName(x.ownerId)}</span></button>
   <div className="card-bottom"><strong>{money(d.price)}</strong><span className="rating"><Star size={15} fill="currentColor"/> {d.rating||"Novo"}</span></div></div>
  </article>
 }
 function ProCard({item:x}:{item:Item}){
  const d=x.data;return <article className="pro-card">
   <button className="pro-cover" onClick={()=>go("/professional/"+x.id)}><img loading="lazy" src={cover(d.cover)} alt={"Portfólio de "+d.name}/></button>
   <div className="pro-body"><Avatar name={d.name} i={numericId(x.id)} size={54}/><div className="pro-name"><button className="card-title" onClick={()=>go("/professional/"+x.id)}>{d.name}</button><span>{d.category}</span></div>
   <div className="pro-meta"><span className="rating"><Star size={15} fill="currentColor"/> {d.rating}</span><span>{d.completed} trabalhos</span></div>
   <button className="outline full" onClick={()=>go("/professional/"+x.id)}>Ver vitrine <ArrowRight size={16}/></button></div>
  </article>
 }
 const header=<header className="site-header"><div className="header-inner">
  <button className="brand-button" onClick={()=>go("/")} aria-label="Página inicial"><Brand/></button>
  <nav className={"main-nav "+(mobile?"open":"")}>
   <button className={path==="/"||parts[0]==="catalog"?"current":""} onClick={()=>goCatalog()}>Explorar</button>
   <button className={parts[0]==="professionals"?"current":""} onClick={()=>go("/professionals")}>Profissionais</button>
   <button className={parts[0]==="demands"?"current":""} onClick={()=>go("/demands")}>Demandas</button>
   <button className={parts[0]==="plans"?"current":""} onClick={()=>go("/plans")}>Planos</button>
  </nav>
  <div className="header-actions">
   <button className="icon-button cart-button" onClick={()=>go("/cart")} aria-label="Carrinho"><ShoppingBag size={22}/>{cart.length>0&&<b>{cart.length}</b>}</button>
   {me?<button className="account-button" onClick={()=>go("/area/overview")}><Avatar name={me.name} size={32}/><span>{roleNames[me.role]}</span><ChevronDown size={15}/></button>:<button className="primary" onClick={loginOpen}>Entrar <ArrowRight size={17}/></button>}
   <button className="icon-button mobile-toggle" onClick={()=>setMobile(!mobile)} aria-label="Menu">{mobile?<X/>:<Menu/>}</button>
  </div>
 </div></header>;
 const sectionHead=(k:string,t:string,action?:()=>void,label="Ver todos")=><div className="section-heading"><div><span className="eyebrow">{k}</span><h2>{t}</h2></div>{action&&<button className="text-button" onClick={action}>{label} <ArrowRight size={17}/></button>}</div>;
 const featured=publicRows.filter(x=>x.kind==="product"&&x.data.featured).sort((a,b)=>numericId(a.id)-numericId(b.id)).slice(0,4);
 function Home(){
  return <main className="home content">
   <section className="hero">
    <div className="hero-copy"><span className="hero-label"><Sparkles size={15}/> MARKETPLACE CRIATIVO <i></i> {String(heroIndex+1).padStart(2,"0")} / 04</span>
     <h1>Criação profissional para suas <em>próximas ideias.</em></h1>
     <p>Descubra produtos digitais e contrate talentos criativos para dar vida ao seu projeto.</p>
     <form className="hero-search" onSubmit={e=>{e.preventDefault();goCatalog("all",search)}}><Search size={21}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Busque produtos, serviços ou talentos" aria-label="Buscar no marketplace"/><button className="primary" type="submit">Buscar <ArrowRight size={16}/></button></form>
     <div className="hero-actions"><button onClick={()=>goCatalog("services")}>Explorar serviços <ArrowRight size={16}/></button><span></span><button onClick={()=>go("/professionals")}>Conhecer profissionais <ArrowRight size={16}/></button></div>
    </div>
    <div className="hero-art"><img className="hero-studio" src={heroSlide.src} alt={heroSlide.alt} fetchPriority={heroIndex===0?"high":"auto"}/>
     <div className="studio-caption"><span className="studio-index">O / {String(heroIndex+1).padStart(2,"0")}</span><span>{heroSlide.title} <small>{heroSlide.subtitle}</small></span>
      <div className="studio-controls"><button onClick={()=>changeHero(-1)} aria-label="Imagem anterior"><ChevronRight size={15} className="previous-arrow"/></button><button onClick={()=>changeHero(1)} aria-label="Próxima imagem"><ChevronRight size={15}/></button></div>
     </div>
    </div>
   </section>
   <section className="home-section categories-section">{sectionHead("EXPLORE POR ÁREA","Categorias criativas")}
    <div className="category-grid">{categories.map((c,i)=>{const Icon=categoryIcons[i%categoryIcons.length];return <button className="category-card" key={c} onClick={()=>{goCatalog();setFilter(c)}}><span className={"category-icon c"+i}><Icon size={24}/></span><span className="category-name">{c}</span><small className="category-number">{String(i+1).padStart(2,"0")}</small><ChevronRight size={15}/></button>})}</div>
   </section>
   <section className="home-section">{sectionHead("SELEÇÃO OFITRAL","Produtos em destaque",()=>goCatalog())}
    <div className="product-grid">{featured.map(x=><ProductCard key={x.id} item={x}/>)}</div>{!featured.length&&<Empty title="A vitrine está começando"><button className="primary" onClick={loginOpen}>Acessar minha conta</button><p>Profissionais podem cadastrar seus produtos após aprovação.</p></Empty>}
   </section>
   <section className="home-section">{sectionHead("CONTRATAÇÃO SOB DEMANDA","Serviços criativos",()=>goCatalog("services"))}
    <div className="product-grid">{publicRows.filter(x=>x.kind==="service").sort((a,b)=>numericId(a.id)-numericId(b.id)).slice(0,4).map(x=><ProductCard key={x.id} item={x}/>)}</div>
   </section>
   <section className="home-section">{sectionHead("PESSOAS E PORTFÓLIOS","Profissionais recomendados",()=>go("/professionals"))}
    <div className="product-grid">{[...pros].sort((a,b)=>numericId(a.id)-numericId(b.id)).slice(0,4).map(x=><ProCard key={x.id} item={x}/>)}</div>
   </section>
   <section className="callout"><div><span className="eyebrow">PROJETOS SOB MEDIDA</span><h2>Precisa de uma criação exclusiva?</h2><p>Publique sua demanda e compare propostas de profissionais.</p></div><button className="primary" onClick={()=>{if(requireRole("comprador"))setModal({type:"form",kind:"demand"})}}>Publicar demanda <Plus size={17}/></button></section>
   <section className="home-section">{sectionHead("DÚVIDAS FREQUENTES","Como funciona")}
    <div className="faq">{[["Como compro um produto digital?","Escolha um produto, adicione ao carrinho e finalize a compra. O download fica disponível na biblioteca após a conclusão."],["Como contrato um profissional?","Explore serviços ou publique uma demanda. Compare propostas e acompanhe as entregas no seu painel."],["Como acompanho meu pedido?","Ao finalizar um pedido, você pode acompanhar seu status em Minhas compras."],["Como funcionam as licenças?","Cada produto informa sua licença. As modalidades disponíveis são pessoal, comercial, estúdio e estendida."]].map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div>
   </section>
  </main>
 }
 function Catalog(){
  return <main className="content page-content">
   <div className="page-heading"><span className="eyebrow">CATÁLOGO OFITRAL</span><h1>Explore criações</h1><p>Encontre materiais prontos e serviços para seu próximo projeto.</p></div>
   <div className="catalog-bar"><div className="segmented">{[["all","Tudo"],["products","Produtos"],["services","Serviços"]].map(([v,l])=><button key={v} className={tab===v?"active":""} onClick={()=>{goCatalog(v,query);setLimit(12)}}>{l}</button>)}</div>
    <form className="search-field" onSubmit={e=>{e.preventDefault();goCatalog(tab,search)}}><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar no catálogo"/><button aria-label="Buscar"><ArrowRight size={17}/></button></form>
   </div>
   <div className="filter-panel"><SlidersHorizontal size={19}/><select value={filter} onChange={e=>{setFilter(e.target.value);setLimit(12)}} aria-label="Categoria"><option>Todas</option>{categories.map(x=><option key={x}>{x}</option>)}</select>
    <input type="number" min="0" placeholder="Preço máximo R$" value={maxPrice} onChange={e=>setMaxPrice(e.target.value)}/>
    <select value={minRating} onChange={e=>setMinRating(e.target.value)} aria-label="Avaliação mínima"><option value="">Avaliação</option><option value="4.5">4,5 ou mais</option><option value="4.9">4,9 ou mais</option></select>
    {tab==="services"&&<input type="number" min="1" placeholder="Prazo máximo (dias)" value={maxDays} onChange={e=>setMaxDays(e.target.value)}/>}
    <select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Ordenar"><option value="featured">Destaques</option><option value="price">Menor preço</option><option value="rating">Melhor avaliação</option></select>
    <button className="text-button" onClick={()=>{setFilter("Todas");setMaxPrice("");setMinRating("");setMaxDays("");setSort("featured");goCatalog(tab)}}>Limpar</button>
   </div>
   <p className="result-count">{filtered.length} resultados</p>
   {filtered.length?<div className="product-grid">{filtered.slice(0,limit).map(x=>x.kind==="professional"?<ProCard key={x.id} item={x}/>:<ProductCard key={x.id} item={x}/>)}</div>:<Empty/>}
   {filtered.length>limit&&<button className="outline load-more" onClick={()=>setLimit(limit+12)}>Carregar mais</button>}
  </main>
 }
 function Detail({x}:{x:Item}){
  const d=x.data;
  if(x.kind==="professional")return <main className="content page-content"><button className="back" onClick={()=>go("/professionals")}>← Profissionais</button>
   <div className="profile-hero"><img src={cover(d.cover)} alt="Portfólio"/><div><Avatar name={d.name} size={76} i={numericId(x.id)}/><span className="eyebrow">PROFISSIONAL</span><h1>{d.name}</h1><p>{d.bio}</p><div className="inline-meta"><span className="rating"><Star size={16} fill="currentColor"/> {d.rating}</span><span>{d.completed} trabalhos</span><span>{d.onTime}% no prazo</span><span>Resposta em {d.response}h</span></div>
   <div className="button-row"><button className="primary" onClick={()=>{if(requireRole("comprador"))setModal({type:"form",kind:"demand",preset:{category:d.category,title:"Projeto com "+d.name}})}}>Solicitar orçamento</button><button className="outline" onClick={()=>fav(x.id)}><Heart size={17}/> Favoritar</button></div></div>
   </div><section className="home-section">{sectionHead("VITRINE","Produtos e serviços")}<div className="product-grid">{publicRows.filter(y=>y.ownerId===x.id&&["product","service"].includes(y.kind)).slice(0,12).map(y=><ProductCard key={y.id} item={y}/>)}</div></section>
   <section className="home-section">{sectionHead("REPUTAÇÃO","Avaliações")}<div className="record-grid">{publicRows.filter(y=>y.kind==="review"&&y.otherId===x.id).slice(0,6).map(y=><div className="record-card" key={y.id}><span className="rating"><Star size={16}/> {y.data.rating}</span><p>{y.data.comment}</p>{y.data.reply&&<p>Resposta · {y.data.reply}</p>}</div>)}</div></section>
  </main>;
  return <main className="content page-content"><button className="back" onClick={()=>goCatalog(x.kind==="service"?"services":"products")}>← Voltar ao catálogo</button>
   <div className="detail-grid"><div><div className="detail-image"><img src={d.gallery?.[galleryIndex]?apiPath()+"?image="+d.gallery[galleryIndex]:imageFor(d)} alt={d.title}/></div>{d.gallery?.length>1&&<div className="gallery-strip">{d.gallery.map((id:string,i:number)=><button key={id} className={i===galleryIndex?"selected":""} onClick={()=>setGalleryIndex(i)} aria-label={"Ver imagem "+(i+1)}><img src={apiPath()+"?image="+id} alt=""/></button>)}</div>}</div><div className="detail-copy"><span className="eyebrow">{d.category}</span><h1>{d.title}</h1><span className="rating"><Star size={17} fill="currentColor"/> {d.rating}</span><p>{d.description}</p>
    <button className="author" onClick={()=>go("/professional/"+x.ownerId)}><Avatar name={proName(x.ownerId)} i={numericId(x.ownerId)} size={42}/>{proName(x.ownerId)} <ChevronRight size={16}/></button>
    <div className="price-block"><small>A partir de</small><strong>{money(x.kind==="service"?serviceOption(d,tier,express).price:d.price)}</strong>{x.kind==="service"&&<span><Clock size={15}/> {serviceOption(d,tier,express).days} dias</span>}</div>
    {x.kind==="service"&&<div className="form-stack"><label>Pacote<select value={tier} onChange={e=>setTier(Number(e.target.value))}>{packageNames.map((n,i)=><option key={n} value={i}>{n} · {money(serviceOption(d,i,false).price)}</option>)}</select></label><label className="check-label"><input type="checkbox" checked={express} onChange={e=>setExpress(e.target.checked)}/> Entrega expressa (+20%)</label><small>{serviceOption(d,tier,express).revisions} revisões incluídas</small></div>}
    <div className="button-row"><button className="primary" onClick={()=>addCart(x.kind==="service"?x.id+"~"+tier+"~"+(express?1:0):x.id)}><ShoppingBag size={18}/> Adicionar ao carrinho</button><button className="outline" onClick={()=>fav(x.id)}><Heart size={18}/> Favoritar</button></div>
    {x.kind==="service"?<p className="muted">Pacotes básico, intermediário e avançado disponíveis na contratação. Inclui até {d.revisions||2} revisões.</p>:<p className="muted"><LockKeyhole size={15}/> Download protegido após a compra.</p>}
   </div></div>
   {x.kind==="product"&&<section className="home-section">{sectionHead("USO DO MATERIAL","Modalidades de licença")}<div className="record-grid">{publicRows.filter(y=>y.kind==="license").map(y=><div className="record-card" key={y.id}><h3>{y.data.name}</h3><p>{y.data.terms}</p></div>)}</div></section>}
  </main>
 }
 function Professionals(){
  const matches=rankProfessionals(pros,publicRows,{category:recommend.category,budget:Number(recommend.budget)*100,days:Number(recommend.days)},ws?.records||[]);
  return <main className="content page-content"><div className="page-heading"><span className="eyebrow">TALENTOS</span><h1>Profissionais criativos</h1><p>Compare especialidades, reputação e disponibilidade.</p></div>
   <div className="recommend-panel"><div><Sparkles size={24}/><h3>Encontrar profissionais</h3><p>As sugestões consideram especialidade, orçamento, prazo dos serviços, disponibilidade, reputação e contratações anteriores.</p></div>
    <div className="filter-panel"><select value={recommend.category} onChange={e=>setRecommend({...recommend,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select><input type="number" min="1" value={recommend.budget} onChange={e=>setRecommend({...recommend,budget:e.target.value})} placeholder="Orçamento R$"/><input type="number" min="1" value={recommend.days} onChange={e=>setRecommend({...recommend,days:e.target.value})} placeholder="Prazo em dias"/></div>
   </div>
   {compare.length>0&&<section className="recommend-panel"><h3>Comparação de profissionais</h3><div className="record-grid">{matches.filter(m=>compare.includes(m.p.id)).map(m=><div className="record-card" key={m.p.id}><h3>{m.p.data.name}</h3><p>Compatibilidade {m.score}/100</p><p>Nota {m.p.data.rating} · {m.p.data.onTime}% no prazo</p><p>{m.affordable?"Dentro do orçamento":"Consultar orçamento"} · {m.timely?"Prazo compatível":"Consultar prazo"}</p></div>)}</div><button className="text-button" onClick={()=>setCompare([])}>Limpar comparação</button></section>}
   <p className="result-count">Ordenados por compatibilidade · orçamento de {money(Number(recommend.budget)*100)}</p>
   <div className="product-grid">{matches.slice(0,limit).map(({p,score,specialty,affordable,timely,history})=><div className="recommend-wrap" key={p.id}><ProCard item={p}/><button className="outline full" onClick={()=>setCompare(compare.includes(p.id)?compare.filter(id=>id!==p.id):compare.length<3?[...compare,p.id]:compare)}>{compare.includes(p.id)?"Remover da comparação":"Comparar profissional"}</button><small>Compatibilidade {score}/100 · {p.data.available?"Disponível":"Indisponível"} · {specialty?"Especialidade compatível":"Área relacionada"} · {affordable?"Dentro do orçamento":"Consultar orçamento"} · {timely?"Prazo compatível":"Consultar prazo"}{history>0&&" · Contratação anterior"}</small></div>)}</div>
   {limit<matches.length&&<button className="outline load-more" onClick={()=>setLimit(limit+12)}>Carregar mais</button>}
  </main>
 }
 function Demands(){const list=publicRows.filter(x=>x.kind==="demand");return <main className="content page-content"><div className="page-heading"><span className="eyebrow">OPORTUNIDADES</span><h1>Demandas abertas</h1><p>Projetos publicados por compradores da comunidade.</p></div>
  <button className="primary" onClick={()=>{if(requireRole("comprador"))setModal({type:"form",kind:"demand"})}}><Plus size={18}/> Publicar demanda</button>
  <div className="record-grid spaced">{list.slice(0,limit).map(x=><div className="record-card" key={x.id}><span className="eyebrow">{x.data.category}</span><h3>{x.data.title}</h3><p>{x.data.description}</p><div className="inline-meta"><strong>{money(x.data.budget)}</strong><span><Clock size={15}/> {x.data.days} dias</span></div>{(x.data.fileId||x.data.hasAttachment)&&<button className="outline" onClick={()=>{if(requireRole())window.location.href=apiPath()+"?attachment="+x.id}}>Baixar referência</button>}<button className="outline full" onClick={()=>{if(requireRole("profissional"))setModal({type:"form",kind:"proposal",parentId:x.id})}}>Enviar proposta</button></div>)}</div>
  {limit<list.length&&<button className="outline load-more" onClick={()=>setLimit(limit+12)}>Carregar mais</button>}
 </main>}
 function Plans(){return <main className="content page-content"><div className="page-heading"><span className="eyebrow">ASSINATURAS</span><h1>Planos para criar e contratar</h1><p>Compare benefícios e ative uma assinatura.</p></div>
  {["comprador","profissional"].map(a=><section className="home-section" key={a}>{sectionHead("PLANOS",a==="comprador"?"Para compradores":"Para profissionais")}<div className="record-grid">{publicRows.filter(x=>x.kind==="plan"&&x.data.audience===a).sort((a,b)=>a.data.price-b.data.price).map(x=><div className="plan-card" key={x.id}><Crown size={24}/><h3>{x.data.name}</h3><strong>{money(x.data.price)} <small>/ mês</small></strong><p>{x.data.downloads} downloads por mês</p>{a==="profissional"&&<p>Comissão de {x.data.commission}%</p>}<button className="primary full" onClick={()=>{if(requireRole(a))act({action:"subscribe",planId:x.id},"Plano ativado.")}}>Ativar plano</button></div>)}</div></section>)}
 </main>}
 function Cart(){
  const items=cart.flatMap(key=>{const [id,t,e]=key.split("~"),x=publicRows.find(r=>r.id===id);return x?[{...x,cartKey:key,data:t!==undefined?serviceOption(x.data,Number(t),e==="1"):x.data}]:[]});
  const total=items.reduce((s,x)=>s+Number(x.data.price),0),discount=applied?Math.round(total*applied.percent/100):0;
  return <main className="content page-content"><div className="page-heading"><span className="eyebrow">CHECKOUT</span><h1>Seu carrinho</h1><p>Itens agrupados por profissional no fechamento.</p></div>
   {items.length?<div className="cart-layout"><div className="cart-items">{items.map(x=><div className="cart-item" key={x.cartKey}><img src={cover(x.data.cover)} alt=""/><div><h3>{x.data.title}</h3><p>{proName(x.ownerId)} {x.data.packageName&&"· "+x.data.packageName} {x.data.express&&"· Expressa"}</p><strong>{money(x.data.price)}</strong></div><button className="icon-button" onClick={()=>setCart(cart.filter(id=>id!==x.cartKey))} aria-label="Remover"><X size={19}/></button></div>)}</div>
    <aside className="summary-card"><h3>Resumo da compra</h3><p>Subtotal <b>{money(total)}</b></p><div className="coupon"><input value={coupon} onChange={e=>setCoupon(e.target.value)} placeholder="Cupom"/><button className="outline" onClick={async()=>{try{const c=await request({action:"quoteCoupon",code:coupon});setApplied(c);toast("Cupom aplicado.")}catch(e:any){setApplied(null);toast(e.message)}}}>Aplicar</button></div>
    <p>Desconto <b>{money(discount)}</b></p><p className="total">Total <b>{money(total-discount)}</b></p>
    <button disabled={busy} className="primary full" onClick={async()=>{if(!requireRole("comprador"))return;let v=await act({action:"checkout",ids:cart,key:crypto.randomUUID(),coupon:applied?.code||""},"Compra concluída.");if(v){setCart([]);go("/area/purchases")}}}>Finalizar pagamento</button></aside>
   </div>:<Empty title="Seu carrinho está vazio"><button className="primary" onClick={()=>goCatalog()}>Explorar produtos</button></Empty>}
  </main>
 }
 function Dashboard(){
  if(!me||!ws)return <main className="content page-content"><Empty title="Entre para acessar seu painel"><button className="primary" onClick={loginOpen}>Entrar</button></Empty></main>;
  const nav=modules[me.role]||[],label=nav.find(n=>n[1]===module)?.[0]||"Visão geral";
  const all=ws.records,orders=all.filter(x=>x.kind==="order"),completed=orders.filter(x=>x.status==="concluido"),active=orders.filter(x=>["em_producao","aguardando_aprovacao","aguardando_informacoes","revisao"].includes(x.status));
  const disputed=all.filter(x=>x.kind==="dispute"&&x.status==="aberta");
  const total=completed.reduce((s,x)=>s+Number(x.data.amount||0)-Number(x.data.refunded||0),0);
  const balance=(bucket:string)=>ws.ledger.filter(x=>x.bucket===bucket).reduce((s,x)=>s+Number(x.amount),0);
  const stats=me.role==="profissional"?[
   ["Saldo disponível",money(balance("disponivel")),"wallet",Wallet],["Pedidos em andamento",String(active.length),"order",BriefcaseBusiness],["Saldo pendente",money(balance("pendente")),"wallet",Clock],["Avaliações",String(all.filter(x=>x.kind==="review").length),"review",Star]
  ]:me.role==="mediador"?[
   ["Disputas abertas",String(disputed.length),"dispute",Scale],["Resolvidas",String(all.filter(x=>x.kind==="dispute"&&x.status==="resolvida").length),"dispute",CheckCircle2],["Pedidos relacionados",String(orders.length),"order",ShoppingBag]
  ]:me.role==="admin"?[
   ["Volume de vendas",money(total),"order",CircleDollarSign],["Pedidos",String(orders.length),"order",ShoppingBag],["Profissionais",String(all.filter(x=>x.kind==="professional").length),"professional",Users],["Disputas abertas",String(disputed.length),"dispute",Scale],
   ["Comissões",money(completed.reduce((s,x)=>s+Number(x.data.commission||0),0)),"performance",Wallet],
   ["Receita recorrente mensal",money(all.filter(x=>x.kind==="subscription"&&x.status==="ativa").reduce((s,x)=>s+Number(x.data.price||0),0)),"subscription",Crown],
   ["Ticket médio",money(completed.length?Math.round(total/completed.length):0),"order",CreditCard],
   ["Reembolsos",money(orders.reduce((s,x)=>s+Number(x.data.refunded||0),0)),"dispute",Scale]
  ]:[["Compras",String(orders.length),"purchases",ShoppingBag],["Em andamento",String(active.length),"contracts",BriefcaseBusiness],["Demandas",String(all.filter(x=>x.kind==="demand").length),"demand",ClipboardList],["Favoritos",String(all.filter(x=>x.kind==="favorite").length),"favorite",Heart]];
  const kind=moduleKind[module]||module;
  let list=all.filter(x=>x.kind===kind);
  if(module==="purchases")list=orders.filter(x=>!x.data.items||x.data.items.some((i:any)=>i.kind==="product"));
  if(module==="contracts")list=orders.filter(x=>x.data.items?.some((i:any)=>i.kind==="service")||x.id.startsWith("order-")&&x.status!=="concluido");
  if(module==="users")list=(ws.users||[]).map(u=>({id:u.id,kind:"user",ownerId:u.id,otherId:null,parentId:null,status:u.active?"ativo":"suspenso",data:{title:u.name,email:u.email,role:u.role},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}));
  if(module==="agenda")list=active;
  if(module==="library")list=completed.filter(x=>!x.data.items||x.data.items.some((i:any)=>i.kind==="product"));
  if(module==="performance")list=chartMonth?orders.filter(x=>x.createdAt.slice(0,7)===chartMonth):completed;
  const allowed=nav.some(n=>n[1]===module);
  const openRecord=(x:Item)=>setModal({type:"record",item:x});
  const createKind=module==="product"?"product":module==="service"?"service":module==="demand"&&me.role==="comprador"?"demand":"";
  const months=Array.from({length:12},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-11+i);return {key:d.toISOString().slice(0,7),label:d.toLocaleDateString("pt-BR",{month:"short"}).replace(".","")}});
  const monthly=months.map(m=>({...m,value:completed.filter(x=>x.createdAt.slice(0,7)===m.key).reduce((s,x)=>s+Number(x.data.amount||0)-Number(x.data.refunded||0),0)}));
  const peak=Math.max(1,...monthly.map(m=>m.value));
  function exportCsv(){
   const rows=module==="wallet"?[["Lançamento","Usuário","Pedido","Saldo","Centavos","Data"],...ws!.ledger.map(l=>[l.id,l.user_id,l.order_id,l.bucket,String(l.amount),l.created_at])]:module==="audit"?[["Ação","Ator","Registro","Data"],...ws!.audit.map(a=>[a.action,a.actor,a.target,a.created_at])]:[["Pedido","Status","Valor (centavos)","Data"],...orders.map(x=>[x.id,x.status,String(x.data.amount||0),x.createdAt])];
   const blob=new Blob(["\ufeff"+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(";")).join("\n")],{type:"text/csv;charset=utf-8"});
   const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="ofitral-relatorio.csv";a.click();URL.revokeObjectURL(url);
  }
  return <main className="dashboard-shell">
   <aside className={"dashboard-sidebar "+(sidebar?"open":"")}>
    <div className="side-profile"><Avatar name={me.name} size={44}/><div><strong>{me.name}</strong><small>{roleNames[me.role]}</small></div></div>
    <nav>{nav.map(([name,id,Icon])=><button key={id} className={module===id?"active":""} onClick={()=>go("/area/"+id)}><Icon size={19}/>{name}</button>)}</nav>
    <button className="signout" onClick={async()=>{let v=await act({action:"logout"},"Sessão encerrada.");if(v)go("/")}}><LogOut size={18}/> Sair da conta</button>
   </aside>
   {sidebar&&<button className="side-scrim" aria-label="Fechar menu" onClick={()=>setSidebar(false)}/>}
   <div className="dashboard-main">
    <div className="dash-top"><button className="outline side-toggle" onClick={()=>setSidebar(!sidebar)}><Menu size={18}/> Módulos</button><span>Área do {roleNames[me.role].toLowerCase()}</span></div>
    {!allowed?<Empty title="Módulo indisponível para este perfil"/>:module==="overview"?<>
     <div className="page-heading dashboard-welcome"><div><span className="eyebrow">PAINEL {roleNames[me.role].toUpperCase()}</span><h1>Olá, {me.name.split(" ")[0]}</h1><p>Acompanhe sua atividade no Ofitral.</p></div><div className="welcome-mark" aria-hidden="true"><img src="/brand.svg" alt=""/></div></div>
     <div className="stat-grid">{stats.map(([name,value,target,Icon]:any)=><button className="stat-card" key={name} onClick={()=>go("/area/"+(target==="order"&&me.role==="comprador"?"purchases":target))}><span className="stat-icon"><Icon size={23}/></span><span className="stat-label">{name}</span><strong>{value}</strong><span className="stat-link">Ver detalhes <ArrowRight size={15}/></span></button>)}</div>
     <div className="chart-card"><div className="section-heading"><div><span className="eyebrow">ATIVIDADE</span><h2>Valores concluídos</h2></div><BarChart3 size={22}/></div>
      <div className="chart-bars">{monthly.map(m=><button key={m.key} onClick={()=>{setChartMonth(m.key);go("/area/performance")}} title={m.label+" "+money(m.value)}><span className="bar-track"><i style={{height:Math.max(3,m.value/peak*100)+"%"}}/></span><small>{m.label}</small></button>)}</div>
     </div>
     <div className="section-heading"><div><span className="eyebrow">ACOMPANHAMENTO</span><h2>Pedidos recentes</h2></div><button className="text-button" onClick={()=>go("/area/"+(me.role==="comprador"?"purchases":"order"))}>Ver pedidos <ArrowRight size={16}/></button></div>
     <div className="record-grid">{orders.slice(0,6).map(x=><RecordCard key={x.id} x={x} onOpen={()=>openRecord(x)}/>)}</div>
    </>:<>
     <div className="page-heading"><span className="eyebrow">PAINEL {roleNames[me.role].toUpperCase()}</span><h1>{label}</h1><p>Consulte e acompanhe os registros deste módulo.</p></div>
     <div className="button-row module-actions">
      {createKind&&<button className="primary" onClick={()=>setModal({type:"form",kind:createKind})}><Plus size={18}/> Criar {createKind==="demand"?"demanda":createKind==="product"?"produto":"serviço"}</button>}
      {me.role==="admin"&&["category","coupon"].includes(module)&&<button className="primary" onClick={()=>setModal({type:"form",kind:"adminRecord",preset:{recordKind:module}})}><Plus size={18}/> Criar {module==="category"?"categoria":"cupom"}</button>}
      {module==="profile"&&<button className="primary" onClick={()=>setModal({type:"form",kind:"edit",item:all.find(x=>x.kind==="professional")})}><Pencil size={17}/> Editar vitrine</button>}
      {module==="wallet"&&me.role==="profissional"&&<button className="primary" onClick={()=>setModal({type:"form",kind:"withdraw"})}><Wallet size={18}/> Solicitar saque</button>}
      {module==="subscription"&&<button className="primary" onClick={()=>go("/plans")}><Crown size={18}/> Comparar planos</button>}
      {["performance","wallet","audit"].includes(module)&&<button className="outline" onClick={exportCsv}><Download size={17}/> Exportar pedidos CSV</button>}
      {module==="settings"&&<button className="outline" onClick={async()=>{let v=await act({action:"logout"},"Sessão encerrada.");if(v)go("/")}}><LogOut size={17}/> Encerrar sessão</button>}
     </div>
     {module==="wallet"?<><div className="stat-grid">{["disponivel","pendente","bloqueado"].map(b=><div className="stat-card" key={b}><Wallet size={22}/><span>{b}</span><strong>{money(balance(b))}</strong></div>)}</div><div className="record-grid">{ws.ledger.slice(0,60).map((l:any)=><div className="record-card" key={l.id}><span className="eyebrow">{l.bucket}</span><h3>{money(l.amount)}</h3><small>{date(l.created_at)} · {l.order_id}</small></div>)}</div></>:
     module==="audit"?<div className="record-grid">{ws.audit.map((a:any)=><div className="record-card" key={a.id}><ShieldCheck size={20}/><h3>{a.action}</h3><p>{a.actor} · {a.target}</p><small>{date(a.created_at)}</small></div>)}</div>:
     module==="settings"?<div className="record-card"><h3>{me.name}</h3><p>{me.email}</p><Badge status="ativo"/><button className="outline" onClick={()=>setModal({type:"password"})}>Alterar senha</button></div>:
     list.length?<><p className="result-count">{list.length} registros {chartMonth&&module==="performance"&&"· "+chartMonth}</p><div className="record-grid">{list.slice(0,limit).map(x=><RecordCard key={x.id} x={x} onOpen={()=>openRecord(x)}/>)}</div>{list.length>limit&&<button className="outline load-more" onClick={()=>setLimit(limit+12)}>Carregar mais</button>}</>:<Empty/>}
    </>}
   </div>
  </main>
 }
 function RecordCard({x,onOpen}:{x:Item;onOpen:()=>void}){
  const d=x.data,Icon=({order:ShoppingBag,product:Package,service:BriefcaseBusiness,demand:ClipboardList,proposal:FileCheck,dispute:Scale,message:MessageCircle,review:Star,professional:Users,subscription:Crown,favorite:Heart,checkout:CreditCard} as Record<string,any>)[x.kind]||FileText;
  return <button className="record-card interactive" onClick={onOpen}>
   <div className="record-top"><span className="record-icon"><Icon size={21}/></span><Badge status={x.status}/></div>
   {["product","service","order","professional"].includes(x.kind)&&d.cover!==undefined&&<img className="record-cover" src={cover(d.cover)} alt=""/>}
   <h3>{d.title||d.name||d.text||d.comment||({review:"Avaliação",dispute:"Disputa",message:"Mensagem"} as any)[x.kind]||x.kind}</h3>
   {d.category&&<span className="eyebrow">{d.category}</span>}
   {d.description&&<p>{d.description}</p>}
   <div className="record-foot"><span>{d.amount!==undefined?money(d.amount):d.price!==undefined?money(d.price):d.budget!==undefined?money(d.budget):date(x.createdAt)}</span><ChevronRight size={18}/></div>
  </button>
 }
 const uploadFile=async(file:File,orderId?:string,purpose?:string)=>{
  const form=new FormData();form.append("file",file);if(orderId)form.append("orderId",orderId);if(purpose)form.append("purpose",purpose);
  const r=await fetch(apiPath(),{method:"POST",body:form}),v:any=await r.json();if(!r.ok)throw new Error(v.error);return v.fileId as string;
 };
 async function submitForm(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const fd=new FormData(e.currentTarget),v=Object.fromEntries(fd.entries()) as Record<string,any>;
  const kind=modal.kind;setBusy(true);
  try{
   let fileId:string|undefined;const gallery:string[]=[];let referenceId:string|undefined;
   if(v.file instanceof File&&v.file.size)fileId=await uploadFile(v.file,kind==="deliver"?modal.item.id:["dispute","message"].includes(kind)?modal.parentId:undefined);
   for(const file of fd.getAll("gallery").filter((f):f is File=>f instanceof File&&f.size>0).slice(0,5))gallery.push(await uploadFile(file,undefined,"gallery"));
   if(v.reference instanceof File&&v.reference.size)referenceId=await uploadFile(v.reference,undefined,"reference");
   if(kind==="register"){
    const result=await request({action:"register",name:v.name,email:v.email,password:v.password,role:v.role,category:v.category});
    setEmail(v.email);setPassword(v.password);setModal({type:"login"});toast("Cadastro criado. Entre para continuar.");return;
   }
   let body:any;
   if(kind==="edit")body={action:"edit",id:modal.item.id,data:{title:v.title||modal.item.data.title,description:v.description,price:Math.round(Number(v.price||0)*100),days:Number(v.days||7),category:v.category,available:v.available==="on",fileId,gallery}};
   else if(kind==="cancelItem")body={action:"cancelItem",id:modal.item.id,itemId:modal.preset.itemId};
   else if(kind==="reviewReply"||kind==="reviewReport")body={action:"reviewAction",id:modal.item.id,mode:kind==="reviewReply"?"reply":"report",text:v.description};
   else if(kind==="adminRecord")body={action:"adminRecord",kind:modal.item?.kind||modal.preset?.recordKind,id:modal.item?.id,data:{name:v.name,percent:Number(v.percent),subcategories:v.subcategories,description:v.description}};
   else if(kind==="counter")body={action:"transition",id:modal.item.id,status:"contraproposta",price:Math.round(Number(v.price)*100),note:v.description};
   else if(kind==="withdraw")body={action:"withdraw",amount:Math.round(Number(v.price)*100)};
   else if(kind==="deliver")body={action:"transition",id:modal.item.id,status:"aguardando_aprovacao",fileId,note:v.description};
   else if(kind==="message")body={action:"create",kind,parentId:modal.parentId,data:{text:v.description,fileId}};
   else if(kind==="review")body={action:"create",kind,parentId:modal.parentId,data:{rating:Number(v.rating),comment:v.description}};
   else if(kind==="dispute")body={action:"create",kind,parentId:modal.parentId,data:{reason:v.description,evidence:v.evidence,fileId}};
   else if(kind==="resolve")body={action:"resolve",id:modal.item.id,refund:Math.round(Number(v.price||0)*100),decision:v.description};
   else body={action:"create",kind,parentId:modal.parentId,data:{title:v.title,description:v.description,category:v.category,price:Math.round(Number(v.price||0)*100),budget:Math.round(Number(v.price||0)*100),days:Number(v.days||7),cover:Number(v.cover||0),fileId,license:v.license,gallery,referenceId}};
   await act(body);
  }catch(e:any){toast(e.message)}finally{setBusy(false)}
 }
 async function downloadOrder(x:Item,fileId?:string,itemId?:string){
  setBusy(true);try{const r=await request({action:"ticket",id:x.id,fileId,itemId});window.location.href=r.url}catch(e:any){toast(e.message)}finally{setBusy(false)}
 }
 function RecordDetail({x}:{x:Item}){
  const d=x.data,pro=me?.id===x.ownerId,buyer=me?.id===x.otherId;
  const transition=(status:string)=>act({action:"transition",id:x.id,status});
  const related=ws?.records.filter(r=>r.parentId===x.id&&r.kind==="message")||[];
  const buttons:React.ReactNode[]=[];
  if(x.kind==="order"){
   if(buyer&&Array.isArray(d.items)&&d.items.length&&!["em_disputa","reembolsado"].includes(x.status))for(const item of d.items.filter((i:any)=>!i.cancelled)){
    buttons.push(<div key={item.id} className="item-actions">{x.status==="concluido"&&item.kind==="product"&&<button className="outline" onClick={()=>downloadOrder(x,item.fileId||undefined,item.id)}><Download size={16}/> {item.title}</button>}
     <button className="outline" onClick={()=>setModal({type:"form",kind:"cancelItem",item:x,preset:{itemId:item.id,title:item.title}})}>Cancelar {item.title}</button></div>);
   }
   if(pro&&x.status==="aguardando_informacoes")buttons.push(<button key="start" className="primary" onClick={()=>transition("em_producao")}>Iniciar produção</button>);
   if(pro&&["em_producao","revisao"].includes(x.status))buttons.push(<button key="deliver" className="primary" onClick={()=>setModal({type:"form",kind:"deliver",item:x})}><Upload size={17}/> Enviar entrega</button>);
   if(buyer&&x.status==="aguardando_aprovacao")buttons.push(<button key="approve" className="primary" onClick={()=>transition("concluido")}><Check size={17}/> Aprovar entrega</button>,<button key="revision" className="outline" onClick={()=>transition("revisao")}>Solicitar revisão</button>);
   if(buyer&&x.status==="concluido"){
    if(!d.items?.length)buttons.push(<button key="download" className="primary" onClick={()=>downloadOrder(x)}><Download size={17}/> Baixar arquivo</button>);
    buttons.push(<button key="review" className="outline" onClick={()=>setModal({type:"form",kind:"review",parentId:x.id})}><Star size={17}/> Avaliar</button>);
   }
   if(buyer&&["em_producao","aguardando_aprovacao","concluido","revisao"].includes(x.status))buttons.push(<button key="dispute" className="outline" onClick={()=>setModal({type:"form",kind:"dispute",parentId:x.id})}>Abrir disputa</button>);
   if(pro||buyer)buttons.push(<button key="message" className="outline" onClick={()=>setModal({type:"form",kind:"message",parentId:x.id})}><MessageCircle size={17}/> Enviar mensagem</button>);
  }
  if(x.kind==="proposal"&&((me?.role==="comprador"&&x.otherId===me.id&&x.status==="enviada")||(me?.role==="profissional"&&x.ownerId===me.id&&x.status==="contraproposta"))){
   for(const [s,l] of [["aceita","Aceitar proposta"],["recusada","Recusar"]])buttons.push(<button key={s} className={s==="aceita"?"primary":"outline"} onClick={()=>transition(s)}>{l}</button>);
   if(me.role==="comprador")buttons.push(<button key="counter" className="outline" onClick={()=>setModal({type:"form",kind:"counter",item:x})}>Enviar contraproposta</button>);
  }
  if(x.kind==="demand"&&x.ownerId===me?.id&&x.status==="aberta")buttons.push(<button key="close" className="outline" onClick={()=>act({action:"closeDemand",id:x.id})}>Encerrar demanda</button>);
  if(x.kind==="demand"&&me?.role==="profissional"&&x.status==="aberta")buttons.push(<button key="proposal" className="primary" onClick={()=>setModal({type:"form",kind:"proposal",parentId:x.id})}>Enviar proposta</button>);
  if(x.kind==="report"&&me?.role==="admin"&&x.status==="aberta")buttons.push(<button key="resolveReport" className="primary" onClick={()=>act({action:"admin",id:x.id,status:"resolvida"})}>Marcar como resolvida</button>);
  if(x.kind==="notification"&&x.ownerId===me?.id){
   buttons.push(<button key="read" className="primary" onClick={async()=>{const result=await act({action:"readNotification",id:x.id});if(result){const target=ws?.records.find(r=>r.id===d.targetId);if(target)setModal({type:"record",item:target})}}}>Abrir notificação</button>);
  }
  if(x.kind==="review"&&me?.role==="profissional"&&x.otherId===me.id)buttons.push(<button key="reply" className="outline" onClick={()=>setModal({type:"form",kind:"reviewReply",item:x})}>Responder avaliação</button>);
  if(x.kind==="review"&&["comprador","profissional"].includes(me?.role||""))buttons.push(<button key="report" className="outline" onClick={()=>setModal({type:"form",kind:"reviewReport",item:x})}>Denunciar avaliação</button>);
  if(x.kind==="dispute"&&x.status==="aberta"&&["mediador","admin"].includes(me?.role||""))buttons.push(<button key="resolve" className="primary" onClick={()=>setModal({type:"form",kind:"resolve",item:x})}>Registrar decisão</button>);
  if(["product","service","demand","professional"].includes(x.kind)&&x.ownerId===me?.id)buttons.push(<button key="edit" className="outline" onClick={()=>setModal({type:"form",kind:"edit",item:x})}><Pencil size={17}/> Editar</button>);
  if(me?.role==="admin"&&["professional","product","service","review"].includes(x.kind)){
   let s=x.status==="pendente"?"ativo":x.status==="suspenso"||x.status==="oculta"?"ativo":x.kind==="review"?"oculta":"suspenso";
   buttons.push(<button key="moderate" className="outline" onClick={()=>act({action:"admin",id:x.id,status:s})}>{s==="ativo"?"Aprovar / ativar":"Suspender"}</button>);
  }
  if(me?.role==="admin"&&x.kind==="user"&&x.id!==me.id&&["comprador","mediador"].includes(d.role))buttons.push(<button key="role" className="outline" onClick={()=>act({action:"adminUser",id:x.id,role:d.role==="comprador"?"mediador":"comprador"},"Perfil atualizado.")}>{d.role==="comprador"?"Definir como mediador":"Definir como comprador"}</button>);
  if(me?.role==="admin"&&x.kind==="user"&&x.id!==me.id)buttons.push(<button key="user" className="outline" onClick={()=>act({action:"adminUser",id:x.id,active:x.status!=="ativo"})}>{x.status==="ativo"?"Suspender acesso":"Reativar acesso"}</button>);
  if(me?.role==="admin"&&["category","coupon","platform"].includes(x.kind))buttons.push(<button key="adminedit" className="outline" onClick={()=>setModal({type:"form",kind:"adminRecord",item:x})}><Pencil size={17}/> Editar</button>);
  if(x.kind==="subscription"&&me?.role==="admin")buttons.push(<button key="substate" className="outline" onClick={()=>act({action:"subscriptionState",id:x.id,active:x.status!=="ativa"})}>{x.status==="ativa"?"Suspender assinatura":"Reativar assinatura"}</button>);
  if(x.kind==="subscription"&&x.status==="ativa"&&x.ownerId===me?.id)buttons.push(<button key="cancel" className="outline" onClick={()=>act({action:"cancelSubscription",id:x.id})}>Cancelar assinatura</button>);
  if(x.kind==="favorite"&&x.parentId)buttons.push(<button key="open" className="outline" onClick={()=>{const t=publicRows.find(a=>a.id===x.parentId);if(t)go("/"+(t.kind==="professional"?"professional":"item")+"/"+t.id)}}>Abrir favorito</button>);
  return <><div className="modal-heading"><span className="eyebrow">DETALHES DO REGISTRO</span><h2>{d.title||d.name||statusNames[x.status]||x.kind}</h2><Badge status={x.status}/></div>
   {d.cover!==undefined&&<img className="modal-cover" src={cover(d.cover)} alt=""/>}
   {d.description&&<p>{d.description}</p>}{d.reason&&<p>{d.reason}</p>}{d.text&&<p>{d.text}</p>}{d.comment&&<p>{d.comment}</p>}{d.reply&&<p>Resposta do profissional · {d.reply}</p>}
   {d.amount!==undefined&&<p className="detail-value">{money(d.amount)}</p>}{d.price!==undefined&&<p>{money(d.price)}</p>}
   {d.history&&<div className="timeline"><h3>Histórico</h3>{d.history.map((h:any,i:number)=><div key={i}><i></i><span>{statusNames[h.action]||h.action}<small>{date(h.at)} {h.note||""}</small></span></div>)}</div>}
   {d.fileId&&["message","dispute"].includes(x.kind)&&<a className="outline" href={apiPath()+"?attachment="+x.id}>Baixar anexo privado</a>}
   {d.deliveries?.length>0&&buyer&&x.status==="concluido"&&d.deliveries.map((f:string)=><button key={f} className="outline" onClick={()=>downloadOrder(x,f)}>Baixar entrega</button>)}
   {x.kind==="demand"&&ws&&<div className="timeline"><h3>Propostas recebidas</h3>{ws.records.filter(r=>r.kind==="proposal"&&r.parentId===x.id).map(r=><button key={r.id} className="outline" onClick={()=>setModal({type:"record",item:r})}>{proName(r.ownerId)} · {money(r.data.counterPrice??r.data.price)} · {r.data.days} dias</button>)}</div>}
   {related.length>0&&<div className="timeline"><h3>Mensagens</h3>{related.map(r=><div key={r.id}><i></i><span>{r.data.text}<small>{date(r.createdAt)}</small>{r.data.fileId&&<a href={apiPath()+"?attachment="+r.id}>Baixar anexo</a>}</span></div>)}</div>}
   <div className="button-row">{buttons}</div></>
 }
 const formTitles:Record<string,string>={product:"Cadastrar produto digital",service:"Cadastrar serviço",demand:"Publicar demanda",proposal:"Enviar proposta",message:"Enviar mensagem",review:"Avaliar contratação",dispute:"Abrir disputa",resolve:"Resolver disputa",withdraw:"Solicitar saque",edit:"Editar registro",deliver:"Enviar entrega",counter:"Enviar contraproposta",adminRecord:"Gerenciar registro",reviewReply:"Responder avaliação",reviewReport:"Denunciar avaliação",cancelItem:"Cancelar item"};
 function renderForm(){
  const k=modal.kind,x:Item|undefined=modal.item,d=x?.data||modal.preset||{},edit=k==="edit",kind=edit?x?.kind:k;
  const adminKind=x?.kind||d.recordKind;
  const priceLabel=kind==="demand"?"Orçamento (R$)":k==="withdraw"?"Valor do saque (R$)":k==="resolve"?"Reembolso (R$)":"Valor (R$)";
  const hasTitle=["product","service","demand"].includes(kind||"");
  const hasPrice=["product","service","demand","proposal","withdraw","resolve","counter"].includes(kind||"")||edit&&["product","service","demand"].includes(kind||"");
  const hasCategory=["product","service","demand","professional"].includes(kind||"");
  const hasDays=["service","demand","proposal"].includes(kind||"");
  return <><div className="modal-heading"><span className="eyebrow">OFITRAL</span><h2>{formTitles[k]}</h2></div>
   <form className="form-stack" onSubmit={submitForm}>
    {k==="cancelItem"&&<p>Confirmar cancelamento e estorno de {modal.preset?.title}?</p>}\n    {k==="adminRecord"&&<><label>Nome<input name="name" required defaultValue={d.name||""}/></label>
    {adminKind==="category"&&<label>Subcategorias separadas por vírgula<input name="subcategories" defaultValue={(d.subcategories||[]).join(", ")}/></label>}
    {["coupon","platform"].includes(adminKind)&&<label>{adminKind==="coupon"?"Desconto (%)":"Comissão (%)"}<input type="number" name="percent" min="0" max="100" required defaultValue={d.percent??d.commission??10}/></label>}
    {adminKind==="platform"&&<label>Descrição<textarea name="description" defaultValue={d.description||""}/></label>}</>}
    {hasTitle&&<label>Título<input name="title" required maxLength={120} defaultValue={d.title||""}/></label>}
    {hasCategory&&<label>Categoria<select name="category" defaultValue={d.category||categories[0]}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>}
    {hasPrice&&<label>{priceLabel}<input name="price" type="number" min="0" step=".01" required defaultValue={edit?(d.price??d.budget??0)/100:0}/></label>}
    {hasDays&&<label>Prazo em dias<input name="days" type="number" min="1" max="365" required defaultValue={d.days||7}/></label>}
    {!["withdraw","adminRecord","cancelItem"].includes(k)&&<label>{k==="message"?"Mensagem":k==="review"?"Comentário":k==="dispute"?"Motivo":k==="resolve"?"Decisão":"Descrição"}<textarea name="description" required rows={4} defaultValue={d.description||d.bio||""} maxLength={2000}/></label>}
    {k==="review"&&<label>Nota<select name="rating">{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label>}
    {kind==="demand"&&!edit&&<label>Arquivo de referência (opcional)<input type="file" name="reference" accept=".pdf,.zip,.png,.jpg,.jpeg,.webp,.txt"/></label>}
    {["product","service"].includes(kind||"")&&<label>Galeria de imagens (até 5)<input type="file" name="gallery" multiple accept=".png,.jpg,.jpeg,.webp"/></label>}
    {["message","dispute"].includes(k)&&<label>Anexo privado (opcional)<input type="file" name="file" accept=".pdf,.zip,.svg,.png,.jpg,.jpeg,.webp,.txt"/></label>}
    {k==="dispute"&&<label>Evidências ou observações<textarea name="evidence" rows={2}/></label>}
    {kind==="product"&&<><label>Licença<select name="license" defaultValue={d.license||"license-1"}>{publicRows.filter(r=>r.kind==="license").map(r=><option key={r.id} value={r.id}>{r.data.name}</option>)}</select></label>
    <label>Arquivo do produto<input type="file" name="file" required={!isDemo()&&!edit} accept=".pdf,.zip,.svg,.png,.jpg,.jpeg,.webp,.txt"/></label></>}
    {["product","service"].includes(kind||"")&&!edit&&<div className="cover-picker"><span>Escolha uma capa</span><input type="hidden" name="cover" value={selectedCover}/><div className="cover-options">{Array.from({length:12},(_,i)=>coverPage*12+i).filter(i=>i<45).map(i=><button type="button" key={i} className={selectedCover===i?"selected":""} aria-label={"Selecionar capa "+(i+1)} aria-pressed={selectedCover===i} onClick={()=>setSelectedCover(i)}><img src={cover(i)} alt=""/></button>)}</div><div className="button-row"><button type="button" className="outline" disabled={coverPage===0} onClick={()=>setCoverPage(coverPage-1)}>Anterior</button><button type="button" className="outline" disabled={coverPage===3} onClick={()=>setCoverPage(coverPage+1)}>Mais capas</button></div></div>}
    {k==="deliver"&&<label>Arquivo privado da entrega<input type="file" name="file" required accept=".pdf,.zip,.svg,.png,.jpg,.jpeg,.webp,.txt"/></label>}
    {kind==="professional"&&<label className="check-label"><input type="checkbox" name="available" defaultChecked={d.available}/> Disponível para trabalhos</label>}
    <button className="primary full" disabled={busy} type="submit">{busy?"Salvando…":"Confirmar"} <Check size={17}/></button>
   </form></>
 }
 async function submitLogin(e:React.FormEvent){e.preventDefault();setBusy(true);try{const v=await request({action:"login",email,password});await refresh();setModal(null);go("/area/overview");toast("Bem-vindo ao Ofitral.")}catch(e:any){toast(e.message)}finally{setBusy(false)}}
 async function submitRegister(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();let fd=new FormData(e.currentTarget);setBusy(true);
  try{await request({action:"register",name:fd.get("name"),email:fd.get("email"),password:fd.get("password"),role:fd.get("role"),category:fd.get("category")});setEmail(String(fd.get("email")));setPassword(String(fd.get("password")));setModal({type:"login"});toast("Cadastro criado. Entre para continuar.")}catch(e:any){toast(e.message)}finally{setBusy(false)}
 }
 let page:React.ReactNode;
 if(loading)page=<main className="content page-content"><div className="loading-block">Carregando o marketplace…</div></main>;
 else if(error)page=<main className="content page-content"><Empty title="Não foi possível carregar"><p>{error}</p><button className="primary" onClick={()=>location.reload()}>Tentar novamente</button></Empty></main>;
 else if(!parts.length)page=Home();
 else if(parts[0]==="catalog")page=Catalog();
 else if(parts[0]==="professionals")page=Professionals();
 else if(parts[0]==="demands")page=Demands();
 else if(parts[0]==="plans")page=Plans();
 else if(parts[0]==="cart")page=Cart();
 else if(parts[0]==="area")page=Dashboard();
 else if(["item","professional"].includes(parts[0])&&selected)page=Detail({x:selected});
 else page=<main className="content page-content"><Empty title="Página não encontrada"><button className="primary" onClick={()=>go("/")}>Voltar ao início</button></Empty></main>;
 return <>{header}{page}
  <footer className="site-footer"><div className="footer-inner"><Brand light/><span>Marketplace de produtos digitais e serviços criativos</span><span className="footer-credit">Desenvolvido por LMX Soluções Digitais/Segundo Almeida</span><small>Pagamentos, assinaturas e saques são simulados. {isDemo()?"Ambiente de demonstração. Não insira dados reais.":" " } <a href={isDemo()?"/":"/?ambiente=demo"}>{isDemo()?"Acessar operação":"Explorar demonstração"}</a></small></div></footer>
  {modal&&<div className="modal-overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setModal(null)}}><section className="modal" role="dialog" aria-modal="true" aria-label="Ofitral">
   <button className="modal-close icon-button" onClick={()=>setModal(null)} aria-label="Fechar"><X size={21}/></button>
   {modal.type==="login"?<><div className="modal-heading"><Brand/><h2>Entre na sua conta</h2><p>{isDemo()?"Selecione um perfil para preencher o acesso.":"Informe seu e-mail e sua senha."}</p></div>
    {!isDemo()&&<p className="demo-login-note">Para testar, selecione um perfil de demonstração.</p>}
    <div className="demo-roles" aria-label="Perfis de demonstração">{demo.map(([r])=><button key={r} type="button" aria-pressed={isDemo()&&role===r} className={isDemo()&&role===r?"active":""} onClick={()=>selectDemoProfile(r)}>{roleNames[r]}</button>)}</div>
    <form className="form-stack" onSubmit={submitLogin}><label>E-mail<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Senha<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
     <button className="primary full" disabled={busy}>{busy?"Entrando…":"Entrar no painel"} <ArrowRight size={17}/></button></form>
    <button className="text-button centered" onClick={()=>setModal({type:"register"})}>Criar uma conta</button></>:
    modal.type==="password"?<><div className="modal-heading"><h2>Alterar senha</h2></div>
    <form className="form-stack" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await act({action:"changePassword",current:f.get("current"),password:f.get("password")},"Senha alterada.")}}>
     <label>Senha atual<input name="current" type="password" autoComplete="current-password" required/></label>
     <label>Nova senha<input name="password" type="password" autoComplete="new-password" minLength={12} required/></label>
     <button className="primary full" disabled={busy}>Salvar senha</button>
    </form></>:
    modal.type==="register"?<><div className="modal-heading"><span className="eyebrow">CADASTRO</span><h2>Criar conta</h2></div>
     <form className="form-stack" onSubmit={submitRegister}><label>Nome<input name="name" required/></label><label>E-mail<input name="email" type="email" required/></label><label>Senha<input name="password" type="password" minLength={10} required/></label><label>Perfil<select name="role"><option value="comprador">Comprador</option><option value="profissional">Profissional</option></select></label><label>Área<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label><button className="primary full" disabled={busy}>Cadastrar</button></form></>:
    modal.type==="form"?renderForm():modal.type==="record"?RecordDetail({x:modal.item}):null}
  </section></div>}
  {notice&&<div className="toast" role="status">{notice}</div>}
 </>;
}
