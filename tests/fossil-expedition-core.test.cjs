'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../src/pkmsvv-fossil-expedition-core.cjs');
const botTeam=[{uid:'host',bot:false},{uid:'ai-a',bot:true}];
const room=()=>m.begin({members:botTeam,roomId:'R1',hostUid:'host',origin:{x:0,y:0},startSeconds:20});
function t(s,end,{threats=0,rotomPosition,bossDefeated=false}={}){
 let result;
 for(let time=s.clock+1;time<=end;time++)
  result=m.tick(s,{seconds:time,roomId:s.roomId,threats,liveMembers:s.team,
   ...(rotomPosition?{rotomPosition}:{}),bossDefeated});
 return result;
}
function fragments(s){
 for(const site of s.sites)for(let i=0;i<3;i++){
  const a=m.dig(s,{uid:'host',siteId:site.id,actor:{x:site.x,y:site.y},
   seconds:s.clock,source:'native-strike'});
  assert.equal(a.ok,true,'native mining succeeds for a valid player inside site radius');
 }
 assert.equal(s.collected,3);
 assert.equal(s.sites.reduce((n,x)=>n+x.hits,0),9);
 assert.equal(s.phase,'rescue');
}
function rescue(s){
 fragments(s);
 t(s,s.clock+1,{bossDefeated:true});
 const r=m.rescue(s,{uid:'host',actor:{x:s.rotom.x,y:s.rotom.y},seconds:s.clock,
  bossDefeated:true,roomId:s.roomId});
 assert.equal(r.ok,true);
 assert.equal(s.phase,'escort');
}
function escort(s){
 for(let i=0;i<15&&!s.machine.online;i++){
  const dx=s.machine.x-s.rotom.x,dy=s.machine.y-s.rotom.y,d=Math.hypot(dx,dy);
  const step=Math.min(155,d);
  const rp={x:s.rotom.x+dx/d*step,y:s.rotom.y+dy/d*step};
  t(s,s.clock+1,{rotomPosition:rp,bossDefeated:true});
 }
 assert.equal(s.machine.online,true,'Rotom must physically reach and fuse with machine');
 assert.equal(s.phase,'defend');
}
test('2–4 people with at least one human, including solo human + AI; reject invalid rooms',()=>{
 for(const bad of [[],[{uid:'host'}],[{uid:'ai1',bot:true},{uid:'ai2',bot:true}],
  [{uid:'host'},{uid:'host'}],[{uid:'host'},...Array.from({length:4},(_,i)=>({uid:'ai'+i,bot:true}))]])
  assert.equal(m.begin({members:bad,roomId:'R1',hostUid:'host',origin:{x:0,y:0}}).ok,false);
 assert.equal(room().ok,true);
 assert.equal(m.begin({members:[{uid:'host'},{uid:'friend'}],roomId:'R1',hostUid:'host',origin:{x:0,y:0}}).ok,true);
 assert.equal(m.begin({members:[{uid:'host'},...Array.from({length:3},(_,i)=>({uid:'ai'+i,bot:true}))],roomId:'R1',hostUid:'host',origin:{x:0,y:0}}).ok,true);
});
test('three sites require a genuine multi-screen expedition, exactly nine real strikes',()=>{
 const s=room();
 for(const site of s.sites)assert.ok(Math.hypot(site.x,site.y)>=1500,
  'no excavation can spawn in the immediate Restorer screen');
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)
  assert.ok(Math.hypot(s.sites[i].x-s.sites[j].x,s.sites[i].y-s.sites[j].y)>=2500,
   'site pair too close: dig sites must not overlap a single screen');
 assert.equal(m.begin({members:botTeam,roomId:'R1',hostUid:'host',origin:{x:0,y:0},
  sites:[{x:420,y:0},{x:770,y:0},{x:0,y:950}]}).reason,'sites-not-spread-out');
 const p=s.sites[0];
 assert.equal(m.dig(s,{uid:'host',siteId:p.id,actor:p,seconds:s.clock,source:'fake'}).reason,'unverified-source');
 assert.equal(m.dig(s,{uid:'host',siteId:p.id,actor:{x:0,y:0},seconds:s.clock,source:'native-strike'}).reason,'range');
 fragments(s);
 assert.deepEqual(s.sites.map(p=>p.hits),[3,3,3]);
 assert.equal(m.dig(s,{uid:'host',siteId:1,actor:s.sites[0],seconds:s.clock,source:'native-strike'}).reason,'phase');
});
test('supply follows genuine completed site 1 and 3 only, once per run',()=>{
 const s=room(),actor=s.sites[0];
 assert.equal(m.claimSupply(s,1),false);
 for(let i=0;i<3;i++)assert.equal(m.dig(s,{uid:'host',siteId:actor.id,actor,seconds:s.clock,source:'native-strike'}).ok,true);
 assert.equal(m.claimSupply(s,1),true);assert.equal(m.claimSupply(s,1),false);
 assert.equal(m.claimSupply(s,2),false);assert.equal(m.claimSupply(s,3),false);
 for(const site of s.sites.slice(1))for(let i=0;i<3;i++)assert.equal(m.dig(s,{uid:'host',siteId:site.id,actor:site,seconds:s.clock,source:'native-strike'}).ok,true);
 assert.equal(m.claimSupply(s,3),true);assert.equal(m.claimSupply(s,3),false);assert.deepEqual(s.supplies,[1,3]);
 assert.equal(m.claimSupply(room(),1),false);
 assert.equal(m.allowsLocalEvolution(s,'host'),true);assert.equal(m.allowsLocalEvolution(s,'ai-a'),false);
 const multi=m.begin({members:[{uid:'host'},{uid:'friend'}],roomId:'R1',hostUid:'host',origin:{x:0,y:0}});
 assert.equal(m.allowsLocalEvolution(multi,'host'),false);assert.equal(m.allowsLocalEvolution(multi,'friend'),false);
});
test('real Golurk must spawn and be defeated; Rotom cannot be rescued from afar',()=>{
 const s=room();fragments(s);
 const trySave=(actor,bossDefeated=true)=>m.rescue(s,{uid:'host',actor,seconds:s.clock,
  roomId:'R1',bossDefeated});
 assert.equal(trySave(s.rotom).reason,'boss-alive','no fake boss completion before spawn');
 t(s,s.clock+1);
 assert.equal(s.boss.spawned,true);
 assert.equal(trySave(s.rotom).reason,'boss-alive','cannot rescue while boss alive');
 t(s,s.clock+1,{bossDefeated:true});
 assert.equal(trySave({x:0,y:0}).reason,'range');
 assert.equal(trySave(s.rotom).ok,true);
 assert.equal(s.rotom.freed,true);
});
test('rescue radius allows near-tree interaction but still requires a defeated Golurk',()=>{
 assert.equal(m.RESCUE_RADIUS,144);
 const s=room();
 for(const site of s.sites)for(let k=0;k<3;k++){
  const result=m.dig(s,{uid:'host',siteId:site.id,actor:site,seconds:s.clock,source:'native-strike'});
  assert.equal(result.ok,true);s.clock+=1;s.elapsed+=1;
 }
 s.phase='rescue';s.boss.spawned=true;s.boss.defeated=true;
 const actor={x:s.rotom.x+132,y:s.rotom.y};
 const far={x:s.rotom.x+152,y:s.rotom.y};
 const opts={uid:'host',seconds:s.clock,roomId:s.roomId};
 assert.equal(m.rescue(s,{...opts,actor:far,bossDefeated:true}).reason,'range');
 assert.equal(m.rescue(s,{...opts,actor,bossDefeated:false}).reason,'boss-alive');
 assert.equal(m.rescue(s,{...opts,actor,bossDefeated:true}).ok,true);
});
test('rescue deadline 4:00 is fail if Rotom still in boss fight, even with nine fragments',()=>{
 const s=room();fragments(s);t(s,260,{bossDefeated:false});
 assert.equal(s.phase,'failed');assert.equal(s.result.reason,'rotom-lost');
 assert.equal(s.rotom.hp,0);assert.equal(m.receipt(s,1),null);
});
test('Rotom must be escorted: no phantom machine activation or teleport to base',()=>{
 const s=room();rescue(s);
 assert.equal(s.machine.online,false);
 const far={x:s.machine.x,y:s.machine.y};
 t(s,s.clock+1,{rotomPosition:far});
 assert.equal(s.machine.online,false,'huge impossible Rotom jump should not fuse machine');
 escort(s);
 assert.equal(s.rotom.merged,true);
 assert.equal(s.machine.online,true);
});
test('machine can only be damaged by real nearby enemy threats after Rotom merges',()=>{
 const s=room();
 t(s,s.clock+1,{threats:8});
 assert.equal(s.machine.hp,720,'ruined offline machine is not defendable yet');
 rescue(s);escort(s);
 assert.equal(s.machine.maxHp,720);
 s.machine.hp=500;
 t(s,s.clock+1,{threats:0});
 assert.equal(s.machine.hp,507.2);
 t(s,s.clock+2,{threats:6});
 assert.ok(Math.abs(s.machine.hp-(507.2+2*(7.2-6*.68)))<1e-9);
 s.machine.hp=719;t(s,s.clock+1,{threats:0});assert.equal(s.machine.hp,720);
 for(let i=0;i<210&&!s.result;i++)t(s,s.clock+1,{threats:16});
 assert.equal(s.result?.reason,'machine-destroyed');
 assert.equal(m.receipt(s,1),null);
});
test('auto victory exactly 8:00 after physical rescue+fusion, no old 6-minute extraction',()=>{
 const s=room();rescue(s);escort(s);
 t(s,499);
 assert.equal(s.phase,'defend');
 assert.equal(m.receipt(s,1),null);
 const result=t(s,500);
 assert.equal(result.finished,true);
 assert.equal(s.phase,'cleared');
 assert.equal(s.result.elapsed,480);
 const receipt=m.receipt(s,1);
 assert.equal(receipt.durationSeconds,480);
 assert.equal(receipt.partySize,2);
 assert.equal(receipt.optionalObjectives,2);
 const lab=require('../src/pkmsvv-coop-lab-core.cjs');
 const save={};
 assert.equal(lab.settle(save,receipt,()=>true).firstClear,true);
 assert.equal(save.pkmsvvCoopLab.machineUnlocked,true);
 assert.equal(save.owned[140].from,'coop-first-clear');
 assert.equal(lab.settle(save,receipt,()=>true).reason,'duplicate');
});
test('disconnecting any real player or dropping below two party members fails safely',()=>{
 const s=room();
 const result=m.tick(s,{seconds:21,roomId:'R1',liveMembers:[botTeam[0]]});
 assert.equal(result.reason,'party-too-small');
 assert.equal(s.result.cleared,false);
});

