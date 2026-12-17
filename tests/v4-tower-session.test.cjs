'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const rules=require('../src/v4/tower-core.cjs');
function setup(){
 const save={pkmsvvChapter10Done:true,coins:0,pkmsvvCoopLab:{coopCoins:9999}},list=node(),body=node();
 function node(){return {style:{},children:[],append(c){this.children.push(c);},insertBefore(c){this.append(c);},add(c){this.append(c);},setAttribute(){},showModal(){},remove(){},close(){this.onclose();}};}
 const document={body,createElement:node,querySelector:()=>list,getElementById:()=>list.children[0]};
 const p={hp:100,maxHp:100,x:0,y:0,kills:0,level:2};
 let enemies=[];
 const G={DB:{save,commit:()=>true},Coop:{},Game:{state:'ui',startRun(){this.state='playing';}},
  Flow:{goMenu(){G.Game.state='ui';}},UI:{hideAll(){},toast(){}},
  PKMSVVTowerRules:rules,PKMSVVV4PrestigeStore:{beginTower(){},cancelTower(){},stageTowerFloor(player,s,n){s.pkmsvvV4Prestige={floor:n};}},
  EnemyMgr:{clear(){enemies=[];},all:()=>enemies},Enemies:{BOSSES:[{}]},Hazards:{clear(){}},Projectiles:{clear(){}},
  Spawner:{reset(){},update(){},towerBoss(){const e={hp:100,maxHp:100,x:500,y:500,boss:true};enemies.push(e);return e;}},
  Sprites:{Animator:class{update(){}},preload(){}},FX:{ring(){}}};
 const ctx=vm.createContext({G,document,Option:class{},confirm:()=>true,setInterval(){}});
 for(const file of ['lulu','tower'])vm.runInContext(fs.readFileSync('src/v4/'+file+'.js','utf8'),ctx);
 const tower=G.V4Tower;tower.sync();
 function lobby(){list.children[0].onclick();return body.children.at(-1).children;}
 lobby().find(e=>e.textContent==='Meet Lulu').onclick();
 function start(option='0',resume=false){
  const d=lobby();d[3].value=option;
  (resume?d[4]:d.find(e=>e.id==='tower-start')).onclick();
 }
 function clear(n){
  const f=rules.floor(n);tower.update(.01,p);
  if(f.kind==='kills'){p.kills+=f.goal;tower.update(.01,p);}
  else if(f.kind==='survival')tower.update(f.goal,p);
  else for(let i=0;i<f.goal;i++){
   const target=enemies.at(-1);target.hp=0;target.dead=true;tower.update(.01,p);
  }
 }
 return {G,tower,p,save,start,clear,lobby};
}
test('simulated 50 floors, exact checkpoints, repeat rewards and rollback',()=>{
 const {G,tower,p,save,start,clear}=setup();
 start();for(let i=1;i<=50;i++){clear(i);assert.equal(save.pkmsvvV4Tower.highest,i);}
 assert.equal(tower.active,false);assert.equal(save.coins,500);
 start('0',true);for(let i=41;i<=50;i++)clear(i);
 assert.equal(save.coins,500);assert.equal(tower.active,false);
 start();const before=JSON.stringify(save);G.DB.commit=()=>false;clear(1);
 assert.equal(tower.active,false);assert.equal(JSON.stringify(save),before);
});
test('statue is atomic, automated form changes share cooldown, no Pippi with Lulu',()=>{
 const {G,tower,p,save,start,lobby}=setup();
 const buy=lobby().at(-2);G.DB.commit=()=>false;buy.onclick();
 assert.equal(save.pkmsvvCoopLab.coopCoins,9999);assert.equal(save.pkmsvvV4Tower.legendary,undefined);
 G.DB.commit=()=>true;buy.onclick();buy.onclick();assert.equal(save.pkmsvvCoopLab.coopCoins,0);
 start('auto');tower.update(.01,p);assert.equal(tower.lulu.name,'Jolteon');
 p.hp=20;tower.update(1,p);assert.equal(tower.lulu.name,'Jolteon');
 tower.update(10,p);assert.equal(tower.lulu.name,'Umbreon');tower.finish();
 start();assert.equal(tower.lulu,null);
});
