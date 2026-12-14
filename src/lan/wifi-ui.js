'use strict';
// Manual local pairing works on desktop, hosted/PWA Web and Capacitor alike.
(()=>{
 let dialog=null;
 const L=(vi,en)=>(window.G?.PKMSVVLocale?.text?.(vi,en)??(window.G?.I18n?.lang==='en'?en:vi));
 function panel(title,locked=false){
  dialog?.remove();const root=document.createElement('div');root.className='pkmsvv-wifi-overlay';
  const box=document.createElement('section');box.className='pkmsvv-wifi-panel';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
  const h=document.createElement('h2');h.textContent=title;const close=document.createElement('button');close.textContent=L('Đóng','Close');close.setAttribute('data-back','');close.onclick=()=>root.remove();
  const status=document.createElement('p');status.setAttribute('role','status');
  box.append(h);if(!locked)box.append(close);box.append(status);root.append(box);document.body.append(root);dialog=root;
  return {box,status,close:()=>root.remove()};
 }
 function button(box,label,fn,action){const b=document.createElement('button');b.type='button';b.textContent=label;if(action)b.dataset.pkmsvvResumeAction=action;
  b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){const status=box.closest('.pkmsvv-wifi-panel')?.querySelector('[role=status]');if(status)status.textContent=e.message||L('Không ghép nối được','Pairing failed');}finally{b.disabled=false;}};box.append(b);return b;}
 function input(box,label){
  const text=document.createElement('textarea');text.rows=3;text.placeholder=label;text.setAttribute('aria-label',label);box.append(text);
  const file=document.createElement('input');file.type='file';file.accept='.txt,text/plain,image/*';file.setAttribute('aria-label',L('Mở file lời mời hoặc ảnh QR','Open invitation file or QR image'));
  file.onchange=async()=>{
   const selected=file.files?.[0];if(!selected)return;
   try{
    if(selected.size>8*1024*1024)throw Error(L('File quá lớn','File too large'));
    if(selected.type.startsWith('image/')){
     if(typeof BarcodeDetector==='undefined')throw Error(L('Máy này chưa đọc được ảnh QR. Hãy mở file .txt hoặc dán lời mời.','This device cannot read QR images. Open a .txt file or paste the invitation.'));
     const bitmap=await createImageBitmap(selected);let found;try{found=await new BarcodeDetector({formats:['qr_code']}).detect(bitmap);}finally{bitmap.close();}
     if(!found.length)throw Error(L('Không đọc được QR. Thử ảnh rõ hơn hoặc dùng file .txt.','Could not read QR. Try a clearer image or a .txt file.'));text.value=found[0].rawValue;
    }else{if(selected.size>20000)throw Error(L('Lời mời quá dài','Invitation too long'));text.value=await selected.text();}
   }catch(e){box.querySelector('[role=status]').textContent=e.message;}
  };box.append(file);return text;
 }
 function peerIP(box){
  const label=document.createElement('label');label.textContent=L('IP Wi-Fi của máy gửi mã (tùy chọn nếu ghép Android–Web lỗi)','Wi-Fi IP of the device that sent the code (optional if Android–Web pairing fails)');
  const ip=document.createElement('input');ip.type='text';ip.inputMode='decimal';ip.autocomplete='off';ip.placeholder='192.168.1.20';ip.setAttribute('aria-label',label.textContent);ip.style.cssText='display:block;width:100%;box-sizing:border-box;margin:4px 0 8px';
  const advanced=document.createElement('details'),title=document.createElement('summary');
  title.textContent=L('Nâng cao','Advanced');advanced.append(title,label);
  label.append(ip);box.append(advanced);return ip;
 }
 function output(box,text){
  box.querySelector('.pkmsvv-wifi-output')?.remove();const out=document.createElement('div');out.className='pkmsvv-wifi-output';box.append(out);
  const area=document.createElement('textarea');area.readOnly=true;area.rows=3;area.value=text;area.setAttribute('aria-label',L('Lời mời hoặc phản hồi để gửi','Invitation or reply to share'));out.append(area);
  button(out,L('Sao chép','Copy'),async()=>{try{await navigator.clipboard.writeText(text);}catch(_){area.select();if(!document.execCommand('copy'))throw Error(L('Hãy chọn và sao chép đoạn chữ trong ô.','Select and copy the text in the field.'));}});
  button(out,L('Lưu file để chuyển cho bạn','Save file to share'),()=>{
   const url=URL.createObjectURL(new Blob([text],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='pkmsvv-wifi.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  if(text.startsWith('PKMWIFI1.Z.')&&G.LanBus.compatibleCode){button(out,L('Mã tương thích không nén','Uncompressed compatibility code'),async()=>output(box,await G.LanBus.compatibleCode(text)));}
  if(window.PKMSVVQR){
   try{const qr=window.PKMSVVQR.create(text,{errorCorrectionLevel:'L'}),n=qr.modules.size,pad=4,scale=4,cv=document.createElement('canvas');
    cv.width=cv.height=(n+pad*2)*scale;cv.setAttribute('aria-label',L('QR lời mời Wi-Fi','Wi-Fi invitation QR'));const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#000';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.modules.get(y,x))ctx.fillRect((x+pad)*scale,(y+pad)*scale,scale,scale);
    out.append(cv);
   }catch(_){const p=document.createElement('p');p.textContent=L('Lời mời dài: dùng sao chép hoặc file .txt.','Long invitation: copy the text or save a .txt file.');out.append(p);}
  }
 }
 function invite(){
  const p=panel(L('Mời bạn cùng Wi-Fi','Invite a friend over Wi-Fi'));p.status.textContent=L('Mỗi bạn cần một lời mời riêng. Bạn mở lời mời, tạo phản hồi rồi đưa lại cho Host. Không cần Internet.','Each player needs a separate invitation. They create a reply and send it back to the Host. Internet is not required.');
  button(p.box,L('1. Tạo lời mời cho một bạn','1. Create an invitation for one friend'),async()=>output(p.box,await G.LanBus.invitation()));
  const text=input(p.box,L('2. Dán phản hồi từ bạn hoặc mở file/ảnh QR','2. Paste their reply or open a file/QR image'));
  const peer=peerIP(p.box);
  button(p.box,L('3. Nhận phản hồi','3. Accept reply'),async()=>{await G.LanBus.accept(text.value,peer.value);p.status.textContent=L('Đã nhận phản hồi. Chờ bạn bấm “Vào phòng” trên máy của họ.','Reply accepted. Ask your friend to press Join Room on their device.');});
  button(p.box,L('Hủy các lời mời đang chờ','Cancel pending invitations'),()=>{G.LanBus.cancel();p.box.querySelector('.pkmsvv-wifi-output')?.remove();p.status.textContent=L('Đã hủy lời mời chưa dùng. Thành viên đã vào phòng vẫn giữ nguyên.','Unused invitations canceled. Joined players remain in the room.');});
 }
 function join(mode){
  const native=window.Capacitor?.Plugins?.PKMSVVLAN;
  const android=!G.SimplePair?.enabled&&native?.open;
  if(!G.SimplePair?.enabled&&!android)return manualJoin();
  const p=panel(L('Tham gia','Join'));
  if(G.PKMSVVCoop2Internet?.selected==='pair')p.status.textContent=L('Hai máy cùng Wi-Fi. Mã 6 số cần Internet để tra cứu.','Use the same Wi-Fi. Six-digit lookup requires Internet.');
  const field=document.createElement('textarea');field.rows=1;
  field.placeholder=L('Mã phòng hoặc link mời','Room code or invitation link');
  field.setAttribute('aria-label',field.placeholder);field.maxLength=1024;field.className='field';
  if(android||G.SimplePair?.protocol===3){field.placeholder=L('Mã phòng 6 số','6-digit room code');field.setAttribute('aria-label',field.placeholder);field.inputMode='numeric';if(android)field.maxLength=6;}
  p.box.append(field);
  const desktop=window.PKMSVVLANDesktop;
  let selected='',scan;
  if(desktop?.nearby&&G.SimplePair?.protocol!==3){
   const list=document.createElement('div');p.box.append(list);
   scan=desktop.nearby().then(hosts=>{
    if(!p.box.isConnected)return;
    for(const h of hosts){
     const b=button(list,h.name,()=>{
      selected=selected===h.address?'':h.address;
      for(const item of list.children)item.setAttribute('aria-pressed',String(item===b&&!!selected));
      field.focus();
     });
     b.setAttribute('aria-pressed','false');
    }
    if(hosts.length===1){selected=hosts[0].address;list.firstElementChild.setAttribute('aria-pressed','true');list.hidden=true;}
   }).catch(()=>{});
  }
  const go=button(p.box,L('Vào phòng','Join room'),async()=>{
   p.status.textContent=L('Đang kết nối…','Connecting…');
   try{
    let raw=field.value.trim();
    if(android){
     if(!/^[1-9]\d{5}$/.test(raw))throw Error('invalid');
     await native.open({role:'join',mode,code:raw});
     p.status.textContent='';return;
    }
    if(/^[1-9]\d{5}$/.test(raw)&&scan)await scan;
    if(!p.box.isConnected)return;
    if(selected&&/^[1-9]\d{5}$/.test(raw))raw='http://'+selected+'/game/?pkmsvvPair=2&pkmsvvMode='+encodeURIComponent(mode)+'#c2='+raw;
    if(G.SimplePair?.protocol!==3&&window.PKMSVVLANDesktop?.connect&&/^http:\/\//.test(raw)&&new URL(raw).origin!==location.origin){
     const u=new URL(raw);
     if(u.searchParams.get('pkmsvvPair')!=='2'||u.searchParams.get('pkmsvvMode')!==mode||!/^#c2=[1-9]\d{5}$/.test(u.hash))throw Error('version');
     const result=await window.PKMSVVLANDesktop.connect({role:'join',mode,address:raw});
     if(!result?.ok)throw Error('offline');return;
    }
    await G.SimplePair.join(raw,mode,text=>{if(p.box.isConnected)p.status.textContent=text;});
    if(!p.box.isConnected)return;
    p.close();G.LobbyUI.open();
   }catch(e){
    p.status.textContent=e.message==='version'?L('Hai máy cần cập nhật cùng phiên bản.','Update both games to the same version.'):G.SimplePair?.protocol===3&&e.message==='rejected'?L('Chủ phòng đã từ chối yêu cầu.','The host declined your request.'):G.SimplePair?.protocol===3&&e.message==='expired'?L('Mã hoặc yêu cầu đã hết hạn.','The code or request expired.'):G.SimplePair?.protocol===3&&e.message==='missing'?L('Không tìm thấy phòng. Hãy xin chủ phòng mã mới.','Room not found. Ask the host for a new code.'):G.SimplePair?.protocol===3&&e.message==='direct-failed'?L('Không ghép được. Hai máy cần cùng mạng Wi-Fi và cho phép kết nối nội bộ; có thể thử QR/tệp.','Connection failed. Both devices need the same Wi-Fi with local device access; try QR/file pairing.'):L('Không thể kết nối. Kiểm tra mã và chế độ.','Cannot connect. Check your code and mode.');
    if(G.SimplePair?.protocol===3&&['direct-failed','offline','failed','timeout'].includes(e.message))advanced.open=true;
    go.textContent=L('Thử lại','Retry');
   }
  });
  const close=p.box.querySelector('[data-back]');
  close.onclick=()=>{G.SimplePair?.cancel();p.close();};
  field.onkeydown=e=>{if(e.key==='Enter')go.click();};
  const advanced=document.createElement('details'),title=document.createElement('summary');
  title.textContent=L('Nâng cao','Advanced');advanced.append(title);p.box.append(advanced);
  button(advanced,L('Ghép nối ngoại tuyến bằng QR hoặc tệp','Offline pairing by QR or file'),()=>{close.click();manualJoin();});
  field.focus();
  if(!android&&/^#c2=[1-9]\d{5}$/.test(location.hash)){
   field.value=location.hash.slice(4);history.replaceState(null,'',location.pathname+location.search);go.click();
  }
 }
 function manualJoin(){
  const p=panel(L('Vào phòng cùng Wi-Fi','Join a room over Wi-Fi'));p.status.textContent=L('Nhận lời mời của Host bằng file, sao chép hoặc ảnh QR. Hai máy cần cùng Wi-Fi; không cần thuê server.','Receive the Host invitation through a file, text or QR image. Both devices need the same Wi-Fi; no rented server.');
  const text=input(p.box,L('1. Dán lời mời từ Host hoặc mở file/ảnh QR','1. Paste Host invitation or open file/QR image'));
  const peer=peerIP(p.box);
  button(p.box,L('2. Tạo phản hồi gửi lại Host','2. Create reply for Host'),async()=>{output(p.box,await G.LanBus.answer(text.value,peer.value));p.status.textContent=L('Đưa phản hồi này cho Host. Khi Host nhận xong, bấm Vào phòng bên dưới.','Send this reply to the Host. Once accepted, press Join Room below.');});
  button(p.box,L('3. Vào phòng','3. Join Room'),async()=>{
   const id=G.LanBus.pendingRoom;if(!id)throw Error(L('Hãy tạo phản hồi trước','Create a reply first'));p.status.textContent=L('Đang ghép nối với Host…','Pairing with Host…');
   const result=await G.Social.joinRoom(id);if(!result.ok)throw Error(result.error);p.close();G.LobbyUI.open();
  });
  button(p.box,L('Hủy ghép nối để thử lại','Cancel pairing and retry'),()=>{G.LanBus.cancel();p.box.querySelector('.pkmsvv-wifi-output')?.remove();p.status.textContent=L('Đã hủy. Nhận lời mời mới từ Host để thử lại.','Canceled. Get a new Host invitation to retry.');});
 }
 let resumePanel=null,resumeTimer=null;
 function resume(info){
  if(resumePanel)return;
  const p=panel(L('Nối lại trận Co-op','Reconnect to Co-op'),true);
  resumePanel=p;p.box.dataset.pkmsvvResume='1';p.box.parentElement.style.zIndex='2147483000';
  const clock=document.createElement('p');clock.setAttribute('aria-live','polite');p.box.append(clock);
  const update=()=>{
   const remaining=Math.max(0,Math.ceil((info.until-Date.now())/1000));
   clock.textContent=L('Thời gian còn lại: ','Time remaining: ')+remaining+'s';
  };update();resumeTimer=setInterval(update,500);
  p.status.textContent=L('Trận đã tạm dừng. Giữ cả hai máy mở game, trao đổi mã/QR mới để tiếp tục.','Match paused. Keep the game open on both devices and exchange a new code/QR.');
  if(info.host){
   button(p.box,L('1. Tạo mã nối lại','1. Create reconnect code'),async()=>{
    output(p.box,await G.LanBus.repairOffer());p.status.textContent=L('Gửi mã này cho đồng đội.','Send this code to your teammate.');
   },'offer');
   const reply=input(p.box,L('2. Dán phản hồi của đồng đội','2. Paste teammate reply'));
   button(p.box,L('3. Xác nhận và tiếp tục','3. Accept and resume'),async()=>{
    await G.LanBus.repairAccept(reply.value);p.status.textContent=L('Đang đồng bộ trận…','Synchronizing match…');
   },'accept');
  }else{
   const offer=input(p.box,L('1. Dán mã nối lại từ Host','1. Paste Host reconnect code'));
   button(p.box,L('2. Tạo phản hồi','2. Create reply'),async()=>{
    output(p.box,await G.LanBus.repairAnswer(offer.value));p.status.textContent=L('Gửi phản hồi cho Host. Trận sẽ tự tiếp tục sau khi đồng bộ.','Send the reply to Host. The match resumes after synchronization.');
   },'answer');
  }
  button(p.box,L('Dừng nối lại','Cancel reconnect'),()=>G.LanBus.abortResume(),'cancel');
 }
 if(window.PKMSVV_WIFI)G.LanBus.on(m=>{
  if(m.t==='resume-needed')resume(m);
  if(m.t==='resume-ended'||m.t==='room-closed'||m.t==='disconnected'){
   clearInterval(resumeTimer);resumeTimer=null;resumePanel?.close();resumePanel=null;
  }
 });
 window.PKMSVVWifiUI={invite,join};
})();
