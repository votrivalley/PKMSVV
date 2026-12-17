'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-big-update-qa.js'),'utf8');
function setup(random=Math.random){
 const s={owned:{25:{at:1}},shiny:{},stats:{runs:0},coins:100,pkmsvvDefeatedDex:{19:true},pkmsvvIncubator:{serial:1,active:'egg-1',eggs:{'egg-1':{dex:16,kills:499,region:0,from:'region-boss'}},hatched:{}}};
 const p={dex:25,kills:101,bosses:1,mon:{atk:1},shiny:false};
 const G={DB:{save:s,guest:false,commit:()=>true},Game:{player:p,state:'playing'},PKMSVVQuickRegion:{active:true,selectedRegion:0,speciesFor:()=>[16,19,25]},DEX_BY:{16:{rarity:1},19:{rarity:1},25:{rarity:1}},SPRITE_META:{16:{a:{Idle:{},Walk:{}}},19:{a:{Idle:{},Walk:{}}},25:{a:{Idle:{},Walk:{}}}},PKMSVVDexDefeats:{unlocked:(x,d)=>d===16||!!x.pkmsvvDefeatedDex[d]},Coop:{active:false}};
 const stored=new Map(),localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v))};
 vm.runInNewContext(src,{G,console,localStorage,Math:Object.assign(Object.create(Math),{random})});return {G,s,p,stored,api:G.PKMSVVBigUpdateQA};
}
test('native run snapshot credits starter, only once; no stats, coins or fake defeat flags',()=>{
 const {G,s,p,api}=setup();assert.equal(api.begin(s,p,null),true);p.dex=26;G.PKMSVVQuickRegion.active=false;
 const before=JSON.stringify(p.mon),defeated=JSON.stringify(s.pkmsvvDefeatedDex);
 const result=api.settle(s,p,900,false);assert.equal(result.dex,25);assert.equal(result.points,21);
 assert.equal(s.pkmsvvMastery[25],21);assert.equal(s.pkmsvvMastery[26],undefined);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,500);
 assert.equal(api.settle(s,p,900,false),null);assert.equal(JSON.stringify(p.mon),before);assert.equal(s.coins,100);assert.equal(JSON.stringify(s.pkmsvvDefeatedDex),defeated);
});
test('badge eggs require authentic dead regional boss and eligible exact species',()=>{
 const {s,p,api}=setup();api.begin(s,p,null);assert.equal(api.markBadge(p,{dead:true,hp:0},0),false);
 assert.equal(api.markBadge(p,{dead:true,hp:0,pkmsvvExploreBoss:true},0),true);
 const receipt=api.settle(s,p,901,false);assert.equal(receipt.reward,'egg-2');assert.equal(s.pkmsvvIncubator.eggs['egg-2'].dex,19);assert.equal(s.pkmsvvIncubator.eggs['egg-2'].kills,0);
});
test('guest, short run, co-op and arena cannot use Explore settlement',()=>{
 for(const mode of ['guest','coop','arena','short']){
  const {G,s,p,api}=setup();if(mode==='guest')G.DB.guest=true;if(mode==='coop')G.Coop.active=true;if(mode==='arena')G.PKMSVVArenaSolo={active:true};
  api.begin(s,p,null);assert.equal(api.settle(s,p,mode==='short'?59:900,false),null);assert.equal(s.pkmsvvMastery,undefined);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,499);
 }
});
test('hatch atomic, no gameplay stats, no duplicate claim, no fake defeat',()=>{
 const {G,s,api}=setup();G.Game.state='ui';assert.throws(()=>api.hatch('egg-1'));
 s.pkmsvvIncubator.eggs['egg-1'].kills=500;const old=JSON.stringify(s);G.DB.commit=()=>false;assert.throws(()=>api.hatch('egg-1'));assert.equal(JSON.stringify(s),old);
 G.DB.commit=()=>true;const r=api.hatch('egg-1');assert.equal(r.dex,16);assert.equal(s.owned[16].from,'incubator');assert.equal(s.pkmsvvIncubator.hatched['egg-1'],16);
 assert.equal(s.pkmsvvIncubator.active,null);assert.throws(()=>api.hatch('egg-1'));assert.equal(s.pkmsvvDefeatedDex[16],undefined);
});
test('migrated box uses native individual factory; legacy duplicate refuses without migration',()=>{
 const {G,s,api}=setup();G.Game.state='ui';s.pkmsvvIncubator.eggs['egg-1'].kills=500;s.owned[16]={at:1};
 assert.throws(()=>api.hatch('egg-1'));s.pkmsvvBoxSchema=1;s.pkmsvvBox=[];
 G.PKMSVVBox={validBox:d=>Array.isArray(d.pkmsvvBox)};G.PKMSVVBox2={makeOne:(d,roll)=>d.pkmsvvBox.push({...roll,id:'native-copy'})};
 api.hatch('egg-1');assert.equal(s.pkmsvvBox[0].dex,16);assert.equal(s.pkmsvvBox.length,1);
});
test('mastery tiers cosmetic only and active egg locked while playing',()=>{
 const {G,s,api}=setup();assert.throws(()=>api.activateEgg(null));G.Game.state='ui';api.activateEgg(null);assert.equal(s.pkmsvvIncubator.active,null);
 s.pkmsvvMastery={25:750};assert.equal(api.summary(s,25).gold,true);assert.equal(api.summary(s,25).aura,true);assert.equal(api.summary(s,25).next,null);
});

