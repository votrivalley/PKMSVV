'use strict';
// Real Chromium WebRTC using the normal source lobby/transport scripts.
// Only the HTML fixture opts into v3. Exact directory state machine, node
// WebSocket adapter, separate loopback origins; no Worker or public deploy.
// The Worker adapter is tested independently in workerd.test.mjs.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{WebSocketServer}=require('ws');
const {once}=require('node:events');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const {Directory}=await import('../services/coop2-directory/directory.mjs');
 const stunProbe=process.env.PKMSVV_COOP2_STUN_PROBE==='1';
 let clockOffset=0;
 const dir=new Directory({now:()=>Date.now()+clockOffset}),wss=new WebSocketServer({noServer:true,maxPayload:18000,perMessageDeflate:false});
 let accepted=0,endpoint='',browser,timer;
 const frames=[],errors=[],servers=[],contexts=[];
 const listen=async server=>{server.listen(0,'127.0.0.1');await once(server,'listening');servers.push(server);return 'http://127.0.0.1:'+server.address().port;};
 const directory=http.createServer((req,res)=>{res.writeHead(404);res.end();});
 const directoryURL=await listen(directory);endpoint=directoryURL.replace('http:','ws:')+'/pair';
 const source=fs.readFileSync(path.join(__dirname,'../tools/coop2-lab.html'),'utf8');
 const scripts=new Set(['wifi-bus.js','social-lan.js','simple-pair.js','wifi-ui.js']);
 const origins=new Set();
 const unexpected=[];
 async function staticClient(){
  const s=http.createServer((req,res)=>{
   if(req.headers.host!=='127.0.0.1:'+s.address().port){res.writeHead(403);return res.end();}
   const file=new URL(req.url,'http://127.0.0.1').pathname.slice(1);
   res.setHeader('Cache-Control','no-store');
   if(!file){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end(source.replace('<meta name="coop2-lab">','<meta name="coop2-directory-v3-lab" content="'+endpoint+'"'+(stunProbe?' data-stun="cloudflare"':'')+'>'));
   }
   if(scripts.has(file)){res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync(path.join(__dirname,'../src/lan',file)));}
   res.writeHead(404);res.end();
  });
  s.on('upgrade',(req,socket)=>{unexpected.push(req.url);socket.destroy();});
  const origin=await listen(s);origins.add(origin);return origin;
 }
 directory.on('upgrade',(req,socket,head)=>{
  if(req.url!=='/pair'||req.headers.host!==new URL(directoryURL).host||!origins.has(req.headers.origin))return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
  wss.handleUpgrade(req,socket,head,ws=>{
   accepted++;
   const adapter={get readyState(){return ws.readyState;},serializeAttachment(){},send(s){ws.send(s);},close(code,reason){ws.close(code,reason);}};
   ws.on('message',(buf,binary)=>{const raw=binary?buf:buf.toString();try{frames.push(JSON.parse(raw).t);}catch{}dir.message(adapter,raw);});
   ws.on('close',()=>dir.disconnected(adapter));ws.on('error',()=>dir.disconnected(adapter));dir.open(adapter);
  });
 });
 timer=setInterval(()=>dir.reap(),100);
 try{
  const web=await staticClient(),android=await staticClient();
  browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||undefined});
  async function page(origin,square){
   const c=await browser.newContext({viewport:square?{width:720,height:720}:{width:844,height:390},hasTouch:square});
   contexts.push(c);const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{
    window.__directoryRTC=[];const Native=window.RTCPeerConnection;
    window.RTCPeerConnection=class extends Native{
     constructor(...args){super(...args);window.__directoryRTC.push(this);}
    };
   });
   await p.goto(origin+'/?pkmsvvWifi=1');await p.waitForFunction(()=>G.SimplePair?.protocol===3&&G.SimplePair.enabled);
   return p;
  }
  const p=await page(web,false),q=await page(android,true),r=await page(android,true);
  const report=[];
  async function eventually(fn,message){for(let i=0;i<100;i++){if(fn())return;await wait(20);}assert.ok(fn(),message);}
  async function request(g,code){
   await g.selectOption('#mode','coop');await g.click('#join');await g.fill('.pkmsvv-wifi-panel textarea',code);await g.press('.pkmsvv-wifi-panel textarea','Enter');
   await g.getByText('Chờ chủ phòng chấp nhận…',{exact:true}).waitFor({timeout:6000});
  }
  for(const [host,guest,label] of [[p,q,'web-to-android-layout'],[q,p,'android-layout-to-web']]){
   await host.selectOption('#mode','coop');await host.click('#create');await host.waitForFunction(()=>G.SimplePair.code);
   const code=await host.evaluate(()=>G.SimplePair.code);assert.match(code,/^[1-9]\d{5}$/);
   assert.equal(dir.hosts.length,1);
   const beforeOffers=frames.filter(x=>x==='offer').length;
   const beforePCs=await host.evaluate(()=>__directoryRTC.length);
   await request(r,code);await host.locator('#coop2-approval-list button[id^="coop2-reject-"]').waitFor();
   assert.equal(await host.evaluate(()=>G.Social.room.members.length),1);
   await host.locator('#coop2-approval-list button[id^="coop2-reject-"]').click();
   await r.getByText('Chủ phòng đã từ chối yêu cầu.',{exact:true}).waitFor();await r.click('[data-back]');
   await host.waitForFunction(()=>!document.getElementById('coop2-approval-list'));
   assert.equal(frames.filter(x=>x==='offer').length,beforeOffers,'Reject must never create an SDP offer');
   await request(r,code);await host.locator('#coop2-approval-list').waitFor();
   await r.click('[data-back]');await host.waitForFunction(()=>!document.getElementById('coop2-approval-list'));
   assert.equal(frames.filter(x=>x==='offer').length,beforeOffers,'Guest cancel must not produce offer');
   await request(guest,code);await host.locator('#coop2-approval-list button[id^="coop2-approve-"]').waitFor();
   assert.equal(await host.evaluate(()=>G.Social.room.members.length),1);
   assert.equal(frames.filter(x=>x==='offer').length,beforeOffers,'No SDP before approval');
   assert.equal(await host.evaluate(()=>__directoryRTC.length),beforePCs,'No ICE or STUN before approval');
   // Exercise keyboard activation as well as touch/landscape layout.
   const approve=host.locator('#coop2-approval-list button[id^="coop2-approve-"]');
   await approve.focus();await host.keyboard.press('Enter');
   await guest.waitForSelector('#coop2-ready',{timeout:25000});await host.waitForFunction(()=>G.Social.room.members.length===2);
   assert.equal(frames.filter(x=>x==='offer').length,beforeOffers+1);
   assert.equal(await guest.evaluate(()=>G.LanBus.transport()),'webrtc');
   const iceEvidence=await Promise.all([host,guest].map(p=>p.evaluate(async()=>{
    const pc=[...__directoryRTC].reverse().find(pc=>pc.connectionState!=='closed');
    if(!pc)throw Error('Missing actual RTC connection');
    const cfg=pc.getConfiguration(),stats=await pc.getStats();
    const types=[...new Set([...stats.values()].filter(x=>x.type==='local-candidate').map(x=>x.candidateType))].sort();
    const candidateTypes=[...new Set([...String(pc.localDescription?.sdp||'').matchAll(/ typ (host|srflx|prflx|relay)(?: |[\r\n])/g)].map(m=>m[1]))].sort();
    // Report no network addresses, tokens, SDP or peer IDs.
    return {servers:cfg.iceServers.map(s=>s.urls).flat(),policy:cfg.iceTransportPolicy,types,candidateTypes};
   })));
   for(const ice of iceEvidence){
    assert.deepEqual(ice.servers,stunProbe?['stun:stun.cloudflare.com:3478']:[]);
    assert.equal(ice.policy,'all');assert.ok(!ice.types.includes('relay')&&!ice.candidateTypes.includes('relay'));
   }
   const srflxObserved=iceEvidence.map(x=>x.types.includes('srflx')||x.candidateTypes.includes('srflx'));
   assert.equal(await guest.evaluate(()=>G.DB.save.partner),25);
   assert.equal(await host.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await guest.click('#coop2-ready');await host.waitForFunction(()=>G.Social.room.members.every(m=>m.uid===G.Social.room.host||m.ready));
   const before=accepted;await host.click('#lobby-start');await guest.waitForFunction(()=>!G.Social.room.open);
   await eventually(()=>dir.size===0,'directory released on start');
   await guest.evaluate(()=>{window.v3Seen=[];G.LanBus.on(m=>{if(m.t==='data'&&m.data?.v3Lab===true)v3Seen.push(m.data.n);});});
   await host.evaluate(()=>{for(let n=0;n<40;n++)G.LanBus.send(G.Social.room.members[1].uid,{v3Lab:true,n});});
   await guest.waitForFunction(()=>v3Seen.length===40);
   assert.deepEqual(await guest.evaluate(()=>v3Seen),Array.from({length:40},(_,i)=>i));assert.equal(accepted,before);
   await host.evaluate(()=>G.Social.finishMatch());await guest.waitForFunction(()=>G.Social.room.open&&G.Social.room.finishedSerial===1);await host.waitForFunction(()=>G.SimplePair.code);
   assert.equal(accepted,before+1);assert.equal(dir.hosts.length,1);
   await host.click('#leave');await guest.waitForFunction(()=>!G.Social.room);
   await eventually(()=>dir.size===0,'directory released on leave');
   report.push({label,stunConfigured:stunProbe,srflxObserved,relay:false,realRTC:true,approvalRequired:true,rejectionBeforeOffer:true,cancelBeforeOffer:true,keyboardApproval:true,orderedFrames:40,directoryReleased:true,nextLobbyRegisteredOnce:true,savePartnerUnchanged:true,compiledGame:false,physicalDevices:false});
  }
  // Expire the real directory room using only the server's injected clock.
  // The browser sees a genuine close frame; it must not advertise a stale code
  // or silently reopen a room. Renewal must be an explicit host action.
  await p.selectOption('#mode','coop');await p.click('#create');await p.waitForFunction(()=>G.SimplePair.code);
  const old=await p.evaluate(()=>G.SimplePair.code),beforeExpiry=accepted;
  clockOffset+=300001;dir.reap();
  await p.getByText('Mã phòng đã hết hạn',{exact:false}).waitFor();
  assert.equal(await p.evaluate(()=>G.SimplePair.code),'');
  assert.equal(await p.locator('#copy-code').count(),0);
  assert.equal(accepted,beforeExpiry);
  await requestOldCode(q,old);
  await p.locator('#retry-host').click();await p.waitForFunction(()=>G.SimplePair.code);
  assert.equal(accepted,beforeExpiry+2);
  assert.equal(dir.hosts.length,1);
  await p.click('#leave');await eventually(()=>dir.size===0,'renewed directory released');
  async function requestOldCode(guest,code){
   await guest.selectOption('#mode','coop');await guest.click('#join');await guest.fill('.pkmsvv-wifi-panel textarea',code);await guest.press('.pkmsvv-wifi-panel textarea','Enter');
   await guest.getByText('Không tìm thấy phòng. Hãy xin chủ phòng mã mới.',{exact:true}).waitFor();
   await guest.click('[data-back]');
  }
  console.log('COOP2_EXPIRED_CODE_RENEW_PASS');
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  assert.ok(frames.every(t=>['host','join','offer','answer','reject'].includes(t)),'No gameplay frames through directory');
  console.log('COOP2_V3_CLIENT_LAB_PASS='+JSON.stringify(report));
  if(stunProbe)console.log('COOP2_STUN_OBSERVATION='+JSON.stringify({candidateObserved:report.every(r=>r.srflxObserved.every(Boolean)),externalSTUN:true,independentNetworks:false,physicalDevices:false}));
 }finally{clearInterval(timer);for(const c of contexts)await c.close();await browser?.close();for(const ws of wss.clients)ws.terminate();wss.close();for(const s of servers)s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
