'use strict';
// Use only the local app server or the explicitly opted-in development harness.
(()=>{
 if(!window.PKMSVV_WIFI)return;
 // An external directory can ONLY be selected by a server-authored lab
 // meta tag on a loopback HTTP page. Never accept arbitrary URL parameters,
 // Web origin changes, or a remote endpoint in the distributed game.
 const labMeta=location.hostname==='127.0.0.1'&&location.protocol==='http:'?document.querySelector('meta[name="coop2-lab"]'):null;
 const labValue=labMeta?.content||'';
 const labEndpoint=/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/pair$/.test(labValue)?labValue:'';
 const lab=!!labMeta&&(!labValue||!!labEndpoint);
 const local=/^(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);
 const enabled=lab||(!labMeta&&local&&location.protocol==='http:'&&(window.PKMSVVLANDesktop||new URLSearchParams(location.search).get('pkmsvvPair')==='2'));
 let shareOrigin=location.origin;
 if(enabled&&!lab&&['localhost','127.0.0.1'].includes(location.hostname)){
  shareOrigin='';
  fetch('/lan/info',{cache:'no-store'}).then(r=>r.json()).then(info=>{
   const ip=info.addresses.find(a=>/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(a));
   if(ip&&info.port===Number(location.port)){shareOrigin='http://'+ip+':'+location.port;render();}
  }).catch(()=>{});
 }
 const bus=G.LanBus,endpoint=labEndpoint&&lab?labEndpoint:'ws://'+location.host+'/pair';
 const L=(vi,en)=>G.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi);
 let host=null,pending=null,code='',status='';
 const send=(ws,data)=>ws.send(JSON.stringify({...data,v:2}));
 const render=()=>document.dispatchEvent(new Event('coop2-change'));
 function stop(){
  // In the compiled game this bus listener runs BEFORE Social receives
  // room-closed/open=false. A synchronous render would read the previous
  // open room, advertise it again and orphan a fresh directory socket.
  // Clear the local invitation UI without consulting that stale snapshot.
  const closing=host;host=null;code='';status='';
  closing?.close();pending?.cancel();
  document.getElementById('coop2-line')?.remove();
  // The real next open-room notification rebuilds the lobby and advertises
  // normally; do not suppress invitations for subsequent matches.
 }
 async function copy(text){
  try{await navigator.clipboard.writeText(text);}catch{
   const t=document.createElement('textarea');t.value=text;document.body.append(t);t.select();
   try{if(!document.execCommand('copy'))throw Error('copy');}finally{t.remove();}
  }
  G.UI.toast(L('Đã sao chép','Copied'));
 }
 function share(mode){
  const u=new URL(location.pathname,shareOrigin);
  u.search=new URLSearchParams({pkmsvvWifi:'1',pkmsvvPair:'2',pkmsvvMode:mode,pkmsvvRole:'join'});
  u.hash='c2='+code;return u.href;
 }
 function parse(input,mode){
  let s=input.trim();
  if(!/^\d{6}$/.test(s)){
   const u=new URL(s);
   if(u.origin!==location.origin||u.pathname!==location.pathname||u.searchParams.get('pkmsvvMode')!==mode)throw Error('mode');
   s=new URLSearchParams(u.hash.slice(1)).get('c2')||'';
  }
  if(!/^[1-9]\d{5}$/.test(s))throw Error('invalid');
  return s;
 }
 function advertise(room){
  if(!enabled||host||!room?.open||!room.isHost||!room.simple)return;
  const ws=host=new WebSocket(endpoint),waiting=new Map();
  status=L('Đang kết nối…','Connecting…');
  const timer=setTimeout(()=>{if(!code)ws.close();},8000);
  ws.onopen=()=>send(ws,{t:'host',mode:room.mode});
  ws.onclose=()=>{
   clearTimeout(timer);
   for(const peer of waiting.values())bus.discardInvite(peer);
   if(host!==ws)return;
   host=null;code='';status=L('Không thể kết nối','Unable to connect');render();
  };
  ws.onmessage=async e=>{
   const m=JSON.parse(e.data);
   if(ws!==host||G.Social.room?.id!==room.id||!G.Social.room.open)return;
   if(m.t==='code'){
    code=m.code;clearTimeout(timer);status='';render();return;
   }
   if(m.t==='cancel'){bus.discardInvite(waiting.get(m.id));waiting.delete(m.id);return;}
   try{
    if(m.t==='join'){
     waiting.set(m.id,null);
     const ticket=await bus.invitation(),peer=(await bus.decode(ticket)).guest;
     if(ws!==host||!waiting.has(m.id)||ws.readyState!==1){bus.discardInvite(peer);return;}
     waiting.set(m.id,peer);send(ws,{t:'offer',id:m.id,ticket});
    }else if(m.t==='answer'&&waiting.has(m.id)){
     if((await bus.decode(m.ticket)).guest!==waiting.get(m.id))throw Error('mismatch');
     await bus.accept(m.ticket);waiting.delete(m.id);
    }
   }catch{
    bus.discardInvite(waiting.get(m.id));waiting.delete(m.id);
    if(ws.readyState===1)send(ws,{t:'reject',id:m.id});
   }
  };
 }
 function join(input,mode){
  if(!enabled)return Promise.reject(Error('offline'));
  if(pending||G.Social.room)return Promise.reject(Error('busy'));
  return new Promise((resolve,reject)=>{
   const value=parse(input,mode),ws=new WebSocket(endpoint);
   let answered=false,done=false;
   const finish=err=>{
    if(done)return;done=true;clearTimeout(timer);ws.close();pending=null;
    if(err){bus.cancel();reject(Error(err));}else resolve();
   };
   const timer=setTimeout(()=>finish('timeout'),40000);
   pending={cancel:()=>finish('cancel')};
   ws.onopen=()=>send(ws,{t:'join',mode,code:value});
   ws.onclose=e=>{if(!answered||e.code!==1000)finish(e.reason||'offline');};
   ws.onmessage=async e=>{
    try{
     const m=JSON.parse(e.data);
     if(done||m.t!=='offer')return;
     const offer=await bus.decode(m.ticket);
     if(done)return;
     if(offer.mode!==mode||offer.simple!==2)return finish('version');
     const ticket=await bus.answer(m.ticket);
     if(done)return;
     answered=true;send(ws,{t:'answer',ticket});
     await bus.connect();
     if(done)return;
     const result=await G.Social.joinRoom(offer.room);
     if(!result.ok||!G.Social.room?.simple)throw Error('join');
     finish();
    }catch{finish('failed');}
   };
  });
 }
 function lobby(room){
  if(!room.simple)return;
  if(!room.open){document.getElementById('coop2-line')?.remove();return;}
  if(enabled&&room.isHost&&!host&&!status)advertise(room);
  const panel=document.getElementById('pkmsvv-lan-invite');
  if(!panel)return;
  panel.classList.remove('hidden');
  let row=document.getElementById('coop2-line');
  if(!row){
   row=document.createElement('div');row.id='coop2-line';panel.prepend(row);
   row.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:6px;max-width:100%';
  }
  const focus=row.contains(document.activeElement)?document.activeElement.id:null;
  row.replaceChildren();
  const me=room.members.find(m=>m.uid===bus.uid);
  if(!me)return;
  const add=(id,label,fn)=>{
   const b=document.createElement('button');b.id=id;b.className='btn small';b.textContent=label;
   b.onclick=async()=>{b.disabled=true;try{await fn();}catch{G.UI.toast(L('Thử lại','Try again'));}finally{b.disabled=false;}};
   row.append(b);return b;
  };
  const old=document.getElementById('pkmsvv-lan-copy-invite');
  if(old){
   old.hidden=true;
   old.textContent=L('Ghép nối thủ công','Manual pairing');
  }
  const label=document.createElement('strong');
  label.textContent=(room.isHost?code||status:L('Đã kết nối','Connected'))+' · '+room.members.length+'/'+G.Social.roomLimit(room);
  row.append(label);
  if(room.isHost&&code){
   add('copy-code',L('Sao chép mã','Copy code'),()=>copy(code));
   if(shareOrigin){
    add('copy-link',L('Sao chép link','Copy link'),()=>copy(share(room.mode)));
    if(window.PKMSVVQR?.create)add('invite-qr','QR',()=>{
     if(row.querySelector('canvas')){row.querySelector('canvas').remove();return;}
     const qr=window.PKMSVVQR.create(share(room.mode),{errorCorrectionLevel:'M'});
     const canvas=document.createElement('canvas'),n=qr.modules.size;
     canvas.width=canvas.height=(n+8)*4;canvas.style.maxWidth='100%';
     canvas.setAttribute('aria-label',L('Mã QR mời bạn','Invitation QR'));
     const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.fillStyle='#000';
     for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.modules.get(y,x))ctx.fillRect((x+4)*4,(y+4)*4,4,4);
     row.append(canvas);
    });
   }
  }else if(enabled&&room.isHost&&!host)add('retry-host',L('Thử lại','Retry'),()=>{advertise(room);render();});
  const qrButton=row.querySelector('#invite-qr');
  if(room.isHost&&(qrButton||old)){
   const options=add('coop2-options',L('Nâng cao','Advanced'),()=>{
    const open=options.getAttribute('aria-expanded')!=='true';
    options.setAttribute('aria-expanded',String(open));
    for(const b of [old,qrButton])if(b)b.hidden=!open;
    if(!open)row.querySelector('canvas')?.remove();
   });
   options.setAttribute('aria-expanded','false');
   if(qrButton){qrButton.hidden=true;row.append(qrButton);}
  }
  const pick=document.createElement('select');pick.id='coop2-pick';pick.className='field';pick.setAttribute('aria-label','Pokémon');
  for(const mon of G.DEX)if(G.DB.owns(mon.dex))pick.add(new Option(mon.name,mon.dex));
  pick.value=String(me.dex);pick.disabled=!room.open;row.append(pick);
  pick.onchange=async()=>{
   const dex=Number(pick.value);
   if(!G.DB.owns(dex)||!G.Social.room?.open)return;
   pick.disabled=true;
   try{await G.Social.pickForRoom(dex);}catch{pick.value=String(me.dex);G.UI.toast(L('Thử lại','Try again'));}finally{pick.disabled=false;}
  };
  if(!room.isHost)add('coop2-ready',me.ready?L('Hủy sẵn sàng','Unready'):L('Sẵn sàng','Ready'),()=>bus.request('ready',{ready:!me.ready})).disabled=!room.open;
  for(const card of document.querySelectorAll('.lob-card')){
   const uid=card.querySelector('.conn[data-u]')?.dataset.u;
   const m=room.members.find(x=>x.uid===uid);
   card.querySelector('.coop2-status')?.remove();
   if(m&&!m.bot&&uid!==room.host){
    const tag=document.createElement('small');tag.className='coop2-status';
    tag.textContent=m.ready?L('✓ Sẵn sàng','✓ Ready'):L('Đang chọn','Choosing');card.append(tag);
   }
  }
  const start=document.getElementById('lobby-start');
  if(start)start.disabled=start.disabled||!canStart(room);
  if(focus)document.getElementById(focus)?.focus({preventScroll:true});
 }
 function canStart(r){return !r?.simple||((r.mode!=='eggrush'||r.members.length===4)&&r.members.every(m=>m.bot||m.uid===r.host||m.ready===true));}
 document.addEventListener('coop2-change',()=>{if(G.Social.room)lobby(G.Social.room);});
 bus.on(m=>{
  if(m.t==='room-closed'||m.t==='disconnected'||(m.t==='room'&&!m.room.open))stop();
  if(m.t==='peer-status'&&m.mode==='recovering')G.UI.toast(L('Đang kết nối lại…','Reconnecting…'));
  if(m.t==='peer-status'&&m.mode==='direct')G.UI.toast(L('Đã kết nối','Connected'));
  if(m.t==='disconnected')G.UI.toast(L('Không thể kết nối','Unable to connect'));
 });
 G.SimplePair={enabled,advertise,join,lobby,stop,canStart,cancel:()=>pending?.cancel(),get code(){return code;},share};
})();
