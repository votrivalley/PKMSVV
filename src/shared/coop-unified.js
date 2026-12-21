'use strict';
/* The exact same Co-op entry for PC, Android and Cloudflare HTML5. */
(()=>{
 window.PKMSVV_UNIFIED_COOP_ENABLED=true;
 const L=(vi,en)=>(window.G?.PKMSVVLocale?.text?.(vi,en)??(window.G?.I18n?.lang==='en'?en:vi));
 const englishModes={coop:['Survival','2–4 players','Fight monsters together, revive teammates and survive as long as possible.'],royale:['Survival Royale','2–10 players','Fight inside a shrinking safe zone; the last survivor wins.'],eggrush:['Egg Rush','4 players','Collect 10 eggs. The player with most points wins.'],berry:['Berry Rescue','4 players · 8 minutes','Protect Cherubi and three Berry trees. Choose Gentle or Intense difficulty.'],fossil_lab:['Fossil Expedition','2–4 players · 8 minutes','Find nine fragments at three distant sites, rescue Rotom from Golurk before 4:00, escort it to the ruined machine and defend until 8:00. In-match EXP ×3. Everyone auto-revives after 3s, even on a team wipe. Supply after sites 1 and 3. Eligible evolution after site 2 in Solo + AI.'],arena:['Solo · Invite Player','2 human players','Real 1v1 Host/Join battle with synchronized damage.'],champion:['Champion · Human Duel','2 human players','Challenge real players via Host/Join. Fight AI in the Arena Champion bracket.']};
 const modes=[['coop','Sống Sót','2–4 người',25,'Pikachu','Cùng đồng đội đánh quái, cứu nhau khi gặp nguy hiểm và cố gắng sống sót lâu nhất có thể!'],
  ['royale','Sống Còn','2–10 người',6,'Charizard','Chiến đấu với quái vật trong vòng an toàn ngày càng thu nhỏ. Người sống sót cuối cùng sẽ chiến thắng!'],
  ['eggrush','Tranh Trứng','4 người',175,'Togepi','Tranh nhau thu thập 10 quả trứng! Cuối trận trứng mới nở để tính điểm. Ai nhiều điểm nhất sẽ thắng!'],
   ['berry','Giải Cứu Berry','4 người · 8 phút',420,'Cherubi','Cherubi cần bạn bảo vệ 3 cây Berry · chọn Nhẹ Nhàng hoặc Nườm Nượp bên dưới.'],
   ['fossil_lab','Khai quật hóa thạch','2–4 người · 8 phút',479,'Rotom','Đào 9 mảnh ở 3 bãi xa nhau, cứu Rotom trước 4:00, hộ tống về máy rồi phòng thủ đến 8:00. EXP trong trận ×3. Cả đội cùng gục vẫn tự hồi sinh sau 3 giây. Tiếp tế sau mỏ 1 và 3. Tiến hóa đủ điều kiện sau mỏ 2 khi chơi với AI.']];
 const arenaModes=[['arena','Solo · Mời người chơi','2 người thật',448,'Lucario','Solo 1v1 qua Host/Join, đếm 3–2–1 và đồng bộ sát thương.'],
  ['champion','Champion · Đấu người chơi','2 người thật',6,'Charizard','Đấu Champion PvP qua Host/Join. Champion AI và hành trình 16 người ở Arena → Champion → Đấu với AI.']];
 const arenaMode=id=>id==='arena'||id==='champion';
 const berryMode=id=>id==='berry'||id==='berryeasy';
 const raidReady=()=>!!G.PKMSVVLegendaryRaidQA&&!G.DB?.guest&&G.PKMSVVStory?.endgameUnlocked?.()===true;
 const towerReady=()=>!!window.G?.V4Tower?.partyUnlocked;
 const validMode=id=>id==="tower"&&towerReady()||modes.some(m=>m[0]===id)||arenaMode(id)||id==='berryeasy'||id==='raid'&&!!G.PKMSVVLegendaryRaidQA;
 let mode='coop',lastCoopMode='coop',view=null,detail=null,busy=false,previousFocus=null,viewArena=false,viewResize=null;
 const lan=()=>window.PKMSVV_LOCAL_UI_MODE==='lan'&&!!window.G?.LanBus;
 // All three use the same Wi-Fi bus, but their trusted document routes differ.
 const wifiRoute=()=>window.PKMSVV_ANDROID_LOCAL_LAN?'/index.html':
  window.PKMSVVLANDesktop?'/game/':lan()&&!window.PKMSVV_STANDALONE_AI?'/game/':'/ai/game/';
 function placeActions(){
  const grid=view?.querySelector('#pkmsvv-coop-modes'),block=view?.querySelector('.pkmsvv-coop-action-block');
  if(!grid||!block)return;
  const cards=[...grid.querySelectorAll(':scope > [data-mode]')],index=cards.findIndex(c=>c.classList.contains('selected'));
  if(index<0)return;
  const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const anchor=cards[Math.min(cards.length-1,Math.floor(index/columns)*columns+columns-1)];
  if(anchor.nextElementSibling!==block)anchor.after(block);
 }
 function close(){window.G?.V4TowerParty?.cancelLobby();viewResize?.disconnect();viewResize=null;view?.remove();view=detail=null;previousFocus?.focus?.();}
 function info(x){if(detail)detail.textContent=x;}
 function repaint(){
  window.G?.V4TowerParty?.cancelLobby();
  if(!arenaMode(mode)&&mode!=='tower')lastCoopMode=mode;
  view?.querySelectorAll('[data-mode]').forEach(e=>{
   const on=e.dataset.mode===mode||(e.dataset.mode==='berry'&&berryMode(mode));e.classList.toggle('selected',on);e.setAttribute('aria-pressed',String(on));
  });detail?.replaceChildren();
  view?.querySelector('.pkmsvv-berry-difficulty')?.remove();
  const aiButton=view?.querySelector('[data-role="ai"]');
  if(aiButton){
   aiButton.disabled=aiButton.hidden=arenaMode(mode)||mode==='tower';
   aiButton.parentElement.style.gridTemplateColumns=aiButton.hidden?'repeat(2,minmax(0,1fr))':'';
  }
  if(berryMode(mode)&&view){
   const line=document.createElement('div');line.className='pkmsvv-berry-difficulty';
   const caption=document.createElement('strong');caption.textContent=L('🌿 Độ khó · Giải Cứu Berry','🌿 Difficulty · Berry Rescue');
   line.append(caption);
   for(const [id,title,desc] of [
     ['berry','🌳 Nườm Nượp','Quái tăng 20% tốc độ / 2 phút · thưởng 30–35%'],
     ['berryeasy','🍃 Nhẹ Nhàng','Quái yếu hơn 30%, tăng 15% tốc độ / 2 phút · thưởng 13–18%']
   ]){
    const b=document.createElement('button');b.type='button';b.dataset.difficulty=id;
    b.className=id===mode?'selected':'';b.textContent=L(title,id==='berry'?'🌳 Intense':'🍃 Gentle')+' · '+L(desc,id==='berry'?'Enemies gain 20% speed every 2 min · 30–35% reward':'Enemies 30% weaker; +15% speed every 2 min · 13–18% reward');
    b.onclick=()=>{mode=id;repaint();};line.append(b);
   }
   // Expand directly under the selected Berry card row, ABOVE room actions.
   view.querySelector('.pkmsvv-coop-action-block')?.prepend(line);
  }
  placeActions();
  view?.querySelector('.pkmsvv-coop-action-block')?.scrollIntoView({block:'nearest'});
 }
 function raidCard(){
  const api=G.PKMSVVLegendaryRaidQA;
  if(!api||typeof api.open!=='function')return;
  const ready=raidReady();
  const b=document.createElement('button');b.type='button';
  b.className='pkmsvv-mode-card raid';b.dataset.raidCoopEntry='1';b.dataset.mode='raid';
  b.disabled=!ready;b.setAttribute('aria-disabled',String(!ready));
  const art=document.createElement('span');art.className='pkmsvv-mode-art';
  const copy=document.createElement('span');copy.className='pkmsvv-mode-copy';
  const title=document.createElement('strong');title.textContent=L('Đấu Boss Huyền thoại','Legendary Raid');
  const cap=document.createElement('small');cap.className='pkmsvv-mode-cap';
  cap.textContent=ready?L('2–4 người · Boss ngẫu nhiên','2–4 players · Random boss'):L('🔒 Mở sau Chương 10','🔒 Unlock after Chapter 10');
  const desc=document.createElement('small');desc.className='pkmsvv-mode-description';
  desc.textContent=ready?L('Cùng đồng đội đấu Boss Huyền thoại ngẫu nhiên, có cơ hội gặp Shiny.','Fight random legendary bosses with teammates, with a chance to encounter a Shiny.'):
   L('Hoàn thành cốt truyện để mở thử thách này.','Complete the story to unlock this challenge.');
  if(ready){const cv=document.createElement('canvas');cv.width=cv.height=144;cv.setAttribute('aria-hidden','true');art.append(cv);}
  else{const lock=document.createElement('span');lock.className='pkmsvv-raid-lock';lock.textContent='🔒';lock.setAttribute('aria-hidden','true');art.append(lock);}
  copy.append(title,cap,desc);b.append(art,copy);
  b.onclick=()=>{if(raidReady()){mode='raid';repaint();}};
  view.querySelector('#pkmsvv-coop-modes').append(b);
  if(ready)G.UI?.sprite?.(art.querySelector('canvas'),150,{lively:true,scale:2,hero:true});
 }
 function open(preselect){
  if(validMode(preselect))mode=preselect;
  else if(arenaMode(mode)||mode==='tower')mode=lastCoopMode; // Preserve existing Co-op choice after Arena.
  if(mode==='raid'&&!raidReady()||mode==='tower'&&!towerReady())mode='coop';
  const requestedArena=arenaMode(mode);
  const towerOnly=mode==='tower';
  if(view&&(viewArena!==requestedArena||!!view.querySelector('[data-mode="tower"]')!==towerOnly))close();
  if(view){repaint();return;}
  viewArena=requestedArena;
  previousFocus=document.activeElement;
  view=document.createElement('div');view.id='pkmsvv-unified-coop';
  if(towerOnly){
   view.classList.add('tower-only');
   view.style.setProperty('--tower-scene','url("images/regions/10-sky-tower.webp")');
  }
  view.setAttribute('translate','no'); // preserve explicit locale strings from the global fragment translator
  view.innerHTML='<section class="pkmsvv-coop-panel" role="dialog" aria-modal="true" aria-label="Co-op">'+
    '<header><h2>'+(towerOnly?L('Tháp Thiên Không · Co-op','Sky Tower · Co-op'):viewArena?(mode==='champion'?'🏆 Arena · Champion':'⚔ Arena · Solo'):'🤝 Co-op')+'</h2><button type="button" id="pkmsvv-coop-close">✕</button></header>'+
    '<b>'+L('Chọn chế độ','Choose mode')+'</b><div id="pkmsvv-coop-modes"></div>'+
    '<div class="pkmsvv-coop-action-block"><b>'+L('Chọn cách chơi','How to play')+'</b><div id="pkmsvv-coop-actions">'+
    '<button data-role="host">'+L('🏠 Tạo phòng','🏠 Host')+'</button><button data-role="join">'+L('🤝 Tham gia','🤝 Join')+'</button>'+
    '<button data-role="ai">'+L('🤖 Chơi với AI','🤖 Play with AI')+'</button></div>'+
    '<div id="pkmsvv-coop-detail" role="status"></div></div></section>';
  document.body.append(view);detail=view.querySelector('#pkmsvv-coop-detail');
  if(!towerOnly&&G.PKMSVVCoop2Internet?.available){
   const advanced=document.createElement('details');advanced.className='pkmsvv-coop-help';
   const summary=document.createElement('summary');summary.textContent=L('Nâng cao · QR / IP ngoại tuyến','Advanced · Offline QR / IP');advanced.append(summary);
   for(const [role,vi,en] of [['host','Tạo phòng Wi-Fi','Host on Wi-Fi'],['join','Tham gia Wi-Fi','Join on Wi-Fi']]){
    const b=document.createElement('button');b.type='button';b.textContent=L(vi,en);b.dataset.localRole=role;
    b.onclick=()=>action(role,'local');advanced.append(b);
   }
   detail.before(advanced);
  }
  if(lan()&&!window.PKMSVV_STANDALONE_AI&&!window.PKMSVV_WIFI){
   const help=document.createElement('details');help.className='pkmsvv-coop-help';
   const summary=document.createElement('summary');summary.textContent=L('Địa chỉ Host & mã QR mời bạn','Host address & invitation QR');
   const host=document.createElement('p');host.textContent=location.origin+'/game/';
   const qr=document.createElement('img');qr.src='/lan/qr.png';qr.alt=L('Mã QR vào Host qua Wi-Fi','QR code for Wi-Fi Host');qr.loading='lazy';
   help.append(summary,host,qr);detail.before(help);
   fetch('/lan/info',{cache:'no-store'}).then(r=>r.json()).then(data=>{
    if(data.addresses?.length)host.textContent=data.addresses.map(ip=>'http://'+ip+':'+data.port+'/game/').join(' · ');
   }).catch(()=>{});
  }
  const choices=towerOnly?[]:viewArena?arenaModes.filter(m=>m[0]===mode):modes.slice();
  if(towerOnly)choices.push(['tower',L('Tháp Thiên Không','Sky Tower'),L('2–4 người · Nghịch Cảnh','2–4 players · Adversity'),384,'Shadow Mega Rayquaza',L('Cùng leo 50 tầng. Mỗi tầng 3 phút. Hồi lượt sau 12 giờ.','Climb 50 floors together. 3 minutes per floor. 12-hour cooldown.')]);
  for(const [id,title,capacity,dex,name,description] of choices){
   const b=document.createElement('button');b.type='button';b.dataset.mode=id;b.className='pkmsvv-mode-card '+id;
   b.innerHTML='<span class="pkmsvv-mode-art"><canvas width="144" height="144" aria-hidden="true"></canvas></span>'+
    '<span class="pkmsvv-mode-copy"><strong>'+L(title,englishModes[id]?.[0]||title)+'</strong><small class="pkmsvv-mode-cap">'+L(capacity,englishModes[id]?.[1]||capacity)+'</small>'+
    '<small class="pkmsvv-coop-pokemon" translate="no">'+name+'</small><small class="pkmsvv-mode-description">'+L(description,englishModes[id]?.[2]||description)+'</small></span>';
   b.onclick=()=>{mode=id;repaint();G.PKMSVVPippiGuide?.openMode?.(id);};view.querySelector('#pkmsvv-coop-modes').append(b);
   G.UI?.sprite?.(b.querySelector('canvas'),dex,{lively:true,scale:2,hero:true});
  }
  if(!viewArena&&!towerOnly)raidCard();
  view.querySelector('#pkmsvv-coop-close').onclick=close;
  view.addEventListener('click',e=>{if(e.target===view)close();});
  for(const b of view.querySelectorAll('[data-role]'))b.onclick=()=>action(b.dataset.role);
  view.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
   if(e.key!=='Tab')return;
   const items=[...view.querySelectorAll('button,input,a[href]')].filter(x=>!x.disabled);
   const first=items[0],last=items.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
  repaint();
  viewResize=new ResizeObserver(placeActions);viewResize.observe(view);
  view.querySelector('[data-mode="'+(berryMode(mode)?'berry':mode)+'"]').focus();
 }
 function addressEntry(role,target=detail,requestedMode=mode){
  const p=document.createElement('p');p.textContent=lan()?
   L('Nếu bạn bè tạo phòng trên một máy Host khác, dán link mời hoặc địa chỉ LAN ở đây:','If a friend hosts on another PC, paste their invitation link or LAN address:'):
   L('Dán link mời được Host gửi cho bạn (máy cùng Wi-Fi).','Paste the invitation sent by your Host on the same Wi-Fi.');
  const input=document.createElement('input');input.type='text';input.placeholder=L('Link mời hoặc IP nội bộ','Invitation link or local IP');
  input.setAttribute('aria-label',L('IP:cổng hoặc liên kết máy Host','Host IP:port or invitation link'));input.autocomplete='off';
  try{input.value=localStorage.getItem('pkmsvv.lan.host.ip')||'';}catch(_){}
  const go=document.createElement('button');go.type='button';go.textContent=L('Kết nối','Connect');
  const status=document.createElement('span');status.setAttribute('role','status');
  go.onclick=async()=>{
   if(go.disabled)return;
   go.disabled=true;input.disabled=true;status.textContent=L('Đang kiểm tra Host…','Checking Host…');
   let timer;
   try{
    const address=input.value.trim();
    if(window.PKMSVVLANDesktop?.connect){
     const result=await window.PKMSVVLANDesktop.connect({address,role,mode:requestedMode});
     if(!result.ok)throw Error(result.error);
     return;
    }
    let u;try{u=new URL(/^http:\/\//i.test(address)?address:'http://'+address);}catch(_){throw Error('IP hoặc liên kết không hợp lệ.');}
    const octets=u.hostname.split('.').map(Number);
    const privateIP=octets.length===4&&octets.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&
     (octets[0]===10||(octets[0]===192&&octets[1]===168)||(octets[0]===172&&octets[1]>=16&&octets[1]<=31));
    if(u.protocol!=='http:'||u.username||u.password||!privateIP||(u.port&&(+u.port<1024||+u.port>65535)))
     throw Error('Nhập IPv4 nội bộ hợp lệ và cổng 1024–65535.');
    if(!u.port)u.port='37816';
    // A copied invitation already contains the room code; never discard it.
    const invitedCode=u.searchParams.get('pkmsvvCode');
    const invitedMode=u.searchParams.get('pkmsvvMode');
    u.pathname='/game/';u.search='';u.hash='';
    u.searchParams.set('pkmsvvRole',invitedCode?'join':role);
    if(invitedCode&&!validMode(invitedMode))throw Error('Lời mời phòng không hợp lệ.');
    u.searchParams.set('pkmsvvMode',invitedCode?invitedMode:requestedMode);
    if(invitedCode){
     if(!/^[A-Za-z0-9_-]{12,45}$/.test(invitedCode)||invitedMode==='raid'&&!/^[A-Za-z0-9_-]{16}$/.test(invitedCode))throw Error('Mã phòng trong lời mời không hợp lệ.');
     u.searchParams.set('pkmsvvCode',invitedCode);
    }
    // HTTPS browsers cannot probe HTTP LAN hosts; top-level navigation is allowed.
    if(location.protocol==='http:'){
     const abort=new AbortController();timer=setTimeout(()=>abort.abort(),4000);
     const response=await fetch(new URL('/lan/health',u),{signal:abort.signal,cache:'no-store'});
     if(!response.ok||(await response.json()).service!=='pkmsvv-lan-v1')throw Error('Địa chỉ này không phải Host Pokémon.');
    }
    try{localStorage.setItem('pkmsvv.lan.host.ip',u.host);}catch(_){}
    window.location.assign(u.href);
   }catch(e){status.textContent=e.name==='AbortError'?L('Host không phản hồi. Kiểm tra IP:cổng, Wi-Fi và tường lửa.','Host did not respond. Check IP:port, Wi-Fi and firewall.'):(e.message||L('Không kết nối được Host.','Could not connect to Host.'));}
   finally{clearTimeout(timer);go.disabled=false;input.disabled=false;}
  };
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go.click();}});
  target.append(p,input,go,status);
 }
 async function joinRooms(){
  info(L('Đang tìm phòng cùng Wi-Fi…','Finding rooms on your Wi-Fi…'));
  try{
   const list=(await G.Social.listPublicRooms()).filter(r=>r.mode===mode);
   detail.replaceChildren();
   const help=document.createElement('p');help.textContent=L('Chọn phòng đang mở hoặc dán mã phòng được bạn gửi:','Choose a room or enter an invitation code:');
   detail.append(help);
   if(!list.length)detail.append(L('Chưa có phòng công khai đang chờ. ','No public rooms are waiting. '));
   for(const r of list){
    const b=document.createElement('button');b.textContent=(r.name||'Host')+' · '+r.size+L(' người · Tham gia',' players · Join');
    b.onclick=async()=>{
     const result=await G.Social.joinRoom(r.id);
     if(result.ok){close();G.LobbyUI.open();}else info(result.error);
    };detail.append(b);
   }
   const input=document.createElement('input');input.placeholder=L('Mã phòng (không phải địa chỉ IP)','Room code (not IP address)');
   input.setAttribute('aria-label',L('Mã phòng trên Host hiện tại','Room code on the current Host'));
   const go=document.createElement('button');go.textContent=L('Vào bằng mã','Join with code');
   go.onclick=async()=>{
    if(!/^[A-Za-z0-9_-]{12,45}$/.test(input.value.trim())){info('Mã phòng không hợp lệ');return;}
    const result=await G.Social.joinRoom(input.value.trim());
    if(result.ok){close();G.LobbyUI.open();}else info(result.error);
   };detail.append(input,go);
   const advanced=document.createElement('details');advanced.className='pkmsvv-coop-advanced';
   const summary=document.createElement('summary');summary.textContent=L('Đổi sang máy Host khác (nâng cao)','Connect to another Host (advanced)');
   advanced.append(summary);addressEntry('join',advanced);detail.append(advanced);
  }catch(e){info(L('Không thể tìm phòng: ','Could not find rooms: ')+e.message);}
 }
 async function raidAction(role){
  if(!raidReady()){info(L('Mở sau Chương 10.','Unlock after Chapter 10.'));return;}
  const api=G.PKMSVVLegendaryRaidQA;
  if(role==='ai'){
   const currentView=view;busy=true;
   info(L('Đang chuẩn bị đội hình và Boss…','Preparing your team and boss…'));
   try{
    if(!await api.prepareRandom(true))throw Error(L('Chưa thể bắt đầu Raid.','Raid is not ready.'));
    if(view!==currentView||mode!=='raid')return;
    close();await api.openAiLobby(); // Closing while sprites load is cancellation, not a failed start.
   }catch(e){if(view===currentView||!view&&G.Game.state==='ui'){open('raid');info(e.message);}}
   finally{busy=false;}
   return;
  }
  if(G.PKMSVVRaidLanQA){
   busy=true;close();
   try{
    const code=new URLSearchParams(location.search).get('pkmsvvCode')||'';
    if(!await api.openLobby(role,code))throw Error(L('Không mở được sảnh Raid.','Could not open Raid lobby.'));
    if(code&&G.PKMSVVRaidLanQA.lobby())history.replaceState(null,'',location.pathname);
   }catch(e){open('raid');info(e.message);}
   finally{busy=false;}
   return;
  }
  detail.replaceChildren();
  const hint=document.createElement('p');hint.textContent=L('Raid với người thật cần PC Host tương thích cùng Wi-Fi. Dán link mời hoặc IP Host.','Human Raid requires a compatible PC Host on the same Wi-Fi. Paste an invitation or Host IP.');
  detail.append(hint);addressEntry(role);
 }
 async function action(role,transport='primary'){
  if(busy)return;
  if(mode==='tower'){
   if(role!=='ai'&&towerReady())G.V4Tower.partyAction(role,detail,close);
   return;
  }
  const routeArgs=new URLSearchParams(location.search),internet=G.PKMSVVCoop2Internet;
  // Resume the explicitly selected transport after a navigation, without
  // redirect loops or changing old PC-host invitation links.
  if(role!=='ai'&&mode==='raid'&&!raidReady()){info(L('Mở sau Chương 10.','Unlock after Chapter 10.'));return;}
  if(role!=='ai'&&internet?.available&&!routeArgs.has('pkmsvvCode')){
   const selected=internet.selected;
   const wantLocal=transport==='local'||transport==='resume'&&(routeArgs.get('pkmsvvOffline')==='1'||routeArgs.get('pkmsvvWifi')==='1'&&!routeArgs.has('pkmsvvInternet'));
   const matches=mode==='raid'?selected==='raid':selected==='pair';
   if(!wantLocal&&!matches||wantLocal&&selected){
    if(G.Social?.room||G.Social?.playing){info(L('Hãy rời phòng hiện tại trước.','Leave your current room first.'));return;}
    const q=new URLSearchParams({pkmsvvRole:role,pkmsvvMode:mode});
    if(wantLocal){q.set('pkmsvvOffline','1');if(mode!=='raid')q.set('pkmsvvWifi','1');}
    else{q.set('pkmsvvInternet','1');if(mode!=='raid'){q.set('pkmsvvWifi','1');q.set('pkmsvvPair','3');}}
    window.location.assign(wifiRoute()+'?'+q);return;
   }
   transport=wantLocal?'local':transport;
  }
  if(mode==='raid'&&role==='ai'&&internet?.selected){
   window.location.assign(wifiRoute()+'?pkmsvvRole=ai&pkmsvvMode=raid');return;
  }
  if(mode==='raid')return raidAction(role);
  if(arenaMode(mode)&&role==='ai'){info(L('Arena PvP chỉ nhận người chơi thật. Hãy chọn Đấu với AI trong Arena.','Arena PvP requires real players. Choose Fight AI in Arena instead.'));return;}
  // Never fall back from Fossil Expedition to generic Survival: the room
  // must carry fossil_lab end-to-end, or mission rewards are disallowed.
  // This redirected URL is an already-confirmed Host/Join action.
  // First-time Pippi dialogue may open, but must not swallow that action.
  // For ordinary mode clicks, preserve the original guide-first behavior.
  const params=new URLSearchParams(location.search);
  const resumeWifiRoute=params.get('pkmsvvWifi')==='1' &&
   ['host','join'].includes(params.get('pkmsvvRole'));
  if(G.PKMSVVPippiGuide?.openMode?.(mode) && !resumeWifiRoute)return;
   if(mode==='fossil_lab'&&G.PKMSVVFossilExpedition?.nativeReady!==true){
   info(L('Khai quật hóa thạch đang kết nối bộ điều khiển nhiệm vụ. Chưa thể bắt đầu trận.', 'Fossil Expedition engine is not ready; match cannot start.'));
   return;
  }
  const requestedMode=mode;
  if(role!=='ai'&&(lan()||window.PKMSVV_STANDALONE_AI_AVAILABLE)&&!window.PKMSVV_WIFI&&!new URLSearchParams(location.search).get('pkmsvvCode')){
   const target=wifiRoute();
   const q=new URLSearchParams({pkmsvvWifi:'1',pkmsvvRole:role,pkmsvvMode:mode});
   if(transport==='local')q.set('pkmsvvOffline','1');
   window.location.assign(target+'?'+q);return;
  }
  if(role==='ai'&&(window.PKMSVV_WIFI||internet?.selected)){
   window.location.assign((window.PKMSVV_ANDROID_LOCAL_LAN?'/index.html':location.pathname)+
    '?pkmsvvRole=ai&pkmsvvMode='+encodeURIComponent(mode));return;
  }
  if(role==='join'&&window.PKMSVV_WIFI){if(!window.PKMSVVWifiUI?.join){info(L('Ghép nối Wi-Fi chưa sẵn sàng. Hãy thử lại.','Wi-Fi pairing is not ready. Try again.'));return;}close();window.PKMSVVWifiUI.join(mode);return;}
  if(lan()){
   if(window.PKMSVV_STANDALONE_AI&&role!=='ai'){
    info('Đây là phòng AI ngoại tuyến trên thiết bị này. Chọn “Chơi với AI” để bắt đầu; chơi cùng bạn bè cần Host LAN.');return;
   }
   if(role==='join'){
    const inviteCode=new URLSearchParams(location.search).get('pkmsvvCode');
    if(inviteCode){
     try{
      if(!/^[A-Za-z0-9_-]{12,45}$/.test(inviteCode))throw Error('Mã phòng không hợp lệ');
      if(!G.Social.room){
       const joined=await G.Social.joinRoom(inviteCode);
       if(!joined.ok)throw Error(joined.error||'Không thể tham gia phòng');
      }
      history.replaceState(null,'',location.pathname);
      close();G.LobbyUI.open();return;
     }catch(e){info(L('Lời mời không thể mở: ','Could not open invitation: ')+e.message);return;}
    }
    return joinRooms();
   }
   busy=true;
   try{
    // A fresh local Web save can exist before the starter has been chosen.
    // Set a safe first-run Pokémon only for the standalone AI sandbox.
    // Preserve every valid player-selected Pokémon and all existing saves.
    if(window.PKMSVV_STANDALONE_AI&&G.DB?.save&&!G.DEX_BY?.[Number(G.DB.save.partner)]){
     G.DB.save.partner=25;G.DB.save.partnerShiny=false;G.DB.commit?.();
    }
    if(G.Social.playing){close();G.LobbyUI.open();return;}
    if(G.Social.room&&G.Social.room.mode!==requestedMode){
     await G.Social.leaveRoom();
    }
    if(!G.Social.room)await G.Social.createRoom(requestedMode,role==='ai'?'private':'public');
    if(G.Social.room?.mode!==requestedMode){
     throw Error('Phòng chọn '+requestedMode+' nhưng nhận '+(G.Social.room?.mode||'không rõ')+'. Hãy rời phòng và tạo lại.');
    }
    if(role==='ai'&&G.Social.room?.isHost){
     const opponents=['coop','fossil_lab'].includes(requestedMode)?1:3;
     const missing=Math.max(0,opponents+1-G.Social.room.members.length);
     for(let i=0;i<missing;i++)await G.LanBus.request('addBot',{});
    }
    close();G.LobbyUI.open();
   }catch(e){info(L('Không tạo được phòng: ','Could not create room: ')+e.message);}
   finally{busy=false;}
   return;
  }
  window.PKMSVV_COOP_PENDING={role,mode};
  if(role==='ai'&&window.PKMSVV_STANDALONE_AI_AVAILABLE){
   window.location.assign('/ai/?mode='+encodeURIComponent(mode));return;
  }
  if(window.PKMSVV_LOCAL_UI_MODE==='android-full-lan'){
   const api=window.Capacitor?.Plugins?.PKMSVVLAN;
   if(!api?.open){info(L('Không thể kết nối LAN trên Android','Cannot connect to LAN on Android'));return;}
   info(role==='host'?L('Chọn PC Host cùng Wi-Fi để tạo phòng cho bạn bè.','Choose a PC Host on the same Wi-Fi to create a room for friends.'):L('Đang tìm Host cùng Wi-Fi…','Looking for a Host on your Wi-Fi…'));
   Promise.resolve(api.open({role,mode})).catch(e=>info(e.message||'Không tìm thấy Host'));
   return;
  }
  detail.replaceChildren();
  if(role==='ai'){
   const hint=document.createElement('p');
   hint.textContent=L('Bản HTML5 Cloudflare đang chơi offline và không chạy máy chủ LAN. Để chơi với AI ở bản này, hãy mở link lời mời từ PC Host đang chạy. Chọn “Chơi với AI” trên Host để tạo bot; website độc lập chưa có AI offline.','This Cloudflare HTML5 site does not run a LAN server. Open a PC Host invitation on the same Wi-Fi and select Play with AI on that Host to add bots. The standalone website does not offer offline AI.');
   detail.append(hint);
   const link=document.createElement('button');link.type='button';link.textContent=L('Dán lời mời từ PC Host','Paste PC Host invitation');
   link.onclick=()=>{detail.replaceChildren();addressEntry('join');};
   detail.append(link);return;
  }
  if(role==='host'){
   const help=document.createElement('p');
   help.textContent=L('Tạo phòng trên PC Host cùng Wi-Fi. Website chưa tự làm máy chủ LAN; Chơi với AI chạy ngay trên thiết bị này.','Create a room on a PC Host on the same Wi-Fi. The website cannot host a LAN server; Play with AI runs on this device.');
   detail.append(help);
  }
  addressEntry(role);
 }
 function intercept(e){
  if(!e.target?.closest?.('#scr-menu [data-go="multiplayer"],#scr-menu [data-go="online"],#pkmsvv-coop-lan-entry,#pkmsvv-full-lan-entry'))return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();open();
 }
 function install(){
  // Offline Android may omit MultiplayerUI; the shared dialog only needs G.
  if(!window.G)return;
  if(G.MultiplayerUI){G.MultiplayerUI.open=open;G.MultiplayerUI.__pkmsvvUnified=true;}
  document.addEventListener('click',intercept,true);
  const args=new URLSearchParams(location.search);
  const routeMode=args.get('pkmsvvMode');
  if(routeMode==='tower')return; // Only the Tower menu opens this lobby.
  if(validMode(routeMode))mode=routeMode;
  const role=args.get('pkmsvvRole');
  if(lan()&&['host','join','ai'].includes(role)){
   let attempts=0;const timer=setInterval(()=>{
    if(++attempts>90){clearInterval(timer);return;}
    if(G.DB?.save&&G.Social&&(routeMode!=='raid'||G.PKMSVVLegendaryRaidQA)){clearInterval(timer);open(validMode(routeMode)?routeMode:mode);if(routeMode!=='raid'||mode==='raid')void action(role,'resume');}
   },200);
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
 window.PKMSVVCoop={open,mountRaidHostJoin(target){if(target&&raidReady())addressEntry('join',target,'raid');},get mode(){return mode;}};
})();
