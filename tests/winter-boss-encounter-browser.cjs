'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const site=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;Date.now=()=>Date.parse('2026-12-15T12:00:00Z');});
  await page.goto('http://127.0.0.1:'+site.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVWinterBoss,null,{timeout:40000});
  const assets=await page.evaluate(async()=>{
   const api=G.PKMSVVWinterBoss;if(!api.assetsReady())throw Error('Winter sprite metadata missing');
   const sizes={};for(const id of [460,361,225])for(const a of ['Idle','Walk','Attack','Charge','Shoot']){const i=new Image();i.src='assets/pokemon/'+id+'/'+a+'.png';await i.decode();sizes[id+'/'+a]=[i.naturalWidth,i.naturalHeight];}return sizes;
  });assert.equal(Object.keys(assets).length,15);
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Kanto');
   window.__keep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();const p=G.Game.player;if(p){p.hp=p.maxHp;p.invuln=2000;p.moves=[];p.slots=[];}
    if(G.UI.isOpen('scr-levelup'))G.RunUI.pick(0);
    if(G.UI.isOpen('scr-item'))(document.querySelector('#item-cards .pkmsvv-held-action.is-old')||document.querySelector('#item-cards .card'))?.click();
    if(G.UI.isOpen('scr-bond'))G.RunUI.pickBond(0);
    if(G.PKMSVVForgetSkill?.current?.())G.PKMSVVForgetSkill.selectSlot(0);
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.selectedRegion===0,null,{timeout:30000});
  const first=await page.evaluate(()=>{
   const q=G.PKMSVVQuickRegion,api=G.PKMSVVWinterBoss,p=G.Game.player;
   G.Game.debugTime(902);q.updateRegionBoss();
   const b=q.regionalBoss;if(!b)throw Error('Missing 15m boss');
   b.hurt(b.hp+b.shield+999999);G.EnemyMgr.update(.016,p);
   if(!G.DB.save.pkmsvvExploreSeals.Kanto)throw Error('Missing region badge');
   G.Game.debugTime(1199);q.updateRegionBoss();const before=api.status();
   G.Game.debugTime(1202);q.updateRegionBoss();const status=api.status();
   if(!status)throw Error('Winter boss failed to spawn');
   const e=G.EnemyMgr.get(status.id);window.__winterBoss=e;window.__bossesBefore=p.bosses;
   return {before,status,hp:e.hp,maxHp:e.maxHp,dex:e.dex,region:q.selectedRegion};
  });
  assert.equal(first.before,null);assert.equal(first.dex,460);assert.equal(first.hp,42000);assert.equal(first.status.phase,1);assert.equal(first.region,0);
  const phase2=await page.evaluate(()=>{const e=window.__winterBoss,api=G.PKMSVVWinterBoss;e.hurt(99999999);e.hurt(99999999);return {status:api.status(),hp:e.hp,dead:e.dead,dex:e.dex};});
  assert.equal(phase2.status.phase,2);assert.equal(phase2.status.guards.length,3);assert.equal(phase2.hp,27300);assert.equal(phase2.dead,false);
  await page.screenshot({path:path.join(out,'winter-boss-phase2.png')});
  const phase3=await page.evaluate(()=>{
   const e=window.__winterBoss,api=G.PKMSVVWinterBoss,p=G.Game.player;
   for(const id of api.status().guards){const n=G.EnemyMgr.get(id);if(!n||n.dex!==361)throw Error('Wrong guard sprite');n.hurt(999999);}
   e.update(1.4,p);e.hurt(99999999);
   return {status:api.status(),hp:e.hp,dead:e.dead,scouts:api.status().scouts.map(id=>G.EnemyMgr.get(id)?.dex)};
  });
  assert.equal(phase3.status.phase,3);assert.equal(phase3.hp,12600);assert.equal(phase3.dead,false);assert.deepEqual(phase3.scouts,[225,225]);
  const cast=await page.evaluate(()=>{
   const e=window.__winterBoss,p=G.Game.player;e.update(1.4,p);e.bossInit();e.bossStart('beam',p);e.bossStart('beam',p);e.bossStart('beam',p);
   return G.Hazards.all.filter(h=>h.pkmsvvWinterOwner===e.id&&!h.hit).map(h=>({kind:h.kind,delay:h.delay,type:h.type}));
  });assert.ok(cast.some(h=>h.type==='ice'&&h.delay>=1.1));
  await page.screenshot({path:path.join(out,'winter-boss-phase3.png')});
  const final=await page.evaluate(()=>{
   const e=window.__winterBoss,api=G.PKMSVVWinterBoss,q=G.PKMSVVQuickRegion,p=G.Game.player;
   // Record calls to the real native pickup function; still execute it.
   const old=G.Pickups.drop,calls=[];G.Pickups.drop=function(...a){calls.push(a[0]);return old.apply(this,a);};
   try{e.hurt(99999999);e.die();G.EnemyMgr.update(.016,p);}
   finally{G.Pickups.drop=old;}
   const result={status:api.status(),dead:e.dead,bossDelta:p.bosses-window.__bossesBefore,tickets:calls.filter(k=>k==='ticket').length,finalBefore:!!q.finalBoss};
   G.Game.debugTime(1803);q.updateRegionBoss();return {...result,finalDex:q.finalBoss?.dex,finalId:q.finalBoss?.id};
  });
  assert.equal(final.dead,true);assert.equal(final.status.completed,true);assert.equal(final.tickets,2);assert.equal(final.bossDelta,1);assert.equal(final.finalBefore,false);assert.equal(final.finalDex,150);assert.notEqual(final.finalId,first.status.id);
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'winter-boss-encounter.json'),JSON.stringify({assets,first,phase2,phase3,cast,final},null,2));console.log('WINTER_BOSS_NATIVE_PASS='+JSON.stringify({first,phase2,phase3,cast,final}));
 }finally{await browser?.close();await site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
