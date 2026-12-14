'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {helloCode,uploadBody,staged}=require('../deploy-owner-worker.cjs');
test('exact owner starter only',()=>{
 assert.ok(helloCode("/* starter */ export default { async fetch(request, env, ctx) { console.info({message:'Hello World Worker received a request'}); return new Response('Hello World!'); }, };"));
 assert.ok(!helloCode("export default { async fetch(request, env, ctx) { await evil(); return new Response('Hello World!'); } };"));
});
test('upload is disabled, SQLite only, no credentials in source',async()=>{
 const f=uploadBody(),m=JSON.parse(await f.get('metadata').text());
 assert.deepEqual(m.migrations,{new_tag:'v1',new_sqlite_classes:['PairDirectory']});
 assert.equal(m.bindings[0].text,'0');
 assert.equal(m.bindings[1].type,'secret_text');
 assert.deepEqual([...f.keys()],['metadata','worker.mjs','directory.mjs','edge.mjs']);
 assert.ok(staged({bindings:m.bindings}));
});
