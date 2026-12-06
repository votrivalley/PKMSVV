'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../src/lan/rift-resync.js'),'utf8');
const cfg={mode:'coop',seed:3411,host:'host'},arena={tx:5500,ty:5501,r:11,dex:25,type:'electric',shiny:false};
const ts=48,ax=arena.tx*ts+ts/2,ay=arena.ty*ts+ts/2;
function fixture(host=false){
 const enemies=new Map(),room={id:'room-x',host:'host',mode:'coop',open:false,matchSerial:1,members:[{uid:'host'},{uid:'guest'}]};
 const G={LanBus:{},Social:{room},Coop:{active:true,isHost:host},Game:{state:'playing'},Tiles:{T:16},Sprites:{PX:3},DEX_BY:{25:{dex:25,rarity:3,types:['electric']},150:{dex:150,leg:true,rarity:5,types:['psychic']}},SPRITE_META:{25:{a:{Idle:1,Walk:1}},150:{a:{Idle:1,Walk:1}}},EnemyMgr:{
  get:id=>enemies.get(id),addRemote(o){const e={...o,remote:true,maxHp:o.hp,net:{x:o.x,y:o.y}};enemies.set(e.id,e);return e;}
 },Rift:{arena:null,onEvent(ev){if(G.PKMSVVCoopRiftResync.allowArenaEvent(ev[1]))this.arena={...ev[1],bossId:0,phase:'fight',t:0};}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-rift-roster.js'),'utf8'),{G});
 vm.runInNewContext(src,{G});
 const api=G.PKMSVVCoopRiftResync;
 assert.equal(api.begin(cfg,host?'host':'guest',host),true);
 const packet=(seq=1,extra={})=>({pkmsvvRiftSync:{v:1,room:room.id,host:'host',serial:1,seed:cfg.seed,seq,
  fight:{arena:{...arena},t:13,boss:{id:91,dex:25,x:ax,y:ay,boss:true,shiny:false,hp:2100,maxHp:3200,dmg:40,beh:'ranged'}},...extra}});
 return {G,api,enemies,room,packet};
}
test('missing entry and boss copy recover once at real host HP; next frame updates same actor',()=>{
 const h=fixture();const f=h.packet();
 assert.equal(h.api.accept(f),true);assert.equal(h.api.apply(f),true);
 const e=h.enemies.get(91);assert.equal(e.hp,2100);assert.equal(e.maxHp,3200);assert.equal(e.remote,true);assert.equal(e.legend,true);
 assert.equal(h.G.Rift.arena.bossId,91);assert.equal(h.G.Rift.arena.t,13);
 const next=h.packet(2);next.pkmsvvRiftSync.fight.boss.hp=1800;
 assert.equal(h.api.accept(next),true);assert.equal(h.api.apply(next),true);assert.equal(h.enemies.get(91),e);assert.equal(e.hp,1800);
 assert.equal(h.api.accept(f),false);assert.equal(h.api.apply(f),false);assert.equal(e.hp,1800);
 assert.equal(h.api.status().entries,1);assert.equal(h.api.status().bosses,1);
});
test('wrong room/host/seed/serial and stale frames never enter, mutate HP or award anything',()=>{
 const h=fixture();for(const extra of [{room:'bad'},{host:'other'},{serial:2},{seed:9},{v:0}]){
  const f=h.packet(1,extra);assert.equal(h.api.accept(f),false);assert.equal(h.api.apply(f),false);
 }
 assert.equal(h.G.Rift.arena,null);assert.equal(h.enemies.size,0);
 const good=h.packet();assert.equal(h.api.accept(good),true);h.api.apply(good);
 h.room.host='new';assert.equal(h.api.accept(h.packet(2)),false);assert.equal(h.api.status().updates,1);
});
test('no snapshot replay into a won/finished arena; no choice teleport or boss substitution',()=>{
 const h=fixture(),f=h.packet();h.G.Game.state='levelup';
 assert.equal(h.api.accept(f),true);assert.equal(h.api.apply(f),false);assert.equal(h.G.Rift.arena,null);
 h.G.Game.state='playing';const next=h.packet(2);assert.equal(h.api.accept(next),true);assert.equal(h.api.apply(next),true);
 h.G.Rift.arena.phase='won';const won=h.packet(3);assert.equal(h.api.accept(won),true);assert.equal(h.api.apply(won),false);
 h.G.Rift.arena=null;assert.equal(h.api.allowArenaEvent(arena),false);const stale=h.packet(4);assert.equal(h.api.accept(stale),true);assert.equal(h.api.apply(stale),false);
 assert.equal(h.api.status().entries,1);
});
test('host snapshot is read-only; only live exact authoritative boss may be captured',()=>{
 const h=fixture(true);h.G.Rift.arena={...arena,bossId:91,phase:'fight',t:17};
 const e={id:91,dex:25,x:ax,y:ay,legend:true,boss:true,shiny:false,hp:1234.2,maxHp:3200,dmg:42,behavior:'ranged'};
 h.enemies.set(91,e);const before=JSON.stringify(e);
 const a=h.api.stamp({k:'f'});assert.equal(a.pkmsvvRiftSync.seq,1);assert.equal(a.pkmsvvRiftSync.fight.boss.hp,1235);assert.equal(JSON.stringify(e),before);
 e.remote=true;assert.equal(h.api.stamp({k:'f'}).pkmsvvRiftSync.fight,null);
 e.remote=false;e.dead=true;assert.equal(h.api.stamp({k:'f'}).pkmsvvRiftSync.fight,null);
 h.api.end();assert.equal(h.api.stamp({k:'f'}).pkmsvvRiftSync,undefined);
});
test('malformed/out-of-arena actor and conflicting native copy fail closed',()=>{
 const h=fixture();const f=h.packet();f.pkmsvvRiftSync.fight.boss.x=0;
 assert.equal(h.api.accept(f),true);assert.equal(h.api.apply(f),false);assert.equal(h.G.Rift.arena,null);
 const next=h.packet(2);h.G.Rift.onEvent(['arena',arena]);h.enemies.set(91,{id:91,dex:150,remote:true,hp:1});
 assert.equal(h.api.accept(next),true);assert.equal(h.api.apply(next),false);assert.equal(h.enemies.get(91).hp,1);
 h.api.end();assert.equal(h.api.status(),null);assert.equal(h.api.accept(next),true);
});


// Exercise the real patch fragments against the pinned upstream source, not
// a second hand-maintained version of their replacements. Both normal and
// QA packaging must retain the existing native/Web handlers.
test('Co-op source hooks compose in Web build order with and without Rift QA',()=>{
 const upstream=path.join(__dirname,'../vendor/pokesurvivor/js/net/coop.js');
 // Local source-only tests can run without the vendor checkout; the isolated
 // workflow fetches and verifies it before this test.
 if(!fs.existsSync(upstream)){if(process.env.PKMSVV_BIG_UPDATE_QA==='1')assert.fail('Pinned native Coop source missing');return;}
 const original=fs.readFileSync(upstream,'utf8').replace(/\r\n/g,'\n');
 const read=f=>fs.readFileSync(path.join(__dirname,'../scripts',f),'utf8');
 const extract=(s,first,last)=>{
  const i=s.indexOf(first),j=s.indexOf(last,i+first.length);
  assert.ok(i>=0&&j>i,'Expected exact patch section '+first);
  return s.slice(i,j);
 };
 const prep=read('prepare-game.cjs'),web=read('patch-web-coop-reconnect.cjs'),arena=read('patch-arena-v1529.cjs');
 const endStart="patch('js/net/coop.js','  function end() {";
 const endNext=" patch('js/net/coop.js','    if (waiting.size";
 const eventsStart="patch('js/net/coop.js','    for (const ev of msg.ev || []) applyHostEvent(ev);'";
 const eventsNext=" patch('js/net/coop.js',\"      case 'ov':";
 const graceStart="patch('js/net/coop.js',\n '  function end()";
 const graceNext="patch('js/net/coop.js',\"  G.Net.onPeer";
 const arenaStart="const hostEventLoop=process.env.PKMSVV_BIG_UPDATE_QA";
 const arenaNext="\n{\n const p=path.join(base,'js/net/coop.js')";
 for(const qa of [false,true]){
  let code=original;
  const patch=(file,from,to)=>{
   assert.equal(file,'js/net/coop.js');
   assert.equal(code.split(from).length,2,'Missing/duplicate '+from);
   code=code.replace(from,()=>to);
  };
  const ctx={patch,process:{env:{PKMSVV_BIG_UPDATE_QA:qa?'1':'0'}}};
  const run=src=>vm.runInNewContext(src,ctx);
  if(qa){run(extract(prep,endStart,endNext));run(extract(prep,eventsStart,eventsNext));}
  run(extract(web,graceStart,graceNext));
  run(extract(arena,arenaStart,arenaNext));
  assert.match(code,/function end\(\) \{\n    G\.PKMSVVGrace\.clear\(\);\n    active = false; host = false; local = null;/);
  assert.match(code,/G\.Arena\.receive\(msg\.az\);\n    for \(const ev of msg\.ev/);
  if(qa){
   assert.match(code,/local = null;\n    G\.PKMSVVCoopRiftResync\?\.end\(\);/);
   assert.match(code,/observeCoopFrame\(local,msg,hostUid\);\n    G\.Arena\.receive\(msg\.az\);\n    for \(const ev of msg\.ev \|\| \[\]\) \{applyHostEvent\(ev\);if\(!active\)return;\}\n    G\.PKMSVVCoopRiftResync\?\.apply\(msg\);/);
  }else assert.doesNotMatch(code,/PKMSVVCoopRiftResync/);
  new vm.Script(code); // resulting native JS must parse
 }
});

test('guest display clock has bounded lead during missing host snapshots and resumes from a fresh frame',()=>{
 const h=fixture(),f=h.packet();assert.equal(h.api.accept(f),true);assert.equal(h.api.apply(f),true);
 const a=h.G.Rift.arena;
 for(let i=0;i<180;i++)a.t=h.api.advanceClock(a,1/60);
 assert.ok(Math.abs(a.t-13.5)<1e-8);
 const missing=h.packet(2,{fight:null});assert.equal(h.api.accept(missing),true);assert.equal(h.api.apply(missing),false);
 a.t=h.api.advanceClock(a,1);assert.equal(a.t,13.5);
 const fresh=h.packet(3);fresh.pkmsvvRiftSync.fight.t=17;
 assert.equal(h.api.accept(fresh),true);assert.equal(h.api.apply(fresh),true);assert.equal(a.t,17);assert.equal(h.api.status().hostElapsed,17);
 assert.equal(h.api.accept(f),false);assert.equal(h.api.apply(f),false);assert.equal(a.t,17);
 a.phase='won';assert.equal(h.api.advanceClock(a,2),19);
 h.api.end();assert.equal(h.api.advanceClock(a,2),19);
 const host=fixture(true);assert.equal(host.api.advanceClock({...arena,phase:'fight',t:7},2),9);
});
test('initial guest entry before a confirmed snapshot has only a short visual lead',()=>{
 const h=fixture();h.G.Rift.onEvent(['arena',arena]);const a=h.G.Rift.arena;
 for(let i=0;i<120;i++)a.t=h.api.advanceClock(a,1/60);
 assert.ok(Math.abs(a.t-.5)<1e-8);
 const f=h.packet();assert.equal(h.api.accept(f),true);assert.equal(h.api.apply(f),true);assert.equal(a.t,13);
});

test('New Rift sync refuses legacy Legendary or non-catalogue targets before teleport',()=>{
 const h=fixture();for(const dex of [150,999])assert.equal(h.api.allowArenaEvent({...arena,dex}),false);
 assert.equal(h.G.Rift.arena,null);assert.equal(h.enemies.size,0);
});
