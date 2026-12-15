/* POSTGAME-07b. QA-only native Host / read-only guest Raid view over
 * real local WebSockets. Optional play pilot: Host-owned native peers driven
 * by normalized guest input, native visuals and authenticated guest reconnect.
 * Host owns combat; the LAN server issues individual victory draws. */
(function(){
 'use strict';
 const bus=G.PKMSVVRaidSocketQA,combat=G.PKMSVVLegendaryRaidCombatQA;
 if(!bus||!combat)return;
 const KIND='pkmsvv-raid-state-v1',INPUT='pkmsvv-raid-input-v1';
 const RESUME_LIMIT=20000;
 const notifyLobby=()=>G.PKMSVVLegendaryRaidQA.refreshLobby();
 let room=null,session=null,timer=null,flight=false,error=null,ready=false,generation=0;
 let ticket=null,recovering=false,recoverTimer=null,recoverDeadline=0,recoverCount=0;
 const current=()=>room?.mode==='raid'&&room.open===false&&room.raidMatch;
 function same(r,s){return !!r&&!!s&&r.id===s.room&&r.host===s.host&&r.matchSerial===s.serial&&r.raidMatch?.seed===s.seed&&r.raid?.dex===s.dex&&r.raid?.variant===s.variant&&(r.raidPlay===true)===s.play&&(r.raidRandom===true)===s.random;}
 function gate(dex,variant){return combat.canStart(dex,variant,false,false);}
 async function verify(dex,variant){await G.PKMSVVLegendaryRaidQA.verify(dex);if(!gate(dex,variant))throw Error('Raid asset or postgame gate rejected');}
 async function verifyRandom(){
  const api=G.PKMSVVLegendaryRaidQA;
  await Promise.all(api.PILOT.map(api.verify));
  if(api.catalog().length!==api.PILOT.length||api.catalog().some(c=>!c.normal||!c.shiny)||api.PILOT.some(d=>!combat.canStart(d,'normal',false,false,true)))
   throw Error('Raid assets or postgame gate rejected');
  G.PKMSVVLegendaryRaidRewardsQA.validateProfile(G.DB.save);
 }
 const ownPity=()=>G.PKMSVVLegendaryRaidRewardsQA.pityDexes(G.DB.save);
 function ownMember(play,useRegional=false,pick=null){
  if(pick?.formId){
   const ownership=G.PKMSVVRegionalOwnershipQA;
   const form=ownership?.owned(G.DB.save[ownership.FIELD]).find(f=>f.formId===pick.formId&&f.baseDex===pick.dex);
   if(!form?.[pick.shiny?'shiny':'normal'])throw Error('Hình thái chưa sở hữu.');
   G.PKMSVVRegionalActorsQA.resolve({baseDex:pick.dex,formId:pick.formId,shiny:pick.shiny});
   return {raidProtocol:1,dex:pick.dex,formId:pick.formId,shiny:pick.shiny};
  }
  if(useRegional){
   const form=play&&G.PKMSVVRegionalSelectionQA?.current();
   if(!form)throw Error('Select an owned regional form in PokéBox first');
   return {raidProtocol:1,dex:form.baseDex,formId:form.formId,shiny:form.shiny};
  }
  const save=G.DB.save,dex=pick?.dex??save.partner;
  const shiny=pick?.shiny??!!save.partnerShiny;
  if(pick&&(!save.owned?.[dex]||!G.DEX_BY[dex]||!G.SPRITE_META[dex]||
    shiny&&(!G.DB.ownsShiny(dex)||!G.Sprites.hasShiny(dex))))throw Error('Pokémon chưa sở hữu hoặc thiếu sprite.');
  const raidKit=play?{move:G.startMoveOf(dex),nature:G.Mons.natureOf(dex).id,ability:G.Mons.abilityOf(dex).id}:null;
  const raidUpgrades=play?G.PKMSVVRaidPartyQA.ownUpgrades(save,dex):null;
  const power=G.PKMSVVSpecialPowerQA;
  const realShiny=shiny&&!!G.DB.ownsShiny?.(dex)&&G.Sprites.hasShiny(dex);
  const selected=play&&save.pkmsvvChapter7Seen===true?power?.selected(save,dex,realShiny):null;
  const raidMega=selected==='mega'?G.PKMSVVMegaPhase3?.raidOwnedForm?.(dex,realShiny):null;
  const raidPower=['dynamax','terastal','zmove'].includes(selected)?selected:
   selected==='gigantamax'&&power.gmaxArt(dex,realShiny)?'gigantamax':raidMega?'mega':null;
  const raidPowerType=['terastal','zmove'].includes(raidPower)?power.chosenType(save,raidPower,dex):null;
  return {raidProtocol:1,dex,shiny:realShiny,...(raidKit?{raidKit}: {}),...(raidUpgrades?{raidUpgrades}: {}),...(raidPower?{raidPower}: {}),...(raidPowerType?{raidPowerType}: {}),...(raidMega?{raidPowerForm:raidMega.key}: {})};
 }
 function choices(){
  const save=G.DB.save,out=[];
  for(const dex of Object.keys(save.owned||{}).map(Number)){
   if(!G.DEX_BY[dex]||!G.SPRITE_META[dex])continue;
   for(const shiny of [false,true])if(!shiny||G.DB.ownsShiny(dex)&&G.Sprites.hasShiny(dex))
    out.push({dex,shiny,name:G.DEX_BY[dex].name});
  }
  const ownership=G.PKMSVVRegionalOwnershipQA;
  if(ownership)try{
   for(const f of ownership.owned(save[ownership.FIELD]))for(const shiny of [false,true]){
    if(!f[shiny?'shiny':'normal'])continue;
    const mon=G.PKMSVVRegionalActorsQA.resolve({baseDex:f.baseDex,formId:f.formId,shiny}).mon;
    out.push({dex:f.baseDex,formId:f.formId,shiny,name:mon.name});
   }
  }catch(err){console.warn('[Raid QA regional choices]',err);}
  return out;
 }
 function ownSelection(lan){
  const member=lan.members.find(m=>m.uid===lan.uid);
  if(lan.lobby){
   try{
    const pick=ownMember(true,false,member);
    if(lan.random&&JSON.stringify(member?.raidPity)!==JSON.stringify(ownPity()))return false;
    return !!member?.ready&&member.raidPower===pick.raidPower&&member.raidPowerType===pick.raidPowerType&&member.raidPowerForm===pick.raidPowerForm&&G.PKMSVVRaidPartyQA.sameUpgrades(member.raidUpgrades,pick.raidUpgrades)&&(!member.raidKit||['move','nature','ability'].every(key=>member.raidKit[key]===pick.raidKit[key]));
   }catch(_){return false;}
  }
  if(member?.formId){
   const form=G.PKMSVVRegionalSelectionQA?.current();
   return form?.formId===member.formId&&form.baseDex===member.dex&&form.shiny===member.shiny;
  }
  const pick=ownMember(true);
  return member?.dex===pick.dex&&member.shiny===pick.shiny&&member.raidPower===pick.raidPower&&member.raidPowerType===pick.raidPowerType&&member.raidPowerForm===pick.raidPowerForm&&G.PKMSVVRaidPartyQA.sameUpgrades(member.raidUpgrades,pick.raidUpgrades)&&
   (!member.raidKit||['move','nature','ability'].every(key=>member.raidKit[key]===pick.raidKit[key]));
 }
 function showRecovery(on){
  document.getElementById('pkmsvv-raid-recovering')?.remove();
  if(!on)return;
  const hud=document.getElementById('pkmsvv-raid-practice-hud');if(!hud)return;
  const p=document.createElement('small');p.id='pkmsvv-raid-recovering';p.setAttribute('role','status');
  p.textContent=((typeof G!=='undefined'?G:globalThis.G)?.PKMSVVLocale?.text?.('Đang nối lại Raid…','Reconnecting to Raid…')??(G.I18n?.lang==='en'?'Reconnecting to Raid…':'Đang nối lại Raid…'));hud.append(p);
 }
 function clearRecovery(){
  recovering=false;if(recoverTimer!==null)clearTimeout(recoverTimer);recoverTimer=null;showRecovery(false);
 }
 function stop(){
  generation++;if(timer!==null)clearInterval(timer);timer=null;flight=false;
  session?.resolveAward?.(null);
  clearRecovery();ticket=null;room=null;session=null;ready=false;
  if(combat.active)G.Game.quit();
  notifyLobby();
 }
 async function leave(){
  if(!room&&!session)return false;
  stop();await bus.request('leave').catch(()=>{});return true;
 }
 function fail(reason){error=String(reason?.message||reason);void leave();}
 function beginRecovery(){
  const s=session;
  if(recovering)return true;
  if(!s?.play||s.isHost||s.terminal||(!ticket&&bus.direct!==true)||s.seq<1||!combat.active)return false;
  generation++;flight=false;s.manual=false;s.powerPress=false;recovering=true;recoverDeadline=performance.now()+RESUME_LIMIT;
  showRecovery(true);scheduleRecovery(200);return true;
 }
 function scheduleRecovery(delay=650){
  if(recoverTimer!==null)clearTimeout(recoverTimer);
  recoverTimer=setTimeout(()=>{recoverTimer=null;void attemptRecovery();},delay);
 }
 async function attemptRecovery(){
  const s=session,stamp=generation;
  if(!recovering||!s||(!ticket&&bus.direct!==true))return;
  if(performance.now()>=recoverDeadline||!combat.active){fail('Raid reconnect expired');return;}
  if(bus.direct===true){
   // Original authenticated RTC channel only. No replacement peer,
   // resume token, new actor, or new matchmaking.
   if(!bus.connected){scheduleRecovery(200);return;}
   try{
    if(bus.uid!==s.lan.uid||!same(bus.room,s)||bus.room.open)throw Error('Raid direct resume scope rejected');
    const restored=await bus.request('raidSync',{serial:s.serial,seed:s.seed});
    if(generation!==stamp||session!==s||!recovering)return;
    if(!restored?.frame||restored.frame.seq<s.seq)throw Error('Raid direct resume frame rejected');
    if(restored.frame.seq>s.seq&&!consume(s.host,restored.frame,restored.award))throw Error('Raid direct resume frame rejected');
    if(generation!==stamp||session!==s)return;
    recoverCount++;clearRecovery();error=null;
   }catch(err){
    if(generation!==stamp||session!==s||!recovering)return;
    if(performance.now()>=recoverDeadline){fail(err);return;}
    scheduleRecovery(200);
   }
   return;
  }
  try{
   const restored=await bus.request('raidResume',{id:s.room,uid:s.lan.uid,token:ticket,serial:s.serial,seed:s.seed});
   if(generation!==stamp||session!==s||!recovering)return;
   if(!restored||restored.uid!==s.lan.uid||bus.uid!==s.lan.uid||!same(restored.room,s)||restored.room.open||
      !Number.isSafeInteger(restored.inputSeq)||restored.inputSeq<0||!restored.frame||restored.frame.seq<s.seq)throw Error('Raid resume scope rejected');
   room=restored.room;s.inputSeq=Math.max(s.inputSeq,restored.inputSeq);
   // Existing native scene and actors are retained. The newest full frame
   // also carries a terminal result if Host finished while we were away.
   if(restored.frame.seq>s.seq&&!consume(s.host,restored.frame,restored.award))throw Error('Raid resume frame rejected');
   if(generation!==stamp||session!==s)return;
   recoverCount++;clearRecovery();error=null;
  }catch(err){
   if(generation!==stamp||session!==s||!recovering)return;
   if(performance.now()>=recoverDeadline){fail(err);return;}
   scheduleRecovery();
  }
 }
 function validate(d,s){
  if(!d||d.k!==KIND||d.room!==s.room||d.host!==s.host||d.serial!==s.serial||d.seed!==s.seed||d.dex!==s.dex||d.variant!==s.variant||
     !Number.isSafeInteger(d.seq)||d.seq<=s.seq||d.seq>1e7||!Number.isSafeInteger(d.bossId)||d.bossId<1||
     !Number.isSafeInteger(d.maxHp)||d.maxHp<1||d.maxHp>100000||
     !Number.isFinite(d.hp)||d.hp<0||d.hp>d.maxHp||![1,2,3].includes(d.phase)||
     !Number.isFinite(d.lock)||d.lock<0||d.lock>1.25||!Number.isFinite(d.elapsed)||d.elapsed<0||d.elapsed>480||
     !Number.isFinite(d.x)||Math.abs(d.x)>2000||!Number.isFinite(d.y)||Math.abs(d.y)>2000||
     ![null,'win','lost','quit','timeout'].includes(d.terminal)||s.terminal)return false;
  const prev=s.frame;
  if(prev&&(d.bossId!==prev.bossId||d.maxHp!==prev.maxHp||d.phase<prev.phase||d.hp>prev.hp||d.elapsed<prev.elapsed))return false;
  return true;
 }
 function confirmAward(s,terminal,award){
  if(!terminal||!s.resolveAward)return;
  const valid=terminal==='win'&&typeof award?.receipt==='string'&&/^[a-f0-9]{32}$/.test(award.receipt)&&
   (s.random?award.roll===undefined:Number.isFinite(award.roll)&&award.roll>=0&&award.roll<1);
  s.resolveAward(valid?{receipt:award.receipt,...(s.random?{}:{roll:award.roll})}:null);
 }
 function consume(from,d,award){
  const s=session;if(!s||s.isHost||from!==s.host||!same(room,s)||!current()||!validate(d,s))return false;
  if(s.seq===0&&s.play&&!ownSelection(s.lan)){fail('Raid player selection changed');return false;}
  const ok=s.seq===0?(!d.terminal&&combat.startLanView(d,s.play?s.lan:null)):combat.applyLanView(d);
  if(!ok){fail('Native Raid guest view refused host state');return false;}
  s.seq=d.seq;s.frame={...d};s.terminal=d.terminal;
  confirmAward(s,d.terminal,award);
  if(s.play&&!s.terminal&&timer===null){timer=setInterval(()=>void sendInput(),80);void sendInput();}
  if(s.terminal&&timer!==null){clearInterval(timer);timer=null;}
  return true;
 }
 // The existing native F/X/touch callback submits only an edge.
 // Never queue while disconnected or replay a press after resume.
 function queueManual(){
  const s=session;
  if(!s?.play||s.isHost||s.terminal||s.seq<1||recovering||!bus.connected||
     !same(room,s)||!current()||!combat.active||G.Game.state!=='playing'||document.hidden)return false;
  s.manual=true;void sendInput();return true;
 }
 function queuePower(){
  const s=session;
  if(!s?.play||s.isHost||s.terminal||s.seq<1||recovering||!bus.connected||
     !same(room,s)||!current()||!combat.active||G.Game.state!=='playing'||document.hidden||
     !G.PKMSVVRaidPartyQA.mirrorPower(G.Game.player)?.ready)return false;
  s.powerPress=true;void sendInput();return true;
 }
 async function sendInput(){
  const s=session;
  if(!s?.play||s.isHost||s.terminal||recovering||!same(room,s)||!current()||flight||!combat.active)return false;
  if(!bus.connected){if(!beginRecovery())fail('Raid link closed');return false;}
  let [ax,ay]=G.Input.axis();
  if(!Number.isFinite(ax)||!Number.isFinite(ay)||document.hidden){ax=0;ay=0;}
  const n=Math.max(1,Math.hypot(ax,ay));ax/=n;ay/=n;
  const stamp=generation;flight=true;
  try{
   const manual=s.manual===true&&!document.hidden,powerPress=s.powerPress===true&&!document.hidden;s.manual=false;s.powerPress=false;
   const input={k:INPUT,room:s.room,serial:s.serial,seed:s.seed,seq:++s.inputSeq,ax,ay,...(manual?{manual:true}: {}),...(powerPress?{powerPress:true}: {})};
   await bus.request('raidInput',{input});return true;
  }catch(err){if(generation===stamp&&session===s&&!s.terminal){if(bus.connected||!beginRecovery())fail(err);}return false;}
  finally{if(generation===stamp)flight=false;}
 }
 function consumeInput(from,d){
  const s=session;
  if(!s?.play||!s.isHost||s.terminal||!same(room,s)||!current()||from===s.host||
     !s.lan.members.some(m=>m.uid===from)||d?.k!==INPUT||d.room!==s.room||d.serial!==s.serial||d.seed!==s.seed)return false;
  return G.PKMSVVRaidPartyQA.peerInput(from,d.seq,d.ax,d.ay,d.manual===true,d.powerPress===true);
 }
 async function publish(){
  const s=session;if(!s?.isHost||!same(room,s)||!current()||s.terminal||flight)return false;
  const data=combat.lanSnapshot();if(!data)return false;
  const stamp=generation;flight=true;
  try{
   const frame={k:KIND,room:s.room,host:s.host,serial:s.serial,seed:s.seed,seq:s.seq+1,...data};
   if(!validate(frame,s))throw Error('Native host snapshot invalid');
   const award=await bus.request('raidState',{state:frame});
   if(generation!==stamp||session!==s)return false;
   s.seq=frame.seq;s.frame=frame;s.terminal=frame.terminal;
   confirmAward(s,frame.terminal,award);
   if(s.terminal&&timer!==null){clearInterval(timer);timer=null;}
   return true;
  }catch(err){if(generation===stamp)fail(err);return false;}
  finally{if(generation===stamp)flight=false;}
 }
 function locked(){
  if(!ready||!current()||session)return;
  const match=room.raidMatch,ids=match.roster;
  if(!Array.isArray(ids)||ids.length<2||ids.length>4||!ids.includes(bus.uid)||!ids.includes(room.host)||
     !Number.isSafeInteger(room.matchSerial)||room.matchSerial!==match.serial||!Number.isSafeInteger(match.seed)||!room.raid||!G.PKMSVVLegendaryRaidQA.PILOT.includes(room.raid.dex)||!['normal','shiny'].includes(room.raid.variant)){
   fail('Invalid frozen Raid room');return;
  }
  session={room:room.id,host:room.host,serial:room.matchSerial,seed:match.seed,dex:room.raid.dex,variant:room.raid.variant,isHost:room.host===bus.uid,play:room.raidPlay===true,random:room.raidRandom===true,lan:{uid:bus.uid,lobby:room.raidLobby,random:room.raidRandom===true,members:room.members.map(m=>({...m}))},inputSeq:0,seq:0,frame:null,terminal:null,manual:false,powerPress:false};
  if(session.play){
   const s=session;
   if(!ownSelection(s.lan)){fail('Raid player selection changed');return;}
   s.lan.award=new Promise(resolve=>{s.resolveAward=resolve;});
  }
  if(session.isHost){
   if(!combat.start(session.dex,session.variant,false,false,session.play?session.lan:null)){fail('Native Raid host did not start');return;}
   timer=setInterval(()=>void publish(),150);void publish();
  }
 }
 bus.on(m=>{
  if(m.t==='room'&&room&&m.room?.id===room.id&&m.room.host===room.host){
   if(m.room.matchSerial<room.matchSerial)return;
   if(session&&(!same(m.room,session)||m.room.open)){fail('Raid room scope changed');return;}
   room=m.room;locked();notifyLobby();
  }else if(m.t==='data'&&m.data?.k===KIND){if(!recovering)consume(m.from,m.data,m.award);}
  else if(m.t==='data'&&m.data?.k===INPUT)consumeInput(m.from,m.data);
  else if(m.t==='peer-status'&&bus.direct===true&&m.mode==='recovering'){
   const s=session;
   if(s&&!s.isHost&&m.uid===s.host&&!s.terminal&&!beginRecovery())fail('Raid link closed');
  }else if(m.t==='raid-peer-away'||m.t==='raid-peer-back'){
   const s=session;if(s?.isHost&&same(room,s)&&m.id===s.room&&m.serial===s.serial&&m.seed===s.seed&&s.lan.members.some(p=>p.uid===m.uid&&p.uid!==s.host)){
    if(m.t==='raid-peer-away')G.PKMSVVRaidPartyQA.peerAway(m.uid);
    if(!s.away)s.away=new Set();if(m.t==='raid-peer-away')s.away.add(m.uid);else s.away.delete(m.uid);
   }
  }else if(m.t==='disconnected'){
   if((room||session)&&!beginRecovery()){error='Raid link closed';stop();}
  }else if(m.t==='room-closed'&&room&&m.id===room.id){error=m.reason||'Raid link closed';stop();}
 });
 async function create(dex,variant,play=false,useRegional=false,lobby=false){
  if(room||session||combat.active)throw Error('Raid busy');
  error=null;recoverCount=0;await verify(dex,variant);await bus.connect();
  room=await bus.request('create',{mode:'raid',visibility:'private',raid:{dex,variant},raidPlay:play===true,raidLobby:lobby,...ownMember(play===true,useRegional===true)});
  ready=true;return room.id;
 }
 async function createRandom(){
  if(room||session||combat.active)throw Error('Raid busy');
  error=null;recoverCount=0;await verifyRandom();await bus.connect();
  const useRegional=!!G.PKMSVVRegionalSelectionQA?.current();
  room=await bus.request('create',{mode:'raid',visibility:'private',raidRandom:true,raidPlay:true,raidLobby:true,...ownMember(true,useRegional)});
  if(room.raidRandom!==true||room.raid!==null){await leave();throw Error('Host chưa hỗ trợ Raid ngẫu nhiên.');}
  ready=true;return room.id;
 }
 async function join(id,useRegional=false,lobby=false,random=false){
  if(room||session||combat.active)throw Error('Raid busy');
  error=null;recoverCount=0;if(random)await verifyRandom();await bus.connect();
  const {raidResumeToken,...joined}=await bus.request('join',{id,raidPlay:true,raidResume:true,raidLobby:lobby,...(random?{raidRandom:true}:{}),...ownMember(true,useRegional===true)});
  ticket=typeof raidResumeToken==='string'&&/^[0-9a-f]{64}$/.test(raidResumeToken)?raidResumeToken:null;room=joined;
  try{
   if(room.mode!=='raid'||!room.open)throw Error('Not an open Raid room');
   if(useRegional===true&&!room.raidPlay)throw Error('Regional forms require a playable Raid room');
   if(random){if(room.raidRandom!==true||room.raid!==null)throw Error('Not an open random Raid room');}
    else await verify(room.raid.dex,room.raid.variant);
    ready=true;locked();return true;
  }catch(err){await leave();throw err;}
 }
 async function lock(){
  if(!ready||room?.host!==bus.uid||!room.open)throw Error('Only Raid Host can start');
  await bus.request('open',{open:false});return true;
 }
 async function setReady(pick,value){
  if(!ready||!room?.raidLobby||!room.open)throw Error('Sảnh Raid đã khóa.');
  await bus.request('raidReady',{ready:value,...(room.raidRandom?{raidPity:ownPity()}:{}),...ownMember(true,false,pick)});
 }
 function lobby(){
  return room?.raidLobby?{id:room.id,uid:bus.uid,host:room.host,open:room.open,raid:room.raid?{...room.raid}:null,random:room.raidRandom===true,
   members:room.members.map(({uid,dex,formId,shiny,ready})=>({uid,dex,formId,shiny,ready}))}:null;
 }
 async function sync(){
  const s=session;if(!s||s.isHost||recovering||!current()||!same(room,s))return false;
  const synced=await bus.request('raidSync',{serial:s.serial,seed:s.seed}),frame=synced?.frame||synced;
  if(session!==s||!frame)return false;
  if(frame.seq===s.seq)return true;
  return consume(s.host,frame,synced.award);
 }
 function status(){return {room:room?.id||null,roster:room?.members?.map(m=>m.uid)||[],locked:!!current(),isHost:session?.isHost??null,play:session?.play||false,inputSeq:session?.inputSeq||0,seq:session?.seq||0,frame:session?.frame&&{...session.frame},terminal:session?.terminal||null,recovering,recoverCount,away:[...(session?.away||[])],error};}
 G.PKMSVVRaidLanQA=Object.freeze({create,createRandom,join,lock,sync,leave,status,setReady,lobby,choices,queueManual,queuePower});
})();