test('19 baby species remain outside Gacha; region boss Baby awards now require unlocked Dex',()=>{
 const {G,s,p,api}=setup();assert.equal(api.EGG_ONLY.length,19);
 G.DEX_BY[175]={rarity:1};G.SPRITE_META[175]={a:{Idle:{},Walk:{}}};
 G.PKMSVVQuickRegion.selectedRegion=1;G.PKMSVVQuickRegion.speciesFor=()=>[175];
 // Restrict only this test's sprite-ready catalog, not production selection.
 delete G.SPRITE_META[19];
 assert.equal(api.eggGachaPolicy(s,175),false);
 assert.ok(!api.eligibleDex(s,1,s.pkmsvvIncubator).includes(175),'locked Baby excluded from ordinary boss pool');
 G.PKMSVVDexDefeats.unlocked=(x,d)=>d===175||d===16||!!x.pkmsvvDefeatedDex[d];
 assert.equal(api.begin(s,p,null),true);assert.equal(api.markBadge(p,{dead:true,hp:0,pkmsvvExploreBoss:true},1),true);
 const receipt=api.settle(s,p,901,false);assert.equal(receipt.reward,'egg-2');
 assert.equal(s.pkmsvvIncubator.eggs['egg-2'].dex,175);assert.equal(s.pkmsvvIncubator.eggs['egg-2'].from,'baby-egg');
 s.pkmsvvIncubator.eggs['egg-2'].kills=api.goalFor(s.pkmsvvIncubator.eggs['egg-2']);G.Game.state='ui';
 assert.equal(api.hatch('egg-2').dex,175);assert.equal(api.eggDiscovered(s,175),true);
 assert.equal(api.eggGachaPolicy(s,175),false);assert.equal(s.pkmsvvDefeatedDex[175],undefined);
 assert.equal(api.eggGachaPolicy(s,25),null,'Pikachu remains on its normal story route');
});
test('egg evolution ledger requires the owned starter, exact chain and real solo player; branches stay separate',()=>{
 const {G,s,p,api}=setup();
 s.owned[175]={at:1};p.dex=175;G.DEX_BY[175]={rarity:1};G.DEX_BY[176]={rarity:2};G.DEX_BY[468]={rarity:4};
 assert.equal(api.eggGachaPolicy(s,176),false);assert.equal(api.eggGachaPolicy(s,468),false);
 assert.equal(api.begin(s,p,null),true);p.dex=468;p.pkmEvoHistory=[{from:175,to:468}];
 assert.equal(api.markEggEvolution(s,175,468,p),false,'cannot skip Togetic');
 p.dex=176;p.pkmEvoHistory=[{from:175,to:176}];
 G.DB.commit=()=>false;assert.equal(api.markEggEvolution(s,175,176,p),false);assert.equal(s.pkmsvvEggEvolutions,undefined);
 G.DB.commit=()=>true;assert.equal(api.markEggEvolution(s,175,176,p),true);assert.equal(api.eggGachaPolicy(s,176),true);
 assert.equal(api.eggGachaPolicy(s,468),false);p.dex=468;p.pkmEvoHistory.push({from:176,to:468});
 assert.equal(api.markEggEvolution(s,176,468,p),true);assert.equal(api.eggGachaPolicy(s,468),true);
 const t={...p,dex:236,pkmEvoHistory:[]};s.owned[236]={at:1};G.Game.player=t;
 assert.equal(api.begin(s,t,null),true);t.dex=106;t.pkmEvoHistory=[{from:236,to:106}];
 assert.equal(api.markEggEvolution(s,236,106,t),true);assert.equal(api.eggGachaPolicy(s,106),true);
 assert.equal(api.eggGachaPolicy(s,107),false);assert.equal(api.eggGachaPolicy(s,237),false);
 assert.equal(api.eggGachaPolicy({owned:{143:{at:1}}},143),true,'legacy Snorlax owner retained');
});
test('Munchlax Berry egg shares authentic save commit; full bag or rollback never costs coins',()=>{
 const {G,s,api}=setup();G.Coop.isHost=true;G.PKMSVVBerryRescue={eggEligible:false};
 G.DEX_BY[446]={rarity:1};G.SPRITE_META[446]={a:{Idle:{},Walk:{}}};
 assert.equal(api.commitBerryEgg(s,()=>true).egg,null);
 G.PKMSVVBerryRescue.eggEligible=true;const before=JSON.stringify(s);
 assert.equal(api.commitBerryEgg(s,()=>false).egg,null);assert.equal(JSON.stringify(s),before);
 assert.throws(()=>api.commitBerryEgg(s,()=>{throw Error('disk')}));assert.equal(JSON.stringify(s),before);
 const got=api.commitBerryEgg(s,()=>true);assert.equal(got.egg,'egg-2');
 assert.equal(s.pkmsvvIncubator.eggs[got.egg].dex,446);assert.equal(s.pkmsvvIncubator.eggs[got.egg].from,'berry-boss');
 assert.equal(api.commitBerryEgg(s,()=>true).egg,null,'no duplicate queued Munchlax');
});

test('Rift rewards require the recorded native dead boss and are settled once per run',()=>{
 const {G,s,p,api}=setup();G.DEX_BY[175]={rarity:1,types:['fairy']};G.SPRITE_META[175]={a:{Idle:{},Walk:{}}};
 G.PKMSVVDexDefeats.unlocked=(x,d)=>d===175||d===16||!!x.pkmsvvDefeatedDex[d];
 G.PKMSVVQuickRegion.selectedRegion=1;G.PKMSVVQuickRegion.speciesFor=()=>[175];
 // Restrict only this test's sprite-ready catalog, not production selection.
 delete G.SPRITE_META[19];
 assert.equal(api.begin(s,p,null),true);
 const arena={phase:'fight',type:'fairy',bossId:2,dex:151},boss={id:2,dex:151,legend:true,dead:false,hp:100};G.Rift={arena};
 assert.equal(api.registerRift(p,arena,boss),true);
 assert.equal(api.registerRift(p,arena,boss),false);
 arena.phase='won';assert.equal(api.markRiftWin(p,arena),false);
 boss.hp=0;boss.dead=true;assert.equal(api.markRiftWin(p,arena),true);
 assert.equal(api.markRiftWin(p,arena),false);
 const receipt=api.settle(s,p,901,false);
 assert.equal(receipt.riftReward,'egg-2');assert.equal(s.pkmsvvIncubator.eggs['egg-2'].from,'rift-baby');
 assert.equal(s.pkmsvvIncubator.eggs['egg-2'].dex,175);assert.equal(api.settle(s,p,901,false),null);
 s.pkmsvvIncubator.eggs['egg-2'].kills=api.goalFor(s.pkmsvvIncubator.eggs['egg-2']);G.Game.state='ui';assert.equal(api.hatch('egg-2').dex,175);
});
test('Rift loss, missing boss and guest or remote actors do not grant an egg',()=>{
 for(const failure of ['loss','missing','guest','remote','coop','wrong-species']){
  const {G,s,p,api}=setup();api.begin(s,p,null);
  const arena={phase:'fight',type:'normal',bossId:1,dex:151},boss={id:1,dex:151,legend:true,dead:true,hp:0};G.Rift={arena};
  if(failure==='remote')boss.remote=true;
  if(failure==='wrong-species')boss.dex=25;
  if(failure!=='missing'){boss.dead=false;boss.hp=10;api.registerRift(p,arena,boss);boss.dead=true;boss.hp=0;}
  arena.phase=failure==='loss'?'lost':'won';
  if(failure==='guest')G.DB.guest=true;if(failure==='coop')G.Coop.active=true;
  assert.equal(api.markRiftWin(p,arena),false);
  api.settle(s,p,901,false);assert.equal(Object.keys(s.pkmsvvIncubator.eggs).length,1);
 }
});

