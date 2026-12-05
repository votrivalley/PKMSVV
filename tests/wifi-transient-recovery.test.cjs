'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{webcrypto}=require('node:crypto');
const source=f=>fs.readFileSync(path.join(__dirname,'../src/lan',f),'utf8');
// Deterministic transport-state harness. Actual Chromium WebRTC runs in the
// compiled Co-op integration test; this harness controls clock and backpressure.
async function fixture(mode='coop',resume=false,guestCap=resume){
 let now=1000,seq=0,seed=0;
 const timers=new Map(),pcs=[],events=[],sent=[];
 class PC{
  constructor(cfg){assert.equal(cfg.iceServers.length,0);this.connectionState='new';this.iceConnectionState='new';this.iceGatheringState='complete';pcs.push(this);}
  createDataChannel(){return this.dc={readyState:'connecting',bufferedAmount:0,send:s=>sent.push(JSON.parse(s))};}
  async createOffer(){return {type:'offer',sdp:'test'};}
  async setLocalDescription(d){this.localDescription={toJSON:()=>d};}
  async setRemoteDescription(){this.connectionState='connected';this.iceConnectionState='connected';this.dc.readyState='open';this.dc.onopen();}
  close(){this.connectionState='closed';if(this.dc){this.dc.readyState='closed';this.dc.onclose?.();}}
  state(s){this.connectionState=s;this.iceConnectionState=s;this.onconnectionstatechange?.();}
  message(m){this.dc.onmessage({data:JSON.stringify(m)});}
 }
 const G={DEX_BY:{25:{name:'Pikachu'},1:{name:'Bulbasaur'}},I18n:{lang:'vi'}},window={};
 const context={G,window,location:{search:'?pkmsvvWifi=1'+(resume?'&pkmsvvWifiResume=1':'')},URLSearchParams,RTCPeerConnection:PC,TextEncoder,TextDecoder,
  crypto:{subtle:webcrypto.subtle,getRandomValues(a){for(let i=0;i<a.length;i++)a[i]=++seed&255;return a;}},
  btoa,atob,queueMicrotask,console:{warn(){},error(e){throw Error(e);}},Date:{now:()=>now},
  setTimeout(fn,ms){const id=++seq;timers.set(id,{at:now+ms,fn});return id;},clearTimeout:id=>timers.delete(id)};
 if(resume)vm.runInNewContext(source('wifi-resume.js'),context);
 vm.runInNewContext(source('wifi-bus.js'),context);
 const bus=G.LanBus;bus.on(m=>events.push(m));
 const room=await bus.request('create',{mode,dex:25});
 const offer=await bus.invitation(),v=await bus.decode(offer);
 const answer='PKMWIFI1.J.'+btoa(JSON.stringify({...v,resumeFrames:guestCap,description:{type:'answer',sdp:'test'}})).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 await bus.accept(answer);
 const pc=pcs[0];pc.message({t:'req',rid:1,action:'join',data:{id:room.id,dex:1}});
 G.Social={room:events.filter(e=>e.t==='room').at(-1).room};
 bus.on(m=>{if(m.t==='room')G.Social.room=m.room;});
 vm.runInNewContext(source('net-lan.js'),context);const peerEvents=[];
 G.Net.onPeer((u,m)=>peerEvents.push([u,m]));G.Net.open(room.id,true,room.host);
 await bus.request('open',{open:false});
 const advance=ms=>{now+=ms;for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.fn();}};
 return {G,bus,room,peer:v.guest,pc,events,peerEvents,sent,advance};
}
test('same reliable Wi-Fi channel recovers before fixed deadline with identity and ordered data intact',async()=>{
 const h=await fixture(),{G,bus,peer,pc}=h;
 assert.equal(G.Net.mode(peer),'direct');
 pc.state('disconnected');assert.equal(G.Net.mode(peer),'recovering');
 assert.equal(G.Social.room.members.length,2);assert.equal(G.Social.room.matchSerial,1);
 assert.equal(bus.send(peer,{k:'f',n:1}),true);assert.equal(bus.send(peer,{k:'f',n:2}),true);
 h.advance(20000);pc.state('connecting');pc.state('disconnected');
 assert.equal(G.Net.mode(peer),'recovering');
 h.advance(24000);pc.state('connected');
 assert.equal(G.Net.mode(peer),'direct');h.advance(100000);
 assert.equal(G.Social.room.members.length,2);assert.equal(G.Social.room.id,h.room.id);
 assert.deepEqual(h.sent.filter(x=>x.t==='data').map(x=>x.data.n),[1,2]);
 assert.deepEqual(h.peerEvents.map(x=>x[1]),['direct','recovering','direct']);
});
test('repeated disconnected/checking signals cannot extend the 45-second reservation',async()=>{
 const h=await fixture();h.pc.state('disconnected');h.advance(44000);h.pc.state('connecting');h.pc.state('disconnected');
 h.advance(1000);assert.equal(h.G.Social.room.members.length,1);assert.equal(h.G.Net.mode(h.peer),'closed');
 h.pc.state('connected');assert.equal(h.G.Net.mode(h.peer),'closed');
 assert.deepEqual(h.peerEvents.map(x=>x[1]),['direct','recovering','closed']);
});
test('closed channel, terminal ICE failure and reliable buffer overflow fail closed, not fake resume',async()=>{
 for(const cause of ['closed','failed','overflow']){
  const h=await fixture();h.pc.state('disconnected');
  if(cause==='closed')h.pc.close();
  else if(cause==='failed')h.pc.state('failed');
  else{h.pc.dc.bufferedAmount=2097152;assert.equal(h.bus.send(h.peer,{k:'f',ev:[['ov',{}]]}),false);}
  assert.equal(h.G.Social.room.members.length,1,cause);assert.equal(h.G.Net.mode(h.peer),'closed',cause);
  h.advance(46000);assert.equal(h.events.filter(e=>e.t==='room'&&e.room.members.length===1&&e.room.matchSerial===1).length,1,cause);
 }
});
test('explicit Host leave cancels grace; no later timer or stale link changes a new room',async()=>{
 const h=await fixture();h.pc.state('disconnected');await h.bus.request('leave');
 const fresh=await h.bus.request('create',{mode:'coop',dex:25});h.advance(50000);h.pc.state('connected');
 assert.notEqual(fresh.id,h.room.id);
 assert.equal(h.events.filter(e=>e.t==='room').at(-1).room.id,fresh.id);
 assert.equal(h.events.filter(e=>e.t==='room-closed').length,1);
});
test('competitive mode does not reserve a disconnected slot as normal Co-op',async()=>{
 const h=await fixture('eggrush');h.pc.state('disconnected');
 assert.equal(h.G.Net.mode(h.peer),'connecting');h.pc.close();
 assert.equal(h.G.Net.mode(h.peer),'closed');assert.equal(h.G.Social.room.members.length,1);
});


