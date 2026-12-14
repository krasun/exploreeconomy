import { readFileSync, readdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
const live=process.argv.includes('--live');
const slice=process.argv.includes('--daily')?Math.floor(Date.now()/86400000)%30:null;
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const site='https://exploreeconomy.com';
const sitemap=readFileSync('dist/sitemap.xml','utf8');
const urls=new Set();
if(live){
  const res=await fetch(site+'/sitemap.xml');
  const published=await res.text();
  for(const [,url] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g)){
    if(!published.includes('<loc>'+url+'</loc>'))throw Error('Missing from live sitemap '+url);
    urls.add(url);
  }
  const robots=await (await fetch(site+'/robots.txt')).text();
  if(!robots.includes(site+'/sitemap.xml')||/^Disallow:\s*\/$/im.test(robots))throw Error('Check robots.txt');
  if((await fetch(site+'/missing-page-check-404')).status!==404)throw Error('Missing page status');
}else{
  for(const file of readdirSync('src/data/datasets').filter(x=>x.endsWith('.json')))
    for(const f of Object.values(read('src/data/datasets/'+file).figures))urls.add(f.url.split('#')[0]);
  for(const f of Object.values(read('src/data/indicators.json')))urls.add(f.url);
  urls.add(read('src/data/products.json').url);
  for(const url of Object.values(read('src/data/transfers.json').sources))urls.add(url);
  for(const f of Object.values(read('src/data/supply.json')))urls.add(f.url);
  for(const f of Object.values(read('src/data/trade.json')))for(const url of Object.values({...f.sources,...f.partnerSources}))urls.add(url);
}
const queue=[...urls].sort().filter((_,i)=>slice===null||i%30===slice);
const total=queue.length;
const busy=new Set();
let issues=0, restricted=0;
async function check(url){
  const host=new URL(url).host;
  if(!live)busy.add(host);
  try{
    const res=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'ExploreEconomy public link checker (+https://exploreeconomy.com/methodology)'}});
    if(!live)await res.body?.cancel();
    if(!live && [401,403,429].includes(res.status)){
      restricted++;
      console.warn('Access restricted',res.status,url);
    }else if(!res.ok)throw Error('HTTP '+res.status);
    if(live){
      const html=await res.text();
      if(res.url!==url||!html.includes('rel="canonical" href="'+url+'"')||/noindex/i.test(res.headers.get('x-robots-tag')||'')||/<meta name="robots" content="[^"]*noindex/i.test(html))throw Error('Check canonical or indexing');
    }
  }catch(e){issues++;console.error(url,e.message)}
  if(!live)await wait(host.includes('comtrade')?8000:500);
  busy.delete(host);
}
async function work(){
  while(queue.length){
    const index=queue.findIndex(u=>!busy.has(new URL(u).host));
    if(index<0)return;
    await check(queue.splice(index,1)[0]);
  }
}
await Promise.all(Array.from({length:live?6:8},work));
console.log({total,issues,restricted});
if(issues)process.exitCode=1;