function coopFixture(host=true){
 const f=setup(),{G,s,p,api}=f;let t=0;
 // The native module uses Date.now in the VM if performance is absent.
 // Recreate it with a controllable monotonic wall clock for these tests.
 vm.runInNewContext(src,{G,console,performance:{now:()=>t}});
 const members=[{uid:'host',dex:25},{uid:'guest',dex:25}];
 const cfg={mode:'coop',host:'host',seed:123,members};
 const uid=host?'host':'guest';
 G.Social={uid,room:{id:'room-A',host:'host',mode:'coop',open:false,matchSerial:1,members}};
 G.Net={uid};G.Coop={active:true,isHost:host};
 const co=G.PKMSVVBigUpdateQA;
 return {G,s,p,api:co,cfg,uid,clock:v=>{t=v*1000}};
}
test('normal Co-op Host settles authentic terminal only, shared team kills, starter and receipt retained',()=>{
 const f=coopFixture(),{G,s,p,api,cfg,uid}=f;
 assert.equal(api.beginCoop(s,p,cfg,uid,true),true);
 f.clock(1);assert.equal(api.observeCoopHost(p,{time:1,kills:0,bosses:0}),true);
 f.clock(61);assert.equal(api.observeCoopHost(p,{time:61,kills:101,bosses:1}),true);
 assert.equal(api.settle(s,p,61,true),null,'no terminal yet');
 const terminal=api.finalizeCoopHost(p,{t:61,ki:101,bo:1,why:'host'});
 assert.equal(terminal.pkmsvvProgressRun.serial,1);
 G.Coop.active=false;G.Coop.isHost=false;
 assert.equal(api.settle(s,p,61,true).points,7);assert.equal(s.pkmsvvCoopLab.coopCoins,10);
 assert.equal(s.pkmsvvMastery[25],7);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,500);
 assert.equal(s.pkmsvvCoopProgress['room-A'].serial,1);assert.equal(api.settle(s,p,61,true),null);
 assert.equal(api.beginCoop(s,{...p},cfg,uid,true),false,'saved match cannot be awarded twice');
});
test('Client requires matching native Host frames and terminal; wrong room, serial, sender and disconnect do not settle',()=>{
 const f=coopFixture(false),{G,s,p,api,cfg,uid}=f;
 assert.equal(api.beginCoop(s,p,cfg,uid,false),true);
 const tag={room:'room-A',serial:1,seed:123,host:'host',rift:null};
 f.clock(1);assert.equal(api.observeCoopFrame(p,{t:1,ki:0,bo:0,pkmsvvProgressRun:tag},'host'),true);
 f.clock(61);const last={t:61,ki:5,bo:0,pkmsvvProgressRun:tag};
 assert.equal(api.observeCoopFrame(p,last,'host'),true);
 assert.equal(api.acceptCoopTerminal(p,last,'other'),false);
 assert.equal(api.acceptCoopTerminal(p,{...last,pkmsvvProgressRun:{...tag,serial:2}},'host'),false);
 assert.equal(api.acceptCoopTerminal(p,{...last,t:5000},'host'),false);
 assert.equal(api.settle(s,p,61,true),null);
 assert.equal(api.acceptCoopTerminal(p,last,'host'),true);
 assert.equal(api.acceptCoopTerminal(p,last,'host'),false);
 G.Coop.active=false;
 assert.equal(api.settle(s,p,61,true).points,1);assert.equal(s.pkmsvvCoopLab.coopCoins,10);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,500);
});
test('roster change, wrong modes, bot local and early termination cannot award',()=>{
 for(const kind of ['roster','early','mode','bot','disconnect']){
  const f=coopFixture(),{G,s,p,api,cfg,uid}=f;
  if(kind==='mode')cfg.mode='berry';if(kind==='bot')p.lanBot=true;
  const started=api.beginCoop(s,p,cfg,uid,true);
  if(kind==='mode'||kind==='bot'){assert.equal(started,false);continue;}
  f.clock(1);api.observeCoopHost(p,{time:1,kills:0,bosses:0});
  if(kind==='roster')G.Social.room.members=G.Social.room.members.slice(0,1);
  f.clock(kind==='early'?10:61);
  const time=kind==='early'?10:61;api.observeCoopHost(p,{time,kills:5,bosses:0});
  if(kind!=='disconnect')assert.equal(api.finalizeCoopHost(p,{t:time,ki:5,bo:0}).pkmsvvProgressRun,undefined);
  G.Coop.active=false;assert.equal(api.settle(s,p,time,true),null);assert.equal(s.pkmsvvMastery,undefined);
 }
});
test('weekly mission gives one pre-rolled baby egg only with real claim, rollback and full queue are safe',()=>{
 const {G,s,api}=setup();G.Game.state='ui';G.DEX_BY[175]={rarity:1};G.SPRITE_META[175]={a:{Idle:{},Walk:{}}};
 const m={id:'weekly',prog:5,goal:5,claimed:false};s.missions={week:'week-1',weekly:[m],day:'day-1',daily:[]};
 G.Ranking={periodIds:()=>({w:'week-1',d:'day-1'})};G.MissionDefs={BY:{weekly:{}}};
 let fail=true;
 G.Shop={transaction(kind,change){
  const before=JSON.stringify(s),r=change(s);
  if(fail){for(const k of Object.keys(s))delete s[k];Object.assign(s,JSON.parse(before));return null;}
  return r;
 }};
 const before=JSON.stringify(s),grant=()=>{m.claimed=true;s.coins+=20;};
 assert.equal(api.claimMission(s,m,true,grant),null);assert.equal(JSON.stringify(s),before);
 fail=false;assert.equal(api.claimMission(s,m,true,grant),null,'stale object no longer in mission list');
 const live=s.missions.weekly[0],res=api.claimMission(s,live,true,()=>{live.claimed=true;s.coins+=20;});
 assert.equal(res.egg,'egg-2');assert.equal(s.pkmsvvIncubator.eggs['egg-2'].from,'mission-baby');assert.equal(s.coins,120);
 assert.equal(api.claimMission(s,live,true,()=>{}),null);
 s.pkmsvvIncubator.eggs['egg-2'].kills=api.goalFor(s.pkmsvvIncubator.eggs['egg-2']);assert.equal(api.hatch('egg-2').dex,175);
});

test('native packet without bot flags uses locked authoritative lobby roster, not a mismatched client claim',()=>{
 const {G,s,p,api,cfg,uid}=coopFixture();
 G.Social.room.members.push({uid:'ai-test',bot:true,dex:7});
 cfg.members=G.Social.room.members.map(({uid,dex})=>({uid,dex}));
 assert.equal(api.beginCoop(s,p,cfg,uid,true),true);
});

