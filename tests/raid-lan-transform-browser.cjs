'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const gmax=process.env.PKMSVV_WEB_GMAX_QA==='1',out=path.resolve(gmax?'dist/gmax-web-native-qa':'dist/december-season-qa');
 fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const profiles=gmax?[{dex:6,id:'mega',stone:'charizarditex',sprite:10006},{dex:25,id:'gigantamax',sprite:150025}]:
   [{dex:6,id:'mega',stone:'charizarditex',sprite:10006},{dex:448,id:'mega',stone:'lucarionite',sprite:10448}];
  const pages=[];
  for(const q of profiles){
   const context=await browser.newContext({viewport:{width:1280,height:800}}),p=await context.newPage();pages.push(p);
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await p.goto('http://127.0.0.1:'+server.port+'/game/?pkmsvvRaidLanQA=1',{waitUntil:'domcontentloaded',timeout:40000});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:40000});
   const ready=await p.evaluate(q=>{
    const s=G.DB.save;Object.assign(s,{partner:q.dex,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true,
     megaStones:q.stone?{[q.stone]:1}:{},pkmsvvPowerItems:q.id==='gigantamax'?{dynamax:true,['gigantamax:'+q.dex]:true}:{},pkmsvvPowerLoadout:{[q.dex]:q.id}});
    s.owned={...s.owned,25:{at:1},[q.dex]:{at:1}};
    G.DB.commit(true);G.Flow.goMenu();
    return {selected:G.PKMSVVSpecialPowerQA.selected(s,q.dex),sprite:q.id==='mega'?G.PKMSVVMegaPhase3.raidOwnedForm(q.dex,false)?.spriteId:G.PKMSVVSpecialPowerQA.gmaxArt(q.dex,false)?.id};
   },q);
   assert.deepEqual(ready,{selected:q.id,sprite:q.sprite},'Actual owned compiled transformation missing');
   await p.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:10000});
  }
  // Both real independent profiles must finish their one-time menu migration
  // BEFORE the strict no-save-change battle baseline. The host owns an
  // already-supported legacy Mega Stone, so a zero-point receipt is valid.
  // Build 40 captured the host before the 1500ms migration timer fired.
  // Preserve the exact full-save assertion after the battle; do not filter
  // timestamps, receipts, inventory or wallet fields out of the comparison.
  for(let i=0;i<pages.length;i++){
   const q=profiles[i],p=pages[i];
   const migrated=await p.evaluate(()=>{
    const s=G.DB.save,points=Number(s.arenaGacha?.points)||0;
    G.PKMSVVMegaGacha.syncMegaCompensation(s);
    const settled=JSON.stringify(s);
    const again=G.PKMSVVMegaGacha.syncMegaCompensation(s);
    const key=JSON.parse(localStorage.getItem('ps.session'));
    return {receipt:s.pkmsvvMegaCompensationV1||null,delta:(Number(s.arenaGacha?.points)||0)-points,
     again:again??null,unchanged:JSON.stringify(s)===settled,persisted:localStorage.getItem('ps.save.'+key)===settled};
   });
   assert.equal(migrated.delta,0,'already-supported stone must not be compensated');
   assert.deepEqual(migrated.receipt,q.stone?{schema:1,paid:{}}:null,'expected migration receipt for legacy fixture');
   assert.equal(migrated.again,null,'migration is idempotent');
   assert.equal(migrated.unchanged,true);
   assert.equal(migrated.persisted,true,'capture only a persisted baseline');
  }
  const [host,guest]=pages,pre=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const room=await host.evaluate(()=>G.PKMSVVRaidLanQA.create(150,'normal',true,false));
  assert.equal(await guest.evaluate(id=>G.PKMSVVRaidLanQA.join(id,false),room),true);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.lock());
  for(const p of pages)await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  const base=await host.evaluate(()=>{
   const all=[G.Game.player,...G.PKMSVVRaidPartyQA.actors()],e=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);
   e.update=()=>{};G.Hazards.clear();G.Projectiles.clear();G.Combat.clearFields();
   let spot;
   for(let y=-400;y<=400&&!spot;y+=20)for(let x=-400;x<=400&&!spot;x+=20)
    if(G.World.isFree(x,y,e.r+5,true)&&!G.World.isLiquid(x,y))spot={x,y};
   if(!spot)throw Error('No transformation sample spot');
   e.x=spot.x;e.y=spot.y;G.EnemyMgr.rebuildGrid();
   for(const p of all){p.x=e.x;p.y=e.y;p.invuln=100;p.moves=[];p.slots=[];p._megaEnergy=100;p.hp=p.maxHp*.6;}
   return all.map(p=>({uid:p.uid,dex:p.dex,selection:G.PKMSVVRaidPartyQA.selectedPower(p),sprite:p.anim.dex,maxHp:p.maxHp,cd:p.cdMul,atk:p.atkMul,baseAtk:p.baseAtk,r:p.r,scale:p.anim.scale}));
  });
  assert.deepEqual(base.map(b=>b.selection),profiles.map(q=>q.id));
  await host.bringToFront();await host.waitForFunction(()=>G.PKMSVVSpecialPowerQA.canActivate(G.Game.player),null,{timeout:12000});
  await host.keyboard.press('5');
  await host.waitForFunction(()=>G.Game.player._megaActive===true,null,{timeout:8000});
  await guest.bringToFront();await guest.waitForFunction(()=>G.PKMSVVRaidPartyQA.mirrorPower(G.Game.player)?.ready===true,null,{timeout:12000});
  await guest.locator('#pkmsvv-special-power-button').click();
  await host.waitForFunction(gmax=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0];return gmax?p._pkmsvvSpecialPowerActive==='gigantamax':p._megaActive===true;
  },gmax,{timeout:8000});
  const active=await host.evaluate(()=>[G.Game.player,...G.PKMSVVRaidPartyQA.actors()].map(p=>({dex:p.dex,sprite:p.anim.dex,uid:p.uid,maxHp:p.maxHp,ratio:p.hp/p.maxHp,cd:p.cdMul,atk:p.atkMul,baseAtk:p.baseAtk,r:p.r,energy:G.PKMSVVMegaPhase3.energy(p)})));
  for(let i=0;i<active.length;i++){
   const a=active[i],b=base[i],q=profiles[i];assert.equal(a.dex,b.dex);assert.equal(a.sprite,q.sprite);assert.equal(a.energy,0);assert.ok(Math.abs(a.ratio-.6)<1e-8);
   if(q.id==='mega'){assert.ok(Math.abs(a.cd-b.cd*.7)<1e-8);assert.equal(a.maxHp,b.maxHp);assert.ok(a.baseAtk>b.baseAtk);}
   else{assert.equal(a.maxHp,b.maxHp*2);assert.equal(a.r,b.r);assert.ok(Math.abs(a.atk-b.atk*1.4)<1e-8);}
  }
  await guest.waitForFunction(q=>[G.Game.player,...G.PKMSVVRaidPartyQA.actors()].every(p=>p.anim.dex===q.find(a=>a.uid===p.uid).sprite&&!p._megaActive&&!p._pkmsvvSpecialPowerActive&&p.maxHp===q.find(a=>a.uid===p.uid).maxHp),active,{timeout:10000});
  let wave=null;
  if(gmax){
   wave=await host.evaluate(()=>{
    const p=G.PKMSVVRaidPartyQA.actors()[0],e=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId),before=e.hp;
    G.PKMSVVSpecialPowerQA.tick(p,3);
    const s=G.PKMSVVWebGmaxWavesQA.state(p),ledger=G.PKMSVVLegendaryRaidCombatQA.liveSkillStats().find(x=>x.uid===p.uid)?.moves.find(x=>x.id==='gmax-power-'+p.dex);
    return {count:s?.count,hpLoss:before-e.hp,credited:ledger?.damage,energy:G.PKMSVVMegaPhase3.energy(p)};
   });
   assert.equal(wave.count,1);assert.ok(wave.hpLoss>0);assert.equal(wave.credited,wave.hpLoss);assert.equal(wave.energy,0);
  }
  const end=await host.evaluate(gmax=>[G.Game.player,...G.PKMSVVRaidPartyQA.actors()].map((p,i)=>{
   if(gmax&&i===1)G.PKMSVVSpecialPowerQA.tick(p,12);
   else G.PKMSVVMegaPhase3.tick(p,30);
   return {uid:p.uid,sprite:p.anim.dex,dex:p.dex,cd:p.cdMul,atk:p.atkMul,maxHp:p.maxHp,ratio:p.hp/p.maxHp,baseAtk:p.baseAtk,active:!!p._megaActive||!!p._pkmsvvSpecialPowerActive,cooldown:gmax&&i===1?G.PKMSVVSpecialPowerQA.state(p).cooldown:p._megaCooldownRemaining};
  }),gmax);
  for(let i=0;i<end.length;i++){const a=end[i],b=base[i];assert.equal(a.sprite,b.sprite);assert.equal(a.maxHp,b.maxHp);assert.ok(Math.abs(a.cd-b.cd)<1e-8);assert.ok(Math.abs(a.atk-b.atk)<1e-8);assert.equal(a.baseAtk,b.baseAtk);assert.equal(a.active,false);assert.equal(a.cooldown,gmax&&i===1?80:200);}
  await guest.waitForFunction(q=>[G.Game.player,...G.PKMSVVRaidPartyQA.actors()].every(p=>!p._pkmsvvRaidFormVisual&&p.anim.dex===q.find(a=>a.uid===p.uid).sprite&&p.maxHp===q.find(a=>a.uid===p.uid).maxHp)&&G.PKMSVVRaidPartyQA.mirrorPower(G.Game.player)?.cooldown>0,end,{timeout:8000});
  await host.evaluate(()=>G.Game.quit());
  for(const p of pages)await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='quit'&&!G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:15000});
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);assert.deepEqual(errors,[]);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
  const report={profiles,base,active,wave,end,qaOnly:true};
  fs.writeFileSync(path.join(out,'raid-lan-transform-report.json'),JSON.stringify(report,null,2));
  console.log('RAID_NATIVE_TRANSFORMS_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
