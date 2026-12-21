'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const core=require('../src/pkmsvv-fossil-expedition-core.cjs');
function fixture(overrides={}){
 const root=[];
 const node=(tag)=>({
  tag,children:[],style:{},id:'',className:'',textContent:'',isConnected:false,
  setAttribute(){},append(...children){for(const c of children){c.isConnected=true;this.children.push(c);}},
  remove(){this.isConnected=false;const i=root.indexOf(this);if(i>=0)root.splice(i,1);},
  querySelector(query){const cls=query.startsWith('.')?query.slice(1):query;return this.children.find(c=>c.className===cls)||
   this.children.flatMap(c=>c.children||[]).find(c=>c.className===cls)||null;}
 });
 const document={
  body:{append(c){c.isConnected=true;root.push(c);}},
  createElement:node,
  getElementById(id){return root.find(c=>c.id===id)||null;},
  addEventListener(){}
 };
 const player={uid:'host',x:0,y:0,dead:false},room={id:'R1',host:'host',mode:'fossil_lab',
  members:[{uid:'host',bot:false},{uid:'ai',bot:true}]};
 const G={
  I18n:{lang:'vi'},Social:{uid:'host',room},
  Game:{state:'playing',player},Coop:{isHost:true,puppets(){return [];},broadcast(){}},
  World:overrides.World||{isFree(){return true;},isLiquid(){return false;},collide(){return false;}},
  Spawner:{say(){}},PKMSVVFossilExpeditionCore:core,
  EnemyMgr:{all(){return [];}}
 };
 const Image=class{constructor(){this.complete=true;this.naturalWidth=384;}};
 const code=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-fossil-expedition-native.js'),'utf8');
 vm.runInNewContext(code,{G,document,Image,console,Math,Number,Map,Set});
 const canvasText=[];
 const ctx={save(){},restore(){},translate(){},rotate(){},beginPath(){},arc(){},fill(){},
  stroke(){},moveTo(){},lineTo(){},closePath(){},fillRect(){},
  fillText(text){canvasText.push(String(text));},strokeText(){}};
 return {G,room,api:G.PKMSVVFossilExpedition,player,document,root,ctx,canvasText};
}
test('every unmined excavation has a world-edge direction arrow',()=>{
 const f=fixture();assert.equal(f.api.begin({mode:'fossil_lab'}),true);
 f.api.hud(f.ctx,1280,800);
 for(const id of ['1','2','3'])assert.ok(f.canvasText.includes(id),'missing dig-site arrow '+id);
 assert.ok(f.canvasText.some(t=>t.endsWith('px')),'arrows need distance readout');
 f.api.end();
});
test('ninth valid mining hit opens Rotom portrait SOS and replaces arrows',()=>{
 const f=fixture();assert.equal(f.api.begin({mode:'fossil_lab'}),true);
 const s=f.api.session;
 for(const site of s.sites)for(let i=0;i<3;i++){
  f.player.x=site.x;f.player.y=site.y;
  assert.equal(f.api.perform().ok,true,'each hit needs a genuine nearby player');
  s.clock+=1;s.elapsed+=1;
 }
 assert.equal(s.phase,'rescue');
 const box=f.document.getElementById('pkmsvv-rotom-distress');
 assert.ok(box,'Rotom SOS must be a visible chat card after collecting all nine fragments');
 assert.equal(box.style.display,'flex');
 assert.match(box.querySelector('.pkmsvv-rotom-message').textContent,/Cứu tôi với!/);
 f.canvasText.length=0;f.api.hud(f.ctx,1280,800);
 assert.ok(f.canvasText.includes('SOS'),'guidance should now point to Rotom rather than old sites');
 f.api.end();
 assert.equal(f.document.getElementById('pkmsvv-rotom-distress'),null,'clear SOS after leaving the mode');
});

