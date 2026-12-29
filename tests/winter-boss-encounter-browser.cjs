'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const site=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const ready=async(label='combat')=>{
   await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.selectedRegion===0&&!G.Game.player?.dead&&!document.querySelector('.pkmsvv-evo:not([hidden])')&&!G.UI.isOpen('scr-levelup')&&!G.UI.isOpen('scr-item')&&!G.UI.isOpen('scr-bond'),null,{timeout:15000}).catch(async err=>{
    const diagnostic=await page.evaluate(()=>({state:G.Game.state,time:G.Game.st.time,region:G.PKMSVVQuickRegion.selectedRegion,player:{hp:G.Game.player?.hp,maxHp:G.Game.player?.maxHp,dead:G.Game.player?.dead},winter:G.PKMSVVWinterBoss.status(),rift:G.Rift.inArena,judgment:G.Judgment.active,screens:[...document.querySelectorAll('.scr:not(.hidden)')].filter(x=>x.getClientRects().length).map(x=>({id:x.id,cls:x.className,text:x.textContent.slice(0,160)}))}));
    fs.writeFileSync(path.join(out,'winter-boss-blocker.json'),JSON.stringify({label,diagnostic,errors},null,2));await page.screenshot({path:path.join(out,'winter-boss-blocker.png')});
    throw Error(label+' '+JSON.stringify(diagnostic)+' '+err.message);
   });
  };
  const phaseView=async(phase)=>{
   await ready();
   await page.waitForFunction(n=>{const e=window.__winterBoss,s=G.PKMSVVWinterBoss.status();return e&&!e.dead&&s?.phase===n&&s.lock===0&&e.flash<=0&&G.Game.state==='playing';},phase,{timeout:15000});
   await page.screenshot({path:path.join(out,'winter-boss-phase'+phase+'.png')});
  };
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.__pkmsvvWinterReplayQA=true;Date.now=()=>Date.parse('2026-12-15T12:00:00Z');});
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
    document.querySelector('.pkmsvv-evo:not([hidden]) .pkmsvv-evo-skip')?.click();
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.selectedRegion===0,null,{timeout:30000});
  const first=await page.evaluate(()=>{
   const q=G.PKMSVVQuickRegion,api=G.PKMSVVWinterBoss,p=G.Game.player;
   // QA-only health buffer for a level-one hero at artificially advanced time.
   // Native hazards deliberately clear invulnerability. Keep actual hurt
   // and collision logic, but avoid fixture death. Never alter game balance.
   p.maxHp=100000;p.hp=p.maxHp;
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
  await ready();
  await page.screenshot({path:path.join(out,'winter-boss-phase1.png')});
  const phase2=await page.evaluate(()=>{const e=window.__winterBoss,api=G.PKMSVVWinterBoss;e.hurt(99999999);e.hurt(99999999);return {status:api.status(),hp:e.hp,dead:e.dead,dex:e.dex};});
  assert.equal(phase2.status.phase,2);assert.equal(phase2.status.guards.length,3);assert.equal(phase2.hp,27300);assert.equal(phase2.dead,false);
  await phaseView(2);
  const phase3=await page.evaluate(()=>{
   const e=window.__winterBoss,api=G.PKMSVVWinterBoss,p=G.Game.player;
   for(const id of api.status().guards){const n=G.EnemyMgr.get(id);if(!n||n.dex!==361)throw Error('Wrong guard sprite');n.hurt(999999);}
   // After killing the guardians, let real simulation ticks release the shield.
   return {guardIds:api.status().guards};
  });
  await ready();
  await page.waitForFunction(()=>G.PKMSVVWinterBoss.status()?.guardTime===0,null,{timeout:12000});
  const third=await page.evaluate(()=>{
   const e=window.__winterBoss,api=G.PKMSVVWinterBoss;
   e.hurt(99999999);
   return {status:api.status(),hp:e.hp,dead:e.dead,scouts:api.status().scouts.map(id=>G.EnemyMgr.get(id)?.dex)};
  });
  assert.deepEqual(phase3.guardIds,[]);assert.equal(third.status.phase,3);assert.equal(third.hp,12600);assert.equal(third.dead,false);assert.deepEqual(third.scouts,[225,225]);
  await phaseView(3);
  const cast=await page.evaluate(()=>{
   const e=window.__winterBoss,p=G.Game.player;
   G.Hazards.clear();e.bossInit();e.bossStart('beam',p);
   if(!G.Hazards.all.some(h=>h.pkmsvvWinterOwner===e.id&&h.type==='ice'&&h.delay>=1.1)){
    G.Hazards.clear();e.bossInit();e.bossStart('beam',p);
   }
   return G.Hazards.all.filter(h=>h.pkmsvvWinterOwner===e.id&&!h.hit).map(h=>({kind:h.kind,delay:h.delay,type:h.type}));
  });assert.ok(cast.some(h=>h.type==='ice'&&h.delay>=1.1));
  await page.screenshot({path:path.join(out,'winter-boss-telegraph.png')});
  const impact=await page.evaluate(()=>{
   const e=window.__winterBoss,p=G.Game.player;
   G.Hazards.clear();e.bossInit();e.bossStart('beam',p);
   if(!G.Hazards.all.some(h=>h.pkmsvvWinterOwner===e.id&&h.type==='ice'&&h.delay>=1.1)){
    G.Hazards.clear();e.bossInit();e.bossStart('beam',p);
   }
   const h=G.Hazards.all.find(h=>h.pkmsvvWinterOwner===e.id&&h.type==='ice'&&h.delay>=1.1);
   if(!h)throw Error('Missing real winter signature');
   const prior={x:p.x,y:p.y};p.x=h.kind==='zone'?h.x:h.x+Math.cos(h.angle)*75;p.y=h.kind==='zone'?h.y:h.y+Math.sin(h.angle)*75;
   p.hp=p.maxHp;const hp=p.hp;G.Hazards.update(h.delay+.01);
   const result={kind:h.kind,hit:h.hit,damage:hp-p.hp,dead:p.dead};p.x=prior.x;p.y=prior.y;return result;
  });
  assert.equal(impact.hit,true);assert.ok(impact.damage>0,JSON.stringify(impact));assert.equal(impact.dead,false);
  await ready('before Snow King death');
  const final=await page.evaluate(()=>{
   const e=window.__winterBoss,api=G.PKMSVVWinterBoss,q=G.PKMSVVQuickRegion,p=G.Game.player;
   // Record calls to the real native pickup function; still execute it.
   const old=G.Pickups.drop,calls=[];G.Pickups.drop=function(...a){calls.push(a[0]);return old.apply(this,a);};
   try{e.hurt(99999999);e.die();G.EnemyMgr.update(.016,p);}
   finally{G.Pickups.drop=old;}
   const result={status:api.status(),dead:e.dead,bossDelta:p.bosses-window.__bossesBefore,tickets:calls.filter(k=>k==='ticket').length,finalBefore:!!q.finalBoss};
   return {...result,state:G.Game.state};
  });
  assert.equal(final.dead,true);assert.equal(final.status.completed,true);assert.equal(final.tickets,2);assert.equal(final.bossDelta,1);assert.equal(final.finalBefore,false);
  await ready('after Snow King death');
  await page.evaluate(()=>{G.Game.debugTime(1803);G.PKMSVVQuickRegion.updateRegionBoss();});
  await page.waitForFunction(()=>!!G.PKMSVVQuickRegion.finalBoss,null,{timeout:12000}).catch(async err=>{
   throw Error('Regional final not spawned after resuming native choices: '+JSON.stringify(await page.evaluate(()=>({state:G.Game.state,time:G.Game.st.time,region:G.PKMSVVQuickRegion.selectedRegion,rift:G.Rift.inArena,judgment:G.Judgment.active,dead:G.Game.player.dead,hp:G.Game.player.hp,winter:G.PKMSVVWinterBoss.status(),evo:!!document.querySelector('.pkmsvv-evo')})))+' '+err.message);
  });
  const regional=await page.evaluate(()=>{const q=G.PKMSVVQuickRegion,b=q.finalBoss;return {dex:b.dex,id:b.id,final:b.pkmsvvExploreFinal,activeWinter:G.PKMSVVWinterBoss.status(),winterActors:G.EnemyMgr.all().filter(e=>e.pkmsvvWinterActor&&!e.dead).length};});
  assert.equal(regional.dex,150);assert.notEqual(regional.id,first.status.id);assert.equal(regional.final,true);assert.equal(regional.winterActors,0);
  // Native victory settlement, real Research Lab incubator claim, reload.
  await ready('before regional final death');
  await page.evaluate(()=>{const b=G.PKMSVVQuickRegion.finalBoss;b.hurt(b.hp+b.shield+99999999);});
  await page.waitForFunction(()=>G.Game.state==='over',null,{timeout:15000});
  const earned=await page.evaluate(()=>({state:G.PKMSVVBigUpdateQA.winterStatus(),proof:G.DB.save.pkmsvvIncubator?.winter2026?.proof,egg:G.DB.save.pkmsvvIncubator?.winter2026?.egg}));
  assert.equal(earned.state,'pending');assert.match(earned.proof,/^[a-f0-9]{32}$/);assert.equal(earned.egg,null);
  await page.evaluate(()=>{clearInterval(window.__keep);G.Flow.goMenu();G.PKMSVVWiki.open();});
  await page.locator('[data-research-hotspot="support"]').click();
  await page.locator('[data-support-station-tab="incubator"]').click();
  const claim=page.locator('[data-winter-egg-claim]');assert.equal(await claim.isDisabled(),false);await claim.click();
  await page.waitForFunction(()=>G.PKMSVVBigUpdateQA.winterStatus()==='claimed',null,{timeout:10000});
  const receipt=await page.evaluate(()=>{const i=G.DB.save.pkmsvvIncubator,w=i.winter2026,e=i.eggs[w.egg];return {proof:w.proof,egg:w.egg,dex:e?.dex,from:e?.from,baby:G.PKMSVVBigUpdateQA.isEggOnly(e?.dex),duplicate:G.PKMSVVBigUpdateQA.claimWinterEgg()};});
  assert.equal(receipt.proof,earned.proof);assert.equal(receipt.from,'winter-baby');assert.equal(receipt.baby,true);assert.equal(receipt.duplicate,null);
  await page.screenshot({path:path.join(out,'winter-baby-claimed.png')});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBigUpdateQA?.winterStatus,null,{timeout:40000});
  const reloaded=await page.evaluate(()=>({state:G.PKMSVVBigUpdateQA.winterStatus(),receipt:G.DB.save.pkmsvvIncubator?.winter2026}));
  assert.equal(reloaded.state,'claimed');assert.equal(reloaded.receipt.proof,receipt.proof);assert.equal(reloaded.receipt.egg,receipt.egg);
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'winter-boss-encounter.json'),JSON.stringify({assets,first,phase2,phase3:third,cast,impact,final,regional,earned,receipt,reloaded},null,2));console.log('WINTER_BOSS_NATIVE_PASS='+JSON.stringify({first,phase2,phase3:third,cast,impact,final,regional,earned,receipt,reloaded}));
 }finally{await browser?.close();await site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
