'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidPartyQA&&!!G.PKMSVVLegendaryRaidCombatQA,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
   s.owned={...s.owned,25:{at:1}};delete s.owned[150];s.shiny={...s.shiny};delete s.shiny[150];G.DB.commit(true);G.Flow.goMenu();
  });
  // A fresh local profile receives Pippi's one-time home-menu migration
  // on its normal 250ms UI tick. Wait for that REAL migration and ledger
  // commit before the practice baseline, not just for DB.save to exist.
  // Never set refundReviveV1 manually, disable the migration or ignore
  // updated/led/Pippi keys in the exact-save assertions below.
  await page.waitForFunction(()=>G.Game.state==='ui'&&
   G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:10000});
  const initialized=await page.evaluate(()=>({
   pippi:G.DB.save.pkmsvvPippi,coins:G.DB.save.coins,ledger:G.DB.save.led
  }));
  assert.equal(initialized.pippi.refundReviveV1,true);
  assert.equal(initialized.pippi.refundedCoins,0,'fresh profile has no retired revive purchase');
  console.log('RAID_PARTY_MENU_INITIALIZED='+JSON.stringify(initialized));
  const hub=page.locator('#pkmsvv-legendary-raid-hub');
  const open=async(reward=false)=>{
   assert.equal(await page.locator('#pkmsvv-legendary-raid-entry').count(),0);
  await page.evaluate(()=>G.PKMSVVLegendaryRaidQA.open());
   await hub.locator('[data-raid-dex="150"]').click();
   await hub.locator('[data-raid-party="team"]:not([disabled])').click();
   const startButton=hub.locator(reward?'[data-raid-rewarded]:not([disabled])':'[data-raid-practice]:not([disabled])');
   await startButton.waitFor();
   // Start and disable hero attacks in the same task before any game frame.
   return await startButton.evaluate(el=>{
    el.click();
    if(G.Game.state!=='playing'||G.PKMSVVLegendaryRaidCombatQA.status()?.partySize!==4)throw Error('Raid did not start synchronously');
    const p=G.Game.player;p.maxHp=100000;p.hp=p.maxHp;p.moves=[];p.slots=[];
    if(p.dmgDealt!==0||G.Projectiles.all().some(q=>q.friendly&&q.owner===p))throw Error('Hero attacked before isolation fixture');
    const a=G.PKMSVVLegendaryRaidCombatQA.status(),b=G.EnemyMgr.get(a.bossId);
    return {status:a,bossHp:b.hp,coop:G.Coop.active,roster:G.PKMSVVRaidPartyQA.info(),everyone:G.Game.everyone().length,native:G.PKMSVVRaidPartyQA.actors().every(p=>p instanceof G.Player)};
   });
  };
  const pre=await page.evaluate(()=>JSON.stringify(G.DB.save));
  const initial=await open();
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),pre,'Raid entry must not change the initialized profile');
  assert.equal(initial.bossHp,15360);assert.equal(initial.coop,false);assert.equal(initial.everyone,4);assert.equal(initial.native,true);
  assert.deepEqual(initial.roster.map(x=>x.dex),[3,6,9]);assert.ok(initial.roster.every(x=>x.move&&!x.dead));
  // Legacy dmgDealt increments even for invulnerability/shield-blocked hits.
  // Wait for effective native skill damage AND HP loss AND real movement,
  // all on the same uninterrupted run; do not poke Enemy.hurt here.
  const inspect=()=>page.evaluate(()=>{
   const raid=G.PKMSVVLegendaryRaidCombatQA,status=raid.status(),boss=status&&G.EnemyMgr.get(status.bossId);
   return {status,actors:G.PKMSVVRaidPartyQA.info(),hp:boss?.hp,maxHp:boss?.maxHp,shield:boss?.shield,invuln:boss?.invuln,heroDamage:G.Game.player?.dmgDealt,skillStats:raid.liveSkillStats()};
  });
  try{
   await page.waitForFunction(({bossHp,roster})=>{
    const raid=G.PKMSVVLegendaryRaidCombatQA,status=raid.status(),boss=status&&G.EnemyMgr.get(status.bossId);
    if(!boss||boss.hp>=bossHp)return false;
    return G.PKMSVVRaidPartyQA.info().some((p,i)=>Math.hypot(p.x-roster[i].x,p.y-roster[i].y)>4)&&
     raid.liveSkillStats().slice(1).some(a=>a.total>0&&a.moves.some(m=>m.hits>0&&m.damage>0));
   },{bossHp:initial.bossHp,roster:initial.roster},{timeout:30000});
  }catch(err){
   const diagnostic=await inspect();
   fs.writeFileSync(path.join(out,'raid-party-live-failure.json'),JSON.stringify({initial,diagnostic,errors},null,2));
   console.error('RAID_PARTY_LIVE_FAILURE='+JSON.stringify({initial,diagnostic,errors}));
   throw err;
  }
  const after=await inspect();
  console.log('RAID_PARTY_EFFECTIVE_HIT='+JSON.stringify(after));
  assert.ok(after.hp<initial.bossHp);assert.ok(after.actors.some((p,i)=>Math.hypot(p.x-initial.roster[i].x,p.y-initial.roster[i].y)>4));assert.equal(after.heroDamage,0);
  assert.equal(after.skillStats.length,4);assert.equal(after.skillStats[0].total,0);
  assert.ok(after.skillStats.slice(1).some(a=>a.total>0&&a.moves.some(m=>m.hits>0&&m.damage>0)));
  assert.ok(after.skillStats.reduce((sum,a)=>sum+a.total,0)<=initial.bossHp);
  assert.ok(after.skillStats.slice(1).every((a,i)=>a.dex===initial.roster[i].dex));
  // Live rows are detached: callers cannot change the authoritative ledger.
  const detached=await page.evaluate(()=>{
   const raid=G.PKMSVVLegendaryRaidCombatQA,rows=raid.liveSkillStats(),row=rows.find(r=>r.ally&&r.moves.length);
   const amount=row.moves[0].damage;row.moves[0].damage=-1;row.total=-1;
   return raid.liveSkillStats().some(r=>r.ally&&r.dex===row.dex&&r.moves.some(m=>m.id===row.moves[0].id&&m.damage>=amount));
  });
  assert.equal(detached,true);
  await page.screenshot({path:path.join(out,'raid-party-live-combat.png')});
  const impact=await page.evaluate(()=>{
   const ally=G.PKMSVVRaidPartyQA.actors().find(p=>!p.dead);
   G.Hazards.clear();ally.invuln=0;const before=ally.hp;
   G.Hazards.add({kind:'zone',x:ally.x,y:ally.y,r:12,delay:.1,dmg:12,type:'dragon',color:'#bfa3ff'});
   G.Hazards.update(.11);const got=before-ally.hp;
   ally.invuln=0;ally.hurt(999999,null,true);
   return {dex:ally.dex,damage:got,dead:ally.dead,hp:ally.hp,heroAlive:!G.Game.player.dead};
  });
  assert.ok(impact.damage>0);assert.equal(impact.dead,true);assert.equal(impact.hp,0);assert.equal(impact.heroAlive,true);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),pre,'live AI hits, hazards and ally faint must not change save');
  await page.evaluate(()=>G.Game.quit());await hub.locator('[data-raid-result="quit"]').waitFor({timeout:10000});
  const clean=await page.evaluate(()=>({actors:G.PKMSVVRaidPartyQA.actors().length,active:G.PKMSVVLegendaryRaidCombatQA.active,save:JSON.stringify(G.DB.save),bosses:G.EnemyMgr.all().length}));
  assert.equal(clean.actors,0);assert.equal(clean.active,false);assert.equal(clean.bosses,0);
  if(clean.save!==pre){
   const before=JSON.parse(pre),after=JSON.parse(clean.save);
   const diff=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k])).map(k=>({key:k,before:before[k],after:after[k]}));
   fs.writeFileSync(path.join(out,'raid-party-save-mutation.json'),JSON.stringify(diff,null,2));
   console.error('RAID_PARTY_SAVE_MUTATION='+JSON.stringify(diff));
  }
  assert.equal(clean.save,pre,'practice cleanup must preserve every field of the initialized profile');
  const skillStats=await page.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.result().skillStats);
  assert.equal(skillStats.length,4);assert.equal(skillStats[0].total,0);
  assert.ok(skillStats.slice(1).some(a=>a.total>0&&a.moves.some(m=>m.damage>0&&m.hits>0)));
  assert.ok(skillStats.reduce((sum,a)=>sum+a.total,0)<=initial.bossHp);
  assert.equal(await hub.locator('[data-raid-skill-actor]').count(),4);
  assert.ok(await hub.locator('[data-raid-skill-move]').count()>0);
  await page.screenshot({path:path.join(out,'raid-party-skill-summary.png')});
  await page.keyboard.press('Escape');
  const rewarded=await open(true);assert.equal(rewarded.status.rewardedMode,true);
  // QA time-compressed actual boss hit path. Keep AI alive and active,
  // but never mock settlement or call reward planner directly.
  for(let phase=1;phase<=3;phase++){
   await page.evaluate(()=>{
    const a=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(a.bossId);e.hurt(999999);
   });
   if(phase<3)await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:10000});
  }
  await hub.locator('[data-raid-result="win"]').waitFor({timeout:10000});
  const result=await page.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),owned:G.DB.save.owned[150],ledger:G.DB.save.pkmsvvLegendaryRaidV1,actors:G.PKMSVVRaidPartyQA.actors().length}));
  assert.equal(result.result.party,true);assert.equal(result.result.reward.award,null);assert.equal(result.result.reward.unlocked,true);assert.equal(result.owned,undefined);assert.equal(result.actors,0);assert.equal(result.result.allies.length,3);
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'raid-party-report.json'),JSON.stringify({initialized,initial,after,impact,skillStats,result},null,2));console.log('RAID_PARTY_NATIVE_PASS='+JSON.stringify({initialized,initial,after,impact,skillStats,result}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
