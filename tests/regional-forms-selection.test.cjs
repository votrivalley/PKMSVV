'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {forGame}=require('../src/pkmsvv-regional-selection-qa.js');
const manifest=require('../data/qa/regional-forms-3ds-manifest.json');
const {resolve}=require('../src/pkmsvv-regional-actors-qa.js');
const forms=manifest.packs.map(f=>({...f,shiny:!!f.sprite.sh})),catalog={previewOnly:true,forms};
const a=forms.find(f=>f.slug==='rattata-alola'),b=forms.find(f=>f.slug==='meowth-galar');
const id=(f,shiny=false)=>({baseDex:f.baseDex,formId:f.id,shiny});
function fixture(){
 const save={partner:25,partnerShiny:false,regional:[{formId:a.id,normal:true,shiny:true},{formId:b.id,normal:true,shiny:false}]};
 const G={DB:{mode:'local',guest:false,save},Game:{state:'ui'},Coop:{active:false},PKMSVVQuickRegion:{active:true,selectedRegion:6},
  PKMSVVRegionalActorsQA:{resolve:i=>resolve(catalog,i),createPlayer:(i,perks)=>({identity:i,perks})},
  PKMSVVRegionalOwnershipQA:{FIELD:'regional',owned:r=>r||[]}};
 return {G,save,api:forGame(G)};
}
test('owned exact variant selects once without mutating canonical save',()=>{
 const {G,save,api}=fixture(),before=JSON.stringify(save);
 assert.deepEqual(api.select(id(a,true)),id(a,true));assert.deepEqual(api.current(),id(a,true));
 assert.deepEqual(api.take(save,null),id(a,true));assert.equal(api.current(),null);assert.equal(api.take(save,null),null);
 assert.deepEqual(api.create(id(a,true),{hp:5}),{identity:id(a,true),perks:{hp:5}});
 assert.equal(JSON.stringify(save),before);
});
test('reject unavailable Shiny, unowned form, forged base, and live midrun selection',()=>{
 const {G,api}=fixture();
 assert.throws(()=>api.select(id(b,true)),/Unavailable/);
 assert.throws(()=>api.select(id(forms.find(f=>f.slug==='vulpix-alola'))),/not owned/);
 assert.throws(()=>api.select({...id(a),baseDex:25}),/Unavailable/);
 G.Game.state='playing';assert.throws(()=>api.select(id(a)),/menu/);
});
test('other modes, guest, no region, changed partner and changed profile cannot inherit selection',()=>{
 const {G,save,api}=fixture();
 api.select(id(a));assert.equal(api.take(save,{seed:1}),null);assert.equal(api.current(),null);
 api.select(id(a));G.PKMSVVQuickRegion.active=false;assert.equal(api.take(save,null),null);
 G.PKMSVVQuickRegion.active=true;api.select(id(a));G.Coop.active=true;assert.equal(api.take(save,null),null);
 G.Coop.active=false;api.select(id(a));save.partner=1;assert.equal(api.current(),null);
 api.select(id(a));G.DB.save={...save};assert.equal(api.take(G.DB.save,null),null);
 G.DB.guest=true;assert.throws(()=>api.select(id(a)),/local solo/);
});
