'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../lan-server/raid-peer-lab.cjs');
const selection={raidProtocol:1,dex:25,shiny:false,raidKit:{move:'thunder-shock',nature:'hardy',ability:''}};
const create={...selection,mode:'raid',raidPlay:true,raidLobby:true,raidRandom:true};
const join={...selection,id:'raid-room',raidPlay:true,raidLobby:true,raidRandom:true};
const ready={...selection,ready:true,raidPity:[]};
function fixture(count=2){
 const sent=[],a=api.createHost({uid:'host',id:'raid-room',deliver:(to,m)=>sent.push({to,m})});
 a.request('host','create',create);
 for(let i=1;i<count;i++){a.registerPeer('g'+i,'Player '+i);a.request('g'+i,'join',join);}
 return {a,sent};
}
function start(a,count=2){
 a.request('host','raidReady',ready);
 for(let i=1;i<count;i++)a.request('g'+i,'raidReady',ready);
 a.request('host','open',{open:false});return a.snapshot();
}
function frame(r,extra={}){
 return {k:'pkmsvv-raid-state-v1',room:r.id,host:r.host,serial:r.matchSerial,seed:r.raidMatch.seed,dex:r.raid.dex,variant:r.raid.variant,seq:1,bossId:1,maxHp:1000,hp:1000,phase:1,x:0,y:0,lock:0,elapsed:1,terminal:null,
  team:r.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:0,hp:100,maxHp:100,dead:false,walking:false,aim:0})),...extra};
}
test('Raid adapter rejects unbound peers, false host, malformed picks and extra players',()=>{
 const {a}=fixture(4);
 assert.throws(()=>a.registerPeer('g4','Extra'),/full/);
 assert.throws(()=>a.request('outsider','raidReady',ready),/not bound/);
 assert.throws(()=>a.request('g1','open',{open:false}),/not ready/);
 assert.throws(()=>a.request('host','open',{open:false}),/not ready/);
 assert.throws(()=>a.request('g1','raidReady',{...ready,dex:2000}),/member/);
 assert.throws(()=>a.request('g1','raidReady',{...ready,raidPity:[9999]}),/pity/);
 assert.throws(()=>a.request('g1','raidReady',{...ready,raidKit:{move:'x'}}),/selection/);
 const r=start(a,4);assert.equal(r.raidMatch.roster.length,4);assert.equal(r.open,false);
 assert.throws(()=>a.request('host','addBot',{}),/Unsupported/);
 assert.throws(()=>a.request('g1','raidReady',ready),/locked/);
 assert.throws(()=>a.request('host','open',{open:true}),/not ready/);
 assert.equal(a.snapshot().members.length,4);
});
test('Raid adapter validates frames, routes input to host and keeps each award private and idempotent',()=>{
 const {a,sent}=fixture(4),r=start(a,4);
 const scope={serial:r.matchSerial,seed:r.raidMatch.seed};
 const first=frame(r,{save:{coins:123},receipt:'fake'});
 assert.throws(()=>a.request('g1','raidState',{state:first}),/Invalid Raid state/);
 assert.equal(a.request('host','raidState',{state:first}),true);
 const publicFrame=sent.find(x=>x.to==='g1'&&x.m.t==='data').m.data;
 assert.equal(publicFrame.save,undefined);assert.equal(publicFrame.receipt,undefined);
 const input={k:'pkmsvv-raid-input-v1',room:r.id,...scope,seq:1,ax:1,ay:0};
 assert.equal(a.request('g1','raidInput',{input}),true);
 assert.deepEqual(sent.at(-1),{to:'host',m:{t:'data',from:'g1',data:input}});
 assert.throws(()=>a.request('g1','raidInput',{input}),/Invalid Raid input/);
 assert.throws(()=>a.request('g2','raidInput',{input:{...input,seed:scope.seed+1}}),/Invalid Raid input/);
 const win=frame(r,{seq:2,hp:0,phase:3,terminal:'win',elapsed:10});
 assert.throws(()=>a.request('host','raidState',{state:{...win,team:win.team.map(m=>({...m,hp:0,dead:true}))}}),/Invalid Raid state/);
 const hostAward=a.request('host','raidState',{state:win});
 const awards=[hostAward];
 for(const p of ['g1','g2','g3']){
  const own=a.request(p,'raidSync',scope);
  assert.equal(own.frame.terminal,'win');
  assert.deepEqual(sent.find(x=>x.to===p&&x.m.award).m.award,own.award);
  assert.deepEqual(a.request(p,'raidSync',{...scope,uid:'host'}).award,own.award);
  awards.push(own.award);
 }
 assert.equal(new Set(awards.map(x=>x.receipt)).size,4);
 assert(awards.every(x=>/^[0-9a-f]{32}$/.test(x.receipt)&&x.roll===undefined));
 assert.equal(JSON.stringify(a.snapshot()).includes(hostAward.receipt),false);
 assert.throws(()=>a.request('host','raidState',{state:{...win,seq:3}}),/Invalid Raid state/);
 assert.throws(()=>a.request('g1','raidSync',{...scope,serial:scope.serial+1}),/Invalid Raid scope/);
});
test('Disconnect during active Raid fails closed, no resume or reward after closure',()=>{
 const {a,sent}=fixture(),r=start(a);
 a.request('host','raidState',{state:frame(r)});
 a.disconnect('g1');
 assert.equal(a.snapshot(),null);
 assert.equal(sent.filter(x=>x.m.t==='room-closed').length,2);
 assert.equal(sent.some(x=>x.m.award),false);
 assert.throws(()=>a.request('host','raidState',{state:frame(r,{seq:2,hp:0,phase:3,terminal:'win'})}),/not bound/);
 assert.throws(()=>a.request('g1','raidResume',{}),/not bound/);
});
test('Lobby departure frees slot but does not reopen or award a locked match',()=>{
 const {a}=fixture(4);assert(a.disconnect('g3'));assert.equal(a.snapshot().members.length,3);
 a.registerPeer('new','Replacement');a.request('new','join',join);assert.equal(a.snapshot().members.length,4);
});
