'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {REGION,POLICY,eligible,rarityAt,choose}=require('../src/pkmsvv-regional-encounters-qa.js');
const manifest=require('../data/qa/regional-forms-3ds-manifest.json');
const forms=manifest.packs.map(f=>({...f,shiny:!!f.sprite.sh}));
const seq=(...xs)=>()=>xs.shift();
test('regional pool has no cross-region leaks and exactly 57 forms by minute 15',()=>{
 const counts=[6,7,8].map(r=>eligible(forms,r,900).length);
 assert.deepEqual(counts,[18,35,4]);
 assert.equal(new Set([6,7,8].flatMap(r=>eligible(forms,r,900)).map(f=>f.id)).size,57);
 for(const r of [0,1,2,3,4,5,9])assert.deepEqual(eligible(forms,r,900),[]);
 for(const t of [0,119,1791,NaN,Infinity])assert.deepEqual(eligible(forms,6,t),[]);
});
test('rarity ramp admits every form but not before its tier',()=>{
 for(const [t,max] of [[120,2],[299,2],[300,3],[599,3],[600,4],[899,4],[900,5]]){
  assert.equal(rarityAt(t),max);
  for(const r of [6,7,8])assert(eligible(forms,r,t).every(f=>f.mon.rarity<=max));
 }
 assert.equal(eligible(forms,7,899).some(f=>f.slug==='articuno-galar'),false);
 assert.equal(eligible(forms,7,900).some(f=>f.slug==='articuno-galar'),true);
});
test('normal/Shiny prioritizes unowned exact variants, no missing art or duplicate identity',()=>{
 const all=eligible(forms,6,120),records=all.slice(0,-1).map(f=>({formId:f.id,normal:true,shiny:false}));
 assert.deepEqual(choose(forms,6,120,records,seq(.99,0)),{baseDex:all.at(-1).baseDex,formId:all.at(-1).id,shiny:false});
 const shinyPool=eligible(forms,7,900).filter(f=>f.shiny);
 for(let i=0;i<shinyPool.length;i++){
  const o=choose(forms,7,900,[],seq(0,(i+.5)/shinyPool.length));
  assert.equal(o.formId,shinyPool[i].id);assert.equal(o.shiny,true);
 }
 const missing=forms.find(f=>f.slug==='meowth-galar');
 assert.deepEqual(choose([missing],7,120,[],seq(0,0)),{baseDex:missing.baseDex,formId:missing.id,shiny:false});
 assert.equal(choose(forms,0,900,[],seq(0,0)),null);
 assert.throws(()=>choose(forms,6,120,[],seq(1,0)),/invalid shiny roll/);
 assert.throws(()=>choose(forms,6,120,[],seq(.99,1)),/invalid random sample/);
});
test('bounded provisional cadence and chance',()=>{
 assert.equal(POLICY.first,120);assert.equal(POLICY.interval,90);assert.equal(POLICY.maxPerRun,12);
 assert.equal(POLICY.shinyChance,1/64);assert.equal(POLICY.backoff,8);
});
