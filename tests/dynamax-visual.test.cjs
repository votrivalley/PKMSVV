'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-dynamax-visual.js'),'utf8');
function fixture(){
 class Animator{draw(ctx,x,y,o){ctx.push({x,y,...o});if(ctx.fail)throw Error('native draw');return 'sprite';}}
 class Player{constructor(){this.x=8;this.y=9;this.anim=new Animator();this.invuln=.5;this.hp=100;this.dead=false;this.opts={alpha:.45,flash:true,softFlash:true};}
 draw(ctx){return this.anim.draw(ctx,this.x,this.y,this.opts);}}
 const p=new Player(),G={Player,Sprites:{Animator},Game:{player:p},PKMSVVSpecialPowerQA:{state:a=>a===p?{id:a.power}:null},PKMSVVRaidPartyQA:{selectedPower:a=>a.raidPower}};
 vm.runInNewContext(source,{G});return {G,p,Animator,Player};
}
test('Dynamax equipped, active, and raid mirror render at stable opacity; native state and softFlash are untouched',()=>{
 const {p,Player}=fixture(),before={...p.opts};
 p.power='dynamax';let out=[];assert.equal(p.draw(out),'sprite');assert.equal(out[0].alpha,1);assert.equal(out[0].flash,true);assert.equal(out[0].softFlash,true);assert.deepEqual(p.opts,before);assert.equal(p.invuln,.5);assert.equal(p.hp,100);
 p.power='mega';out=[];p.draw(out);assert.equal(out[0].alpha,.45);
 p._pkmsvvSpecialPowerActive='dynamax';out=[];p.draw(out);assert.equal(out[0].alpha,1);
 delete p._pkmsvvSpecialPowerActive;p._pkmsvvRaidDmaxVisual={};out=[];p.draw(out);assert.equal(out[0].alpha,1);
 delete p._pkmsvvRaidDmaxVisual;const peer=new Player();peer.raidPower='dynamax';out=[];peer.draw(out);assert.equal(out[0].alpha,1);
 peer.raidPower='terastal';out=[];peer.draw(out);assert.equal(out[0].alpha,.45);
});
test('preserve dead actors, other fade values, menus, other actor alpha and exception cleanup',()=>{
 const {p,Animator,Player}=fixture();p.power='dynamax';let out=[];p.opts.alpha=.3;p.draw(out);assert.equal(out[0].alpha,.3);
 p.opts.alpha=.45;p.dead=true;out=[];p.draw(out);assert.equal(out[0].alpha,.45);
 p.dead=false;p.invuln=0;out=[];p.draw(out);assert.equal(out[0].alpha,.45);
 p.invuln=.4;out=[];new Animator().draw(out,p.x,p.y,{alpha:.45});assert.equal(out[0].alpha,.45);
 out=[];out.fail=true;assert.throws(()=>p.draw(out),/native draw/);
 out=[];new Animator().draw(out,p.x,p.y,{alpha:.45});assert.equal(out[0].alpha,.45);
 const other=new Player();out=[];other.draw(out);assert.equal(out[0].alpha,.45);
});
test('single shared source installation is wired before compilation',()=>{
 const script=fs.readFileSync(path.join(__dirname,'../scripts/prepare-game.cjs'),'utf8');
 assert.ok(script.includes("path.join(project,'src','pkmsvv-dynamax-visual.js')"));
 assert.ok(script.indexOf("path.join(project,'src','pkmsvv-dynamax-visual.js')")<script.indexOf("path.join(game, 'tools', 'build.js')"));
});

test('active giant forms suppress repeated sprite flash without mutating render options or combat state',()=>{
 const {p}=fixture();p.power='dynamax';
 for(const id of ['dynamax','gigantamax']){
  p._pkmsvvSpecialPowerActive=id;
  for(const alpha of [1,.45,1,.45]){
   p.opts={alpha,flash:true,softFlash:true};const out=[];p.draw(out);
   assert.equal(out[0].alpha,1);assert.equal(out[0].flash,false);
   assert.equal(p.opts.flash,true);assert.equal(p.opts.alpha,alpha);assert.equal(p.invuln,.5);assert.equal(p.hp,100);
  }
 }
 delete p._pkmsvvSpecialPowerActive;p.opts={alpha:1,flash:true,softFlash:true};const out=[];p.draw(out);assert.equal(out[0].flash,true);
});
