'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const rules=require('../src/v4/tower-core.cjs');
function setup(unlockedMode=0){
 const save={pkmsvvChapter10Done:true,coins:0,pkmsvvCoopLab:{coopCoins:9999}},list=node(),body=node();
 function node(){return {dataset:{},isConnected:true,style:{},getContext(){return {fillRect(){},beginPath(){},arc(){},fill(){},stroke(){}};},children:[],prepend(c){this.children.unshift(c);},append(c){this.children.push(c);},insertBefore(c){this.append(c);},add(c){this.append(c);},replaceChildren(...items){this.children=items;},setAttribute(){},showModal(){},remove(){},close(){this.onclose();}};}
 const document={body,createElement:node,querySelector:()=>list,getElementById:()=>list.children[0]};
 const p={hp:100,maxHp:100,x:0,y:0,kills:0,level:2};
 let enemies=[];
 const G={DB:{save,commit:()=>true},Coop:{},Game:{state:'ui',startRun(){this.state='playing';}},
  Flow:{goMenu(){G.Game.state='ui';}},UI:{hideAll(){},toast(){}},
  PKMSVVTowerRules:rules,PKMSVVV4PrestigeStore:{beginTower(){},cancelTower(){},stageTowerFloor(player,s,n){s.pkmsvvV4Prestige={floor:n};}},
  World:{reset(){}},Camera:{},Pickups:{clear(){}},EnemyMgr:{clear(){enemies=[];},all:()=>enemies},Enemies:{BOSSES:[{}]},Hazards:{clear(){}},Projectiles:{clear(){}},
  Spawner:{reset(){},update(){},towerBoss(){const e={hp:100,maxHp:100,x:500,y:500,boss:true};enemies.push(e);return e;}},
  Sprites:{Animator:class{update(){}loop(){}play(){}},preload(){},dirFromAngle:a=>a},FX:{burst(){},ring(){}}};
 let now=100000;const ctx=vm.createContext({Date:{now:()=>now},G,document,Option:class{},confirm:()=>true,setInterval(){}});
 for(const file of ['lulu','tower-map','tower-guardians','tower'])vm.runInContext(fs.readFileSync('src/v4/'+file+'.js','utf8'),ctx);
 const tower=G.V4Tower;tower.sync();
 function lobby(){list.children[0].onclick();return body.children.at(-1).children;}
 lobby().find(e=>e.id==='tower-skip').onclick();
 const summit=()=>({schema:1,highest:50,claimed:[10,20,30,40,50],summitSeen:true});
 if(unlockedMode)Object.assign(save.pkmsvvV4Tower,summit());
 if(unlockedMode===2)save.pkmsvvV4Tower.hard=summit();
 function start(option='0',resume=false,mode=0){
  save.pkmsvvV4Tower.choice=option;
  const buttons=lobby();
  buttons.find(e=>e.id==='tower-modes').children[mode].onclick();
  buttons.find(e=>e.id===(resume?'tower-resume':'tower-start')).onclick();
 }
 function clear(n){
  if(tower.reading){
   assert.equal(n,50);assert.equal(save.pkmsvvV4Tower.summitSeen,true);
   body.children.at(-1).children.find(x=>x.id==='tower-skip').onclick();
  }
  const f=rules.floor(n);tower.update(.01,p);const before=JSON.stringify(save);
  assert.equal(tower.map.entrance,n>1);assert.equal(tower.map.stairs,n<50);assert.equal(tower.map.chest,false);
  if(f.kind==='kills'){p.kills+=f.goal;tower.update(.01,p);}
  else if(f.kind==='survival')tower.update(f.goal,p);
  else for(let i=0;i<f.goal;i++){
   const target=enemies.at(-1);target.hp=0;target.dead=true;tower.update(.01,p);
  }
  assert.equal(tower.map.chest,n===50);
  assert.equal(JSON.stringify(save),before,'goal alone must not pay');
  p.x=tower.map.x;p.y=tower.map.y;tower.update(.01,p);
 }
 return {G,tower,p,save,start,clear,lobby,body,advance:ms=>now+=ms};
}
test('chest grants only the next route, including after save reload',()=>{
 const {save,start,clear,lobby,advance,tower}=setup();
 const locks=()=>lobby().find(e=>e.id==='tower-modes').children.map(b=>b.disabled);
 assert.deepEqual(locks(),[false,true,true]);assert.equal(tower.partyUnlocked,false);
 for(let i=0;i<3;i++){
  const r=save.pkmsvvV4Tower;
  assert.equal(rules.checkpoint(rules.lane(r,i)),0);
  start('133',false,i);
  for(let n=1;n<=49;n++)clear(n);
  assert.equal(tower.partyUnlocked,i===2);
  clear(50);
  save.pkmsvvV4Tower=JSON.parse(JSON.stringify(save.pkmsvvV4Tower));
  assert.equal(rules.lane(save.pkmsvvV4Tower,i).highest,50);
  assert.deepEqual(locks(),[false,false,i===0]);assert.equal(tower.partyUnlocked,i>=1);
  advance(rules.COOLDOWN+1);
 }
 assert.equal(save.pkmsvvV4Tower.points,630);
 assert.equal(rules.canEnter({...rules.create(),highest:50},1),false);
 assert.equal(rules.valid({...rules.create(),hard:rules.create()}),false);
});
test('simulated 50 floors, exact checkpoints, repeat rewards and rollback',()=>{
 const {G,tower,p,save,start,clear,body,advance}=setup();
 start();for(let i=1;i<=50;i++){clear(i);assert.equal(tower.reading,i===49);assert.equal(save.pkmsvvV4Tower.highest,i);}
 assert.equal(tower.active,false);assert.equal(save.coins,500);
 assert.equal(save.pkmsvvV4Tower.points,175);
 const ending=body.children.at(-1);
 assert.ok(ending.children.some(c=>c.id==='tower-next'));
 ending.children.find(c=>c.id==='tower-skip').onclick();
 const scenes=()=>body.children.filter(el=>el.children.some(c=>c.id==='tower-next')).length;
 const count=scenes();
 assert.equal(save.tickets.t1,8);assert.equal(save.tickets.t10,1);
 assert.equal(save.pkmsvvV4Tower.nextEntry,100000+43200000);
 advance(43200000-1);start('0',true);assert.equal(tower.active,false);
 advance(1);
 start('0',true);for(let i=41;i<=50;i++){clear(i);assert.equal(tower.reading,false);}
 assert.equal(save.coins,500);assert.equal(tower.active,false);
 assert.equal(save.pkmsvvV4Tower.points,230);
 assert.equal(scenes(),count,'no second ending on replay');
 assert.equal(save.tickets.t10,2);advance(43200000);
 start();tower.update(.01,p);const before=JSON.stringify(save);G.DB.commit=()=>false;clear(1);
 assert.equal(tower.active,false);assert.equal(JSON.stringify(save),before);
});
test('statue is atomic, automated form changes share cooldown, no Pippi with Lulu',()=>{
 const {G,tower,p,save,start,lobby,advance}=setup();
 const items={append(card){this.card=card;}};tower.labCard(items,true,()=>{});
 const buy=items.card.children.at(-1);G.DB.commit=()=>false;buy.onclick();
 assert.equal(save.pkmsvvCoopLab.coopCoins,9999);assert.equal(save.pkmsvvV4Tower.legendary,undefined);
 G.DB.commit=()=>true;buy.onclick();buy.onclick();assert.equal(save.pkmsvvCoopLab.coopCoins,0);
 start('auto');tower.update(.01,p);assert.equal(tower.lulu.name,'Eevee');tower.update(1.6,p);assert.equal(tower.lulu.name,'Jolteon');
 p.hp=20;tower.update(1,p);assert.equal(tower.lulu.name,'Jolteon');
 tower.update(10,p);assert.equal(tower.lulu.name,'Umbreon');tower.finish();
 advance(43200000);start();assert.equal(tower.lulu.name,'Eevee');tower.finish();
 Object.assign(save.pkmsvvV4Tower,{highest:50,claimed:[50]});start();assert.equal(tower.lulu,null);
});

