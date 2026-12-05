'use strict';
/* Offline-only LANBus adapter for the standalone HTML5 vs-AI build.
 * It uses the exact same room/game/AI code as Windows LAN, but never opens a
 * socket or advertises rooms. No Firebase, signaling, account or server.
 */
G.LanBus=(()=>{
 const listeners=new Set();
 const identity='lan-'+Math.random().toString(16).slice(2).padEnd(20,'0').slice(0,20);
 let playerName='Trainer',room=null;
 const emit=event=>{for(const fn of listeners)try{fn(event);}catch(e){console.warn('Offline AI event',e);}};
 const snapshot=()=>room?{id:room.id,mode:room.mode,host:identity,open:room.open,matchSerial:room.matchSerial||0,finishedSerial:room.finishedSerial||0,
  visibility:'private',members:room.members.map(m=>({...m}))}:null;
 const update=()=>emit({t:'room',room:snapshot()});
 const randomId=()=>Math.random().toString(36).slice(2,12)+Math.random().toString(36).slice(2,10);
 const max=()=>room?.mode==='royale'?10:room?.mode==='arena'?2:4;
 const dexOf=dex=>G.DEX_BY?.[Number(dex)]?Number(dex):25;
 function connect(){return Promise.resolve(identity);}
 async function request(action,data={}){
  if(action==='hello'){
   const name=String(data.name||'').trim();
   if(name&&name.length<=24)playerName=name;
   return {uid:identity,name:playerName};
  }
  if(action==='list')return []; // local AI room is never discoverable
  if(action==='create'){
   if(room)throw Error('Đã ở trong phòng.');
   // Keep Berry difficulty IDs intact from mode selection through the Host's
   // start packet. Turning them into 'coop' silently disables all three trees.
   const mode=['coop','royale','eggrush','berry','berryeasy','fossil_lab','arena'].includes(data.mode)?data.mode:'coop';
   room={id:'local-ai-'+randomId(),mode,open:true,matchSerial:0,finishedSerial:0,
    members:[{uid:identity,name:playerName,dex:dexOf(data.dex),shiny:!!data.shiny,power:data.power||null}]};
   update();return snapshot();
  }
  if(action==='join')throw Error('Đây là trận AI ngoại tuyến, không hỗ trợ người chơi từ máy khác.');
  if(action==='leave'){
   room=null;emit({t:'room-closed'});return true;
  }
  if(!room)throw Error('Chưa tạo trận AI.');
  if(action==='update'){
   room.members[0]={...room.members[0],dex:dexOf(data.dex),shiny:!!data.shiny,power:data.power||null};
   update();return true;
  }
  if(action==='open'){if(room.open&&data.open===false){room.matchSerial++;room.finishedSerial=0;}room.open=!!data.open;update();return true;}
  if(action==='finish'){
   if(!Number.isSafeInteger(data.matchSerial)||data.matchSerial!==room.matchSerial)throw Error('Lượt trận đã thay đổi.');
   room.finishedSerial=room.matchSerial;room.open=true;room.members=room.members.filter(m=>!m.bot);update();return snapshot();
  }
  if(action==='addBot'){
    if(room.mode==='arena')throw Error('Arena PvP cần hai người chơi thật; không hỗ trợ AI ngoại tuyến.');
   if(!room.open)throw Error('Trận đang diễn ra, không thể thêm AI.');
   if(room.members.length>=max())throw Error('Đã đủ số người chơi và AI.');
   const used=new Set(room.members.map(m=>m.dex));
   const picks=Object.keys(G.DEX_BY||{}).map(Number).filter(dex=>!used.has(dex)&&dex>0);
   if(!picks.length)picks.push(25);
   const dex=G.DEX_BY?.[Number(data.dex)]?Number(data.dex):picks[Math.floor(Math.random()*picks.length)];
   const id='ai-'+Math.floor(Math.random()*0xffffffff).toString(16).padStart(8,'0')+
    Math.floor(Math.random()*0xffffffff).toString(16).padStart(8,'0');
   const mon=G.DEX_BY?.[dex];
   room.members.push({uid:id,name:'AI · '+(mon?.name||'Pokémon'),dex,shiny:false,bot:true});
   update();return snapshot();
  }
  if(action==='setBot'){
   if(!room.open)throw Error('Trận đang diễn ra.');
   const bot=room.members.find(m=>m.uid===data.uid&&m.bot),mon=G.DEX_BY?.[Number(data.dex)];
   if(!bot||!mon||!Number.isSafeInteger(data.dex)||data.dex<1||data.dex>1025)throw Error('AI hoặc Pokémon không hợp lệ.');
   Object.assign(bot,{dex:data.dex,name:'AI · '+mon.name,shiny:false});update();return snapshot();
  }
  if(action==='removeBot'||action==='kick'){
   const i=room.members.findIndex(m=>m.uid===data.uid&&m.bot);
   if(i<0)throw Error('Không tìm thấy AI trong phòng.');
   room.members.splice(i,1);update();return snapshot();
  }
  throw Error('Chức năng không dùng trong trận AI ngoại tuyến: '+action);
 }
 return {connect,request,send(){},on(fn){listeners.add(fn);},off(fn){listeners.delete(fn);},
  get uid(){return identity;},get connected(){return true;},get offlineAI(){return true;}};
})();
