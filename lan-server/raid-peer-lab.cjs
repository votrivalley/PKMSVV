/* Isolated Raid P2P request adapter. Not bundled by the game.
 * The transport binds a live peer to its identity before calling request().
 * The host is trusted; this is not remote account authority or anti-cheat.
 */
(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./raid-authority-lab.cjs'));
 else root.PKMSVVRaidPeerLab=factory(root.PKMSVVRaidAuthorityLab);
})(globalThis,function(authority){
 'use strict';
 const clone=v=>JSON.parse(JSON.stringify(v));
 const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const ident=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v);
 const nameOf=v=>typeof v==='string'&&v.trim()?v.trim().slice(0,24):'Trainer';
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 function member(uid,name,data,random,ready){
  check(object(data)&&data.raidProtocol===1&&Number.isInteger(data.dex)&&data.dex>=1&&data.dex<=1025&&typeof data.shiny==='boolean'&&!data.bot,'Invalid Raid member');
  const form=authority.readRaidForm(data,true),kit=authority.readRaidKit(data.raidKit);
  const power=authority.readRaidPower(data,true),upgrades=authority.readRaidUpgrades(data,true);
  check(form!==null&&power!==null&&upgrades!==null&&(form?data.raidKit===undefined:!!kit),'Invalid Raid selection');
  const pity=random?authority.raidPity(ready===undefined?[]:data.raidPity):undefined;
  check(pity!==null,'Invalid Raid pity');
  return {uid,name,dex:data.dex,shiny:data.shiny,raidProtocol:1,ready:ready===true,
   ...(random?{raidPity:pity}:{}),...(form?{formId:form}:{raidKit:kit}),
   ...(power?{raidPower:power}:{}),...(power&&data.raidPowerType?{raidPowerType:data.raidPowerType}:{}),
   ...(power&&data.raidPowerForm?{raidPowerForm:data.raidPowerForm}:{}),
   ...(upgrades?{raidUpgrades:upgrades}:{})};
 }
 function createHost({uid,id,name='Trainer',deliver}){
  check(authority&&ident(uid)&&ident(id)&&typeof deliver==='function','Invalid Raid transport');
  const peers=new Map([[uid,nameOf(name)]]);
  let room=null,closed=false;
  function snapshot(){
   if(!room)return null;
   const r=room,match=r.raidMatch;
   return clone({id:r.id,host:r.host,mode:'raid',visibility:'private',open:r.open,matchSerial:r.matchSerial,
    finishedSerial:r.finishedSerial,raid:r.raid,raidRandom:r.raidRandom,raidPlay:true,raidLobby:true,
    members:[...r.members.values()],raidMatch:match?{serial:r.matchSerial,seed:match.seed,roster:[...match.roster]}:null});
  }
  function close(reason='Raid link closed'){
   if(closed)return;
   const recipients=[...peers.keys()];closed=true;room=null;peers.clear();
   for(const peer of recipients)try{deliver(peer,{t:'room-closed',id,reason});}catch{}
  }
  function send(peer,message){
   try{deliver(peer,clone(message));}catch(e){close('Raid transport lost');throw Error('Raid transport lost');}
  }
  function publish(){
   const view=snapshot();
   for(const peer of view.members)send(peer.uid,{t:'room',room:view});
   return view;
  }
  function registerPeer(peer,name){
   check(!closed&&room?.open&&ident(peer)&&peer!==uid&&!peers.has(peer)&&peers.size<4,'Invalid or full Raid connection');
   peers.set(peer,nameOf(name));return true;
  }
  function disconnect(peer){
   if(!peers.has(peer)||closed)return false;
   if(peer===uid||room&&!room.open&&room.members.has(peer)){close('Raid participant disconnected');return true;}
   peers.delete(peer);
   if(room?.members.delete(peer))publish();
   return true;
  }
  function request(from,action,data={}){
   check(!closed&&peers.has(from)&&object(data),'Raid link not bound');
   const isHost=from===uid;
   if(action==='hello')return {uid:from,name:peers.get(from)};
   if(action==='create'){
    check(isHost&&!room&&data.mode==='raid'&&data.raidPlay===true&&data.raidLobby===true,'Only host can create a playable Raid');
    const random=data.raidRandom===true,raid=random?null:authority.raidConfig(data.raid);
    check(random?data.raid===undefined:!!raid,'Invalid Raid configuration');
    const m=member(from,peers.get(from),data,random);
    room={id,host:uid,mode:'raid',open:true,matchSerial:0,finishedSerial:0,raidRandom:random,raid,raidPlay:true,raidLobby:true,raidMatch:null,members:new Map([[from,m]])};
    return publish();
   }
   check(room,'No Raid room');
   if(action==='join'){
    check(!isHost&&room.open&&data.id===id&&data.raidPlay===true&&data.raidLobby===true&&room.raidRandom===(data.raidRandom===true)&&!room.members.has(from)&&room.members.size<4,'Incompatible Raid room');
    room.members.set(from,member(from,peers.get(from),data,room.raidRandom));
    return publish();
   }
   if(action==='leave'){disconnect(from);return true;}
   check(room.members.has(from),'Not a Raid member');
   if(action==='raidReady'){
    check(room.open&&typeof data.ready==='boolean','Raid lobby locked');
    room.members.set(from,member(from,peers.get(from),data,room.raidRandom,data.ready));
    publish();return true;
   }
   if(action==='open'){
    check(isHost&&data.open===false&&authority.lock(room,from),'Raid team not ready');
    publish();return true;
   }
   if(action==='raidInput'){
    const input=authority.input(room,from,data.input);
    check(input,'Invalid Raid input');send(uid,{t:'data',from,data:input});return true;
   }
   if(action==='raidSync'){
    const result=authority.sync(room,from,data.serial,data.seed);
    check(result,'Invalid Raid scope');return result;
   }
   if(action==='raidState'){
    check(isHost&&authority.state(room,from,data.state),'Invalid Raid state');
    const serial=room.matchSerial,seed=room.raidMatch.seed;
    const own=authority.sync(room,uid,serial,seed);
    for(const peer of room.raidMatch.roster)if(peer!==uid){
     const result=authority.sync(room,peer,serial,seed);
     send(peer,{t:'data',from:uid,data:result.frame,...(result.award?{award:result.award}:{})});
    }
    return own.award||true;
   }
   // No raw gameplay relay, AI, mid-match joins, resume, or reopen yet.
   throw Error('Unsupported Raid request');
  }
  return Object.freeze({request,registerPeer,disconnect,snapshot,close});
 }
 return Object.freeze({createHost});
});
