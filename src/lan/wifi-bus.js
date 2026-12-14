'use strict';
// Local WebRTC with manual two-way signaling by default. No TURN relay.
// Explicit same-Wi-Fi IPv4 fallback for mixed WebView/browser mDNS failures.
// Independent v3 lab may opt into a pinned STUN service only for approved directory invites.
G.PKMSVVWifiPairing=(()=>{
 function withPeerAddress(description,address=''){
  address=String(address||'').trim();
  if(!address)return description;
  const parts=address.split('.');
  const n=parts.map(Number);
  if(parts.length!==4||parts.some((p,i)=>!/^(0|[1-9][0-9]{0,2})$/.test(p)||n[i]>255)||
     !(n[0]===10||n[0]===192&&n[1]===168||n[0]===172&&n[1]>=16&&n[1]<=31))throw Error('Nhập IPv4 Wi-Fi nội bộ của máy gửi mã (10.x, 172.16–31.x hoặc 192.168.x).');
  if(!description||typeof description.sdp!=='string'||description.sdp.length>32768)throw Error('Invalid Wi-Fi description');
  const lines=description.sdp.split(/\r?\n/),out=[],seen=new Set(lines);let count=0,application=false;
  for(const line of lines){
   if(line.startsWith('m='))application=line.startsWith('m=application ');
   out.push(line);
   if(!application||count>=16||!line.startsWith('a=candidate:'))continue;
   const f=line.split(' ');
   if(f.length<8||f[1]!=='1'||f[2].toLowerCase()!=='udp'||!/^[-a-z0-9.]+\.local\.?$/i.test(f[4])||f[6]!=='typ'||f[7]!=='host'||!/^[0-9]{1,5}$/.test(f[5])||+f[5]<1||+f[5]>65535)continue;
   f[0]='a=candidate:L'+f[0].slice(12,42);f[4]=address;
   const candidate=f.join(' ');if(!seen.has(candidate)){seen.add(candidate);out.push(candidate);count++;}
  }
  return count?{type:description.type,sdp:out.join('\r\n')}:description;
 }
 // STUN is never derived from an invitation, query string or peer input.
 // Only the explicit loopback test harness opts in during this development
 // phase. Future production enablement needs a separately pinned WSS route.
 function iceConfiguration(scope='lan'){
  const config={iceServers:[],iceTransportPolicy:'all'};
  if(scope!=='directory')return config;
  // Room code lookup uses a Worker; the game itself supports Wi-Fi/LAN only.
  if(G.PKMSVVCoop2Internet?.available||['pair','raid'].includes(G.PKMSVVCoop2Internet?.selected))return config;
  if(location.protocol!=='http:'||location.hostname!=='127.0.0.1')return config;
  const legacy=document.querySelector('meta[name="coop2-lab"]');
  const pair=legacy?null:document.querySelector('meta[name="coop2-directory-v3-lab"]');
  const raid=document.querySelector('meta[name="coop2-raid-lab"]');
  const meta=pair||((raid?.dataset.protocol==='3')?raid:null);
  if(!meta||!/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/pair$/.test(meta.content)||meta.dataset.stun!=='cloudflare')return config;
  config.iceServers=[{urls:'stun:stun.cloudflare.com:3478'}];return config;
 }
 function localAddress(address){
  const a=String(address||'').toLowerCase();
  if(/^[-a-z0-9.]+\.local\.?$/.test(a)||a==='::1'||/^(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):[0-9a-f:]+$/.test(a))return true;
  const p=a.split('.'),n=p.map(Number);
  return p.length===4&&p.every((x,i)=>/^(0|[1-9][0-9]{0,2})$/.test(x)&&n[i]<=255)&&
   (n[0]===10||n[0]===127||n[0]===192&&n[1]===168||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===169&&n[1]===254);
 }
 function roomDescription(description,scope='lan'){
  if(scope!=='directory'||!['pair','raid'].includes(G.PKMSVVCoop2Internet?.selected))return description;
  if(!description||typeof description.sdp!=='string'||description.sdp.length>32768)throw Error('Invalid Wi-Fi description');
  let count=0;
  const lines=description.sdp.split(/\r?\n/).filter(line=>{
   if(line.startsWith('a=remote-candidates:'))return false;
   if(!line.startsWith('a=candidate:'))return true;
   const f=line.trim().split(/\s+/),ok=f.length>=8&&f[1]==='1'&&f[2].toLowerCase()==='udp'&&f[6]==='typ'&&f[7]==='host'&&/^[0-9]{1,5}$/.test(f[5])&&+f[5]>0&&+f[5]<=65535&&localAddress(f[4]);
   if(ok)count++;return ok;
  }).map(line=>{
   const m=/^c=IN (IP4|IP6) (\S+)$/.exec(line);
   return m&&!localAddress(m[2])&&!['0.0.0.0','::'].includes(m[2])?'c=IN '+m[1]+' '+(m[1]==='IP4'?'0.0.0.0':'::'):line;
  });
  if(!count)throw Error('Không có địa chỉ mạng nội bộ. Hãy kiểm tra hai máy cùng Wi-Fi.');
  return {type:description.type,sdp:lines.join('\r\n')};
 }
 return {withPeerAddress,iceConfiguration,roomDescription};
})();
(()=>{
 const wifiEnabled=new URLSearchParams(location.search).get('pkmsvvWifi')==='1';
 // A distinct Raid transport can only be instantiated on a loopback
 // fixture carrying an explicit server-authored directory meta tag.
 const raidLab=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/pair$/.test(document.querySelector('meta[name="coop2-raid-lab"]')?.content||'');
 const raidInternet=G.PKMSVVCoop2Internet?.selected==='raid';
 if(!wifiEnabled&&!raidLab&&!raidInternet)return;
 const makeBus=(raidOnly=false)=>{
  const authority=raidOnly?globalThis.PKMSVVRaidAuthorityLab:null;
  const readRaidProfile=raidOnly?globalThis.PKMSVVRaidSessionLab?.profile:null;
  if(raidOnly&&(!authority||!readRaidProfile))throw Error('Raid authority unavailable');
  const listeners=new Set(),links=new Map(),requests=new Map();
  const RECOVERY_MS=45000,RAID_RECOVERY_MS=20000,REPAIR_MS=90000,MAX_BUFFER=2097152;
  // Both peers must opt in, and the module exists only in isolated QA builds.
  const resumeOptIn=!raidOnly&&new URLSearchParams(location.search).get('pkmsvvWifiResume')==='1'&&!!G.PKMSVVWifiResume?.session&&!!crypto.subtle;
  const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  let uid='lan-'+random(10),name='Trainer',room=null,owner=false,next=0,raidRoom=null;
  const emit=m=>listeners.forEach(fn=>{try{fn(m);}catch(e){console.error('Wi-Fi event',e);}});
  const snapshot=()=>room?JSON.parse(JSON.stringify(room)):null; // includes Host-issued matchSerial
  const limit=()=>room?.mode==='royale'?10:(room?.mode==='arena'||room?.mode==='champion')?2:4;
  const dex=d=>G.DEX_BY?.[Number(d)]?Number(d):25;
  const power=v=>{
   const out={};if(!v||typeof v!=='object'||Array.isArray(v))return null;
   for(const [key,min,max,def] of [['hp',0,2000,0],['atkMul',1,5,1],
    ['spdMul',1,4,1],['cdMul',.2,1,1],['dmgReduce',0,.8,0],['regen',0,30,0]]){
    const n=Number(v[key]);out[key]=Number.isFinite(n)?Math.max(min,Math.min(max,n)):def;
   }return out;
  };
  function write(p,msg){
   if(p?.dc?.readyState!=='open')throw Error('Chưa ghép nối với thiết bị');
   if((p.recoveryUntil&&Date.now()>=p.recoveryUntil)||(p.repair&&Date.now()>=p.repair.until)){departed(p.id);throw Error('Đã hết thời gian nối lại Wi-Fi');}
   const text=JSON.stringify(msg);
   if(text.length>262144||p.dc.bufferedAmount+new TextEncoder().encode(text).length>MAX_BUFFER)throw Error('Kết nối Wi-Fi quá chậm');
   p.dc.send(text);
  }
  function drop(id){
   const p=links.get(id);if(!p)return;
   links.delete(id);clearTimeout(p.timer);clearTimeout(p.recoveryTimer);
   const r=p.repair;p.repair=null;clearTimeout(r?.timer);p.journal?.detach();p.pc?.close();
   if(r)emit({t:'resume-ended',uid:id,ok:false});
  }
  function clear(){for(const id of [...links.keys()])drop(id);room=null;raidRoom=null;owner=false;for(const r of requests.values()){clearTimeout(r.timer);r.reject(Error('Đã rời phòng Wi-Fi'));}requests.clear();}
  function publish(){
   const message={t:'room',room:snapshot()};emit(message);
   for(const m of room?.members||[])if(m.uid!==uid&&!m.bot)try{write(links.get(m.uid),message);}catch(_){}
  }
  function closeRaid(reason){
   const id=room?.id||[...links.values()][0]?.room;
   const event={t:'room-closed',id,reason};
   if(owner)for(const p of links.values())if(!p.recoveryUntil)try{write(p,event);}catch(_){}
   clear();emit(id?event:{t:'disconnected',reason});
  }
  function departed(id){
   if(raidOnly){
    if(owner&&!raidRoom?.members.has(id)){drop(id);return;}
    closeRaid('Raid link closed');return;
   }
   if(!owner){clear();emit({t:'room-closed',reason:'host-left'});return;}
   drop(id);if(room?.members.some(m=>m.uid===id)){room.members=room.members.filter(m=>m.uid!==id);publish();}
  }
  // Only a still-open ordered/reliable DataChannel can recover automatically.
  // Preserve membership and all queued events; never insert a replacement
  // channel or a new identity into an active match in this stage.
  const joined=p=>!!(p&&room&&room.members?.some(m=>m.uid===p.id&&!m.bot));
  const recoveringMatch=p=>joined(p)&&room.mode==='coop'&&room.open===false&&p.everOpened;
  // Raid uses authoritative full snapshots, not Survival's frame journal.
  // Only the original ordered channel may recover; never replace a peer.
  const recoveringRaid=p=>raidOnly&&joined(p)&&room.mode==='raid'&&room.open===false&&p.everOpened&&p.dc?.readyState==='open';
  function setMode(p,mode){
   if(links.get(p.id)!==p||p.mode===mode)return;
   const prior=p.mode;p.mode=mode;
   if(joined(p)){
    emit({t:'peer-status',uid:p.id,mode});
    if(raidOnly&&owner&&raidRoom?.raidMatch&&!room.open&&(mode==='recovering'||prior==='recovering'&&mode==='direct')){
     emit({t:mode==='recovering'?'raid-peer-away':'raid-peer-back',uid:p.id,id:room.id,serial:room.matchSerial,seed:room.raidMatch.seed});
    }
   }
  }
  function refreshLink(p){
   if(links.get(p.id)!==p||!p.pc)return;
   if(p.repair){repairOpen(p);return;}
   const state=p.pc.connectionState,ice=p.pc.iceConnectionState,dc=p.dc?.readyState;
   if(p.recoveryUntil&&Date.now()>=p.recoveryUntil){departed(p.id);return;}
   if(p.everOpened&&(state==='failed'||state==='closed'||ice==='failed'||dc==='closed'||dc==='closing')){
    lostLink(p);return;
   }
   if(dc==='open'&&state==='connected'&&ice!=='disconnected'){
    clearTimeout(p.recoveryTimer);p.recoveryTimer=null;p.recoveryUntil=0;
    p.everOpened=true;setMode(p,'direct');return;
   }
   if((state==='disconnected'||ice==='disconnected')&&(recoveringMatch(p)||recoveringRaid(p))){
    if(!p.recoveryUntil){
     const duration=raidOnly?RAID_RECOVERY_MS:RECOVERY_MS;
     p.recoveryUntil=Date.now()+duration;
     p.recoveryTimer=setTimeout(()=>{if(links.get(p.id)===p)departed(p.id);},duration);
    }
    setMode(p,'recovering');return;
   }
   if(raidOnly&&p.everOpened&&(state==='disconnected'||ice==='disconnected')){departed(p.id);return;}
   // Do not reset the deadline during ICE checking or repeated events.
   if(p.recoveryUntil){setMode(p,'recovering');return;}
   setMode(p,'connecting');
  }
  function peerMode(id){
   const member=room?.members?.find(m=>m.uid===id);
   if(!member||member.bot||id===uid||(!owner&&id!==room.host))return null;
   return links.get(id)?.mode||'closed';
  }
  // Native frame journal and bounded replacement of the original live link.
  // A room's locked epoch negotiates the format once, never mid-match.
  const twoHumans=r=>r?.members?.filter(m=>!m.bot).length===2;
  function journalScope(p){
   if(!room?.resumeFrames||room.mode!=='coop'||!twoHumans(room)||!joined(p)||!p.resumeCap||!Number.isSafeInteger(room.matchSerial)||room.matchSerial<1)return null;
   const guest=owner?p.id:uid;
   if(!room.members.some(m=>m.uid===guest&&!m.bot)||(!owner&&p.id!==room.host))return null;
   return {room:room.id,host:room.host,guest,serial:room.matchSerial,mode:'coop'};
  }
  function syncJournals(){
   for(const p of links.values()){
    const scope=journalScope(p);
    const key=scope?G.PKMSVVWifiResume.scopeOf(scope):null;
    if(p.journal&&p.journalKey===key)continue;
    p.journal?.detach();p.journal=null;p.journalKey=null;p.rawRejected=0;p.staleRejected=0;
    if(!key||room.open)continue;
    const journal=G.PKMSVVWifiResume.session(scope,uid,p.token,(frame)=>{
     if(links.get(p.id)!==p||p.journal!==journal||G.PKMSVVWifiResume.scopeOf(journalScope(p))!==key)throw Error('Native frame epoch changed');
     if(frame?.k!=='f'||!G.Net?.receiveResume)throw Error('Invalid native frame delivery');
     G.Net.receiveResume(p.id,frame);
    });
    p.journal=journal;p.journalKey=key;
    journal.bindInitial(packet=>write(p,{t:'resume-packet',packet}));
   }
  }
  function journalReceive(p,packet){
   if(!p.journal){p.staleRejected=(p.staleRejected||0)+1;return;}
   try{
    if(!p.journal.receive(packet))p.staleRejected++;
    // A failed ACK write means this is not a recoverable delivery path yet.
    if(!p.journal.state().bound){
     if(!p.repair&&canRepair(p)){lostLink(p);return;}
     throw Error('Native journal link is detached');
    }
    scheduleRepair(p);
   }catch(e){
    console.warn('Wi-Fi native journal: '+e.message);
    if(links.get(p.id)===p)departed(p.id);
   }
  }
  function resumeStatus(id){
   const p=links.get(id);if(!p?.journal)return null;
   return {room:room?.id,serial:room?.matchSerial,peer:id,rawRejected:p.rawRejected,staleRejected:p.staleRejected,...p.journal.state(),repair:p.repair?{until:p.repair.until,phase:p.repair.phase}:null};
  }
  // Keep the original room and actors alive. No new join/start, no reload,
  // no migration and no fabricated snapshot or terminal settlement.
  function canRepair(p){
   return !!(p?.journal&&!p.journal.state().failed&&recoveringMatch(p)&&G.Coop?.active&&
    G.Game?.player&&['playing','held','levelup','choice','paused','pause'].includes(G.Game.state)&&G.Coop.resumeFlush);
  }
  function repairLive(p){
   return !!(p?.repair&&links.get(p.id)===p&&Date.now()<p.repair.until&&canRepair(p)&&
    G.Game.player===p.repair.actor&&p.journalKey===p.repair.key);
  }
  function requireRepair(p){
   if(!repairLive(p))throw Error('Phiên nối lại đã hết hạn hoặc trận đã kết thúc');
   return p.repair;
  }
  function lostLink(p){
   if(!p||links.get(p.id)!==p)return;
   if(p.repair||!canRepair(p)){departed(p.id);return;}
   clearTimeout(p.recoveryTimer);p.recoveryUntil=0;p.recoveryTimer=null;
   const r={key:p.journalKey,actor:G.Game.player,until:Date.now()+REPAIR_MS,phase:'pairing',busy:false,
    localReady:false,remoteReady:false,replaying:false,scheduled:false,remoteDrain:null,lastDrain:null,finalSent:false,goSent:false};
   p.repair=r;p.journal.detach();
   const old=p.pc;p.pc=null;p.dc=null;old?.close();
   r.timer=setTimeout(()=>{if(links.get(p.id)===p&&p.repair===r)departed(p.id);},REPAIR_MS);
   setMode(p,'recovering');
   emit({t:'resume-needed',uid:p.id,host:owner,until:r.until});
   // Capture native q/outEv once AFTER the caller's original frame returns.
   queueMicrotask(()=>{
    if(!repairLive(p))return;
    try{G.Coop.resumeFlush();}catch(e){departed(p.id);}
   });
  }
  function repairPeer(){
   const p=[...links.values()].find(p=>p.repair);
   requireRepair(p);return p;
  }
  function repairInfo(){
   const p=[...links.values()].find(p=>p.repair);
   return p?{uid:p.id,host:owner,until:p.repair.until,phase:p.repair.phase}:null;
  }
  function abortResume(){const p=[...links.values()].find(p=>p.repair);if(!p)return false;departed(p.id);return true;}
  function control(p,kind,extra={}){
   const r=requireRepair(p),s=p.journal.state();
   write(p,{t:'resume-control',kind,key:r.key,gen:s.generation,...extra});
  }
  function completeRepair(p){
   const r=requireRepair(p);clearTimeout(r.timer);
   p.repair=null;p.everOpened=true;setMode(p,'direct');
   emit({t:'resume-ended',uid:p.id,ok:true});
  }
  function equalWatermarks(s,remote){return !!remote&&s.pending===0&&remote.tx===s.rx&&remote.rx===s.tx;}
  function scheduleRepair(p){
   const r=p?.repair;if(!r||r.scheduled)return;
   r.scheduled=true;queueMicrotask(()=>{
    r.scheduled=false;
    if(links.get(p.id)!==p||p.repair!==r)return;
    try{repairProgress(p);}catch(e){console.warn('Wi-Fi reconnect: '+e.message);departed(p.id);}
   });
  }
  function repairProgress(p){
   const r=requireRepair(p);
   if(!r.localReady||!r.remoteReady)return;
   if(!r.replaying){
    r.phase='replaying';r.replaying=true;
    if(!p.journal.flush())throw Error('Replay failed');
   }
   const s=p.journal.state();
   if(!s.bound||s.failed)throw Error('Replay link failed');
   if(s.pending!==0)return;
   const watermark=s.tx+':'+s.rx;
   if(r.lastDrain!==watermark){
    r.lastDrain=watermark;control(p,'drained',{tx:s.tx,rx:s.rx});
   }
   if(!owner||!equalWatermarks(s,r.remoteDrain)||r.goSent)return;
   if(!r.finalSent){
    // A fresh authoritative native frame follows every replayed event.
    // This includes team clock/level, enemies, Rift HP and pending choices.
    r.finalSent=true;G.Coop.resumeFlush();
    if(p.journal.state().tx<=s.tx)throw Error('Missing final native host frame');
    scheduleRepair(p);return;
   }
   r.goSent=true;r.phase='confirming';control(p,'go',{tx:s.tx,rx:s.rx});
  }
  function repairControl(p,m){
   const r=requireRepair(p),s=p.journal.state();
   if(!r.localReady||m.key!==r.key||m.gen!==s.generation)throw Error('Invalid resume control scope');
   if(m.kind==='ready'){
    r.remoteReady=true;scheduleRepair(p);return;
   }
   if(!r.remoteReady||!r.replaying)throw Error('Resume control before replay');
   if(!Number.isSafeInteger(m.tx)||m.tx<0||!Number.isSafeInteger(m.rx)||m.rx<0)throw Error('Invalid resume watermark');
   if(m.kind==='drained'){
    if(m.rx>s.tx||m.tx>s.rx)throw Error('Impossible drained watermark');
    r.remoteDrain={tx:m.tx,rx:m.rx};scheduleRepair(p);return;
   }
   if(m.kind==='go'&&!owner&&equalWatermarks(s,m)){
    control(p,'confirm',{tx:s.tx,rx:s.rx});completeRepair(p);return;
   }
   if(m.kind==='confirm'&&owner&&r.goSent&&equalWatermarks(s,m)){
    completeRepair(p);return;
   }
   throw Error('Resume barrier mismatch');
  }
  function repairOpen(p){
   const r=p.repair,pc=p.pc,dc=p.dc;
   if(!repairLive(p)){departed(p.id);return;}
   if(pc.connectionState==='failed'||pc.connectionState==='closed'||pc.iceConnectionState==='failed'||dc?.readyState==='closed'){
    departed(p.id);return;
   }
   if(r.localReady||dc?.readyState!=='open')return;
   try{
    p.journal.bindReplacement(packet=>write(p,{t:'resume-packet',packet}));
    r.localReady=true;r.phase='replaying';control(p,'ready');scheduleRepair(p);
   }catch(e){console.warn('Wi-Fi replacement bind: '+e.message);departed(p.id);}
  }
  async function repairOffer(){
   const p=repairPeer(),r=requireRepair(p);
   if(!owner||r.busy||p.pc)throw Error('Chỉ Host được tạo một mã nối lại');
   r.busy=true;
   try{
    const pc=installPC(p,new RTCPeerConnection(G.PKMSVVWifiPairing.iceConfiguration(p.iceScope)));
    p.attach(pc.createDataChannel('pkmsvv',{ordered:true}));
    await pc.setLocalDescription(await pc.createOffer());await gathered(pc);
    requireRepair(p);const ticket=await p.journal.makeOffer(G.PKMSVVWifiPairing.roomDescription(pc.localDescription.toJSON(),p.iceScope));requireRepair(p);
    return encode(ticket,'PKMRESUME1');
   }catch(e){if(links.get(p.id)===p)departed(p.id);throw e;}finally{r.busy=false;}
  }
  async function repairAnswer(text){
   const p=repairPeer(),r=requireRepair(p);
   if(owner||r.busy||p.pc)throw Error('Chỉ máy khách được tạo phản hồi nối lại');
   r.busy=true;let authenticated=false;
   try{
    const ticket=await decodeValue(text,'PKMRESUME1');requireRepair(p);
    const desc=await p.journal.readOffer(ticket);authenticated=true;requireRepair(p);
    const pc=installPC(p,new RTCPeerConnection(G.PKMSVVWifiPairing.iceConfiguration(p.iceScope)));
    await pc.setRemoteDescription(G.PKMSVVWifiPairing.roomDescription(desc,p.iceScope));await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);
    requireRepair(p);const answer=await p.journal.makeAnswer(G.PKMSVVWifiPairing.roomDescription(pc.localDescription.toJSON(),p.iceScope));requireRepair(p);
    return encode(answer,'PKMRESUME1');
   }catch(e){if(authenticated&&links.get(p.id)===p)departed(p.id);throw e;}finally{r.busy=false;}
  }
  async function repairAccept(text){
   const p=repairPeer(),r=requireRepair(p);
   if(!owner||r.busy||!p.pc||r.localReady)throw Error('Không có lời mời nối lại đang chờ');
   r.busy=true;let authenticated=false;
   try{
    const ticket=await decodeValue(text,'PKMRESUME1');requireRepair(p);
    const desc=await p.journal.readAnswer(ticket);authenticated=true;requireRepair(p);
    await p.pc.setRemoteDescription(G.PKMSVVWifiPairing.roomDescription(desc,p.iceScope));if(p.repair){requireRepair(p);repairOpen(p);}
   }catch(e){if(authenticated&&links.get(p.id)===p)departed(p.id);throw e;}finally{r.busy=false;}
  }
  function publishRaid(){
   const r=raidRoom,m=r.raidMatch;
   room={simple:2,id:r.id,host:r.host,mode:'raid',open:r.open,matchSerial:r.matchSerial,finishedSerial:r.finishedSerial,
    raid:r.raid,raidPlay:true,raidLobby:true,raidRandom:true,members:[...r.members.values()],
    raidMatch:m?{serial:r.matchSerial,seed:m.seed,roster:[...m.roster]}:null};
   const event={t:'room',room:snapshot()};
   // Guests see the frozen roster before the first native Host frame.
   try{for(const peer of r.members.keys())if(peer!==uid)write(links.get(peer),event);}
   catch(e){closeRaid('Raid roster delivery failed');throw e;}
   emit(event);
  }
  function raidLocal(action,data,who){
   if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid Raid request');
   const host=owner&&who===uid,p=links.get(who);
   if(action==='create'){
    if(who!==uid||room||links.size||data.mode!=='raid'||data.raidRandom!==true||data.raidPlay!==true||data.raidLobby!==true)throw Error('Invalid Raid create');
    const m=readRaidProfile(data,false,true,['mode','raidRandom','raidPlay','raidLobby','visibility']);
    owner=true;raidRoom={id:'wifi-'+random(12),host:uid,mode:'raid',open:true,matchSerial:0,finishedSerial:0,
     raid:null,raidRandom:true,raidPlay:true,raidLobby:true,raidMatch:null,members:new Map([[uid,{uid,...m}]])};
    publishRaid();return snapshot();
   }
   const r=raidRoom;
   if(!r||!owner)throw Error('No Raid room');
   if(action==='join'){
    if(!p||who===uid||!r.open||r.members.has(who)||r.members.size>=4||data.id!==r.id||
       data.raidRandom!==true||data.raidPlay!==true||data.raidLobby!==true||data.simple!==2)throw Error('Invalid Raid join');
    const m=readRaidProfile(data,false,true,['id','raidRandom','raidPlay','raidLobby','raidResume','simple']);
    r.members.set(who,{uid:who,...m});clearTimeout(p.timer);publishRaid();return snapshot();
   }
   if(!r.members.has(who))throw Error('Not a Raid member');
   if(action==='raidReady'){
    if(!r.open||typeof data.ready!=='boolean')throw Error('Raid locked');
    const m=readRaidProfile(data,data.ready,true,['ready','raidPity']);
    r.members.set(who,{uid:who,...m});publishRaid();return true;
   }
   if(action==='open'){
    if(!host||Object.keys(data).length!==1||data.open!==false||!authority.lock(r,who))throw Error('Raid not ready or not Host');
    publishRaid();return true;
   }
   if(action==='raidInput'){
    const d=Object.keys(data).length===1&&authority.input(r,who,data.input);
    if(!d)throw Error('Invalid Raid input');
    // Consume sequence but never apply an old input while this peer is away.
    if(p?.mode!=='recovering')emit({t:'data',from:who,data:d});
    return true;
   }
   if(action==='raidState'){
    if(!host||Object.keys(data).length!==1||!authority.state(r,who,data.state))throw Error('Invalid Raid frame');
    try{
     for(const peer of r.raidMatch.roster)if(peer!==uid){
      const link=links.get(peer);
      // Returning guests request the latest frame and their own receipt.
      if(link?.mode==='recovering')continue;
      const s=authority.sync(r,peer,r.matchSerial,r.raidMatch.seed);
      write(link,{t:'data',data:s.frame,...(s.award?{award:s.award}:{})});
     }
    }catch(e){closeRaid('Raid state delivery failed');throw e;}
    return authority.sync(r,who,r.matchSerial,r.raidMatch.seed)?.award||true;
   }
   if(action==='raidSync'){
    const s=Object.keys(data).length===2&&authority.sync(r,who,data.serial,data.seed);
    if(!s)throw Error('Wrong Raid scope');return s;
   }
   if(action==='leave'){
    if(Object.keys(data).length)throw Error('Invalid leave');
    if(host)closeRaid('Host left');
    else setTimeout(()=>{if(raidRoom===r)closeRaid('Raid peer left');},0);
    return true;
   }
   throw Error('Unsupported Raid action');
  }
  function local(action,data,who=uid){
   if(raidOnly)return raidLocal(action,data,who);
   const host=owner&&who===uid,p=links.get(who);
   if(action==='hello'){
    const n=String(data.name||'Trainer').trim().slice(0,24)||'Trainer';
    if(who===uid)name=n;else if(p)p.name=n;
    return {uid:who,name:n};
   }
   if(action==='list')return [];
   if(action==='create'){
    if(who!==uid||room||links.size)throw Error('Rời phòng hoặc hủy ghép nối trước khi tạo phòng khác');
    owner=true;room={...(G.SimplePair?.enabled?{simple:2}:{}),id:'wifi-'+random(12),host:uid,mode:['coop','royale','eggrush','berry','berryeasy','fossil_lab','arena','champion'].includes(data.mode)?data.mode:'coop',visibility:'private',open:true,matchSerial:0,finishedSerial:0,
     members:[{uid,name,dex:dex(data.dex),shiny:!!data.shiny,power:power(data.power)}]};publish();return snapshot();
   }
   if(action==='join'){
    if(!owner||!p||data.id!==room?.id||!room.open)throw Error('Phòng không còn chờ người chơi');
    if(room.members.some(m=>m.uid===who))return snapshot();
    if(room.members.length>=limit())throw Error('Phòng đã đủ người và AI');
    if(room.simple&&data.simple!==2)throw Error('Update required / Hãy cập nhật game');
    room.members.push({uid:who,name:p.name||'Trainer',dex:dex(data.dex),shiny:!!data.shiny,power:power(data.power)});
    clearTimeout(p.timer);publish();return snapshot();
   }
   if(!room)throw Error('Chưa tạo phòng');
   if(!room.members.some(m=>m.uid===who))throw Error('Chưa tham gia phòng');
   if(room.simple&&action==='ready'){
    if(host||!room.open||typeof data.ready!=='boolean')throw Error('Invalid ready state');
    room.members.find(m=>m.uid===who).ready=data.ready;publish();return true;
   }
   if(action==='update'){
    if(room.simple){
     if(!room.open)throw Error('Room locked');
     const member=room.members.find(m=>m.uid===who);
     if(member.dex!==dex(data.dex)||member.shiny!==!!data.shiny)member.ready=false;
    }
    Object.assign(room.members.find(m=>m.uid===who),{dex:dex(data.dex),shiny:!!data.shiny,power:power(data.power)});publish();return true;
   }
   if(action==='leave'){
    if(host){for(const id of [...links.keys()])try{write(links.get(id),{t:'room-closed',reason:'host-left'});}catch(_){};clear();emit({t:'room-closed'});}
    else{room.members=room.members.filter(m=>m.uid!==who);publish();}
    return true;
   }
   if(!host)throw Error('Chỉ Host được thực hiện thao tác này');
   // A stale/invalid finish or a no-op lock request must not cancel the
   // current repair reservation. Only a valid transition may invalidate it.
   if(action==='finish'&&Number.isSafeInteger(data.matchSerial)&&data.matchSerial===room.matchSerial||
      action==='open'&&room.open!==!!data.open)
    for(const q of [...links.values()])if(q.repair)departed(q.id);
   if(action==='open'){
    if(room.open&&data.open===false){
     if(room.simple&&!G.SimplePair.canStart(room))throw Error('Chưa sẵn sàng');
     room.matchSerial=(room.matchSerial||0)+1;room.finishedSerial=0;
     const humans=room.members.filter(m=>!m.bot&&m.uid!==uid);
     room.resumeFrames=!!(resumeOptIn&&room.mode==='coop'&&humans.length===1&&links.get(humans[0].uid)?.resumeCap&&links.get(humans[0].uid)?.mode==='direct');
    }
    room.open=!!data.open;syncJournals();publish();return true;
   }
   if(action==='finish'){
    if(!Number.isSafeInteger(data.matchSerial)||data.matchSerial!==room.matchSerial)throw Error('Lượt trận đã thay đổi.');
    if(room.simple)for(const m of room.members)m.ready=false;
    room.finishedSerial=room.matchSerial;room.open=true;room.members=room.members.filter(m=>!m.bot);publish();return snapshot();
   }
   if(!room.open)throw Error('Hãy trở về sảnh trước');
   if(action==='addBot'){
     if(room.mode==='arena'||room.mode==='champion')throw Error('Arena 1v1 chỉ nhận hai người chơi thật.');
    if(room.members.length>=limit())throw Error('Phòng đã đủ người và AI');
    const used=new Set(room.members.map(m=>m.dex));let pool=Object.keys(G.DEX_BY||{}).map(Number).filter(d=>d>0&&!used.has(d));
    if(!pool.length)pool=[25];const species=G.DEX_BY?.[Number(data.dex)]?Number(data.dex):pool[Math.floor(Math.random()*pool.length)];
    room.members.push({uid:'ai-'+random(8),name:'AI · '+(G.DEX_BY?.[species]?.name||'Pokémon'),dex:species,shiny:false,bot:true});publish();return snapshot();
   }
   if(action==='setBot'){
    const bot=room.members.find(m=>m.uid===data.uid&&m.bot),mon=G.DEX_BY?.[Number(data.dex)];
    if(!bot||!mon||!Number.isSafeInteger(data.dex)||data.dex<1||data.dex>1025)throw Error('AI hoặc Pokémon không hợp lệ');
    Object.assign(bot,{dex:data.dex,name:'AI · '+mon.name,shiny:false});publish();return snapshot();
   }
   if(action==='kick'||action==='removeBot'){
    const m=room.members.find(m=>m.uid===data.uid&&m.uid!==uid&&(action!=='removeBot'||m.bot));
    if(!m)throw Error('Không tìm thấy thành viên');
    if(!m.bot)try{write(links.get(m.uid),{t:'room-closed',reason:'kicked'});}catch(_){}
    room.members=room.members.filter(p=>p!==m);drop(m.uid);publish();return snapshot();
   }
   throw Error('Thao tác không được hỗ trợ');
  }
  function setup(id,token,iceScope='lan'){
   if(typeof RTCPeerConnection==='undefined')throw Error('Thiết bị chưa hỗ trợ kết nối Wi-Fi WebRTC');
   const p={id,token,iceScope:iceScope==='directory'?'directory':'lan',pc:null,dc:null,name:'Trainer',mode:'connecting',everOpened:false,recoveryUntil:0,recoveryTimer:null,repair:null};links.set(id,p);
   p.timer=setTimeout(()=>{if(links.get(id)===p){drop(id);if(!owner){clear();emit({t:'disconnected'});}}},120000);
   installPC(p,new RTCPeerConnection(G.PKMSVVWifiPairing.iceConfiguration(p.iceScope)));return p;
  }
  function installPC(p,pc){
   const id=p.id;p.pc=pc;
   const current=()=>links.get(id)===p&&p.pc===pc;
   const attach=dc=>{
    if(!current()){dc.close();return;}
    p.dc=dc;dc.onopen=()=>{if(current()&&p.dc===dc){p.everOpened=true;refreshLink(p);}};
    dc.onclose=()=>{if(current()&&p.dc===dc)lostLink(p);};
    if(dc.readyState==='open'){p.everOpened=true;refreshLink(p);}
    dc.onmessage=e=>{
     if(!current()||p.dc!==dc)return;
     if((p.recoveryUntil&&Date.now()>=p.recoveryUntil)||(p.repair&&Date.now()>=p.repair.until)){departed(id);return;}
     if(typeof e.data!=='string'||e.data.length>262144)return;
     let m;try{m=JSON.parse(e.data);}catch(_){return;}
     if(m.t==='resume-control'){
      if(!p.repair)return;
      try{if(!p.repair.localReady)repairOpen(p);if(p.repair)repairControl(p,m);}catch(e){console.warn('Wi-Fi resume barrier: '+e.message);departed(id);}
      return;
     }
     if(m.t==='resume-packet'){
      if(p.repair&&!p.repair.localReady){departed(id);return;}
      journalReceive(p,m.packet);return;
     }
     if(p.repair){if(!owner&&m.t==='room-closed'){clear();emit(m);}return;}
     // In a negotiated epoch, an unsequenced native frame cannot bypass the journal.
     if(m.t==='data'&&m.data?.k==='f'&&p.journal){p.rawRejected++;return;}
     if(owner){
      if(m.t==='req'&&Number.isSafeInteger(m.rid)){
       try{const result=local(m.action,m.data||{},id);write(p,{t:'response',rid:m.rid,ok:true,result});if(m.action==='leave')setTimeout(()=>drop(id),200);}
       catch(e){try{write(p,{t:'response',rid:m.rid,ok:false,error:e.message});}catch(_){}}
      }else if(!raidOnly&&m.t==='data'&&room?.members.some(m=>m.uid===id))emit({t:'data',from:id,data:m.data});
     }else{
      if(m.t==='room'){
       if(!m.room||m.room.id!==p.room||m.room.host!==p.id||raidOnly&&m.room.mode!=='raid'||!raidOnly&&m.room.mode==='raid')return;
       if(room?.id===m.room.id&&(m.room.matchSerial<room.matchSerial||(m.room.matchSerial===room.matchSerial&&room.finishedSerial===room.matchSerial&&room.matchSerial>0&&(m.room.finishedSerial!==room.matchSerial||!m.room.open))))return;
       room=m.room;clearTimeout(p.timer);
       if(!room.open&&room.resumeFrames&&!p.resumeCap){clear();emit({t:'room-closed',reason:'resume-capability-mismatch'});return;}
       syncJournals();emit(m);
      }
      else if(m.t==='room-closed'){if(!raidOnly||m.id===p.room){clear();emit(m);}}
      else if(m.t==='data'){
       if(!raidOnly)emit({t:'data',from:id,data:m.data});
       else if(room?.mode==='raid'&&!room.open&&m.data?.k==='pkmsvv-raid-state-v1')emit({t:'data',from:id,data:m.data,...(m.award?{award:m.award}:{})});
      }
      else if(m.t==='response'){
       const r=requests.get(m.rid);if(r){requests.delete(m.rid);clearTimeout(r.timer);m.ok?r.resolve(m.result):r.reject(Error(m.error));}
      }
     }
    };
   };
   pc.onconnectionstatechange=()=>{if(current())refreshLink(p);};
   pc.oniceconnectionstatechange=()=>{if(current())refreshLink(p);};
   pc.ondatachannel=e=>attach(e.channel);p.attach=attach;return pc;
  }
  async function gathered(pc){
   if(pc.iceGatheringState==='complete')return;
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{
     pc.removeEventListener('icegatheringstatechange',check);
     // STUN can be unreachable while local ICE candidates are usable. Keep
     // the already-gathered direct candidates rather than requiring STUN.
     const direct=/^a=candidate:[^\r\n]+ typ (?:host|srflx|prflx)(?: |$)/m.test(pc.localDescription?.sdp||'');
     if(pc.getConfiguration().iceServers.length&&direct&&pc.connectionState!=='closed'){resolve();return;}
     reject(Error('Không lấy được địa chỉ Wi-Fi. Thử tạo lời mời lại.'));
    },8000);
    function check(){if(pc.iceGatheringState==='complete'){clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();}}
    pc.addEventListener('icegatheringstatechange',check);check();
   });
  }
  async function encode(value,prefix='PKMWIFI1',plain=false){
   const bytes=new TextEncoder().encode(JSON.stringify(value));
   const packed=!plain&&typeof CompressionStream==='function'?new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()):bytes;
   let text='';for(const b of packed)text+=String.fromCharCode(b);
   return prefix+'.'+(packed===bytes?'J':'Z')+'.'+btoa(text).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  async function decodeValue(text,prefix){
   const match=String(text).trim().match(/^(PKMWIFI1|PKMRESUME1)\.([JZ])\.([A-Za-z0-9_-]{20,16000})$/);
   if(!match||match[1]!==prefix)throw Error('Lời mời Wi-Fi không hợp lệ');
   let bytes=Uint8Array.from(atob(match[3].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
   if(match[2]==='Z'){
    if(typeof DecompressionStream!=='function')throw Error('Trình duyệt cần được cập nhật để đọc lời mời');
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(),chunks=[];let length=0;
    try{while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>32768)throw Error('Lời mời quá dài');chunks.push(r.value);}}
    finally{await reader.cancel().catch(()=>{});}
    bytes=new Uint8Array(length);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
   }
   return JSON.parse(new TextDecoder().decode(bytes));
  }
  async function decode(text){
   const v=await decodeValue(text,'PKMWIFI1');
   if(v.v!==1||!/^lan-[0-9a-f]{20}$/.test(v.host)||!/^lan-[0-9a-f]{20}$/.test(v.guest)||!/^wifi-[0-9a-f]{24}$/.test(v.room)||!/^\w{32}$/.test(v.token)||!['offer','answer'].includes(v.description?.type)||typeof v.description.sdp!=='string')throw Error('Lời mời không đúng định dạng');
   return v;
  }
  async function compatibleCode(text){const code=await encode(await decode(text),'PKMWIFI1',true);if(code.length>16012)throw Error('Lời mời quá dài; cập nhật trình duyệt để dùng mã nén.');return code;}
  async function invitation(iceScope='lan'){
   if(!owner||!room?.open)throw Error('Chỉ Host ở sảnh được mời bạn');
   if(room.members.length>=limit()||links.size>=limit()-1)throw Error('Đã đủ người hoặc lời mời đang chờ. Hãy hủy lời mời cũ.');
   const guest='lan-'+random(10),token=random(16),p=setup(guest,token,iceScope);p.resumeOffered=resumeOptIn;p.attach(p.pc.createDataChannel('pkmsvv',{ordered:true}));
   try{await p.pc.setLocalDescription(await p.pc.createOffer());await gathered(p.pc);return encode({v:1,host:uid,guest,token,room:room.id,mode:room.mode,simple:room.simple,resumeFrames:p.resumeOffered,description:G.PKMSVVWifiPairing.roomDescription(p.pc.localDescription.toJSON(),p.iceScope)});}
   catch(e){drop(guest);throw e;}
  }
  async function answer(text,peerAddress='',iceScope='lan'){
   if(room||links.size)throw Error('Rời phòng hoặc hủy ghép nối hiện tại trước');
   const v=await decode(text);if(v.description.type!=='offer'||raidOnly!==(v.mode==='raid'))throw Error('Cần lời mời từ Host tương thích');
   uid=v.guest;owner=false;const p=setup(v.host,v.token,iceScope);p.room=v.room;p.resumeCap=resumeOptIn&&v.resumeFrames===true;
   try{await p.pc.setRemoteDescription(G.PKMSVVWifiPairing.roomDescription(G.PKMSVVWifiPairing.withPeerAddress(v.description,peerAddress),p.iceScope));await p.pc.setLocalDescription(await p.pc.createAnswer());await gathered(p.pc);return encode({...v,resumeFrames:p.resumeCap,description:G.PKMSVVWifiPairing.roomDescription(p.pc.localDescription.toJSON(),p.iceScope)});}
   catch(e){drop(v.host);throw e;}
  }
  async function accept(text,peerAddress=''){
   const v=await decode(text),p=links.get(v.guest);
   if(!owner||!room?.open||v.description.type!=='answer'||v.host!==uid||v.room!==room.id||!p||p.token!==v.token||p.accepted)throw Error('Phản hồi không khớp lời mời đang chờ');
   p.resumeCap=!!(p.resumeOffered&&v.resumeFrames===true);
   await p.pc.setRemoteDescription(G.PKMSVVWifiPairing.roomDescription(G.PKMSVVWifiPairing.withPeerAddress(v.description,peerAddress),p.iceScope));p.accepted=true;
  }
  async function connect(){
   if(owner||!links.size)return uid;
   const p=[...links.values()][0];if(p.repair)throw Error('Đang nối lại trận');if(p.dc?.readyState==='open')return uid;
   await new Promise((resolve,reject)=>{
    let finished=false;
    const settle=error=>{
     if(finished)return;finished=true;clearInterval(poll);clearTimeout(timer);
     if(error)reject(error);else resolve();
    };
    // Multiple genuine peer connections require additional LAN ICE time on busy PCs.
    const timer=setTimeout(()=>settle(Error('Chưa ghép nối WebRTC sau 30 giây. Kiểm tra Host và cùng Wi-Fi rồi thử lại.')),30000);
    const poll=setInterval(()=>{
     if(p.dc?.readyState==='open')settle();
     else if(!links.has(p.id)||p.pc.connectionState==='closed'||p.pc.connectionState==='failed')
      settle(Error('Ghép nối đã đóng hoặc ICE thất bại'));
    },100);
   });return uid;
  }
  async function request(action,data={}){
   if(raidOnly&&!owner&&[...links.values()].some(p=>p.mode==='recovering')){
    if(action==='leave'){closeRaid('Raid guest left during recovery');return true;}
    throw Error('Đang nối lại Raid');
   }
   if(!owner&&repairInfo()){if(action==='leave'){abortResume();return true;}throw Error('Đang nối lại trận');}
   if(owner||action==='create'||!links.size&&['hello','list'].includes(action))return local(action,data);
   await connect();const p=[...links.values()][0],id=++next;
   const result=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{requests.delete(id);reject(Error('Host không phản hồi'));},9000);requests.set(id,{resolve,reject,timer});
    try{write(p,{t:'req',rid:id,action,data});}catch(e){requests.delete(id);clearTimeout(timer);reject(e);}
   });
   if(action==='leave'){const id=room?.id;clear();emit({t:'room-closed',...(raidOnly?{id}:{})});}return result;
  }
  function send(to,data){
   if(raidOnly)return false; // no unvalidated generic gameplay packets
   const p=links.get(to);
   try{
    if(p?.journal&&data?.k==='f'){
     if(p.repair)requireRepair(p);
     p.journal.enqueue(data);
     if(!p.journal.state().bound&&!p.repair){lostLink(p);return links.get(to)===p&&!!p.repair;}
     if(p.repair?.localReady&&!p.journal.state().bound)throw Error('Replay link failed');
     scheduleRepair(p);
    }else{
     if(p?.repair)return false;
     write(p,{t:'data',data});
    }
    return true;
   }
   catch(e){
    // A lost frame may carry a non-idempotent damage/choice/terminal event.
    // Fail closed rather than claiming recovery after overflowing the
    // reliable queue. Lobby/non-Co-op behavior stays unchanged.
    if(links.get(to)===p&&(p?.journal||recoveringMatch(p)))departed(to);
    console.warn(e.message);return false;
   }
  }
  function cancel(){if(!owner){clear();emit({t:'disconnected'});}else for(const [id] of links)if(!room?.members.some(m=>m.uid===id))drop(id);}
  function discardInvite(id){
   if(owner&&id&&!room?.members.some(m=>m.uid===id))drop(id);
  }
  return {discardInvite,connect,request,send,invitation,answer,accept,cancel,decode,compatibleCode,peerMode,resumeStatus,repairInfo,repairOffer,repairAnswer,repairAccept,abortResume,
   get resumeFrozen(){return [...links.values()].some(p=>!!p.repair);},
   on(fn){listeners.add(fn);},off(fn){listeners.delete(fn);},get uid(){return uid;},get connected(){return owner||[...links.values()].some(p=>p.mode==='direct');},
   get pendingRoom(){return [...links.values()][0]?.room;},get room(){return snapshot();},transport:()=> 'webrtc'};
 };
 if(wifiEnabled){window.PKMSVV_WIFI=true;window.PKMSVV_STANDALONE_AI=false;G.LanBus=makeBus();}
 if(raidLab||raidInternet)G.PKMSVVCreateRaidWifiBusQA=()=>makeBus(true);
})();
