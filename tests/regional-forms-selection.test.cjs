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
 const G={DB:{mode:'local',guest:false,save,commit:()=>true},Game:{state:'ui'},Coop:{active:false},PKMSVVQuickRegion:{active:true,selectedRegion:6},
  PKMSVVRegionalActorsQA:{resolve:i=>resolve(catalog,i),createPlayer:(i,perks)=>({identity:i,perks})},
  PKMSVVRegionalOwnershipQA:{FIELD:'regional',owned:r=>r||[]}};
 return {G,save,api:forGame(G)};
}
test('owned variant persists through repeated Explore and reload without replacing national partner',()=>{
 const {G,save,api}=fixture(),before=JSON.stringify(save);
 assert.deepEqual(api.select(id(a,true)),id(a,true));assert.deepEqual(api.current(),id(a,true));
 assert.deepEqual(api.take(save,null),id(a,true));assert.deepEqual(api.take(save,null),id(a,true));
 assert.deepEqual(api.create(id(a,true),{hp:5}),{identity:id(a,true),perks:{hp:5}});
 const stored=JSON.parse(JSON.stringify(save));G.DB.save=stored;
 assert.deepEqual(forGame(G).current(),id(a,true));
 assert.equal(stored.partner,25);assert.equal(stored.partnerShiny,false);
 assert.equal(api.clear(),true);assert.equal(api.current(),null);
 assert.equal(JSON.stringify(stored),before);
});
test('failed selection or clear never changes saved state',()=>{
 const {G,save,api}=fixture(),before=JSON.stringify(save);G.DB.commit=()=>false;
 assert.throws(()=>api.select(id(a)),/save failed/);assert.equal(JSON.stringify(save),before);
 G.DB.commit=()=>true;api.select(id(a));const after=JSON.stringify(save);G.DB.commit=()=>false;
 assert.throws(()=>api.clear(),/save failed/);assert.equal(JSON.stringify(save),after);
});
test('reject unavailable Shiny, unowned form, forged base, and live midrun selection',()=>{
 const {G,api}=fixture();
 assert.throws(()=>api.select(id(b,true)),/Unavailable/);
 assert.throws(()=>api.select(id(forms.find(f=>f.slug==='vulpix-alola'))),/not owned/);
 assert.throws(()=>api.select({...id(a),baseDex:25}),/Unavailable/);
 G.Game.state='playing';assert.throws(()=>api.select(id(a)),/menu/);
});
test('other modes retain saved Explore preference and refuse guest or changed partner',()=>{
 const {G,save,api}=fixture();
 api.select(id(a));assert.equal(api.take(save,{seed:1}),null);assert.deepEqual(api.current(),id(a));
 G.PKMSVVQuickRegion.active=false;assert.equal(api.take(save,null),null);
 G.PKMSVVQuickRegion.active=true;G.Coop.active=true;assert.equal(api.take(save,null),null);
 G.Coop.active=false;assert.deepEqual(api.take(save,null),id(a));
 save.partner=1;assert.equal(api.current(),null);
 api.select(id(a));G.DB.save={...save};assert.deepEqual(api.take(G.DB.save,null),id(a));
 G.DB.save={partner:25,regional:[]};assert.equal(api.current(),null);
 G.DB.guest=true;assert.throws(()=>api.select(id(a)),/local solo/);
});

test('regional team uses independent exact variant identities, shared capacity and transactional writes',()=>{
 const {G,save,api}=fixture();G.PKMSVVBoxHub={team:()=>['one','two','three','four']};
 let refreshed=0;G.PKMSVVMenuCleanQA={restorePartner:()=>refreshed++};
 const original=JSON.stringify(save.regional);
 api.select(id(b));assert.equal(refreshed,1);assert.deepEqual(api.current(),id(b));
 api.toggleTeam(id(b));api.toggleTeam(id(a,true));
 assert.deepEqual(api.team(),[id(b),id(a,true)]);
 assert.throws(()=>api.toggleTeam(id(a)),/full/);
 assert.throws(()=>api.toggleTeam(id(b,true)),/Unavailable/);
 assert.equal(JSON.stringify(save.regional),original);assert.equal(save.partner,25);
 const snapshot=JSON.stringify(save);G.DB.commit=()=>false;
 assert.throws(()=>api.toggleTeam(id(b)),/save failed/);assert.equal(JSON.stringify(save),snapshot);
 G.DB.commit=()=>true;G.DB.save=JSON.parse(snapshot);
 assert.deepEqual(forGame(G).team(),[id(b),id(a,true)]);
 assert.deepEqual(forGame(G).current(),id(b));
 assert.equal(api.toggleTeam(id(b)).added,false);api.clear();assert.equal(refreshed,2);
 assert.deepEqual(api.team(),[id(a,true)]);
});
test('menu selection can recover after old Arena result flag, while actual dispatch still excludes that mode',()=>{
 const {G,save,api}=fixture();G.Arena={active:true};api.select(id(a));assert.deepEqual(api.current(),id(a));
 assert.equal(api.take(save,null),null);G.Arena.active=false;assert.deepEqual(api.take(save,null),id(a));
 G.Coop.active=true;assert.throws(()=>api.select(id(b)),/menu/);
});
