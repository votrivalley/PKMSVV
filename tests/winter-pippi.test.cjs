'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/pkmsvv-pippi.js');
function fixture(){
 const stamp={active:true,mode:'solo',seasonId:'winter-lights-2026'};
 const G={PKMSVV_DECEMBER_EVENT_QA:true,PKMSVVSeason:{state:()=>stamp},
  Game:{state:'playing',player:{hp:100,maxHp:100,dead:false}},
  PKMSVVQuickRegion:{active:true},DB:{save:{coins:900,pkmsvvPippi:{xp:2}}}};
 return {G,stamp};
}
test('Pippi has twelve context-specific winter lines in each language, using only existing expressions',()=>{
 const {G}=fixture(),before=JSON.stringify(G.DB.save),seen=new Set();
 for(const event of ['cheer','tease','heal','chest']){
  const vi=P.speechPool(G,event,false),en=P.speechPool(G,event,true);
  assert.equal(vi.key,'winter:'+event);assert.equal(en.key,vi.key);
  assert.equal(vi.lines.length,3);assert.equal(en.lines.length,3);
  for(let i=0;i<3;i++){
   const [face,line]=vi.lines[i];assert.equal(en.lines[i][0],face);
   assert.match(line,/Noel|Giáng sinh|cây thông/);assert.match(en.lines[i][1],/Christmas/);
   assert.ok(['happy','proud','wink','love','shock'].includes(face));
   assert.ok(line.length<=115);assert.notEqual(line,en.lines[i][1]);seen.add(line);
  }
 }
 assert.equal(seen.size,12);assert.equal(JSON.stringify(G.DB.save),before);
});
test('Story, tutorial, boss, urgent warnings, bond and revive retain exact classic lines',()=>{
 const {G}=fixture();
 for(const e of ['intro','tutorial','boss','danger','shield','bond','revive','evolve','sleep','cousin','buff','slow','item']){
  const on=P.speechPool(G,e);G.PKMSVV_DECEMBER_EVENT_QA=false;
  const off=P.speechPool(G,e);G.PKMSVV_DECEMBER_EVENT_QA=true;
  assert.deepEqual(on,off);assert.equal(on.key,e);
 }
});
test('Seasonal variants fail closed outside a valid native solo winter run',()=>{
 const scenarios=[
  ({G})=>{G.PKMSVV_DECEMBER_EVENT_QA=false;},
  ({G})=>{delete G.PKMSVVSeason;},
  ({G})=>{G.PKMSVVSeason.state=()=>null;},
  ({stamp})=>{stamp.active=false;},
  ({stamp})=>{stamp.seasonId='mist-memory-2026';},
  ({stamp})=>{stamp.mode='coop';},
  ({G})=>{G.Coop={active:true};},
  ({G})=>{G.Royale={active:true};},
  ({G})=>{G.EggRush={active:true};},
  ({G})=>{G.PKMSVVArenaSolo={active:true};},
  ({G})=>{G.PKMSVVChampionArena={active:true};},
  ({G})=>{G.Rift={inArena:true};},
  ({G})=>{G.Judgment={active:true};},
  ({G})=>{G.PKMSVVBerryRescue={active:true};},
  ({G})=>{G.PKMSVVQuickRegion.active=false;},
  ({G})=>{G.Game.state='paused';},
  ({G})=>{G.Game.player.dead=true;}
 ];
 for(const mutate of scenarios){
  const f=fixture();mutate(f);assert.equal(P.speechPool(f.G,'cheer').key,'cheer');
 }
});
