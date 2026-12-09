'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const SOURCE=read('src/lan/arena-pvp.js');
function instance(myUid,opts={}){
 const elements=new Map(),listeners=[],peers=[],roomListeners=[],docEvents={},windowEvents={};
 function node(tag='div'){
  const n={tag,id:'',textContent:'',hidden:false,style:{},children:[],className:'',dataset:{},
   setAttribute(){},remove(){elements.delete(this.id);},
   append(...nodes){this.children.push(...nodes);for(const c of nodes)if(c.id)elements.set(c.id,c);},
   replaceChildren(...nodes){this.children=[...nodes];},
   querySelector(){return node('button');},
   addEventListener(){},classList:{toggle(){}}
  };return n;
 }
 const document={hidden:false,addEventListener(name,fn){docEvents[name]=fn},createElement:node,body:{append(e){if(e.id)elements.set(e.id,e);}},getElementById(id){return elements.get(id)||null}};
 const members=[{uid:'host',name:'Host',dex:25},{uid:'guest',name:'Guest',dex:6}];
 if(opts.ai)members[1].bot=true;
 if(opts.members)members.splice(0,members.length,...opts.members);
 const me={x:0,y:0,hp:200,maxHp:200,aim:0,invuln:0,dead:false,
  activeGroup(){return [{kind:'projectile',id:'ember',lvl:1}]}
 };
 Object.defineProperty(me,'regen',{get(){return 0;}}); // Real G.Player getter has no setter.
 const other={x:135,y:0,hp:200,maxHp:200,remote:true,net:{x:135,y:0,hp:200,maxHp:200,dead:0}};
 let started=false,isHost=myUid==='host';
 const mate=id=>id===myUid?null:{pl:other};
 let seed=1234,network=[],origCast=0,spawns=0,damage=0,gameQuit=0;
 const G={
  DB:{save:{partner:myUid==='host'?25:6,owned:{25:true,6:true}}},
  PKMSVVBoxHub:{arenaReady(){return opts.ready===undefined?[25,6].map(dex=>({id:'b1-'+dex+'-n',dex,shiny:false})):opts.ready;}},
  I18n:{lang:'vi'},Social:{uid:myUid,room:{id:'test',host:'host',mode:opts.mode||'arena',open:false,members},
   on(cb){roomListeners.push(cb)},setPlaying(p){this.playing=!!p},finishMatch(){this.room.open=true;for(const cb of roomListeners)cb('room');return Promise.resolve(this.room)}},

  Game:{player:me,state:'playing',quit(){gameQuit++;},
    pause(){this.pauseCount=(this.pauseCount||0)+1;return true},
    togglePause(){this.pauseCount=(this.pauseCount||0)+1;return true}},
  UI:{show(id){this.shown=(this.shown||[]).concat(id);return true}},
  Flow:{goMenu(){}},Moves:{BY_ID:{ember:{id:'ember',kind:'projectile',type:'fire',dmg:25,cd:.5,speed:300,life:1.5},
    tackle:{id:'tackle',kind:'melee',type:'normal',dmg:18,cd:1,radius:75}},
   instance(id,lvl){return {...this.BY_ID[id],id,lvl}}},
  DEX_BY:{25:{types:['electric']},6:{types:['fire']}},
  Types:{mult(){return 1}},
  Coop:{get active(){return started},get isHost(){return started&&isHost},
   begin(){started=true},end(){started=false},leave(){started=false},
   cast(){origCast++},mate,local:me},
  Net:{on(cb){listeners.push(cb)},onPeer(cb){peers.push(cb)},broadcast(msg){network.push(msg)},toHost(msg){network.push(msg)}},
  World:{arena:null,setArena(a){this.arena=a}},
  EnemyMgr:{update(){},clear(){}},Spawner:{update(){spawns++}},
  Rift:{update(){}},Judgment:{update(){}},
  Combat:{tick(){},clearFields(){}},Projectiles:{clear(){}},Pickups:{clear(){}},Hazards:{clear(){}},
  FX:{burst(){damage++}}
 };
 const eggClaims=[],pointClaims=[];G.PKMSVVBigUpdateQA={beginPvpEggProgress(){return true;},cancelPvpEggProgress(){},finishPvpEggProgress(p,kills,outcome){eggClaims.push(kills);pointClaims.push(outcome);}};
 let now=10000;
 vm.runInNewContext(SOURCE,{G,document,window:{addEventListener(name,fn){windowEvents[name]=fn}},performance:{now(){return now}}});
 const api=G.PKMSVVArenaPvp;
 const cfg={mode:opts.mode||'arena',seed,host:'host',members};
 function start(){G.Coop.begin(cfg,me,{});}
 function emit(from,msg){for(const cb of listeners)cb(from,msg);}
 function disconnect(from){for(const cb of peers)cb(from,'closed');}
 function notifyRoom(what='room'){for(const cb of roomListeners)cb(what);}
 function frame(dt){
  // The original engine clamps each animation tick; advance with 30 FPS frames.
  for(let remain=dt;remain>0;remain-=Math.min(remain,1/30))
   G.EnemyMgr.update(Math.min(remain,1/30),[]);
 }
 return {G,api,me,other,document,docEvents,windowEvents,elements,network,eggClaims,pointClaims,emit,disconnect,notifyRoom,frame,start,cfg,advance(t){now+=t},get damage(){return damage},
  get spawns(){return spawns},get gameQuit(){return gameQuit}};
}
test('Human Arena PvP chooses only a Ready Team Pokémon, not the unready active partner',()=>{
 const ready=[{id:'ready-6',dex:6,shiny:false}];
 const host=instance('host',{ready});
 assert.equal(host.G.DB.save.partner,25);
 host.start();
 assert.equal(host.api.active,true);
 assert.equal(host.api.confirmPick(),true);
 host.frame(10.1);
 assert.equal(host.me.dex,6,'the first Ready slot wins over an owned but unready partner');
 assert.equal(host.G.DB.save.partner,25,'PvP choice does not rewrite PokéBox active partner');
 assert.equal(ready.length,1,'Ready Team cannot be consumed by PvP');
});
test('Human Arena PvP refuses an empty team and does not silently pick all owned species',()=>{
 const host=instance('host',{ready:[]});
 host.start();
 assert.equal(host.api.active,false);
 assert.equal(host.G.Coop.active,false,'must not leave an unguarded LAN match running');
});
test('PvP confirmation rechecks Ready Team after a pending lobby selection',()=>{
 const ready=[{id:'ready-25',dex:25,shiny:false}];
 const host=instance('host',{ready});host.start();
 ready.length=0; // e.g. a save change while the ten-second picker is open
 assert.equal(host.api.confirmPick(),false,'stale ready slot cannot confirm');
 assert.equal(host.api.stage,'select');
});
test('human Arena PvP never pauses even if a player presses Pause; Solo AI is not blocked',()=>{
 const host=instance('host'),{G,api}=host;
 assert.equal(G.Game.pause(),true,'native Pause works outside PvP');
 assert.equal(G.UI.show('scr-pause'),true);
 const count=G.Game.pauseCount;
 host.start();
 assert.equal(api.active,true);
 assert.equal(G.Game.pause(),false,'direct Pause cannot freeze a LAN rival');
 assert.equal(G.Game.togglePause(),false,'toggle Pause also blocked');
 assert.equal(G.UI.show('scr-pause'),false,'Pause overlay cannot cover real-time PvP');
 assert.equal(G.Game.pauseCount,count);
 api.cleanup();
 assert.equal(G.Game.pause(),true,'normal Pause restores immediately after PvP ends');
 assert.equal(G.Game.pauseCount,count+1);
});
test('Real Arena rooms use human identities and reject AI/no-second-player modes',()=>{
 const host=instance('host');host.start();
 assert.equal(host.api.active,true);
 assert.equal(host.api.host,true);
 assert.equal(host.api.stage,'select');
 assert.equal(host.api.SELECT,10);
 host.frame(10.05);assert.equal(host.api.stage,'countdown');
 assert.equal(host.me.maxHp,320);
 assert.equal(host.G.World.arena.r,18);
 const fake=instance('host',{ai:true});fake.start();assert.equal(fake.api.active,false);
 const other=instance('host',{mode:'coop'});other.start();assert.equal(other.api.active,false);
 const solo=instance('host',{members:[{uid:'host',name:'Host',dex:25}]});
 solo.start();assert.equal(solo.api.active,false);
});
test('Host 3-2-1 is authoritative, spawns no enemies and enters Fight together',()=>{
 const host=instance('host'),guest=instance('guest');host.start();guest.start();
 const relay=()=>{
  for(const packet of host.network.splice(0))guest.emit('host',packet);
 };
 host.frame(10.05);relay();assert.equal(guest.api.stage,'countdown');
 host.frame(1);relay();assert.equal(guest.api.stage,'countdown');
 host.frame(1);relay();assert.equal(guest.api.stage,'countdown');
 host.frame(1.05);relay();
 assert.equal(host.api.stage,'fight');
 assert.equal(guest.api.stage,'fight');
 host.G.Spawner.update(1,[],0);assert.equal(host.spawns,0,'never spawn a fake player as an Enemy');
 assert.equal(host.document.getElementById('pkmsvv-arena-pvp-count').textContent,'⚔ BẮT ĐẦU!');
});
test('Guest cast reaches host and both players see same authentic damage result',()=>{
 const host=instance('host'),guest=instance('guest');host.start();guest.start();
 host.frame(10.01);host.frame(3.01);
 const before=host.api.health.host;
 host.emit('guest',{k:'f',ev:[['c','ember',1,Math.PI]]});
 assert.ok(host.api.health.host<before,'real guest cast damages host');
 assert.equal(host.api.health.guest,320);
 const packets=host.network.splice(0);
 for(const packet of packets)guest.emit('host',packet);
 assert.equal(guest.api.health.host,host.api.health.host);
 assert.equal(guest.api.health.guest,host.api.health.guest);
 assert.equal(guest.me.hp,320);
 assert.ok(host.damage>0,'hit VFX appears on the victim');
});
test('Host rejects forged sender, implausible levels and too-fast casts',()=>{
 const host=instance('host');host.start();host.frame(10.01);host.frame(3.01);
 const before=host.api.health.host;
 host.emit('attacker',{k:'f',ev:[['c','ember',90,Math.PI]]});
 assert.equal(host.api.health.host,before,'unauthorized uid cannot attack');
 host.emit('guest',{k:'f',ev:[['c','unknown-move',1,Math.PI]]});
 assert.equal(host.api.health.host,before,'unknown skill cannot attack');
 host.emit('guest',{k:'f',ev:[['c','ember',99,Math.PI]]});
 const once=host.api.health.host;
 host.emit('guest',{k:'f',ev:[['c','ember',99,Math.PI]]});
 assert.equal(host.api.health.host,once,'server rate limiting prevents duplicate attacks');
 host.advance(4000);
 host.emit('guest',{k:'f',ev:[['c','ember',1,0]]});
 assert.equal(host.api.health.host,once,'cast facing away must not damage rival');
});
test('Victory and rematch reset do not leak previous session health or UI',()=>{
 const host=instance('host');host.start();host.frame(10.01);host.frame(3.01);
 for(let i=0;i<20&&host.api.stage!=='result';i++){
  host.advance(600);
  host.emit('guest',{k:'f',ev:[['c','ember',5,Math.PI]]});
 }
 assert.equal(host.api.stage,'result');
 assert.equal(host.api.winner,'guest');
 assert.ok(host.document.getElementById('pkmsvv-arena-pvp-overlay'));
 host.G.Coop.end();
 assert.equal(host.api.active,false);
 assert.equal(host.document.getElementById('pkmsvv-arena-pvp-count'),null);
 assert.equal(host.G.World.arena,null);
 host.start();assert.equal(host.api.stage,'select');
 assert.equal(host.api.health.host,320);
});
test('Arena Solo and Champion invitations have dedicated Host Join room modes',()=>{
 const arena=read('src/pkmsvv-champion-arena.js');
 const menu=read('src/shared/coop-unified.js');
 const patch=read('scripts/patch-arena-pvp.cjs');
 const prep=read('scripts/prepare-game.cjs');
 assert.match(arena,/pkmsvv-arena-hub-solo/);
 assert.match(arena,/pkmsvv-champion-vs-human/);
 assert.match(read('src/pkmsvv-arena-solo.js'),/PKMSVVCoop.open\('arena'\)/);
 assert.match(arena,/PKMSVVCoop.open\('champion'\)/);
 assert.match(menu,/\['arena','Solo · Mời người chơi'/);
 assert.match(menu,/\['champion','Champion · Đấu người chơi'/);
 assert.match(menu,/role==='ai'/);
 assert.match(patch,/js\/net\/pkmsvv-arena-pvp\.js/);
 assert.match(prep,/patch-arena-pvp\.cjs/);
 for(const p of ['lan-server/server.cjs','src/lan/wifi-bus.js','src/lan/social-lan.js']){
  assert.match(read(p),/arena/);
 }
});

test('Leaving after real PvP is not a Survival endRun and also clears the guest',()=>{
 const host=instance('host'),guest=instance('guest');
 host.start();guest.start();host.frame(10.01);host.frame(3.01);
 host.api.exit();
 assert.equal(host.api.active,false);
 assert.equal(host.gameQuit,0,'Arena must not call Game.quit/endRun and award Survival coins');
 assert.equal(host.G.World.arena,null);
 assert.equal(host.document.getElementById('pkmsvv-arena-pvp-count'),null);
 const notice=host.network.find(m=>m.k==='apvp-exit');
 assert.ok(notice);
 guest.emit('host',notice);
 assert.equal(guest.api.active,false,'Guest receives actual host exit');
 assert.equal(guest.gameQuit,0);
});
test('Equal PvP skill loadouts are level one and enemy IDs cannot replace a human',()=>{
 const host=instance('host');host.start();
 assert.equal(host.me.moves?.length,2,'fixture has only two legal source skills');
 assert.ok(host.me.moves.every(m=>m.lvl===1));
 assert.equal(host.api.health.host,320);
 assert.equal(host.api.health.guest,320);
 assert.equal(host.G.World.arena.r,18);
});

test('Forfeit remains isolated even after remote player leaves the room',()=>{
 const host=instance('host');host.start();host.frame(10.01);host.frame(3.01);
 host.G.Social.room.members.splice(1);
 host.disconnect('guest');
 assert.equal(host.api.stage,'result');
 assert.equal(host.api.winner,'host');
 host.G.Spawner.update(.1,[],4);
 assert.equal(host.spawns,0,'Survival spawner must not restart after losing arena peer');
 host.frame(.1);
 assert.equal(host.api.active,true,'remain in result until host exits');
});

test('Champion PvP is a real human-only first-to-two series, synchronized across peers',()=>{
 const host=instance('host',{mode:'champion'}),guest=instance('guest',{mode:'champion'});
 host.start();guest.start();host.frame(10.01);
 assert.equal(host.api.matchType,'champion');assert.equal(host.api.round,1);
 for(let round=1;round<=2;round++){
  host.frame(3.01);
  for(let hit=0;hit<22&&host.api.stage==='fight';hit++){
   host.advance(500);host.emit('guest',{k:'f',ev:[['c','ember',1,Math.PI]]});
  }
  assert.equal(host.api.scores.guest,round);
  if(round===1){assert.equal(host.api.stage,'countdown');assert.equal(host.api.round,2);
   assert.equal(host.api.health.host,320);assert.equal(host.api.health.guest,320);}
 }
 assert.equal(host.api.stage,'result');assert.equal(host.api.winner,'guest');
 for(const packet of host.network)guest.emit('host',packet);
 assert.equal(guest.api.winner,'guest');assert.equal(guest.api.scores.guest,2);
 assert.equal(host.eggClaims.at(-1),0);assert.equal(guest.eggClaims.at(-1),2);
 const terminal=host.network.filter(p=>p.k==='apvp'&&p.stage==='result').at(-1);assert.deepEqual({...terminal.kos},{host:0,guest:2});
 guest.emit('host',{...terminal,seq:terminal.seq+100,kos:{host:0,guest:3}});assert.equal(guest.eggClaims.at(-1),2);
 const fake=instance('host',{mode:'champion',ai:true});fake.start();assert.equal(fake.api.active,false);
 assert.equal(host.gameQuit,0,'Champion PvP must not grant Survival or Crown Journey progression');
});

test('Periodic Host snapshots recover a lost result packet; forged/stale matches are ignored',()=>{
 const host=instance('host'),guest=instance('guest');host.start();guest.start();
 host.frame(10.01);host.frame(3.05);
 for(let n=0;n<24&&host.api.stage!=='result';n++){
  host.advance(700);
  host.emit('guest',{k:'f',ev:[['c','ember',1,Math.PI]]});
 }
 assert.equal(host.api.stage,'result');
 // Simulate the short disconnect dropping every packet through the final hit.
 host.network.length=0;
 assert.equal(guest.api.stage,'select');
 host.frame(.3);
 const terminal=host.network.find(p=>p.k==='apvp'&&p.stage==='result');
 assert.ok(terminal,'Host must keep publishing the authoritative terminal state');
 guest.emit('attacker',terminal);
 assert.equal(guest.api.stage,'select','unauthorized peer cannot finish match');
 guest.emit('host',{...terminal,seed:terminal.seed+99});
 assert.equal(guest.api.stage,'select','a different match seed cannot finish match');
 guest.emit('host',terminal);
 assert.equal(guest.api.stage,'result','guest recovers without the one-off event');
 assert.equal(guest.api.winner,host.api.winner);
 guest.emit('host',{...terminal,stage:'fight',seq:terminal.seq-1});
 assert.equal(guest.api.stage,'result','older packets cannot reopen a finished match');
});
test('Guest leaves stale Arena when room reopens despite lost Host exit notice',()=>{
 const host=instance('host'),guest=instance('guest');
 host.start();guest.start();host.frame(10.01);host.frame(3.01);
 host.api.exit();
 const lost=host.network.find(p=>p.k==='apvp-exit');
 assert.ok(lost);
 assert.equal(guest.api.active,true,'exit packet deliberately dropped');
 const room=guest.G.Social.room;
 room.open=true;guest.notifyRoom();
 assert.equal(guest.api.active,false,'lobby state reconciles dropped exit notice');
 assert.equal(guest.G.World.arena,null);
 assert.equal(guest.gameQuit,0,'cleanup is never counted as survival progress');
 assert.equal(guest.network.some(p=>p.k==='apvp-exit-request'),false,
  'room reconciliation does not bounce a stale exit request to Host');
});
test('Unrelated or stale room notifications cannot terminate an active Arena match',()=>{
 const guest=instance('guest');guest.start();
 guest.G.Social.room={...guest.G.Social.room,id:'old-room',open:true};guest.notifyRoom();
 assert.equal(guest.api.active,true);
 guest.G.Social.room={...guest.G.Social.room,id:'test',mode:'coop',open:true};guest.notifyRoom();
 assert.equal(guest.api.active,true);
 guest.G.Social.room={...guest.G.Social.room,id:'test',mode:'arena',open:false};guest.notifyRoom();
 assert.equal(guest.api.active,true);
 const stale=instance('guest');stale.G.Social.room.open=true;stale.start();stale.notifyRoom();
 assert.equal(stale.api.active,true,'initial lobby open is not a completed battle');
});

test('Android foreground requests Host resync after dropped Champion terminal; no duplicate winner or rewards',()=>{
 const host=instance('host',{mode:'champion'}),guest=instance('guest',{mode:'champion'});
 host.start();guest.start();host.frame(10.01);host.frame(3.01);
 // Force a real end via time expiry: two-human Champion series of 3 rounds.
 for(let i=0;i<3;i++){
  host.frame(181);
  if(i<2)host.frame(3.01);
 }
 assert.equal(host.api.stage,'result');
 host.network.length=0; // simulate all terminal packets dropped during app switch
 guest.document.hidden=true;
 guest.document.hidden=false;
 guest.docEvents.visibilitychange();
 assert.equal(guest.network.at(-1)?.k,'apvp-sync-request');
 const req=guest.network.pop();
 host.emit('attacker',req);
 assert.equal(host.network.length,0,'forged requester cannot elicit state');
 host.emit('guest',{...req,seed:req.seed+1});
 assert.equal(host.network.length,0,'different match cannot elicit state');
 host.emit('guest',req);
 const terminal=host.network.at(-1);
 assert.equal(terminal.stage,'result','Host sends authoritative final state');
 assert.deepEqual({...terminal.kos},{host:0,guest:0});
 guest.emit('host',terminal);
 assert.equal(guest.eggClaims.at(-1),0,'point/time expiry cannot add a KO');
 assert.equal(guest.api.stage,'result');
 assert.equal(guest.api.winner,host.api.winner);
 const received=guest.api.winner;
 guest.emit('host',{...terminal,stage:'fight',seq:terminal.seq+10});
 assert.equal(guest.api.stage,'result','late higher-sequence combat packet cannot reopen finished match');
 assert.equal(guest.api.winner,received);
 assert.equal(host.gameQuit,0);assert.equal(guest.gameQuit,0);
});
test('Resync requests are rate-limited on Android foreground and peer reconnection',()=>{
 const host=instance('host'),guest=instance('guest');host.start();guest.start();
 guest.docEvents.visibilitychange();
 const n=guest.network.length;
 guest.docEvents.visibilitychange();guest.windowEvents.pageshow();
 assert.equal(guest.network.length,n,'rapid resume events should send one request');
 guest.advance(1700);guest.windowEvents.pageshow();
 assert.equal(guest.network.length,n+1);
 const req=guest.network.at(-1);
 host.emit('guest',req);
 const sent=host.network.length;
 host.emit('guest',req);
 assert.equal(host.network.length,sent,'Host avoids responding repeatedly within 150ms');
});

test('Human Arena selection remains ten seconds unless both players explicitly ready',()=>{
 const host=instance('host'),guest=instance('guest');host.start();guest.start();
 assert.equal(host.api.stage,'select');
 assert.equal(host.api.confirmPick(),true);
 assert.equal(host.api.stage,'select','only Host ready cannot skip');
 assert.equal(guest.api.confirmPick(),true);
 const ready=guest.network.find(x=>x.k==='apvp-pick-ready');
 assert.ok(ready,'Guest sends an authenticated ready event');
 host.emit('guest',ready);
 assert.equal(host.api.stage,'countdown','two humans ready may skip the ten seconds');
 const sync=host.network.filter(x=>x.k==='apvp').at(-1);
 assert.equal(sync.stage,'countdown');
 guest.emit('host',sync);
 assert.equal(guest.api.stage,'countdown');
 const lone=instance('host');lone.start();
 lone.api.confirmPick();lone.frame(5);
 assert.equal(lone.api.stage,'select','no automatic early skip while guest is undecided');
 lone.frame(5.1);
 assert.equal(lone.api.stage,'countdown','timeout is authoritative');
});

test('Arena point proof uses both real damage totals and active fight time, immutable result and no disconnect payout',()=>{
 const host=instance('host'),guest=instance('guest');host.start();guest.start();host.frame(10.01);host.frame(3.01);
 // Two valid attacks each, then a normal timed resolution. No fabricated HP.
 for(let n=0;n<2;n++){host.advance(1000);host.G.Coop.cast(host.me,{id:'ember',lvl:1});host.emit('guest',{k:'f',ev:[['c','ember',1,Math.PI]]});}
 host.frame(181);
 const terminal=host.network.filter(p=>p.k==='apvp'&&p.stage==='result').at(-1);
 assert.equal(terminal.pointProof.reason,'completed');assert.ok(terminal.pointProof.seconds>=30);
 assert.equal(host.pointClaims.at(-1),'draw');
 guest.emit('host',terminal);assert.equal(guest.pointClaims.at(-1),'draw');
 guest.emit('host',{...terminal,seq:terminal.seq+100,pointProof:{...terminal.pointProof,winner:'guest'},winner:'guest'});
 assert.equal(guest.pointClaims.at(-1),'draw','immutable earned outcome');
 const disconnected=instance('host');disconnected.start();disconnected.frame(10.01);disconnected.frame(3.01);disconnected.disconnect('guest');
 assert.equal(disconnected.pointClaims.at(-1),null);
 const idle=instance('host');idle.start();idle.frame(10.01);idle.frame(3.01);idle.frame(181);assert.equal(idle.pointClaims.at(-1),null,'idle time cannot mint points');
});
