/* Local ownership and room directory; no Firebase credentials or Google accounts. */
G.Social=(()=>{
 const listeners=new Set();
 let me=null,room=null,started=false,playing=false,finishPromise=null,finishScope=null;
 const fire=what=>listeners.forEach(fn=>{try{fn(what);}catch(e){console.warn(e);}});
 const ownMember=(selected)=>{
  const s=G.DB.save||{},dex=selected||Number(s.partner)||25;
  // Send ONLY a bounded preview of earned combat modifiers, never the save.
  // At battle start the Host compares all human profiles, not just its own.
  const base=G.Upgrades?.perks?.(G.DB.upgradesOf?.(dex)||{})||{};
  const perks=G.GlobalPower?.combine?.(base,s.globalUpgrades||{})||base;
  const power={};
  for(const [key,min,max,def] of [
   ['hp',0,2000,0],['atkMul',1,5,1],['spdMul',1,4,1],
   ['cdMul',.2,1,1],['dmgReduce',0,.8,0],['regen',0,30,0]
  ]){
   const v=Number(perks[key]);power[key]=Number.isFinite(v)?Math.max(min,Math.min(max,v)):def;
  }
  return {dex,shiny:dex===Number(s.partner)&&!!s.partnerShiny&&!!G.DB.ownsShiny?.(s.partner),power};
 };
 G.LanBus.on(msg=>{
  if(msg.t==='room'){
   const incoming=msg.room;if(!incoming)return;
   if(room?.id===incoming.id&&room.host===incoming.host&&Number.isSafeInteger(room.matchSerial)){
    if(!Number.isSafeInteger(incoming.matchSerial)||incoming.matchSerial<room.matchSerial)return;
    if(incoming.matchSerial===room.matchSerial&&room.finishedSerial===room.matchSerial&&room.matchSerial>0&&(incoming.finishedSerial!==room.matchSerial||incoming.open!==true))return;
   }
   room={...incoming,isHost:incoming.host===G.LanBus.uid};fire('room');
  }
  if(msg.t==='room-closed'||msg.t==='disconnected'){room=null;finishPromise=null;finishScope=null;fire('room-closed');}
  if(msg.t==='disconnected'){me=null;started=false;playing=false;}
 });
 async function start(){
  if(!G.DB.save)return'off';
  try{
   await G.LanBus.connect();
   const name=String(G.DB.user||G.DB.save.name||'Trainer').slice(0,24).trim()||'Trainer';
   const r=await G.LanBus.request('hello',{name});
   me={uid:G.LanBus.uid,name:r.name};started=true;fire('started');return'ok';
  }catch(e){G.UI?.toast?.('LAN: '+e.message,3300);return'off';}
 }
 async function claimNick(name){const n=String(name||'').trim();if(!n||n.length>24)return{ok:false,error:'Tên từ 1–24 ký tự'};const r=await G.LanBus.request('hello',{name:n});me={uid:G.LanBus.uid,name:r.name};return{ok:true};}
 const limit=r=>r?.mode==='royale'?10:(r?.mode==='arena'||r?.mode==='champion')?2:4;
 async function createRoom(mode='coop',visibility='private'){
  if(!me&&await start()!=='ok')throw Error('Chưa kết nối LAN');
  const r=await G.LanBus.request('create',{mode,visibility,...ownMember()});
  room={...r,isHost:true};fire('room');return room;
 }
 async function joinRoom(id){
  if(!me&&await start()!=='ok')return{ok:false,error:'Chưa kết nối LAN'};
  try{
   const r=await G.LanBus.request('join',{id:String(id).trim(),...(window.PKMSVV_WIFI?{simple:2}:{}),...ownMember()});
   room={...r,isHost:false};fire('room');return{ok:true};
  }catch(e){return{ok:false,error:e.message};}
 }
 async function leaveRoom(){if(!room)return;await G.LanBus.request('leave').catch(()=>{});room=null;fire('room-closed');}
 async function pickForRoom(dex){
  if(!room?.simple||!room.open||!G.DEX_BY[dex]||!G.DB.owns(dex))throw Error('Unavailable');
  return G.LanBus.request('update',ownMember(dex));
 }
 async function refreshMember(){if(room&&!room.simple)await G.LanBus.request('update',ownMember()).catch(()=>{});}
 async function setOpen(open){if(room?.isHost)await G.LanBus.request('open',{open:!!open}).catch(()=>{});}
 async function listPublicRooms(){if(!me&&await start()!=='ok')return[];return G.LanBus.request('list');}
 function finishMatch(){
  if(!room?.isHost)return Promise.resolve(false);
  const id=room.id,host=room.host,mode=room.mode,matchSerial=room.matchSerial,scope=JSON.stringify([id,host,mode,matchSerial]);
  if(finishPromise&&finishScope===scope)return finishPromise;
  const pending=G.LanBus.request('finish',{matchSerial}).then(r=>{
   if(!r||room?.id!==id||room.host!==host||room.mode!==mode||room.matchSerial!==matchSerial||
     r.id!==id||r.host!==host||r.mode!==mode||r.matchSerial!==matchSerial||r.finishedSerial!==matchSerial||r.open!==true)return false;
   room={...r,isHost:true};fire('room');return r;
  }).catch(e=>{if(finishPromise===pending){finishPromise=null;finishScope=null;}throw e;});
  finishPromise=pending;finishScope=scope;return pending;
 }
 return {pickForRoom,start,claimNick,createRoom,joinRoom,leaveRoom,refreshMember,setOpen,listPublicRooms,finishMatch,
  roomLimit:limit,MAX_PLAYERS:10,VALID:/^.{1,24}$/,ensureFriends:async()=>[],
  setPlaying(p){playing=!!p;if(p){finishPromise=null;finishScope=null;}},refreshPresence(){},publishProfile(){},getProfile:async()=>null,
  request:async()=>({ok:false,error:'LAN không có danh sách bạn'}),accept:async()=>({ok:false}),
  remove:async()=>({ok:false}),invite:async()=>({ok:false,error:'Chia sẻ IP/mã phòng để mời'}),
  acceptInvite:async()=>({ok:false}),declineInvite(){},get invites(){return[];},get friends(){return[];},
  on(fn){listeners.add(fn);},off(fn){listeners.delete(fn);},
  get me(){return me?{...me,uid:G.LanBus.uid}:null;},get uid(){return G.LanBus.uid;},get started(){return started;},get room(){return room;},get playing(){return playing;}
 };
})();
