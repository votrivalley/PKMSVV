'use strict';
// The same native, authoritative roster drives both build info and all
// Web/Windows/Android package verification. No stale fixed sheet count.
const assert=require('node:assert/strict');
const {PILOT,ACTIONS}=require('../src/pkmsvv-legendary-raid-qa.js');
const expectedActions=['Attack','Charge','Faint','Hurt','Idle','Shoot','Walk'];
function raidInventory(roster=PILOT,actions=ACTIONS){
 assert.ok(Array.isArray(roster)&&roster.length>0,'Empty Raid roster');
 assert.ok(roster.every(d=>Number.isInteger(d)&&d>=1&&d<=1025),'Invalid national Raid identity');
 assert.equal(new Set(roster).size,roster.length,'Duplicate Raid identity');
 assert.deepEqual([...actions].sort(),expectedActions,'All seven native actions required');
 const sheets=roster.flatMap(dex=>[false,true].flatMap(shiny=>actions.map(action=>'game/assets/pokemon/'+dex+'/'+(shiny?'s/':'')+action+'.png')));
 assert.equal(sheets.length,roster.length*2*7);
 assert.equal(new Set(sheets).size,sheets.length,'Duplicate Raid sheet path');
 return {bosses:roster.length,variants:roster.length*2,sheets};
}
module.exports={raidInventory};
