'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{LIMIT,LOCK,PROFILES,phaseHp,boundedDamage}=require('../src/pkmsvv-legendary-raid-combat-qa.js');
test('isolated Mewtwo phase floor and shield overflow, finite timer, harder Shiny',()=>{
 assert.equal(LIMIT,480);assert.equal(LOCK,1.25);
 const hp=PROFILES.normal.hp;
 assert.equal(phaseHp(hp,1),3120);assert.equal(phaseHp(hp,2),1440);assert.equal(phaseHp(hp,3),0);
 assert.equal(boundedDamage(999999,hp,hp,1,0),1680);
 assert.equal(boundedDamage(999999,3120,hp,2,100),1780);
 assert.equal(boundedDamage(999999,1440,hp,3,0),999999);
 assert.equal(boundedDamage(NaN,hp,hp,1),0);
 assert.ok(PROFILES.shiny.hp>hp&&PROFILES.shiny.dmg>PROFILES.normal.dmg);
});

test('Rayquaza has its own Dragon arena profile, separate stats and telegraphed signatures',()=>{
 const {bossProfile,dragonPattern}=require('../src/pkmsvv-legendary-raid-combat-qa.js');
 assert.equal(bossProfile(150,'normal').type,'psychic');
 assert.equal(bossProfile(384,'normal').type,'dragon');
 assert.equal(bossProfile(384,'normal').hp,6000);
 assert.equal(bossProfile(384,'shiny').hp,9000);
 assert.equal(bossProfile(384,'normal').behavior,'charger');
 assert.equal(bossProfile('384','normal'),null);assert.equal(bossProfile(384,'fake'),null);assert.equal(bossProfile(25,'normal'),null);
 const e={x:0,y:0},p={x:100,y:0};
 for(const [phase,shiny,count,kind,signature] of [[2,false,3,'zone','draco-meteor'],[2,true,5,'zone','draco-meteor'],[3,false,3,'beam','dragon-ascent'],[3,true,5,'beam','dragon-ascent']]){
  const a=dragonPattern(phase,shiny,e,p,30);assert.equal(a.length,count);
  assert.ok(a.every(h=>h.kind===kind&&h.type==='dragon'&&h.pkmsvvRaidSignature===signature&&h.delay>=1.15&&h.dmg>0));
  assert.equal(new Set(a.map(h=>kind==='zone'?h.x+':'+h.y:h.angle)).size,count);
 }
 assert.deepEqual(dragonPattern(1,false,e,p,30),[]);
 assert.deepEqual(dragonPattern(3,false,e,{x:NaN,y:0},30),[]);
});
