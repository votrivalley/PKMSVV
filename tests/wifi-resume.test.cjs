'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const G={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/lan/wifi-resume.js'),'utf8'),{G,crypto:webcrypto,TextEncoder});
const api=G.PKMSVVWifiResume;
const scope={room:'wifi-'+'1'.repeat(24),host:'lan-'+'2'.repeat(20),guest:'lan-'+'3'.repeat(20),mode:'coop',serial:7};
const secret='a1'.repeat(16),offerSDP={type:'offer',sdp:'test offer'},answerSDP={type:'answer',sdp:'test answer'};
function pair(limits){
 const hostEvents=[],guestEvents=[],outH=[],outG=[];
 const h=api.session(scope,scope.host,secret,(m,n)=>hostEvents.push([n,m]),limits);
 const g=api.session(scope,scope.guest,secret,(m,n)=>guestEvents.push([n,m]),limits);
 h.bindInitial(m=>outH.push(m));g.bindInitial(m=>outG.push(m));
 return {h,g,hostEvents,guestEvents,outH,outG};
}
const plain=v=>JSON.parse(JSON.stringify(v));
async function handshake(h,g){
 const o=await h.makeOffer(offerSDP);assert.deepEqual(plain(await g.readOffer(o)),offerSDP);
 const a=await g.makeAnswer(answerSDP);assert.deepEqual(plain(await h.readAnswer(a)),answerSDP);
 return {o,a};
}
test('ordered delivery, immutable journal and duplicate ACK/data cannot apply damage twice',()=>{
 const {h,g,outH,outG,guestEvents}=pair();
 const p={kind:'hit',damage:13};h.enqueue(p);p.damage=99;
 const first=outH[0];assert.equal(first.data.damage,13);assert.equal(g.receive(first),true);assert.equal(g.receive(first),true);
 assert.deepEqual(plain(guestEvents),[[1,{kind:'hit',damage:13}]]);
 for(const a of outG)assert.equal(h.receive(a),true);
 assert.equal(h.state().pending,0);assert.equal(h.state().acked,1);
});
test('authenticated replacement resumes both directions at confirmed watermarks and ignores stale generation',async()=>{
 const {h,g,outH,outG,hostEvents,guestEvents}=pair();
 h.enqueue({id:1});g.receive(outH[0]); // lost ack
 g.enqueue({id:2});h.receive(outG.find(x=>x.t==='resume-data')); // lost ack
 h.detach();g.detach();h.enqueue({id:3});g.enqueue({id:4});
 const {o,a}=await handshake(h,g);
 const newH=[],newG=[];h.bindReplacement(m=>newH.push(m));g.bindReplacement(m=>newG.push(m));
 assert.equal(h.state().generation,1);assert.equal(g.state().generation,1);
 assert.equal(h.state().acked,1);assert.equal(g.state().acked,1);
 assert.equal(g.receive(outH[0]),false);assert.equal(h.receive(outG[0]),false);
 h.flush();g.flush();
 for(const m of newH.slice())g.receive(m);for(const m of newG.slice())h.receive(m);
 for(const m of newH.slice())g.receive(m);for(const m of newG.slice())h.receive(m);
 assert.deepEqual(plain(guestEvents),[[1,{id:1}],[2,{id:3}]]);
 assert.deepEqual(plain(hostEvents),[[1,{id:2}],[2,{id:4}]]);
 assert.equal(h.state().pending,0);assert.equal(g.state().pending,0);
 h.detach();g.detach();await assert.rejects(g.readOffer(o));await assert.rejects(h.readAnswer(a));
});
test('tampered SDP, wrong original token, room, serial and unbound replacement are denied',async()=>{
 const {h,g}=pair();h.detach();g.detach();
 assert.throws(()=>h.bindReplacement(()=>{}),/not authenticated/);
 const o=await h.makeOffer(offerSDP);
 assert.ok(!JSON.stringify(o).includes(secret));
 await assert.rejects(g.readOffer({...o,description:{type:'offer',sdp:'different'}}),/authentication/);
 await assert.rejects(g.readOffer({...o,scope:api.scopeOf({...scope,serial:8})}),/stale/);
 const impostor=api.session(scope,scope.guest,'b2'.repeat(16),()=>{});impostor.bindInitial(()=>{});impostor.detach();
 await assert.rejects(impostor.readOffer(o),/authentication/);
 await g.readOffer(o);const a=await g.makeAnswer(answerSDP);
 await assert.rejects(h.readAnswer({...a,nonce:'f'.repeat(32)}),/does not match/);
 await assert.rejects(h.readAnswer({...a,description:{type:'answer',sdp:'different'}}),/authentication/);
 await h.readAnswer(a);await assert.rejects(h.readAnswer(a),/unconsumed/);
});
test('offer and answer watermark cannot acknowledge unsent data or rewind confirmed data',async()=>{
 const {h,g,outH,outG}=pair();h.enqueue({id:1});g.receive(outH[0]);h.receive(outG[0]);
 h.detach();g.detach();const o=await h.makeOffer(offerSDP);await g.readOffer(o);
 const a=await g.makeAnswer(answerSDP);
 await assert.rejects(h.readAnswer({...a,ack:0}),/stale/);
 await assert.rejects(h.readAnswer({...a,ack:2}),/stale/);
 await h.readAnswer(a);
});
test('foreign scope and sender never mutate receive watermarks; a gap fails closed',()=>{
 const {h,g,outH,guestEvents}=pair();h.enqueue({id:1});
 assert.equal(g.receive({...outH[0],from:scope.guest}),false);
 assert.equal(g.receive({...outH[0],scope:'other'}),false);
 assert.equal(g.state().rx,0);
 assert.throws(()=>g.receive({...outH[0],seq:2}),/sequence gap/);
 assert.equal(guestEvents.length,0);assert.throws(()=>g.receive(outH[0]),/sequence gap/);
});
test('journal limit and impossible acknowledgement poison the session instead of dropping events',()=>{
 const {h}=pair({frames:2,bytes:8192});h.detach();h.enqueue({id:1});h.enqueue({id:2});
 assert.throws(()=>h.enqueue({id:3}),/capacity/);assert.throws(()=>h.flush(),/capacity/);
 const q=pair();q.h.enqueue({id:1});q.g.receive(q.outH[0]);
 assert.throws(()=>q.h.receive({...q.outG[0],ack:3}),/Impossible/);assert.equal(q.h.state().pending,1);
});
test('a send failure retains the journal; a partially mutated application handler is never retried',()=>{
 let calls=0;const h=api.session(scope,scope.host,secret,()=>{});h.bindInitial(()=>{throw Error('closed');});
 h.enqueue({id:1});assert.equal(h.state().bound,false);assert.equal(h.state().pending,1);
 const g=api.session(scope,scope.guest,secret,()=>{calls++;throw Error('partial effect');});g.bindInitial(()=>{});
 const q=pair();q.h.enqueue({id:2});
 assert.throws(()=>g.receive(q.outH[0]),/handler failed/);
 assert.throws(()=>g.receive(q.outH[0]),/handler failed/);assert.equal(calls,1);
});

test('new frames generated after authenticated bind stay behind older replay entries until ready',async()=>{
 const {h,g}=pair();h.detach();g.detach();h.enqueue({id:1});await handshake(h,g);
 const out=[];h.bindReplacement(m=>out.push(m));g.bindReplacement(()=>{});
 h.enqueue({id:2});assert.equal(out.length,0);
 h.flush();assert.deepEqual(out.map(x=>x.seq),[1,2]);
 h.enqueue({id:3});assert.deepEqual(out.map(x=>x.seq),[1,2,3]);
});
