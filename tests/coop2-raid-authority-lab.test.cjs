'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const filename=path.resolve(__dirname,'../lan-server/raid-authority-lab.cjs');
const source=fs.readFileSync(filename,'utf8');
const legacy=fs.readFileSync(path.resolve(__dirname,'../lan-server/server.cjs'),'utf8');
const nodeApi=require(filename);
const sandbox={crypto:webcrypto};vm.createContext(sandbox);vm.runInContext(source,sandbox);
const browserApi=sandbox.PKMSVVRaidAuthorityLab;
test('lab retains exact legacy validators with only portable cryptographic RNG',()=>{
 const block=legacy.slice(legacy.indexOf('const RAID_STATE='),legacy.indexOf('\nfunction readPower(v){'));
 assert.ok(block.length>10000);
 assert.equal(source.split(' // BEGIN LEGACY VALIDATORS\n')[1].split('\n // END LEGACY VALIDATORS')[0],block.replaceAll('randomBytes(4).readUInt32BE(0)','secureUint32()'));
});
function room(count=2,random=false){
 const members=new Map(Array.from({length:count},(_,i)=>['p'+i,{uid:'p'+i,dex:25,shiny:false,raidProtocol:1,ready:true,...(random?{raidPity:[]}: {})}]));
 return {id:'room-qa',host:'p0',mode:'raid',open:true,raidPlay:true,raidLobby:true,raidRandom:random,raid:random?null:{dex:150,variant:'normal'},matchSerial:0,members};
}
function frame(r,changes={}){
 return {k:'pkmsvv-raid-state-v1',room:r.id,host:r.host,serial:r.matchSerial,seed:r.raidMatch.seed,dex:r.raid.dex,variant:r.raid.variant,seq:1,bossId:1,maxHp:1000,hp:1000,phase:1,x:0,y:0,lock:0,elapsed:1,terminal:null,team:[...r.members.values()].map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:0,hp:100,maxHp:100,dead:false,walking:false,aim:0})),...changes};
}
for(const [label,api] of [['node',nodeApi],['browser',browserApi]]){
 test(label+' locks only ready 2–4 authenticated humans and refuses guest lock',()=>{
  const r=room(4);r.members.get('p3').ready=false;
  assert.equal(api.lock(r,'p1'),false);assert.equal(api.lock(r,'p0'),false);
  r.members.get('p3').ready=true;assert.equal(api.lock(r,'p0'),true);
  assert.equal(r.matchSerial,1);assert.equal(r.open,false);assert.equal(r.raidMatch.roster.size,4);assert.equal(api.lock(r,'p0'),false);
  assert.equal(api.lock(room(1),'p0'),false);assert.equal(api.lock(room(5),'p0'),false);
  const b=room();b.members.get('p1').bot=true;assert.equal(api.lock(b,'p0'),false);
 });
 test(label+' scopes input/state, rejects replay, strips injected rewards, isolates receipts',()=>{
  const r=room();assert.equal(api.lock(r,'p0'),true);
  const d={k:'pkmsvv-raid-input-v1',room:r.id,serial:r.matchSerial,seed:r.raidMatch.seed,seq:1,ax:1,ay:0,manual:true};
  assert.equal(api.input(r,'p1',d),null);
  assert.equal(api.state(r,'p1',frame(r)),false);
  assert.equal(api.state(r,'p0',frame(r,{receipt:'forged',save:{coins:999}})),true);
  const first=api.sync(r,'p1',r.matchSerial,r.raidMatch.seed);
  assert.equal(first.frame.receipt,undefined);assert.equal(first.frame.save,undefined);assert.equal(first.award,undefined);
  first.frame.hp=0;assert.equal(api.sync(r,'p1',r.matchSerial,r.raidMatch.seed).frame.hp,1000);
  assert.equal(api.input(r,'outsider',d),null);assert.equal(api.input(r,'p0',d),null);
  assert.equal(api.input(r,'p1',{...d,ax:2}),null);assert.equal(api.input(r,'p1',{...d,damage:999}),null);
  assert.equal(api.input(r,'p1',{...d,seed:d.seed+1}),null);
  assert.equal(api.input(r,'p1',d).seq,1);assert.equal(api.input(r,'p1',d),null);
  assert.equal(api.state(r,'p0',frame(r)),false);
  assert.equal(api.state(r,'p0',frame(r,{seq:2,hp:500,phase:1})),false);
  const deadTeam=frame(r).team.map(m=>({...m,hp:0,dead:true}));
  assert.equal(api.state(r,'p0',frame(r,{seq:2,phase:3,hp:0,terminal:'win',team:deadTeam})),false);
  assert.equal(api.state(r,'p0',frame(r,{seq:2,phase:3,hp:0,terminal:'win',elapsed:10})),true);
  const h=api.sync(r,'p0',r.matchSerial,r.raidMatch.seed),g=api.sync(r,'p1',r.matchSerial,r.raidMatch.seed);
  assert.match(h.award.receipt,/^[a-f0-9]{32}$/);assert.match(g.award.receipt,/^[a-f0-9]{32}$/);assert.notEqual(h.award.receipt,g.award.receipt);
  assert.ok(g.award.roll>=0&&g.award.roll<1);
  assert.equal(api.sync(r,'p1',r.matchSerial,r.raidMatch.seed).award.receipt,g.award.receipt);
  assert.equal(api.sync(r,'outsider',r.matchSerial,r.raidMatch.seed),null);assert.equal(api.sync(r,'p1',r.matchSerial+1,r.raidMatch.seed),null);
  assert.equal(api.state(r,'p0',frame(r,{seq:3,phase:3,hp:0,terminal:'win',elapsed:11})),false);
  assert.equal(api.input(r,'p1',{...d,seq:2}),null);
 });
 test(label+' random Raid preserves pity rules and issues receipt without a remote roll',()=>{
  assert.equal(api.randomRaidEncounter([150],(()=>{let i=0;return()=>[0,.99][i++];})()).variant,'shiny');
  const r=room(2,true);assert.equal(api.lock(r,'p0'),true);
  assert.equal(api.state(r,'p0',frame(r,{phase:3,hp:0,terminal:'win'})),false);
  assert.equal(api.state(r,'p0',frame(r)),true);
  assert.equal(api.state(r,'p0',frame(r,{seq:2,phase:3,hp:0,terminal:'win'})),true);
  const a=api.sync(r,'p1',r.matchSerial,r.raidMatch.seed).award;
  assert.match(a.receipt,/^[a-f0-9]{32}$/);assert.equal(a.roll,undefined);
 });
}
