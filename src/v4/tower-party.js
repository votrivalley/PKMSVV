// Isolated same-origin LAN room. Ordinary offline and Wi-Fi sessions retain their own bus.
(function(){
 'use strict';
 const bus=G.V4TowerBus;
 let session=null;
 function stop(){
  const t=session;if(!t)return;
  session=null;
  if(t.native){
   G.Coop.end();G.Net=t.native;G.Social.setPlaying(false);
  }
  t.view.close();bus.disconnect();
 }
 function fail(){
  if(!session)return;
  const msg='Mất kết nối đội Tháp. Lượt leo đã dừng.';
  if(session.native)G.V4Tower.finish(msg);else{stop();G.UI.toast(msg);}
 }
 function launch(t,r){
  const me=bus.uid,host=r.host,leader=me===host;
  const others=r.members.map(m=>m.uid).filter(u=>u!==me);
  const send=(u,m)=>{
   if(!others.includes(u)||(!leader&&u!==host))return;
   if(m.k==='f')m.floor=G.V4Tower.number;
   if(leader&&m.k==='f'){
    // Native spawn events are queued before Tower scales enemy stats.
    for(const ev of m.ev||[])if(ev[0]==='ne'){
     const e=G.EnemyMgr.get(ev[1]);if(e){ev[7]=e.maxHp;ev[8]=e.dmg;}
    }
   }
   bus.send(u,m);
  };
  t.native=G.Net;t.others=others;t.leader=leader;
  G.Net={...t.native,uid:me,hostUid:host,isHost:leader,open_:true,peers:()=>others.slice(),
   send,toHost:m=>send(host,m),broadcast:m=>others.forEach(u=>send(u,m))};
  t.view.close();
  if(!t.begin({mode:'tower',members:r.members,host,seed:Number(r.id),leader}))fail();
 }
 bus.on(m=>{
  const t=session;if(!t)return;
  if(m.t==='disconnected'||m.t==='room-closed')return fail();
  if(m.t==='room'){
   const r=m.room;
   if(r.mode!=='tower'||!r.members.some(x=>x.uid===bus.uid)||t.room&&t.room.id!==r.id)return fail();
   if(t.native){if(r.members.length!==t.room.members.length)fail();return;}
   t.room=r;
   if(r.open)t.render();
   else if(r.matchSerial===1&&r.members.length>=2&&r.members.length<=4){
    try{launch(t,r);}catch(e){console.error(e);fail();}
   }else fail();
  }
  if(m.t==='data'&&t.native&&t.others.includes(m.from)){
   if(m.data?.k==='f'&&m.data.floor===G.V4Tower.number)t.native.towerReceive(m.from,m.data);
   else if(m.from===t.room.host)t.receive(m.data);
  }
 });
 function open(dialog,s,begin,receive){
  if(session)return;
  const view=document.createElement('dialog');view.style.cssText=dialog.style.cssText;view.id='tower-party';
  const t=session={view,begin,receive};
  dialog.close();document.body.append(view);
  view.onclose=()=>{view.remove();if(t===session&&!t.native)stop();};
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
   item('h2','tower-party-title','Nghịch Cảnh · Co-op LAN');
   const r=t.room;
   if(!r){
    item('p','tower-hint','2–4 người · Từ tầng 1 · Hồi 12 giờ mỗi người khi bắt đầu. Mở game từ cùng máy chủ LAN. Nếu một người rời trận, cả đội dừng leo.');
    item('button','tower-create','Tạo phòng',()=>enter());
    const code=item('input','tower-code','');code.inputMode='numeric';code.maxLength=6;code.placeholder='Mã phòng 6 số';
    item('button','tower-join','Tham gia',()=>enter(code.value.trim()));
   }else{
    item('h3','tower-id',r.id);
    for(const x of r.members)item('div','member-'+x.uid,x.name+' · '+(G.DEX_BY[x.dex]?.name||x.dex)+' · '+(x.uid===r.host?'Chủ phòng':x.ready?'Sẵn sàng':'Đang chờ'));
    if(bus.uid===r.host)item('button','tower-launch','Bắt đầu · '+r.members.length+'/4',()=>bus.request('towerStart')).disabled=r.members.length<2||r.members.some(x=>x.uid!==r.host&&!x.ready);
    else{
     const ready=r.members.find(x=>x.uid===bus.uid).ready;
     item('button','tower-ready',ready?'Hủy sẵn sàng':'Sẵn sàng',()=>bus.request('towerReady',{ready:!ready}));
    }
   }
   error=item('div','tower-error','');error.setAttribute('role','alert');
   item('button','tower-leave','Rời phòng',stop);
  };
  t.render();view.showModal();
 }
 G.V4TowerParty={open,stop};
})();
