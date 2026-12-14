// Log only low-cardinality page classes and bounded metric values.
export async function vital(request:Request) {
 const reject=()=>new Response(null,{status:400});
 const size=Number(request.headers.get('content-length'));
 if(request.method!=='POST'||request.headers.get('origin')!==new URL(request.url).origin||!(size>0&&size<=256))return reject();
 const data=await request.json().catch(()=>null) as Record<string,unknown>|null;
 if(!data)return reject();
 const {name,value,page}=data;
 if(typeof name!=='string'||!['CLS','INP','LCP'].includes(name)||typeof value!=='number'||!Number.isFinite(value)||value<0||value>(name==='CLS'?100:600000))return reject();
 if(typeof page!=='string'||!['home','map','read','data','compare','network','trade','history','annual-map','locale','supply','methodology','other'].includes(page))return reject();
 console.log({metric:name,value,page});
 return new Response(null,{status:204});
}
