'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../src/pkmsvv-raid-party-qa.js');
test('local party is exactly three different native allies and scales only party boss HP',()=>{
 assert.deepEqual(P.ROSTER.map(x=>x.dex),[3,6,9]);assert.equal(P.scaledHp(4800,false),4800);assert.equal(P.scaledHp(4800,true),7680);
 assert.equal(P.scaledHp(9000,true),14400);
});
test('native ally destination remains at role range from boss without teleporting',()=>{
 for(const [i,s] of P.ROSTER.entries()){
  const b={x:15,y:20},p={x:100,y:120},goal=P.goalFor(p,b,i,s.range);
  assert.ok(Math.abs(Math.hypot(goal.x-b.x,goal.y-b.y)-s.range)<1e-7);
 }
});

test('same rank caps at both authority boundaries; canonical sparse ranks and strict network values',()=>{
 const server=require('../lan-server/server.cjs');
 assert.deepEqual(P.RAID_UPGRADE_CAPS,server.RAID_UPGRADE_CAPS);
 const local=P.packUpgrades({hp:999,atk:4.9,cd:-1,coins:999,def:'3'},{vital:8,area:4,revive:1,rapid:NaN});
 assert.deepEqual(local,{pokemon:{hp:10,atk:4,def:3},global:{vital:8,area:4}});
 assert(P.sameUpgrades(local,{pokemon:{def:3,atk:4,hp:10},global:{area:4,vital:8}}));
 assert(P.sameUpgrades(undefined,{pokemon:{hp:0},global:{}}));
 for(const bad of [null,{pokemon:{hp:11},global:{}},{pokemon:{atk:1.5},global:{}},{pokemon:{atk:'4'},global:{}},{pokemon:{},global:{revive:1}},{pokemon:{},global:{area:6}},{pokemon:{},global:{},hp:1000}]){
  assert.equal(P.readRaidUpgradeRanks(bad),null);assert.equal(server.readRaidUpgradeRanks(bad),null);assert.equal(P.sameUpgrades(bad,local),false);
 }
});
