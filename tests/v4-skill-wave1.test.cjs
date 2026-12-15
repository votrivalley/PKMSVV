'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {render,profiles,alphaEnabled,alphaProfiles}=require('../scripts/install-december-moves-qa.cjs');
const base=require('../data/qa/december-skill-baseline.json'),wave=require('../data/v4/skill-wave1.json');
function fixture(v4){
 const old=base.ids.map(id=>({id,type:'normal',kind:id==='rapid-spin'?'spin':id==='whirlpool'?'vortex':id==='earthquake'?'tremor':id==='surf'?'wave':'melee'}));
 const M={ALL:old.slice(),BY_ID:Object.fromEntries(old.map(d=>[d.id,d])),POOL:{normal:old.map(d=>d.id)},poolFor(mon){return [...new Set([...this.POOL.normal,...(mon.types||[]).flatMap(t=>this.POOL[t]||[])])];}};
 class Player{cast(){return true;}atkFor(){return 10;}}
 const G={Moves:M,Player,Game:{state:'playing',player:null,st:{time:0}},Coop:{active:false},I18n:{lang:'vi'}};
 const context=vm.createContext({G,Math,console});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-3ds-move-families.js'),'utf8'),context);
 vm.runInContext(render(v4),context);
 return {G,M,old,api:G.PKMSVVDecemberMovesQA};
}
test('V4 registration adds 63 distinct moves; ordinary render remains exactly 281',()=>{
 const standard=fixture(false);a.equal(standard.M.ALL.length,281);a.equal(standard.api.v4Ids.length,0);
 const {G,M,old,api}=fixture(true);a.equal(M.ALL.length,344);a.equal(api.count,168);a.equal(api.v4Ids.length,63);
 a.equal(new Set(M.ALL.map(x=>x.id)).size,344);
 for(const o of old)a.equal(M.BY_ID[o.id],o);
 for(const p of profiles.profiles)a.equal(M.BY_ID[p.id].pkmsvvV4Alpha,undefined);
 for(const p of alphaProfiles()){
  const d=M.BY_ID[p.id];a.equal(d.pkmsvvV4Alpha,true);a.equal(d.maxLvl,5);a.equal(d.ups.length,4);a.equal(d.desc,p.vi);
  for(const [k,v] of Object.entries(p.stats))a.equal(d[k],v,p.id+' '+k);
  const mon={dex:p.only?.[0]||25,types:[p.type]};
  a.ok(M.poolFor(mon).includes(p.id),p.id);
  if(p.only)a.ok(!M.poolFor({dex:1,types:[p.type]}).includes(p.id),p.id);
  for(const flag of ['Coop','Royale','EggRush','Arena','PKMSVVArenaPvp','PKMSVVArenaSolo','PKMSVVChampionArena','PKMSVVBerryRescue','PKMSVVLegendaryRaidCombatQA']){
   G[flag]={active:true};a.ok(!M.poolFor(mon).includes(p.id),p.id+' '+flag);G[flag].active=false;
  }
 }
});
test('V4 dynamic effects reuse native cast hook, isolate ownership, reset streak and bound HP cost',()=>{
 const {G,M,api}=fixture(true),p=new G.Player();G.Game.player=p;Object.assign(p,{hp:100,maxHp:100,dex:25,dead:false});
 const move=id=>({id,def:M.BY_ID[id],cd:M.BY_ID[id].cd});
 const approx=(x,y)=>a.ok(Math.abs(x-y)<1e-9,JSON.stringify({x,y}));
 for(const [id,rate,max] of [['fury-cutter',.3,4],['rollout',.3,4],['stored-power',.25,5],['bullet-seed',.15,4],['poison-fang',.2,4],['stomping-tantrum',.3,3],['echoed-voice',.25,4],['uproar',.15,5]]){
  const m=move(id);for(let i=0;i<max+3;i++){G.Game.st.time=i;p.cast(m);approx(p.atkFor(m),10*(1+rate*Math.min(max,i)));}
  G.Game.st.time+=20;p.cast(m);approx(p.atkFor(m),10);
 }
 const f=move('facade');p.hp=100;p.cast(f);approx(p.atkFor(f),10);p.hp=50;p.cast(f);approx(p.atkFor(f),17.5);
 const d=move('dragon-energy');p.dex=895;p.hp=50;p.cast(d);approx(p.atkFor(d),7.5);
 p.dex=25;p.cast(d);approx(p.atkFor(d),10);
 p.hp=100;const m=move('mach-punch');for(const [i,k] of [1,1,2,1].entries()){G.Game.st.time=i;p.cast(m);approx(p.atkFor(m),10*k);}
 for(const [id,cost] of [['high-jump-kick',3],['draco-meteor',2.5]]){p.hp=100;p.cast(move(id));approx(p.hp,100-cost);p.hp=1.25;p.cast(move(id));a.equal(p.hp,1);}
 G.Coop.active=true;p.hp=100;p.cast(move('high-jump-kick'));a.equal(p.hp,100);approx(p.atkFor(m),10);
});
test('V4 code cannot be enabled in ordinary or deployment build',()=>{
 a.equal(alphaEnabled({}),false);a.equal(alphaEnabled({PKMSVV_V4_PREVIEW:'1',PKMSVV_LAN_BUILD:'1'}),true);
 for(const env of [{PKMSVV_V4_PREVIEW:'1'},{PKMSVV_V4_PREVIEW:'1',PKMSVV_LAN_BUILD:'1',GITHUB_REF:'refs/heads/main'},{PKMSVV_V4_PREVIEW:'1',PKMSVV_LAN_BUILD:'1',PKMSVV_PUBLIC_WEB_APPROVED:'1'}])a.throws(()=>alphaEnabled(env),/isolated/);
 a.equal(wave.effectParityVerified,false);
});

