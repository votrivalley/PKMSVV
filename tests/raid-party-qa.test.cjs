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
