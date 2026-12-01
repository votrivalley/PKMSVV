'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-engine-p0.js'),'utf8');
function setup(saved={}){
 const player={},ally={},enemy={};const G={Settings:{get:k=>saved[k],set:(k,v)=>saved[k]=JSON.parse(JSON.stringify(v))},Game:{player},Coop:{active:true}};
 vm.runInNewContext(source,{G});return {G,player,ally,enemy,api:G.PKMSVVEngineP0,saved};
}
test('settings are independent, finite, persistent and hostile opacity has a floor',()=>{
 const x=setup(),p=x.api;
 assert.equal(p.set('self',20),20);assert.equal(p.set('ally',35),35);assert.equal(p.set('enemy',0),25);
 assert.equal(p.projectileAlpha({owner:x.player,friendly:true}),.2);
 assert.equal(p.projectileAlpha({owner:x.ally,friendly:true}),.35);
 assert.equal(p.projectileAlpha({owner:x.enemy,friendly:false}),.25);
 assert.equal(p.projectileAlpha({friendly:true}),1);
 assert.equal(p.projectileAlpha({}),1);
 assert.equal(setup(x.saved).api.opacity('ally'),.35);
 assert.equal(p.set('enemy',NaN),100);assert.equal(p.set('other',0),false);
 p.reset();assert.equal(p.opacity('self'),1);
});
test('competition and unknown/solo external owners never fade ambiguously',()=>{
 const x=setup(),p=x.api;p.set('self',0);p.set('ally',0);p.set('enemy',25);
 x.G.Coop.active=false;assert.equal(p.projectileAlpha({owner:x.ally,friendly:true}),1);
 x.G.Royale={active:true};assert.equal(p.projectileAlpha({owner:x.player,friendly:true}),1);assert.equal(p.projectileAlpha({friendly:false}),1);
});
test('bad stored values recover without mutating player saves',()=>{
 const x=setup({pkmsvvAttackOpacityV1:{self:'0',ally:300,enemy:-20}});
 assert.equal(x.api.opacity('self'),1);assert.equal(x.api.opacity('ally'),1);assert.equal(x.api.opacity('enemy'),.25);
 assert.equal(x.G.DB,undefined);
});

test('scoped cosmetic emission keeps role through nesting and restores after throw',()=>{
 const {G,api,player,ally}=setup();api.set('self',0);api.set('ally',35);api.set('enemy',25);
 assert.equal(api.activeRole,null);
 api.withOwner(player,()=>{
  assert.equal(api.activeRole,'self');assert.equal(api.visualAlpha(api.activeRole),0);
  assert.throws(()=>api.withProjectile({friendly:false},()=>{assert.equal(api.activeRole,'enemy');throw Error('fixture');}),/fixture/);
  assert.equal(api.activeRole,'self');
  api.withOwner(ally,()=>assert.equal(api.activeRole,'ally'));
 });
 assert.equal(api.activeRole,null);assert.equal(api.fieldAlpha({owner:player}),0);assert.equal(api.fieldAlpha({owner:ally}),.35);assert.equal(api.fieldAlpha({}),1);
 G.PKMSVVChampionArena={active:true};assert.equal(api.visualAlpha('self'),1);assert.equal(api.fieldAlpha({owner:player}),1);
});

test('temporary Mega types never expand the base learnset, regional identity and genuine evolution remain intact',()=>{
 const {api}=setup();
 const base={dex:6,types:['fire','flying']},changed={dex:6,types:['fire','dragon']};
 const p={dex:6,mon:changed,_megaActive:true,_megaPhase3Backup:{dex:6,mon:base}};
 assert.equal(api.learnsetMon(p),base);
 p.dex=7;p.mon={dex:7,types:['water']};assert.equal(api.learnsetMon(p),p.mon);
 p._megaActive=false;p.regionalIdentity={formId:999};assert.equal(api.learnsetMon(p),p.mon);
});
test('weather ability starts on every accepted Mega activation; unknown abilities, guests and competition are excluded',()=>{
 const {G,api,player}=setup(),calls=[],packets=[];
 G.Game.state='playing';G.Coop.active=false;G.Weather={force:(k,t)=>calls.push([k,t])};
 Object.assign(player,{dex:248,_megaActive:true});
 const f={dex:248,ability:'Sand Stream'};
 assert.equal(api.beginMegaWeather(player,f),true);
 player._megaActive=false;assert.equal(api.beginMegaWeather(player,f),false);
 player._megaActive=true;assert.equal(api.beginMegaWeather(player,f),true);
 assert.deepEqual(calls,[['sand',30],['sand',30]]);
 assert.equal(api.beginMegaWeather(player,{dex:248,ability:'Delta Stream'}),false);
 G.Coop.active=true;assert.equal(api.beginMegaWeather(player,f),false);
 G.Coop.isHost=true;G.Coop.broadcast=e=>packets.push(Array.from(e));assert.equal(api.beginMegaWeather(player,f),true);
 assert.deepEqual(packets,[['wx','sand',30]]);
 G.Royale={active:true};assert.equal(api.beginMegaWeather(player,f),false);
 assert.equal(calls.length,3);
});