test('second Alpha wave has disjoint profiles and V-create recoil requires its owner',()=>{
 const next=require('../data/v4/skill-wave2.json'),{G,M}=fixture(true),p=new G.Player();G.Game.player=p;Object.assign(p,{hp:100,maxHp:100,dex:25,dead:false});
 a.equal(next.profiles.length,12);a.equal(next.effectParityVerified,false);a.equal(next.baseline,297);
 const m={id:'v-create',def:M.BY_ID['v-create']};p.cast(m);a.equal(p.hp,100);p.dex=494;p.cast(m);a.equal(p.hp,97);
 const f={id:'temper-flare',def:M.BY_ID['temper-flare']};p.hp=50;p.cast(f);a.ok(Math.abs(p.atkFor(f)-16)<1e-9);
});

test('V4 native delayed fields snapshot per-move damage while preserving 3.x and ghost formulas',()=>{
 const {G,M}=fixture(true),p=new G.Player();G.Game.player=p;
 Object.assign(p,{x:0,y:0,aim:0,atk:10,mon:{dex:25},dex:25,hp:50,maxHp:100,dead:false,target:{x:38,y:0,dead:false}});
 G.PKMSVV3DSStage10Moves={};G.U={TYPE_COLOR:{}};G.FX={};G.Camera={};G.EnemyMgr={all:()=>[],queryCircle:()=>[]};
 const context=vm.createContext({G,Math,console});
 for(const file of ['pkmsvv-3ds-combat-families.js','pkmsvv-3ds-combat-stage3.js','pkmsvv-3ds-combat-stage10.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file),'utf8'),context);
 const fx=G.PKMSVV3DSCombatFX,make=id=>({...M.BY_ID[id],def:M.BY_ID[id]});
 for(const [id,expected] of [['facade',1.75],['temper-flare',1.6]]){
  const m=make(id);p.hp=50;p.cast(m);const fields=[];
  a.equal(fx.spawn(fields,p,m,false),true);a.equal(fields.length,1);
  a.ok(Math.abs(fields[0].dmg-m.dmg*10*expected)<1e-9,id);
  p.hp=100;p.cast(m);a.ok(Math.abs(fields[0].dmg-m.dmg*10*expected)<1e-9,'snapshot survives subsequent cast');
  const ghost=[];a.equal(fx.spawn(ghost,p,m,true),true);a.equal(ghost[0].dmg,m.dmg*10);
 }
 const stomp=make('stomping-tantrum');p.cast(stomp);G.Game.st.time=1;p.cast(stomp);
 const shove=[];a.equal(fx.spawn(shove,p,stomp,false),true);a.ok(Math.abs(shove[0].dmg-stomp.dmg*13)<1e-9);
 const old={id:'legacy',kind:'punch',dmg:10,radius:50,count:3,def:{id:'legacy'}},oldFields=[];
 a.equal(fx.spawn(oldFields,p,old,false),true);a.equal(oldFields[0].dmg,100);
 const originalAtk=p.atkFor;p.atkFor=()=>23;
 for(const kind of ['punch','shove','tremor']){
  const legacy={...old,kind},fields=[];a.equal(fx.spawn(fields,p,legacy,false),true);a.equal(fields[0].dmg,100);
 }
 p.atkFor=originalAtk;
});

test('Wave 3 additional families are Alpha-only and Confuse Ray uses scoped real projectile stun',()=>{
 const w=require('../data/v4/skill-wave3.json'),{G,M}=fixture(true),p=new G.Player();G.Game.player=p;
 a.equal(w.baseline,309);a.equal(w.profiles.length,12);a.equal(w.effectParityVerified,false);
 Object.assign(p,{dex:25,hp:100,maxHp:100,dead:false});
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-3ds-projectile-stage6-fx.js'),'utf8'),{G,Math});
 const d=M.BY_ID['confuse-ray'],m={...d,def:d},fx=G.PKMSVV3DSStage6ProjectileFX;
 const payload=fx.payload(m);a.equal(payload.pkmsvvV4Confuse,true);a.equal(payload.stun,.35);
 const shot={...payload,owner:p,src:m,mtype:'ghost'},e={};
 fx.onHit(shot,e);a.equal(e._pkmsvv3dsStunT,.35);
 const boss={boss:true};fx.onHit(shot,boss);a.ok(Math.abs(boss._pkmsvv3dsStunT-.1225)<1e-9);
 for(const target of [{remote:true},{friendly:true},{arceus:true},{judge:true},{dead:true}]){
  fx.onHit(shot,target);a.equal(target._pkmsvv3dsStunT,undefined);
 }
 const ghost={};fx.onHit({...shot,ghost:true},ghost);a.equal(ghost._pkmsvv3dsStunT,undefined);
 G.Coop.active=true;const co={};fx.onHit(shot,co);a.equal(co._pkmsvv3dsStunT,undefined);
 G.Coop.active=false;G.Types={mult:()=>0};const immune={};fx.onHit(shot,immune);a.equal(immune._pkmsvv3dsStunT,undefined);
 a.equal(fx.payload({...m,def:{id:m.id}}).pkmsvvV4Confuse,undefined);
});

test('V4 aura and mine dispatch uses existing native hit path, never unsupported port adapter',()=>{
 const {patchAlphaCombatSource}=require('../scripts/install-december-moves-qa.cjs');
 const {G,M}=fixture(true),calls=[];
 const src=`function run(pl, m) {
    if (G.PKMSVV3DSMoveFamilies.isNativeMove(m.id) && !["projectile","dash","meteor","beam","nova","homing","cone","melee","boomerang","chain","bounce"].includes(m.kind)) {
      calls.push("port:"+m.id);return;
    }
    switch(m.kind){
      case 'aura':       aura(pl, m); break;
      case 'mine':       mines(pl, m); break;
      case 'projectile': shot(pl,m); break;
    }
 }`;
 const route=vm.runInNewContext(patchAlphaCombatSource(src)+'\nrun',{G,calls,aura:(p,m)=>calls.push('aura:'+m.id),mines:(p,m)=>calls.push('mine:'+m.id),shot:(p,m)=>calls.push('shot:'+m.id)});
 for(const id of ['uproar','overdrive','oblivion-wing','dream-eater','shell-trap','facade','stored-power']){
  const d=M.BY_ID[id];route({}, {...d,def:d});
 }
 a.deepEqual(calls,['aura:uproar','aura:overdrive','aura:oblivion-wing','aura:dream-eater','mine:shell-trap','port:facade','shot:stored-power']);
 calls.length=0;
 const d=M.BY_ID['uproar'];route({}, {...d,def:{id:d.id}});a.deepEqual(calls,['port:uproar']);
 a.throws(()=>patchAlphaCombatSource(src.replace("case 'mine':       mines(pl, m); break;","")),/mine path missing/);
 a.throws(()=>patchAlphaCombatSource(src.replace('isNativeMove(m.id)','unknown(m.id)')),/anchor drift/);
});

test('Wave 4 crit, finishing and post-charge recovery are per-move and Alpha-scoped',()=>{
 const w=require('../data/v4/skill-wave4.json'),{G,M,api}=fixture(true),p=new G.Player();G.Game.player=p;
 Object.assign(p,{dex:25,hp:100,maxHp:100,dead:false,critChance:.2});
 a.equal(w.baseline,321);a.equal(w.profiles.length,12);a.equal(w.effectParityVerified,false);
 const move=id=>({...M.BY_ID[id],def:M.BY_ID[id]});
 for(const [id,extra] of [['slash',.35],['poison-tail',.25],['zen-headbutt',.3]]){
  const m=move(id);a.equal(api.bonusCrit(p,m,()=>extra/.8-.001),true);
  a.equal(api.bonusCrit(p,m,()=>extra/.8+.001),false);
 }
 const brine=move('brine'),fell=move('fell-stinger'),shot={owner:p,src:brine,friendly:true,ghost:false};
 for(const [hp,k] of [[75,1],[50,1],[49,2],[1,2]]){const e={hp,maxHp:100};a.equal(api.finisher(p,shot,e),k);a.equal(api.directFinisher(p,fell,e),k);}
 a.equal(api.finisher(p,{...shot,ghost:true},{hp:49,maxHp:100}),1);
 a.equal(api.directFinisher(p,brine,{hp:49,maxHp:100}),1);
 a.equal(api.directFinisher(p,{...fell,def:{...fell.def}},{hp:49,maxHp:100}),1);
 const overheat=move('overheat');G.Game.st.time=10;
 a.equal(api.recoveryRemaining(p),0);a.equal(api.afterCharge(p,overheat),true);a.equal(api.recoveryRemaining(p),1);
 G.Game.st.time=10.5;a.equal(api.recoveryRemaining(p),.5);G.Game.st.time=11;a.equal(api.recoveryRemaining(p),0);
 G.Coop.active=true;a.equal(api.afterCharge(p,overheat),false);a.equal(api.directFinisher(p,fell,{hp:49,maxHp:100}),1);
 G.Coop.active=false;
 const {patchAlphaFinisherSource}=require('../scripts/install-december-moves-qa.cjs');
 const src='function hit(pl,m,e,dmg){\n    const crit = isCrit(pl) || (!ghost && G.PKMSVVDecemberMovesQA?.bonusCrit(pl,m));\n    return dmg;\n}';
 const hit=vm.runInNewContext(patchAlphaFinisherSource(src)+'\nhit',{G,ghost:false,isCrit:()=>false});
 a.equal(hit(p,fell,{hp:49,maxHp:100},20),40);a.equal(hit(p,fell,{hp:50,maxHp:100},20),20);
 a.throws(()=>patchAlphaFinisherSource('function hit(){}'),/anchor drift/);
});

test('Wave 5 Hammer: fixed position, per-cast HP snapshot, delayed native hit once, wall and ownership gates',()=>{
 const w=require('../data/v4/skill-wave5.json'),{G,M,api}=fixture(true),p=new G.Player();G.Game.player=p;
 a.equal(w.baseline,333);a.equal(w.profiles.length,11);
 let wall=false;
 const e={x:40,y:0,r:8},friendly={x:40,y:0,friendly:true},far={x:500,y:0},hits=[];
 G.World={isWall:(x)=>wall&&x>=12&&x<=30,propsInCircle:()=>[]};
 G.EnemyMgr={queryCircle:()=>[e,e,friendly,far]};G.FX={};
 G.PKMSVV3DSCombatFX={spawn:()=>false,update:()=>false,draw:()=>{},isPortField:()=>false};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/hammer-combat.js'),'utf8'),{G,Math});
 const h=G.PKMSVVV4Hammer,make=id=>({...M.BY_ID[id],def:M.BY_ID[id]});
 Object.assign(p,{x:0,y:0,aim:0,manualAim:false,target:e,mon:{dex:486},dex:486,hp:50,maxHp:100,dead:false});
 const m=make('crush-grip');p.cast(m);a.equal(h.canCast(p,m),true);
 const fields=[];a.equal(h.spawn(fields,p,m),true);const f=fields[0];
 a.equal(f.x,40);a.equal(f.delay,.45);a.ok(Math.abs(f.dmg-m.dmg*7)<1e-9);
 f.t=.44;const hooks={hit:(owner,target,dmg)=>hits.push({target,dmg})};
 a.equal(h.update(f,.01,hooks),false);a.equal(hits.length,0);
 p.hp=100;p.cast(m);p.x=-10;f.t=.45;a.equal(h.update(f,.01,hooks),true);
 a.equal(hits.length,1);a.equal(hits[0].target,e);a.ok(Math.abs(hits[0].dmg-m.dmg*7)<1e-9);
 a.equal(h.update(f,.1,hooks),true);a.equal(hits.length,1);
 p.x=0;wall=true;a.equal(h.canCast(p,m),false);a.equal(h.spawn([],p,m),false);
 wall=false;p.mon={dex:25};p.dex=25;a.equal(h.canCast(p,m),false);
 p.mon={dex:486};p.dex=486;a.equal(h.spawn([],p,m,true),false);
 const cancel=[];a.equal(h.spawn(cancel,p,m),true);cancel[0].t=1;G.Coop.active=true;
 a.equal(h.update(cancel[0],.1,hooks),true);a.equal(hits.length,1);G.Coop.active=false;
 p.target=null;a.equal(h.canCast(p,m),false);p.manualAim=true;a.equal(h.canCast(p,m),true);
});
test('Wave 5 Razor Shell, guaranteed critical and pursuit finish remain Alpha scoped',()=>{
 const {G,M,api}=fixture(true),p=new G.Player();G.Game.player=p;
 Object.assign(p,{dex:25,hp:100,maxHp:100,dead:false,critChance:0});
 const make=id=>({...M.BY_ID[id],def:M.BY_ID[id]});
 a.equal(api.bonusCrit(p,make('crabhammer'),()=>.34),true);a.equal(api.bonusCrit(p,make('crabhammer'),()=>.36),false);
 a.equal(api.bonusCrit(p,make('wicked-blow'),()=>.99),false);
 p.dex=892;a.equal(api.bonusCrit(p,make('wicked-blow'),()=>.99),true);p.dex=25;
 a.equal(api.directFinisher(p,make('pursuit'),{hp:49,maxHp:100}),2);
 a.equal(api.directFinisher(p,make('pursuit'),{hp:50,maxHp:100}),1);
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-3ds-projectile-stage6-fx.js'),'utf8'),{G,Math});
 const fx=G.PKMSVV3DSStage6ProjectileFX,m=make('razor-shell'),shot={...fx.payload(m),owner:p,src:m,mtype:'water'},e={};
 fx.onHit(shot,e);a.equal(e.pkmsvv3dsShredT,2.5);G.Coop.active=true;
 const blocked={};fx.onHit(shot,blocked);a.equal(blocked.pkmsvv3dsShredT,undefined);
});
