'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-signature-plus-qa.js'),'utf8');
function setup(mutator){
 const owners={'plasma-fists':[807],'seed-flare':[492],judgment:[493],'shadow-force':[487],'dragon-ascent':[384],'sunsteel-strike':[791],'sacred-fire':[244,250],'diamond-storm':[719],'doom-desire':[385],'glacial-lance':[898],'thousand-arrows':[718],'blue-flare':[643],aeroblast:[249],'moongeist-beam':[792],psystrike:[150],'origin-pulse':[382],'roar-of-time':[483],'photon-geyser':[800],'dynamax-cannon':[890],'behemoth-blade':[888],'secret-sword':[647],'malignant-chain':[1025],'relic-song':[648],'dark-void':[491],glaciate:[646],'precipice-blades':[383]};
 const defs=Object.fromEntries(Object.entries(owners).map(([id,only])=>[id,{id,only,pkmsvv3dsNative:true,name:id,cat:'special',kind:'nova',dmg:12,cd:1,count:8,maxLvl:5}]));
 for(const id of ['tackle','geomancy','volt-tackle'])defs[id]={id,name:id,dmg:8,cat:id==='geomancy'?'status':'physical',maxLvl:5,only:id==='geomancy'?[716]:id==='volt-tackle'?[25]:undefined};
 let native=0;
 const p={mon:{dex:150},moves:[],statsTaken:{atk:1}},G={Moves:{BY_ID:defs,EVO:{tackle:['Derribo','hp']},evoInfo:()=>({native:true}),evolve:()=>{native++;return true;}},Game:{state:'levelup',player:p},PKMSVVQuickRegion:{active:true},Coop:{active:false}};
 mutator?.(G,defs);
 vm.runInNewContext(source,{G});
 const instance=(id,lvl=5)=>({...defs[id],def:defs[id],lvl,t:0});
 return {G,p,api:G.PKMSVVSignaturePlusQA,instance,defs,native:()=>native};
}
test('all 26 exact signature definitions, one upgrade, no mutation of base definitions, cooldown, geometry or saved IDs',()=>{
 const {G,p,api,instance,defs}=setup();assert.equal(Object.keys(api.OWNERS).length,26);
 for(const id of Object.keys(api.OWNERS)){
  const m=instance(id);p.mon.dex=defs[id].only[0];p.moves=[m];p.statsTaken={atk:1};
  const old={...m};assert.equal(G.Moves.evoInfo(m,{}).ready,true);assert.equal(G.Moves.evolve(m),true);
  assert.equal(m.id,id);assert.equal(m.dmg,old.dmg*1.7);assert.equal(m.cd,old.cd);assert.equal(m.count,old.count);
  assert.equal(m.def.dmg,old.dmg);assert.equal(m.evolved,true);assert.equal(m.pkmsvvSignaturePlus,true);
  assert.equal(G.Moves.evoInfo(m,{}),null);assert.equal(G.Moves.evolve(m),false);
 }
});
test('requires actual MAX, actual player-owned move, correct species and real attack card',()=>{
 const {G,p,instance,api}=setup();
 let m=instance('psystrike',4);p.moves=[m];assert.equal(G.Moves.evolve(m),false);
 m=instance('psystrike');p.moves=[m];p.statsTaken={};assert.equal(G.Moves.evoInfo(m,{atk:1}).ready,false);assert.equal(G.Moves.evolve(m),false);
 p.statsTaken.atk=1;p.mon.dex=25;assert.equal(G.Moves.evoInfo(m,p.statsTaken),null);assert.equal(G.Moves.evolve(m),false);
 p.mon.dex=150;p.moves=[];assert.equal(G.Moves.evolve(m),false);
 assert.ok(api.project(m).dmg===m.dmg*1.7);assert.equal(m.evolved,undefined);
});
test('new evolutions stay out of networked, competitive, paused-final and excluded modes',()=>{
 const {G,p,instance}=setup();const m=instance('psystrike');p.moves=[m];
 G.Coop.active=true;assert.equal(G.Moves.evolve(m),false);G.Coop.active=false;
 G.PKMSVVArenaSolo={active:true,stage:'fight'};assert.equal(G.Moves.evolve(m),false);
 G.PKMSVVArenaSolo.stage='prep';assert.equal(G.Moves.evoInfo(m,p.statsTaken).ready,true);
 G.PKMSVVArenaSolo.active=false;G.PKMSVVChampionArena={active:true,stage:'fight'};assert.equal(G.Moves.evolve(m),false);
 G.PKMSVVChampionArena.stage='prep';assert.equal(G.Moves.evoInfo(m,p.statsTaken).ready,true);
 G.PKMSVVChampionArena.active=false;G.Judgment={active:true};assert.equal(G.Moves.evolve(m),false);
 G.Judgment.active=false;p.dead=true;assert.equal(G.Moves.evolve(m),false);
 p.dead=false;G.Game.state='ui';assert.equal(G.Moves.evolve(m),false);
});
test('ordinary evolution path and non-damaging Geomancy are not replaced',()=>{
 const {G,api,instance,native}=setup();
 assert.equal(api.preview(instance('geomancy'),{atk:1}),null);
 assert.equal(api.preview(instance('volt-tackle'),{atk:1}),null);
 assert.equal(G.Moves.evoInfo(instance('tackle'),{}).native,true);assert.equal(G.Moves.evolve(instance('tackle')),true);assert.equal(native(),1);
 assert.equal(api.isEvolutionCard({type:'evo',key:'evo:psystrike'}),true);assert.equal(api.isEvolutionCard({type:'up',key:'evo:psystrike'}),false);
});

test('source mismatch disables only Signature+; legacy API stays intact',()=>{
 const {G,p,api,instance,native}=setup((G,defs)=>{defs.psystrike.only=[25];});
 assert.equal(api.validation.ok,false);assert.equal(api.validation.errors[0].id,'psystrike');
 const m=instance('psystrike');p.moves=[m];assert.equal(api.preview(m,{atk:1}),null);
 assert.equal(api.evolve(m),false);assert.equal(api.project(m),null);
 assert.equal(api.isEvolutionCard({type:'evo',key:'evo:psystrike'}),false);
 assert.equal(G.Moves.evoInfo(instance('tackle'),{}).native,true);
 assert.equal(G.Moves.evolve(instance('tackle')),true);assert.equal(native(),1);
});
test('existing upstream evolution is never overridden',()=>{
 const {G,api,instance,native}=setup(G=>{G.Moves.EVO.psystrike=['Psystrike +','atk'];});
 assert.equal(api.validation.ok,false);assert.equal(api.validation.errors[0].actual.existingEvolution[0],'Psystrike +');
 assert.equal(api.evolve(instance('psystrike')),false);
 assert.equal(G.Moves.evolve(instance('psystrike')),true);assert.equal(native(),1);
});