test('opted-in native frame journal is negotiated at room lock, raw bypass is rejected, old epoch cannot mutate new match',async()=>{
 const h=await fixture('coop',true),{G,bus,peer,pc,sent}=h;
 const got=[];G.Net.on((from,data)=>got.push({from,data}));
 assert.equal(G.Social.room.resumeFrames,true);
 const r=G.Social.room,scope=JSON.stringify([r.id,r.host,peer,1,'coop']);
 assert.equal(bus.resumeStatus(peer).tx,0);
 bus.send(peer,{k:'f',ev:[['ne',42]]});
 const wire=sent.filter(x=>x.t==='resume-packet').at(-1);
 assert.equal(wire.packet.scope,scope);assert.equal(wire.packet.seq,1);
 const f={v:1,t:'resume-data',scope,gen:0,from:peer,ack:1,seq:1,data:{k:'f',ev:[['h',42,13]]}};
 pc.message({t:'data',data:f.data});
 assert.equal(got.length,0);assert.equal(bus.resumeStatus(peer).rawRejected,1);
 pc.message({t:'resume-packet',packet:f});pc.message({t:'resume-packet',packet:f});
 assert.equal(got.length,1);assert.equal(got[0].data.ev[0][2],13);
 assert.equal(bus.resumeStatus(peer).pending,0);
 await bus.request('finish',{matchSerial:1});
 await bus.request('open',{open:false});
 assert.equal(bus.resumeStatus(peer).serial,2);
 pc.message({t:'resume-packet',packet:f});
 assert.equal(got.length,1);assert.equal(bus.resumeStatus(peer).staleRejected,1);
 assert.equal(bus.resumeStatus(peer).rx,0);
});
test('mixed capability or competitive room keeps original wire format',async()=>{
 for(const [mode,guestCap] of [['coop',false],['eggrush',true]]){
  const h=await fixture(mode,true,guestCap);
  assert.equal(h.G.Social.room.resumeFrames,false);assert.equal(h.bus.resumeStatus(h.peer),null);
  h.bus.send(h.peer,{k:'f',ev:[]});assert.equal(h.sent.at(-1).t,'data');
 }
});
test('native handler failure cannot be swallowed and acknowledged by journal',async()=>{
 const h=await fixture('coop',true),r=h.G.Social.room;
 let calls=0;h.G.Net.on(()=>{calls++;throw Error('partial effect');});
 const f={v:1,t:'resume-data',scope:JSON.stringify([r.id,r.host,h.peer,1,'coop']),gen:0,from:h.peer,ack:0,seq:1,data:{k:'f',ev:[['h',42,13]]}};
 h.pc.message({t:'resume-packet',packet:f});
 h.pc.message({t:'resume-packet',packet:f});
 assert.equal(calls,1);assert.equal(h.G.Net.mode(h.peer),'closed');
 assert.equal(h.G.Social.room.members.length,1);
 assert.equal(h.sent.some(x=>x.t==='resume-packet'&&x.packet.t==='resume-ack'),false);
});


