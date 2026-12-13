'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const {WebSocket}=require('ws'),lab=require('../tools/coop2-lab.cjs');
async function connect(server,origin=server.url){
 const w=new WebSocket(server.url.replace('http:','ws:')+'/pair',{origin});
 await once(w,'open');return w;
}
function send(ws,data){ws.send(JSON.stringify({v:2,mode:'coop',...data}));}
async function receive(ws){return JSON.parse((await once(ws,'message'))[0]);}
test('directory rejects foreign origins, unknown versions, expired codes and wrong modes',{timeout:5000},async t=>{
 const s=await lab({ttl:450});t.after(()=>s.close());
 await assert.rejects(connect(s,'https://example.org'),/403/);
 const bad=await connect(s);send(bad,{v:1,t:'host'});
 assert.equal(String((await once(bad,'close'))[1]),'version');
 const host=await connect(s);send(host,{t:'host'});
 const {code}=await receive(host);
 const guest=await connect(s);send(guest,{t:'join',mode:'arena',code});
 assert.equal(String((await once(guest,'close'))[1]),'missing');
 assert.equal(String((await once(host,'close'))[1]),'expired');
 const late=await connect(s);send(late,{t:'join',code});
 assert.equal(String((await once(late,'close'))[1]),'missing');
});
test('pending handshake times out or cancels without retiring other players',{timeout:5000},async t=>{
 const s=await lab({timeout:350});t.after(()=>s.close());
 const host=await connect(s);send(host,{t:'host'});const {code}=await receive(host);
 for(const abort of [true,false]){
  const g=await connect(s);send(g,{t:'join',code});
  const {id}=await receive(host);if(abort)g.close();
  assert.deepEqual(await receive(host),{t:'cancel',id});
  assert.equal(s.rooms.get(code).pending.size,0);
 }
 const g=await connect(s);send(g,{t:'join',code});await receive(host);
 send(g,{t:'data',data:{k:'f'}});
 assert.equal(String((await once(g,'close'))[1]),'invalid');
 host.close();
});
