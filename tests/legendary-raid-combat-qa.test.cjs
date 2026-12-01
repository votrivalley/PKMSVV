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
