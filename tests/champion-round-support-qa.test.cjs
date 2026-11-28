'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../src/pkmsvv-champion-arena.js'),'utf8');
function setup(){
 const nodes=new Map(),actors=[],events=[];
 function node(tag='section'){
  const x={tagName:String(tag).toUpperCase(),children:[],hidden:false,disabled:false,className:'',style:{},dataset:{},
   textContent:'',onclick:null,classList:{add(){},remove(){},toggle(){}},
   append(...kids){this.children.push(...kids);for(const k of kids)if(k.id)nodes.set(k.id,k)},
   replaceChildren(...kids){this.children=[];this.append(...kids)},
   setAttribute(){},addEventListener(){},querySelector(){return null},after(){},remove(){nodes.delete(this.id)}};
  Object.defineProperty(x,'id',{get(){return this._id},set(id){this._id=id;nodes.set(id,this)}});
  Object.defineProperty(x,'innerHTML',{get(){return this._html||''},set(value){
   this._html=value;for(const match of value.matchAll(/id="([^"]+)"/g))
    if(!nodes.has(match[1])){const item=node('button');item.id=match[1];}
  }});
  return x;
 }
 const document={readyState:'loading',body:{append(){}},createElement:node,
  addEventListener(){},querySelector(){return null},getElementById:id=>nodes.get(id)||null};
 const player={x:0,y:0,dex:25,mon:{dex:25,name:'Pikachu',types:['electric']},level:25,
  maxHp:350,hp:350,baseAtk:1.3,baseSpd:112,atkMul:1,spdMul:1,invuln:0,dead:false};
 const save={partner:25,pkmsvvChapter6Seen:true,pkmsvvChapter8IntroSeen:true,
  tickets:{t1:20,t10:2},arenas:{},pkmsvvMultiplayerDone:{coop:true,royale:true}};
 class Enemy{
  constructor(def,x=0,y=0,_scale=null,boss=false){
   this.def=def;this.dex=def.dex;this.name=def.name;this.x=x;this.y=y;this.maxHp=def.hp;this.hp=def.hp;
   this.dmg=def.dmg;this.spd=def.spd;this.boss=boss;this.dead=false;this.ai={cd:1.6,fury:false};
  }
  hurt(n){this.hp-=n;if(this.hp<=0)this.die()}
  die(){this.dead=true}
  bossEnd(){return true}
  bossInit(){return true}
  draw(){}
 }
 let state='ui';
 const G={
  DEX_BY:new Proxy({},{get(_o,key){
   if(Number.isInteger(Number(key)))return {dex:Number(key),name:'Pokémon '+key,types:['normal'],hp:100};
   return undefined;
  }}),
  DB:{save,commit(){return true}},UI:{toast(){}},I18n:{lang:'vi'},Coop:{active:false},
  PKMSVVStory:{arenaUnlocked(){return true},tenChampionCompleted(){return false}},
  PKMSVVQuickRegion:{THEMES:[null,'ground','water','ice','steel','rock','bug','fighting','fire','dragon'],
   targetBiome(i){return i===0?0:100+i}},
  Game:{player,get state(){return state},startRun(){state='playing'},toUI(){state='ui'}},
  World:{biome:77,setArena(value){this.arena=value},setBiome(v){this.biome=v}},
  Tiles:{arenaBiome(type){return 300+['normal','ground','water','ice','steel','rock','bug','fighting','fire','dragon'].indexOf(type)}},
  Spawner:{update(){},say(){}},
  Enemies:{bagAt(){return []},BOSSES:[]},Enemy,
  EnemyMgr:{get added(){return actors.slice()},add(enemy){actors.push(enemy);this.last=enemy;return enemy},
   clear(){actors.length=0;this.last=null},update(){}},
  Projectiles:{clear(){}},Pickups:{clear(){},dropXp(){}},Hazards:{clear(){}},
  FX:{burst(){},ring(){events.push('heal')}},Flow:{goMenu(){}},Rift:{update(){}},Judgment:{update(){}},
  Events:{update(){}}
 };
 vm.runInNewContext(source,{G,document,Math,Date,console});
 return {G,player,save,actors,events,lib:G.PKMSVVChampionArena};
}
test('Champion keeps eight already awakened move slots on start even if base Player starts at three',()=>{
 const h=setup();h.player.maxMoves=3;
 h.G.PKMSVVSkillTrack={progress(){return {count:8}}};
 assert.equal(h.lib.start(),true);
 assert.equal(h.player.maxMoves,8,'Arena must refresh permanent slots from same PokéBox save as Explore');
 assert.equal(h.player.moves,undefined,'unlocking capacity must not invent free moves');
});
test('Champion uses the Explore generation map mapping with Kanto biome zero',()=>{
 const h=setup(),{lib,G}=h;
 assert.equal(lib.regionBiome(),0);
 assert.equal(lib.start(),true);
 assert.equal(G.World.biome,0,'Kanto Arena and Explore must share native starter map 0');
 assert.equal(lib.REGION_THEMES[0],'normal');
 assert.equal(lib.REGION_THEMES[8],'fire','the difficult fire map is Paldea, not Kanto');
 assert.equal(lib.REGION_THEMES.length,10);
 assert.equal(new Set(lib.REGION_THEMES).size,10);
});
test('all rounds use actual player relative ranges, never native boss/tier multiplier leakage',()=>{
 const {lib,G}=setup();
 assert.equal(lib.start(),true);
 const all=[[.90,1.10],[.95,1.15],[1,1.2],[1.1,1.25]];
 for(let round=0;round<4;round++){
  const [lo,hi]=all[round];
  assert.equal(lib.nextDuel(),true);
  lib.update(3.01);
  assert.equal(lib.stage,'fight');
  const boss=G.EnemyMgr.last;
  assert.equal(boss.pkmsvvArenaLevel,G.Game.player.level+10,'every Champion AI is 10 levels higher');
  const measured=boss.pkmsvvArenaStatRatios;
  assert.ok(measured,'record source ratios on the real boss');
  for(const key of ['hp','dmg','spd'])
   assert.ok(measured[key]>=lo-1e-9&&measured[key]<=hi+1e-9,key+' outside '+round);
  assert.equal(boss.maxHp,Math.round(boss.pkmsvvArenaPlayerBaseline.hp*measured.hp),
   'native boss constructor scaling must not bypass percentages');
  if(round<3){boss.dead=true;lib.update(.01)}
 }
 const final=G.EnemyMgr.last;
 assert.equal(final._pkmsvvChampionMegaEligible,true,'final retains 50% HP Mega');
});
test('AI Champion has 1–2 actual support enemies in Round 16, exactly two from Round 8 onward',()=>{
 const {lib,G}=setup();lib.start();
 for(let round=0;round<4;round++){
  lib.nextDuel();lib.update(3.01);
  const adds=G.EnemyMgr.added,boss=G.EnemyMgr.last;
  const support=adds.filter(x=>x.pkmsvvChampionSupport);
  const n=round===0?support.length:2;
  assert.ok(round!==0||n>=1&&n<=2,'opening round gets one or two supports');
  if(round>0)assert.equal(support.length,2,'later rounds always have two supports');
  assert.equal(boss.pkmsvvChampion,true);
  assert.equal(support.length,boss.pkmsvvChampionSupports.length);
  for(const ally of support){
   assert.equal(ally.pkmsvvChampionSupportOwner,boss);
   assert.equal(ally.boss,false,'support is NOT another mini-boss');
   assert.equal(ally.xp,0,'no extra Arena farming reward');
   assert.ok(ally.hp>0,'support can be damaged in actual combat');
   assert.ok(lib.SUPPORT_DEX.includes(ally.dex),'support comes from canonical support roster');
  }
  if(round<3){
   boss.dead=true;lib.update(.1);
   assert.equal(lib.stage,'prep');
   assert.ok(support.every(x=>x.dead),'old supporters cannot leak into the next round');
  }
 }
});
test('healer support periodically heals only its living AI Champion, never revives a dead boss',()=>{
 const {lib,G,player,events}=setup();lib.start();lib.nextDuel();lib.update(3.01);
 const boss=G.EnemyMgr.last;
 lib.clearOpponentSupports();
 const actor=lib.spawnOpponentSupports(boss,player,()=>.7).find(x=>x.pkmsvvSupportRole==='heal');
 assert.ok(actor,'seeded support roster must contain Happiny');
 boss.hp=boss.maxHp*.6;
 lib.updateOpponentSupports(12);
 assert.ok(boss.hp>boss.maxHp*.6);
 assert.ok(events.includes('heal'));
 boss.dead=true;
 lib.updateOpponentSupports(12);
 assert.equal(actor.dead,true,'no heals or allies after Champion dies');
});

