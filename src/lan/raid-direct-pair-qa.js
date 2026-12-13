/* Internal, loopback-only dedicated Raid directory client.
 * Unlike the prior fixture, this creates a real Raid room directly and
 * never creates a Survival room or touches G.Social or G.LanBus.
 * Do not bundle or deploy until native UI/physical-device QA is complete.
 */
(function(){
 'use strict';
 const endpoint=document.querySelector('meta[name="coop2-raid-lab"]')?.content||'';
 if(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||!/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/pair$/.test(endpoint)||!G.PKMSVVCreateRaidWifiBusQA)return;
 const bus=G.PKMSVVCreateRaidWifiBusQA();
 let host=null,code='',joining=false;
 const send=(ws,msg)=>ws.send(JSON.stringify({v:2,...msg}));
 const refresh=()=>queueMicrotask(()=>G.PKMSVVLegendaryRaidQA?.refreshLobby?.());
 function stopHost(){
  const prior=host;host=null;code='';prior?.close();refresh();
 }
 bus.on(m=>{
  if(m.t==='room-closed'||m.t==='disconnected'||m.t==='room'&&!m.room.open)stopHost();
 });
 function register(room){
  if(host||!room.open||room.mode!=='raid'||room.host!==bus.uid)throw Error('Invalid directory registration');
  return new Promise((resolve,reject)=>{
   const ws=host=new WebSocket(endpoint),waiting=new Map();
   let registered=false;
   const timer=setTimeout(()=>{if(!registered)ws.close(4000,'timeout');},8000);
   ws.onopen=()=>send(ws,{t:'host',mode:'raid'});
   ws.onclose=()=>{
    clearTimeout(timer);for(const peer of waiting.values())bus.discardInvite(peer);waiting.clear();
    if(host===ws){host=null;code='';refresh();}
    if(!registered)reject(Error('Raid directory unavailable'));
   };
   ws.onmessage=async e=>{
    if(host!==ws||bus.room?.id!==room.id||!bus.room.open)return;
    let m;
    try{m=JSON.parse(e.data);}catch(_){ws.close(4000,'invalid');return;}
    if(m.t==='code'){
     if(!/^[1-9]\d{5}$/.test(m.code)){ws.close(4000,'invalid');return;}
     code=m.code;registered=true;clearTimeout(timer);refresh();resolve();return;
    }
    if(m.t==='cancel'){bus.discardInvite(waiting.get(m.id));waiting.delete(m.id);return;}
    try{
     if(m.t==='join'){
      waiting.set(m.id,null);
      const ticket=await bus.invitation(),peer=(await bus.decode(ticket)).guest;
      if(host!==ws||!waiting.has(m.id)||ws.readyState!==1){bus.discardInvite(peer);return;}
      waiting.set(m.id,peer);send(ws,{t:'offer',id:m.id,ticket});
     }else if(m.t==='answer'&&waiting.has(m.id)){
      if((await bus.decode(m.ticket)).guest!==waiting.get(m.id))throw Error('mismatch');
      await bus.accept(m.ticket);waiting.delete(m.id);
     }
    }catch(e){
     bus.discardInvite(waiting.get(m.id));waiting.delete(m.id);
     if(ws.readyState===1)send(ws,{t:'reject',id:m.id});
    }
   };
  });
 }
 async function join(data){
  if(joining||bus.room||!/^[1-9]\d{5}$/.test(String(data.id||'')))throw Error('Invalid Raid code');
  joining=true;
  try{return await new Promise((resolve,reject)=>{
   const ws=new WebSocket(endpoint);let answered=false,done=false;
   const finish=(err,value)=>{
    if(done)return;done=true;clearTimeout(timer);ws.close();
    if(err){bus.cancel();reject(Error(err));}else resolve(value);
   };
   const timer=setTimeout(()=>finish('Raid join timeout'),40000);
   ws.onopen=()=>send(ws,{t:'join',mode:'raid',code:data.id});
   ws.onclose=e=>{if(!answered||e.code!==1000)finish(e.reason||'Raid directory unavailable');};
   ws.onmessage=async e=>{
    if(done)return;
    try{
     const m=JSON.parse(e.data);
     if(m.t!=='offer'||answered)return;
     const offer=await bus.decode(m.ticket);
     if(done)return;
     if(offer.mode!=='raid'||offer.simple!==2)throw Error('Raid version mismatch');
     const ticket=await bus.answer(m.ticket);
     if(done)return;
     answered=true;send(ws,{t:'answer',ticket});
     await bus.connect();if(done)return;
     const r=await bus.request('join',{...data,id:offer.room,simple:2});
     if(!done)finish(null,r);
    }catch(e){finish(e.message||'Raid join failed');}
   };
  });}finally{joining=false;}
 }
 async function request(action,data={}){
  if(action==='create'){
   const r=await bus.request(action,data);
   try{await register(r);return r;}
   catch(e){await bus.request('leave').catch(()=>{});throw e;}
  }
  if(action==='join')return join(data);
  // Do not submit stale RPCs to a missing peer after room teardown.
  if(!bus.room)throw Error('Raid room closed');
  return bus.request(action,data);
 }
 G.PKMSVVRaidDirectQA=Object.freeze({request,renew(){const r=bus.room;if(!r?.open||r.host!==bus.uid||host)throw Error('Raid code not renewable');return register(r);},connect:()=>bus.connect(),on:fn=>bus.on(fn),off:fn=>bus.off(fn),
  get uid(){return bus.uid;},get connected(){return bus.connected;},get code(){return code;},get room(){return bus.room;},
  direct:true,transport:()=>bus.transport()});
})();
