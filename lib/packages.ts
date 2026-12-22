export const packageNames=["Básico","Intermediário","Avançado"];
export function serviceOption(data:Record<string,any>,tier=0,express=false):Record<string,any>{
 const t=Math.max(0,Math.min(2,Math.trunc(tier)||0));
 const price=Math.round(Number(data.price||0)*[1,1.6,2.4][t]*(express?1.2:1));
 const days=Math.max(1,Math.ceil((Number(data.days)||7)+t*2)*(express ? 0.5 : 1));
 return {...data,price,days:Math.ceil(days),tier:t,express,packageName:packageNames[t],revisions:2+t};
}