test('isolated Champion samples the actual trained fighter at the start of each new round',()=>{
 const {G,lib,player}=setup();
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/pkmsvv-combat-tactics-qa.js'),'utf8'),{G});
 assert.equal(lib.start(),true);
 Object.assign(player,{maxHp:500,hp:500,baseAtk:1.7,atkMul:2,cdMul:.8,moves:[{id:'melee',kind:'melee',dmg:25,cd:2,lvl:1}]});
 lib.nextDuel();lib.update(3.01);
 let first=G.EnemyMgr.last;assert.equal(first.pkmsvvArenaBuild.attacks,1);assert.equal(player.maxHp,500);
 first.dead=true;lib.update(.1);
 player.moves=Array.from({length:8},(_,i)=>({id:'skill'+i,kind:'beam',lvl:5,dmg:45,cd:2}));player.atkMul=3;
 lib.nextDuel();lib.update(3.01);
 const second=G.EnemyMgr.last;assert.equal(second.pkmsvvArenaBuild.attacks,8);assert.ok(second.maxHp>first.maxHp*2);assert.equal(second.pkmsvvArenaBuild.round,1);
 assert.ok(second.pkmsvvArenaBuild.dmg>0);
});

test('Champion tactical supports reposition, heal only in range, and provide limited nonstacking category buffs',()=>{
 const {G,lib,player}=setup();
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/pkmsvv-combat-tactics-qa.js'),'utf8'),{G});
 G.World.isFree=()=>true;const hazards=[];G.Hazards.add=h=>hazards.push(h);
 lib.start();lib.nextDuel();lib.update(3.01);
 const boss=G.EnemyMgr.last;boss.x=0;boss.y=0;boss.hp=boss.maxHp*.5;player.x=100;player.y=0;
 let seq=[.9,.7,.6],actors=lib.spawnOpponentSupports(boss,player,()=>seq.shift()??0);
 const heal=actors.find(e=>e.pkmsvvSupportRole==='heal'),buff=actors.find(e=>e.pkmsvvSupportRole==='special');
 assert.ok(heal&&buff);
 heal.x=50;heal.y=0;buff.x=0;buff.y=60;
 const api=G.PKMSVVCombatTacticsQA;
 const v=api.supportSteer(heal,player,100,.016);assert.ok(v[0]<0&&Math.hypot(...v)<=100+1e-9);
 G.World.isFree=()=>false;assert.deepEqual(Array.from(api.supportSteer(heal,player,100,.016)),[0,0]);G.World.isFree=()=>true;
 heal.x=-500;let hp=boss.hp;lib.updateOpponentSupports(12);assert.equal(boss.hp,hp);
 heal.x=-70;lib.updateOpponentSupports(.1);assert.ok(boss.hp>hp);assert.equal(api.supportInfo(heal).uses,1);
 lib.updateOpponentSupports(12);assert.equal(api.supportInfo(heal).uses,2);
 hp=boss.hp;lib.updateOpponentSupports(60);assert.equal(boss.hp,hp,'no unlimited healing');
 assert.equal(api.teamBoost(boss,'special'),0,'expired buff');
 boss.dead=true;lib.updateOpponentSupports(1);assert.ok(actors.every(e=>e.dead));
});
test('Champion supports telegraph one control zone, no slow on dodge or invulnerability, and stop when killed',()=>{
 const {G,lib,player}=setup();vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/pkmsvv-combat-tactics-qa.js'),'utf8'),{G});
 G.World.isFree=()=>true;const hazards=[];G.Hazards.add=h=>hazards.push(h);
 lib.start();lib.nextDuel();lib.update(3.01);
 const boss=G.EnemyMgr.last;boss.x=0;boss.y=0;player.x=100;player.y=0;
 let seq=[.9,.2,.25];const actors=lib.spawnOpponentSupports(boss,player,()=>seq.shift()??0);
 assert.ok(actors.some(e=>e.pkmsvvSupportRole==='slow')&&actors.some(e=>e.pkmsvvSupportRole==='sleep'));
 const api=G.PKMSVVCombatTacticsQA;
 for(const e of actors){e.x=0;e.y=0;}
 lib.updateOpponentSupports(4);assert.equal(hazards.length,1,'team cannot stack control');
 const h=hazards[0];assert.equal(h.delay,.85);assert.ok(api.arenaHazardActive(h,player));
 const oldHp=player.hp;api.arenaSupportHit(h,player,oldHp);assert.equal(player.slowT,undefined);
 player.hp-=2;api.arenaSupportHit(h,player,oldHp);assert.ok(player.slowT>0&&player.slowT<=1.4);
 h.pkmsvvArenaSupport.source.dead=true;assert.equal(api.arenaHazardActive(h,player),false);
 G.Coop.active=true;assert.equal(api.updateArenaTeam(boss,player,actors,1),false);
});

