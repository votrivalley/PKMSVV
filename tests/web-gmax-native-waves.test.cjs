'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {catalog,forGame}=require('../src/pkmsvv-web-gmax-waves-qa.js');
const {KNOWN}=require('../scripts/inspect-web-gmax-ast.cjs');
function fixture(dex){
 const make=(x,extra={})=>({x,y:0,hp:10000,kx:0,ky:0,types:['water'],hurt(d){this.hp-=d;},applyStun(v){this.stun=v;},applySlow(v,t){this.slow=v;this.slowT=t;},applyBurn(v){this.burn=v;},applyPoison(v){this.poison=v;},...extra});
 const enemies=[make(80),make(85),make(90,{boss:true}),make(100,{friendly:true}),make(105,{remote:true}),make(110,{judge:true}),make(500)];
 const p={dex,x:0,y:0,maxHp:200,hp:100,atk:2,level:10,dmgDealt:0,coins:9,_pkmsvvSpecialPowerActive:'gigantamax',heal(a){this.hp=Math.min(this.maxHp,this.hp+a);}};
 const G={Game:{state:'playing',player:p},PKMSVV_WEB_GMAX_QA:{enabled:true},PKMSVVQuickRegion:{active:true},EnemyMgr:{queryCircle:()=>enemies},Types:{mult:()=>1}};
 const api=forGame(G);return {G,p,api,enemies};
}
test('exact 32 owner signatures, names unique and bounded provisional balance',()=>{
 assert.deepEqual(Object.keys(catalog).map(Number).sort((a,b)=>a-b),[...KNOWN].sort((a,b)=>a-b));
 assert.equal(new Set(Object.values(catalog).map(x=>x.name)).size,32);
 assert(Object.values(catalog).every(x=>x.radius>=150&&x.radius<=205&&x.damage>=.6&&x.damage<=1));
});
test('all 32 signatures run four timed typed waves, no early, pause, remote/friendly/outside damage or payout',()=>{
 for(const dex of KNOWN){
  const {G,p,api,enemies}=fixture(dex),before=enemies.map(e=>e.hp);
  assert(api.begin(p,dex));assert.equal(api.begin(p,dex),false);
  api.tick(p,2.9);assert.equal(api.state(p).count,0);
  G.Game.state='paused';api.tick(p,20);assert.equal(api.state(p).count,0);G.Game.state='playing';
  api.tick(p,.1);assert.equal(api.state(p).count,1);const r=api.state(p).last,def=catalog[dex];
  assert.equal(r.name,def.name);assert.equal(r.hits,3);assert(r.damage>0);assert(enemies[0].hp<before[0]);assert(enemies[2].hp>enemies[0].hp);
  for(let i=3;i<enemies.length;i++)assert.equal(enemies[i].hp,before[i]);
  if(def.effect==='heal')assert(r.healed>0);
  if(def.effect==='shield'){assert(api.shield(p)>0);api.tick(p,2);assert.equal(api.shield(p),0);api.tick(p,1);}
  else {api.tick(p,3);}
  if(['stun','slow','burn','poison','chain','pull'].includes(def.effect))assert(r.status>0);
  assert.equal(api.state(p).count,2);api.tick(p,3);api.tick(p,3);assert.equal(api.state(p).count,4);
  assert.equal(api.tick(p,3),false);assert.equal(p.coins,9);
  api.end(p);assert.equal(api.shield(p),0);assert.equal(api.state(p),null);assert.equal(api.tick(p,1),false);
 }
});
test('immunity, deduplication, bounded catch-up, mode change and death fail closed',()=>{
 const {G,p,api,enemies}=fixture(6);G.Types.mult=()=>0;G.EnemyMgr.queryCircle=()=>[enemies[0],enemies[0]];
 api.begin(p,6);api.tick(p,3);assert.equal(api.state(p).last.hits,0);
 G.Types.mult=()=>1;api.tick(p,9);assert.equal(api.state(p).count,2);assert.equal(api.state(p).last.hits,1);
 G.Coop={active:true};assert.equal(api.tick(p,1),false);assert.equal(api.state(p),null);
 G.Coop.active=false;api.begin(p,6);p.dead=true;assert.equal(api.tick(p,3),false);assert.equal(api.state(p),null);
});

test('reviewed December 1 source labels replace provisional adapters for three owners',()=>{
 assert.equal(catalog[818].type,'water');assert.equal(catalog[818].effect,'chain');
 assert.equal(catalog[841].type,'grass');assert.equal(catalog[841].effect,'poison');
 assert.equal(catalog[849].type,'electric');assert.equal(catalog[849].effect,'chain');
});

test('December 2 reviewed Eevee source effect is stun',()=>assert.equal(catalog[133].effect,'stun'));
