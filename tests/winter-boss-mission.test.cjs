'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-big-update-qa.js'),'utf8');
const merge=require('../src/pkmsvv-progression-merge.js');
const clone=x=>JSON.parse(JSON.stringify(x));
function setup(){
 const s={owned:{25:{at:1}},coins:100,pkmsvvIncubator:{serial:0,active:null,eggs:{},hatched:{}}};
 const p={dex:25,kills:100,bosses:1,mon:{atk:1}},stamp={active:true,mode:'solo',seasonId:'winter-lights-2026'};
 const G={PKMSVV_DECEMBER_EVENT_QA:true,PKMSVVSeason:{state:()=>stamp},DB:{mode:'local',save:s,commit:()=>true},Game:{player:p,state:'playing'},PKMSVVQuickRegion:{active:true,selectedRegion:0,speciesFor:()=>[]},DEX_BY:{175:{rarity:1}},SPRITE_META:{175:{a:{Idle:{},Walk:{}}}},Coop:{active:false}};
 let fail=false;G.Shop={transaction:(kind,fn)=>{const d=clone(s),r=fn(d);if(!r||fail)return null;Object.assign(s,d);return r;}};
 vm.runInNewContext(source,{G,console,crypto:require('node:crypto').webcrypto});
 const api=G.PKMSVVBigUpdateQA,boss={dead:true,hp:0,pkmsvvExploreBoss:true,pkmsvvExploreFinal:false,pkmsvvExploreRegion:0};
 return {s,p,G,stamp,api,boss,fail:()=>{fail=true;},resume:()=>{fail=false;}};
}
function finish(f,time=901){assert.equal(f.api.begin(f.s,f.p,null),true);assert.equal(f.api.markBadge(f.p,f.boss,0),true);f.api.settle(f.s,f.p,time,false);}
test('real regional proof earns one pending reward, claims once with native egg policy, survives hatching',()=>{
 const f=setup(),{s,api,G}=f;finish(f);assert.equal(api.winterStatus(),'pending');
 const proof=s.pkmsvvIncubator.winter2026.proof;assert.match(proof,/^[a-f0-9]{32}$/);
 assert.equal(api.claimWinterEgg(),null,'cannot claim in combat');G.Game.state='ui';
 const before=JSON.stringify(s);f.fail();assert.equal(api.claimWinterEgg(),null);assert.equal(JSON.stringify(s),before);
 f.resume();const r=api.claimWinterEgg();assert.ok(r.ok);assert.equal(s.pkmsvvIncubator.eggs[r.egg].from,'winter-baby');assert.equal(api.winterStatus(),'claimed');
 assert.equal(api.claimWinterEgg(),null);assert.equal(s.coins,100);
 G.Game.state='playing';finish(f);assert.equal(s.pkmsvvIncubator.winter2026.proof,proof);assert.equal(api.winterStatus(),'claimed');
 G.Game.state='ui';s.pkmsvvIncubator.eggs[r.egg].kills=api.goalFor(s.pkmsvvIncubator.eggs[r.egg]);api.hatch(r.egg);
 assert.equal(api.winterStatus(),'claimed');assert.equal(s.pkmsvvIncubator.hatched[r.egg],175);
});
test('full incubator defers reward without losing the entitlement',()=>{
 const f=setup(),{s,G,api}=f;for(let j=1;j<=6;j++)s.pkmsvvIncubator.eggs['egg-'+j]={dex:16,kills:0,region:0,from:'region-boss'};s.pkmsvvIncubator.serial=6;
 finish(f);assert.equal(api.winterStatus(),'pending');G.Game.state='ui';assert.equal(api.claimWinterEgg(),null);
 assert.equal(api.winterStatus(),'pending');s.pkmsvvIncubator.eggs['egg-1'].kills=500;G.DEX_BY[16]={rarity:1};G.SPRITE_META[16]={a:{Idle:{},Walk:{}}};G.PKMSVVDexDefeats={unlocked:(_,id)=>id===16};api.hatch('egg-1');
 assert.ok(api.claimWinterEgg());assert.equal(api.winterStatus(),'claimed');
});
test('wrong season, mode, final boss, region, local profile and short run never earn winter egg',()=>{
 for(const mutate of [f=>{f.G.PKMSVV_DECEMBER_EVENT_QA=false;},f=>{f.stamp.seasonId=null;},f=>{f.stamp.mode='coop';},f=>{f.boss.pkmsvvExploreFinal=true;},f=>{f.boss.pkmsvvExploreRegion=1;},f=>{f.G.DB.mode='cloud';},f=>{f.G.Rift={inArena:true};}]){
  const f=setup();mutate(f);finish(f);assert.equal(f.api.winterStatus(),'locked');
 }
 const f=setup();finish(f,899);assert.equal(f.api.winterStatus(),'locked');
});
test('progression merge retains pending/claimed winter proof and rejects divergent histories',()=>{
 const f=setup();finish(f);const pending=clone(f.s);f.G.Game.state='ui';f.api.claimWinterEgg();const claimed=clone(f.s);
 assert.equal(merge.apply({},claimed,pending).pkmsvvIncubator.winter2026.egg,claimed.pkmsvvIncubator.winter2026.egg);
 assert.equal(merge.apply({},pending,claimed).pkmsvvIncubator.winter2026.egg,claimed.pkmsvvIncubator.winter2026.egg);
 const fork=clone(pending);fork.pkmsvvIncubator.winter2026.proof='a'.repeat(32);
 assert.throws(()=>merge.apply({},claimed,fork),/PROGRESSION_CONFLICT/);
 const broken=clone(claimed);delete broken.pkmsvvIncubator.winter2026;assert.throws(()=>merge.apply({},broken,pending),/PROGRESSION_CONFLICT/);
});
