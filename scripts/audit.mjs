// Compile a representative mobile audit using the offline production build.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {AxeBuilder} from '@axe-core/playwright';
const { chromium } = createRequire(new URL('./video/package.json',import.meta.url))('playwright');
const browser=await chromium.launch();
const ctx=await browser.newContext({viewport:{width:375,height:812},reducedMotion:'reduce'});
await ctx.route('**/*',route=>{
 const {origin,pathname}=new URL(route.request().url());
 if(origin!=='https://exploreeconomy.test'||pathname.startsWith('/p/'))return route.fulfill({status:204});
 return route.fulfill({path:resolve('dist','.'+(pathname.includes('.')?pathname:(pathname==='/'?'/index':pathname)+'.html'))});
});
try{
 const page=await ctx.newPage();
 for(const path of ['/','/network','/compare','/ireland/history/2024','/ireland/history/2024/map','/supply/germany','/ar/united-arab-emirates','/united-arab-emirates','/austria','/trade/taiwan','/taiwan/read','/he','/finland/data','/methodology','/404','/trade/germany','/vietnam','/india/read']){
  const res=await page.goto('https://exploreeconomy.test'+path);
  const body=await res.body();
  const metrics=await page.evaluate(()=>({ms:Math.round(performance.now()),overflow:document.documentElement.scrollWidth>innerWidth}));
  const {violations}=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  if(violations.length || metrics.overflow || gzipSync(body).length>250000)process.exitCode=1;
  console.log(path,gzipSync(body).length,JSON.stringify(metrics),violations.map(v=>v.id+' '+v.nodes.length+' '+v.nodes[0].target[0]).join(', '));
 }
}finally{await browser.close()}
