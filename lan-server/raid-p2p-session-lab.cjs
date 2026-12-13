/* Co-op 2 internal Raid RPC experiment; never bundled in the game.
 * Uses the existing authenticated ordered Wi-Fi DataChannel. The fixture
 * first establishes a closed normal Co-op carrier with 2–4 real peers.
 * No combat simulation, save writes, release, or host migration here.
 */
(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./raid-authority-lab.cjs'));
 else root.PKMSVVRaidSessionLab=factory(root.PKMSVVRaidAuthorityLab);
})(globalThis,function(authority){
 'use strict';
 const clone=x=>JSON.parse(JSON.stringify(x));
 const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const fail=why=>{throw Error(why);};
 const fields=new Set(['raidProtocol','dex','shiny','raidKit','formId','raidPower','raidPowerType','raidPowerForm','raidUpgrades']);
 function profile(data,ready,random,extra=[]){
  if(!record(data)||Object.keys(data).some(k=>!fields.has(k)&&!extra.includes(k))||
    data.raidProtocol!==1||!Number.isSafeInteger(data.dex)||data.dex<1||data.dex>1025||typeof data.shiny!=='boolean')fail('Invalid Raid member');
  const kit=authority.readRaidKit(data.raidKit),formId=authority.readRaidForm(data,true),power=authority.readRaidPower(data,true),upgrades=authority.readRaidUpgrades(data,true);
  if(formId===null||power===null||upgrades===null||(formId?data.raidKit!==undefined:!kit))fail('Invalid Raid kit');
  const pity=random&&ready===true?authority.raidPity(data.raidPity):undefined;
  if(pity===null)fail('Invalid Raid pity');
  return {raidProtocol:1,dex:data.dex,shiny:data.shiny,ready,
   ...(formId?{formId}:{raidKit:kit}),...(power?{raidPower:power}:{}),
   ...(power&&data.raidPowerType?{raidPowerType:data.raidPowerType}:{}),
   ...(power&&data.raidPowerForm?{raidPowerForm:data.raidPowerForm}:{}),
   ...(upgrades?{raidUpgrades:upgrades}:{}),...(pity?{raidPity:pity}:{})};
 }
 // Adapter scope is the already paired carrier. Identity is exclusively
 // the bus's authenticated "from"; user-provided uid/from is not accepted.
 function attach(bus,carrier){
  if(!authority||bus.transport()!=='webrtc'||carrier?.open!==false||carrier.mode!=='coop'||
    typeof carrier.id!=='string'||!Array.isArray(carrier.members)||
    carrier.members.length<2||carrier.members.length>4||carrier.members.some(m=>m.bot))fail('Invalid Raid lab carrier');
  const uid=bus.uid,host=carrier.host,ids=new Set(carrier.members.map(m=>m.uid)),scope=carrier.id;
  if(ids.size!==carrier.members.length||!ids.has(host)||!ids.has(uid))fail('Invalid carrier roster');
  const owner=uid===host,waiting=new Map(),seen=new Map(),listeners=new Set();
  let room=null,closed=false,next=0;
  const emit=m=>{for(const fn of listeners)fn(clone(m));};
  const wire=(to,m)=>{
   if(closed||!ids.has(to)||!bus.send(to,{k:'raid-lab-rpc-v1',scope,...m}))fail('Raid lab link closed');
  };
  function snapshot(){
   if(!room)return null;
   const {id,host,mode,open,raid,raidRandom,raidPlay,raidLobby,matchSerial,finishedSerial}=room;
   const m=room.raidMatch;
   return clone({id,host,mode,open,raid,raidRandom,raidPlay,raidLobby,matchSerial,finishedSerial,
    members:[...room.members.values()],raidMatch:m?{serial:matchSerial,seed:m.seed,roster:[...m.roster]}:null});
  }
  function broadcast(){
   const event={t:'room',room:snapshot()};emit(event);
   for(const peer of room.members.keys())if(peer!==uid)wire(peer,{t:'event',event});
  }
  function close(reason='Raid lab closed',notify=true){
   if(closed)return;
   // The native Raid controller accepts room-closed only for its own ID.
   // The authenticated carrier scope supplies that ID, not remote input.
   const event={t:'room-closed',id:scope,reason};
   if(owner&&notify)for(const peer of ids)if(peer!==uid)try{wire(peer,{t:'event',event});}catch(_){}
   closed=true;room=null;bus.off(receive);
   for(const p of waiting.values()){clearTimeout(p.timer);p.reject(Error(reason));}
   waiting.clear();emit(event);listeners.clear();
   // Explicit Raid teardown also releases the underlying RTC carrier.
   // Do not issue a second leave when the carrier itself already closed.
   if(owner&&notify)void bus.request('leave').catch(()=>{});
  }
  function dispatch(from,action,data={}){
   if(closed||!owner||!ids.has(from)||!record(data))fail('Unauthenticated Raid request');
   if(action==='create'){
    if(from!==host||room||data.mode!=='raid'||data.raidPlay!==true||data.raidLobby!==true||data.raidRandom!==true)fail('Invalid random Raid create');
    const m=profile(data,false,true,['mode','raidPlay','raidLobby','raidRandom','visibility']);
    room={id:scope,host,mode:'raid',open:true,raid:null,raidRandom:true,raidPlay:true,raidLobby:true,matchSerial:0,finishedSerial:0,members:new Map([[host,{uid:host,...m}]]),raidMatch:null};
    broadcast();return snapshot();
   }
   if(!room)fail('No Raid room');
   if(action==='join'){
    if(from===host||!room.open||room.members.has(from)||room.members.size>=4||
       data.id!==scope||data.raidPlay!==true||data.raidLobby!==true||data.raidRandom!==true)fail('Invalid Raid join');
    const m=profile(data,false,true,['id','raidPlay','raidLobby','raidRandom','raidResume']);
    room.members.set(from,{uid:from,...m});broadcast();return snapshot();
   }
   if(!room.members.has(from))fail('Not a Raid member');
   if(action==='raidReady'){
    if(!room.open||typeof data.ready!=='boolean')fail('Raid locked');
    const m=profile(data,data.ready,true,['ready','raidPity']);
    room.members.set(from,{uid:from,...m});broadcast();return true;
   }
   if(action==='open'){
    if(Object.keys(data).length!==1||data.open!==false||!authority.lock(room,from))fail('Raid not ready or not Host');
    broadcast();return true;
   }
   if(action==='raidInput'){
    if(Object.keys(data).length!==1)fail('Invalid Raid input');
    const input=authority.input(room,from,data.input);
    if(!input)fail('Invalid Raid input');
    emit({t:'data',from,data:input});return true;
   }
   if(action==='raidState'){
    if(Object.keys(data).length!==1||!authority.state(room,from,data.state))fail('Invalid Raid frame');
    for(const peer of room.raidMatch.roster)if(peer!==uid){
     const s=authority.sync(room,peer,room.matchSerial,room.raidMatch.seed);
     wire(peer,{t:'event',event:{t:'data',from:host,data:s.frame,...(s.award?{award:s.award}:{})}});
    }
    return authority.sync(room,uid,room.matchSerial,room.raidMatch.seed)?.award||true;
   }
   if(action==='raidSync'){
    if(Object.keys(data).length!==2)fail('Invalid Raid sync');
    const s=authority.sync(room,from,data.serial,data.seed);if(!s)fail('Wrong Raid scope');
    return s;
   }
   // No resume token in this isolated adapter. Loss of a frozen slot
   // invalidates the whole lab, rather than granting a replacement identity.
   if(action==='leave'){if(Object.keys(data).length)fail('Invalid leave');return true;}
   fail('Unsupported Raid action');
  }
  function receive(m){
   if(closed)return;
   if(m.t==='disconnected'||m.t==='room-closed'){close('Carrier closed',false);return;}
   if(m.t==='room'&&(m.room?.id!==scope||m.room.open||m.room.members?.length!==ids.size||
      m.room.members.some(p=>!ids.has(p.uid)))){close('Carrier roster changed');return;}
   const p=m.data;
   if(m.t!=='data'||!ids.has(m.from)||p?.k!=='raid-lab-rpc-v1'||p.scope!==scope)return;
   if(owner){
    if(m.from===uid||p.t!=='req'||!Number.isSafeInteger(p.rid)||p.rid<1||p.rid<=(seen.get(m.from)||0)||
       typeof p.action!=='string'||p.action.length>32||!record(p.data))return;
    seen.set(m.from,p.rid);
    let result;
    try{result=dispatch(m.from,p.action,p.data);}
    catch(e){try{wire(m.from,{t:'res',rid:p.rid,ok:false,error:String(e.message).slice(0,160)});}catch(_){}return;}
    try{wire(m.from,{t:'res',rid:p.rid,ok:true,result});}
    catch(_){close('Raid response failed');return;}
    if(p.action==='leave')close('Raid peer left');
   }else{
    if(m.from!==host)return;
    if(p.t==='res'){
     const x=waiting.get(p.rid);if(!x)return;
     waiting.delete(p.rid);clearTimeout(x.timer);
     if(p.ok===true)x.resolve(p.result);else x.reject(Error(p.error||'Raid request rejected'));
    }else if(p.t==='event'&&record(p.event)){
     if(p.event.t==='room-closed'){if(p.event.id===scope)close(p.event.reason,false);return;}
     if(p.event.t==='room'||p.event.t==='data')emit(p.event);
    }
   }
  }
  bus.on(receive);
  async function request(action,data={}){
   if(closed)fail('Raid lab closed');
   if(owner){const result=dispatch(uid,action,data);if(action==='leave')close('Host left');return clone(result);}
   if(waiting.size>=8)fail('Too many Raid requests');
   const rid=++next;
   return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{waiting.delete(rid);reject(Error('Raid request timed out'));},6000);
    waiting.set(rid,{resolve,reject,timer});
    try{wire(host,{t:'req',rid,action,data});}catch(e){waiting.delete(rid);clearTimeout(timer);reject(e);}
   });
  }
  return Object.freeze({request,on:fn=>listeners.add(fn),off:fn=>listeners.delete(fn),close:()=>close(),
   get uid(){return uid;},get connected(){return !closed&&bus.connected;}});
 }
 return Object.freeze({attach,profile});
});
