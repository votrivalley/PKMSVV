'use strict';
// Dedicated native Raid menu -> 6 digits -> ready -> battle over real RTC.
// No carrier iframe, no mock Co-op profile, no legacy gameplay socket.
// The loopback HTTP fixture binds committed QA-only transport modules.
// Pinned replay overlays the new UI source onto a verified prior engine.
const assert=require('node:assert/strict'),http=require('node:http'),https=require('node:https'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const live=process.env.PKMSVV_COOP2_LIVE_QA==='1';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),lab=require('../tools/coop2-lab.cjs');
(async()=>{
 const v3=process.env.PKMSVV_COOP2_V3==='1',directoryLab=v3?require('../tools/coop2-v3-lab.cjs'):lab;
 const root=path.resolve('dist/lan'),entry='/ai/game/',out='dist/coop2-raid-direct-ui-qa'+(v3?'/v3':'')+(live?'/live':'')+(process.env.PKMSVV_RAID_ANDROID_ROOT==='1'?(process.env.PKMSVV_RAID_ANDROID_HOST==='1'?'/android-host':'/web-host'):'/web-web');
 fs.mkdirSync(out,{recursive:true});
 const bundled=process.env.PKMSVV_RAID_UI_BUNDLED==='1',androidRoot=process.env.PKMSVV_RAID_ANDROID_ROOT==='1',androidHost=process.env.PKMSVV_RAID_ANDROID_HOST==='1';
 if((androidRoot||v3)&&!bundled)throw Error('Android root and v3 require actual bundled preview');
 const servers=[];
 let backend;
 if(!bundled){backend=await startServer({root,host:'127.0.0.1',port:0,raidPilot:true,raidAuto:true});servers.push(backend);}
 const raidPath='/game/js/ui/pkmsvv-raid-lan-qa.js';
 const installedController=fs.readFileSync(path.join(root,raidPath.slice(1)),'utf8');
 const controllerSource=fs.readFileSync(path.resolve('src/pkmsvv-raid-lan-qa.js'),'utf8');
 const uiPath='/game/js/ui/pkmsvv-legendary-raid-qa.js';
 const uiSource=fs.readFileSync('src/pkmsvv-legendary-raid-qa.js','utf8');
 const pinned=process.env.PKMSVV_RAID_UI_PINNED==='1';
 assert.ok(!bundled||!pinned,'Cannot claim compiled preview while overlaying UI');
 if(pinned){
  const sha=require('node:crypto').createHash('sha1').update('blob '+Buffer.byteLength(installedController)+'\0').update(installedController).digest('hex');
  assert.equal(sha,'c88028cfd0ec12067cd85aa403488e860c545094','immutable previous controller');
 }else{
  assert.equal(installedController,controllerSource,'exact committed native Raid controller required');
  assert.equal(fs.readFileSync(path.join(root,uiPath.slice(1)),'utf8'),uiSource,'same-commit native UI required');
 }
 const original=pinned?controllerSource:installedController;
 const transport=['lan-server/raid-authority-lab.cjs','lan-server/raid-p2p-session-lab.cjs','src/lan/wifi-bus.js','src/lan/raid-direct-pair-qa.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n;\n');
 let endpoint,dir,browser,proxy,origin,guestOrigin,androidOrigin,tlsSpki;
 const liveSockets=[];let liveOffers=0;
 async function assertReleased(){
  if(!live){assert.equal(dir.rooms.size,0);if(v3)assert.equal(dir.sessions,0);return;}
  for(let i=0;i<100&&liveSockets.some(ws=>!ws.isClosed());i++)await new Promise(r=>setTimeout(r,100));
  assert.ok(liveSockets.length>=2&&liveSockets.every(ws=>ws.isClosed()),'Live directory sockets must close');
 }
 const admission=()=>live?liveSockets.length:dir.admission().accepted;
 const pages=[],errors=[],signals=[],events=[];
 const notes={protocol:v3?3:2,approvalRequired:v3,bridgeControllerBytesEqual:!pinned,pinnedControllerOverlay:pinned,fixtureOnly:true,physicalDevices:false,dedicatedRaidRoom:true,pinnedUiOverlay:pinned,transportBundled:bundled,androidRootBrowser:androidRoot,androidRootHost:androidRoot&&androidHost,liveCloudflare:live,independentNetworks:false};
 const writeReport=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(notes,null,2));
 const local=(res,body,type)=>{res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Content-Length':Buffer.byteLength(body)});res.end(body);};
 try{
  if(live){
   assert.ok(bundled&&v3&&androidRoot&&!pinned,'Live Raid needs exact compiled Android/Web engine');
   endpoint='wss://pkmsvv-coop2-directory.ronbuff08-0a9.workers.dev/pair';
   assert.equal(process.env.PKMSVV_COOP2_DIRECTORY_URL,endpoint);assert.equal(process.env.PKMSVV_COOP2_FREE_PLAN_CONFIRMED,'1');
   const bytes=fs.readFileSync(path.join(root,'game/js/app.min.js'));
   assert.ok(bytes.includes(Buffer.from(endpoint)));assert.ok(fs.readFileSync('mobile/www/js/app.min.js').equals(bytes));
   const web=await startServer({root,host:'127.0.0.1',port:0});servers.push(web);
   const android=await startServer({root:path.resolve('mobile/www'),host:'127.0.0.1',port:0});servers.push(android);
   const key=fs.readFileSync(process.env.PKMSVV_QA_TLS_KEY),cert=fs.readFileSync(process.env.PKMSVV_QA_TLS_CERT);
   tlsSpki=crypto.createHash('sha256').update(new crypto.X509Certificate(cert).publicKey.export({type:'spki',format:'der'})).digest('base64');
   proxy=https.createServer({key,cert},(req,res)=>{
    const target=req.headers.host==='pkmsvv-web.pages.dev'?web:req.headers.host==='localhost'?android:null;
    if(!target||!['GET','HEAD'].includes(req.method)){res.writeHead(403);res.end();return;}
    const upstream=http.request({hostname:'127.0.0.1',port:target.port,path:req.url,method:req.method,headers:{'accept-encoding':'identity'}},r=>{const headers={...r.headers};if(target===android)delete headers['content-security-policy'];res.writeHead(r.statusCode,headers);r.pipe(res);});
    upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});upstream.end();
   });
   proxy.on('upgrade',(req,socket)=>{signals.push({unexpectedUpgrade:true});socket.destroy();});
   await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(443,'::',resolve);});
   origin='https://pkmsvv-web.pages.dev';androidOrigin=guestOrigin='https://localhost';notes.independentOrigins=true;
  }else if(bundled){
   const bytes=fs.readFileSync(path.join(root,'game/js/app.min.js'));
   assert.ok(bytes.includes('PKMSVV_COOP2_RAID_PREVIEW_BUILD'),'Missing bundled preview marker');
   const marker=fs.readFileSync(path.join(root,'game/js/ui/pkmsvv-raid-local-capability.js'),'utf8');
   assert.equal(marker,'window.PKMSVVRaidHostCapability=null;\n');
   dir=await directoryLab({raidDirect:true});endpoint=dir.url.replace('http:','ws:')+'/pair';
   const launch=async site=>{
    const s=await startServer({root:site,host:'127.0.0.1',port:0,raidDirectDirectory:endpoint,raidDirectProtocol:v3?3:2});
    servers.push(s);const o='http://127.0.0.1:'+s.port;dir.allowOrigin(o);return o;
   };
   // Two distinct origins with no rewriting or interception of game assets.
   origin=await launch(root);guestOrigin=await launch(androidRoot?path.resolve('mobile/www'):root);
   if(androidRoot){
    androidOrigin=guestOrigin;
    assert.ok(fs.readFileSync('mobile/www/js/app.min.js').equals(bytes),'Android root must share exact Web engine');
    assert.equal(fs.readFileSync('mobile/www/js/ui/pkmsvv-raid-local-capability.js','utf8'),marker);
   }
   notes.independentOrigins=origin!==guestOrigin;assert.equal(notes.independentOrigins,true);
  }else{
  proxy=http.createServer((req,res)=>{
   const u=new URL(req.url,'http://127.0.0.1');
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}
   if(u.pathname===uiPath)return local(res,uiSource,'text/javascript; charset=utf-8');
   if(u.pathname===raidPath){
    // Inject loopback capability only in this disposable response. The
    // standard game engine and regular Co-op bus are not replaced.
    const init='(()=>{const m=document.createElement("meta");m.name="coop2-raid-lab";m.content='+JSON.stringify(endpoint)+';document.head.append(m);})();\n';
    return local(res,init+transport+'\nG.PKMSVVRaidSocketQA=G.PKMSVVRaidDirectQA;\n'+original,'text/javascript; charset=utf-8');
   }
   const upstream=http.request({hostname:'127.0.0.1',port:backend.port,path:u.pathname+u.search,method:req.method,headers:{'accept-encoding':'identity'}},r=>{
    res.writeHead(r.statusCode,r.headers);r.pipe(res);
   });
   upstream.on('error',()=>{res.writeHead(502);res.end();});upstream.end();
  });
  // A parent game attempting to connect to the old LAN authority must fail
  // the test. Fixture signaling itself goes to the separate directory.
  proxy.on('upgrade',(req,socket)=>{signals.push({unexpectedUpgrade:true});socket.destroy();});
  await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(0,'127.0.0.1',resolve);});
  origin='http://127.0.0.1:'+proxy.address().port;
  dir=await lab({additionalOrigins:[origin],raidDirect:true});
  endpoint=dir.url.replace('http:','ws:')+'/pair';
  guestOrigin=origin;
  }
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',...(live?['--no-proxy-server','--host-resolver-rules=MAP pkmsvv-web.pages.dev 127.0.0.1','--ignore-certificate-errors-spki-list='+tlsSpki]:[])]});
  async function prepare(host){
   const ctx=await browser.newContext({viewport:host?{width:1280,height:800}:{width:720,height:720},hasTouch:!host,serviceWorkers:'block'});
   const p=await ctx.newPage();pages.push(p);
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('websocket',ws=>{signals.push({directory:ws.url()===endpoint});if(live&&ws.url()===endpoint){liveSockets.push(ws);ws.on('framesent',f=>{try{if(JSON.parse(f.payload).t==='offer')liveOffers++;}catch{}});}});
   await p.addInitScript(()=>{
    window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');
    // Capture genuine RTC objects. Only state notifications are simulated.
    const NativeRTC=window.RTCPeerConnection;
    window.__raidQAPCs=[];
    window.RTCPeerConnection=class extends NativeRTC{
     constructor(...args){super(...args);window.__raidQAPCs.push(this);}
    };
   });
   const target=androidRoot?(host===androidHost?androidOrigin:origin):(host?origin:guestOrigin);
   await p.goto(target+(androidRoot&&target===androidOrigin?'/index.html':entry)+(live?'?pkmsvvInternet=1&pkmsvvMode=raid':''),{waitUntil:'domcontentloaded',timeout:45000});
   await p.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVRaidLanQA&&G.PKMSVVRaidSocketQA?.direct===true,null,{timeout:45000});
   await p.evaluate(host=>{
    const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA;
    Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1},...(host?Object.fromEntries(R.DEXES.map(d=>[d,{at:1}])):{})};s.shiny={};
    delete s[R.KEY];delete s[R.EXPANSION_KEY];
    s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,19:true};
    s.pkmsvvIncubator={level:3,serial:2,active:'egg-1',extra:['egg-2'],eggs:{'egg-1':{dex:19,kills:100,region:0,from:'region-boss'},'egg-2':{dex:175,kills:200,goal:1000,region:9,from:'mission-baby'}},hatched:{}};
    if(host){const ledger={};for(const [i,dex] of R.DEXES.entries())ledger[dex]={normal:null,hunts:Array.from({length:14},(_,j)=>({id:(1+i*14+j).toString(16).padStart(32,'0'),won:false}))};R.writeLedger(s,ledger);}
    G.DB.commit(true);G.Flow.goMenu();
   },host);
   await p.waitForFunction(()=>G.DB.save?.pkmsvvPippi?.refundReviveV1===true&&G.PKMSVVRaidDirectQA&&G.Game.state==='ui',null,{timeout:40000});
   assert.equal(await p.evaluate(()=>G.Social.room===null&&!window.PKMSVV_WIFI),true);
   if(bundled)assert.equal(await p.evaluate(()=>window.PKMSVV_COOP2_RAID_PREVIEW_BUILD===true),true);
   await p.locator('#scr-menu [data-go="multiplayer"]:visible,#scr-menu [data-go="online"]:visible,#pkmsvv-coop-lan-entry:visible,#pkmsvv-full-lan-entry:visible').first().click();
   await p.locator('[data-raid-coop-entry]').click();
   assert.equal(await p.locator('[data-raid-coop-entry]').getAttribute('aria-pressed'),'true');
   return {p};
  }
  const h=await prepare(true),g=await prepare(false);
  const ctl=(p,id)=>p.locator('[data-raid-lobby-control="'+id+'"]');
  const capture=p=>p.evaluate(()=>{
   const s=G.DB.save;return {coins:s.pkmsvvCoopLab?.coopCoins||0,eggs:Object.values(s.pkmsvvIncubator.eggs).map(e=>e.kills),receipts:Object.keys(s.pkmsvvRaidCoinReceipts||{}),partner:s.partner};
  });
  const before=await Promise.all(pages.map(capture));
  await h.p.locator('[data-role="host"]').click();
  await ctl(h.p,'share').waitFor({timeout:60000});
  await h.p.waitForFunction(()=>/^[1-9]\d{5}$/.test(document.querySelector('[data-raid-lobby-control="share"]')?.value||''),null,{timeout:20000});
  const code=await ctl(h.p,'share').inputValue();assert.match(code,/^[1-9]\d{5}$/);
  if(live)assert.equal(await h.p.evaluate(()=>G.PKMSVVCoop2Internet.selected),'raid');else assert.equal(directoryMode(), 'raid');
  function directoryMode(){return dir.rooms.get(code)?.mode;}
  assert.equal(await h.p.locator('[data-raid-direct-copy]').count(),1);
  assert.equal(await h.p.locator('[data-raid-direct-qr]').locator('canvas').count(),1);
  assert.equal(await h.p.locator('[data-raid-direct-qr]').isVisible(),false,'QR must remain in collapsed Advanced');
  await g.p.locator('[data-role="join"]').click();
  await ctl(g.p,'code').waitFor({timeout:60000});
  assert.equal(await ctl(g.p,'code').getAttribute('maxlength'),'6');
  assert.equal(await ctl(g.p,'code').getAttribute('inputmode'),'numeric');
  await ctl(g.p,'code').fill('123');assert.equal(await ctl(g.p,'join').isDisabled(),true);
  await ctl(g.p,'code').fill(code);await ctl(g.p,'code').press('Enter');
  if(v3){
   const approve=h.p.locator('[data-raid-approve]');await approve.waitFor({timeout:20000});
   assert.equal(live?liveOffers:dir.admission().offers,0,'No Raid offer before host approval');
   await g.p.locator('[data-raid-join-phase]').getByText('Chờ chủ phòng chấp nhận…',{exact:true}).waitFor();
   await approve.focus();await h.p.keyboard.press('Enter');
  }
  await ctl(g.p,'pick').waitFor({timeout:45000});
  await h.p.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members.length===2);
  if(live)for(const p of [h.p,g.p])assert.equal(await p.evaluate(()=>window.__raidQAPCs.length>0&&window.__raidQAPCs.every(pc=>pc.getConfiguration().iceServers.length===0)),true,'Raid Wi-Fi only: no STUN/TURN');
  for(const p of pages){
   assert.equal(await p.evaluate(()=>G.Social.room===null&&G.PKMSVVRaidLanQA.lobby().raid===null),true);
   assert.equal(await p.locator('[data-raid-dex],[data-raid-variant],[data-raid-other-host]').count(),0);
  }
  assert.equal(await ctl(h.p,'start').isDisabled(),true);
  for(const p of pages){await ctl(p,'ready').click();await p.waitForFunction(()=>{const r=G.PKMSVVRaidLanQA.lobby();return r.members.find(m=>m.uid===r.uid).ready;});}
  await h.p.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members.every(m=>m.ready));
  const admitted=admission();
  await ctl(h.p,'start').click();
  if(!live)for(let i=0;dir.rooms.size&&i<50;i++)await new Promise(r=>setTimeout(r,20));
  await assertReleased();
  notes.nativeMenu=true;notes.advancedQR=true;notes.noSurvivalCarrier=true;notes.codeEntry=true;
  for(const p of pages)await p.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:30000});
  const identities=await Promise.all(pages.map(p=>p.evaluate(()=>{
   const s=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(s.bossId);
   return {dex:s.dex,variant:s.variant,shiny:e.shiny,remote:!!e.remote,random:s.random,uid:G.Game.player.uid,party:s.partySize};
  })));
  assert.equal(identities[0].variant,'shiny');assert.equal(identities[0].shiny,true);
  assert.equal(identities[1].dex,identities[0].dex);assert.equal(identities[1].shiny,true);
  assert.equal(identities[0].remote,false);assert.equal(identities[1].remote,true);
  assert.ok(identities.every(x=>x.random&&x.party===2));assert.notEqual(identities[0].uid,identities[1].uid);
  const peer=await h.p.evaluate(()=>{
   const h=G.Game.player,p=G.PKMSVVRaidPartyQA.actors()[0];for(const a of [h,p]){a.maxHp=100000;a.hp=a.maxHp;a.invuln=2000;}
   h.moves=[];h.slots=[];
   return {uid:p.uid,x:p.x,y:p.y,native:p instanceof G.Player};
  });
  assert.equal(peer.native,true);assert.equal(peer.uid,identities[1].uid);
  // Simulate input axis at the guest's actual controller boundary. The
  // native Raid sendInput, RTC, Host validator and native actor update run.
  await g.p.bringToFront();
  await g.p.evaluate(()=>{window.__raidOriginalAxis=G.Input.axis;G.Input.axis=()=>[1,0];});
  try{await h.p.waitForFunction(q=>{const p=G.PKMSVVRaidPartyQA.actors().find(a=>a.uid===q.uid);return p&&Math.hypot(p.x-q.x,p.y-q.y)>5&&G.PKMSVVRaidPartyQA.info()[0]?.inputSeq>0;},peer,{timeout:15000});}
  finally{await g.p.evaluate(()=>{G.Input.axis=window.__raidOriginalAxis;});}
  notes.guestMovement=true;
  // Actual host hurt/revive handlers and the read-only guest view.
  await h.p.evaluate(()=>{
   const h=G.Game.player,p=G.PKMSVVRaidPartyQA.actors()[0];
   p.moves=[];p.slots=[];p.x=h.x+25;p.y=h.y;p.invuln=0;p.hurt(999999,null,true);
  });
  await g.p.waitForFunction(()=>G.Game.player.dead&&G.Game.player.hp===0,null,{timeout:15000});
  assert.equal(await g.p.evaluate(()=>{const p=G.Game.player;p.revive(1);p.heal(999999);return p.dead&&p.hp===0;}),true);
  await h.p.waitForFunction(()=>!G.PKMSVVRaidPartyQA.actors()[0].dead&&G.PKMSVVRaidPartyQA.actors()[0].hp>=50000,null,{timeout:15000});
  await g.p.waitForFunction(()=>!G.Game.player.dead&&G.Game.player.hp>=50000,null,{timeout:15000});
  notes.revive=true;notes.replicaCannotHeal=true;
  // Use actual native boss hurt/phase handlers, not synthetic frames or
  // direct reward grants. Accelerated lethal hits are disposable QA only.
  const setLinkState=(p,away)=>p.evaluate(away=>{
   if(away){
    const live=window.__raidQAPCs.filter(pc=>pc.connectionState==='connected');
    if(live.length!==1)throw Error('Expected one original direct Raid RTC connection');
    const pc=window.__raidQAPeer=live[0];window.__raidQAActor=G.Game.player;
    Object.defineProperty(pc,'connectionState',{configurable:true,value:'disconnected'});
    pc.dispatchEvent(new Event('connectionstatechange'));
   }else{
    const pc=window.__raidQAPeer;delete pc.connectionState;
    if(pc.connectionState!=='connected')throw Error('Original RTC is no longer connected');
    pc.dispatchEvent(new Event('connectionstatechange'));
   }
  },away);
  async function disconnect(){
   await setLinkState(h.p,true);await setLinkState(g.p,true);
   await g.p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().recovering);
   await h.p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().away.length===1);
   assert.equal(await g.p.evaluate(()=>G.PKMSVVRaidLanQA.queueManual()),false);
   assert.equal(await g.p.evaluate(()=>G.PKMSVVRaidLanQA.queuePower()),false);
   return g.p.evaluate(()=>G.PKMSVVRaidLanQA.status().seq);
  }
  async function restore(count){
   await setLinkState(h.p,false);await setLinkState(g.p,false);
   await g.p.waitForFunction(count=>{const s=G.PKMSVVRaidLanQA.status();return !s.recovering&&s.recoverCount===count;},count,{timeout:12000});
   await h.p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().away.length===0);
   assert.equal(await g.p.evaluate(()=>window.__raidQAPCs.length===1&&window.__raidQAPCs[0]===window.__raidQAPeer),true);
   await assertReleased();assert.equal(admission(),admitted);
  }
  await h.p.bringToFront();
  for(let phase=1;phase<=3;phase++){
   const away=phase===1||phase===3;
   const frozenSeq=away?await disconnect():null;
   await h.p.evaluate(()=>{const s=G.PKMSVVLegendaryRaidCombatQA.status();G.EnemyMgr.get(s.bossId).hurt(999999);});
   if(phase<3)await h.p.waitForFunction(phase=>{const s=G.PKMSVVLegendaryRaidCombatQA.status();return s?.phase===phase+1&&s.lock===0;},phase,{timeout:15000});
   else await h.p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='win',null,{timeout:15000});
   if(away){
    assert.equal(await g.p.evaluate(()=>G.PKMSVVRaidLanQA.status().seq),frozenSeq,'away guest must not receive combat snapshots');
    assert.deepEqual(await capture(g.p),before[1],'no award before terminal sync');
    await restore(phase===1?1:2);
    if(phase===1)assert.equal(await g.p.evaluate(()=>G.Game.player===window.__raidQAActor),true,'same native guest actor');
   }
   if(phase<3)await g.p.waitForFunction(phase=>G.PKMSVVRaidLanQA.status().frame?.phase===phase+1,phase,{timeout:15000});
  }
  notes.simulatedRtcDisconnect=true;notes.originalChannelRecovery=true;notes.terminalWhileAway=true;notes.recoveries=2;
  for(const p of pages)await p.waitForFunction(()=>{const r=G.PKMSVVLegendaryRaidCombatQA.result();return r?.reason==='win'&&!r.awaitingAward&&!r.rewardPending&&r.reward?.ok===true;},null,{timeout:25000});
  const dex=identities[0].dex;
  const awards=await Promise.all(pages.map(p=>p.evaluate(d=>{
   const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA,r=G.PKMSVVLegendaryRaidCombatQA.result();
   return {shiny:!!s.shiny[d],owned:!!s.owned[d],award:r.reward.award,clears:R.progress(s,d).clears,eggProgress:r.reward.eggProgress,coinReward:r.reward.coopCoins};
  },dex)));
  assert.equal(awards[0].clears,15);assert.equal(awards[1].clears,1);
  for(const q of awards){assert.equal(q.shiny,true);assert.equal(q.owned,true);assert.equal(q.award.shiny,true);assert.equal(q.coinReward,300);assert.equal(q.eggProgress,2);}
  const after=await Promise.all(pages.map(capture));
  const newReceipts=after.map((s,i)=>s.receipts.filter(k=>!before[i].receipts.includes(k)));
  assert.ok(newReceipts.every(a=>a.length===1));assert.notEqual(newReceipts[0][0],newReceipts[1][0]);
  for(let i=0;i<2;i++){assert.equal(after[i].coins-before[i].coins,300);assert.deepEqual(after[i].eggs,[101,201]);assert.equal(after[i].partner,before[i].partner);}
  for(let i=0;i<2;i++)assert.equal(await g.p.evaluate(()=>G.PKMSVVRaidLanQA.sync()),true);
  assert.deepEqual(await Promise.all(pages.map(capture)),after,'repeated native sync must not grant again');
  await assertReleased();assert.equal(admission(),admitted);
  assert.ok(signals.length>=2&&signals.every(x=>x.directory===true),'unexpected legacy socket or non-directory signaling');
  notes.nativeCombat=true;notes.codePairing=true;notes.shinyPity=true;notes.phaseCount=3;notes.coinRewards=[300,300];notes.eggProgress=[2,2];notes.uniqueReceipts=2;notes.replaySafe=true;notes.directoryReleased=true;
  await h.p.locator('#pkmsvv-legendary-raid-hub[data-raid-view="result"] [data-back]').click();
  for(const p of pages){
   await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().room===null&&!G.PKMSVVRaidDirectQA.connected&&!G.PKMSVVRaidDirectQA.room);
   assert.equal(await p.evaluate(()=>G.Social.room===null&&!G.PKMSVVLegendaryRaidCombatQA.active),true);
  }
  assert.deepEqual(await Promise.all(pages.map(capture)),after,'room cleanup must preserve settled rewards');
  await assertReleased();assert.equal(admission(),admitted);
  notes.scopedClose=true;notes.directRoomReleased=true;
  for(let i=0;i<2;i++){
   const p=pages[i];await p.reload({waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.G?.DB?.save,null,{timeout:40000});
   assert.deepEqual(await capture(p),after[i]);
  }
  assert.deepEqual(errors,[]);
  notes.reloadSafe=true;notes.pass=true;
  console.log((bundled?'COOP2_BUNDLED_DIRECT_RAID_PASS=':'COOP2_NATIVE_DIRECT_RAID_UI_PASS=')+JSON.stringify(notes));
 }catch(e){
  // Numeric/boolean status only. No save, RTC ticket, room code or receipt.
  notes.failure=String(e.message||e).split('\n')[0].slice(0,220);
  for(const p of pages)try{events.push(await p.evaluate(()=>({boot:!!window.G?.DB?.save,bridge:!!window.G?.PKMSVVRaidDirectQA?.connected,playing:window.G?.Game?.state,raidSeq:window.G?.PKMSVVRaidLanQA?.status()?.seq||0,raidError:window.G?.PKMSVVRaidLanQA?.status()?.error||null,phase:window.G?.PKMSVVLegendaryRaidCombatQA?.status()?.phase||null})));}catch(_){}
  notes.diagnostics=events;notes.errors=errors.length;notes.signals=signals;
  console.error('COOP2_NATIVE_DIRECT_RAID_UI_DIAGNOSTIC='+JSON.stringify(notes));
  throw e;
 }finally{writeReport();await browser?.close();dir?.close();if(proxy)await new Promise(r=>proxy.close(r));for(const s of servers.reverse())await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