test('Champion clears transient fields at every duel boundary without clearing learned skills',()=>{
 const {G,lib,player}=setup();let fields=0,shots=0,hazards=0;
 G.Combat={clearFields(){fields++;}};G.Projectiles.clear=()=>shots++;G.Hazards.clear=()=>hazards++;
 player.moves=[{id:'tackle',kind:'melee'}];
 lib.start();const prep=fields;
 assert.ok(prep>0);lib.nextDuel();assert.equal(fields,prep+1);
 lib.update(3.01);assert.equal(fields,prep+2,'countdown casts are cleared before the fight');
 G.EnemyMgr.last.dead=true;lib.update(.01);assert.equal(fields,prep+3);
 assert.equal(shots,fields);assert.equal(hazards,fields);
 assert.equal(player.moves[0].id,'tackle');lib.cancelSession();assert.equal(fields,prep+4);
});
test('Champion final overkill keeps identity, pauses contact and pending support casts, then restores exactly one scripted Mega phase',()=>{
 const {G,lib,player}=setup();
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/pkmsvv-combat-tactics-qa.js'),'utf8'),{G});
 G.World.isFree=()=>true;const hazards=[];G.Hazards.add=h=>hazards.push(h);
 lib.start();
 for(let r=0;r<3;r++){lib.nextDuel();lib.update(3.01);G.EnemyMgr.last.dead=true;lib.update(.01);}
 lib.nextDuel();lib.update(3.01);
 const boss=G.EnemyMgr.last,api=G.PKMSVVCombatTacticsQA;
 const initial={hp:boss.maxHp,dmg:boss.dmg};const seq=[.2,.25];const allies=lib.spawnOpponentSupports(boss,player,()=>seq.shift()??0);
 for(const a of allies){a.x=player.x;a.y=player.y;}
 lib.updateOpponentSupports(4);assert.equal(hazards.length,1);
 const pending=hazards[0].pkmsvvArenaSupport;boss.ai.cast={id:'beam'};
 boss.hurt(boss.maxHp*10);
 assert.equal(lib.stage,'mega-transition');assert.equal(boss.dead,false);
 assert.equal(boss.hp,initial.hp*.5);assert.equal(boss.ai.cast,null);
 assert.equal(pending.cancelled,true);assert.equal(api.supportInfo(pending.source).pending,false);
 assert.ok(allies.every(a=>!a.dead&&api.arenaContactPaused(a)));
 assert.equal(api.arenaContactPaused(boss),true);assert.equal(api.arenaContactPaused({}),false);
 const hp=boss.hp;boss.hurt(1e9);assert.equal(boss.hp,hp);
 lib.updateOpponentSupports(.5);lib.update(.5);assert.equal(lib.stage,'mega-transition');
 lib.update(.51);assert.equal(lib.stage,'fight');assert.equal(boss._pkmsvvMegaPhase2,true);
 assert.equal(boss.maxHp,initial.hp*2);assert.equal(boss.hp,boss.maxHp);assert.equal(boss.dmg,initial.dmg*2);
 assert.ok(allies.every(a=>!a.dead&&!api.arenaContactPaused(a)));
 G.Coop.active=true;assert.equal(api.arenaContactPaused(boss),false);G.Coop.active=false;
 boss.hurt(boss.maxHp*10);assert.equal(boss.dead,true,'no third life');
});