function eggRushFixture(host=true,rank=1,fast=false){
 const f=coopFixture(host),{G,s,p,api,cfg,uid}=f;
 cfg.mode='eggrush';G.Social.room.mode='eggrush';
 cfg.members.push({uid:'ai-one',bot:true,dex:7},{uid:'ai-two',bot:true,dex:1});
 if(fast){assert.equal(host,true);cfg.members[1].bot=true;G.Game.battleSpeedExtraTime=0;}
 const common=rank===1?uid:host?'guest':'host',second=common===uid?(host?'guest':'host'):uid;
 for(const dex of [175,447,172]){G.DEX_BY[dex]={rarity:1};G.SPRITE_META[dex]={a:{Idle:{},Walk:{}}};}
 G.PKMSVVEggs={SPECIES:[{dex:175},{dex:151},{dex:172}],supportReady:()=>true};
 const egg=(id,dex,basePoints,shiny=false)=>({id,dex,basePoints,shiny,points:basePoints*(shiny?2:1)});
 const first=[egg(1,151,20,true)],next=[egg(2,175,5)];
 const standings=[{uid:common,rank:1,win:true,eggs:1,points:40,hatched:first,at:30},{uid:second,rank:2,win:false,eggs:1,points:5,hatched:next,at:60},
  {uid:'ai-one',rank:3,win:false,eggs:0,points:0,hatched:[],at:0},{uid:'ai-two',rank:4,win:false,eggs:0,points:0,hatched:[],at:0}];
 const outcome={winner:common,standings,collected:2,finishedAt:720};
 G.EggRush={active:true,outcome,pets:[{id:1,uid:common,hatch:false},{id:2,uid:second,hatch:false}],setLocalReward(r){this.localReward=r;}};
 assert.equal(api.beginCoop(s,p,cfg,uid,host),true);
 const tag={room:'room-A',serial:1,seed:123,host:'host',rift:null,mode:'eggrush'};
 const observe=t=>{f.clock(fast?t/1.5:t);if(fast)G.Game.battleSpeedExtraTime=t-t/1.5;if(host)assert.equal(api.observeCoopHost(p,{time:t,kills:0,bosses:0}),true);else assert.equal(api.observeCoopFrame(p,{t,ki:0,bo:0,pkmsvvProgressRun:tag},'host'),true);};
 observe(1);observe(720);
 return {...f,outcome,tag,data:{t:720,ki:0,bo:0,eggrush:outcome}};
}
test('Egg Rush first and second get two/one Baby eggs plus support friendship without permanent ownership or replay',()=>{
 for(const [host,rank] of [[true,1],[false,2]]){
  const {G,s,p,api,data,tag}=eggRushFixture(host,rank);
  const before=JSON.stringify(s.owned);
  if(host)assert.equal(api.finalizeCoopHost(p,data).pkmsvvProgressRun.mode,'eggrush');
  else assert.equal(api.acceptCoopTerminal(p,{...data,pkmsvvProgressRun:tag},'host'),true);
  const r=api.settle(s,p,720,true);assert.equal(r.awarded,rank===1?2:1);assert.equal(r.friendship,1);assert.equal(r.coopCoins,[120,90,60,40][rank-1]);
  assert.equal(G.EggRush.localReward.awarded,r.awarded);assert.equal(s.pkmsvvSupportBond[rank===1?151:175],1);
  if(rank===1)assert.equal(s.pkmsvvSupportShiny[151],true);
  assert.equal(JSON.stringify(s.owned),before);assert.equal(s.pkmsvvMastery,undefined);
  assert.equal(Object.values(s.pkmsvvIncubator.eggs).filter(e=>e.from==='egg-rush-baby').length,r.awarded);
  assert.equal(api.settle(s,p,720,true),null);
 }
});
test('Egg Rush forged rank/egg, wrong sender and unfinished race cannot award',()=>{
 for(const kind of ['score','id','sender','quit','rank']){
  const {G,s,p,api,data,tag,outcome}=eggRushFixture(false,2);
  if(kind==='score')outcome.standings[0].points=400;
  if(kind==='id')outcome.standings[0].hatched[0].id=500;
  if(kind==='quit')outcome.finishedAt=200;
  if(kind==='rank')outcome.standings[0].rank=2;
  assert.equal(api.acceptCoopTerminal(p,{...data,pkmsvvProgressRun:tag},kind==='sender'?'bad':'host'),false);
  assert.equal(api.settle(s,p,720,true),null);assert.equal(s.pkmsvvSupportBond,undefined);
 }
});
test('full incubator retains valid friendship and receipts without overwriting queued eggs',()=>{
 const {G,s,p,api,data}=eggRushFixture(true,1);
 for(let id=2;id<=6;id++)s.pkmsvvIncubator.eggs['egg-'+id]={dex:172,kills:0,region:9,from:'baby-egg'};
 s.pkmsvvIncubator.serial=6;const before=JSON.stringify(s.pkmsvvIncubator);
 assert.ok(api.finalizeCoopHost(p,data).pkmsvvProgressRun);
 const r=api.settle(s,p,720,true);assert.equal(r.awarded,0);assert.equal(r.want,2);assert.equal(r.pending,2);assert.equal(r.blocked,false);
 assert.equal(JSON.stringify(s.pkmsvvIncubator.eggs),JSON.stringify(JSON.parse(before).eggs));assert.equal(s.pkmsvvSupportBond[151],1);
 assert.equal(api.prizeCount(s.pkmsvvIncubator),2);
 G.Coop.active=false;G.EggRush.active=false;G.Game.state='ui';
 s.pkmsvvIncubator.eggs['egg-1'].kills=500;api.hatch('egg-1');
 const old=JSON.stringify(s);G.DB.commit=()=>false;assert.throws(()=>api.claimPrizes());assert.equal(JSON.stringify(s),old);
 G.DB.commit=()=>true;assert.equal(api.claimPrizes().awarded,1);assert.equal(api.prizeCount(s.pkmsvvIncubator),1);
 assert.throws(()=>api.claimPrizes());
 assert.equal(api.settle(s,p,720,true),null);
});

test('incubator upgrades spend the existing Co-op wallet once, rollback failed writes, and keep old eggs at 500',()=>{
 const {G,s,api}=setup();G.Game.state='ui';s.pkmsvvCoopLab={machineUnlocked:true,coopCoins:1200,cosmetics:{a:true}};
 const original=JSON.stringify(s);G.DB.commit=()=>false;assert.throws(()=>api.upgradeIncubator(1));assert.equal(JSON.stringify(s),original);
 G.DB.commit=()=>true;
 for(const [lv,cap,slots,cost] of [[1,8,1,120],[2,10,2,240],[3,12,2,360],[4,15,3,480]]){
  const before=s.pkmsvvCoopLab.coopCoins,result=api.upgradeIncubator(lv);
  assert.equal(result.capacity,cap);assert.equal(result.slots,slots);assert.equal(s.pkmsvvCoopLab.coopCoins,before-cost);
  assert.throws(()=>api.upgradeIncubator(lv));
 }
 assert.equal(s.pkmsvvCoopLab.coopCoins,0);assert.equal(api.goalFor(s.pkmsvvIncubator.eggs['egg-1']),500);
 assert.equal(s.pkmsvvCoopLab.cosmetics.a,true);
});
test('three selected eggs progress concurrently, unselected waits; hatch and pause preserve slots',()=>{
 const {G,s,p,api}=setup();G.Game.state='ui';const i=s.pkmsvvIncubator;i.level=5;i.serial=4;
 i.eggs['egg-2']={dex:175,kills:900,goal:1000,region:9,from:'mission-baby'};
 i.eggs['egg-3']={dex:240,kills:600,goal:750,region:9,from:'mission-baby'};
 i.eggs['egg-4']={dex:172,kills:0,goal:500,region:9,from:'mission-baby'};
 api.activateEgg('egg-2');api.activateEgg('egg-3');assert.throws(()=>api.activateEgg('egg-4'));
 G.Game.state='playing';api.begin(s,p,null);p.kills=101;assert.equal(api.settle(s,p,61,false).progress,202);
 assert.deepEqual(Object.values(s.pkmsvvIncubator.eggs).map(x=>x.kills),[500,1000,701,0]);
 G.Game.state='ui';api.activateEgg('egg-3');assert.deepEqual(Array.from(api.activeIds(s.pkmsvvIncubator)),['egg-1','egg-2']);
 api.hatch('egg-1');assert.deepEqual(Array.from(api.activeIds(s.pkmsvvIncubator)),['egg-2']);
 api.activateEgg('egg-4');assert.deepEqual(Array.from(api.activeIds(s.pkmsvvIncubator)),['egg-4']);
});
test('tier weights and source odds do not invent unavailable species or replace old goal',()=>{
 const {s,api}=setup(),pool=[172,240,175];
 assert.equal(api.pickBaby(s,pool,()=>.549),172);assert.equal(api.pickBaby(s,pool,()=>.55),240);
 assert.equal(api.pickBaby(s,pool,()=>.85),175);assert.equal(api.pickBaby(s,[175],()=>.1),175);
 assert.equal(api.pickReward(s,[19,175],.25,()=>.249),175);assert.equal(api.pickReward(s,[19,175],.25,()=>.25),19);
 assert.equal(api.pickReward(s,[19,175],.4,()=>.399),175);assert.equal(api.pickReward(s,[19,175],.4,()=>.4),19);
});

