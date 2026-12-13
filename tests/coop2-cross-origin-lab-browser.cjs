'use strict';
// Real RTC across three distinct loopback origins. No deployed services,
// native APK claims, saved user profiles, or gameplay relay.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{WebSocket}=require('ws'),lab=require('../tools/coop2-lab.cjs');
const {once}=require('node:events');
(async()=>{
 const servers=[],contexts=[],errors=[],requests=[],report=[];
 let directory,browser,endpoint;
 const pageSource=fs.readFileSync(path.join(__dirname,'../tools/coop2-lab.html'),'utf8');
 const scripts=new Set(['wifi-bus.js','social-lan.js','simple-pair.js','wifi-ui.js']);
 async function staticClient(){
  const server=http.createServer((req,res)=>{
   const file=new URL(req.url,'http://127.0.0.1').pathname.slice(1);
   res.setHeader('Cache-Control','no-store');
   if(!file){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(pageSource.replace('<meta name="coop2-lab">','<meta name="coop2-lab" content="'+endpoint+'">'));}
   if(scripts.has(file)){res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync(path.join(__dirname,'../src/lan',file)));}
   res.writeHead(404);res.end();
  });
  server.on('upgrade',(req,socket)=>{requests.push(req.url);socket.destroy();});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);
  return 'http://127.0.0.1:'+server.address().port;
 }
 try{
  const web=await staticClient(),android=await staticClient();
  directory=await lab({additionalOrigins:[web,android]});endpoint=directory.url.replace('http:','ws:')+'/pair';
  assert.equal(new Set([web,android,directory.url]).size,3);
  const bad=new WebSocket(endpoint,{origin:'https://example.org'});
  await assert.rejects(once(bad,'open'),/403/);
  browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||undefined});
  async function prepare(origin,square){
   const c=await browser.newContext({viewport:square?{width:720,height:720}:{width:844,height:390},hasTouch:square});
   contexts.push(c);const p=await c.newPage();
   p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(origin+'/?pkmsvvWifi=1');
   await p.waitForFunction(()=>window.G?.SimplePair?.enabled);
   return p;
  }
  const p=await prepare(web,false),q=await prepare(android,true);
  for(const [host,guest,label] of [[p,q,'web-to-android-layout'],[q,p,'android-layout-to-web']]){
   await host.selectOption('#mode','coop');await host.click('#create');await host.waitForFunction(()=>G.SimplePair.code);
   const code=await host.evaluate(()=>G.SimplePair.code);assert.match(code,/^[1-9]\d{5}$/);
   await guest.selectOption('#mode','coop');await guest.click('#join');await guest.fill('textarea',code);await guest.press('textarea','Enter');
   await guest.waitForSelector('#coop2-ready',{timeout:20000});
   await host.waitForFunction(()=>G.Social.room.members.length===2);
   assert.equal(await host.evaluate(()=>G.LanBus.transport()),'webrtc');
   assert.equal(await guest.evaluate(()=>G.LanBus.transport()),'webrtc');
   await guest.click('#coop2-ready');await host.waitForFunction(()=>G.Social.room.members.every(m=>m.uid===G.Social.room.host||m.ready));
   const admissionBefore=directory.admission().accepted;
   await host.click('#lobby-start');await guest.waitForFunction(()=>!G.Social.room.open);
   assert.equal(directory.rooms.size,0,'directory must be released before data exchange');
   await guest.evaluate(()=>{window.seen=[];G.LanBus.on(m=>{if(m.t==='data'&&m.data?.crossLab===true)seen.push(m.data.n);});});
   await host.evaluate(()=>{for(let n=0;n<40;n++)G.LanBus.send(G.Social.room.members[1].uid,{crossLab:true,n});});
   await guest.waitForFunction(()=>seen.length===40);
   assert.deepEqual(await guest.evaluate(()=>seen),Array.from({length:40},(_,i)=>i));
   // The original compiled regression re-registered the closed room even
   // after the battle started. Detect new sockets, not just empty UI/code.
   assert.equal(directory.admission().accepted,admissionBefore,'closed room must never re-register');
   assert.equal(directory.rooms.size,0);
   assert.equal(await host.evaluate(()=>!!G.SimplePair.code),false);
   await host.evaluate(()=>G.Social.finishMatch());
   await guest.waitForFunction(()=>G.Social.room.open&&G.Social.room.finishedSerial===1);
   await host.waitForFunction(()=>G.SimplePair.code);
   const nextCode=await host.evaluate(()=>G.SimplePair.code);
   assert.equal(directory.rooms.size,1);assert.ok(directory.rooms.has(nextCode));
   assert.equal(directory.admission().accepted,admissionBefore+1,'exactly one registration for the next lobby');
   await host.click('#leave');await guest.waitForFunction(()=>!G.Social.room);
   // The remote close message can precede server-side socket teardown.
   for(let i=0;directory.rooms.size&&i<50;i++)await new Promise(r=>setTimeout(r,20));
   assert.equal(directory.rooms.size,0,'leave must release the next room');
   assert.equal(directory.admission().accepted,admissionBefore+1,'leave must not open a new directory socket');
   report.push({label,distinctOrigins:true,realRTC:true,orderedFrames:40,directoryReleased:true,nextLobbyRegisteredOnce:true,leaveReleased:true,physicalDevices:false,compiledGame:false});
  }
  assert.deepEqual(requests,[],'static clients must not serve /pair or other WebSockets');
  assert.deepEqual(errors,[]);
  console.log('COOP2_CROSS_ORIGIN_LAB_PASS='+JSON.stringify(report));
 }finally{for(const c of contexts)await c.close();await browser?.close();directory?.close();for(const s of servers)s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
