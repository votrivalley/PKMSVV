'use strict';
/* LAN/Direct-Wi-Fi Co-op terminal-state recovery.
 * Host replays only the already confirmed match end, never coins, wins,
 * Berry awards, Crown Seals, HP damage or other gameplay events.
 * Guarded by room + actual shared match seed + sender identity.
 */
G.PKMSVVMatchRecovery=(()=>{
 const KEY='pkmsvv-match-terminal-v1',REQUEST='pkmsvv-match-sync-request-v1';
 const REPEAT_MS=1800,MAX_REPEATS=8;
 let session=null,terminal=null,repeat=null,lastRequest=0;
 const room=()=>G.Social?.room;
 const uid=()=>G.Social?.uid;
 const isHost=()=>room()?.host===uid();
 const serialOf=r=>Number.isSafeInteger(r?.matchSerial)&&r.matchSerial>0?r.matchSerial:null;
 const sameRoom=(s,r=room())=>!!(s&&r&&String(r.id)===s.room&&r.host===s.hostUid&&r.mode===s.mode&&(s.serial===null||serialOf(r)===s.serial));
 const finishedRoom=(s,r=room())=>sameRoom(s,r)&&r.open===true&&s.serial!==null&&r.finishedSerial===s.serial;
 const samePacket=(s,d)=>!!(s&&d&&d.room===s.room&&d.seed===s.seed&&d.mode===s.mode&&(s.serial===null?(d.serial==null):d.serial===s.serial));
 const validMode=m=>['coop','royale','eggrush','berry','berryeasy'].includes(m);
 const humanGuests=()=>room()?.members?.filter(x=>!x.bot&&x.uid!==uid())||[];
 function stop(){
  if(repeat!==null)clearInterval(repeat);
  repeat=null;
 }
 function messageTo(to,data){
  if(!to||!G.LanBus?.send)return false;
  G.LanBus.send(to,data);return true;
 }
 function transmit(){
  if(!terminal||!isHost()||!sameRoom(session)||!samePacket(session,terminal)||terminal.host!==session.hostUid)return false;
  for(const member of humanGuests())messageTo(member.uid,terminal);
  return true;
 }
 function confirmedEnd(){
  if(!session||!session.host||session.finished||!isHost()||!sameRoom(session)||!validMode(session.mode)||room()?.open!==true||
     (session.serial!==null&&!finishedRoom(session)))return false;
  if(terminal?.room===session.room&&terminal?.seed===session.seed)return false;
  terminal={k:KEY,room:session.room,seed:session.seed,serial:session.serial,mode:session.mode,
   host:session.hostUid,seq:1,finished:true};
  session.finished=true;session.outcome='confirmed-terminal';
  transmit();
  stop();
  let sent=0;
  repeat=setInterval(()=>{
   if(!terminal||!isHost()||!sameRoom(session)||sent++>=MAX_REPEATS){
    stop();return;
   }
   transmit();
  },REPEAT_MS);
  return true;
 }
 function begin(cfg){
  stop();terminal=null;session=null;
  const r=room(),serial=serialOf(r),seed=cfg?.seed??serial;
  if(!r||!validMode(cfg?.mode)||!validMode(r.mode)||
    cfg.mode!==r.mode||String(cfg.host)!==String(r.host)||
    seed===null||seed===undefined)return false;
  session={room:String(r.id),seed:String(seed),serial,mode:cfg.mode,hostUid:r.host,
   host:cfg.host===uid(),finished:false,startedWhileClosed:r.open===false,outcome:null};
  lastRequest=0;return true;
 }
 function reconcile(data,from){
  if(!session||session.host||session.finished||data?.finished!==true||data.seq!==1||
   from!==session.hostUid||data.host!==from||!sameRoom(session)||!samePacket(session,data)||
   !validMode(data.mode)||data.k!==KEY)return false;
  // Terminal replay can clean up the Client once only. No local endRun, quit,
  // settlement, Game reward path or Client-side victory calculation.
  session.finished=true;session.outcome='confirmed-terminal';
  G.Social?.setPlaying?.(false);
  G.Coop?.end?.();
  G.Game?.toUI?.();
  if(sameRoom(session))room().open=true;
  if(G.LobbyUI?.open)G.LobbyUI.open();
  else G.Flow?.goMenu?.();
  return true;
 }
 function abort(reason){
  stop();terminal=null;
  if(!session||session.finished)return false;
  session.finished=true;session.outcome=reason;
  G.Social?.setPlaying?.(false);
  G.Coop?.end?.();G.Game?.toUI?.();G.Flow?.goMenu?.();
  return true;
 }
 function receive(from,data){
  if(data?.k===KEY)return reconcile(data,from);
  if(data?.k!==REQUEST||!terminal||!isHost()||!sameRoom(session)||from===uid()||
     from===null||!humanGuests().some(m=>m.uid===from)||!samePacket(session,data))return false;
  // Host answers a request by resending terminal state, never by settling again.
  return messageTo(from,terminal);
 }
 function requestSync(reason='resume'){
  if(!session||session.host||session.finished||!sameRoom(session)||!G.LanBus?.send)return false;
  const at=Date.now();
  if(at-lastRequest<1300)return false;
  lastRequest=at;
  messageTo(session.hostUid,{k:REQUEST,room:session.room,seed:session.seed,serial:session.serial,
   mode:session.mode,reason:String(reason).slice(0,16)});
  return true;
 }
 function install(){
  if(!G.Coop?.begin||!G.Social?.finishMatch||!G.LanBus?.on)return false;
  const originalBegin=G.Coop.begin;
  G.Coop.begin=function(cfg,...args){
   const out=originalBegin.call(this,cfg,...args);
   begin(cfg);return out;
  };
  const originalFinish=G.Social.finishMatch;
  G.Social.finishMatch=function(...args){
   // Capture the current session BEFORE any asynchronous room request.
   // A late response for an old match can never finish the next match.
   const started=session;
   const out=originalFinish.apply(this,args);
   return Promise.resolve(out).then(result=>{
    if(started&&session===started&&result!==false&&result?.ok!==false)confirmedEnd();
    return result;
   });
  };
  G.LanBus.on(msg=>{
   if(msg?.t==='data'&&msg.data)receive(msg.from,msg.data);
   if(['room-closed','disconnected'].includes(msg?.t))abort('connection-lost');
  });
  G.Social?.on?.(what=>{
   const r=room();
   if(what!=='room'||!session||session.finished)return;
   if(!sameRoom(session,r)){abort('room-or-host-changed');return;}
   if(!session.host&&session.startedWhileClosed&&finishedRoom(session,r)){
    // Opening a lobby alone is NOT terminal proof. Only a successful
    // finish operation for this original host and exact match serial is.
    reconcile({k:KEY,room:session.room,seed:session.seed,serial:session.serial,
     mode:session.mode,host:session.hostUid,seq:1,finished:true},session.hostUid);
   }
  });
  document.addEventListener?.('visibilitychange',()=>{
   if(!document.hidden)requestSync('visible');
  });
  if(typeof window!=='undefined')
   window.addEventListener?.('pageshow',()=>requestSync('pageshow'));
  return true;
 }
 install();
 return {begin,receive,reconcile,requestSync,transmit,stop,
  get session(){return session?{...session}:null},
  get terminal(){return terminal?{...terminal}:null}};
})();
