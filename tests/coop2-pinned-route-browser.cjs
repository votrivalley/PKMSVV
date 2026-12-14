'use strict';
// Compiled production route/CSP test. Game documents use disposable local TLS.
// Live mode uses only the explicitly approved real WSS, no DNS override for it.
// Default fixture mode has no external directory traffic.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),https=require('node:https'),http=require('node:http'),crypto=require('node:crypto'),{once}=require('node:events');
const {WebSocketServer}=require('ws'),{chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const webOrigin='https://pkmsvv-web.pages.dev',androidOrigin='https://localhost',pcOrigin='http://127.0.0.1:37816';
const live=process.env.PKMSVV_COOP2_LIVE_QA==='1';
const hostName=live?'pkmsvv-coop2-directory.ronbuff08-0a9.workers.dev':'pkmsvv-coop2-directory.fixture-account.workers.dev',pin='wss://'+hostName+'/pair';
const origins=[webOrigin,androidOrigin,pcOrigin];
const routes={web:[webOrigin,'/game/'],android:[androidOrigin,'/index.html'],pc:[pcOrigin,'/game/']};
const out='dist/coop2-pinned-route-qa'+(live?'/live':'');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 assert.equal(process.env.PKMSVV_COOP2_DIRECTORY_URL,pin,'Unexpected compile-time pin');
 if(live)assert.equal(process.env.PKMSVV_COOP2_FREE_PLAN_CONFIRMED,'1');
 assert.equal(fs.readFileSync('dist/lan/game/js/app.min.js').includes(Buffer.from(pin)),true);
 assert.deepEqual(fs.readFileSync('dist/lan/game/js/app.min.js'),fs.readFileSync('mobile/www/js/app.min.js'));
 const {Directory}=await import('../services/coop2-directory/directory.mjs'),dir=new Directory();
 const wss=new WebSocketServer({noServer:true,maxPayload:18000,perMessageDeflate:false});
 const web=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:37816});
 const android=await startServer({root:path.resolve('mobile/www'),host:'127.0.0.1',port:0});
 const key=fs.readFileSync(process.env.PKMSVV_QA_TLS_KEY),cert=fs.readFileSync(process.env.PKMSVV_QA_TLS_CERT);
 const tls=new crypto.X509Certificate(cert);
 const spki=crypto.createHash('sha256').update(tls.publicKey.export({type:'spki',format:'der'})).digest('base64');
 const stats={upgrades:0,offers:0,answers:0,unexpected:0};
 const server=https.createServer({key,cert},(req,res)=>{
  const host=req.headers.host;
  if(!live&&host===hostName){res.writeHead(426);res.end();return;}
  const target=host==='pkmsvv-web.pages.dev'?web:host==='localhost'?android:null;
  if(!target||!['GET','HEAD'].includes(req.method)){res.writeHead(403);res.end();return;}
  const upstream=http.request({hostname:'127.0.0.1',port:target.port,path:req.url,method:req.method,headers:{'accept-encoding':'identity'}},r=>{
   const h={...r.headers};
   // Android Capacitor root uses its actual HTML policy rather than an
   // artificial Node static-server response policy. Do not rewrite the HTML.
   if(target===android)delete h['content-security-policy'];
   res.writeHead(r.statusCode,h);r.pipe(res);
  });upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});upstream.end();
 });
 server.on('upgrade',(req,socket,head)=>{
  if(live||req.headers.host!==hostName||req.url!=='/pair'||!origins.includes(req.headers.origin)){stats.unexpected++;socket.destroy();return;}
  wss.handleUpgrade(req,socket,head,ws=>{
   stats.upgrades++;
   const adapter={get readyState(){return ws.readyState;},serializeAttachment(){},send(s){ws.send(s);},close(code,reason){ws.close(code,reason);}};
   ws.on('message',(buf,binary)=>{const raw=binary?buf:buf.toString();try{const t=JSON.parse(raw).t;if(t==='offer')stats.offers++;if(t==='answer')stats.answers++;}catch{}dir.message(adapter,raw);});
   ws.on('error',()=>dir.disconnected(adapter));ws.on('close',()=>dir.disconnected(adapter));dir.open(adapter);
  });
 });
 server.listen(443,'::');await once(server,'listening');
 const timer=setInterval(()=>dir.reap(),100);
 let browser;const report=[],diagnostics=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome',args:['--no-proxy-server','--host-resolver-rules=MAP pkmsvv-web.pages.dev 127.0.0.1'+(live?'':',MAP '+hostName+' 127.0.0.1'),'--ignore-certificate-errors-spki-list='+spki]});
  async function client(platform){
   const [origin,entry]=routes[platform],context=await browser.newContext({viewport:platform==='android'?{width:720,height:720}:{width:1280,height:800},hasTouch:platform==='android',serviceWorkers:'block'});
   const p=await context.newPage(),events=[],sockets=[];
   // No fake platform flags. For the PC we use the actual served game URL,
   // not the Electron process; the real native packaging is a later gate.
   p.on('pageerror',e=>events.push({error:e.message}));
   p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin))events.push({http:r.status(),path:new URL(r.url()).pathname});});
   p.on('requestfailed',r=>{events.push({failed:new URL(r.url()).pathname,reason:r.failure()?.errorText});});
   p.on('websocket',ws=>{const directory=ws.url()===pin;events.push({socket:directory?'directory':'unexpected'});sockets.push(ws);
    if(live&&directory)ws.on('framesent',f=>{try{const kind=JSON.parse(f.payload).t;if(kind==='offer')stats.offers++;if(kind==='answer')stats.answers++;}catch{}});
   });
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');window.__coop2Csp=[];const RTC=window.RTCPeerConnection;window.__coop2PCs=[];window.RTCPeerConnection=class extends RTC{constructor(...args){super(...args);window.__coop2PCs.push(this);}};document.addEventListener('securitypolicyviolation',e=>window.__coop2Csp.push(e.effectiveDirective));});
   await p.goto(origin+entry,{waitUntil:'domcontentloaded',timeout:45000});
   await p.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVCoop2Internet?.available&&window.PKMSVVCoop,null,{timeout:45000});
   assert.equal(await p.evaluate(()=>G.PKMSVVCoop2Internet.selected),'');
   await p.evaluate(async()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true});s.owned={...s.owned,25:{at:1},4:{at:1}};await G.DB.commit(true);G.MenuUI.open();window.PKMSVVCoop.open('coop');});
   return {p,context,platform,events,sockets};
  }
  for(const [hostSide,guestSide] of [['web','android'],['android','pc'],['pc','web']]){
   const h=await client(hostSide),g=await client(guestSide);
   try{
    await h.p.locator('#pkmsvv-coop-actions [data-role="host"]').click();
    await h.p.waitForFunction(()=>window.G?.PKMSVVCoop2Internet?.selected==='pair'&&window.G?.SimplePair?.protocol===3&&window.G?.SimplePair?.code,null,{timeout:45000});
    assert.match(h.p.url(),/pkmsvvInternet=1/);
    assert.match(await h.p.evaluate(()=>G.SimplePair.code),/^[1-9]\d{5}$/);
    const code=await h.p.evaluate(()=>G.SimplePair.code),before=stats.offers;
    await g.p.locator('#pkmsvv-coop-actions [data-role="join"]').click();
    await g.p.waitForFunction(()=>window.G?.PKMSVVCoop2Internet?.selected==='pair'&&window.G?.SimplePair?.protocol===3,null,{timeout:45000});
    const field=g.p.locator('.pkmsvv-wifi-panel textarea');
    await field.waitFor({timeout:30000});
    assert.equal(await field.getAttribute('inputmode'),'numeric');
    await field.fill(code);await field.press('Enter');
    const approve=h.p.locator('#coop2-approval-list button[id^="coop2-approve-"]');
    await approve.waitFor({timeout:15000});assert.equal(stats.offers,before,'Offer before approval');
    await approve.click();await g.p.waitForSelector('#coop2-ready',{timeout:30000});
    await h.p.waitForFunction(()=>window.G?.Social?.room?.members.length===2,null,{timeout:20000});
    await h.p.selectOption('#coop2-pick','4');
    await h.p.waitForFunction(()=>window.G?.Social?.room?.members.find(m=>m.uid===G.LanBus.uid)?.dex===4);
    await g.p.click('#coop2-ready');await h.p.evaluate(async()=>{for(let i=0;i<2;i++)await G.LanBus.request('addBot');});
    await h.p.click('#lobby-start');for(const p of [h.p,g.p])await p.waitForFunction(()=>window.G?.Game?.state==='playing',null,{timeout:20000});
    for(const p of [h.p,g.p])await p.evaluate(()=>document.querySelector('.pkmsvv-berry-overlay button[data-back]')?.click());
    for(const p of [h.p,g.p])await p.waitForFunction(()=>window.G?.Game?.st?.time>1,null,{timeout:20000});
    if(!live){for(let i=0;i<50&&dir.size;i++)await wait(100);assert.equal(dir.size,0);}
    for(let i=0;i<100&&[...h.sockets,...g.sockets].some(ws=>!ws.isClosed());i++)await wait(100);
    assert.ok([...h.sockets,...g.sockets].length>=2&&[...h.sockets,...g.sockets].every(ws=>ws.isClosed()),'Directory sockets must close after room lock');
    assert.equal(await h.p.evaluate(()=>G.Game.player.mon.dex),4);
    assert.equal(await h.p.evaluate(()=>G.Coop.players().length),4);
    for(const c of [h,g]){
     assert.ok(c.events.some(e=>e.socket==='directory'),'Pinned WSS not opened');
     assert.ok(!c.events.some(e=>e.socket==='unexpected'),'Unexpected socket');
     assert.ok(!(await c.p.evaluate(()=>window.__coop2Csp)).includes('connect-src'),'WSS blocked by CSP');
     assert.equal(await c.p.evaluate(()=>G.DB.save.partner),25);
     assert.equal(await c.p.evaluate(()=>window.__coop2PCs.length>0&&window.__coop2PCs.every(pc=>pc.getConfiguration().iceServers.length===0)),true,'Wi-Fi only: actual RTC config has no STUN/TURN');
    }
    report.push({host:hostSide,guest:guestSide,primarySixDigitCode:true,productionRoute:true,actualLocalTls:true,hostApproval:true,rtcGameplay:true,roomPokemonSelection:true,wifiOnly:true,directoryReleased:true,physicalDevices:false,independentNetworks:false,liveCloudflare:live});
    console.log('COOP2_PINNED_PAIR_PASS='+JSON.stringify(report.at(-1)));
   }catch(e){for(const c of [h,g]){diagnostics.push({platform:c.platform,url:c.p.url().split('#')[0],events:c.events,state:await c.p.evaluate(()=>({pin:window.G?.PKMSVVCoop2Internet?.selected,protocol:window.G?.SimplePair?.protocol,code:!!window.G?.SimplePair?.code,room:!!window.G?.Social?.room,game:window.G?.Game?.state,csp:window.__coop2Csp,readyState:document.readyState,title:document.title})).catch(()=>null)});}throw e;}
   finally{await h.context.close();await g.context.close();}
  }
  const c=await client('web');
  try{
   const local=c.p.locator('details').filter({has:c.p.locator('[data-local-role="host"]')});
   await local.locator('summary').click();
   await local.locator('[data-local-role="host"]').click();
   await c.p.waitForFunction(()=>new URLSearchParams(location.search).get('pkmsvvOffline')==='1'&&window.G?.SimplePair,null,{timeout:45000});
   assert.equal(await c.p.evaluate(()=>G.PKMSVVCoop2Internet.selected),'');
   assert.equal(await c.p.evaluate(()=>G.SimplePair.enabled),false);
   report.push({explicitOfflineFallback:true});
  }finally{await c.context.close();}
  assert.equal(stats.unexpected,0);assert.equal(report.length,4);
 }finally{
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/report.json',JSON.stringify({report,diagnostics,stats,engineSha256:crypto.createHash('sha256').update(fs.readFileSync('dist/lan/game/js/app.min.js')).digest('hex')},null,2));
  clearInterval(timer);await browser?.close();for(const s of wss.clients)s.terminate();wss.close();await new Promise(r=>server.close(r));await android.close();await web.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
