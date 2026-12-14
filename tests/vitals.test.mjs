import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vital} from '../worker/vitals.ts';
test('vitals accept bounded first-party samples and discard arbitrary fields',async t=>{
 const log=t.mock.method(console,'log',()=>{});
 const here='https://exploreeconomy.com';
 const send=async (data,origin=here)=>{
  const body=JSON.stringify({page:'map',name:'LCP',value:721,...data});
  return (await vital(new Request(here+'/p/vitals',{method:'POST',body,headers:{origin,'content-length':String(body.length)}}))).status;
 };
 assert.equal(await send({extra:'discard'}),204);
 assert.deepEqual(log.mock.calls[0].arguments,[{page:'map',metric:'LCP',value:721}]);
 assert.equal(await send({},'https://example.org'),400);
 for(const bad of [{value:-1},{name:'other'},{page:'private'},{value:'3'},{extra:'a'.repeat(256)}])assert.equal(await send(bad),400);
 assert.equal(log.mock.callCount(),1);
});
