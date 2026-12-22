type Entry={id:string;kind:string;ownerId:string;otherId?:string|null;status:string;data:Record<string,any>};
export type Criteria={category:string;budget:number;days:number};
export function rankProfessionals<T extends Entry>(pros:T[],catalog:Entry[],criteria:Criteria,history:Entry[]=[]){
 return pros.map(p=>{
  const d=p.data,services=catalog.filter(x=>x.kind==="service"&&x.ownerId===p.id&&x.data.category===criteria.category);
  const affordable=services.some(x=>Number(x.data.price)<=criteria.budget);
  const timely=services.some(x=>Number(x.data.price)<=criteria.budget&&Number(x.data.days)<=criteria.days);
  const specialty=(d.skills||[]).includes(criteria.category);
  const prior=history.filter(x=>x.kind==="order"&&x.ownerId===p.id&&x.status==="concluido").length;
  const score=(specialty?30:0)+(affordable?20:0)+(timely?15:0)+(d.available?15:0)+Math.min(10,Math.round(Number(d.rating||0)*2))+Math.min(5,Math.round(Number(d.onTime||0)/20))+Math.min(5,prior);
  return {p,score,specialty,affordable,timely,history:prior};
 }).sort((a,b)=>b.score-a.score);
}
