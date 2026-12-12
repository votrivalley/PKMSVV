'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const lab=require('../src/pkmsvv-coop-lab-core.cjs'),P=require('../src/pkmsvv-pippi.js');
const key='gold_pippi_statue';
test('9999 coin purchase auto equips; storage preserves ownership; old owners migrate without spending',()=>{
 const save={pkmsvvCoopLab:{machineUnlocked:true,coopCoins:9999}};
 const before=JSON.stringify(save);
 assert.equal(lab.buy(save,key,()=>false).reason,'save');assert.equal(JSON.stringify(save),before);
 assert.equal(lab.buy(save,key,()=>true).ok,true);
 assert.equal(save.pkmsvvCoopLab.coopCoins,0);
 assert.equal(save.pkmsvvCoopLab.equippedDecorBySlot.trophy,key);
 assert.equal(P.goldenStatue(save),true);
 assert.equal(lab.buy(save,key,()=>true).reason,'owned');
 assert.equal(lab.equip(save,'trophy',null,()=>true).ok,true);
 const reloaded=JSON.parse(JSON.stringify(save));
 assert.equal(lab.normal(reloaded).equippedDecorBySlot.trophy,null);assert.equal(P.goldenStatue(reloaded),true);
 assert.equal(lab.normal({pkmsvvCoopLab:{ownedDecor:{[key]:true}}}).equippedDecorBySlot.trophy,key);
 assert.equal(P.goldenStatue({pkmsvvCoopLab:{ownedDecor:{[key]:false}}}),false);
});
test('heal/attack bonus scales only Pippi effect; base behavior unchanged',()=>{
 const a={maxHp:1000,hp:100},b={...a};
 P.heal(a,4,1);P.heal(b,4,1,1.2);assert.ok(Math.abs((b.hp-100)/(a.hp-100)-1.2)<1e-10);
 const pa={atkMul:2},pb={atkMul:2},ra={},rb={};
 P.buff(pa,ra,0,4,1);P.buff(pb,rb,0,4,1,1.2);assert.ok(Math.abs((pb.atkMul/2-1)/(pa.atkMul/2-1)-1.2)<1e-10);
 P.endEffects({...ra,slowed:[]},9);P.endEffects({...rb,slowed:[]},9);assert.ok(Math.abs(pa.atkMul-2)<1e-10&&Math.abs(pb.atkMul-2)<1e-10);
});
test('golden asset hash, dimensions and six frame GIF; source preserves independent rug hotspot',()=>{
 const bytes=fs.readFileSync(path.join(__dirname,'../assets/coop-lab/decor/gold_pippi_statue.gif'));
 assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'73b1f5987137b04bbf319a8c4bb6a852d318e7ef');
 assert.equal(bytes.subarray(0,6).toString(),'GIF89a');assert.equal(bytes.readUInt16LE(6),48);assert.equal(bytes.readUInt16LE(8),53);
 assert.equal(bytes.length,7755);
 const ui=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-wiki.js'),'utf8');
 assert.match(ui,/if\(slot==='gold_rug'\)/);assert.match(ui,/renderGoldPippi\(stage\)/);assert.match(ui,/construction\('gold_rug'\)/);
 assert.equal(lab.config.trophy.cousinChance,.18);assert.equal(lab.config.trophy.effectMultiplier,1.2);assert.equal(lab.config.trophy.cooldownMultiplier,.9);
});

test('ownership activates Call Cousin at exactly 18% without training; PvP and fake hits remain blocked',()=>{
 const save={pkmsvvCoopLab:{ownedDecor:{[key]:true},equippedDecorBySlot:{trophy:null}}};
 const player={hp:50,maxHp:100,x:0,y:0,dead:false},enemy={x:10,y:0,applyStun(t){this.stun=t;}};
 const G={DB:{save},Game:{state:'playing',player,st:{time:10}},PKMSVVQuickRegion:{active:true},EnemyMgr:{all:()=>[enemy]}};
 const run=P.newRun(player,10);
 const missed=P.rollCousinOnHit(G,run,player,60,50,()=>.18);
 assert.equal(missed.triggered,false);assert.equal(missed.chance,.18);
 const hit=P.rollCousinOnHit(G,run,player,60,50,()=>.179999);
 assert.equal(hit.triggered,true);assert.equal(hit.chance,.18);assert.equal(hit.affected,1);
 assert.ok(Math.abs(enemy.stun-1.32)<1e-10);assert.ok(Math.abs(enemy.pkmsvvPippiCousinImmuneUntil-16.3)<1e-10);
 assert.equal(P.rollCousinOnHit(G,run,player,50,50,()=>0).triggered,false);
 G.PKMSVVArenaPvp={active:true};assert.equal(P.rollCousinOnHit(G,run,player,60,50,()=>0).triggered,false);
 assert.equal(P.cousinChance(3),.15);
});

test('real LAN adapter exposes trophy-only transactions, and uses rollback-safe core',()=>{
 const vm=require('node:vm'),{render}=require('../scripts/render-research-economy.cjs');
 const G={},window={G};vm.runInNewContext(render(),{window,G});
 const api=G.PKMSVVGoldenPippiEconomy;
 assert.equal(api.item.price,9999);assert.equal(Object.isFrozen(api),true);
 const s={pkmsvvCoopLab:{machineUnlocked:true,coopCoins:10000}};
 const before=JSON.stringify(s);assert.equal(api.buy(s,()=>false).ok,false);assert.equal(JSON.stringify(s),before);
 assert.equal(api.buy(s,()=>true).ok,true);assert.equal(s.pkmsvvCoopLab.coopCoins,1);
 assert.equal(api.equip(s,false,()=>true).ok,true);assert.equal(s.pkmsvvCoopLab.equippedDecorBySlot.trophy,null);
 assert.equal(api.equip(s,true,()=>true).ok,true);assert.equal(s.pkmsvvCoopLab.equippedDecorBySlot.trophy,key);
 assert.equal(api.buy(s,()=>true).reason,'owned');
 assert.equal(Object.hasOwn(api,'settle'),false);assert.equal(Object.hasOwn(api,'exchange'),false);
});

test('room button carries gold furniture identity and overrides noninteractive legacy furniture rules',()=>{
 const ui=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-wiki.js'),'utf8');
 assert.match(ui,/node\.dataset\.furniture='gold_pippi_statue'/);
 assert.match(ui,/node\.style\.setProperty\('pointer-events',inBuild\?'none':'auto','important'\)/);
 assert.match(ui,/node\.style\.setProperty\('z-index','5','important'\)/);
});
