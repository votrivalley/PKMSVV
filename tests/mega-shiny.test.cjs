'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),vendor=path.join(root,'vendor','pokesurvivor');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const ready=JSON.parse(read('data/mega-source-catalog.json')).forms.filter(f=>f.sprite.state==='sprite-ready');
const missing=new Set(['Skarmory-Mega','Tyranitar-Mega','Medicham-Mega','Darkrai-Mega']);
test('authentic published Shiny Mega sources are pinned with per-form contributors',()=>{
 assert.equal(ready.length,36);
 const all=ready.filter(f=>!missing.has(f.name));
 assert.equal(all.length,32);
 const source=read('scripts/build-mega-shiny.cjs');
 assert.match(source,/448d3af85e2cfa85a8c5ead076eddb145251b473/);
 assert.match(source,/CC BY-NC 4.0/);
 assert.match(source,/\/0001\//);
 assert.match(source,/SHINY_READY/);
 assert.doesNotMatch(source,/hueRotate|tint\(|recolor|colorize|paletteSwap/i);
});
test('all shipped Shiny Mega animations are genuinely eight-direction offline PNGs',()=>{
 const g={SPRITE_META:{}};
 const meta=fs.readFileSync(path.join(vendor,'js','data','pkmsvv-mega-sprite-meta.js'),'utf8');
 vm.runInNewContext(meta,{G:g});
 const list=g.PKMSVV_MEGA_SHINY_READY;
 assert.ok(Array.isArray(list),'missing Shiny Mega pack');
 const pc=Array.isArray(g.PKMSVV_MEGA_READY)&&g.PKMSVV_MEGA_READY.length===36;
 assert.equal(list.length,pc?32:3);
 assert.ok(list.some(f=>f.name==='Lucario-Mega'&&f.spriteId===10448));
 assert.ok(list.some(f=>f.name==='Charizard-Mega-X'&&f.spriteId===10006));
 assert.ok(list.some(f=>f.name==='Excadrill-Mega'&&f.spriteId===10530));
 assert.equal(new Set(list.map(f=>f.spriteId)).size,list.length);
 for(const form of list){
  const m=g.SPRITE_META[form.spriteId];
  assert.equal(m?.sh,true,form.name+' has no shiny metadata');
  for(const name of ['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint']){
   const a=m.sa?.[name];
   assert.ok(a&&a.r>=8&&a.n>0,form.name+' lacks 8-direction Shiny '+name);
   const file=path.join(vendor,'assets','pokemon',String(form.spriteId),'s',name+'.png');
   assert.ok(fs.statSync(file).size>100,form.name+' missing local shiny '+name);
  }
  const credit=fs.readFileSync(path.join(vendor,'assets','pokemon',
    String(form.spriteId),'s','CREDITS-MEGA-SHINY.txt'),'utf8');
  assert.match(credit,/CC BY-NC 4.0/);
  assert.match(credit,/SpriteCollab/);
 }
 for(const name of missing)assert.ok(!list.some(f=>f.name===name),
  name+' must never receive a fake recolor');
 const sprites=fs.readFileSync(path.join(vendor,'js','core','sprites.js'),'utf8');
 assert.match(sprites,/hasShiny\(dex\)/);
 assert.match(sprites,/shiny \? 's\/'/);
});
test('Shiny Mega never writes the save flag; legacy Lucario remains solo-only',()=>{
 const a=read('src/pkmsvv-mega-lucario.js'),b=read('src/pkmsvv-mega-phase3.js');
 assert.match(a,/G\.Sprites\.hasShiny\?\.\(SPRITE\)/);
 assert.match(a,/G\.Sprites\.preload\(\[SPRITE\],3500,!!p\.shiny\)/);
 assert.match(a,/!\(G\.Coop&&G\.Coop\.active\)/);
 assert.match(a,/!p\.shiny\|\|/);
 assert.doesNotMatch(a,/G\.DB\.save\.shiny\s*=/);
 assert.doesNotMatch(b,/G\.DB\.save\.shiny\s*=/);
});

// Execute the current real Phase 3 module, not a copy of its activation logic.
// The only mocked boundary is the engine/sprite loader; browser and LAN
// integration are exercised independently by the full candidate pipeline.
function phase3Fixture(shiny=true,hasShiny=true){
 const stats={atk:130,def:110,spa:130,spd:100,spe:100};
 const f={key:'charizardmegax',dex:6,spriteId:10006,stats,artReady:true,storyLocked:true};
 const alt={...f,key:'charizardmegay',spriteId:10007};
 const p={dex:6,shiny,_megaEnergy:100,cdMul:1,baseAtk:100,baseSpd:100,
  mon:{pa:100,sa:100,df:100,sd:100,spd:100,types:['fire','flying']},anim:{dir:3},moves:[]};
 const calls=[],frames=[];
 let finish;
 const G={
  Game:{player:p,state:'playing'},Coop:{active:false},
  DB:{save:{owned:{6:true},shiny:{6:shiny},pkmsvvChapter7Seen:true,
   megaStoryCleared:{charizardmegax:true,charizardmegay:true}}},
  PKMSVV_MEGA_CATALOG:[f],
  SPRITE_META:Object.fromEntries([10006,10007].map(id=>[id,{a:Object.fromEntries(['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].map(k=>[k,{r:8,n:1}])),sa:Object.fromEntries(['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].map(k=>[k,{r:8,n:1}])),sh:true}])),
  Sprites:{
   hasShiny:()=>hasShiny,
   preload:(ids,ms,s)=>{calls.push([[...ids],ms,s]);return new Promise(resolve=>{finish=resolve;});},
   sheet:(id,action,s)=>{frames.push([id,action,s]);return {ready:true};},
   playerScale:()=>1,playerRadius:()=>1,bodyHeight:()=>1,
   Animator:function(dex,scale,shiny){Object.assign(this,{dex,scale,shiny});}
  }
 };
 vm.runInNewContext(read('src/pkmsvv-mega-phase3.js'),{
  G,document:{readyState:'loading',addEventListener(){}},setInterval(){}
 });
 return {G,p,f,alt,calls,frames,api:G.PKMSVVMegaPhase3,
  finish:()=>{assert.equal(typeof finish,'function','expected pending preload');finish();}};
}
for(const shiny of [false,true]){
 test('Phase 3 loads the exact '+(shiny?'Shiny':'normal')+' sheet and preserves species/save through Mega and revert',async()=>{
  const {G,p,f,calls,frames,api,finish}=phase3Fixture(shiny);
  const before=JSON.stringify(G.DB.save),oldMon=p.mon;
  const pending=api.tryActivate();
  assert.deepEqual(calls,[[[f.spriteId],3500,shiny]]);
  assert.equal(p._megaActive,undefined);
  finish();
  assert.equal(await pending,true);
  assert.deepEqual(frames,[[f.spriteId,'Idle',shiny]]);
  assert.equal(p.anim.dex,f.spriteId);
  assert.equal(p.anim.shiny,shiny);
  assert.equal(p.dex,6);
  assert.equal(p.shiny,shiny);
  assert.equal(api.stop(p),true);
  assert.equal(p.mon,oldMon);
  assert.equal(p.anim.dex,6);
  assert.equal(p.anim.shiny,shiny);
  assert.equal(JSON.stringify(G.DB.save),before);
 });
}
for(const [name,change] of [
 ['player replacement',({G,p})=>{G.Game.player={...p};}],
 ['Shiny flag changed',({p})=>{p.shiny=false;}],
 ['selected form changed',({G,alt})=>{G.PKMSVV_MEGA_CATALOG=[alt];}],
 ['run no longer playing',({G})=>{G.Game.state='paused';}]
]){
 test('Phase 3 rejects stale Mega after '+name+' while loading',async()=>{
  const fx=phase3Fixture(),{G,p,api,calls,frames,finish}=fx;
  const before=JSON.stringify(G.DB.save);
  const pending=api.tryActivate();
  assert.equal(calls.length,1);
  change(fx);
  finish();
  assert.equal(await pending,false);
  assert.equal(p._megaActive,undefined);
  assert.equal(G.Game.player._megaActive,undefined);
  assert.equal(p._megaEnergy,100);
  assert.equal(frames.length,0);
  assert.equal(JSON.stringify(G.DB.save),before);
 });
}
test('Phase 3 does not substitute a normal Mega sheet for missing Shiny art',async()=>{
 const {p,api,calls}=phase3Fixture(true,false);
 assert.equal(api.formFor(p),undefined);
 assert.equal(await api.tryActivate(),false);
 assert.equal(calls.length,0);
 assert.equal(p._megaEnergy,100);
 assert.equal(p._megaActive,undefined);
});
test('Private recovered-art Mega remains isolated to solo exploration',()=>{
 const {G,p,api}=phase3Fixture();
 const f={key:'slowbromega',dex:80,spriteId:10080,artReady:false};
 p.dex=80;
 G.PKMSVV_MEGA_RECOVERY_BATTLE_QA=true;
 G.PKMSVVQuickRegion={active:true};
 G.PKMSVV_MEGA_RECOVERY_PREVIEW={[f.key]:{spriteId:f.spriteId,distinctCore:true,source:'spritecollab'}};
 const actions=Object.fromEntries(['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].map(k=>[k,{r:8}]));
 G.SPRITE_META[f.spriteId]={a:actions,sh:true,sa:actions};
 assert.equal(api.recoveryBattle(f,p),true);
 G.Coop.active=true;
 assert.equal(api.recoveryBattle(f,p),false);
 G.Coop.active=false;
 G.PKMSVVQuickRegion.active=false;
 assert.equal(api.recoveryBattle(f,p),false);
});
