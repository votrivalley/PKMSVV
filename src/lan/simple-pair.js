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
 // Independent v3 directory lab. No production WSS URL, arbitrary query
 // endpoint or remote meta opt-in. Legacy LAN v2 remains the default.
 const v3Meta=location.hostname==='127.0.0.1'&&location.protocol==='http:'?document.querySelector('meta[name="coop2-directory-v3-lab"]'):null;
 const v3Value=v3Meta?.content||'';
 const v3Endpoint=/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/pair$/.test(v3Value)?v3Value:'';
 const production=G.PKMSVVCoop2Internet?.selected==='pair';
 const v3=production||!!v3Endpoint&&!labMeta;
 const local=/^(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);
 const enabled=v3||lab||(!labMeta&&!v3Meta&&local&&location.protocol==='http:'&&(window.PKMSVVLANDesktop||new URLSearchParams(location.search).get('pkmsvvPair')==='2'));
 let shareOrigin=location.origin;
 if(enabled&&!lab&&!v3&&['localhost','127.0.0.1'].includes(location.hostname)){
  shareOrigin='';
  fetch('/lan/info',{cache:'no-store'}).then(r=>r.json()).then(info=>{
   const ip=info.addresses.find(a=>/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(a));
   if(ip&&info.port===Number(location.port)){shareOrigin='http://'+ip+':'+location.port;render();}
  }).catch(()=>{});
 }
 const bus=G.LanBus,endpoint=production?G.PKMSVVCoop2Internet.endpoint:v3?v3Endpoint:labEndpoint&&lab?labEndpoint:'ws://'+location.host+'/pair';
 const L=(vi,en)=>G.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi);
 let host=null,pending=null,code='',status='';
 const approvals=new Map(),tokens=new WeakMap(),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
 function send(ws,data){
  if(v3&&!tokens.has(ws))throw Error('version');
  ws.send(JSON.stringify(v3?{...data,v:3,token:tokens.get(ws)}:{...data,v:2}));
 }
 function hello(ws,m,data){
  if(!v3||tokens.has(ws)||m.t!=='hello'||m.v!==3||!uuid.test(m.token))throw Error('version');
  tokens.set(ws,m.token);send(ws,data);
 }
 const render=()=>document.dispatchEvent(new Event('coop2-change'));
 function stop(){
  // In the compiled game this bus listener runs BEFORE Social receives
  // room-closed/open=false. A synchronous render would read the previous
  // open room, advertise it again and orphan a fresh directory socket.
  // Clear the local invitation UI without consulting that stale snapshot.
  const closing=host;host=null;code='';status='';approvals.clear();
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
  const u=production?new URL('/ai/game/',G.PKMSVVCoop2Internet.webOrigin):new URL(location.pathname,shareOrigin);
  u.search=new URLSearchParams({pkmsvvWifi:'1',pkmsvvPair:v3?'3':'2',pkmsvvMode:mode,pkmsvvRole:'join'});
  if(production)u.searchParams.set('pkmsvvInternet','1');
  u.hash='c2='+code;return u.href;
 }
 function parse(input,mode){
  let s=input.trim();
  if(!/^\d{6}$/.test(s)){
   const u=new URL(s);
   const correctRoute=production?['https://pkmsvv-web.pages.dev','https://beta.pkmsvv-web.pages.dev'].includes(u.origin)&&u.pathname==='/ai/game/'&&u.searchParams.get('pkmsvvInternet')==='1'&&u.searchParams.get('pkmsvvWifi')==='1':u.origin===location.origin&&u.pathname===location.pathname;
   if(!correctRoute||u.searchParams.get('pkmsvvMode')!==mode||(v3&&u.searchParams.get('pkmsvvPair')!=='3'))throw Error('mode');
   s=new URLSearchParams(u.hash.slice(1)).get('c2')||'';
  }
  if(!/^[1-9]\d{5}$/.test(s))throw Error('invalid');
  return s;
 }
 function advertise(room){
  if(!enabled||host||!room?.open||!room.isHost||!room.simple)return;
  const ws=host=new WebSocket(endpoint),waiting=new Map(),requested=new Set();
  status=L('Đang kết nối…','Connecting…');
  const active=()=>ws===host&&G.Social.room?.id===room.id&&G.Social.room.open&&ws.readyState===1;
  const timer=setTimeout(()=>{if(!code)ws.close();},8000);
  function cleanup(id){
   if(!waiting.has(id))return;
   bus.discardInvite(waiting.get(id));waiting.delete(id);requested.delete(id);approvals.delete(id);
  }
  function reject(id){
   if(!active()||!waiting.has(id))return;
   cleanup(id);send(ws,{t:'reject',id});if(v3)render();
  }
  async function offer(id){
   if(!active()||!waiting.has(id))return;
   approvals.delete(id);if(v3)render();
   let peer;
   try{
    const ticket=await bus.invitation(v3?'directory':'lan');peer=(await bus.decode(ticket)).guest;
    if(!active()||!waiting.has(id)){bus.discardInvite(peer);return;}
    waiting.set(id,peer);send(ws,{t:'offer',id,ticket});
   }catch{
    bus.discardInvite(peer);if(active()&&waiting.has(id))reject(id);
   }
  }
  ws.onopen=()=>{if(!v3)send(ws,{t:'host',mode:room.mode});};
  ws.onclose=e=>{
   clearTimeout(timer);
   for(const peer of waiting.values())bus.discardInvite(peer);
   waiting.clear();requested.clear();
   if(host!==ws)return;
   approvals.clear();host=null;code='';status=v3&&e.reason==='expired'?L('Mã phòng đã hết hạn','Room code expired'):L('Không thể kết nối','Unable to connect');render();
  };
  ws.onmessage=async e=>{
   if(!active())return;
   let m;try{m=JSON.parse(e.data);}catch{ws.close(4000,'invalid');return;}
   try{
    if(v3&&!tokens.has(ws)){hello(ws,m,{t:'host',mode:room.mode});return;}
    if(m.t==='code'){
     if(v3&&(code||!/^[1-9]\d{5}$/.test(m.code)))throw Error('invalid');
     code=m.code;clearTimeout(timer);status='';render();return;
    }
    if(m.t==='cancel'){cleanup(m.id);if(v3)render();return;}
    if(m.t==='join'){
     if(v3&&(!code||!uuid.test(m.id)||requested.has(m.id)))throw Error('invalid');
     waiting.set(m.id,null);
     if(v3){
      requested.add(m.id);
      // No RTC invitation, network addresses or peer token before a
      // deliberate host button press. Closures are bound to this room/socket.
      approvals.set(m.id,{approve:()=>offer(m.id),reject:()=>reject(m.id)});render();
     }else await offer(m.id);
    }else if(m.t==='answer'&&waiting.has(m.id)){
     try{
      const peer=waiting.get(m.id);
      if(v3&&typeof peer!=='string')throw Error('approval');
      if((await bus.decode(m.ticket)).guest!==peer)throw Error('mismatch');
      if(!active()||!waiting.has(m.id))return;
      await bus.accept(m.ticket);waiting.delete(m.id);requested.delete(m.id);
     }catch{if(active()&&waiting.has(m.id))reject(m.id);}
    }
   }catch{ws.close(4000,'invalid');}
  };
 }
 function join(input,mode,onStatus=()=>{}){
  if(!enabled)return Promise.reject(Error('offline'));
  if(pending||G.Social.room)return Promise.reject(Error('busy'));
  return new Promise((resolve,reject)=>{
   const value=parse(input,mode),ws=new WebSocket(endpoint);
   let answered=false,offered=false,done=false;
   const finish=err=>{
    if(done)return;done=true;clearTimeout(timer);ws.close();pending=null;
    if(err){bus.cancel();reject(Error(err));}else resolve();
   };
   const timer=setTimeout(()=>finish('timeout'),v3?110000:40000);
   pending={cancel:()=>finish('cancel')};
   ws.onopen=()=>{if(!v3)send(ws,{t:'join',mode,code:value});};
   ws.onclose=e=>{if(!answered||e.code!==1000||(v3&&e.reason!=='paired'))finish(e.reason||'offline');};
   ws.onmessage=async e=>{
    try{
     if(done)return;
     const m=JSON.parse(e.data);
     if(v3&&!tokens.has(ws)){
      hello(ws,m,{t:'join',mode,code:value});
      onStatus(L('Chờ chủ phòng chấp nhận…','Waiting for host approval…'));return;
     }
     if(m.t!=='offer'||offered)return;
     offered=true;
     if(v3)onStatus(L('Đang ghép nối trực tiếp…','Establishing direct connection…'));
     const offer=await bus.decode(m.ticket);
     if(done)return;
     if(offer.mode!==mode||offer.simple!==2)return finish('version');
     const ticket=await bus.answer(m.ticket,'',v3?'directory':'lan');
     if(done)return;
     answered=true;send(ws,{t:'answer',ticket});
     try{await bus.connect();}catch(e){if(v3)return finish('direct-failed');throw e;}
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
  label.textContent=(production?'Internet · ':'')+(room.isHost?code||status:L('Đã kết nối','Connected'))+' · '+room.members.length+'/'+G.Social.roomLimit(room);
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
  }else if(enabled&&room.isHost&&!host)add('retry-host',v3?L('Tạo mã mới','Get new code'):L('Thử lại','Retry'),()=>{advertise(room);render();});
  if(v3&&room.isHost&&approvals.size){
   const group=document.createElement('section');group.id='coop2-approval-list';group.setAttribute('aria-label',L('Yêu cầu tham gia','Join requests'));
   group.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:6px;flex-basis:100%;max-width:100%';
   const note=document.createElement('strong');note.textContent=L('Có người muốn tham gia. Chỉ chấp nhận người bạn đang mời.','Someone wants to join. Accept only the person you invited.');group.append(note);
   row.append(group);
   let n=0;
   for(const [id,actions] of approvals){
    const request=document.createElement('div');request.style.cssText='display:flex;flex-wrap:wrap;gap:4px;align-items:center';
    const label=document.createElement('span');label.textContent=L('Yêu cầu ','Request ')+(++n);request.append(label);
    const accept=add('coop2-approve-'+id,L('Chấp nhận','Accept'),actions.approve);
    const deny=add('coop2-reject-'+id,L('Từ chối','Reject'),actions.reject);
    accept.setAttribute('aria-label',L('Chấp nhận yêu cầu ','Accept request ')+n);deny.setAttribute('aria-label',L('Từ chối yêu cầu ','Reject request ')+n);
    request.append(accept,deny);group.append(request);
   }
  }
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
 G.SimplePair={enabled,protocol:v3?3:2,advertise,join,lobby,stop,canStart,cancel:()=>pending?.cancel(),get code(){return code;},share};
})();