function liveNative(h){
 h.G.Game={state:'playing',player:{hp:99}};
 h.G.Coop={active:true,resumeFlush(){h.bus.send(h.peer,{k:'f',ev:[['pending-native']]});}};
}
test('closed negotiated link reserves original actor and journal for a fixed 90 seconds then safely removes peer',async()=>{
 const h=await fixture('coop',true);liveNative(h);
 const actor=h.G.Game.player,old=h.pc;
 old.close();await Promise.resolve();
 assert.equal(h.bus.resumeFrozen,true);assert.equal(h.G.Net.mode(h.peer),'recovering');
 assert.equal(h.G.Social.room.members.length,2);assert.equal(h.bus.resumeStatus(h.peer).pending,1);
 assert.equal(h.G.Game.player,actor);
 const info=h.bus.repairInfo();assert.equal(info.until,91000);assert.equal(info.host,true);
 old.state('connected');assert.equal(h.bus.repairInfo().until,info.until,'stale old PC callback cannot reset deadline');
 const ticket=await h.bus.repairOffer();assert.match(ticket,/^PKMRESUME1\./);
 h.advance(89999);assert.equal(h.bus.resumeFrozen,true);
 h.advance(1);assert.equal(h.bus.resumeFrozen,false);assert.equal(h.G.Net.mode(h.peer),'closed');
 assert.equal(h.G.Social.room.members.length,1);
 assert.equal(h.events.filter(e=>e.t==='resume-ended'&&!e.ok).length,1);
 await assert.rejects(h.bus.repairAccept(ticket),/hết hạn/);
});
test('cancel and original Host finishing while detached invalidate reservation without reviving a peer',async()=>{
 for(const finish of [false,true]){
  const h=await fixture('coop',true);liveNative(h);h.pc.close();await Promise.resolve();
  assert.equal(h.bus.resumeFrozen,true);
  if(finish){
   const result=await h.bus.request('finish',{matchSerial:1});
   assert.equal(result.finishedSerial,1);assert.equal(result.open,true);
  }else assert.equal(h.bus.abortResume(),true);
  assert.equal(h.bus.resumeFrozen,false);assert.equal(h.G.Social.room.members.length,1);
  h.advance(100000);assert.equal(h.events.filter(e=>e.t==='resume-ended'&&!e.ok).length,1);
  assert.equal(h.bus.resumeStatus(h.peer),null);
 }
});