test('the summit alone, a failed chest save and multiplayer cannot activate Lulu outside',()=>{
 const {G,tower,p,save,start,clear,body}=setup();
 Object.assign(save.pkmsvvV4Tower,{highest:49,summitSeen:true,claimed:[10,20,30,40]});
 start('135',true);for(let n=41;n<50;n++)clear(n);
 const before=body.children.filter(el=>el.id==='v4-tower-lobby').length;
 G.DB.commit=()=>false;clear(50);assert.equal(save.tickets,undefined);
 assert.equal(body.children.filter(el=>el.id==='v4-tower-lobby').length,before);
 assert.equal(save.pkmsvvV4Tower.highest,49);
 G.Game.state='playing';G.Game.player=p;G.PKMSVVQuickRegion={active:true};
 assert.equal(tower.lulu,null);
 tower.leaveExplore();Object.assign(save.pkmsvvV4Tower,{highest:50,claimed:[10,20,30,40,50]});
 assert.equal(tower.lulu.name,'Eevee');
 G.Coop.active=true;assert.equal(tower.lulu,null);
 G.Coop.active=false;G.PKMSVVQuickRegion.active=false;assert.equal(tower.lulu,null);
});
test('standing on locked stairs requires leaving and coming back after unlock',()=>{
 const {tower,p,save,start}=setup();start();tower.update(.01,p);
 const {x,y}=tower.map;p.x=x;p.y=y;p.kills=35;tower.update(.01,p);
 assert.equal(save.pkmsvvV4Tower.highest,0);
 p.x=16;p.y=16;tower.update(.01,p);
 p.x=x;p.y=y;tower.update(.01,p);
 assert.equal(save.pkmsvvV4Tower.points,1);
});
test('Eevee stays unevolved, guards and slows with a shared attack timer',()=>{
 const {G,tower,p,start}=setup();start('133',false,0);
 const e={x:65,y:16,hp:100,maxHp:100,dmg:10,applySlow(f,t){this.slow=[f,t];},hurt(n){this.hp-=n;}};
 G.EnemyMgr.all=()=>[e];p.invuln=0;tower.update(2,p);
 assert.equal(tower.lulu.name,'Eevee');assert.equal(p.invuln,.18);assert.deepEqual(e.slow,[.35,1.2]);
 const hp=e.hp;assert.equal(e.maxHp,184);assert.equal(hp,184-16*1.15);tower.update(.5,p);assert.equal(e.hp,hp);
});
test('all floor staircases are reachable on randomized bounded maps',()=>{
 const {G}=setup();let seed=1729;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let n=1;n<=150;n++){
  const m=G.V4TowerMap.generate((n-1)%50+1,random);
  const q=[[0,0]],seen=new Set(['0,0']);
  for(const [x,y] of q){
   for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
    const key=a+','+b;if(m.wall(a,b)||seen.has(key))continue;
    seen.add(key);q.push([a,b]);
   }
  }
  assert.ok(seen.has(m.ex+','+m.ey));assert.ok(m.wall(m.radius+1,0));
 }
});