test('Recruitment milestone counts only new successful rolls, keeps overflow and never changes native prizes',()=>{
 const {G,s,api}=setup();G.Game.state='ui';s.stats.pulls=999;
 G.DEX_BY[175]={rarity:1};G.SPRITE_META[175]={a:{Idle:{},Walk:{}}};
 G.DEX_BY[447]={rarity:1};G.SPRITE_META[447]={a:{Idle:{},Walk:{}}};
 const record=count=>{const d=JSON.parse(JSON.stringify(s));d.stats.pulls+=count;const r=api.recordGachaEggs(s,d,count);Object.assign(s,d);return r;};
 assert.equal(api.gachaStatus().total,0);assert.equal(record(10).earned,0);
 for(let j=0;j<9;j++)record(10);
 assert.equal(api.gachaStatus().total,100);assert.equal(api.gachaStatus().earned,1);assert.equal(api.gachaStatus().pending,0);
 const i=s.pkmsvvIncubator,first=i.eggs['egg-2'];assert.equal(first.from,'gacha-baby');assert.equal(first.goal,1000);assert.equal(first.gachaMilestone,100);
 for(let id=3;id<=6;id++)i.eggs['egg-'+id]={dex:172,kills:0,region:9,from:'baby-egg'};i.serial=6;
 const reward=record(100);assert.equal(reward.earned,1);assert.equal(reward.pending,1);assert.equal(reward.awarded,0);
 assert.equal(api.prizeCount(s.pkmsvvIncubator),1);
 const d=JSON.parse(JSON.stringify(s));assert.throws(()=>api.recordGachaEggs(s,d,100),/pull count/);
 s.pkmsvvIncubator.eggs['egg-1'].kills=500;api.hatch('egg-1');
 const before=JSON.stringify(s);G.DB.commit=()=>false;assert.throws(()=>api.claimPrizes());assert.equal(JSON.stringify(s),before);
 G.DB.commit=()=>true;assert.equal(api.claimPrizes().awarded,1);assert.equal(api.gachaStatus().pending,0);
 assert.equal(s.pkmsvvIncubator.eggs['egg-7'].gachaMilestone,200);assert.throws(()=>api.claimPrizes());
});

test('Mastery cosmetics equip only earned milestones without save or gameplay changes',()=>{
 const {G,s,stored,api}=setup();G.Game.state='ui';
 const before=JSON.stringify(s);assert.throws(()=>api.setMasteryStyle(s,25,{battleAura:true}),/locked|Chưa mở/);
 assert.throws(()=>api.setMasteryStyle(s,25,{titleTier:5}),/locked|Chưa mở/);assert.equal(stored.size,0);
 assert.equal(JSON.stringify(s),before);
 s.pkmsvvMastery={25:750};const full=JSON.stringify(s);
 const selected=api.setMasteryStyle(s,25,{titleTier:2,gold:false,glow:false,battleAura:true});
 assert.equal(selected.titleTier,2);assert.equal(selected.battleAura,true);
 assert.equal(selected.gold,false);assert.equal(selected.glow,false);assert.equal(JSON.stringify(s),full);
 G.DB.guest=true;assert.throws(()=>api.setMasteryStyle(s,25,{titleTier:1}));G.DB.guest=false;
 G.Game.state='playing';assert.throws(()=>api.setMasteryStyle(s,25,{titleTier:1}));
 s.pkmsvvMastery[25]=20;const lower=api.masteryStyle(s,25);
 assert.equal(lower.titleTier,1);assert.equal(lower.battleAura,false);assert.equal(lower.gold,false);
 assert.equal(api.masteryStyle(s,26).tier,0);assert.equal(api.masteryStyle(s,26).battleAura,false);
});
test('Mastery battle aura is visual only, preserves native draw and excludes evolution/PvP',()=>{
 const {G,s,p,api}=setup();s.pkmsvvMastery={25:750};G.Game.state='ui';
 api.setMasteryStyle(s,25,{battleAura:true});
 let draw=0,rings=0,saved=0,restored=0;
 Object.assign(p,{x:1,y:2,r:12,draw(){draw++;return 'native';}});
 G.Game.state='playing';assert.equal(api.begin(s,p,null),true);
 const ctx={save(){saved++;},restore(){restored++;},setLineDash(){},beginPath(){},ellipse(){rings++;},stroke(){},moveTo(){},lineTo(){},closePath(){},fill(){}};
 const snapshot=JSON.stringify(p);assert.equal(p.draw(ctx),'native');
 assert.equal(draw,1);assert.equal(rings,1);assert.equal(saved,restored);assert.equal(JSON.stringify(p),snapshot);
 p.dex=26;p.draw(ctx);assert.equal(rings,1);
 p.dex=25;G.Coop.active=true;p.draw(ctx);assert.equal(rings,1);
 G.Coop.active=false;p.dead=true;p.draw(ctx);assert.equal(rings,1);assert.equal(draw,4);
});
test('Mastery portrait can restore original styles when switching unlocked cosmetics',()=>{
 const {G,s,api}=setup();G.Game.state='ui';s.pkmsvvMastery={25:750};
 const title={hidden:true,textContent:''},portrait={style:{borderColor:'blue',filter:'none'},dataset:{},closest:()=>({querySelector:()=>title})};
 api.applyMasteryPortrait(portrait,25);assert.equal(portrait.style.borderColor,'#e9bf54');assert.match(portrait.style.filter,/drop-shadow/);assert.equal(title.hidden,false);
 api.setMasteryStyle(s,25,{titleTier:0,gold:false,glow:false});api.applyMasteryPortrait(portrait,25);
 assert.equal(portrait.style.borderColor,'blue');assert.equal(portrait.style.filter,'none');assert.equal(title.hidden,true);
});

test('Royale actual host result and guest rank awards share one locked receipt, no forged rank or short match',()=>{
 for(const host of [true,false]){
  const f=coopFixture(host),{G,s,p,api,cfg,uid}=f;
  cfg.mode='royale';G.Social.room.mode='royale';G.Royale={active:true};
  assert.equal(api.beginCoop(s,p,cfg,uid,host),true);
  const tag={room:'room-A',serial:1,seed:123,host:'host',rift:null,mode:'royale'};
  for(const time of [1,120]){f.clock(time);if(host)assert.ok(api.observeCoopHost(p,{time,kills:10,bosses:0}));else assert.ok(api.observeCoopFrame(p,{t:time,ki:10,bo:0,pkmsvvProgressRun:tag},'host'));}
  const royale={winner:'host',finishedAt:120,standings:[{uid:'host',time:120,points:2200,win:true},{uid:'guest',time:119,points:1190,win:false}]};
  G.Royale.outcome=royale;
  const data={t:120,ki:10,bo:0,royale,pkmsvvProgressRun:tag};
  if(host)assert.ok(api.finalizeCoopHost(p,data).pkmsvvProgressRun);
  else {assert.equal(api.acceptCoopTerminal(p,{...data,royale:{...royale,standings:[{...royale.standings[0],points:9999},royale.standings[1]]}},'host'),false);assert.ok(api.acceptCoopTerminal(p,data,'host'));}
  const result=api.settle(s,p,120,true);assert.equal(result.coopCoins,host?150:100);assert.equal(result.progress,1);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,500);assert.equal(s.pkmsvvCoopLab.coopCoins,host?150:100);assert.equal(api.settle(s,p,120,true),null);
 }
});

