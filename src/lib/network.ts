export type Links = Record<string,Record<string,{M:number|null;X:number|null}>>;

/** Use a single reporter basis per direction. Never mix partner imports and exporter totals in a share. */
export function exposure(rows:Links, slug:string, flow:'M'|'X') {
  const values = Object.entries(rows[slug]).map(([id,pair])=>({id,value:pair[flow]}));
  const mirror = !values.some(p=>p.value!=null);
  if (mirror) for (const p of values) p.value=rows[p.id][slug][flow==='X'?'M':'X'];
  const ranked = values.filter((p):p is {id:string;value:number}=>p.value!=null).sort((a,b)=>b.value-a.value);
  const total = ranked.reduce((sum,p)=>sum+p.value,0);
  const hhi = total ? ranked.reduce((sum,p)=>sum+(p.value/total)**2,0)*10000 : null;
  return {ranked,total,hhi,mirror};
}

type InputTable=Record<string,{domestic:number;output:number;valueAdded:number;flows:Record<string,number[]>}>;
/** A country-aggregated Leontief model. Output, inputs and direct demand are in EUR millions. */
export function ripple(table:InputTable,initial:string,amount:number,rounds=6){
 if(!Object.hasOwn(table,initial)||!Number.isFinite(amount)||amount<0||!Number.isInteger(rounds)||rounds<0||rounds>50) throw Error('Invalid shock');
 const ids=Object.keys(table);
 let current=ids.map(s=>s===initial?amount:0);
 const totals=current.slice();
 for(let r=0;r<rounds;r++){
   current=ids.map(origin=>ids.reduce((sum,buyer,i)=>{
     const x=table[buyer];
     const purchases=origin===buyer?x.domestic:x.flows[origin][0];
     return sum+current[i]*purchases/x.output;
   },0));
   totals.forEach((_,i)=>totals[i]+=current[i]);
 }
 return ids.map((slug,i)=>({slug,gross:totals[i],value:totals[i]*table[slug].valueAdded/table[slug].output})).sort((a,b)=>b.value-a.value);
}
