'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {render,profiles}=require('../scripts/install-december-moves-qa.cjs');
const base=require('../data/qa/december-skill-baseline.json');
function fixture(){
 const old=base.ids.map(id=>({id,type:'normal',kind:id==='rapid-spin'?'spin':id==='whirlpool'?'vortex':'melee'}));
 // Unit fixture tests the actual addDefs registrar with old catalogue identity.
 // Native compiled browser QA separately uses the genuine 176 definitions.
 const M={ALL:old.slice(),BY_ID:Object.fromEntries(old.map(d=>[d.id,d])),POOL:{normal:old.map(d=>d.id)},poolFor(mon){return [...new Set([...this.POOL.normal,...(mon.types||[]).flatMap(t=>this.POOL[t]||[])])];}};
 class Player{cast(m){this.nativeCasts=(this.nativeCasts||0)+1;return 'native';}}
 const G={Moves:M,Player,Game:{state:'playing',player:null},Coop:{active:false},I18n:{lang:'vi'}};
 // The registrar's four initial definitions all exist in the real baseline.
 // Give them their matching native kinds for this isolated test.
 for(const [id,kind] of [['earthquake','tremor'],['surf','wave']])M.BY_ID[id].kind=kind;
 const context=vm.createContext({G,Math,console});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-3ds-move-families.js'),'utf8'),context);
 return {G,M,context,old};
}
test('105 real declared profiles register only once, no changes to 176 old IDs',()=>{
 const {G,M,context,old}=fixture();vm.runInContext(render(),context);
 assert.equal(G.PKMSVVDecemberMovesQA.count,105);assert.equal(M.ALL.length,281);
 assert.equal(new Set(M.ALL.map(x=>x.id)).size,281);
 for(const o of old)assert.equal(M.BY_ID[o.id],o);
 for(const p of profiles.profiles){const d=M.BY_ID[p.id];assert.equal(d.name,p.name);assert.equal(d.kind,p.kind);assert.equal(d.cat,p.cat);for(const [k,v] of Object.entries(p.stats))assert.equal(d[k],v);assert.equal(d.maxLvl,5);assert.equal(d.ups.length,4);assert.ok(d.desc.length>10);G.I18n.lang='en';assert.equal(d.desc,p.en);G.I18n.lang='vi';}
 assert.throws(()=>vm.runInContext(render(),context),/baseline/);
});
test('owner restrictions and competitive/Co-op learning locks preserve old pool',()=>{
 const {G,M,context}=fixture();vm.runInContext(render(),context);
 for(const p of profiles.profiles){const dex=p.only?.[0]||19;
  assert.ok(M.poolFor({dex,types:[p.type]}).includes(p.id),p.id);
  if(p.only)assert.ok(!M.poolFor({dex:25,types:[p.type]}).includes(p.id));
  G.Coop.active=true;assert.ok(!M.poolFor({dex,types:[p.type]}).includes(p.id));G.Coop.active=false;
  G.PKMSVVArenaSolo={active:true};assert.ok(!M.poolFor({dex,types:[p.type]}).includes(p.id));G.PKMSVVArenaSolo.active=false;
 }
 assert.ok(M.poolFor({dex:25,types:['electric']}).includes('tackle'));
});

test('wave 4 preserves two-source provenance and explicitly marks additional effect parity unverified',()=>{
 const w=require('../data/qa/december-moves-wave4.json');
 assert.equal(w.profiles.length,25);assert.equal(w.effectParityVerified,false);assert.ok(w.corroboratedSource.bundleSha256!==w.source.bundleSha256);
 for(const p of w.profiles){assert.ok(p.pendingEffectFields.length);assert.ok(p.pendingEffectFields.every(k=>Object.hasOwn(p.stats,k)));}
});

test('all nine recoil rates charge once per cast, preserve native behavior, never kill and isolate modes',()=>{
 const {G,M,context}=fixture();vm.runInContext(render(),context);
 const api=G.PKMSVVDecemberMovesQA,p=new G.Player();G.Game.player=p;
 Object.assign(p,{hp:100,maxHp:100,dead:false,remote:false});
 const native=id=>({id,def:M.BY_ID[id]});
 assert.equal(Object.keys(api.recoilRates).length,9);
 for(const [id,rate] of Object.entries(api.recoilRates)){
  p.hp=100;const before=p.nativeCasts||0;
  assert.equal(p.cast(native(id)),'native');assert.equal(p.nativeCasts,before+1);
  assert.ok(Math.abs(p.hp-(100-Math.max(1,100*rate)))<1e-9,id);
  p.hp=1.25;p.cast(native(id));assert.equal(p.hp,1,id);
  p.cast(native(id));assert.equal(p.hp,1,id);
 }
 const m=native('steel-beam');
 for(const flag of ['Coop','Royale','EggRush','Arena','PKMSVVArenaPvp','PKMSVVArenaSolo','PKMSVVChampionArena','PKMSVVBerryRescue','PKMSVVLegendaryRaidCombatQA']){
  G[flag]={active:true};p.hp=100;p.cast(m);assert.equal(p.hp,100,flag);G[flag].active=false;
 }
 G.PKMSVVFossilExpedition={session:{}};p.cast(m);assert.equal(p.hp,100);G.PKMSVVFossilExpedition.session=null;
 G.Game.state='ui';p.cast(m);assert.equal(p.hp,100);G.Game.state='playing';
 p.remote=true;p.cast(m);assert.equal(p.hp,100);p.remote=false;
 const remote=new G.Player();Object.assign(remote,{hp:100,maxHp:100});remote.cast(m);assert.equal(remote.hp,100);
 p.dead=true;p.cast(m);assert.equal(p.hp,100);p.dead=false;
 p.cast(native('tackle'));p.cast({id:m.id,def:{id:m.id}});assert.equal(p.hp,100);
});