test('mixed Berry and Fossil terminals pay each human once; solo missions keep their original gate',()=>{
 for(const mode of ['berry','berryeasy','fossil_lab'])for(const host of [true,false]){
  const f=coopFixture(host),{G,s,p,cfg,uid}=f;let t=0;
  vm.runInNewContext(src,{G,console,performance:{now:()=>t*1000},PKMSVVCoopLabMissionAward:require('../src/pkmsvv-coop-lab-core.cjs').settleMixedFossil});
  const api=G.PKMSVVBigUpdateQA;
  cfg.mode=mode;G.Social.room.mode=mode;
  if(mode!=='fossil_lab'){const bots=[{uid:'bot1',dex:25,bot:true},{uid:'bot2',dex:25,bot:true}];cfg.members.push(...bots);}
  const summary=mode==='fossil_lab'?{success:true,time:480,partySize:2,fragments:9,rotom:true,machineHp:240,rotomHp:60,verified:true,optionalObjectives:2}:{success:true,trees:[100,50,0],easy:mode==='berryeasy',time:480,bossStage:2};
  G.PKMSVVBerryRescue={bossStage:2,lastMissionProof:summary};
  G.PKMSVVFossilExpedition={session:{rotom:{merged:true},boss:{defeated:true},sites:[{hits:3},{hits:3},{hits:3}]},lastMissionProof:summary};
  assert.equal(api.beginCoop(s,p,cfg,uid,host),true);
  const tag={room:'room-A',serial:1,seed:123,host:'host',rift:null,mode};
  for(const time of [1,480]){t=time;if(host)assert.ok(api.observeCoopHost(p,{time,kills:10,bosses:2}));else assert.ok(api.observeCoopFrame(p,{t:time,ki:10,bo:2,pkmsvvProgressRun:tag},'host'));}
  const field=mode==='fossil_lab'?'fossilExpedition':'berryRescue',data={t:480,ki:10,bo:2,[field]:summary};
  if(host){
   assert.equal(api.finalizeCoopHost(p,{...data,[field]:{...summary}}).pkmsvvProgressRun,undefined);
   assert.ok(api.finalizeCoopHost(p,data).pkmsvvProgressRun);
  }else{
   assert.equal(api.acceptCoopTerminal(p,{...data,[field]:{...summary,success:false},pkmsvvProgressRun:tag},'host'),false);
   assert.ok(api.acceptCoopTerminal(p,{...data,pkmsvvProgressRun:tag},'host'));
  }
  const want=mode==='fossil_lab'?240:mode==='berry'?100:60;
  const result=api.settle(s,p,480,true);assert.equal(result.coopCoins,want);assert.equal(result.progress,1);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,500);assert.equal(s.pkmsvvCoopLab.coopCoins,want);assert.equal(api.settle(s,p,480,true),null);
  if(mode==='fossil_lab'){assert.equal(s.pkmsvvCoopLab.machineUnlocked,true);assert.ok(s.owned[140]);}
  else assert.notEqual(s.pkmsvvCoopLab.machineUnlocked,true);
 }
 const f=coopFixture(true),{G,s,p,api,cfg,uid}=f;cfg.mode='fossil_lab';G.Social.room.mode=cfg.mode;cfg.members[1].bot=true;
 assert.equal(api.beginCoop(s,p,cfg,uid,true),false);
});

test('Incubator must still reject a funded wallet until first fossil clear',()=>{const {G,s,api}=setup();G.Game.state='ui';s.pkmsvvCoopLab={machineUnlocked:false,coopCoins:370};const before=JSON.stringify(s);assert.throws(()=>api.upgradeIncubator(1));assert.equal(JSON.stringify(s),before);s.pkmsvvCoopLab.machineUnlocked=true;assert.equal(api.upgradeIncubator(1).remaining,250);});

test('mystery eggs use unlocked all-gen sprite catalog; legacy locked eggs preserve progress and cannot bypass Dex',()=>{
 const {G,s,p,api}=setup(()=>0);
 const config=require('../config/gameplay.json');
 assert.equal(api.LEGEND_RATE,2*config.shiny.gachaLegendPercent/100);
 assert.ok(Math.abs(api.SHINY_RATE-2*config.shiny.gachaPercent/100)<1e-12);
 G.DEX_BY[150]={rarity:5};G.DEX_BY[249]={rarity:5};G.DEX_BY[140]={rarity:3};G.DEX_BY[906]={rarity:1};G.DEX_BY[1026]={rarity:5};G.DEX_BY[1025]={rarity:5};
 for(const d of [150,249,140,906,1026])G.SPRITE_META[d]={a:{Idle:{},Walk:{}}};
 G.PKMSVVFossils={isFossilDex:d=>d===140};G.Sprites={hasShiny:()=>true};
 Object.assign(s.pkmsvvDefeatedDex,{249:true,140:true,906:true,1025:true,1026:true});
 const pool=Array.from(api.eligibleDex(s,0,s.pkmsvvIncubator));
 assert.ok(pool.includes(249)&&pool.includes(906)&&pool.includes(140));assert.ok(!pool.includes(150)&&!pool.includes(1025)&&!pool.includes(1026));
 assert.equal(api.pickReward(s,[19,249],0,()=>.015999),249);
 assert.equal(api.pickReward(s,[19,249],0,()=>.016),19);
 assert.equal(api.begin(s,p,null),true);assert.equal(api.markBadge(p,{dead:true,hp:0,pkmsvvExploreBoss:true},0),true);
 const receipt=api.settle(s,p,901,false),e=s.pkmsvvIncubator.eggs[receipt.reward];assert.equal(e.dex,249);assert.equal(e.shiny,true);
 G.Game.state='ui';e.kills=api.goalFor(e);const before=JSON.stringify(s);G.DB.commit=()=>false;
 assert.throws(()=>api.hatch(receipt.reward));assert.equal(JSON.stringify(s),before);
 G.DB.commit=()=>true;const hatched=api.hatch(receipt.reward);assert.equal(hatched.dex,249);assert.equal(hatched.shiny,true);
 assert.ok(s.owned[249]&&s.shiny[249]);assert.equal(api.eggDiscovered(s,249),true);assert.throws(()=>api.hatch(receipt.reward));
 // A locked egg awarded before this patch stays unchanged, never deleted or rerolled.
 const inc=s.pkmsvvIncubator,id='egg-'+(++inc.serial);inc.eggs[id]={dex:150,kills:500,region:0,from:'region-boss',shiny:true};
 const locked=JSON.stringify(s);assert.throws(()=>api.hatch(id),/Pokédex/);assert.equal(JSON.stringify(s),locked);assert.equal(api.eggDiscovered(s,150),false);
 s.pkmsvvDefeatedDex[150]=true;assert.equal(api.hatch(id).dex,150);assert.ok(s.shiny[150]);
});
test('new non-Baby eggs roll Shiny once at award; exact threshold, old queued eggs remain unchanged',()=>{
 for(const [roll,expected] of [[.008999,true],[.009,false]]){
  const {G,s,p,api}=setup(()=>roll);G.Sprites={hasShiny:()=>true};
  api.begin(s,p,null);api.markBadge(p,{dead:true,hp:0,pkmsvvExploreBoss:true},0);
  const got=api.settle(s,p,901,false);assert.equal(s.pkmsvvIncubator.eggs[got.reward].shiny,expected);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].shiny,undefined);
 }
});

 test('AI Arena credits native defeated Pokémon once per active slot; excludes timeout, guards, remote and aborted runs',()=>{
  for(const mode of ['PKMSVVArenaSolo','PKMSVVChampionArena']){
   const {G,s,p,api}=setup();G[mode]={active:true};const i=s.pkmsvvIncubator;i.level=3;i.serial=3;i.eggs['egg-1'].kills=100;
   i.eggs['egg-2']={dex:19,kills:30,region:0,from:'rift'};i.eggs['egg-3']={dex:25,kills:40,region:0,from:'region-boss'};i.extra=['egg-2'];
   assert.ok(api.beginArenaEggProgress(p));const dead={dex:19,dead:true,hp:0};assert.ok(api.recordArenaDefeat(dead));assert.equal(api.recordArenaDefeat(dead),false);
   for(const e of [{dex:19,dead:true,hp:20},{dex:19,dead:false,hp:0},{dex:19,dead:true,hp:0,remote:true},{dex:19,dead:true,hp:0,pkmsvvBossGuard:true},{dex:19,dead:true,hp:0,friendly:true}])assert.equal(api.recordArenaDefeat(e),false);
   assert.ok(api.recordArenaDefeat({dex:16,dead:true,hp:0}));const before=JSON.stringify(s);G.DB.commit=()=>false;assert.equal(api.finishArenaEggProgress(p),0);assert.equal(JSON.stringify(s),before);
   G.DB.commit=()=>true;assert.equal(api.finishArenaEggProgress(p),4);assert.deepEqual(Object.values(s.pkmsvvIncubator.eggs).map(e=>e.kills),[102,32,40]);assert.equal(api.finishArenaEggProgress(p),0);
   api.cancelArenaEggProgress(p);assert.ok(api.beginArenaEggProgress(p));assert.ok(api.recordArenaDefeat({dex:19,dead:true,hp:0}));api.cancelArenaEggProgress(p);assert.equal(api.finishArenaEggProgress(p),0);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,102);
  }
 });
 test('Egg Rush credits validated shared kills in the selected incubator only',()=>{
  for(const host of [true,false]){const {s,p,api,data,tag}=eggRushFixture(host,host?1:2);data.ki=14;
   if(host)assert.ok(api.finalizeCoopHost(p,data).pkmsvvProgressRun);else assert.ok(api.acceptCoopTerminal(p,{...data,pkmsvvProgressRun:tag},'host'));
   assert.equal(api.settle(s,p,720,true).progress,1);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,500);assert.equal(api.settle(s,p,720,true),null);
  }
 });

