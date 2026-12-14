/* Internal, loopback-only dedicated Raid directory client.
 * Unlike the prior fixture, this creates a real Raid room directly and
 * never creates a Survival room or touches G.Social or G.LanBus.
 * Do not bundle or deploy until native UI/physical-device QA is complete.
 */
(function(){
 'use strict';
 const production=G.PKMSVVCoop2Internet?.selected==='raid';
 const meta=document.querySelector('meta[name="coop2-raid-lab"]'),endpoint=production?G.PKMSVVCoop2Internet.endpoint:meta?.content||'',v3=production||meta?.dataset.protocol==='3';
 if(!G.PKMSVVCreateRaidWifiBusQA||(!production&&(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||!/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/pair$/.test(endpoint))))return;
 const bus=G.PKMSVVCreateRaidWifiBusQA();
 let host=null,code='',joining=false,joinPhase='',cancelJoin=null;
 const approvals=new Map(),tokens=new WeakMap(),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
 function send(ws,msg){
  if(v3&&!tokens.has(ws))throw Error('Raid version mismatch');
  ws.send(JSON.stringify(v3?{...msg,v:3,token:tokens.get(ws)}:{...msg,v:2}));
 }
 function hello(ws,m,msg){
  if(!v3||tokens.has(ws)||m.t!=='hello'||m.v!==3||!uuid.test(m.token))throw Error('Raid version mismatch');
  tokens.set(ws,m.token);send(ws,msg);
 }
 const refresh=()=>queueMicrotask(()=>G.PKMSVVLegendaryRaidQA?.refreshLobby?.());
 function stopHost(){
  const prior=host;host=null;code='';approvals.clear();prior?.close();refresh();
 }
 bus.on(m=>{
  if(m.t==='room-closed'||m.t==='disconnected'||m.t==='room'&&!m.room.open)stopHost();
 });
 function register(room){
  if(host||!room.open||room.mode!=='raid'||room.host!==bus.uid)throw Error('Invalid directory registration');
  return new Promise((resolve,reject)=>{
   const ws=host=new WebSocket(endpoint),waiting=new Map(),requested=new Set();
   let registered=false;
   const active=()=>host===ws&&bus.room?.id===room.id&&bus.room.open&&ws.readyState===1;
   const timer=setTimeout(()=>{if(!registered)ws.close(4000,'timeout');},8000);
   function cleanup(id){
    if(!waiting.has(id))return;
    bus.discardInvite(waiting.get(id));waiting.delete(id);requested.delete(id);approvals.delete(id);
   }
   function decline(id){
    if(!active()||!waiting.has(id))return;
    cleanup(id);send(ws,{t:'reject',id});refresh();
   }
   async function offer(id){
    if(!active()||!waiting.has(id))return;
    approvals.delete(id);refresh();let peer;
    try{
     const ticket=await bus.invitation(v3?'directory':'lan');peer=(await bus.decode(ticket)).guest;
     if(!active()||!waiting.has(id)){bus.discardInvite(peer);return;}
     waiting.set(id,peer);send(ws,{t:'offer',id,ticket});
    }catch(e){bus.discardInvite(peer);if(active()&&waiting.has(id))decline(id);}
   }
   ws.onopen=()=>{if(!v3)send(ws,{t:'host',mode:'raid'});};
   ws.onclose=()=>{
    clearTimeout(timer);for(const peer of waiting.values())bus.discardInvite(peer);waiting.clear();requested.clear();
    if(host===ws){host=null;code='';approvals.clear();refresh();}
    if(!registered)reject(Error('Raid directory unavailable'));
   };
   ws.onmessage=async e=>{
    if(!active())return;
    let m;
    try{m=JSON.parse(e.data);}catch(_){ws.close(4000,'invalid');return;}
    try{
     if(v3&&!tokens.has(ws)){hello(ws,m,{t:'host',mode:'raid'});return;}
     if(m.t==='code'){
      if(registered||!/^[1-9]\d{5}$/.test(m.code))throw Error('invalid');
      code=m.code;registered=true;clearTimeout(timer);refresh();resolve();return;
     }
     if(m.t==='cancel'){cleanup(m.id);refresh();return;}
     if(m.t==='join'){
      if(v3&&(!registered||!uuid.test(m.id)||requested.has(m.id)))throw Error('invalid');
      waiting.set(m.id,null);
      if(v3){requested.add(m.id);approvals.set(m.id,{approve:()=>offer(m.id),reject:()=>decline(m.id)});refresh();}
      else await offer(m.id);
     }else if(m.t==='answer'&&waiting.has(m.id)){
      try{
       const peer=waiting.get(m.id);if(typeof peer!=='string'||(await bus.decode(m.ticket)).guest!==peer)throw Error('mismatch');
       if(!active()||!waiting.has(m.id))return;
       await bus.accept(m.ticket);waiting.delete(m.id);requested.delete(m.id);
      }catch(e){if(active()&&waiting.has(m.id))decline(m.id);}
     }
    }catch(e){ws.close(4000,'invalid');}
   };
  });
 }
 async function join(data){
  if(joining||bus.room||!/^[1-9]\d{5}$/.test(String(data.id||'')))throw Error('Invalid Raid code');
  joining=true;joinPhase='connecting';refresh();
  try{return await new Promise((resolve,reject)=>{
   const ws=new WebSocket(endpoint);let answered=false,offered=false,done=false;
   const finish=(err,value)=>{
    if(done)return;done=true;clearTimeout(timer);cancelJoin=null;ws.close();
    if(err){bus.cancel();reject(Error(err));}else resolve(value);
   };
   const timer=setTimeout(()=>finish('Raid join timeout'),v3?110000:40000);
   cancelJoin=()=>finish('cancel');
   ws.onopen=()=>{if(!v3)send(ws,{t:'join',mode:'raid',code:data.id});};
   ws.onclose=e=>{if(!answered||e.code!==1000||(v3&&e.reason!=='paired'))finish(e.reason||'Raid directory unavailable');};
   ws.onmessage=async e=>{
    if(done)return;
    try{
     const m=JSON.parse(e.data);
     if(v3&&!tokens.has(ws)){hello(ws,m,{t:'join',mode:'raid',code:data.id});joinPhase='approval';refresh();return;}
     if(m.t!=='offer'||offered)return;
     offered=true;joinPhase='direct';refresh();
     const offer=await bus.decode(m.ticket);
     if(done)return;
     if(offer.mode!=='raid'||offer.simple!==2)throw Error('Raid version mismatch');
     const ticket=await bus.answer(m.ticket,'',v3?'directory':'lan');
     if(done)return;
     answered=true;send(ws,{t:'answer',ticket});
     try{await bus.connect();}catch(e){if(v3)return finish('direct-failed');throw e;}if(done)return;
     const r=await bus.request('join',{...data,id:offer.room,simple:2});
     if(!done)finish(null,r);
    }catch(e){finish(e.message||'Raid join failed');}
   };
  });}finally{joining=false;joinPhase='';cancelJoin=null;refresh();}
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
  direct:true,protocol:v3?3:2,get pendingRequests(){return Object.freeze([...approvals.keys()]);},approve(id){const a=approvals.get(id);if(a)return a.approve();},reject(id){const a=approvals.get(id);if(a)return a.reject();},get joinPhase(){return joinPhase;},cancelJoin(){cancelJoin?.();},transport:()=>bus.transport()});
})();
