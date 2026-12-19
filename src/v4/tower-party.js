// Isolated same-origin LAN room. Ordinary offline and Wi-Fi sessions retain their own bus.
(function(){
 'use strict';
 const bus=G.V4TowerBus;
 let session=null;
 const storage='v4-alpha.tower.reconnect';
 function ticket(){
  try{
   const x=JSON.parse(localStorage.getItem(storage));
   if(x?.until>Date.now()&&x.until===G.DB.save.pkmsvvV4Tower?.nextEntry)return x;
  }catch{}
 }
 const stats=['hp','maxHp','atkMul','spdMul','cdMul','dmgReduce','regenFlat','magnet','xpMul','coinMul','areaMul','durationMul','critChance','extraRevives'];
 function capture(){
  const p=G.Game.player;
  return {dex:p.dex,dead:p.dead,active:p.active,stats:Object.fromEntries(stats.map(k=>[k,p[k]])),
   slots:p.slots.map(group=>group.map(m=>[m.id,m.lvl,!!m.evolved]))};
 }
 function recover(row){
  const p=G.Game.player;
  if(!row||row.dex!==p.dex)return;
  const slots=row.slots.map(group=>group.map(([id,lvl,evolved])=>{
   const def=G.Moves.BY_ID[id];
   if(!def||!Number.isInteger(lvl)||lvl<1||lvl>1+def.ups.length)throw Error('Invalid move');
   const m=G.GlobalPower.applyMove(G.Moves.instance(id,lvl),p);
   if(evolved)G.Moves.evolve(m);
   m.since=G.Game.st.time;return m;
  }));
  p.slots=slots;p.moves=slots.flat();p.setActive(row.active);
  for(const k of stats)if(Number.isFinite(row.stats[k]))p[k]=row.stats[k];
  if(row.dead){p.dead=true;p.hp=0;}
 }
 function remember(t){
  if(!t.key)return;
  try{localStorage.setItem(storage,JSON.stringify({...t.key,kit:capture(),until:G.DB.save.pkmsvvV4Tower.nextEntry}));}catch{}
 }
 setInterval(()=>{if(session?.native&&!session.waiting&&G.Coop.active)remember(session);},1000);
 window.addEventListener('pagehide',()=>{if(session?.native&&!session.waiting)remember(session);});
 function restore(t,r){
  const prev=t.room,changed=r.host!==prev.host;
  t.room=r;t.leader=r.host===bus.uid;
  t.cfg.leader=t.leader;t.cfg.host=r.host;
  G.Net.hostUid=r.host;G.Net.isHost=t.leader;
  G.Coop.towerRoster(r.host,r.away);
  if(changed&&t.leader)G.V4Tower.promote();
  if(t.leader)for(const uid of t.others){
   if(!r.away.includes(uid)&&(changed||prev.away?.includes(uid)))G.Net.send(uid,G.V4Tower.snapshot());
  }
  if(changed)G.UI.toast(t.leader?'Bạn tiếp quản trận Tháp.':'Đội đã đổi chủ phòng.');
  else if(r.away.length>(prev.away?.length||0))G.UI.toast('Đồng đội mất mạng · Đội tiếp tục leo.');
  else if(r.away.length<(prev.away?.length||0))G.UI.toast('Đồng đội đã trở lại.');
 }
 async function reconnect(t){
  if(t.busyResume)return;
  t.busyResume=true;t.waiting=true;
  G.UI.toast('Đang trở lại Tháp…');
  const deadline=Date.now()+90000;
  while(session===t&&t.waiting){
   if(Date.now()>deadline){fail();return;}
   try{
    const {room}=await bus.request('towerResume',t.key);
    if(session!==t)return;
    if(!t.native)launch(t,room,true);
    else restore(t,room);
    t.busyResume=false;return;
   }catch(e){
    if(session!==t)return;
    if(e.message.includes('đã kết thúc')){localStorage.removeItem(storage);fail();return;}
    await new Promise(done=>setTimeout(done,1500));
   }
  }
 }
 function stop(){
  const t=session;if(!t)return;
  session=null;
  if(t.native&&!t.waiting){
   if(t.leader&&G.Coop.active&&!G.Coop.players().some(p=>p&&!p.dead))G.Net.broadcast({k:'towerEnd'});
   localStorage.removeItem(storage);
  }
  if(t.native){
   G.Coop.end();G.Net=t.native;G.Social.setPlaying(false);
  }
  t.view.close();bus.disconnect();
 }
 function fail(){
  if(!session)return;
  const msg='Phòng Tháp đã đóng.';
  if(session.native)G.V4Tower.finish(msg);else{stop();G.UI.toast(msg);}
 }
 function launch(t,r,resuming=false){
  const me=bus.uid,host=r.host,leader=me===host;
  const others=r.members.map(m=>m.uid).filter(u=>u!==me);
  const send=(u,m)=>{
   if(t.waiting||!others.includes(u)||(!t.leader&&u!==t.room.host)||t.room.away?.includes(u))return;
   if(m.k==='f')m.floor=G.V4Tower.number;
   if(t.leader&&m.k==='f'){
    if(m.ev.some(ev=>ev[0]==='ov'&&ev[1]?.why!=='host')){bus.send(u,{k:'towerEnd'});return;}
    m.ev=m.ev.filter(ev=>ev[0]!=='ov');
    // Native spawn events are queued before Tower scales enemy stats.
    for(const ev of m.ev||[])if(ev[0]==='ne'){
     const e=G.EnemyMgr.get(ev[1]);if(e){ev[7]=e.maxHp;ev[8]=e.dmg;ev[10]={spd:e.spd,xp:e.xp,shotCd:e.def.shotCd,shotDmg:e.def.shotDmg,range:e.def.range};}
    }
   }
   bus.send(u,m);
  };
  t.room=r;t.native=G.Net;t.others=others;t.leader=leader;
  G.Net={...t.native,uid:me,hostUid:host,isHost:leader,open_:true,peers:()=>others.slice(),
   send,toHost:m=>send(t.room.host,m),broadcast:m=>others.forEach(u=>send(u,m))};
  t.entering=true;t.view.close();
  t.cfg={mode:'tower',members:r.members,host,seed:Number(r.id),leader,resuming};
  if(!t.begin(t.cfg))return fail();
  if(resuming){try{recover(t.kit);}catch(e){console.warn('Tower kit',e);}}
  remember(t);
  if(resuming)G.Coop.towerRoster(host,r.away);
 }
 bus.on(m=>{
  const t=session;if(!t)return;
  if(m.t==='towerTicket'){t.key={uid:m.uid,id:m.id,key:m.key};return;}
  if(m.t==='disconnected'&&t.native&&t.key)return reconnect(t);
  if(m.t==='disconnected'||m.t==='room-closed')return fail();
  if(m.t==='room'){
   const r=m.room;
   if(r.mode!=='tower'||!r.members.some(x=>x.uid===bus.uid)||t.room&&t.room.id!==r.id)return fail();
   if(t.native)return restore(t,r);
   t.room=r;
   if(r.open)t.render();
   else if(r.matchSerial===1&&r.members.length>=2&&r.members.length<=4){
    try{launch(t,r);}catch(e){console.error(e);fail();}
   }else fail();
  }
  if(m.t==='data'&&t.native&&t.others.includes(m.from)){
   if(m.data?.k==='speed41'){t.native.towerReceive(m.from,m.data);return;}
   if(m.from===t.room.host&&m.data?.k==='towerSync'){
    G.V4Tower.restore(m.data,t.waiting);t.waiting=false;
    G.UI.toast('Đã đồng bộ lại tầng '+m.data.n);return;
   }
   if(t.waiting)return;
   if(m.data?.k==='f'&&m.data.floor===G.V4Tower.number){
    t.native.towerReceive(m.from,m.data);
    if(!t.leader)for(const ev of m.data.ev||[])if(ev[0]==='ne'&&ev[10]){
     const e=G.EnemyMgr.get(ev[1]);
     if(e){e.spd=ev[10].spd;e.xp=ev[10].xp;Object.assign(e.def,ev[10]);}
    }
   }
   else if(m.from===t.room.host)t.receive(m.data);
  }
 });
 function cancelLobby(){
  const t=session;
  if(!t||t.native||t.entering||t.waiting)return;
  session=null;t.detail?.replaceChildren();bus.disconnect();
 }
 function open(view,s,begin,receive,role,close){
  if(session?.room||session?.busy)return;
  cancelLobby();
  const t=session={view:{close},detail:view,begin,receive};
  function item(tag,id,text,action){
   const el=document.createElement(tag);el.id=id;el.textContent=text;
   el.style.cssText='width:100%;margin:6px 0;min-height:38px;box-sizing:border-box;text-align:center';
   if(action){
    el.className='btn';el.onclick=async()=>{
     if(t.busy)return;
     t.busy=el;el.disabled=true;
     try{await action();}
     catch(e){if(session===t)error.textContent=e.message;}
     finally{el.disabled=false;t.busy=null;}
    };
   }
   view.append(el);return el;
  }
  let error;
  async function enter(id){
   if(id!==undefined&&!/^\d{6}$/.test(id))throw Error('Nhập mã phòng gồm 6 số.');
   const info=await fetch('/lan/info',{cache:'no-store'}).then(r=>r.json()).catch(()=>null);
   if(info?.towerProtocol!==1)throw Error('Bản này chỉ chơi đơn. Hãy mở bản thử Tháp LAN để lập đội.');
   if(session!==t)return;
   await bus.request('hello',{name:G.Social.me?.name||s.name||'Trainer'});
   if(session!==t)return;
   const room=await bus.request(id?'join':'create',{mode:'tower',towerProtocol:1,id,dex:s.partner,shiny:!!s.partnerShiny});
   if(room.mode!=='tower')fail();
  }
  t.render=()=>{
   view.replaceChildren();

   const r=t.room;
   if(!r){
    item('p','tower-hint','2–4 người · Từ tầng 1 · Hồi 12 giờ mỗi người khi bắt đầu. Mở game từ cùng máy chủ LAN. Mất mạng? Vào lại đúng máy và trình duyệt để tiếp tục.');
    if(role==='join'){
    const code=item('input','tower-code','');code.inputMode='numeric';code.maxLength=6;code.placeholder='Mã phòng 6 số';
    item('button','tower-join','Tham gia',()=>enter(code.value.trim()));
    code.focus();
    }
   }else{
    item('h3','tower-id',r.id);
    const grid=item('div','tower-party-slots','');
    grid.style.cssText='display:grid;width:100%;gap:6px;grid-template-columns:repeat(auto-fit,minmax(min(128px,45%),1fr))';
    for(let i=0;i<4;i++){
     const x=r.members[i],card=document.createElement('div');
     card.className='pkmsvv-mode-card';card.style.cssText='display:flex;flex-direction:column;align-items:center;padding:6px;min-width:0;min-height:92px;background:#ecf9f5;color:#173744;border-radius:10px;overflow-wrap:anywhere';
     grid.append(card);
     if(!x){card.textContent='＋';continue;}
     const cv=document.createElement('canvas');cv.width=cv.height=96;cv.style.width='58px';
     const label=document.createElement('strong');label.textContent=x.name;
     card.append(cv,label,G.DEX_BY[x.dex]?.name||String(x.dex),x.uid===r.host?'Chủ phòng':x.ready?'Sẵn sàng':'Đang chờ');
     G.UI.sprite(cv,x.dex,{lively:true,scale:1.5,shiny:x.shiny});
    }
    if(bus.uid===r.host)item('button','tower-launch','Bắt đầu · '+r.members.length+'/4',()=>bus.request('towerStart')).disabled=r.members.length<2||r.members.some(x=>x.uid!==r.host&&!x.ready);
    else{
     const ready=r.members.find(x=>x.uid===bus.uid).ready;
     item('button','tower-ready',ready?'Hủy sẵn sàng':'Sẵn sàng',()=>bus.request('towerReady',{ready:!ready}));
    }
   }
   error=item('div','tower-error','');error.setAttribute('role','alert');
   if(r)item('button','tower-leave','Rời phòng',stop);
  };
  t.render();
  if(role==='host'){
   t.busy=true;
   enter().catch(e=>{if(session===t)error.textContent=e.message;}).finally(()=>{t.busy=false;});
  }
  view.scrollIntoView({block:'nearest'});
 }
 function rejoin(view,begin,receive){
  const key=ticket();if(!key||session)return;
  const {kit,...auth}=key;
  const t=session={view,begin,receive,key:auth,kit};
  view.close();reconnect(t);
 }
 G.V4TowerParty={open,stop,cancelLobby,rejoin,ticket,get missing(){return !!session?.room?.away?.length;},get waiting(){return !!session?.waiting;}};
})();
