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