test('Original Fossil speed schedule stays capped at 40% without stacking',()=>{
 assert.equal(m.speedFactor(0),1);
 assert.equal(m.speedFactor(119.999),1);
 assert.ok(Math.abs(m.speedFactor(120)-(1+2/15))<1e-12);
 assert.ok(Math.abs(m.speedFactor(240)-(1+4/15))<1e-12);
 assert.ok(Math.abs(m.speedFactor(360)-1.4)<1e-12);
 assert.ok(Math.abs(m.speedFactor(480)-1.4)<1e-12);
 assert.equal(m.speedFactor(-1),1);
 assert.equal(m.speedFactor(NaN),1);
 assert.equal(m.SPEED_STEP_SECONDS,120);
 assert.equal(m.MAX_SPEED_STAGES,3);
});
test('Fossil-only received EXP and reduced mob rate; inactive and other modes unchanged',()=>{
 assert.equal(m.XP_MULTIPLIER,3);assert.equal(m.SPAWN_MULTIPLIER,.7);assert.equal(m.DEFENSE_WAVE_SECONDS,18);
 assert.equal(m.xpMultiplier('fossil_lab',true),3);assert.equal(m.spawnMultiplier('fossil_lab',true),.7);
 for(const mode of ['coop','royale','eggrush','berry','berryeasy','raid','arena','champion','explore',undefined]){assert.equal(m.xpMultiplier(mode,true),1);assert.equal(m.spawnMultiplier(mode,true),1);}
 for(const active of [false,undefined,null,1]){assert.equal(m.xpMultiplier('fossil_lab',active),1);assert.equal(m.spawnMultiplier('fossil_lab',active),1);}
});
test('ordinary mobs get 80% of previous HP and damage exactly once; Golurk and bosses untouched',()=>{
 const e={maxHp:100,hp:100,dmg:20,xp:12};m.tuneNormalMob(e,'fossil_lab',true);
 assert.equal(e.maxHp,60);assert.equal(e.hp,60);assert.equal(e.dmg,20*.68);assert.equal(e.xp,12);
 const once={...e};m.tuneNormalMob(e,'fossil_lab',true);assert.deepEqual(e,once);
 for(const flag of ['boss','legend','judge','remote']){const b={maxHp:1350,hp:1350,dmg:12,xp:30,[flag]:true},before={...b};m.tuneNormalMob(b,'fossil_lab',true);assert.deepEqual(b,before);}
 for(const [mode,active] of [['coop',true],['fossil_lab',false],['berry',true]]){const b={maxHp:100,hp:100,dmg:20,xp:12},before={...b};m.tuneNormalMob(b,mode,active);assert.deepEqual(b,before);}
});
test('Egg-like fossil rock HP loses exactly one-third after each valid dig',()=>{
 const s=room();
 const p=s.sites[0],ratios=[];
 for(let hit=0;hit<3;hit++){
  ratios.push(m.rockHpRatio(p.hits));
  assert.equal(m.dig(s,{uid:'host',siteId:p.id,actor:p,
   seconds:s.clock,source:'native-strike'}).ok,true);
 }
 ratios.push(m.rockHpRatio(p.hits));
 for(let i=0;i<4;i++)assert.ok(Math.abs(ratios[i]-(3-i)/3)<1e-12);
 assert.deepEqual(s.sites.map(x=>x.hits),[3,0,0]);
 assert.equal(m.rockHpRatio(999),0);
 assert.equal(m.rockHpRatio(-1),1);
});

