'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),api=require('../src/pkmsvv-winter-calendar.js');
const {START,END,KEY,unlocked,reward,award,receipts}=api,D=86400000;
const id=n=>n.toString(16).padStart(32,'0'),save=()=>({coins:0,tickets:{t1:0,t10:2}});
test('UTC window, daily unlocks and Dec 31 catch-up',()=>{
 assert.equal(END,Date.UTC(2026,11,31,17));
 assert.equal(unlocked(START-1),0);assert.equal(unlocked(START),1);
 for(let d=1;d<=24;d++)assert.equal(unlocked(START+(d-1)*D),d);
 assert.equal(unlocked(END-1),24);assert.equal(unlocked(END),0);
 const s=save();assert.equal(award(s,2,START,id(1)),false);assert.deepEqual(s,save());
 assert.equal(award(s,1,END,id(1)),false);assert.equal(award(s,0,START,id(1)),false);
 assert.equal(award(s,24,START+23*D,id(24)).tickets,3);
});
test('Claim all 24 days once, catch-up out of order, keep old receipts and never regrant',()=>{
 const s=save();for(let d=24;d>=1;d--)assert.ok(award(s,d,END-1,id(d)).ok);
 assert.equal(Object.keys(s[KEY]).length,24);assert.equal(s.coins,3550);assert.deepEqual(s.tickets,{t1:8,t10:2});
 const before=JSON.stringify(s);for(let d=1;d<=24;d++)assert.equal(award(s,d,END-1,id(d+24)),false);
 assert.equal(JSON.stringify(s),before);assert.equal(reward(25),null);
});
test('Malformed receipts, repeated receipt identity and invalid wallet fail closed',()=>{
 const s=save();assert.ok(award(s,1,START,id(1)));
 assert.equal(award(s,2,START+D,id(1)),false);
 for(const raw of [null,[],{25:id(1)},{1:'bad'},{1:id(1),2:id(1)}]){
  assert.equal(receipts(raw),null);s[KEY]=raw;const before=JSON.stringify(s);assert.equal(award(s,2,START+D,id(2)),false);assert.equal(JSON.stringify(s),before);
 }
 const bad=save();bad.coins=Number.MAX_SAFE_INTEGER;assert.equal(award(bad,1,START,id(1)),false);
});
