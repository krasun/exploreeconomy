// Generate downloadable country infographics from the same annual data as the comparison table.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';
const read = path => JSON.parse(readFileSync('src/data/'+path+'.json','utf8'));
mkdirSync('public/charts',{recursive:true});
for (const file of readdirSync('src/data/canvases')) {
  const {title,slug}=read('canvases/'+file.slice(0,-5));
  const {iso,years}=read('history/'+slug);
  const row=years['2024'];
  const lines = [['GDP per person','NY.GDP.PCAP.CD'],['GNI per person','gni']];
  const peak=Math.max(...lines.map(([,key])=>row[key]??0));
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f3f6fd"/>
  <g font-family="Arial, sans-serif" fill="#15274b">
  <text x="70" y="82" font-size="29">EXPLORE ECONOMY   /   2024</text>
  <text x="66" y="185" font-weight="700" font-size="78">${title}</text>
  ${lines.map(([label,key],i)=>{
    const v=row[key], y=270+i*135;
    return `<text x="70" y="${y}" font-size="36">${label}</text>
    <text x="1125" y="${y}" text-anchor="end" font-size="36" font-weight="bold">${v==null?'Unavailable':'$'+Math.round(v).toLocaleString('en-US')}</text>
    <rect x="70" y="${y+24}" width="${peak?1055*(v??0)/peak:0}" height="38" rx="8" fill="${i?'#7251b4':'#146bc9'}"/>`;
  }).join('')}
  <text x="70" y="558" font-size="26">Current US dollars · ${iso==='TWN'?'IMF WEO':'World Bank WDI · GNI divided by population'} · exploreeconomy.com</text>
  </g></svg>`;
  writeFileSync('public/charts/'+slug+'.svg',svg);
  if (process.argv.includes('--all') || process.argv.includes(slug)) await sharp(Buffer.from(svg)).png().toFile('public/og/'+slug+'.png');
}