test('local host+AI gate: objective sequence funds research, replay and rollback',()=>{
 const lab=require('../src/pkmsvv-coop-lab-core.cjs');
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ctx={G:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-global-power.js'),'utf8'),ctx);
 const save={coins:75,pkmsvvFossils:{inventory:{dome_fossil:2}}};
 const gate=lab.createFossilRewardGate(m);
 const host={uid:'host',host:true,guest:false,members:botTeam,roomId:'R1'};
 const s=room();assert.equal(gate.begin(s,save,host),true);
 assert.equal(gate.finish(s,save,host,()=>true).reason,'objectives');
 const fake={...s,result:{cleared:true},phase:'cleared',elapsed:480};
 assert.equal(gate.finish(fake,save,host,()=>true).reason,'session');
 rescue(s);escort(s);t(s,500);
 const before=JSON.stringify(save);
 assert.equal(gate.finish(s,save,{...host,host:false},()=>true).reason,'party');
 assert.equal(gate.finish(s,save,{...host,members:[botTeam[0]]},()=>true).reason,'party');
 assert.equal(gate.finish(s,save,host,()=>false).reason,'save');assert.equal(JSON.stringify(save),before);
 const first=gate.finish(s,save,host,()=>true);
 assert.equal(first.reward,240);assert.equal(first.firstClear,true);
 assert.equal(save.owned[140].from,'coop-first-clear');assert.equal(save.pkmsvvFossils.inventory.dome_fossil,2);
 assert.equal(gate.finish(s,save,host,()=>true).reason,'session');
 const M=lab.createMachineUpgradeEconomy(ctx.G.GlobalPower);
 assert.equal(M.upgrade(save,'mega','power',()=>true).ok,true);
 assert.equal(save.pkmsvvCoopLab.coopCoins,160);assert.equal(save.coins,75);
 assert.equal(M.status(save,'mega').upgraded,true);
 assert.equal(ctx.G.GlobalPower.combine({},ctx.G.GlobalPower.effectiveLevels(save)).atkMul,1.12);
 gate.end();
 const second=room();assert.equal(gate.begin(second,save,host),true);
 rescue(second);escort(second);t(second,500);
 assert.equal(gate.finish(second,save,host,()=>true).reward,160);
 assert.equal(save.pkmsvvCoopLab.coopCoins,320);assert.equal(save.pkmsvvCoopLab.totalCompletions,2);
 assert.equal(save.pkmsvvCoopLab.lastSettledSeq,2);
 assert.equal(gate.begin(second,save,host),false);
 const multi=m.begin({members:[{uid:'host'},{uid:'friend'}],roomId:'R1',hostUid:'host',origin:{x:0,y:0}});
 assert.equal(gate.begin(multi,save,{...host,members:multi.team}),false);
 const failed=room();assert.equal(gate.begin(failed,save,host),true);
 m.fail(failed,'party-left');assert.equal(gate.finish(failed,save,host,()=>true).reason,'objectives');
 assert.equal(save.pkmsvvCoopLab.coopCoins,320);
});

test('Fossil supports low in-run party levels, smoothly fades assistance and never exceeds old balance',()=>{
 const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
 assert.equal(m.teamLevel([{level:4},{level:10}]),7);
 assert.equal(m.teamLevel([{level:NaN},{level:0}]),25);
 assert.deepEqual(m.difficulty(1),{spawn:.56,hp:.48,damage:.576});
 assert.deepEqual(m.difficulty(10),m.difficulty(1));
 for(const [k,v] of Object.entries({spawn:.7,hp:.60,damage:.68})){approx(m.difficulty(25)[k],v);approx(m.difficulty(80)[k],v);}
 for(let level=1;level<40;level++)for(const k of ['spawn','hp','damage'])assert.ok(m.difficulty(level)[k]<=m.difficulty(level+1)[k]+1e-10);
 for(const level of [1,10,17.5,25,99]){
  const e={maxHp:200,hp:100,dmg:20,xp:12};
  m.tuneNormalMob(e,'fossil_lab',true,level);
  assert.equal(e.maxHp,Math.round(200*m.difficulty(level).hp));assert.equal(e.hp,e.maxHp/2);approx(e.dmg,20*m.difficulty(level).damage);assert.equal(e.xp,12);
  const once={...e};m.tuneNormalMob(e,'fossil_lab',true,99);assert.deepEqual(e,once);
  approx(m.spawnMultiplier('fossil_lab',true,level),m.difficulty(level).spawn);
  assert.equal(m.spawnMultiplier('coop',true,level),1);
  const boss={boss:true,maxHp:1350,hp:1350,dmg:12};m.tuneNormalMob(boss,'fossil_lab',true,level);assert.equal(boss.maxHp,1350);assert.equal(boss.dmg,12);
 }
});
