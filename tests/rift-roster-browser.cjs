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
   function open(tierRoll){
    const old=Math.random;let first=true;
    Math.random=()=>{if(first){first=false;return tierRoll;}return old();};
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
   const {a,b}=open(.9),id=b.dex;
   ok(!G.PKMSVVDexDefeats.unlocked(s,id),'Test must select a previously undiscovered species');
   b.hurt(b.hp+(b.shield||0)+1,'#fff',0,0,0);
   ok(b.dead&&b.hp<=0,'Native lethal hit did not kill');
   G.Progress.kill(b);
   ok(G.PKMSVVDexDefeats.unlocked(s,id)&&G.PKMSVVDexDefeats.canRecruit(s,id),'Actual Rift kill did not unlock Recruitment');
   ok(JSON.stringify(s.legends||{})===beforeLegends,'Rare Rift target incorrectly entered Legendary record');
   G.Rift.update(0,player,G.Game.st.time);
   ok(a.phase==='won'&&(s.stats.riftWins||0)===wins+1,'Rift victory event missing');
   return {records,unlockedDex:id,realNativeDeath:true,legendaryLedgerUnchanged:true,riftVictory:true};
  });
  assert.equal(report.records.length,18);assert.deepEqual(errors,[]);
  await p.screenshot({path:path.join(out,'rift-victory.png')});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('NATIVE_RIFT_ROSTER_PASS='+JSON.stringify(report));
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