test('Lulu sidesteps the player and notices danger without adding hits',()=>{
 const {tower,p,start}=setup();start('133');tower.update(.02,p);
 p.hp=20;
 for(let i=0;i<180;i++){
  p.x+=i<120?-2:2;
  tower.update(1/60,p);
  const {x,y}=tower.lulu.position;
  assert.ok(Math.hypot(x-p.x,y-p.y)>50);
 }
 assert.equal(tower.lulu.position.notice,'♥');
});
test('telegraphs follow fixed geometry, allow dodges and apply one hit per cast',()=>{
 const {G}=setup(),b=G.V4Guardians;
 for(let i=0;i<5;i++){
  const e={x:0,y:0,hp:100,maxHp:100,dmg:40},a={spell:{i,e,cool:0,flash:0,cast:0}};
  let hits=0;const p={x:130,y:0,maxHp:100,hurt:n=>{assert.equal(n,30);hits++;}};
  b.tick(a,.1,p);assert.equal(hits,0);assert.ok(a.spell.zones.some(z=>b.inside(z,p)));
  b.tick(a,2,p);assert.equal(hits,1);
  b.tick(a,5,p);p.x=390;p.y=300;b.tick(a,2,p);assert.equal(hits,1);
 }
});

test('floor 7 admits exactly 65 enemies, including burst and dying actors',()=>{
 const {G,tower,p,start,clear}=setup();start();
 for(let i=1;i<=6;i++)clear(i);
 const all=G.EnemyMgr.all();G.World.isFree=()=>true;
 let spawned=0;
 function spawn(){
  assert.equal(tower.acceptEnemy(false),true);
  const e={hp:1,x:0,y:0};all.push(e);spawned++;return e;
 }
 tower.populate(spawn,p,30);assert.equal(all.length,65);
 for(let i=0;i<65;i++){
  all[0].dead=true;
  assert.equal(tower.acceptEnemy(false),false);
  tower.populate(spawn,p,30);all.shift();p.kills++;
  tower.populate(spawn,p,30);
 }
 tower.update(.01,p);
 assert.equal(tower.exitOpen,true);assert.equal(spawned,65);assert.equal(all.length,0);
});

