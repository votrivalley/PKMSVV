'use strict';
// Real compiled Web and Android root pages, separate signaling-only lab.
// The disposable HTTP origins inject the opt-in meta tag ONLY into test HTML.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),http=require('node:http');
const {WebSocket}=require('ws'),{once}=require('node:events');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),lab=require('../tools/coop2-lab.cjs');
(async()=>{
 const v3=process.env.PKMSVV_COOP2_V3==='1',metaName=v3?'coop2-directory-v3-lab':'coop2-lab',directoryLab=v3?require('../tools/coop2-v3-lab.cjs'):lab;
 const web=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const android=await startServer({root:path.resolve('mobile/www'),host:'127.0.0.1',port:0});
 // Serve the unchanged compiled assets through two real loopback HTTP origins.
 // Only their entry document gains the test meta and exact signaling CSP.
 // No Playwright route interception, no remote proxying, no game WebSockets.
 let endpoint;
 const unexpectedUpgrades=[];
 async function testOrigin(backend,entry){
  const server=http.createServer((req,res)=>{
   if(req.headers.host!=='127.0.0.1:'+server.address().port||!['GET','HEAD'].includes(req.method)){res.writeHead(403);res.end();return;}
   const pathname=new URL(req.url,'http://127.0.0.1').pathname;
   const upstream=http.request({hostname:'127.0.0.1',port:backend.port,path:req.url,method:req.method,headers:{'accept-encoding':'identity'}},r=>{
    const headers={...r.headers};
    if(pathname!==entry||req.method!=='GET'||r.statusCode!==200){res.writeHead(r.statusCode,headers);r.pipe(res);return;}
    const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>{
     const html=Buffer.concat(chunks).toString('utf8');
     if(!endpoint||!/<head>/i.test(html)||!headers['content-security-policy']||!/connect-src[^;]*;/.test(headers['content-security-policy'])){res.writeHead(500);res.end('Unexpected test entry');return;}
     headers['content-security-policy']=headers['content-security-policy'].replace(/connect-src[^;]*;/,"connect-src 'self' "+endpoint+";");
     delete headers['content-encoding'];delete headers['transfer-encoding'];
     const body=html.replace(/<head>/i,'<head><meta name="'+metaName+'" content="'+endpoint+'">');
     headers['content-length']=Buffer.byteLength(body);
     res.writeHead(200,headers);res.end(body);
    });
   });
   upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});
   upstream.end();
  });
  server.on('upgrade',(req,socket)=>{unexpectedUpgrades.push(req.url==='/pair'?'pair':'other');socket.destroy();});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
 }
 const webOrigin=await testOrigin(web,'/ai/game/'),androidOrigin=await testOrigin(android,'/index.html');
 const origins={web:webOrigin.url,android:androidOrigin.url};
 const dir=await directoryLab({additionalOrigins:Object.values(origins)});
 endpoint=dir.url.replace('http:','ws:')+'/pair';
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const report=[],errors=[],telemetry=[],probes=[];
 const errorKind=value=>String(value||'').match(/(?:net::)?ERR_[A-Z_]+|(?:[Uu]nexpected response code|[Ss]tatus code|[Rr]esponse code):? \d{3}/)?.[0]||'socket-error';
 const evidence='dist/coop2-cross-origin-qa'+(v3?'/v3':'');fs.mkdirSync(evidence,{recursive:true});
 assert.equal(new Set([...Object.values(origins),dir.url]).size,3);
 async function prepare(platform){
  const origin=origins[platform],pathname=platform==='web'?'/ai/game/':'/index.html';
  const context=await browser.newContext({viewport:platform==='android'?{width:720,height:720}:{width:1280,height:800},hasTouch:platform==='android',serviceWorkers:'block'});
  const p=await context.newPage();
  const events=[],signals=[];
  p.on('pageerror',e=>errors.push(platform+': '+e.message));
  p.on('console',msg=>{if(msg.type()==='error'&&/security policy|websocket|refused to connect/i.test(msg.text()))events.push({event:'browser-network-error',category:/security policy|refused to connect/i.test(msg.text())?'policy':'socket',reason:errorKind(msg.text())});});
  p.on('websocket',ws=>{
   const direct=ws.url()===endpoint;
   signals.push({directory:direct});
   ws.on('socketerror',message=>events.push({event:'socket-error',directory:direct,reason:errorKind(message)}));
   ws.on('close',()=>events.push({event:'socket-close',directory:direct}));
   for(const [name,direction] of [['framesent','sent'],['framereceived','received']])ws.on(name,frame=>{
    if(!direct)return;
    try{const m=JSON.parse(frame.payload);if(['host','join','code','offer','answer','cancel','reject'].includes(m.t))events.push({event:direction,kind:m.t});}catch{}
   });
  });
  const cdp=await context.newCDPSession(p);await cdp.send('Network.enable');
  const socketIds=new Set();
  cdp.on('Network.webSocketCreated',m=>{if(m.url===endpoint)socketIds.add(m.requestId);});
  cdp.on('Network.webSocketHandshakeResponseReceived',m=>{if(socketIds.has(m.requestId))events.push({event:'handshake',status:m.response.status});});
  await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');
   window.__coop2CspEvents=[];document.addEventListener('securitypolicyviolation',e=>window.__coop2CspEvents.push({directive:e.effectiveDirective}));
  });
  await p.goto(origin+pathname+'?pkmsvvWifi=1',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>window.G?.DB?.save&&G.SimplePair?.enabled&&G.LanBus.transport()==='webrtc',null,{timeout:45000});
  await p.evaluate(async()=>{
   const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true});
   s.owned={...s.owned,25:{at:1},4:{at:1}};await G.DB.commit(true);G.MenuUI.open();
  });
  assert.equal(await p.locator('meta[name="'+metaName+'"]').getAttribute('content'),endpoint,'test directory injection mismatch');
  if(v3)assert.equal(await p.evaluate(()=>G.SimplePair.protocol),3);
  return {p,context,platform,events,signals};
 }
 try{
  // Prove the independent directory accepts the exact two document Origins,
  // then prove Chromium itself can open it without registering a fake room.
  for(const [platform,origin] of Object.entries(origins)){
   const ws=new WebSocket(endpoint,{origin,handshakeTimeout:5000});
   await once(ws,'open');ws.close();await once(ws,'close');
   probes.push({platform,node:true});
  }
  for(const side of ['web','android']){
   const host=await prepare(side),guest=await prepare(side==='web'?'android':'web');
   try{
    const [h,g]=[host.p,guest.p];
    for(const client of [host,guest]){
     const result=await client.p.evaluate(url=>new Promise(resolve=>{
      const ws=new WebSocket(url);
      const finish=ok=>{clearTimeout(timer);ws.close();resolve(ok);};
      const timer=setTimeout(()=>finish(false),5000);
      ws.onopen=()=>finish(true);ws.onerror=()=>finish(false);
     }),endpoint);
     probes.push({platform:client.platform,browser:result});
     assert.equal(result,true,'Browser transport preflight '+client.platform);
    }
    assert.equal(dir.rooms.size,0,'preflight must never create rooms');
    await h.evaluate(()=>window.PKMSVVCoop.open('coop'));
    await h.locator('#pkmsvv-coop-actions [data-role="host"]').click();
    await h.waitForFunction(()=>G.Social.room?.isHost&&G.Social.room.simple===2&&G.Social.room.open,null,{timeout:15000});
    await h.waitForSelector('#coop2-line',{timeout:15000});
    await h.waitForFunction(()=>G.SimplePair.code,null,{timeout:20000});
    assert.ok(host.signals.some(x=>x.directory),'Host never opened the independent directory');
    assert.equal(dir.rooms.size,1,'Host code not registered in independent directory');
    const code=await h.evaluate(()=>G.SimplePair.code);assert.match(code,/^[1-9]\d{5}$/);
    await g.evaluate(()=>window.PKMSVVCoop.open('coop'));
    await g.locator('#pkmsvv-coop-actions [data-role="join"]').click();
    const offersBefore=v3?dir.admission().offers:0;
    await g.fill('.pkmsvv-wifi-panel textarea',code);await g.press('.pkmsvv-wifi-panel textarea','Enter');
    if(v3){
     const approve=h.locator('#coop2-approval-list button[id^="coop2-approve-"]');await approve.waitFor({timeout:15000});
     assert.equal(dir.admission().offers,offersBefore,'No offer before explicit approval');
     await approve.focus();await h.keyboard.press('Enter');
    }
    await g.waitForSelector('#coop2-ready',{timeout:25000});
    await h.waitForFunction(()=>G.Social.room.members.length===2);
    assert.ok(guest.signals.some(x=>x.directory),'Guest never used independent directory');
    assert.ok(host.signals.every(x=>x.directory)&&guest.signals.every(x=>x.directory),'unexpected non-directory WebSocket');
    await h.selectOption('#coop2-pick','4');
    await h.waitForFunction(()=>G.Social.room.members.find(m=>m.uid===G.LanBus.uid).dex===4);
    await h.evaluate(async()=>{for(let i=0;i<2;i++)await G.LanBus.request('addBot');});
    await g.click('#coop2-ready');await h.click('#lobby-start',{timeout:10000});
    for(const p of [h,g])await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:20000});
    for(const p of [h,g])await p.evaluate(()=>document.querySelector('.pkmsvv-berry-overlay button[data-back]')?.click());
    for(const p of [h,g])await p.waitForFunction(()=>G.Game.st.time>0,null,{timeout:20000});
    await h.waitForFunction(()=>G.Game.st.time>3,null,{timeout:20000});
    const actual=await h.evaluate(()=>({uid:G.Game.player.uid,x:G.Game.player.x,y:G.Game.player.y,players:G.Coop.players().length,dex:G.Game.player.mon.dex,savePartner:G.DB.save.partner}));
    assert.equal(actual.players,4);assert.equal(actual.dex,4);assert.equal(actual.savePartner,25);
    await g.waitForFunction(a=>{const m=G.Coop.mate(a.uid);return m&&Math.hypot(m.pl.x-a.x,m.pl.y-a.y)<10;},actual,{timeout:15000});
    for(let i=0;dir.rooms.size&&i<100;i++)await new Promise(r=>setTimeout(r,20));
    assert.equal(dir.rooms.size,0);
    if(v3)assert.equal(dir.sessions,0);
    report.push({host:side,guest:guest.platform,protocol:v3?3:2,approvalRequired:v3,realRTC:true,compiledGame:true,physicalDevices:false,players:4,directoryReleased:true,savePartnerUnchanged:true});
   }catch(err){
    for(const c of [host,guest]){
     const state=await c.p.evaluate(()=>({enabled:!!G.SimplePair?.enabled,room:!!G.Social?.room,host:!!G.Social?.room?.isHost,simple:G.Social?.room?.simple??null,open:G.Social?.room?.open??null,mode:G.Social?.room?.mode??null,hasCode:!!G.SimplePair?.code,lobby:!!document.getElementById('coop2-line'),game:G.Game?.state,csp:window.__coop2CspEvents||[]})).catch(()=>null);
     telemetry.push({platform:c.platform,state,events:c.events,signals:c.signals});
    }
    const diagnostic={directoryRooms:dir.rooms.size,admission:dir.admission(),probes,unexpectedUpgrades,telemetry,errors:errors.length};
    fs.writeFileSync(evidence+'/failure.json',JSON.stringify(diagnostic,null,2));
    console.error('COOP2_CROSS_ORIGIN_GAME_FAILURE='+JSON.stringify(diagnostic));throw err;
   }finally{await host.context.close();await guest.context.close();}
  }
  assert.deepEqual(unexpectedUpgrades,[],'static game origins must not serve gameplay sockets');
  assert.deepEqual(errors,[]);
  fs.mkdirSync('dist/coop2-cross-origin-qa',{recursive:true});fs.writeFileSync('dist/coop2-cross-origin-qa/report.json',JSON.stringify(report,null,2));
  console.log('COOP2_CROSS_ORIGIN_GAME_PASS='+JSON.stringify(report));
 }finally{await browser.close();dir.close();await webOrigin.close();await androidOrigin.close();await web.close();await android.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
