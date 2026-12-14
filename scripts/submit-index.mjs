// IndexNow verification is a public file served from the site root.
import {readFileSync} from 'node:fs';
const host='exploreeconomy.com';
const key=readFileSync('public/indexnow.txt','utf8').trim();
const keyLocation='https://'+host+'/indexnow.txt';
const published=await fetch(keyLocation);
if(!published.ok||(await published.text()).trim()!==key)throw Error('IndexNow verification file is not live');
const urlList=[...readFileSync('dist/sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
if(!urlList.length||urlList.some(url=>new URL(url).host!==host))throw Error('Unexpected sitemap');
const res=await fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify({host,key,keyLocation,urlList})});
console.log(res.status,urlList.length,'URLs');
if(!res.ok)throw Error(await res.text());
