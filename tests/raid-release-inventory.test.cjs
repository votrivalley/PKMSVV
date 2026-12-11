'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {raidInventory}=require('../scripts/raid-release-inventory.cjs');
const {PILOT,ACTIONS}=require('../src/pkmsvv-legendary-raid-qa.js');
test('release package inventory covers the 27 native Raid bosses, 54 variants and every one of 378 real sheet paths',()=>{
 const inv=raidInventory();
 assert.equal(inv.bosses,27);assert.equal(inv.variants,54);assert.equal(inv.sheets.length,378);
 for(const dex of [1007,1008,...PILOT]){
  for(const shiny of [false,true])for(const a of ACTIONS){
   const file='game/assets/pokemon/'+dex+'/'+(shiny?'s/':'')+a+'.png';
   assert.equal(inv.sheets.filter(x=>x===file).length,1);
  }
 }
});
test('inventory tracks genuine roster changes but fails closed for duplicate identities and missing or duplicated actions',()=>{
 assert.equal(raidInventory([150],ACTIONS).sheets.length,14);
 assert.equal(raidInventory([150,384],ACTIONS).sheets.length,28);
 assert.throws(()=>raidInventory([150,150],ACTIONS),/Duplicate/);
 assert.throws(()=>raidInventory([99999],ACTIONS),/Invalid/);
 assert.throws(()=>raidInventory([150],ACTIONS.slice(0,6)),/seven/);
 assert.throws(()=>raidInventory([150],[...ACTIONS.slice(0,6),ACTIONS[0]]),/seven/);
});
