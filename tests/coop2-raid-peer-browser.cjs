'use strict';
// Transport fixture: real ordered RTC channels, two independent origins.
// Playwright exchanges test SDP only; no gameplay packet traverses HTTP.
// Not the compiled Raid scene or the six-digit directory.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const sources=new Map(['raid-authority-lab.cjs','raid-peer-lab.cjs'].map(f=>['/'+f,fs.readFileSync(path.join(__dirname,'../lan-server',f))]));
const selection={raidProtocol:1,dex:25,shiny:false,raidKit:{move:'thunder-shock',nature:'hardy',ability:''}};
async function origin(){
 const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.setHeader('content-type','text/html');return res.end('<!doctype html><script src="/raid-authority-lab.cjs"></script><script src="/raid-peer-lab.cjs"></script>');}
  if(sources.has(req.url)){res.setHeader('content-type','text/javascript');return res.end(sources.get(req.url));}
  res.writeHead(404);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};
}
(async()=>{
 const a=await origin(),b=await origin(),browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||undefined});
 const errors=[],report=[];
 try{
  for(const [hostOrigin,guestOrigin,count] of [[a,b,4],[b,a,2]]){
   const contexts=[],pages=[];
   try{
    for(let i=0;i<count;i++){
     const context=await browser.newContext({viewport:i===0?{width:1280,height:800}:{width:720,height:720}});contexts.push(context);
     const page=await context.newPage();pages.push(page);page.on('pageerror',e=>errors.push(e.message));
     await page.goto((i===0?hostOrigin:guestOrigin).url);
     await page.evaluate(()=>{
      window.events=[];window.pcs=new Map();window.channels=new Map();
      window.gather=async pc=>{
       if(pc.iceGatheringState==='complete')return;
       await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('ICE gathering timeout')),10000);pc.addEventListener('icegatheringstatechange',function f(){if(pc.iceGatheringState==='complete'){clearTimeout(t);pc.removeEventListener('icegatheringstatechange',f);resolve();}});});
      };
     });
    }
    const [host,...guests]=pages;
    await host.evaluate(selection=>{
     window.adapter=PKMSVVRaidPeerLab.createHost({uid:'host',id:'rtc-raid',deliver:(to,m)=>{
      if(to==='host'){events.push(m);return;}
      const dc=channels.get(to);if(dc?.readyState!=='open')throw Error('Peer closed');
      dc.send(JSON.stringify(m));
     }});
     window.askHost=(action,data)=>adapter.request('host',action,data);
     askHost('create',{...selection,mode:'raid',raidPlay:true,raidLobby:true,raidRandom:true});
    },selection);
    for(let j=0;j<guests.length;j++){
     const guest=guests[j],uid='g'+(j+1);
     const offer=await host.evaluate(async uid=>{
      const pc=new RTCPeerConnection({iceServers:[]}),dc=pc.createDataChannel('raid-fixture',{ordered:true});
      pcs.set(uid,pc);channels.set(uid,dc);
      dc.onopen=()=>adapter.registerPeer(uid,uid);
      dc.onclose=()=>adapter.disconnect(uid);
      dc.onmessage=e=>{
       if(typeof e.data!=='string'||e.data.length>262144)return;
       const m=JSON.parse(e.data);if(m.t!=='req'||!Number.isSafeInteger(m.rid))return;
       try{const result=adapter.request(uid,m.action,m.data);dc.send(JSON.stringify({t:'response',rid:m.rid,ok:true,result}));}
       catch(err){if(dc.readyState==='open')dc.send(JSON.stringify({t:'response',rid:m.rid,ok:false,error:err.message}));}
      };
      await pc.setLocalDescription(await pc.createOffer());await gather(pc);return pc.localDescription.toJSON();
     },uid);
     const answer=await guest.evaluate(async offer=>{
      const pc=new RTCPeerConnection({iceServers:[]});pcs.set('host',pc);
      const pending=new Map();let rid=0;
      pc.ondatachannel=e=>{
       const dc=e.channel;channels.set('host',dc);
       dc.onmessage=e=>{
        const m=JSON.parse(e.data);
        if(m.t==='response'){
         const p=pending.get(m.rid);if(!p)return;pending.delete(m.rid);clearTimeout(p.timer);m.ok?p.resolve(m.result):p.reject(Error(m.error));
        }else events.push(m);
       };
      };
      window.ask=(action,data,forgedFrom)=>new Promise((resolve,reject)=>{
       const n=++rid,timer=setTimeout(()=>{pending.delete(n);reject(Error('RTC request timeout'));},8000);
       pending.set(n,{resolve,reject,timer});
       channels.get('host').send(JSON.stringify({t:'req',rid:n,action,data,from:forgedFrom}));
      });
      await pc.setRemoteDescription(offer);await pc.setLocalDescription(await pc.createAnswer());await gather(pc);return pc.localDescription.toJSON();
     },offer);
     await host.evaluate(([uid,answer])=>pcs.get(uid).setRemoteDescription(answer),[uid,answer]);
     await host.waitForFunction(uid=>channels.get(uid)?.readyState==='open',uid);
     await guest.waitForFunction(()=>channels.get('host')?.readyState==='open');
     const joined=await guest.evaluate(selection=>ask('join',{...selection,id:'rtc-raid',raidPlay:true,raidLobby:true,raidRandom:true},'host'),selection);
     assert.equal(joined.members.at(-1).uid,uid);
    }
    const ready={...selection,ready:true,raidPity:[]};
    await assert.rejects(guests[0].evaluate(()=>ask('open',{open:false},'host')),/not ready/);
    await host.evaluate(ready=>askHost('raidReady',ready),ready);
    for(const p of guests)await p.evaluate(ready=>ask('raidReady',ready),ready);
    await host.evaluate(()=>askHost('open',{open:false}));
    const r=await host.evaluate(()=>adapter.snapshot()),scope={serial:r.matchSerial,seed:r.raidMatch.seed};
    assert.equal(r.members.length,count);assert.equal(r.raidMatch.roster.length,count);
    for(const p of guests)await p.waitForFunction(()=>events.some(x=>x.t==='room'&&x.room.open===false));
    const frame={k:'pkmsvv-raid-state-v1',room:r.id,host:r.host,...scope,dex:r.raid.dex,variant:r.raid.variant,seq:1,bossId:1,maxHp:1000,hp:1000,phase:1,x:0,y:0,lock:0,elapsed:1,terminal:null,team:r.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:0,hp:100,maxHp:100,dead:false,walking:false,aim:0}))};
    assert.equal(await host.evaluate(state=>askHost('raidState',{state}),frame),true);
    for(const p of guests)await p.waitForFunction(()=>events.some(x=>x.t==='data'&&x.data.seq===1));
    const input={k:'pkmsvv-raid-input-v1',room:r.id,...scope,seq:1,ax:.5,ay:.5};
    assert.equal(await guests[0].evaluate(input=>ask('raidInput',{input},'host'),input),true);
    assert.equal(await host.evaluate(()=>events.filter(x=>x.data?.k==='pkmsvv-raid-input-v1').at(-1).from),'g1');
    await assert.rejects(guests[0].evaluate(input=>ask('raidInput',{input}),input),/Invalid Raid input/);
    await assert.rejects(guests[0].evaluate(state=>ask('raidState',{state},'host'),frame),/Invalid Raid state/);
    const win={...frame,seq:2,hp:0,phase:3,terminal:'win',elapsed:10,award:{receipt:'injected'}};
    const own=await host.evaluate(state=>askHost('raidState',{state}),win),receipts=[own.receipt];
    for(const p of guests){
     await p.waitForFunction(()=>events.some(x=>x.data?.terminal==='win'&&x.award));
     const received=await p.evaluate(()=>events.find(x=>x.data?.terminal==='win'));
     const sync=await p.evaluate(scope=>ask('raidSync',scope,'host'),scope);
     assert.equal(received.data.award,undefined);assert.deepEqual(sync.award,received.award);
     receipts.push(sync.award.receipt);
     assert.equal(await p.evaluate(()=>channels.get('host').ordered),true);
    }
    assert.equal(new Set(receipts).size,count);
    assert(receipts.every(r=>/^[0-9a-f]{32}$/.test(r)));
    await assert.rejects(host.evaluate(state=>askHost('raidState',{state}),{...win,seq:3}),/Invalid Raid state/);
    // Closing a real DataChannel invalidates the locked room; no pretend resume.
    await guests[0].evaluate(()=>channels.get('host').close());
    await host.waitForFunction(()=>adapter.snapshot()===null);
    report.push({participants:count,distinctOrigins:true,orderedRTC:true,privateReceipts:true,duplicateRejected:true,closedOnDisconnect:true,compiledCombat:false,sixDigit:false,physicalDevices:false});
   }finally{for(const context of contexts)await context.close();}
  }
  assert.deepEqual(errors,[]);
  console.log('COOP2_RAID_PEER_LAB_PASS='+JSON.stringify(report));
 }finally{await browser.close();await a.close();await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
