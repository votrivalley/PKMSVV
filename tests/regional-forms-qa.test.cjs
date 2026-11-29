'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../data/qa/regional-forms-3ds-manifest.json'),{validateManifest}=require('../scripts/import-regional-forms-qa.cjs');
test('all 57 exact stable regional IDs, 55 verified Shiny definitions and 780 pinned sheets',()=>{
 assert.equal(validateManifest().size,57);
 const counts=Object.fromEntries(['alola','galar','hisui','paldea'].map(r=>[r,m.packs.filter(f=>f.region===r).length]));
 assert.deepEqual(counts,{alola:18,galar:19,hisui:16,paldea:4});
 assert.equal(m.packs.reduce((n,p)=>n+Object.keys(p.assets).length,0),780);
 assert.deepEqual(m.packs.filter(p=>!p.sprite.sh).map(p=>p.slug).sort(),['darumaka-galar','meowth-galar']);
 assert.equal(m.packs.find(p=>p.slug==='rattata-alola').id,500019);
 assert.equal(m.packs.filter(p=>p.baseDex===52).length,2);
 assert.equal(m.packs.filter(p=>p.baseDex===128).length,3);
});
test('reject duplicate/cross-species regional map, forged shiny or bad frame geometry',()=>{
 for(const mutate of [x=>{x.packs[1].id=x.packs[0].id;},x=>{x.packs[0].baseDex=20;},x=>{x.packs.find(p=>!p.sprite.sh).sprite.sh=1;},x=>{x.packs[0].sprite.a.Walk.r=1;}]){
  const clone=structuredClone(m);mutate(clone);assert.throws(()=>validateManifest(clone),/Regional forms/);
 }
});
