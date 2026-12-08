'use strict';
// Actual compiled game: native Rift.debugArena -> real constructor/manager
// -> loss/return for all nine selected Regions; actual lethal hit and
// Pokédex unlock at the end. No direct DB.grant or fake defeat event.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const p=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'}),errors=[];
 const out=path.resolve('dist/rift-roster-qa');fs.mkdirSync(out,{recursive:true});
 try{
  p.on('pageerror',e=>errors.push(String(e)));await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVRiftRoster&&G.PKMSVVQuickRegion&&G.PKMSVVDexDefeats,null,{timeout:45000});
  await p.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,pkmsvvDefeatedDex:{25:true}});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvExploreSeals=Object.fromEntries(['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea'].map(n=>[n,true]));
   G.DB.commit(true);G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot start Kanto');
   window.__riftKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(b=>/Không dùng Berry|No Berry/.test(b.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
  });
  await p.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.selectedRegion===0,null,{timeout:35000});
  const report=await p.evaluate(()=>{
   clearInterval(window.__riftKeep);
   const q=G.PKMSVVQuickRegion,api=G.PKMSVVRiftRoster,player=G.Game.player,s=G.DB.save,records=[];
   const ok=(value,message)=>{if(!value)throw Error(message);};
   player.moves=[];player.slots=[];player.invuln=2000;
   // Reproduce the reported Nidorino (#033) on the actual local game.
   // Native manager and lethal hit, no direct grant or manual Progress.kill.
   const nidorino=G.DEX_BY[33];ok(nidorino?.name==='Nidorino'&&nidorino.rarity===2,'Wrong Nidorino roster');
   ok(!G.PKMSVVDexDefeats.unlocked(s,33)&&!G.PKMSVVDexDefeats.canRecruit(s,33),'Nidorino must start locked');
   // The actual unified LAN/PC/Android/Web build uses QuickRegion's
   // progressivePool + native constructor/manager, NOT the obsolete
   // standalone rarity overlay. Exercise the real wave gate unmodified.
   const initialTime=G.Game.st.time;
   ok(!q.eligibleByTime(33,0,0)&&!q.progressivePool(0,0).includes(33),'Opening must not spawn Nidorino');
   G.Game.debugTime(480);
   ok(G.Game.st.time===480&&q.eligibleByTime(33,0),'Nidorino must be eligible in this wave');
   ok(q.progressivePool(0).includes(33),'Actual late-wave roster must contain Nidorino');
   const wild=new G.Enemy({dex:33,name:'Nidorino',hp:100,spd:0,dmg:1,xp:1,behavior:'chase'},player.x+60,player.y,{hp:1,spd:1,dmg:1});
   const rawWild={hp:wild.maxHp,dmg:wild.dmg,xp:wild.xp},curve=q.exploreDifficulty(0,480);
   G.EnemyMgr.add(wild);
   ok(wild.maxHp===Math.max(1,Math.round(rawWild.hp*curve.hp))&&Math.abs(wild.dmg-Math.max(.1,rawWild.dmg*curve.dmg))<1e-7&&wild.xp===rawWild.xp,'Live Explore difficulty mismatch '+JSON.stringify({rawWild,curve,hp:wild.maxHp,dmg:wild.dmg,xp:wild.xp}));
   ok(wild.dex===33&&wild.anim?.dex===33&&wild.name==='Nidorino'&&!wild.dead,'Actual Nidorino actor mismatch: '+JSON.stringify({dex:wild.dex,sprite:wild.anim?.dex,name:wild.name}));
   ok(!G.PKMSVVDexDefeats.unlocked(s,33),'Spawn alone opened Nidorino');
   wild.hurt(wild.hp+(wild.shield||0)+1,'#fff',0,0,0);
   ok(wild.dead&&wild.hp<=0,'Lethal hit failed');
   G.EnemyMgr.update(0,[player]);
   const dex33={dex:wild.dex,unlocked:G.PKMSVVDexDefeats.unlocked(s,33),canRecruit:G.PKMSVVDexDefeats.canRecruit(s,33),pool:G.Gacha.pool(2,1).some(m=>m.dex===33),stored:JSON.parse(localStorage.getItem('ps.save.'+JSON.parse(localStorage.getItem('ps.session')))||'{}').pkmsvvDefeatedDex?.[33]===true};
   ok(dex33.unlocked&&dex33.canRecruit&&dex33.pool&&dex33.stored,'Nidorino missed unlock: '+JSON.stringify(dex33));
   G.Game.debugTime(initialTime);
   function open(tierRoll,speciesRoll){
    const old=Math.random;let calls=0;
    Math.random=()=>{calls++;if(calls===1)return tierRoll;if(calls===2&&speciesRoll!==undefined)return speciesRoll;return old();};
    try{G.Rift.debugArena();}finally{Math.random=old;}
    const a=G.Rift.arena,b=a&&G.EnemyMgr.get(a.bossId);
    ok(a?.phase==='fight'&&b&&!b.remote&&!b.dead&&b.dex===a.dex&&b.def?.pkmsvvRiftBoss===true&&b.pkmsvvRiftBoss===true,'Native Rift identity mismatch');
    return {a,b};
   }
   function lose(){G.Rift.onEvent(['al']);G.Rift.update(2,player,G.Game.st.time);ok(!G.Rift.inArena,'Rift loss did not return');}
   for(let i=0;i<9;i++){
    if(q.selectedRegion!==i){q.endRun();ok(q.beginRun(i,G.World.biome),'Cannot arm Gen '+(i+1));}
    for(const [roll,tier] of [[.9,3],[.1,4]]){
     ok(api.pool(i,tier).length>0,'Empty real Gen '+(i+1)+' rarity '+tier);
     const {a,b}=open(roll),mon=G.DEX_BY[b.dex];
     ok(q.nationalGen(b.dex)===i+1&&mon.rarity===tier&&!mon.leg&&q.isAllowed(b.dex,i),'Wrong native Gen/rarity: '+b.dex);
     ok(q.enforceLiveEnemy(b,i)===false&&a.dex===b.dex,'Manager re-rolled selected Rift boss');
     records.push({gen:i+1,dex:b.dex,rarity:mon.rarity});
     lose();
    }
   }
   q.endRun();ok(q.beginRun(0,G.World.biome),'Return to Kanto');
   const beforeLegends=JSON.stringify(s.legends||{}),wins=s.stats.riftWins||0;
   // Recruitment has an independent egg-evolution gate. A randomly chosen
   // Rare Rift target can be a legitimate egg-evolution species (e.g. Jynx),
   // which must NOT enter Recruitment merely on defeat. Keep the 18 random
   // roster/identity checks above; choose a normal defeat-policy target for
   // this positive real-kill assertion. Do not mutate pools, policy or save.
   const pool=api.pool(0,3);
   const target=pool.find(m=>!G.PKMSVVDexDefeats.unlocked(s,m.dex)&&G.PKMSVVBigUpdateQA.eggGachaPolicy(s,m.dex)===null);
   ok(target,'No undiscovered normal-policy Rare Kanto Rift target');
   const weights=pool.map(m=>G.PKMSVVDexDefeats.unlocked(s,m.dex)?1:api.UNDISCOVERED_WEIGHT);
   const index=pool.indexOf(target),total=weights.reduce((sum,w)=>sum+w,0);
   const roll=(weights.slice(0,index).reduce((sum,w)=>sum+w,0)+weights[index]/2)/total;
   ok(api.pick(null,(()=>{const rolls=[.9,roll];return ()=>rolls.shift();})())?.dex===target.dex,'Deterministic draw does not select expected real target');
   const {a,b}=open(.9,roll),id=b.dex;
   ok(id===target.dex,'Native Rift did not use deterministic draw: expected '+target.dex+', got '+id);
   ok(!G.PKMSVVDexDefeats.unlocked(s,id)&&G.PKMSVVBigUpdateQA.eggGachaPolicy(s,id)===null,'Test must select a previously undiscovered normal-policy species: '+id);
   b.hurt(b.hp+(b.shield||0)+1,'#fff',0,0,0);
   ok(b.dead&&b.hp<=0,'Native lethal hit did not kill');
   G.Progress.kill(b);
   ok(G.PKMSVVDexDefeats.unlocked(s,id)&&G.PKMSVVDexDefeats.canRecruit(s,id),'Actual Rift kill did not unlock Recruitment: '+JSON.stringify({dex:id,unlocked:G.PKMSVVDexDefeats.unlocked(s,id),canRecruit:G.PKMSVVDexDefeats.canRecruit(s,id),eggPolicy:G.PKMSVVBigUpdateQA.eggGachaPolicy(s,id),sameProfile:G.DB.save===s,inExplore:G.PKMSVVDexDefeats.inExplore(),ledger:s.pkmsvvDefeatedDex?.[id]}));
   ok(JSON.stringify(s.legends||{})===beforeLegends,'Rare Rift target incorrectly entered Legendary record');
   G.Rift.update(0,player,G.Game.st.time);
   ok(a.phase==='won'&&(s.stats.riftWins||0)===wins+1,'Rift victory event missing');
   return {records,nidorino:dex33,unlockedDex:id,realNativeDeath:true,legendaryLedgerUnchanged:true,riftVictory:true};
  });
  assert.equal(report.records.length,18);assert.deepEqual(errors,[]);
  await p.screenshot({path:path.join(out,'rift-victory.png')});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVDexDefeats&&G.UI.isOpen('scr-menu'),null,{timeout:45000});
  assert.equal(await p.evaluate(()=>G.PKMSVVDexDefeats.unlocked(G.DB.save,33)&&G.PKMSVVDexDefeats.canRecruit(G.DB.save,33)&&G.Gacha.pool(2,1).some(m=>m.dex===33)),true,'Nidorino lost on reload');
  await p.evaluate(()=>G.PKMSVVBoxHubUI.openDex());
  await p.locator('#pkmbx-dex-search').fill('Nidorino');
  const card=p.locator('.pkmbx-dex-card[data-dex="33"]');await card.waitFor({state:'visible'});assert.ok(!(await card.getAttribute('class')).includes('is-undefeated'));assert.match(await card.innerText(),/Nidorino/);
  assert.deepEqual(errors,[]);report.nidorino.reloaded=true;report.nidorino.visibleDex=true;
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('NATIVE_RIFT_ROSTER_PASS='+JSON.stringify(report));
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
