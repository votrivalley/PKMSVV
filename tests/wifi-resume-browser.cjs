'use strict';
// Actual closed/replaced RTCDataChannels in separate browser contexts. The
// application handler is a deterministic fixture, not the native combat engine.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('src/lan/wifi-resume.js','utf8');
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><script>window.G={};'+source+'</script>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const pages=[];
  for(let i=0;i<2;i++){
   const c=await browser.newContext(),p=await c.newPage();pages.push(p);
   await p.addInitScript(()=>{window.WebSocket=function(){throw Error('No relay allowed');};});
   await p.goto('http://127.0.0.1:'+server.address().port);
   await p.route('**/*',r=>r.abort());
   await p.evaluate(i=>{
    const s={room:'wifi-'+'1'.repeat(24),host:'lan-'+'2'.repeat(20),guest:'lan-'+'3'.repeat(20),mode:'coop',serial:7};
    window.events=[];window.sent=[];window.dropAck=false;window.dropData=false;window.pcs=[];
    window.resume=G.PKMSVVWifiResume.session(s,i?s.guest:s.host,'a1'.repeat(16),(data,seq)=>events.push({data,seq}));
    window.setup=host=>{
     const pc=new RTCPeerConnection({iceServers:[]});pcs.push(pc);window.pc=pc;
     const attach=dc=>{window.dc=dc;dc.onmessage=e=>{if(!resume.receive(JSON.parse(e.data)))window.staleReceived=(window.staleReceived||0)+1;};};
     pc.ondatachannel=e=>attach(e.channel);
     if(host)attach(pc.createDataChannel('pkmsvv',{ordered:true}));
    };
    window.gather=async()=>{
     if(pc.iceGatheringState==='complete')return;
     await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('ICE gathering timeout')),10000);
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);resolve();}};
     });
    };
    window.write=m=>{
     sent.push(JSON.parse(JSON.stringify(m)));
     if(dropAck&&m.t==='resume-ack'){window.dropAck=false;return;}
     if(dropData&&m.t==='resume-data'){window.dropData=false;return;}
     dc.send(JSON.stringify(m));
    };
   },i);
  }
  const [h,g]=pages;
  const offer=await h.evaluate(async()=>{setup(true);await pc.setLocalDescription(await pc.createOffer());await gather();return pc.localDescription.toJSON();});
  const answer=await g.evaluate(async o=>{setup(false);await pc.setRemoteDescription(o);await pc.setLocalDescription(await pc.createAnswer());await gather();return pc.localDescription.toJSON();},offer);
  await h.evaluate(a=>pc.setRemoteDescription(a),answer);
  await Promise.all(pages.map(p=>p.waitForFunction(()=>window.dc?.readyState==='open',null,{timeout:20000})));
  await Promise.all(pages.map(p=>p.evaluate(()=>resume.bindInitial(write))));
  // One guest event delivered and acknowledged in the original generation.
  await g.evaluate(()=>resume.enqueue({name:'choose',value:2}));await h.waitForFunction(()=>events.length===1);
  await g.waitForFunction(()=>resume.state().acked===1);
  // Host hit received, but its application ACK is intentionally lost.
  await g.evaluate(()=>{window.dropAck=true;});await h.evaluate(()=>resume.enqueue({name:'hit',value:13}));
  await g.waitForFunction(()=>events.length===1);
  assert.equal(await h.evaluate(()=>resume.state().pending),1);
  // Another queued frame is deliberately not transmitted, so the new link
  // must actually replay it. No artificial receipt or save reward.
  await h.evaluate(()=>{window.dropData=true;resume.enqueue({name:'spawn',value:91});});
  await Promise.all(pages.map(p=>p.evaluate(()=>{resume.detach();window.oldDC=dc;window.oldPC=pc;pc.close();})));
  await Promise.all(pages.map(p=>p.waitForFunction(()=>oldDC.readyState==='closed',null,{timeout:10000})));
  await g.evaluate(()=>resume.enqueue({name:'choice',value:3}));await h.evaluate(()=>resume.enqueue({name:'boss-hp',value:5688}));
  const reoffer=await h.evaluate(async()=>{setup(true);await pc.setLocalDescription(await pc.createOffer());await gather();return resume.makeOffer(pc.localDescription.toJSON());});
  const reply=await g.evaluate(async o=>{const d=await resume.readOffer(o);setup(false);await pc.setRemoteDescription(d);await pc.setLocalDescription(await pc.createAnswer());await gather();return resume.makeAnswer(pc.localDescription.toJSON());},reoffer);
  await h.evaluate(async a=>pc.setRemoteDescription(await resume.readAnswer(a)),reply);
  await Promise.all(pages.map(p=>p.waitForFunction(()=>window.dc?.readyState==='open'&&dc!==oldDC,null,{timeout:20000})));
  await Promise.all(pages.map(p=>p.evaluate(()=>resume.bindReplacement(write))));
  await Promise.all(pages.map(p=>p.evaluate(()=>resume.flush())));
  await h.waitForFunction(()=>events.length===2&&resume.state().pending===0);
  await g.waitForFunction(()=>events.length===3&&resume.state().pending===0);
  // Try an old packet again after replacing the actual transport.
  const old=await h.evaluate(()=>sent.find(m=>m.t==='resume-data'&&m.gen===0));
  await h.evaluate(m=>dc.send(JSON.stringify(m)),old);
  await g.waitForFunction(()=>window.staleReceived===1);
  const report=await Promise.all(pages.map(p=>p.evaluate(()=>({events,state:resume.state(),newChannel:dc!==oldDC,oldClosed:oldDC.readyState==='closed',pcCount:pcs.length}))));
  assert.deepEqual(report[0].events,[{seq:1,data:{name:'choose',value:2}},{seq:2,data:{name:'choice',value:3}}]);
  assert.deepEqual(report[1].events,[{seq:1,data:{name:'hit',value:13}},{seq:2,data:{name:'spawn',value:91}},{seq:3,data:{name:'boss-hp',value:5688}}]);
  for(const row of report){assert.equal(row.state.generation,1);assert.equal(row.state.pending,0);assert.equal(row.state.failed,null);assert.equal(row.newChannel,true);assert.equal(row.oldClosed,true);assert.equal(row.pcCount,2);}
  console.log('WIFI_AUTHENTICATED_REPLACEMENT_TRANSPORT_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
