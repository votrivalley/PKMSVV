'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../src/lan/lan-ai.js'),'utf8');
const G={Social:{room:{}},Coop:{}};vm.runInNewContext(code,{G,Map,Set,Math,Number,console});
const decide=G.LanAI.fossilDecision;
const bot=(o={})=>({x:0,y:0,hp:100,maxHp:100,moves:[{kind:'projectile'}],...o});
const mon=(x,y,o={})=>({x,y,hp:60,maxHp:60,...o});
const ctx=(o={})=>({enemies:[],humans:[],mates:[],machine:{x:-300,y:0},phase:'dig',assigned:{x:-250,y:40},ranged:true,hazards:[],...o});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('keeps excavating when nothing threatens it',()=>{const d=decide(bot(),ctx());assert.equal(d.role,'objective');assert.deepEqual(d.goal,{x:-250,y:40});});
test('defends itself instead of ignoring monsters while digging',()=>{
 const e=mon(90,0);const d=decide(bot(),ctx({enemies:[e]}));assert.equal(d.role,'fight');assert.equal(d.target,e);});
test('focuses the Boss over closer weak monsters',()=>{
 const boss=mon(300,0,{pkmsvvFossilRotomBoss:true,maxHp:900,hp:900}),add=mon(60,0);
 const d=decide(bot(),ctx({enemies:[add,boss],phase:'rescue'}));assert.equal(d.role,'boss');assert.equal(d.target,boss);});
test('picks the most dangerous target, not simply the nearest',()=>{
 const small=mon(70,0),big=mon(200,0,{maxHp:600,hp:600});
 const d=decide(bot(),ctx({enemies:[small,big],phase:'defend',machine:{x:150,y:0}}));assert.equal(d.target,big);});
test('guards a low-HP human by standing between them and the threat',()=>{
 const human={x:-40,y:0,hp:20,maxHp:100},e=mon(-190,0);
 const d=decide(bot({x:100,y:0}),ctx({humans:[human],mates:[human],enemies:[e]}));
 assert.equal(d.role,'guard');assert.ok(dist(d.goal,e)<dist(human,e),'closer to the threat than the human is');});
test('revives a downed human when the area is clear, but not under attack',()=>{
 const down={x:-100,y:0,hp:0,maxHp:100,dead:true};
 assert.equal(decide(bot(),ctx({humans:[down],mates:[down]})).role,'revive');
 const d=decide(bot(),ctx({humans:[down],mates:[down],enemies:[mon(-110,0)]}));assert.notEqual(d.role,'revive');});
test('breaks out of an encirclement away from the pack',()=>{
 const ring=[0,1,2,3,4].map(i=>mon(70+i*6,(i-2)*30));
 const d=decide(bot({x:0,y:0}),ctx({enemies:ring}));assert.equal(d.role,'breakout');assert.ok(d.goal.x<0,'moves away from the pack (west)');});
test('hurt bot kites from max range instead of tanking',()=>{
 const e=mon(200,0);const d=decide(bot({hp:25}),ctx({enemies:[e]}));assert.equal(d.role,'kite');assert.ok(dist(d.goal,e)>=190);});
test('no invulnerability or stat changes are introduced',()=>{
 const src=code.slice(code.indexOf('Fossil Co-op AI policy'),code.indexOf('function update(dt,time)'));
 assert.doesNotMatch(src,/\.hp\s*=|\.maxHp\s*=|\.dmg|heal\(|invuln|shield|spdMul/,'policy must not touch stats');
 const bots=code.slice(code.indexOf('for(const bot of bots)'));
 assert.ok(bots.indexOf('fossilDecision(')>0,'only inside the bot loop (human players never reach it)');
 assert.ok(/mode==='fossil_lab'\?G\.PKMSVVFossilExpedition/.test(code),'only evaluated in fossil_lab');
});
// Monte-Carlo: compare against the old rule set (stay on the dig goal; in defend/rescue chase the nearest enemy).
test('simulation: new policy protects weak players and focuses Boss far more often than the old rules',()=>{
 let seed=7;const rnd=()=>(seed=(seed*1664525+1013904223)%4294967296)/4294967296;
 const oldPolicy=(pl,c)=>{const defending=c.phase==='defend';const t=defending?c.enemies.reduce((b,e)=>!b||dist(e,pl)<dist(b,pl)?e:b,null):null;return t?{target:t,goal:{x:t.x,y:t.y}}:{goal:c.assigned,target:null};};
 const N=400;let guardNew=0,guardOld=0,bossNew=0,bossOld=0,weakCases=0,bossCases=0;
 for(let i=0;i<N;i++){
  const pl=bot({x:rnd()*200-100,y:rnd()*200-100,hp:60+rnd()*40});
  const human={x:rnd()*300-150,y:rnd()*300-150,hp:10+rnd()*25,maxHp:100};
  const enemies=Array.from({length:3+Math.floor(rnd()*5)},()=>mon(rnd()*500-250,rnd()*500-250));
  const boss=rnd()<.5?mon(rnd()*400-200,rnd()*400-200,{pkmsvvFossilRotomBoss:true,maxHp:900,hp:900}):null;if(boss)enemies.push(boss);
  const c=ctx({enemies,humans:[human],mates:[human],phase:boss?'rescue':'defend',machine:{x:human.x,y:human.y}});
  const menace=enemies.filter(e=>dist(e,human)<260);
  if(menace.length){weakCases++;const n=decide(pl,c),o=oldPolicy(pl,c);
   const near=e=>menace.includes(e);guardNew+=n.target&&near(n.target)?1:0;guardOld+=o.target&&near(o.target)?1:0;}
  if(boss&&dist(boss,pl)<780){bossCases++;bossNew+=decide(pl,c).target===boss?1:0;bossOld+=oldPolicy(pl,c).target===boss?1:0;}
 }
 console.log(`SIM weak-player threats targeted: new ${guardNew}/${weakCases} old ${guardOld}/${weakCases}; boss focus: new ${bossNew}/${bossCases} old ${bossOld}/${bossCases}`);
 assert.ok(guardNew/weakCases>guardOld/weakCases+.15);assert.ok(bossNew/bossCases>.6&&bossNew>bossOld);
});