test('PvP progress uses authenticated locked-room serial and atomic once-only KO settlement',()=>{
 const {G,s,p,api}=setup();s.pkmsvvIncubator.eggs['egg-1'].kills=100;
 const members=[{uid:'host',dex:25},{uid:'guest',dex:19}];
 G.Social={uid:'guest',room:{id:'pvp1',host:'host',mode:'champion',open:false,matchSerial:1,members}};
 G.Net={uid:'guest'};G.Coop.active=true;G.PKMSVVArenaPvp={active:true};
 const cfg={mode:'champion',seed:123,host:'host',members};
 assert.equal(api.beginPvpEggProgress(p,cfg),true);
 const before=JSON.stringify(s);assert.equal(api.finishPvpEggProgress(p,4),0);assert.equal(JSON.stringify(s),before);
 G.DB.commit=()=>false;assert.equal(api.finishPvpEggProgress(p,2),0);assert.equal(JSON.stringify(s),before);
 G.DB.commit=()=>true;assert.equal(api.finishPvpEggProgress(p,2),2);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,102);
 assert.equal(s.pkmsvvCoopProgress.pvp1.serial,1);assert.equal(api.finishPvpEggProgress(p,2),0);
 api.cancelPvpEggProgress(p);assert.equal(api.beginPvpEggProgress(p,cfg),false);
 G.Social.room.matchSerial=2;assert.equal(api.beginPvpEggProgress(p,cfg),true);
 assert.equal(api.finishPvpEggProgress(p,0),0);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,102);assert.equal(s.pkmsvvCoopProgress.pvp1.serial,2);
});
test('match snapshot credits only selected existing egg ids and refuses invalid counts',()=>{
 const {s,api}=setup();const i=s.pkmsvvIncubator;i.serial=2;i.eggs['egg-1'].kills=100;i.eggs['egg-2']={dex:19,kills:10,from:'rift',region:0};
 const ids=api.snapshotEggSlots(s);
 assert.equal(api.creditMatchEggProgress(s,ids,1),1);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,101);assert.equal(s.pkmsvvIncubator.eggs['egg-2'].kills,10);
 assert.equal(api.creditMatchEggProgress(s,['egg-1','egg-1'],1),0);
 assert.equal(api.creditMatchEggProgress(s,ids,-1),0);
});

test('Arena incubation waits for actual playing actor after deferred Berry selection',()=>{
 const {G,s,p,api}=setup();G.PKMSVVArenaSolo={active:true};
 G.Game.state='ui';assert.equal(api.beginArenaEggProgress(p),false);
 const fighter={dex:25};G.Game.player=fighter;G.Game.state='playing';
 assert.equal(api.beginArenaEggProgress(fighter),true);
 assert.equal(api.beginArenaEggProgress(fighter),false);
 assert.equal(api.recordArenaDefeat({dex:19,dead:true,hp:0}),true);
 assert.equal(api.finishArenaEggProgress(fighter),1);
 assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,500);
});

test('PvP Arena Points and incubation share an atomic once-only authenticated room receipt',()=>{
 const {G,s,p,api}=setup();s.pkmsvvIncubator.eggs['egg-1'].kills=100;
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-mega-gacha.js'),'utf8'),{G,document:{readyState:'loading',addEventListener(){}}});
 const members=[{uid:'host',dex:25},{uid:'guest',dex:19}];
 G.Social={uid:'guest',room:{id:'pvp-points',host:'host',mode:'champion',open:false,matchSerial:1,members}};
 G.Net={uid:'guest'};G.Coop.active=true;G.PKMSVVArenaPvp={active:true};
 const cfg={mode:'champion',seed:123,host:'host',members};
 assert.equal(api.beginPvpEggProgress(p,cfg),true);const before=JSON.stringify(s);
 G.DB.commit=()=>false;assert.equal(api.finishPvpEggProgress(p,2,'win'),0);assert.equal(JSON.stringify(s),before);
 G.DB.commit=()=>true;assert.equal(api.finishPvpEggProgress(p,2,'win'),2);assert.equal(s.arenaGacha.points,60);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,102);
 assert.equal(api.finishPvpEggProgress(p,2,'win'),0);assert.equal(s.arenaGacha.points,60);
 api.cancelPvpEggProgress(p);G.Social.room.matchSerial=2;assert.equal(api.beginPvpEggProgress(p,cfg),true);
 api.finishPvpEggProgress(p,0,null);assert.equal(s.arenaGacha.points,60);
 api.cancelPvpEggProgress(p);G.Social.room.matchSerial=3;assert.equal(api.beginPvpEggProgress(p,cfg),true);
 api.finishPvpEggProgress(p,0,'loss');assert.equal(s.arenaGacha.points,80);
});

