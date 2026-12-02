'use strict';
// Real native Host actors, two independent local saves, same species to
// catch accidental Host-selected Nature/Rank/research on guest creation.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const caps=require('../src/pkmsvv-raid-party-qa.js').RAID_UPGRADE_CAPS;
const profiles=[
 {nature:'adamant',slot:0,ability:'torrent',rank:5,pokemon:{hp:2,atk:1,spd:1,cd:1,def:1,regen:1,crit:1,start:1},global:{power:1,vital:1,rapid:1,guard:1},research:{power:2,area:1,duration:2}},
 {nature:'modest',slot:2,ability:'rain-dish',rank:0,pokemon:{hp:6,atk:5,spd:3,cd:4,def:4,regen:3,crit:5,moves:1,start:1},global:{power:4,vital:5,rapid:4,guard:3,area:2,crit:2,opening:1},research:{power:6,area:4,duration:3}}
];
(async()=>{
 const out=path.resolve(process.env.PKMSVV_REGIONAL_FORMS_QA==='1'?'dist/roster59-qa':'dist/december-season-qa');
 fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true});
 let browser;const errors=[],pages=[],expected=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const profile of profiles){
   const ctx=await browser.newContext({viewport:{width:1280,height:800}}),page=await ctx.newPage();pages.push(page);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await page.goto('http://127.0.0.1:'+server.port+'/game/?pkmsvvRaidLanQA=1',{waitUntil:'domcontentloaded',timeout:40000});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA&&!!G.PKMSVVBox2,null,{timeout:40000});
   const result=await page.evaluate(({q,caps})=>{
    const s=G.DB.save,dex=9;
    Object.assign(s,{partner:dex,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true,
      pupg:{[dex]:q.pokemon},globalUpgrades:q.global,pkmsvvResearchRanks:q.research,pnat:{[dex]:[q.nature,1]},pabil:{[dex]:[q.slot,1]},ptm:{[dex]:['ice-beam']},pstart:{[dex]:'ice-beam'}});
    s.owned={...s.owned,25:{at:1},[dex]:{at:1}};
    // Disposable fixture only: build the actual migrated individual record.
    const raw=JSON.parse(JSON.stringify(s));delete raw.pkmsvvBoxSchema;
    const migrated=G.PKMSVVBox.migrate(raw).save;
    for(const k of ['pkmsvvBoxSchema','pkmsvvBox','pkmsvvSelectedInstanceId','pkmsvvTeam6'])s[k]=migrated[k];
    const x=s.pkmsvvBox.find(x=>x.id===s.pkmsvvSelectedInstanceId);
    if(!x||x.dex!==dex)throw Error('No selected individual');
    Object.assign(x,{rank:q.rank,rankBranch:q.rank?'water':null,natureId:q.nature,abilitySlot:q.slot,taughtMoves:['ice-beam']});
    if(!G.PKMSVVBox2.valid(s)||G.PKMSVVBox2.selected(s)?.rank!==q.rank)throw Error('Invalid selected Rank fixture');
    for(const [key,n] of Object.entries(caps.pokemon))if(G.Upgrades.BY[key]?.max!==n)throw Error('Native personal rank cap changed: '+key);
    for(const [key,n] of Object.entries(caps.global))if(G.GlobalPower.BY[key]?.max!==n||G.GlobalPower.BY[key]?.retired)throw Error('Native global rank cap changed: '+key);
    G.DB.commit(true);G.Flow.goMenu();
    const nature=G.NATURE_BY[q.nature],base=G.DEX_BY[dex],mon={...base};
    if(nature.up)mon[nature.up]*=1.1;if(nature.down)mon[nature.down]*=.9;
    mon.nature=nature.id;mon.atk=Math.max(mon.pa,mon.sa);
    // Independent calculation using existing native perk functions, not
    // the new wire packer or Raid nativePerks helper.
    const global=G.GlobalPower.effectiveLevels(s),perks=G.GlobalPower.combine(G.Upgrades.perks(s.pupg[dex]),global);
    const p=new G.Player(mon,perks,false),move=G.GlobalPower.applyMove(G.Moves.instance('ice-beam',1),p);
    const stats=Object.fromEntries(['maxHp','atkMul','spdMul','cdMul','dmgReduce','regenFlat','critChance','areaMul','durationMul'].map(k=>[k,p[k]]));
    const moveStats=Object.fromEntries(['radius','size','width','range','dur','life'].filter(k=>Number.isFinite(move[k])).map(k=>[k,move[k]]));
    return {stats,moveStats,nature:G.Mons.natureOf(dex).id,ability:G.Mons.abilityOf(dex).id,starter:G.startMoveOf(dex),baseHp:base.hp,soloHp:G.Mons.monFor(dex).hp,sa:mon.sa,pa:mon.pa,rank:q.rank,global,opening:perks.startMoves};
   },{q:profile,caps});
   assert.equal(result.nature,profile.nature);assert.equal(result.ability,profile.ability);assert.equal(result.starter,'ice-beam');
   assert.equal(result.soloHp,Math.round(result.baseHp*(1+profile.rank*.06)*100)/100);
   assert.equal(result.global.power,Math.max(profile.global.power,profile.research.power));
   expected.push(result);
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:10000});
  }
  const [host,guest]=pages,pre=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const room=await host.evaluate(()=>G.PKMSVVRaidLanQA.create(150,'normal',true,false,true));
  assert.equal(await guest.evaluate(id=>G.PKMSVVRaidLanQA.join(id,false,true),room),true);
  for(const p of pages)await p.evaluate(()=>G.PKMSVVRaidLanQA.setReady({dex:9,shiny:false},true));
  await host.evaluate(()=>G.PKMSVVRaidLanQA.lock());
  for(const p of pages)await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  const actual=await host.evaluate(()=>{
   const e=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);e.update=()=>{};
   G.Hazards.clear();G.Projectiles.clear();G.Combat.clearFields();
   return [G.Game.player,...G.PKMSVVRaidPartyQA.actors()].map(p=>{
    p.invuln=100;
    const m=p.moves.find(m=>m.id==='ice-beam');
    return {uid:p.uid,dex:p.dex,nature:p.mon.nature,ability:p.abilId,monHp:p.mon.hp,sa:p.mon.sa,pa:p.mon.pa,rankTrait:!!p._pkmbxAbilityAugmented,
     stats:Object.fromEntries(['maxHp','atkMul','spdMul','cdMul','dmgReduce','regenFlat','critChance','areaMul','durationMul'].map(k=>[k,p[k]])),
     moveStats:Object.fromEntries(['radius','size','width','range','dur','life'].filter(k=>Number.isFinite(m?.[k])).map(k=>[k,m[k]])),
     moves:p.moves.map(m=>m.id),natural:G.Moves.poolFor(p.mon,true)};
   });
  });
  for(let i=0;i<actual.length;i++){
   const a=actual[i],b=expected[i];
   assert.equal(a.dex,9);assert.equal(a.nature,b.nature);assert.equal(a.ability,b.ability);assert.equal(a.monHp,b.baseHp);
   assert.ok(Math.abs(a.sa-b.sa)<1e-8);assert.ok(Math.abs(a.pa-b.pa)<1e-8);assert.equal(a.rankTrait,false);
   assert.deepEqual(Object.keys(a.stats),Object.keys(b.stats));
   for(const k of Object.keys(b.stats))assert.ok(Math.abs(a.stats[k]-b.stats[k])<1e-8,'stat '+i+'/'+k+': '+a.stats[k]+' vs '+b.stats[k]);
   assert.deepEqual(a.moveStats,b.moveStats);
   assert.equal(a.moves[0],'ice-beam');assert.equal(a.moves.length,b.opening);
   if(a.moves.length===2){assert(a.natural.includes(a.moves[1]));assert.notEqual(a.moves[1],a.moves[0]);}
  }
  assert.ok(actual[1].stats.maxHp>actual[0].stats.maxHp);assert.ok(actual[1].stats.atkMul>actual[0].stats.atkMul);
  await guest.waitForFunction(a=>{
   const p=G.Game.player,peer=G.PKMSVVRaidPartyQA.actors()[0];
   return p.uid===a[1].uid&&peer.uid===a[0].uid&&p.maxHp===a[1].stats.maxHp&&peer.maxHp===a[0].stats.maxHp&&!p.moves.length&&!peer.moves.length;
  },actual,{timeout:10000});
  await host.evaluate(()=>G.Game.quit());
  for(const p of pages)await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='quit'&&!G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:15000});
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);assert.deepEqual(errors,[]);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
  const report={expected,actual,hostRankExcluded:true,sameSpecies:true,ownUpgrades:true,savesUnchanged:true,qaOnly:true};
  fs.writeFileSync(path.join(out,'raid-lan-upgrades-report.json'),JSON.stringify(report,null,2));
  console.log('RAID_NATIVE_UPGRADES_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
