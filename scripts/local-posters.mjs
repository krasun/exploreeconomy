import { createRequire } from 'node:module';
import { translations } from '../src/lib/languages.ts';
const {chromium}=createRequire(new URL('./video/package.json',import.meta.url))('playwright');
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1200,height:630}});
 for(const [lang,[language,directory,headline]] of Object.entries(translations)){
  await page.setContent(`<!doctype html><html lang="${lang}" dir="${['ar','he'].includes(lang)?'rtl':'ltr'}"><style>
  body{margin:72px;color:#133f37;background:#f5f4eb;font:32px Arial,sans-serif}
  header{display:flex;justify-content:space-between;border-bottom:2px solid;padding-bottom:28px}
  h1{font-size:68px;margin:66px 0 20px}footer{display:flex;gap:14px;align-items:end;position:absolute;bottom:0}
  i{width:75px;background:#178770}i:nth-child(3n){background:#e4953e}</style>
  <header><b>Explore Economy</b>${language}</header><h1>${headline}</h1>${directory}
  <footer>${[60,90,115,74,89,127,152,94,143,169,182,211].map(h=>'<i style="height:'+h+'px"></i>').join('')}</footer>`);
  await page.screenshot({path:'public/og/locale-'+lang+'.png'});
 }
}finally{await browser.close()}