test('batch hatch commits ready eligible eggs once, preserving locked and unready entries',()=>{
 const {G,s,api}=setup();G.Game.state='ui';const i=s.pkmsvvIncubator;i.serial=4;i.eggs['egg-1'].kills=500;
 i.eggs['egg-2']={dex:19,kills:500,region:0,from:'rift',shiny:false};
 i.eggs['egg-3']={dex:25,kills:500,region:0,from:'region-boss'};
 i.eggs['egg-4']={dex:19,kills:10,region:0,from:'rift'};
 let commits=0;G.DB.commit=()=>{commits++;return true;};
 const old=JSON.stringify(i.eggs['egg-3']),wait=JSON.stringify(i.eggs['egg-4']);
 const r=api.hatchAll();assert.deepEqual(Array.from(r.results,x=>x.dex),[16,19]);assert.deepEqual(Array.from(r.skipped,x=>x.id),['egg-3']);
 assert.equal(commits,1);assert.equal(JSON.stringify(s.pkmsvvIncubator.eggs['egg-3']),old);assert.equal(JSON.stringify(s.pkmsvvIncubator.eggs['egg-4']),wait);
 assert.deepEqual(JSON.parse(JSON.stringify(s.pkmsvvIncubator.hatched)),{'egg-1':16,'egg-2':19});
 assert.throws(()=>api.hatchAll());assert.equal(commits,1);
});
test('batch hatch persistence failure rolls back all rewards and eggs',()=>{
 const {G,s,api}=setup();G.Game.state='ui';s.pkmsvvIncubator.serial=2;s.pkmsvvIncubator.eggs['egg-1'].kills=500;
 s.pkmsvvIncubator.eggs['egg-2']={dex:19,kills:500,region:0,from:'rift'};
 const before=JSON.stringify(s);G.DB.commit=()=>false;assert.throws(()=>api.hatchAll(),/Save failed/);assert.equal(JSON.stringify(s),before);
});

test('Egg Rush authorized AI speed credits exact kills; human rooms cannot use the extra clock',()=>{
 const f=eggRushFixture(true,1,true);
 f.s.pkmsvvIncubator.eggs['egg-1'].kills=100;f.data.ki=14;
 assert.ok(f.api.finalizeCoopHost(f.p,f.data).pkmsvvProgressRun);
 const receipt=f.api.settle(f.s,f.p,720,true);
 assert.equal(receipt.progress,14);assert.equal(receipt.defeats,14);assert.equal(f.s.pkmsvvIncubator.eggs['egg-1'].kills,114);
 assert.equal(f.api.settle(f.s,f.p,720,true),null);
 for(const host of [true,false]){
  const mixed=eggRushFixture(host,host?1:2);
  mixed.clock(480);mixed.G.Game.battleSpeedExtraTime=240;
  if(host)assert.equal(mixed.api.finalizeCoopHost(mixed.p,mixed.data).pkmsvvProgressRun,undefined);
  else assert.equal(mixed.api.acceptCoopTerminal(mixed.p,{...mixed.data,pkmsvvProgressRun:mixed.tag},'host'),false);
  assert.equal(mixed.api.settle(mixed.s,mixed.p,720,true),null);
 }
});

test('V4 prestige uses real Solo result, distinguishes badge and final, and stages once for native commit',()=>{
 const {G,s,p,api}=setup(),core=require('../src/v4/prestige-core.cjs');
 s.pkmsvvChapter10Done=true;s.pkmsvvSelectedInstanceId='solo-n';
 s.pkmsvvBox=[{id:'solo-n',dex:25,shiny:false},{id:'solo-s',dex:25,shiny:true}];
 let commits=0,serial=0;G.DB.commit=()=>{commits++;return true;};
 G.PKMSVVPrestigeV4=core;G.PKMSVVBoxHub={valid:x=>x===s,item:(x,id)=>x.pkmsvvBox.find(y=>y.id===id),active:x=>x.pkmsvvBox.find(y=>y.id===x.pkmsvvSelectedInstanceId),rankOverview:()=>({rank:5})};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/prestige-store.js'),'utf8'),{G,crypto:{randomUUID:()=> 'explore-'+(++serial)}});
 const final={dead:true,hp:0,pkmsvvExploreBoss:true,pkmsvvExploreRegion:0,pkmsvvExploreFinal:true};
 const badge={...final,pkmsvvExploreFinal:false};
 assert.equal(api.begin(s,p,false),true);
 assert.equal(api.markBadge(p,badge,0),true);
 assert.equal(api.markFinalClear(p,badge,0),false);
 assert.equal(api.markFinalClear(p,{...final,remote:true},0),false);
 assert.equal(api.markFinalClear(p,{...final,hp:1},0),false);
 assert.equal(api.markFinalClear(p,final,1),false);
 p.kills=300;api.settle(s,p,900,false);
 assert.deepEqual(Array.from(s.pkmsvvV4Prestige['solo-n'].progress),[300,0,0]);
 assert.equal(commits,0);
 assert.equal(api.settle(s,p,900,false),null);
 assert.equal(api.begin(s,p,false),true);
 assert.equal(api.markFinalClear(p,final,0),true);
 s.pkmsvvSelectedInstanceId='solo-s';p.dex=26;p.kills=300;
 api.settle(s,p,1805,false);
 assert.deepEqual(Array.from(s.pkmsvvV4Prestige['solo-n'].progress),[500,0,1]);
 assert.equal(s.pkmsvvV4Prestige['solo-s'],undefined);assert.equal(commits,0);
 // Advance through the real transactional claim, then prove Rift victory.
 const store=G.PKMSVVV4PrestigeStore;
 assert.equal(store.recordLocalRun({id:'arena-1',instanceId:'solo-n',targetLevel:1,task:'arena-win',mode:'arena-ai',amount:1}),true);
 assert.equal(store.advance('solo-n'),false);assert.equal(commits,1);
 s.pkmsvvV4Tower={schema:1,highest:10,claimed:[10],met:true,points:15};
 assert.equal(store.advance('solo-n'),true);assert.equal(commits,2);
 assert.equal(s.pkmsvvV4Tower.points,5);
 s.pkmsvvSelectedInstanceId='solo-n';p.dex=25;p.kills=2;
 assert.equal(api.begin(s,p,false),true);
 const boss={id:9,dex:150,legend:true,dead:false,hp:100},arena={bossId:9,dex:150,type:'psychic',phase:'fight'};
 G.Rift={arena};assert.equal(api.registerRift(p,arena,boss),true);
 arena.phase='won';assert.equal(api.markRiftWin(p,arena),false);
 boss.dead=true;boss.hp=0;assert.equal(api.markRiftWin(p,arena),true);
 api.settle(s,p,600,false);
 assert.deepEqual(Array.from(s.pkmsvvV4Prestige['solo-n'].progress),[2,0,1]);assert.equal(commits,2);
});
test('V4 Explore rejects wrong skin, guest, co-op and short attempts',()=>{
 const {G,s,p,api}=setup(),core=require('../src/v4/prestige-core.cjs');
 s.pkmsvvChapter10Done=true;const item={id:'shiny',dex:25,shiny:true};
 G.PKMSVVPrestigeV4=core;G.PKMSVVBoxHub={valid:x=>x===s,item:()=>item,active:()=>item,rankOverview:()=>({rank:5})};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/prestige-store.js'),'utf8'),{G,crypto:{getRandomValues:bytes=>bytes.fill(21)}});
 api.begin(s,p,false);api.settle(s,p,900,false);assert.equal(s.pkmsvvV4Prestige,undefined);
 p.shiny=true;G.DB.guest=true;assert.equal(api.begin(s,p,false),false);
 G.DB.guest=false;G.Coop.active=true;assert.equal(api.begin(s,p,false),false);
 G.Coop.active=false;assert.equal(api.begin(s,p,false),true);
 assert.equal(api.settle(s,p,59,false),null);assert.equal(s.pkmsvvV4Prestige,undefined);
 assert.equal(api.begin(s,p,false),true);
 api.settle(s,p,900,false);assert.equal(s.pkmsvvV4Prestige.shiny.progress[0],101);
});
