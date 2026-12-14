import test from 'node:test';
import assert from 'node:assert/strict';
import {Directory,LIMITS,admit,parseFrame} from '../directory.mjs';
import {checkRequest,ipKey} from '../edge.mjs';
const invitation='PKMWIFI1.J.'+'A'.repeat(50),reply='PKMWIFI1.Z.'+'B'.repeat(50);
function rig(options={}){
 let now=120000,i=0,seq=123456;
 const d=new Directory({now:()=>now,uuid:()=>('00000000-0000-4000-8000-'+String(++i).padStart(12,'0')),code:()=>String(seq++),...options});
 return {d,tick(ms){now+=ms;},now:()=>now};
}
function socket(){return {readyState:1,inbox:[],attachment:null,closed:null,serializeAttachment(x){this.attachment=structuredClone(x);},send(s){assert.equal(this.readyState,1);this.inbox.push(JSON.parse(s));},close(code,reason){this.closed={code,reason};this.readyState=3;}};}
function open(d){const s=socket();assert.equal(d.open(s),true);assert.equal(s.inbox[0].t,'hello');s.token=s.inbox.shift().token;return s;}
function send(d,s,m){d.message(s,JSON.stringify({v:3,token:s.token,...m}));}
function host(d,mode='coop'){const h=open(d);send(d,h,{t:'host',mode});const {code}=h.inbox.shift();assert.match(code,/^[1-9]\d{5}$/);return {h,code};}
function guest(d,h,code,mode='coop'){const g=open(d);send(d,g,{t:'join',mode,code});const m=h.inbox.shift();assert.equal(m.t,'join');return {g,id:m.id};}
test('v3 room requires explicit host offer, routes only the chosen guest, consumes reply once',()=>{
 const {d}=rig(),{h,code}=host(d);
 const a=guest(d,h,code),b=guest(d,h,code);
 assert.deepEqual(a.g.inbox,[]);assert.deepEqual(b.g.inbox,[]);
 send(d,h,{t:'offer',id:a.id,ticket:invitation});
 assert.deepEqual(a.g.inbox,[{t:'offer',ticket:invitation}]);assert.deepEqual(b.g.inbox,[]);
 send(d,a.g,{t:'answer',ticket:reply});assert.deepEqual(h.inbox,[{t:'answer',id:a.id,ticket:reply}]);assert.equal(a.g.closed.code,1000);
 send(d,a.g,{t:'answer',ticket:reply});assert.equal(h.inbox.length,1);
 send(d,h,{t:'reject',id:b.id});assert.equal(b.g.closed.reason,'rejected');assert.equal(d.size,1);
 assert.equal(JSON.stringify(h.attachment).includes(invitation),false);assert.equal(JSON.stringify(h.attachment).includes(reply),false);
});
test('wrong mode, foreign token, binary, oversized, unknown key and gameplay frame fail closed',()=>{
 const {d}=rig(),{h,code}=host(d);
 const g=open(d);send(d,g,{t:'join',mode:'raid',code});assert.equal(g.closed.reason,'missing');
 for(const frame of [
  {v:2,t:'join',mode:'coop',code},
  {v:3,t:'join',mode:'coop',code,save:{coins:10}},
  {v:3,t:'data',data:{position:[1,2]}},
  {v:3,t:'offer',id:'00000000-0000-4000-8000-000000000001',ticket:'x'.repeat(18001)}
 ]){const s=open(d);d.message(s,JSON.stringify({token:s.token,...frame}));assert.equal(s.closed.reason,'invalid');}
 const stolen=open(d);d.message(stolen,JSON.stringify({v:3,token:h.token,t:'join',mode:'coop',code}));assert.equal(stolen.closed.reason,'invalid');
 const binary=open(d);d.message(binary,new Uint8Array([1,2]));assert.equal(binary.closed.reason,'invalid');
 assert.equal(h.inbox.length,0);assert.equal(d.size,1);
 assert.equal(parseFrame(JSON.stringify({v:3,token:h.token,t:'host',mode:'coop',extra:true})),null);
});
test('cross-room request ids cannot route and an early answer cannot reach the host',()=>{
 const {d}=rig(),a=host(d),b=host(d),g=guest(d,b.h,b.code);
 send(d,a.h,{t:'offer',id:g.id,ticket:invitation});assert.equal(g.g.inbox.length,0);
 send(d,g.g,{t:'answer',ticket:reply});assert.equal(g.g.closed.reason,'invalid');assert.deepEqual(b.h.inbox,[{t:'cancel',id:g.id}]);assert.equal(a.h.inbox.length,0);
});
test('room and pending expirations, host disconnect, capacity and code collisions',()=>{
 const {d,tick}=rig(),{h,code}=host(d,'raid');
 const peers=Array.from({length:3},()=>guest(d,h,code,'raid'));
 const extra=open(d);send(d,extra,{t:'join',mode:'raid',code});assert.equal(extra.closed.reason,'missing');
 tick(LIMITS.handshake+1);d.reap();assert.equal(peers.every(x=>x.g.closed.reason==='expired'),true);
 assert.equal(h.inbox.filter(x=>x.t==='cancel').length,3);h.inbox.length=0;
 const next=guest(d,h,code,'raid');d.disconnected(h);assert.equal(next.g.closed.reason,'expired');assert.equal(d.size,0);
 const fresh=host(d);tick(LIMITS.ttl+1);d.reap();assert.equal(fresh.h.closed.reason,'expired');
 const late=open(d);send(d,late,{t:'join',mode:'coop',code:fresh.code});assert.equal(late.closed.reason,'missing');
 const init=open(d);tick(LIMITS.initial+1);d.reap();assert.equal(init.closed.reason,'expired');
 const collision=rig({code:()=>123456+''}).d;host(collision);const other=open(collision);send(collision,other,{t:'host',mode:'coop'});assert.equal(other.closed.reason,'limit');
});
test('late host offer grants bounded answer window without extending host room or reviving expired guest',()=>{
 const {d,tick,now}=rig(),{h,code}=host(d);
 const a=guest(d,h,code);
 tick(LIMITS.handshake-100);
 send(d,h,{t:'offer',id:a.id,ticket:invitation});
 assert.equal(a.g.inbox.shift().ticket,invitation);
 assert.equal(a.g.attachment.expires,now()+LIMITS.answerWindow);
 tick(200);d.reap();assert.equal(a.g.closed,null);
 send(d,a.g,{t:'answer',ticket:reply});assert.equal(a.g.closed.reason,'paired');
 assert.equal(h.inbox.shift().ticket,reply);
 const b=guest(d,h,code);
 tick(LIMITS.handshake+1);send(d,h,{t:'offer',id:b.id,ticket:invitation});
 assert.equal(b.g.closed.reason,'expired');assert.equal(b.g.inbox.length,0);
 assert.equal(h.inbox.shift().id,b.id);
 const c=guest(d,h,code);send(d,h,{t:'offer',id:c.id,ticket:invitation});
 tick(LIMITS.answerWindow+1);d.reap();assert.equal(c.g.closed.reason,'expired');
 assert.equal(h.inbox.shift().id,c.id);
 const second=rig(),room=host(second.d);
 second.tick(LIMITS.ttl-5000);
 const near=guest(second.d,room.h,room.code);
 send(second.d,room.h,{t:'offer',id:near.id,ticket:invitation});
 assert.equal(near.g.attachment.expires,room.h.attachment.expires);
 second.tick(5001);second.d.reap();
 assert.equal(room.h.closed.reason,'expired');assert.equal(near.g.closed.reason,'expired');
});
test('hibernation restoration keeps scoped sessions, never stores SDP and honors original expiry',()=>{
 const {d,now,tick}=rig(),{h,code}=host(d),g=guest(d,h,code);
 const restored=new Directory({now});
 assert.equal(restored.restore(h,h.attachment),true);assert.equal(restored.restore(g.g,g.g.attachment),true);
 send(restored,h,{t:'offer',id:g.id,ticket:invitation});assert.equal(g.g.inbox[0].ticket,invitation);
 assert.equal(JSON.stringify(g.g.attachment).includes(invitation),false);
 const again=new Directory({now});again.restore(h,h.attachment);again.restore(g.g,g.g.attachment);
 tick(LIMITS.handshake+1);again.reap();assert.equal(g.g.closed.reason,'expired');assert.deepEqual(h.inbox,[{t:'cancel',id:g.id}]);assert.equal(again.size,1);
});
test('global and per-address admission counters are bounded and reset by minute',()=>{
 const a='a'.repeat(64),b='b'.repeat(64),limits={...LIMITS,ipPerMinute:2,globalPerMinute:3};let state;
 for(const [key,expected] of [[a,true],[a,true],[a,false],[b,true],[b,false]]){const r=admit(state,key,0,limits);assert.equal(r.allowed,expected);state=r.state;}
 const next=admit(state,a,60000,limits);assert.equal(next.allowed,true);assert.equal(next.state.total,1);assert.equal(Object.keys(next.state.counts).length,1);
 assert.equal(admit(next.state,'not-a-key',60000,limits).allowed,false);
});
test('edge disabled by default, exact HTTPS route and origins only; source address keyed',async()=>{
 const env={PAIR_ENABLED:'1',PAIR_IP_HMAC:'s'.repeat(32)};
 const req=(url='https://directory.example/pair',origin='https://pkmsvv-web.pages.dev',ip='192.0.2.3',upgrade='websocket')=>new Request(url,{headers:{origin,'cf-connecting-ip':ip,upgrade}});
 assert.equal(checkRequest(req(),{}),503);assert.equal(checkRequest(req(),env),101);
 assert.equal(checkRequest(req(undefined,'https://localhost'),env),101);
 for(const port of [37816,37817,37818,37819])assert.equal(checkRequest(req(undefined,'http://127.0.0.1:'+port),env),101);
 for(const origin of ['http://127.0.0.1:37820','http://localhost:37816','http://192.168.1.20:37816','null'])assert.equal(checkRequest(req(undefined,origin),env),403);
 assert.equal(checkRequest(req(undefined,'https://evil.example'),env),403);
 assert.equal(checkRequest(req('http://directory.example/pair'),env),404);
 assert.equal(checkRequest(req('https://directory.example/pair?endpoint=x'),env),404);
 assert.equal(checkRequest(req(undefined,undefined,'bad-address'),env),403);
 assert.equal(checkRequest(req(undefined,undefined,undefined,'http'),env),426);
 const key=await ipKey('192.0.2.3',env.PAIR_IP_HMAC);assert.match(key,/^[a-f0-9]{64}$/);assert.notEqual(key,await ipKey('192.0.2.4',env.PAIR_IP_HMAC));assert.equal(key,await ipKey('192.0.2.3',env.PAIR_IP_HMAC));
});
