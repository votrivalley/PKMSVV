// Real local workerd + Durable Object adapter, no cloud account or network
// endpoint. Miniflare dispatchFetch provides an actual WebSocket upgrade.
// Simulated request origins and source IPs are fixtures, not network proof.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
const require=createRequire(import.meta.url);
assert.ok(process.env.PKMSVV_MINIFLARE_ROOT,'Use the isolated pinned CI dependency');
const {Miniflare,Log,LogLevel}=require(path.join(process.env.PKMSVV_MINIFLARE_ROOT,'node_modules','miniflare'));
const root=fileURLToPath(new URL('../',import.meta.url));
const originWeb='https://pkmsvv-web.pages.dev',originAndroid='https://localhost';
const invitation='PKMWIFI1.J.'+'A'.repeat(50),reply='PKMWIFI1.Z.'+'B'.repeat(50);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function fixture(t,enabled=true){
 const storage=await fs.mkdtemp(path.join(os.tmpdir(),'pkmsvv-pair-do-'));
 const mf=new Miniflare({
  host:'127.0.0.1',port:0,modulesRoot:root,durableObjectsPersist:storage,log:new Log(LogLevel.INFO),
  modules:['worker.mjs','directory.mjs','edge.mjs'].map(name=>({type:'ESModule',path:path.join(root,name)})),
  compatibilityDate:'2025-05-01',durableObjects:{PAIR_DIRECTORY:{className:'PairDirectory',useSQLite:true}},
  bindings:{PAIR_ENABLED:enabled?'1':'0',PAIR_IP_HMAC:'local-test-only-'+ 's'.repeat(32),PAIR_DIAGNOSTIC:'1'}
 });
 t.after(async()=>{try{await mf.dispose();}finally{await fs.rm(storage,{recursive:true,force:true});}});await mf.ready;
 async function response({origin=originWeb,ip='192.0.2.10',url='https://directory.invalid/pair',upgrade='websocket',extra={}}={}){
  // A malformed Upgrade header is rejected by Undici before the Worker
  // sees it. Ordinary HTTP without Upgrade must reach the Worker and 426.
  const headers={origin,'CF-Connecting-IP':ip,...extra};
  if(upgrade!==false)headers.upgrade=upgrade;
  return mf.dispatchFetch(url,{headers});
 }
 async function connect(opts={}){
  const res=await response(opts);assert.equal(res.status,101,await (res.status===101?'':res.text()));
  const ws=res.webSocket;assert.ok(ws);
  const queue=[];let closed=null;const waiting=new Set();
  const signal=()=>{for(const wake of waiting)wake();waiting.clear();};
  ws.addEventListener('message',event=>{queue.push(JSON.parse(event.data));signal();});
  ws.addEventListener('close',event=>{closed={code:event.code,reason:event.reason};signal();});
  ws.addEventListener('error',()=>signal());ws.accept();
  t.after(()=>{try{ws.close(1000);}catch{}});
  async function wait(predicate,label,timeout=5000){
   const until=Date.now()+timeout;
   while(!predicate()){
    const remaining=until-Date.now();if(remaining<=0)throw Error('Timed out: '+label);
    await new Promise(resolve=>{let timer;const wake=()=>{clearTimeout(timer);waiting.delete(wake);resolve();};waiting.add(wake);timer=setTimeout(wake,remaining);});
   }
  }
  async function next(type,timeout=5000){
   await wait(()=>queue.length||closed,'message '+type,timeout);
   assert.ok(queue.length,'Closed before '+type+': '+JSON.stringify(closed));
   const m=queue.shift();assert.equal(m.t,type,JSON.stringify(m));return m;
  }
  async function closeInfo(timeout=5000){await wait(()=>closed!==null,'close',timeout);return closed;}
  const hello=await next('hello');assert.equal(hello.v,3);assert.match(hello.token,/^[0-9a-f-]{36}$/);
  return {ws,token:hello.token,queue,next,closeInfo,send:m=>ws.send(JSON.stringify({v:3,token:hello.token,...m})),raw:m=>ws.send(m),close:()=>ws.close(1000)};
 }
 return {mf,response,connect};
}
test('disabled Worker rejects before upgrade; enabled edge rejects wrong origins and routes',{timeout:20000},async t=>{
 const disabled=await fixture(t,false);assert.equal((await disabled.response()).status,503);
 const f=await fixture(t);
 assert.equal((await f.response({origin:'https://evil.invalid'})).status,403);
 assert.equal((await f.response({url:'https://directory.invalid/pair?endpoint=x'})).status,404);
 assert.equal((await f.response({upgrade:false})).status,426);
 const c=await f.connect();c.close();
});
test('actual Worker/DO socket pairing both directions, private scoped offers and host rejection',{timeout:25000},async t=>{
 const f=await fixture(t);
 for(const [hostOrigin,guestOrigin] of [[originWeb,originAndroid],[originAndroid,originWeb]]){
  const h=await f.connect({origin:hostOrigin});h.send({t:'host',mode:'coop'});
  const {code,expiresIn}=await h.next('code');assert.match(code,/^[1-9]\d{5}$/);assert.equal(expiresIn,300000);
  const g=await f.connect({origin:guestOrigin});g.send({t:'join',mode:'coop',code});
  const {id}=await h.next('join');assert.equal(g.queue.length,0);
  const other=await f.connect({origin:guestOrigin});other.send({t:'join',mode:'coop',code});const denied=await h.next('join');
  h.send({t:'reject',id:denied.id});assert.deepEqual(await other.closeInfo(),{code:4000,reason:'rejected'});
  assert.equal((await h.next('cancel')).id,denied.id);
  h.send({t:'offer',id,ticket:invitation});assert.equal((await g.next('offer')).ticket,invitation);
  g.send({t:'answer',ticket:reply});assert.deepEqual(await h.next('answer'),{t:'answer',id,ticket:reply});
  assert.deepEqual(await g.closeInfo(),{code:1000,reason:'paired'});
  h.close();await sleep(80);
  const late=await f.connect({origin:guestOrigin});late.send({t:'join',mode:'coop',code});assert.equal((await late.closeInfo()).reason,'missing');
 }
});
test('actual adapter blocks foreign tokens, binary frames, game/save payloads and cross-room routing',{timeout:25000},async t=>{
 const f=await fixture(t),a=await f.connect(),b=await f.connect();
 a.send({t:'host',mode:'raid'});await a.next('code');b.send({t:'host',mode:'raid'});const {code}=await b.next('code');
 const g=await f.connect({origin:originAndroid});g.send({t:'join',mode:'raid',code});const {id}=await b.next('join');
 a.send({t:'offer',id,ticket:invitation});await sleep(100);assert.equal(g.queue.length,0);
 const bad=await f.connect();bad.send({t:'host',mode:'raid',token:a.token});assert.equal((await bad.closeInfo()).reason,'invalid');
 const binary=await f.connect();binary.raw(new Uint8Array([1,2,3]).buffer);assert.equal((await binary.closeInfo()).reason,'invalid');
 g.send({t:'answer',ticket:reply});assert.equal((await g.closeInfo()).reason,'invalid');assert.equal((await b.next('cancel')).id,id);
 const payload=await f.connect();payload.send({t:'host',mode:'coop',save:{coins:1}});assert.equal((await payload.closeInfo()).reason,'invalid');
 a.close();b.close();
});
test('simulator independently delivers a scheduled SQLite DO alarm without intervening requests',{timeout:20000},async t=>{
 const storage=await fs.mkdtemp(path.join(os.tmpdir(),'pkmsvv-alarm-probe-'));
 // Independent control experiment. No game/Worker endpoint or runtime
 // code substitution: a separate disposable object demonstrates that
 // this exact simulator actually delivers an idle alarm.
 const mf=new Miniflare({
  host:'127.0.0.1',port:0,modules:true,compatibilityDate:'2025-05-01',
  durableObjectsPersist:storage,log:new Log(LogLevel.INFO),
  durableObjects:{PROBE:{className:'Probe',useSQLite:true}},
  script:"export class Probe {constructor(ctx){this.ctx=ctx;} async fetch(req){if(new URL(req.url).pathname==='/arm'){await this.ctx.storage.setAlarm(Date.now()+800);return Response.json({alarm:await this.ctx.storage.getAlarm()});}return Response.json({fired:await this.ctx.storage.get('fired')||false});} async alarm(){await this.ctx.storage.put('fired',true);}} export default {fetch(req,env){return env.PROBE.get(env.PROBE.idFromName('probe')).fetch(req);}}"
 });
 t.after(async()=>{try{await mf.dispose();}finally{await fs.rm(storage,{recursive:true,force:true});}});
 const started=await (await mf.dispatchFetch('http://probe.invalid/arm')).json();assert.ok(started.alarm>Date.now()-1000);
 await sleep(4000);
 assert.equal((await (await mf.dispatchFetch('http://probe.invalid/result')).json()).fired,true,'Independent workerd SQLite alarm delivery failed');
});
test('actual DO alarms expire idle unregistered sockets and pending guest, clean up scoped room',{timeout:90000},async t=>{
 const f=await fixture(t);const start=Date.now(),idle=await f.connect();
 const h=await f.connect();h.send({t:'host',mode:'raid'});const {code}=await h.next('code');
 const g=await f.connect({origin:originAndroid});g.send({t:'join',mode:'raid',code});const {id}=await h.next('join');
 // Do not send traffic to either connection: actual alarm, not message reap.
 assert.equal((await idle.closeInfo(25000)).reason,'expired');
 assert.ok(Date.now()-start>=6500,'Initial timeout must not be immediate');
 assert.equal((await g.closeInfo(55000)).reason,'expired');
 assert.equal((await h.next('cancel')).id,id);
 const again=await f.connect();again.send({t:'join',mode:'raid',code});await h.next('join');
 h.close();assert.equal((await again.closeInfo()).reason,'expired');
});
test('actual DO persistent admission counters bound repeated handshakes, forged rate key ignored',{timeout:40000},async t=>{
 const f=await fixture(t);
 // 20 admissions within one rate window. Start with enough room before the
 // fixed minute boundary so runner timing does not turn this into a flake.
 const remaining=60000-Date.now()%60000;
 if(remaining<15000)await sleep(remaining+100);
 const ip='192.0.2.55';
 const sockets=[];
 try{
  for(let i=0;i<20;i++)sockets.push(await f.connect({ip,extra:{'x-pkmsvv-rate-key':String(i).padStart(64,'0')}}));
  const denied=await f.response({ip,extra:{'x-pkmsvv-rate-key':'f'.repeat(64)}});
  assert.equal(denied.status,429,'Untrusted internal rate key cannot bypass the edge admission counter');
 }finally{for(const c of sockets)c.close();}
});
