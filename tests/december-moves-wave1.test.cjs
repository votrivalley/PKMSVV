'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {render,profiles,patchCombatSource}=require('../scripts/install-december-moves-qa.cjs');
const base=require('../data/qa/december-skill-baseline.json');
function fixture(){
 const old=base.ids.map(id=>({id,type:'normal',kind:id==='rapid-spin'?'spin':id==='whirlpool'?'vortex':'melee'}));
 // Unit fixture tests the actual addDefs registrar with old catalogue identity.
 // Native compiled browser QA separately uses the genuine 176 definitions.
 const M={ALL:old.slice(),BY_ID:Object.fromEntries(old.map(d=>[d.id,d])),POOL:{normal:old.map(d=>d.id)},poolFor(mon){return [...new Set([...this.POOL.normal,...(mon.types||[]).flatMap(t=>this.POOL[t]||[])])];}};
 class Player{cast(m){this.nativeCasts=(this.nativeCasts||0)+1;return 'native';}atkFor(m){return 10;}}
 const G={Moves:M,Player,Game:{state:'playing',player:null,st:{time:0}},Coop:{active:false},I18n:{lang:'vi'}};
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

test('eight dynamic moves preserve native ATK, snapshot HP, cap independent cast chains and reset safely',()=>{
 const {G,M,context}=fixture();vm.runInContext(render(),context);
 const p=new G.Player();G.Game.player=p;Object.assign(p,{hp:100,maxHp:100,dead:false,dex:979});
 const m=id=>({id,def:M.BY_ID[id],cd:M.BY_ID[id].cd});
 const equal=(v,e)=>assert.ok(Math.abs(v-e)<1e-9,JSON.stringify({v,e}));
 for(const [id,vals] of [['eruption',[10,7.5,5.5]],['reversal',[10,17.5,23.5]]]){
  const a=m(id);equal(p.atkFor(a),10);
  for(let i=0;i<3;i++){p.hp=[100,50,10][i];p.cast(a);equal(p.atkFor(a),vals[i]);p.hp=100;equal(p.atkFor(a),vals[i]);}
 }
 p.hp=100;
 for(const [id,rate,cap] of [['assurance',.25,4],['drill-peck',.25,4],['ice-ball',.35,4],['rage-fist',.25,6],['steel-roller',.25,4]]){
  const a=m(id),b=m(id),old=m('tackle');G.Game.st.time=10;
  for(let n=0;n<cap+3;n++){G.Game.st.time+=1;p.cast(a);equal(p.atkFor(a),10*(1+rate*Math.min(n,cap)));equal(p.atkFor(a),10*(1+rate*Math.min(n,cap)));equal(p.atkFor(old),10);p.cast(old);}
  p.cast(b);equal(p.atkFor(b),10);G.Game.st.time+=10;p.cast(a);equal(p.atkFor(a),10);
  p.cast(a);equal(p.atkFor(a),10*(1+rate));G.Game.st.time=0;p.cast(a);equal(p.atkFor(a),10);
 }
 const aqua=m('aqua-jet');for(const [i,v] of [1,1,2,1,1,2].entries()){G.Game.st.time=i;p.cast(aqua);equal(p.atkFor(aqua),v*10);}
 G.Game.st.time=30;p.cast(aqua);equal(p.atkFor(aqua),10);p.cast(aqua);p.cast(aqua);equal(p.atkFor(aqua),20);
 G.Coop.active=true;equal(p.atkFor(aqua),10);G.Coop.active=false;
 p.remote=true;equal(p.atkFor(aqua),10);p.remote=false;p.dead=true;equal(p.atkFor(aqua),10);p.dead=false;
 const rage=m('rage-fist');p.dex=25;p.cast(rage);p.cast(rage);equal(p.atkFor(rage),10);
 const clone={...aqua,def:{id:'aqua-jet'}};p.cast(clone);equal(p.atkFor(clone),10);
 assert.equal(JSON.stringify(M.BY_ID['aqua-jet'].dmg),JSON.stringify(15));
});

test('December finishing helpers: strict half HP, bounded wake, additive crit, recovery lifetime',()=>{
 const {G,M,context}=fixture();vm.runInContext(render(),context);
 const p=new G.Player(),api=G.PKMSVVDecemberMovesQA;G.Game.player=p;
 Object.assign(p,{hp:100,maxHp:100,dead:false,dex:1001,x:0,y:0,aim:0,critChance:.2});
 const m=id=>({...M.BY_ID[id],id,def:M.BY_ID[id]});
 const r=m('ruination'),shot={src:r,owner:p,friendly:true};
 for(const [hp,expected] of [[51,1],[50,1],[49,2]])assert.equal(api.finisher(p,shot,{hp,maxHp:100}),expected);
 assert.equal(api.finisher(p,{...shot,ghost:true},{hp:1,maxHp:100}),1);
 G.Projectiles={spawn:q=>q};const claw=m('shadow-claw');p.dex=25;
 const w=api.spawnWake(p,claw);assert.equal(w.pkmsvvDecemberWake,true);assert.equal(w.src,claw);assert.ok(Math.abs(w.dmg-claw.dmg*10*.7)<1e-9);assert.equal(w.life,.5);assert.equal(w.vx,320);
 assert.equal(api.bonusCrit(p,claw,()=>.3124),true);assert.equal(api.bonusCrit(p,claw,()=>.3125),false);assert.equal(api.bonusCrit(p,m('tackle'),()=>0),false);
 for(const [id,extra] of [['cross-chop',.3],['cross-poison',.25],['dragon-rush',.25]]){assert.equal(api.bonusCrit(p,m(id),()=>extra/.8-.001),true,id);assert.equal(api.bonusCrit(p,m(id),()=>extra/.8+.001),false,id);}
 assert.equal(p.critChance,.2);assert.equal(api.spawnWake(p,m('kowtow-cleave')),null);
 const hydro=m('hydro-cannon');G.Game.st.time=10;assert.equal(api.afterCharge(p,hydro),true);assert.ok(Math.abs(api.recoveryRemaining(p)-1.2)<1e-9);
 G.Game.st.time=10.6;assert.ok(Math.abs(api.recoveryRemaining(p)-.6)<1e-9);G.Game.st.time=11.2;assert.equal(api.recoveryRemaining(p),0);
 G.Coop.active=true;assert.equal(api.afterCharge(p,hydro),false);assert.equal(api.spawnWake(p,claw),null);
});

test('December compile anchors work with both native and Engine P0 wrapped run, and fail closed',()=>{
 const source=String.raw`G.Combat=(()=>{
  function tickMove(dt, pl, m, now) {
    m.t -= dt;
    if(m.t>0)return;
    run(pl,m);
  }
  function run(pl, m) {
    switch(m.kind){
      case 'melee':      melee(pl, m); break;
    }
  }
  function hit(pl,e,dmg,col,dx,dy,knock,m){
    const crit = isCrit(pl);
  }
  function resolve(pl,p,e){
        const crit = isCrit(pl) || (p.pkmsvv3dsNative && p.critUp>0 && Math.random()<p.critUp);
        const k = (p.mtype ? typeK(p.mtype, e) : 1) * 2;
  }
  function manualDash(pl, targetAngle) {
    return true;
  }
})();`;
 const wrapped=source.replace('  function run(pl, m) {','  function run(pl,m){return G.PKMSVVEngineP0.withOwner(pl,()=>runMoveVisual(pl,m));}\n  function runMoveVisual(pl, m) {');
 for(const input of [source,wrapped,wrapped.replaceAll('\n','\r\n')]){
  const patched=patchCombatSource(input);new vm.Script(patched);
  assert.ok(patched.includes('m.t -= dt;\n    if(G.PKMSVVDecemberMovesQA?.recoveryRemaining(pl)>0)return;'));
  assert.ok(patched.includes('case \'melee\':      melee(pl, m); if(!ghost)G.PKMSVVDecemberMovesQA?.spawnWake(pl,m); break;'));
  assert.equal((patched.match(/recoveryRemaining\(pl\)/g)||[]).length,2);
  assert.ok(patched.includes('G.PKMSVVDecemberMovesQA?.finisher(pl,p,e)'));
  assert.ok(patched.includes('G.PKMSVVDecemberMovesQA?.bonusCrit(pl,m)'));
  if(input.includes('withOwner'))assert.ok(patched.includes('return G.PKMSVVEngineP0.withOwner(pl,()=>runMoveVisual(pl,m));'));
 }
 assert.throws(()=>patchCombatSource(wrapped.replace('    m.t -= dt;','    m.t = 0;')),/cooldown anchor drift/);
 assert.throws(()=>patchCombatSource(wrapped.replace('  function run(pl,m){','  function runUnexpected(pl,m){')),/run wrapper header drift/);
});
