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
