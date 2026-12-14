import {flows,chapter} from '../../lib/products';
import type {APIRoute} from 'astro';
export function getStaticPaths(){return Object.keys(flows).map(slug=>({params:{slug}}))}
export const GET:APIRoute=({params})=>{
 const rows=['exporter,importer,year,chapter,description,USD'];
 for(const [a,partners] of Object.entries(flows))for(const [b,items] of Object.entries(partners)){
   if(a!==params.slug && b!==params.slug)continue;
   for(const [k,v] of Object.entries(items)) rows.push(`${a},${b},2024,${k},"${chapter(k)}",${v}`);
 }
 return new Response(rows.join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="${params.slug}-products-2024.csv"`}});
}