test('stale finish and no-op room lock cannot cancel a live replacement reservation',async()=>{
 const h=await fixture('coop',true);liveNative(h);h.pc.close();await Promise.resolve();
 const until=h.bus.repairInfo().until;
 await assert.rejects(h.bus.request('finish',{matchSerial:0}),/Lượt trận/);
 await h.bus.request('open',{open:false});
 assert.equal(h.bus.resumeFrozen,true);assert.equal(h.bus.repairInfo().until,until);
 assert.equal(h.G.Social.room.members.length,2);
});
test('native LAN loop patch freezes without depending on modified input handling',()=>{
 const upstream=path.join(__dirname,'../vendor/pokesurvivor/js/game.js');
 if(!fs.existsSync(upstream)){if(process.env.PKMSVV_BIG_UPDATE_QA==='1')assert.fail('Missing pinned vendor');return;}
 // Build integration mutates the vendor working tree. Test applying the
 // patch to the exact pinned Git blob, never apply it twice to compiled input.
 let original=require('node:child_process').execFileSync('git',['show','HEAD:js/game.js'],{cwd:path.dirname(path.dirname(upstream)),encoding:'utf8'}).replace(/\r\n/g,'\n');
 const script=fs.readFileSync(path.join(__dirname,'../scripts/patch-lan.cjs'),'utf8');
 const a=script.indexOf("once('js/game.js',"),b=script.indexOf("\nwrite('js/net/social.js'",a);
 assert.ok(a>=0&&b>a);
 const snippet=script.slice(a,b);
 for(const enabled of ['0','1']){
  let composed=original;
  composed=composed.replace('    G.Pad.poll(real);\n    handleKeys();','    G.Pad.poll(real);\n    G.Input.controllerGuard?.();\n    handleKeys();');
  vm.runInNewContext(snippet,{process:{env:{PKMSVV_BIG_UPDATE_QA:enabled}},once(p,from,to){
   assert.equal(p,'js/game.js');assert.equal(composed.split(from).length,2);composed=composed.replace(from,to);
  }});
  new vm.Script(composed);
  assert.equal(composed.includes('if(G.LanBus?.resumeFrozen){last=ts;G.Input.endFrame();return;}'),enabled==='1');
  const x=composed.indexOf('  let lanFrameAt=0;'),y=composed.indexOf('\n  function frame(ts)',x);
  assert.ok(x>=0&&y>x);
  let frameCalls=0,endCalls=0,rafCalls=0;
  const ctx={state:'playing',last:0,loopErrs:0,errRun:0,document:{hidden:false},G:{LanBus:{resumeFrozen:true},Input:{endFrame(){endCalls++;}}},
   requestAnimationFrame(){rafCalls++;},frame(){frameCalls++;}};
  vm.runInNewContext(composed.slice(x,y)+'\nloop(100);G.LanBus.resumeFrozen=false;loop(150);',ctx);
  assert.equal(rafCalls,2);assert.equal(frameCalls,enabled==='1'?1:2);assert.equal(endCalls,enabled==='1'?1:0);
  if(enabled==='1')assert.equal(ctx.last,100);
 }
});

test('Wi-Fi bot picks preserve real slot identity, reject guests and freeze after start',async()=>{
 const {bus,pc,sent,peer}=await fixture('coop');await bus.request('open',{open:true});
 const room=await bus.request('addBot',{dex:25}),bot=room.members.find(m=>m.bot),before=room.members.filter(m=>!m.bot).map(m=>JSON.stringify(m));
 const changed=await bus.request('setBot',{uid:bot.uid,dex:1});assert.equal(changed.members.length,3);assert.equal(changed.members.find(m=>m.uid===bot.uid).dex,1);assert.deepEqual(changed.members.filter(m=>!m.bot).map(m=>JSON.stringify(m)),before);
 pc.message({t:'req',rid:901,action:'setBot',data:{uid:bot.uid,dex:25}});assert.equal(sent.find(m=>m.rid===901)?.ok,false);
 for(const data of [{uid:peer,dex:25},{uid:bot.uid,dex:999999},{uid:bot.uid,dex:'25'}])await assert.rejects(bus.request('setBot',data));
 await bus.request('open',{open:false});await assert.rejects(bus.request('setBot',{uid:bot.uid,dex:25}));
});
