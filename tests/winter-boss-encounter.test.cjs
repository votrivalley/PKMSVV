'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(require.resolve('../src/pkmsvv-winter-boss-qa.js'),'utf8');
function fixture(){
 let id=0;const actors=new Map(),drops=[],hazards=[],removed=[];
 class Enemy{
  constructor(def,x,y,sc,boss){Object.assign(this,{id:++id,def,dex:def.dex,x,y,boss,dead:false,hp:def.hp,maxHp:def.hp,dmg:def.dmg,spd:def.spd,anim:{play(){}},ai:{},shield:0});}
  hurt(d){this.lastDamage=d;this.hp-=d;if(this.hp<=0)this.die();}
  die(){if(this.dead)return;this.dead=true;drops.push({id:this.id,kind:'native'});}
  update(){}
  bossInit(){this.ai={};}
  bossMove(){return [1,0,'Walk'];}
  bossStart(){}
  hazard(h){hazards.push(h);}
  applyStun(t){this.stunT=t;}
  applySlow(f,t){this.slow=f;this.slowT=t;}
 }
 const run={index:0,badgeClaimed:true,badgeBoss:{dead:true},finalBoss:null};
 let season={active:true,mode:'solo',seasonId:'winter-lights-2026'};
 const G={PKMSVV_DECEMBER_EVENT_QA:true,Enemy,PKMSVVSeason:{state:()=>season},PKMSVVQuickRegion:{active:true,selectedRegion:0},Coop:{active:false},Rift:{inArena:false},Game:{player:{x:0,y:0}},DEX_BY:Object.fromEntries([460,361,225].map(d=>[d,{name:'P'+d}])),SPRITE_META:Object.fromEntries([460,361,225].map(d=>[d,{a:{Idle:{},Walk:{}}}])),EnemyMgr:{add(e){actors.set(e.id,e);return e;},get:id=>actors.get(id),removeRemote(id,died){assert.equal(died,false);removed.push(id);actors.delete(id);},bossAlive:()=>[...actors.values()].some(e=>e.boss&&!e.dead)},Pickups:{drop(kind,x,y,v){drops.push({kind,v});}},Hazards:{all:hazards}};
 vm.runInNewContext(code,{G,console});return {G,run,actors,drops,hazards,removed,api:G.PKMSVVWinterBoss,setSeason:s=>{season=s;}};
}
test('exact gated spawn; overkill cannot skip phases; bounded shield and summons; one native death and two event tickets',()=>{
 const {G,run,api,actors,drops,hazards}=fixture();
 assert.equal(api.tick(run,1199),false);assert.equal(api.tick(run,1200),true);
 const boss=actors.get(api.status().id),original=boss.maxHp;
 assert.equal(boss.dex,460);assert.equal(api.isActor(boss,0),true);
 assert.equal(api.tick(run,1201),true);assert.equal(actors.size,1);
 boss.hurt(999999);assert.equal(boss.hp,Math.round(original*.65));assert.equal(boss.lastDamage,14700);assert.equal(boss.dead,false);
 assert.equal(api.status().phase,2);assert.equal(api.status().guards.length,3);
 boss.update(1.3);boss.hurt(999999);assert.equal(api.status().phase,2);
 for(const id of api.status().guards)actors.get(id).hurt(999999);
 boss.update(.1);assert.equal(api.status().guardTime,0);assert.equal(boss.shield,0);
 boss.hurt(999999);assert.equal(api.status().phase,3);assert.equal(boss.hp,Math.round(original*.3));assert.equal(api.status().scouts.length,2);
 boss.hurt(999999);assert.equal(boss.dead,false);boss.update(1.3);
 boss.bossStart('beam',G.Game.player);
 assert.ok(hazards.some(h=>h.pkmsvvWinterOwner===boss.id&&h.type==='ice'&&h.delay>=1.1));
 boss.hurt(999999);assert.equal(boss.dead,true);assert.equal(api.status().completed,true);
 boss.die();assert.equal(drops.filter(d=>d.kind==='native'&&d.id===boss.id).length,1);
 assert.equal(drops.filter(d=>d.kind==='ticket').length,2);
 assert.equal(api.tick(run,1250),false);assert.equal(api.tick(run,1251),false);
});
test('no co-op/Rift/off-season/no-badge spawn; shield timeout; retreat never awards death or tickets',()=>{
 const {G,run,api,actors,drops,removed,setSeason}=fixture();
 run.badgeClaimed=false;assert.equal(api.tick(run,1200),false);run.badgeClaimed=true;
 G.Coop.active=true;assert.equal(api.tick(run,1200),false);G.Coop.active=false;
 G.Rift.inArena=true;assert.equal(api.tick(run,1200),false);G.Rift.inArena=false;
 setSeason({active:false});assert.equal(api.tick(run,1200),false);
 setSeason({active:true,mode:'solo',seasonId:'winter-lights-2026'});
 assert.equal(api.tick(run,1620),false);assert.equal(api.tick(run,1200),true);
 const b=actors.get(api.status().id);b.hurt(999999);b.update(20.1);assert.equal(api.status().guardTime,0);assert.equal(b.shield,0);
 assert.equal(api.tick(run,1770),false);assert.ok(removed.includes(b.id));assert.equal(drops.length,0);assert.equal(actors.size,0);assert.equal(api.tick(run,1771),false);
});
