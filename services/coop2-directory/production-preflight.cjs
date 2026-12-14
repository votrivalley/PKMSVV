'use strict';
// Read-only production readiness tooling. The approved endpoint is supplied
// by the account owner, never guessed from an account name or game query.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const WORKER_NAME='pkmsvv-coop2-directory';
const ORIGINS=['https://pkmsvv-web.pages.dev','https://beta.pkmsvv-web.pages.dev','https://localhost',... [37816,37817,37818,37819].map(p=>'http://127.0.0.1:'+p)];
function approvedEndpoint(input){
 if(typeof input!=='string'||!/^wss:\/\/pkmsvv-coop2-directory\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev\/pair$/.test(input))throw Error('Expected the owner-approved canonical pkmsvv-coop2-directory workers.dev /pair endpoint');
 const u=new URL(input);if(u.href!==input||u.username||u.password||u.port||u.search||u.hash)throw Error('Noncanonical directory endpoint');
 return u.href;
}
function prepare(out){
 const dir=path.resolve(out);fs.mkdirSync(dir,{recursive:true});
 for(const name of ['worker.mjs','directory.mjs','edge.mjs'])fs.copyFileSync(path.join(__dirname,name),path.join(dir,name));
 // Disabled deployment candidate. No live secret, route, account or enablement.
 const example=fs.readFileSync(path.join(__dirname,'wrangler.example.toml'),'utf8');
 const config=example.replace('name = "pkmsvv-coop2-directory-lab"','name = "'+WORKER_NAME+'"');
 assert.match(config,/workers_dev = false/);assert.match(config,/PAIR_ENABLED = "0"/);
 fs.writeFileSync(path.join(dir,'wrangler.toml'),config);
 return dir;
}
async function probe(input,WebSocket){
 const endpoint=approvedEndpoint(input);
 function socket(origin){
  return new Promise((resolve,reject)=>{
   const ws=new WebSocket(endpoint,{origin,handshakeTimeout:10000,followRedirects:false,maxPayload:18000,perMessageDeflate:false});
   let token,closed=null,queue=[],waiters=[];
   const signal=()=>{for(const wake of waiters.splice(0))wake();};
   const timer=setTimeout(()=>{ws.terminate();reject(Error('No directory hello'));},12000);
   ws.on('error',()=>{clearTimeout(timer);reject(Error('WSS upgrade failed'));});
   ws.on('close',(code,reason)=>{closed={code,reason:reason.toString()};signal();clearTimeout(timer);if(!token)reject(Error('Closed before hello'));});
   ws.on('message',(data,binary)=>{
    try{
     assert.equal(binary,false);const m=JSON.parse(data.toString());
     if(!token){
      assert.equal(m.t,'hello');assert.equal(m.v,3);assert.match(m.token,/^[0-9a-f-]{36}$/);
      token=m.token;clearTimeout(timer);resolve({send:m=>ws.send(JSON.stringify({v:3,token,...m})),next,closeInfo,close:()=>ws.close(1000),terminate:()=>ws.terminate(),empty:()=>queue.length===0});
     }else{queue.push(m);signal();}
    }catch(e){clearTimeout(timer);ws.terminate();reject(e);}
   });
   async function waitFor(check){
    const end=Date.now()+10000;
    while(!check()){
     const ms=end-Date.now();if(ms<=0)throw Error('Directory response timeout');
     await new Promise(done=>{let id;const wake=()=>{clearTimeout(id);waiters=waiters.filter(x=>x!==wake);done();};waiters.push(wake);id=setTimeout(wake,ms);});
    }
   }
   async function next(t){await waitFor(()=>queue.length||closed);assert.ok(queue.length,'Closed without '+t);const m=queue.shift();assert.equal(m.t,t);return m;}
   async function closeInfo(){await waitFor(()=>closed);return closed;}
  });
 }
 async function refused(origin){
  await new Promise((resolve,reject)=>{
   const ws=new WebSocket(endpoint,{origin,handshakeTimeout:10000,followRedirects:false});
   ws.once('open',()=>{ws.terminate();reject(Error('Unexpected upgrade for disallowed origin'));});
   ws.once('unexpected-response',(_req,res)=>{const code=res.statusCode;res.resume();ws.terminate();if(code===403)resolve();else reject(Error('Expected origin rejection 403, got '+code));});
   ws.on('error',()=>{});
   setTimeout(()=>{ws.terminate();reject(Error('Origin rejection timed out'));},12000).unref();
  });
 }
 const open=[];
 const connect=async origin=>{const s=await socket(origin);open.push(s);return s;};
 try{
  await refused('https://unapproved.invalid');
  // Six combinations cover exact platform origins without exposing real
  // player identities, SDP, rooms or tickets. This is NOT RTC gameplay QA.
  for(const [hostOrigin,guestOrigin,mode] of [
   [ORIGINS[0],ORIGINS[2],'coop'],[ORIGINS[2],ORIGINS[0],'raid'],
   [ORIGINS[3],ORIGINS[1],'coop'],[ORIGINS[1],ORIGINS[4],'raid'],
   [ORIGINS[5],ORIGINS[6],'coop']
  ]){
   const h=await connect(hostOrigin);h.send({t:'host',mode});const {code,expiresIn}=await h.next('code');
   assert.match(code,/^[1-9]\d{5}$/);assert.equal(expiresIn,300000);
   const g=await connect(guestOrigin);g.send({t:'join',mode,code});const {id}=await h.next('join');
   assert.equal(g.empty(),true);
   const offer='PKMWIFI1.J.'+'A'.repeat(50),answer='PKMWIFI1.Z.'+'B'.repeat(50);
   h.send({t:'offer',id,ticket:offer});assert.equal((await g.next('offer')).ticket,offer);
   g.send({t:'answer',ticket:answer});assert.deepEqual(await h.next('answer'),{t:'answer',id,ticket:answer});
   assert.deepEqual(await g.closeInfo(),{code:1000,reason:'paired'});
   h.close();
  }
  const h=await connect(ORIGINS[0]);h.send({t:'host',mode:'raid'});const {code}=await h.next('code');
  const g=await connect(ORIGINS[2]);g.send({t:'join',mode:'raid',code});const {id}=await h.next('join');
  h.send({t:'reject',id});assert.deepEqual(await g.closeInfo(),{code:4000,reason:'rejected'});assert.equal((await h.next('cancel')).id,id);h.close();
  console.log('COOP2_LIVE_WSS_PROTOCOL_PASS '+JSON.stringify({pairs:5,rejectedOrigin:true,hostRejection:true,actualTLS:true,rtcGameplay:false,physicalDevices:false}));
 }finally{for(const s of open)s.terminate();}
}
module.exports={approvedEndpoint,prepare,probe,ORIGINS};
if(require.main===module){
 (async()=>{
  if(process.argv[2]==='prepare'){prepare(process.argv[3]);console.log('DISABLED_WORKER_CANDIDATE_READY');return;}
  if(process.argv[2]==='live'){
   if(process.env.PKMSVV_COOP2_FREE_PLAN_CONFIRMED!=='1')throw Error('Owner must confirm Workers Free plan before live probe');
   await probe(process.env.PKMSVV_COOP2_DIRECTORY_URL,require('ws'));return;
  }
  throw Error('Expected prepare or live');
 })().catch(e=>{console.error('Directory preflight failed: '+e.message);process.exitCode=1;});
}
