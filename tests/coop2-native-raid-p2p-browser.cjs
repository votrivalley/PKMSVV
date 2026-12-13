'use strict';
// Actual compiled native Raid engine, original Raid controller and reward
// transaction. A same-origin disposable carrier frame hosts ONLY the QA
// transport; the parent game never enters Survival. No game code shipped,
// no live service, no production save, no legacy Raid WebSocket authority.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),lab=require('../tools/coop2-lab.cjs');
(async()=>{
 const root=path.resolve('dist/lan'),entry='/ai/game/',out='dist/coop2-raid-native-qa';
 fs.mkdirSync(out,{recursive:true});
 const backend=await startServer({root,host:'127.0.0.1',port:0,raidPilot:true,raidAuto:true});
 const raidPath='/game/js/ui/pkmsvv-raid-lan-qa.js';
 const original=fs.readFileSync(path.join(root,raidPath.slice(1)),'utf8');
 const pinned=process.env.PKMSVV_RAID_UI_PINNED==='1';
 if(pinned){
  const sha=require('node:crypto').createHash('sha1').update('blob '+Buffer.byteLength(original)+'\0').update(original).digest('hex');
  assert.equal(sha,'c88028cfd0ec12067cd85aa403488e860c545094','immutable previous carrier controller');
 }else assert.equal(original,fs.readFileSync(path.resolve('src/pkmsvv-raid-lan-qa.js'),'utf8'),'exact committed native Raid controller required');
 const prefix='/__raid_fixture/';
 const files=new Map([
  ['wifi-bus.js','src/lan/wifi-bus.js'],['simple-pair.js','src/lan/simple-pair.js'],
  ['wifi-ui.js','src/lan/wifi-ui.js'],['social-lan.js','src/lan/social-lan.js'],
  ['raid-authority-lab.js','lan-server/raid-authority-lab.cjs'],
  ['raid-session-lab.js','lan-server/raid-p2p-session-lab.cjs']
 ]);
 let endpoint,dir,browser,proxy,origin;
 const pages=[],errors=[],signals=[],events=[];
 const notes={bridgeControllerBytesEqual:!pinned,pinnedOldController:pinned,fixtureOnly:true,physicalDevices:false};
 const writeReport=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(notes,null,2));
 const local=(res,body,type)=>{res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Content-Length':Buffer.byteLength(body)});res.end(body);};
 try{
  proxy=http.createServer((req,res)=>{
   const u=new URL(req.url,'http://127.0.0.1');
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}
   if(u.pathname.startsWith(prefix)){
    const file=u.pathname.slice(prefix.length);
    if(file==='index.html'){
     assert.ok(endpoint);
     let html=fs.readFileSync('tools/coop2-lab.html','utf8').replace('<meta name="coop2-lab">','<meta name="coop2-lab" content="'+endpoint+'">');
     // Only the lab frame can load the experimental adapter.
     html+='<script src="raid-authority-lab.js"></script><script src="raid-session-lab.js"></script>';
     return local(res,html,'text/html; charset=utf-8');
    }
    if(files.has(file))return local(res,fs.readFileSync(files.get(file)),'text/javascript; charset=utf-8');
    res.writeHead(404);return res.end();
   }
   if(u.pathname===raidPath){
    // Substitute the transport binding in a disposable fixture response.
    // Preserve all original controller code, hooks, reward and combat logic.
    return local(res,'G.PKMSVVRaidSocketQA=window.__raidFixtureBridge;\n'+original,'text/javascript; charset=utf-8');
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
  dir=await lab({additionalOrigins:[origin]});
  endpoint=dir.url.replace('http:','ws:')+'/pair';
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  async function prepare(host){
   const ctx=await browser.newContext({viewport:host?{width:1280,height:800}:{width:720,height:720},hasTouch:!host,serviceWorkers:'block'});
   const p=await ctx.newPage();pages.push(p);
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('websocket',ws=>signals.push({directory:ws.url()===endpoint}));
   await p.addInitScript(()=>{
    window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');
    if(window.top!==window)return;
    let adapter=null;const listeners=new Set();
    window.__raidFixtureBridge=Object.freeze({
     bind(a){if(adapter)throw Error('Fixture already bound');adapter=a;a.on(m=>{for(const fn of listeners)fn(m);});},
     async connect(){if(!adapter?.connected)throw Error('RTC carrier missing');return adapter.uid;},
     request(action,data={}){if(!adapter)throw Error('RTC carrier missing');return adapter.request(action,data);},
     on(fn){listeners.add(fn);},off(fn){listeners.delete(fn);},
     get uid(){return adapter?.uid||null;},get connected(){return !!adapter?.connected;}
    });
   });
   await p.goto(origin+entry,{waitUntil:'domcontentloaded',timeout:45000});
   await p.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVRaidLanQA&&G.PKMSVVRaidSocketQA===window.__raidFixtureBridge,null,{timeout:45000});
   await p.evaluate(host=>{
    const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA;
    Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1},...(host?Object.fromEntries(R.DEXES.map(d=>[d,{at:1}])):{})};s.shiny={};
    delete s[R.KEY];delete s[R.EXPANSION_KEY];
    s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,19:true};
    s.pkmsvvIncubator={level:3,serial:2,active:'egg-1',extra:['egg-2'],eggs:{'egg-1':{dex:19,kills:100,region:0,from:'region-boss'},'egg-2':{dex:175,kills:200,goal:1000,region:9,from:'mission-baby'}},hatched:{}};
    if(host){const ledger={};for(const [i,dex] of R.DEXES.entries())ledger[dex]={normal:null,hunts:Array.from({length:14},(_,j)=>({id:(1+i*14+j).toString(16).padStart(32,'0'),won:false}))};R.writeLedger(s,ledger);}
    G.DB.commit(true);G.Flow.goMenu();
    // The fixture has its own mock profile and independent bus. Neither
    // player's native save is shared with the carrier.
    const iframe=document.createElement('iframe');iframe.id='raid-carrier';iframe.src='/__raid_fixture/index.html?pkmsvvWifi=1';
    iframe.style.cssText='position:fixed;left:0;top:0;width:340px;height:340px;z-index:2147483000;background:#000';document.body.append(iframe);
   },host);
   await p.waitForFunction(()=>{const w=document.getElementById('raid-carrier')?.contentWindow;return G.DB.save?.pkmsvvPippi?.refundReviveV1===true&&w?.G?.SimplePair?.enabled&&w.PKMSVVRaidSessionLab;},null,{timeout:40000});
   const frame=p.frames().find(f=>f.url().includes(prefix+'index.html'));
   assert.ok(frame);
   return {p,frame};
  }
  const h=await prepare(true),g=await prepare(false);
  await h.frame.click('#create');await h.frame.waitForFunction(()=>G.SimplePair.code);
  const code=await h.frame.evaluate(()=>G.SimplePair.code);assert.match(code,/^[1-9]\d{5}$/);
  await g.frame.click('#join');await g.frame.fill('textarea',code);await g.frame.press('textarea','Enter');
  await g.frame.waitForSelector('#coop2-ready',{timeout:25000});await g.frame.click('#coop2-ready');
  await h.frame.waitForFunction(()=>G.Social.room.members.length===2&&G.Social.room.members[1].ready);
  await h.frame.click('#lobby-start');
  for(const c of [h,g])await c.frame.waitForFunction(()=>G.Social.room?.open===false);
  for(let i=0;dir.rooms.size&&i<50;i++)await new Promise(r=>setTimeout(r,20));
  assert.equal(dir.rooms.size,0);
  const admitted=dir.admission().accepted;
  for(const c of [h,g])await c.p.evaluate(()=>{
   const frame=document.getElementById('raid-carrier'),w=frame.contentWindow;
   const adapter=w.PKMSVVRaidSessionLab.attach(w.G.LanBus,w.G.Social.room);
   window.__raidFixtureBridge.bind(adapter);
   frame.style.cssText='position:fixed;left:-1000px;top:0;width:340px;height:340px;pointer-events:none';
  });
  const capture=p=>p.evaluate(()=>{
   const s=G.DB.save;return {coins:s.pkmsvvCoopLab?.coopCoins||0,eggs:Object.values(s.pkmsvvIncubator.eggs).map(e=>e.kills),receipts:Object.keys(s.pkmsvvRaidCoinReceipts||{}),partner:s.partner};
  });
  const before=await Promise.all(pages.map(capture));
  const id=await h.p.evaluate(()=>G.PKMSVVRaidLanQA.createRandom());
  assert.equal(await g.p.evaluate(id=>G.PKMSVVRaidLanQA.join(id,false,true,true),id),true);
  await assert.rejects(h.p.evaluate(()=>G.PKMSVVRaidLanQA.lock()),/not ready/);
  for(const p of pages)await p.evaluate(()=>G.PKMSVVRaidLanQA.setReady({dex:25,shiny:false},true));
  await h.p.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members.length===2&&G.PKMSVVRaidLanQA.lobby().members.every(m=>m.ready));
  await h.p.evaluate(()=>G.PKMSVVRaidLanQA.lock());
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
  await h.p.bringToFront();
  for(let phase=1;phase<=3;phase++){
   await h.p.evaluate(()=>{const s=G.PKMSVVLegendaryRaidCombatQA.status();G.EnemyMgr.get(s.bossId).hurt(999999);});
   if(phase<3){
    await h.p.waitForFunction(phase=>{const s=G.PKMSVVLegendaryRaidCombatQA.status();return s?.phase===phase+1&&s.lock===0;},phase,{timeout:15000});
    await g.p.waitForFunction(phase=>G.PKMSVVRaidLanQA.status().frame?.phase===phase+1,phase,{timeout:15000});
   }
  }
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
  assert.equal(dir.rooms.size,0);assert.equal(dir.admission().accepted,admitted);
  assert.ok(signals.length>=2&&signals.every(x=>x.directory===true),'unexpected legacy socket or non-directory signaling');
  notes.nativeCombat=true;notes.codePairing=true;notes.shinyPity=true;notes.phaseCount=3;notes.coinRewards=[300,300];notes.eggProgress=[2,2];notes.uniqueReceipts=2;notes.replaySafe=true;notes.directoryReleased=true;
  assert.equal(await h.p.evaluate(()=>G.PKMSVVRaidLanQA.leave()),true);
  for(const c of [h,g]){
   await c.p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().room===null&&!window.__raidFixtureBridge.connected);
   await c.frame.waitForFunction(()=>!G.Social.room&&!G.LanBus.connected);
   assert.equal(await c.p.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.active),false);
  }
  assert.deepEqual(await Promise.all(pages.map(capture)),after,'room cleanup must preserve settled rewards');
  assert.equal(dir.rooms.size,0);assert.equal(dir.admission().accepted,admitted);
  notes.scopedClose=true;notes.carrierReleased=true;
  for(let i=0;i<2;i++){
   const p=pages[i];await p.reload({waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.G?.DB?.save,null,{timeout:40000});
   assert.deepEqual(await capture(p),after[i]);
  }
  assert.deepEqual(errors,[]);
  notes.reloadSafe=true;notes.pass=true;
  console.log('COOP2_NATIVE_RAID_P2P_FIXTURE_PASS='+JSON.stringify(notes));
 }catch(e){
  // Numeric/boolean status only. No save, RTC ticket, room code or receipt.
  notes.failure=String(e.message||e).split('\n')[0].slice(0,220);
  for(const p of pages)try{events.push(await p.evaluate(()=>({boot:!!window.G?.DB?.save,bridge:!!window.__raidFixtureBridge?.connected,playing:window.G?.Game?.state,raidSeq:window.G?.PKMSVVRaidLanQA?.status()?.seq||0,raidError:window.G?.PKMSVVRaidLanQA?.status()?.error||null,phase:window.G?.PKMSVVLegendaryRaidCombatQA?.status()?.phase||null})));}catch(_){}
  notes.diagnostics=events;notes.errors=errors.length;notes.signals=signals;
  console.error('COOP2_NATIVE_RAID_P2P_DIAGNOSTIC='+JSON.stringify(notes));
  throw e;
 }finally{writeReport();await browser?.close();dir?.close();if(proxy)await new Promise(r=>proxy.close(r));await backend.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