test('two bells heal once, coins only on exit and no payout on timeout',()=>{
 for(const expire of [true,false]){
  const {tower,p,save,start,clear}=setup();start();
  for(let n=1;n<5;n++)clear(n);
  p.hp=50;tower.update(expire?26:.1,p);
  for(const x of [400,-368,400,-368]){p.x=x;p.y=16;tower.update(.1,p);}
  assert.equal(p.hp,expire?50:65);assert.equal(save.coins,0);
  clear(5);assert.equal(save.coins,expire?0:150);
 }
});

test('all modes: full clears pay scaled rewards and fresh clocks each floor',()=>{
 for(const [i,points,coins,t1,t10] of [[0,175,500,8,1],[1,210,600,17,1],[2,245,700,16,2]]){
  const {save,start,clear,advance}=setup(i);start('0',false,i);
  for(let n=1;n<=50;n++){clear(n);advance(1000);}
  assert.equal(save.pkmsvvV4Tower.points,points);
  assert.equal(save.coins,coins);assert.deepEqual([save.tickets.t1,save.tickets.t10],[t1,t10]);
  assert.equal(save.pkmsvvV4Tower.nextEntry,100000+43200000);
 }
});
test('entry charges even on quitting, timeout beats exit and HP scales only once',()=>{
 for(const [i,seconds,hp] of [[0,240,184],[1,180,208],[2,180,240]]){
  const {tower,G,start,p,save,advance}=setup(i);start('0',false,i);
  assert.equal(save.pkmsvvV4Tower.nextEntry,undefined);
  const enemy={hp:100,maxHp:100,dmg:10};G.EnemyMgr.all=()=>[enemy];
  tower.update(.1,p);assert.equal(save.pkmsvvV4Tower.nextEntry,43300000);
  tower.update(seconds-.2,p);assert.equal(tower.active,true);
  assert.equal(enemy.maxHp,hp);assert.equal(enemy.hp,hp);assert.equal(enemy.dmg,11.5);
  p.kills=35;p.x=tower.map.x;p.y=tower.map.y;
  tower.update(.1,p);assert.equal(tower.active,false);assert.equal(rules.lane(save.pkmsvvV4Tower,i).highest,0);
  advance(43199999);start();assert.equal(tower.active,false);
  advance(1);start();tower.update(.1,p);tower.finish();start();assert.equal(tower.active,false);
 }
});
test('failed entry write cancels the run and leaves no cooldown',()=>{
 const {G,tower,start,p,save}=setup();start();G.DB.commit=()=>false;tower.update(.1,p);
 assert.equal(tower.active,false);assert.equal(save.pkmsvvV4Tower.nextEntry,undefined);
});

test('adversity telegraphs are avoidable, do not track and stop on completion',()=>{
 const {tower,p,start}=setup(2);start('0',false,2);
 const hits=[];p.hurt=n=>hits.push(n);
 tower.update(6,p);p.x+=80;tower.update(1.61,p);
 assert.deepEqual(hits,[]);
 tower.update(7,p);tower.update(1.61,p);
 assert.deepEqual(hits,[12]);
 p.kills=35;tower.update(.1,p);tower.update(8,p);tower.update(2,p);
 assert.deepEqual(hits,[12]);
});

test('all fourteen Shadow minis rotate before the mode-specific Mega',()=>{
 const {G}=setup(),pick=G.V4Guardians.pick;
 for(const [i,mode] of rules.modes.entries()){
  const seen=new Set();
  for(let n=1;n<50;n++){
   const f=rules.floor(n);
   if(['elite','boss'].includes(f.kind))for(let j=0;j<f.goal;j++){
    const [dex,sheet]=pick(n,j,mode);assert.equal(sheet,0);seen.add(dex);
   }
  }
  assert.equal(seen.size,14);
  assert.equal(pick(50,0,mode)[1],[10901,12014,12012][i]);
 }
});

test('Shadow base stats rise with the floor, never with the spell index',()=>{
 const {G,p}=setup(),mode=rules.modes[2];
 let def;
 G.Spawner.towerBoss=(_,t,d)=>{def=d;return null;};
 let last=0;
 for(let n=1;n<=50;n++){
  const f=rules.floor(n);
  if(!['elite','boss'].includes(f.kind))continue;
  let first;
  for(let count=0;count<f.goal;count++){
   G.V4Guardians.spawn({mode,f,count},p);
   assert.ok(def.hp>=last);
   if(first)assert.deepEqual([def.hp,def.dmg],[first.hp,first.dmg]);
   first=def;last=def.hp;
  }
 }
 assert.equal(last,5600);
});
