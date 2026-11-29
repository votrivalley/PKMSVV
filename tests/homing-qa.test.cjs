'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-homing-qa.js'),'utf8');
const RAD=Math.PI/180;
function setup(){
 const player={x:0,y:0},G={Game:{player},Coop:{active:false},PKMSVVQuickRegion:{active:true}};
 vm.runInNewContext(source,{G});
 const api=G.PKMSVVHomingQA;
 const shot=(id='mist-ball',props={})=>({src:{id},owner:player,friendly:true,homing:5,x:0,y:0,vx:270,vy:0,dmg:13,life:2,r:8,hits:new Set(),...props});
 const enemy=(id,x,y,props={})=>({id,x,y,cy(){return this.y;},...props});
 return {G,player,api,shot,enemy};
}
test('all four exact moves, no change to the original shot damage/life/count/owner',()=>{
 const f=setup();
 for(const id of ['confusion','psychic','mist-ball','psystrike']){
  const p=f.shot(id),e=f.enemy(1,120,120);
  assert.equal(f.api.steer(p,1/30,[e],f.player),true);
  assert.ok(p.vy>0);
  assert.ok(Math.atan2(p.vy,p.vx)<=f.api.RATES[id]*RAD/30+1e-10);
  assert.ok(Math.hypot(p.vx,p.vy)<=270+1e-10);
  assert.equal(p.dmg,13);assert.equal(p.life,2);assert.equal(p.owner,f.player);assert.equal(p.src.id,id);
 }
});
test('no reverse chase, no acquisition past 300, no stale already-hit target',()=>{
 const f=setup(),p=f.shot(),targets=[f.enemy(1,-80,0),f.enemy(2,301,0),f.enemy(3,40,10,{dead:true}),f.enemy(4,30,20,{friendly:true}),f.enemy(5,10,5)];
 p.hits.add(5);
 for(let n=0;n<10;n++)assert.equal(f.api.steer(p,1/30,targets,f.player),true);
 assert.equal(p.vx,270);assert.equal(p.vy,0);assert.equal(f.api.info(p).targetId,null);
 assert.ok(f.api.info(p).scans<=4);
});
test('lock does not switch to a closer target until invalid, then bounded reacquisition',()=>{
 const f=setup(),p=f.shot(),a=f.enemy(1,100,45),b=f.enemy(2,30,-5);
 f.api.steer(p,.033,[a],f.player);
 for(let i=0;i<5;i++)f.api.steer(p,.033,[b,a],f.player);
 assert.equal(f.api.info(p).targetId,1);assert.equal(f.api.info(p).scans,1);
 a.dead=true;for(let i=0;i<5;i++)f.api.steer(p,.033,[a,b],f.player);
 assert.equal(f.api.info(p).targetId,2);assert.equal(f.api.info(p).scans,2);
});
test('fast lateral targets cannot pull a shot around its launch direction',()=>{
 const f=setup(),p=f.shot(),e=f.enemy(1,130,0);
 let max=0;
 for(let i=0;i<90;i++){
  const a=(30+i*3)*RAD;e.x=130*Math.cos(a);e.y=130*Math.sin(a);
  const old=Math.atan2(p.vy,p.vx);f.api.steer(p,1/30,[e],f.player);
  const next=Math.atan2(p.vy,p.vx);max=Math.max(max,Math.abs(next));
  assert.ok(Math.abs(next-old)<=f.api.RATES['mist-ball']*RAD/30+1e-8);
 }
 assert.ok(max>25*RAD&&max<=f.api.LAUNCH_LIMIT+1e-8);
});
test('other moves and excluded modes use the existing native path unchanged',()=>{
 const f=setup(),e=f.enemy(1,100,100);
 for(const p of [f.shot('moonblast'),f.shot('air-slash'),f.shot('mist-ball',{friendly:false}),f.shot('mist-ball',{ghost:true}),f.shot('mist-ball',{orb:true}),f.shot('mist-ball',{boom:1}),f.shot('mist-ball',{owner:{}})]){
  assert.equal(f.api.steer(p,.1,[e],f.player),false);assert.equal(p.vx,270);assert.equal(p.vy,0);
 }
 f.G.Coop.active=true;assert.equal(f.api.steer(f.shot(),.1,[e],f.player),false);f.G.Coop.active=false;
 f.G.PKMSVVArenaSolo={active:true,stage:'prep'};assert.equal(f.api.eligible(f.shot(),f.player),false);
 f.G.PKMSVVArenaSolo.stage='fight';assert.equal(f.api.eligible(f.shot(),f.player),true);
 f.G.PKMSVVArenaSolo.active=false;f.G.EggRush={active:true};assert.equal(f.api.eligible(f.shot(),f.player),false);
});
