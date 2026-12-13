'use strict';
// Signaling only. The owning HTTP server authenticates Origin and LAN scope.
const crypto=require('node:crypto');
const modes=new Set(['coop','royale','eggrush','berry','berryeasy','fossil_lab','arena','champion']);
const ticket=/^PKMWIFI1\.[JZ]\.[A-Za-z0-9_-]{20,16000}$/;
module.exports=function register(wss,{ttl=300000,timeout=40000,allowRaid=false}={}){
 const rooms=new Map(),attempts=new Map();
 function allowed(address){
  const now=Date.now();
  for(const [key,item] of attempts)if(item.expiry<=now)attempts.delete(key);
  if(!attempts.has(address)){
   if(attempts.size>=512)return false;
   attempts.set(address,{count:0,expiry:now+60000});
  }
  return ++attempts.get(address).count<=60;
 }
 wss.on('connection',(ws,req)=>{
  if(!allowed(req?.socket.remoteAddress||'lab')){ws.close(4000,'limit');return;}
  let room,id,timer,count=0;
  const fail=why=>ws.close(4000,why);
  const send=(to,data)=>{if(to?.readyState===1)to.send(JSON.stringify(data));};
  timer=setTimeout(()=>fail('timeout'),timeout);
  ws.on('error',()=>ws.terminate());
  ws.on('close',()=>{
   clearTimeout(timer);
   if(!room)return;
   if(room.host===ws){
    rooms.delete(room.code);
    for(const peer of room.pending.values())peer.close(4000,'expired');
   }else if(room.pending.delete(id))send(room.host,{t:'cancel',id});
  });
  ws.on('message',(buf,binary)=>{
   if(binary||++count>120)return fail('limit');
   let m;try{m=JSON.parse(buf.toString());}catch{return fail('invalid');}
   if(!m||m.v!==2)return fail('version');
   if(!room){
    if(!modes.has(m.mode)&&!(allowRaid===true&&m.mode==='raid'))return fail('mode');
    if(m.t==='host'){
     let code;do{code=String(crypto.randomInt(100000,1000000));}while(rooms.has(code));
     room={code,host:ws,mode:m.mode,pending:new Map()};
     rooms.set(code,room);clearTimeout(timer);timer=setTimeout(()=>fail('expired'),ttl);
     return send(ws,{t:'code',code});
    }
    const found=typeof m.code==='string'&&rooms.get(m.code);
    if(m.t!=='join'||!found||found.mode!==m.mode||found.pending.size>=(found.mode==='raid'?3:9))return fail('missing');
    room=found;id=crypto.randomUUID();room.pending.set(id,ws);
    return send(room.host,{t:'join',id});
   }
   if(ws===room.host){
    const peer=room.pending.get(m.id);
    if(!peer)return;
    if(m.t==='reject')return peer.close(4000,'full');
    if(m.t!=='offer'||peer.offered||!ticket.test(m.ticket))return fail('invalid');
    peer.offered=true;return send(peer,{t:'offer',ticket:m.ticket});
   }
   if(!ws.offered||ws.answered||m.t!=='answer'||!ticket.test(m.ticket))return fail('invalid');
   ws.answered=true;room.pending.delete(id);send(room.host,{t:'answer',id,ticket:m.ticket});
   ws.close(1000);
  });
 });
 return rooms;
};
