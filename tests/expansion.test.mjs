import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ripple} from '../src/lib/network.ts';
import {labels} from '../src/lib/explorer.ts';
import {langs} from '../src/lib/languages.ts';
const data=name=>JSON.parse(readFileSync('src/data/'+name+'.json'));
test('each round includes domestic purchases and upstream value added exactly once',()=>{
 const table={a:{output:100,domestic:20,valueAdded:50,flows:{b:[30]}},b:{output:100,domestic:0,valueAdded:100,flows:{a:[0]}}};
 assert.deepEqual(ripple(table,'a',100,1),[{slug:'a',gross:120,value:60},{slug:'b',gross:30,value:30}]);
 assert.throws(()=>ripple(table,'a',-1));
 const supply=data('supply');
 for(const s of Object.keys(supply)){
  const initial=ripple(supply,s,100,0),result=ripple(supply,s,100,20);
  assert.equal(initial[0].gross,100);
  assert.ok(result.every(r=>Number.isFinite(r.value)&&r.gross>=0));
  assert.ok(result.find(r=>r.slug===s).gross>=100);
 }
});
test('keep product chapters, IMF stocks and reporting gaps distinct',()=>{
 const {flows}=data('products'),imf=data('partners'),un=data('trade');
 assert.ok(flows.germany.france['87']>0);
 assert.ok(!Object.keys(flows.taiwan??{}).length);
 let missing=0;
 for(const a of Object.keys(un)){
  assert.ok(!imf[a][a]);
  for(const b of Object.keys(un).filter(b=>a<b)){
   const observations=[...Object.values(un[a].flows[b]),...Object.values(un[b].flows[a]),imf[a][b]?.exports,imf[a][b]?.imports,imf[b][a]?.exports,imf[b][a]?.imports];
   if(observations.every(v=>v==null))missing++;
  }
 }
 assert.ok(missing<=6);
 assert.deepEqual(un.taiwan.flows.indonesia,{M:6550000000,X:4715000000});
 assert.equal(new URL(un.taiwan.partnerSources.indonesia).hostname,'www.trade.gov.tw');
 assert.ok(!un.qatar);
});
test('localized tools and preview images cover every language',()=>{
 for(const lang of ['en',...langs]){
  assert.equal(labels[lang].split('|').filter(Boolean).length,32);
  if(lang!=='en')assert.ok(readFileSync('public/og/locale-'+lang+'.png').length>10000);
 }
});
