/* LAN relay transport for existing G.Coop/G.Royale/G.EggRush messages. */
G.Net=(()=>{
 const handlers=new Set(),peerHandlers=new Set();
 const receive=(from,data)=>handlers.forEach(fn=>{try{fn(from,data);}catch(e){console.error('LAN receive',e);}});
 const stats={sent:0,recv:0,relaySent:0,sentBytes:0,recvBytes:0};
 const knownPeers=new Set(),reported=new Map();
 let roomId=null,hostUid=null,isHost=false;
 const emit=u=>{
  const m=mode(u),previous=reported.get(u);
  if(G.LanBus.peerMode&&previous===m)return;
  if(m==='closed')reported.delete(u);else reported.set(u,m);
  peerHandlers.forEach(fn=>{try{fn(u,m);}catch(e){console.warn(e);}});
  if(previous==='recovering'&&m==='direct'&&G.Coop?.active){
   G.UI?.toast?.(((typeof G!=='undefined'?G:globalThis.G)?.PKMSVVLocale?.text?.('Đường truyền đã nối lại. Đang đồng bộ trận…','Link restored. Synchronizing the match…')??(G.I18n?.lang==='vi'?'Đường truyền đã nối lại. Đang đồng bộ trận…':'Link restored. Synchronizing the match…')),2600);
  }
 };
 G.LanBus.on(msg=>{
  if(msg.t==='data'&&roomId){stats.recv++;stats.recvBytes+=new TextEncoder().encode(JSON.stringify(msg.data)).length;receive(msg.from,msg.data);}
  else if(msg.t==='room'&&roomId)syncMembers((msg.room?.members||[]).map(m=>m.uid));
  else if(msg.t==='peer-status'&&roomId&&knownPeers.has(msg.uid))emit(msg.uid);
  else if(msg.t==='room-closed'||msg.t==='disconnected')close();
 });
 function open(id,host,owner){roomId=id;isHost=!!host;hostUid=owner;syncMembers((G.Social.room?.members||[]).map(x=>x.uid));}
 function close(){const former=[...knownPeers];roomId=null;hostUid=null;isHost=false;knownPeers.clear();former.forEach(emit);}
 function peers(){return roomId?(G.Social.room?.members||[]).filter(x=>x.uid!==G.LanBus.uid).map(x=>x.uid):[];}
 function syncMembers(uids){if(!roomId)return;const next=new Set(uids.filter(u=>u!==G.LanBus.uid));for(const u of knownPeers)if(!next.has(u)){knownPeers.delete(u);emit(u);}for(const u of next){knownPeers.add(u);emit(u);}}
 function mode(u){return roomId&&knownPeers.has(u)?(G.LanBus.peerMode?.(u)||'direct'):'closed';}
 // Only the negotiated Wi-Fi journal calls this. Do not swallow errors:
 // an application handler that partly mutates then throws must poison the
 // journal rather than acknowledge an incompletely applied native frame.
 function receiveResume(from,data){
  if(!roomId||!knownPeers.has(from)||data?.k!=='f'||!G.Social.room?.resumeFrames)throw Error('Native resume frame outside locked peer scope');
  stats.recv++;stats.recvBytes+=new TextEncoder().encode(JSON.stringify(data)).length;
  for(const fn of handlers)fn(from,data);
 }
 function send(to,msg){if(!roomId||!peers().includes(to)||(G.Social.room?.members||[]).some(m=>m.uid===to&&m.bot))return;stats.sent++;stats.sentBytes+=new TextEncoder().encode(JSON.stringify(msg)).length;G.LanBus.send(to,msg);}
 function broadcast(msg,except){for(const u of peers())if(u!==except)send(u,msg);}
 function toHost(msg){if(!isHost&&hostUid)send(hostUid,msg);}
 function injectBot(from,data){
  if(!roomId||!isHost||!/^ai-[0-9a-f]{16}$/.test(from))return;
  if(!(G.Social.room?.members||[]).some(m=>m.uid===from&&m.bot===true))return;
  receive(from,data);
 }
 return {open,close,syncMembers,mode,peers,send,broadcast,toHost,injectBot,receiveResume,slow:()=>false,
  on(fn){handlers.add(fn);},off(fn){handlers.delete(fn);},
  onPeer(fn){peerHandlers.add(fn);},
  get open_(){return!!roomId;},get uid(){return G.LanBus.uid;},
  get hostUid(){return hostUid;},get isHost(){return isHost;},stats};
})();
