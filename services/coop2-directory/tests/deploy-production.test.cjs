'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {reserve,activate,owned,uploadBody}=require('../deploy-production.cjs');
const worker={name:'pkmsvv-coop2-directory',tags:['pkmsvv-room-code-v3'],deployed_on:null,subdomain:{enabled:false,previews_enabled:false,url:'https://pkmsvv-coop2-directory.example-account.workers.dev'}};
test('create only a disabled, tagged Worker; never update an existing unknown Worker',async()=>{
 const calls=[];
 const api=async(route,method='GET',body)=>{calls.push([route,method,body]);if(route==='workers/pkmsvv-coop2-directory')throw Object.assign(Error('missing'),{status:404});if(route==='scripts')return [];return worker;};
 assert.equal(await reserve(api),worker);
 assert.equal(calls.at(-1)[1],'POST');assert.equal(calls.at(-1)[2].subdomain.enabled,false);
 assert.throws(()=>owned({...worker,tags:[]}));
 assert.throws(()=>owned({...worker,deployed_on:'date'}));
 assert.throws(()=>owned({...worker,subdomain:{...worker.subdomain,enabled:true}}));
});
test('permission failure and unknown existing scripts stop before creation',async()=>{
 const calls=[];const api=async(route,method='GET')=>{calls.push([route,method]);if(route.startsWith('workers/'))throw Object.assign(Error('denied'),{status:403});return [{id:worker.name}];};
 await assert.rejects(reserve(api),/Existing Worker/);assert.ok(calls.every(c=>c[1]==='GET'));
});
test('activation rejects missing free-plan confirmation before any API request',async()=>{
 await assert.rejects(activate(async()=>{throw Error('must not call');},{}),/Free/);
});
test('upload uses only exact service modules, SQLite and secret binding',async()=>{
 const body=uploadBody('test-only-secret');
 const metadata=JSON.parse(await body.get('metadata').text());
 assert.deepEqual(metadata.migrations,{new_tag:'v1',new_sqlite_classes:['PairDirectory']});
 assert.equal(metadata.bindings.find(x=>x.name==='PAIR_IP_HMAC').type,'secret_text');
 assert.deepEqual([...body.keys()],['metadata','worker.mjs','directory.mjs','edge.mjs']);
 assert.equal(metadata.logpush,false);assert.equal(metadata.observability.enabled,false);
});