test('Rotom starts outside tree collision and has more than one rescue approach',()=>{
 const tree={x:core.ROTOM_OFFSET[0],y:core.ROTOM_OFFSET[1]};
 const World={
  isFree(x,y,r){return Math.hypot(x-tree.x,y-tree.y)>Number(r)+95;},
  isLiquid(){return false;},collide(){return false;}
 };
 const f=fixture({World});
 assert.equal(f.api.begin({mode:'fossil_lab'}),true);
 const p=f.api.session.rotom;
 assert.equal(World.isFree(p.x,p.y,76),true,'rotom must not be placed in a tree');
 let approaches=0;
 for(let k=0;k<8;k++){
  const angle=k*Math.PI/4;
  if(World.isFree(p.x+Math.cos(angle)*55,p.y+Math.sin(angle)*55,20)&&
     World.isFree(p.x+Math.cos(angle)*108,p.y+Math.sin(angle)*108,22))approaches++;
 }
 assert.ok(approaches>=4,'rotom must be approachable from several directions');
 f.api.end();
});

test('host validates remote human mining with its own actor, independent cooldown and duplicate rejection',()=>{
 const f=fixture();f.room.members[1]={uid:'friend',bot:false};f.room.matchSerial=3;
 assert.equal(f.api.begin({mode:'fossil_lab'}),true);
 const s=f.api.session,site=s.sites[0],remote={uid:'friend',x:site.x,y:site.y,dead:false};
 assert.equal(f.api.remoteAction('friend',{...remote,x:site.x+1000},['fa','R1',3,1]).ok,false);
 assert.equal(f.api.remoteAction('friend',remote,['fa','R1',2,2]).ok,false);
 assert.equal(f.api.remoteAction('friend',remote,['fa','R1',3,2]).ok,true);
 assert.equal(f.api.remoteAction('friend',remote,['fa','R1',3,2]).reason,'duplicate');
 assert.equal(f.api.remoteAction('friend',remote,['fa','R1',3,3]).reason,'cooldown');
 f.player.x=site.x;f.player.y=site.y;
 assert.equal(f.api.perform().ok,true,'host has independent cooldown');
 s.clock+=1;s.elapsed+=1;
 assert.equal(f.api.remoteAction('friend',remote,['fa','R1',3,4]).ok,true);
 assert.equal(site.hits,3);assert.equal(s.events.find(e=>e.type==='specimens').uid,'friend');
});
test('guest sees native action button and sends only a request, without locally modifying objective',()=>{
 const f=fixture();f.room.members[1]={uid:'friend',bot:false};f.room.matchSerial=5;
 f.G.Social.uid='friend';f.player.uid='friend';f.G.Coop.isHost=false;
 f.G.Game.st={time:1};const sent=[];f.G.Coop.toHost=e=>sent.push(Array.from(e));
 assert.equal(f.api.begin({mode:'fossil_lab'}),true);
 const site=f.api.session.sites[0];f.player.x=site.x;f.player.y=site.y;
 f.api.hud(f.ctx,1280,800);
 assert.equal(f.document.getElementById('pkmsvv-fossil-expedition-action').style.display,'block');
 assert.equal(f.api.perform().pending,true);
 assert.deepEqual(sent,[['fa','R1',5,1]]);assert.equal(site.hits,0);
 assert.equal(f.api.perform().reason,'cooldown');
});

test('Fossil: simultaneous KOs recover independently at three seconds; guide resets',()=>{
 const f=fixture(),api=f.api;
 assert.ok(api.begin({mode:'fossil_lab'}));
 const party=[f.player,{lanBot:true}];
 for(const p of party){
  p.dead=true;p.revive=function(frac){this.dead=false;this.health=frac;this.reviveT=0;};
  api.autoRevive(p,2.99);assert.equal(p.dead,true);
 }
 for(const p of party){api.autoRevive(p,.01);assert.equal(p.dead,false);assert.equal(p.health,.5);}
 f.api.hud(f.ctx,1280,800);
 const [toggle,body]=f.document.getElementById('fossil-guide').children;
 assert.equal(body.hidden,true);toggle.onclick();assert.equal(body.hidden,false);
 toggle.onclick();assert.equal(body.hidden,true);api.end();
 assert.equal(f.document.getElementById('fossil-guide'),null);
});
