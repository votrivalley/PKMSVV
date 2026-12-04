'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../data/qa/regional-forms-3ds-manifest.json');
const {resolve,forGame}=require('../src/pkmsvv-regional-actors-qa.js');
const catalog={previewOnly:true,forms:m.packs.map(f=>({...f,shiny:!!f.sprite.sh}))};
const identity=(f,shiny=false)=>({baseDex:f.baseDex,formId:f.id,shiny});
test('all 57 regional identities and 55 real Shiny identities resolve without national keys',()=>{
 let n=0;
 for(const f of catalog.forms){
  assert.equal(resolve(catalog,identity(f)),f);n++;
  if(f.shiny){assert.equal(resolve(catalog,identity(f,true)),f);n++;}
  else assert.throws(()=>resolve(catalog,identity(f,true)),/Unavailable/);
 }
 assert.equal(n,112);
});
test('reject forged base, visual/national alias, coercion, unknown id and disabled catalogue',()=>{
 const f=catalog.forms[0],i=identity(f);
 for(const bad of [{...i,baseDex:i.baseDex+1},{...i,formId:i.baseDex},{...i,formId:999999},
  {...i,baseDex:String(i.baseDex)},{...i,shiny:1},{...i,shiny:undefined}])assert.throws(()=>resolve(catalog,bad),/regional identity/);
 assert.throws(()=>resolve({...catalog,previewOnly:false},i),/Invalid/);
 const G={PKMSVV_REGIONAL_FORMS_QA:catalog,DEX_BY:{[f.baseDex]:{}},SPRITE_META:{[f.id]:f.sprite},Sprites:{hasShiny:()=>false}};
 const a=forGame(G);assert.equal(a.resolve(i),f);
 assert.throws(()=>a.resolve(identity(f,true)),/unavailable/);
 G.DEX_BY[f.id]={};assert.throws(()=>a.resolve(i),/collision/);
});

test('regional default ability is form-specific and never borrowed from the saved national partner',()=>{
 const f={...catalog.forms.find(f=>f.slug==='meowth-galar'),abilities:['pickup','tough-claws','unnerve']};
 const G={PKMSVV_REGIONAL_FORMS_QA:{previewOnly:true,forms:[f]},DEX_BY:{[f.baseDex]:{name:'Meowth'}},SPRITE_META:{[f.id]:f.sprite},Sprites:{hasShiny:()=>false},ABIL:{pickup:['Pickup']},
  Player:class{constructor(mon,perks,shiny){this.dex=mon.dex;this.mon=mon;this.shiny=shiny;this.anim={dex:mon.dex,shiny};}setAbility(id){this.abilId=id;}}};
 const a=forGame(G);assert.equal(a.name(f),'Meowth Galar');assert.equal(a.defaultAbility(f),'pickup');
 assert.equal(a.createPlayer(identity(f)).abilId,'pickup');delete G.ABIL.pickup;assert.equal(a.defaultAbility(f),'');assert.equal(a.createPlayer(identity(f)).abilId,undefined);
});

test('regional English names use canonical region adjectives without changing Vietnamese names or IDs',()=>{
 const G={PKMSVV_REGIONAL_FORMS_QA:catalog,DEX_BY:{},I18n:{lang:'en'}};
 for(const f of catalog.forms)G.DEX_BY[f.baseDex]={name:f.mon.name};
 const a=forGame(G),prefix={alola:'Alolan',galar:'Galarian',hisui:'Hisuian',paldea:'Paldean'};
 for(const f of catalog.forms){assert.ok(a.name(f).startsWith(prefix[f.region]+' '));assert.doesNotMatch(a.name(f),/[ăâđêôơư]/u);}
 const f=catalog.forms.find(f=>f.slug==='vulpix-alola');
 G.DEX_BY[f.baseDex]={name:'Vulpix'};assert.equal(a.name(f),'Alolan Vulpix');
 G.I18n.lang='vi';assert.equal(a.name(f),'Vulpix Alola');assert.equal(f.id,500037);
});
