/* PKMSVV: explicit offline JSON backup + restore for PC, Android and Switch.
 * A backup is outside private app storage only after the user SAVES / SHARES it.
 * No automatic cloud sync, no remote account, no hidden network upload.
 */
G.PKMSVVSaveUI=(()=>{
 const MAX_BYTES=10*1024*1024;
 // Add-on screens select a complete localized sentence; avoid fragment
 // translation across <b> elements and no English fallback in Vietnamese.
 const L=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n&&G.I18n.lang==='vi'?vi:en));
 const errorText=e=>(G.I18n&&G.I18n.t?G.I18n.t(e.message):e.message);
 const getKey=()=>{try{const k=JSON.parse(localStorage.getItem('ps.session'));return typeof k==='string'&&/^[a-z0-9_ñáéíóú-]{2,48}$/i.test(k)?k:null;}catch{return null;}};
 const backup=()=>{
   if(!G.DB.save||G.DB.guest)throw Error('Không có hồ sơ lưu offline đang hoạt động.');
   if(!G.DB.commit(true))throw Error('Không thể lưu tiến trình hiện tại.');
   const saved=JSON.parse(JSON.stringify(G.DB.save));
   return JSON.stringify({format:'PKMSVV_SAVE',version:1,createdAt:new Date().toISOString(),source:'Votri Valley',save:saved},null,2);
 };
 async function shareAndroid(text,filename){
   const C=window.Capacitor;
   const fs=C&&C.Plugins&&C.Plugins.Filesystem,share=C&&C.Plugins&&C.Plugins.Share;
   if(!fs||!share)return false;
   await fs.writeFile({path:filename,data:text,encoding:'utf8',directory:'CACHE'});
   const r=await fs.getUri({path:filename,directory:'CACHE'});
   await share.share({title:'Pokemon Chuyển sinh — Save Backup',url:r.uri,dialogTitle:L('Lưu bản sao ở Downloads, Google Drive hoặc gửi sang thiết bị khác','Save a copy to Downloads, Google Drive, or another device')});
   return true;
 }
 function download(text,filename){
   const blob=new Blob([text],{type:'application/json;charset=utf-8'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),120000);
 }
 function validate(text){
   if(typeof text!=='string'||text.length>MAX_BYTES)throw Error('File save quá lớn hoặc không hợp lệ (tối đa 10 MB).');
   const b=JSON.parse(text.replace(/^\uFEFF/,''));
   // Previous Guardian exports wrapped the stored JSON string in a local snapshot.
   if(b?.source==='pkmsvv-local'&&b.profile==='pkmsvv_offline'&&!('format' in b)&&!('version' in b)&&typeof b.save==='string'){
     b.save=JSON.parse(b.save);b.format='PKMSVV_SAVE';b.version=1;
   }
   const s=b&&b.save;
   if(!b||b.format!=='PKMSVV_SAVE'||b.version!==1||!s||typeof s!=='object'||Array.isArray(s))throw Error('Đây không phải file sao lưu Pokemon Chuyển sinh.');
   if(!s.owned||typeof s.owned!=='object'||!s.stats||typeof s.stats!=='object'||!s.pupg||typeof s.pupg!=='object'||!Number.isFinite(+s.coins))throw Error('File save thiếu dữ liệu hoặc bị hỏng.');
   // Keep only JSON data. No eval, HTML injection, external URL, or code import.
   return JSON.parse(JSON.stringify(s));
 }

 const count=v=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).length:0;
 const sum=v=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.values(v).reduce((n,x)=>n+(Number.isFinite(Number(x))?Math.max(0,Number(x)):0),0):0;
 function reviewSummary(current,incoming){
  const g=window.PKMSVVSaveGuardian;
  if(g?.compare)return g.compare(JSON.stringify(current),JSON.stringify(incoming));
  // Native builds without the browser guardian still show a full preview.
  const fields=[
   ['Pokémon',count(current.owned),count(incoming.owned)],
   ['Shiny',count(current.shiny),count(incoming.shiny)],
   ['Mega Stone',count(current.megaStones),count(incoming.megaStones)],
   ['Ấn Chứng',count(current.arenas?.pkmChampion?.seals),count(incoming.arenas?.pkmChampion?.seals)]
  ];
  const flags=[...new Set([...Object.keys(current),...Object.keys(incoming)]
   .filter(k=>/^pkmsvvChapter\d+(?:Seen|Done|Unlocked|Completed|Cleared)$/.test(k)))];
  const permanent=fields.filter(([,a,b])=>a!==b).map(([name,before,after])=>
   ({name,before,after,change:after<before?'loss':'gain'}));
  const chapters={lost:flags.filter(k=>current[k]===true&&incoming[k]!==true),
   gained:flags.filter(k=>current[k]!==true&&incoming[k]===true)};
  for(const name of chapters.lost)permanent.push({name,before:1,after:0,change:'loss'});
  for(const name of chapters.gained)permanent.push({name,before:0,after:1,change:'gain'});
  const balanceData=[
   ['PokéCoins',Number(current.coins)||0,Number(incoming.coins)||0],
   ['Vé x1',Number(current.tickets?.t1)||0,Number(incoming.tickets?.t1)||0],
   ['Vé x10',Number(current.tickets?.t10)||0,Number(incoming.tickets?.t10)||0],
   ['Berry',sum(current.pkmsvvBerry?.bag),sum(incoming.pkmsvvBerry?.bag)],
   ['Mega Stone',sum(current.megaStones),sum(incoming.megaStones)],
   ['Điểm Arena',Number(current.arenaGacha?.points)||0,Number(incoming.arenaGacha?.points)||0]
  ];
  const balances=balanceData.filter(([,a,b])=>a!==b).map(([name,before,after])=>
   ({name,before,after,delta:after-before}));
  return {compatible:true,permanent,chapters,balances,
   risk:permanent.some(x=>x.change==='loss'),warnings:[]};
 }
 function reviewRestore(current,incoming,{replaceProfile=false,revised=false}={}){
  const summary=reviewSummary(current,incoming);
  return new Promise(resolve=>{
   const modal=document.createElement('section');
   modal.id='pkmsvv-save-restore-preview';
   modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
   modal.setAttribute('aria-label',L('So sánh save trước khi khôi phục','Compare saves before restoring'));
   Object.assign(modal.style,{position:'fixed',inset:'0',zIndex:'2147483000',
    background:'rgba(3,12,23,.85)',display:'flex',alignItems:'center',
    justifyContent:'center',padding:'15px',overflow:'auto'});
   const card=document.createElement('div');
   Object.assign(card.style,{width:'min(630px,100%)',maxHeight:'90vh',
    overflow:'auto',background:'#102a3c',border:'2px solid #7ed0c2',
    borderRadius:'13px',padding:'19px',color:'#f4f7f8',
    fontFamily:'inherit',boxSizing:'border-box'});
   const title=document.createElement('h2');
   title.textContent=L('So sánh save trước khi khôi phục','Compare saves before restoring');
   card.append(title);
   const caption=document.createElement('p');
   caption.textContent=L('Trái: đang chơi · Phải: file nhập. Số lượng vật phẩm không quyết định save nào mới hơn.',
    'Left: current · Right: imported. Item quantities do not indicate which save is newer.');
   card.append(caption);
   if(revised){const note=document.createElement('p');note.style.color='#ffe0aa';note.textContent=L('Save hiện tại vừa thay đổi. Hãy xem lại bảng so sánh mới rồi xác nhận.','Your current save changed. Review the updated comparison before confirming.');card.append(note);}
   const giftNote=document.createElement('p');giftNote.className='note';
   giftNote.textContent=replaceProfile?L('Hai hồ sơ khác nhau. File nhập sẽ THAY THẾ toàn bộ save đang chơi, không trộn Pokémon, tiền hay lịch sử quà. Save đang chơi được giữ riêng ở “Tải save trước khi nhập”.','Different profiles. Import REPLACES the current save in full, without merging Pokemon, currency or reward receipts. The current save is archived under “Download pre-import save”.'):L('Khi nhập save cũ cùng hồ sơ, lịch sử nhận thưởng được bảo lưu. Không cộng lại phần thưởng.','Compatible same-profile restores retain existing reward history without re-awarding rewards.');
   if(replaceProfile)giftNote.style.color='#ffe0aa';card.append(giftNote);
   const section=(name,data)=>{
    const h=document.createElement('h3');h.textContent=name;card.append(h);
    if(!data.length){const empty=document.createElement('p');empty.textContent=L('Không thay đổi','No changes');card.append(empty);}
    for(const row of data.slice(0,35)){
     const p=document.createElement('p');p.style.margin='5px 0';
     p.textContent=row.name+': '+row.before+' → '+row.after;
     if(row.change==='loss')p.style.color='#ffb6ac';
     card.append(p);
    }
   };
   section(L('Tiến trình & cờ chương','Progress & chapter flags'),summary.permanent||[]);
   section(L('Vật phẩm và số dư (chỉ cảnh báo)','Inventory and balances (informational only)'),summary.balances||[]);
   if(summary.risk){
    const warn=document.createElement('p');
    warn.style.color='#ffb6ac';
    warn.textContent=L('⚠ Bản nhập có thể làm mất tiến trình đã mở. Hãy kiểm tra kỹ trước khi thay thế.',
     '⚠ This import may remove unlocked progress. Review carefully before replacing.');
    card.append(warn);
   }
   const buttons=document.createElement('div');
   Object.assign(buttons.style,{display:'flex',gap:'10px',justifyContent:'flex-end',flexWrap:'wrap',marginTop:'20px'});
   const cancel=document.createElement('button');cancel.className='btn';
   cancel.textContent=L('Hủy','Cancel');cancel.setAttribute('data-back','');
   const approve=document.createElement('button');approve.className='btn gold';
   approve.textContent=replaceProfile?L('Thay thế toàn bộ save','Replace entire save'):L('Khôi phục file đã chọn','Restore selected file');
   const finish=approved=>{modal.remove();resolve(approved);};
   cancel.onclick=()=>finish(false);approve.onclick=()=>finish(true);
   buttons.append(cancel,approve);card.append(buttons);modal.append(card);
   document.body.append(modal);cancel.focus?.();
  });
 }
 function prepareImportedSave(s,current){
   const guardian=window.PKMSVVSaveGuardian;
   if(guardian?.validImportReceipts&&!guardian.validImportReceipts(s))throw Error(L('File nhập có biên nhận thưởng không hợp lệ.','The imported save has invalid reward receipts.'));
   if(guardian?.independentProfile?.(s,current))return s;
   const policy=G.PKMSVVGiftcode;
   if(!policy)return s;
   const prepared=policy.prepareRestore?.(s,current)??(policy.retains(s,current)?s:null);
   if(!prepared)throw Error(L('Lịch sử Giftcode hoặc mã hồ sơ xung đột. Hãy dùng đúng hồ sơ hoặc một hồ sơ chơi mới riêng biệt; không xóa save hiện tại.','Gift receipts or profile ID conflict. Use the matching profile or a separate fresh profile; do not delete your current save.'));
   return prepared;
 }
 function restore(s,{expected,replaceProfile=false}={}){
   const key=getKey();
   if(!key||!G.DB.save||G.DB.guest)throw Error('Hãy mở hồ sơ chơi offline trước khi nhập save.');
   const path='ps.save.'+key,old=localStorage.getItem(path);
   const guardian=window.PKMSVVSaveGuardian;
   if(expected!==undefined&&old!==expected)throw Error(L('Save vừa thay đổi. Hãy chọn lại file và xác nhận lại.','The current save changed. Select the file and confirm again.'));
   if(guardian?.independentProfile?.(s,G.DB.save)){
    if(!replaceProfile||expected===undefined||key!==guardian.currentProfile)throw Error(L('Cần xác nhận thay thế toàn bộ hồ sơ.','Confirm full profile replacement.'));
    const done=guardian.replaceImportedProfile(JSON.stringify(s),expected,true);
    if(!done?.ok){
     const messages={changed:['Save vừa thay đổi. Hãy thử nhập lại.','Current save changed. Retry import.'],
      'stale-profile':['Máy này có biên nhận mới hơn của chính hồ sơ nhập. Hãy dùng bản sao lưu mới nhất của hồ sơ đó.','This device has newer receipts for the imported profile. Use its latest backup.'],
      storage:['Không đủ bộ nhớ để giữ bản sao an toàn. Hãy xuất save ra ngoài game trước và giải phóng bộ nhớ không liên quan đến game.','Cannot preserve safe backup. Export your save and free unrelated storage.'],
      rollback:['Lỗi ghi bộ nhớ. Đừng thoát game; hãy xuất save đang chơi trước khi thử lại.','Storage write failed. Keep the game open and export your current save.']};
     throw Error(L(...(messages[done?.reason]||['Không thể thay thế hồ sơ an toàn.','Unable to replace profile safely.'])));
    }
    location.reload();return;
   }
   if(G.PKMSVVLegendaryRaidRewardsQA?.coinRetains&&!G.PKMSVVLegendaryRaidRewardsQA.coinRetains(s,G.DB.save))throw Error(L('Save nhập thiếu lịch sử thưởng Raid.','Imported save lacks Raid reward receipts.'));
   s=prepareImportedSave(s,G.DB.save);
   if(guardian?.importReceiptsRetain&&!guardian.importReceiptsRetain(s,G.DB.save))throw Error(L('Bản sao cùng hồ sơ thiếu biên nhận thưởng đã có. Hãy dùng bản sao mới hơn.','Same-profile backup omits existing reward receipts. Use a newer backup.'));
   // Recheck the actual stored receipts as well as in-memory state; a
   // second window must not erase a claim made after the preview opened.
   if(old){
    const persisted=JSON.parse(old);
    if(G.PKMSVVGiftcode&&!G.PKMSVVGiftcode.retains(s,persisted))throw Error(L('Save trên máy đã thay đổi. Hãy tải lại game và thử nhập lại.','Local save has changed. Reload and retry the import.'));
    if(G.PKMSVVLegendaryRaidRewardsQA?.coinRetains&&!G.PKMSVVLegendaryRaidRewardsQA.coinRetains(s,persisted))throw Error(L('Save nhập thiếu lịch sử thưởng Raid.','Imported save lacks Raid reward receipts.'));
   }
   const accounts=localStorage.getItem('ps.accounts');
   if(!accounts)throw Error('Không tìm thấy hồ sơ lưu trên máy này.');
   const token=guardian?.beginTransaction?.('import')||null;
   if(guardian?.beginTransaction&&!token)throw Error('Một giao dịch lưu khác đang thực hiện.');
   try{
    if(old){
     // Preserve previous import backup as a second generation.
     const history=localStorage.getItem('pkmsvv.preimport.'+key);
     if(history)localStorage.setItem('pkmsvv.preimport.previous.'+key,history);
     localStorage.setItem('pkmsvv.preimport.'+key,old);
    }
    localStorage.setItem(path,JSON.stringify(s));
    if(localStorage.getItem(path)!==JSON.stringify(s))throw Error('Ghi save khôi phục thất bại.');
    guardian?.endTransaction?.(token,true);
    // Never claim an import succeeded if the browser rejected the write.
    location.reload();
   }catch(e){
    try{if(old!==null)localStorage.setItem(path,old);}catch(_){}
    guardian?.endTransaction?.(token,false);
    throw e;
   }
 }

 function mountGuardianDetails(wrap,msg){
  const guardian=window.PKMSVVSaveGuardian;
  if(!guardian||guardian.currentProfile!==getKey())return;
  const history=document.createElement('details');
  history.className='pkmsvv-guardian-history';
  const title=document.createElement('summary');
  title.textContent=L('Lịch sử thay đổi Save (máy này)','Local save transaction history');
  const list=document.createElement('div');
  history.append(title,list);wrap.append(history);
  history.addEventListener('toggle',()=>{
   if(!history.open)return;
   list.replaceChildren();
   const rows=guardian.journal?.()||[];
   if(!rows.length){list.textContent=L('Chưa có giao dịch được ghi nhận.','No recorded transactions yet.');return;}
   for(const row of rows.slice(-30).reverse()){
    const p=document.createElement('p');p.style.margin='7px 0';p.style.fontSize='12px';
    const time=Number.isFinite(row.at)?new Date(row.at).toLocaleString():''; 
    const delta=(row.balances||[]).slice(0,5).map(x=>x.name+' '+(x.delta>0?'+':'')+x.delta).join(' · ');
    const protectedChanges=(row.permanent||[]).filter(x=>x.change==='loss').length;
    p.textContent=time+' · '+String(row.type||'save').slice(0,48)+
     (delta?' · '+delta:'')+
     (protectedChanges?' · '+L('⚠ Tiến trình giảm: ','⚠ Progress loss: ')+protectedChanges:'');
    list.append(p);
   }
  });
  const recovery=document.createElement('details');
  recovery.className='pkmsvv-guardian-recovery';
  const summary=document.createElement('summary');
  summary.textContent=L('Hai bản Save dự phòng','Two local fallback saves');
  recovery.append(summary);
  for(const [slot,label] of [['latest',L('Bản gần nhất','Latest')],
    ['previous',L('Bản trước','Previous')]]){
   const button=document.createElement('button');button.type='button';button.className='btn small';
   button.style.margin='6px 7px 4px 0';button.textContent=label;
   button.onclick=async()=>{
    try{
     const choice=guardian.previewRecovery?.().find(x=>x.slot===slot);
     if(!choice?.available)throw Error(L('Bản này không có dữ liệu hợp lệ.','This backup is missing or invalid.'));
     const key='pkmsvv.safe.v1.'+guardian.currentProfile+'.'+slot;
     const text=localStorage.getItem(key);
     if(!text||!guardian.good(text))throw Error(L('Không đọc được bản sao lưu.','Unable to read backup.'));
     const target=JSON.parse(text);
     if(!await reviewRestore(G.DB.save,target))return;
     const done=guardian.restoreSnapshot(slot,true);
     if(!done?.ok)throw Error(done?.reason||L('Không thể khôi phục.','Restore failed.'));
     location.reload();
    }catch(e){msg.textContent=L('Không thể khôi phục bản dự phòng: ','Could not restore fallback: ')+errorText(e);}
   };
   recovery.append(button);
  }
  wrap.append(recovery);
  for(const [suffix,label] of [['',L('Tải save trước khi nhập','Download pre-import save')],['previous.',L('Tải save trước khi nhập (bản cũ hơn)','Download older pre-import save')]]){
   const raw=localStorage.getItem('pkmsvv.preimport.'+suffix+getKey());
   if(!raw||!guardian.good(raw))continue;
   const button=document.createElement('button');button.type='button';button.className='btn small';button.textContent=label;button.style.margin='6px 7px 4px 0';
   button.onclick=async()=>{try{
    const envelope=JSON.stringify({format:'PKMSVV_SAVE',version:1,createdAt:new Date().toISOString(),source:'Votri Valley',save:JSON.parse(raw)},null,2);
    const filename='PokemonChuyenSinh-Save-TruocKhiNhap-'+(suffix?'cu-hon-':'')+new Date().toISOString().slice(0,10)+'.json';
    if(window.Capacitor?.isNativePlatform?.()&&await shareAndroid(envelope,filename))return;
    download(envelope,filename);
   }catch(e){msg.textContent=L('Không thể xuất bản dự phòng: ','Archive export failed: ')+errorText(e);}};
   wrap.append(button);
  }
 }
 function mount(box,prefix='pkmsvv-save'){
   if(!box||box.querySelector('.pkm-backup'))return;
   const wrap=document.createElement('div');wrap.className='pkm-backup';wrap.setAttribute('translate','no');
   wrap.innerHTML='<h3>'+L('💾 DỮ LIỆU TRÒ CHƠI','💾 GAME DATA')+'</h3>'+
     '<p>'+L(
       'Gỡ ứng dụng Android sẽ xóa save trong bộ nhớ ứng dụng. Hãy <b>xuất file</b> và lưu ngoài app trước khi gỡ/cập nhật.',
       'Uninstalling the Android app deletes its stored save. <b>Export a backup</b> to a location outside the app before uninstalling or updating.'
     )+'</p>'+
     '<div class="row wrap" style="gap:8px"><button class="btn gold" id="'+prefix+'-export">'+L('Sao lưu Save (.json)','Export Save (.json)')+'</button>'+
     '<button class="btn" id="'+prefix+'-import">'+L('Khôi phục Save','Restore Save')+'</button></div>'+
     '<input id="'+prefix+'-file" type="file" accept=".json,application/json,application/octet-stream,text/plain,text/json" style="display:none">'+
     '<p class="note" id="'+prefix+'-msg">'+L(
       'File sao lưu gồm Pokémon, Shiny, PokéCoins, nâng cấp, nhiệm vụ và Dấu Ấn. Chỉ lưu vào nơi bạn tin cậy.',
       'Backup includes Pokémon, Shiny forms, PokéCoins, upgrades, missions and Pokédex Stamps. Only store it somewhere you trust.'
     )+'</p>';
   box.appendChild(wrap);
   const msg=wrap.querySelector('#'+prefix+'-msg'),file=wrap.querySelector('#'+prefix+'-file');
   mountGuardianDetails(wrap,msg);
   wrap.querySelector('#'+prefix+'-export').onclick=async()=>{
     try{
       const data=backup(),filename='PokemonChuyenSinh-Save-'+new Date().toISOString().slice(0,10)+'.json';
       if(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()){
         if(await shareAndroid(data,filename)){msg.textContent=L('Đã mở trình chia sẻ. Hãy chọn Drive, Downloads hoặc nơi lưu BÊN NGOÀI ứng dụng.','Sharing is open. Choose Drive, Downloads or another location OUTSIDE the app.');return;}
       }
       download(data,filename);
       msg.textContent=L('Đã yêu cầu tải file save. Hãy kiểm tra Downloads; đảm bảo file nằm ngoài thư mục của game.','Save download requested. Check Downloads and make sure the file is outside the game folder.');
     }catch(e){msg.textContent=L('Không thể sao lưu: ','Backup failed: ')+errorText(e);}
   };
   wrap.querySelector('#'+prefix+'-import').onclick=()=>file.click();
   file.onchange=async()=>{
     try{
       if(!file.files||!file.files[0])return;
       const selected=file.files[0];
       if(selected.size>MAX_BYTES)throw Error('File quá lớn (tối đa 10 MB).');
       // Older Android WebViews can lack Blob.text(). Validate the envelope regardless of MIME.
       const f=typeof selected.text==='function'?selected:{text:()=>new Promise((resolve,reject)=>{
         const reader=new FileReader();
         reader.onload=()=>resolve(reader.result);
         reader.onerror=reader.onabort=()=>reject(Error(L('Không đọc được file. Hãy lưu vào Tải xuống rồi chọn lại.','Save the file in Downloads and try again.')));
         reader.readAsText(selected,'UTF-8');
       })};
       const incoming=validate(await f.text()),key=getKey();
       if(!key||!G.DB.save||G.DB.guest)throw Error(L('Hãy mở hồ sơ chơi offline trước khi nhập save.','Open your offline profile before importing.'));
       // Persist legitimate pending menu migrations before taking the preview.
       // Native DB's stale-tab guard must still reject another window's write.
       if(await G.DB.commit(true)!==true)throw Error(L('Không lưu được save hiện tại. Hãy xuất bản sao và tải lại game trước khi nhập.','Cannot save the current profile. Export a backup and reload before importing.'));
       const guardian=window.PKMSVVSaveGuardian;
       let revised=false;
       for(;;){
        if(getKey()!==key)throw Error(L('Hồ sơ đang chơi đã đổi.','Active profile changed.'));
        const expected=localStorage.getItem('ps.save.'+key);
        if(!expected)throw Error(L('Không tìm thấy save hiện tại.','Current save missing.'));
        const current=JSON.parse(expected),save=prepareImportedSave(incoming,current);
        const replaceProfile=guardian?.independentProfile?.(save,current)===true;
        if(!await reviewRestore(current,save,{replaceProfile,revised}))return;
        if(getKey()!==key)throw Error(L('Hồ sơ đang chơi đã đổi.','Active profile changed.'));
        const actual=localStorage.getItem('ps.save.'+key);
        if(actual!==expected&&guardian?.sameImportState?.(actual,expected)!==true){revised=true;continue;}
        // A timestamp-only change is not a progress change. Use the exact
        // latest stored bytes for the guarded write, not the stale preview.
        restore(save,{expected:actual,replaceProfile});break;
       }
     }catch(e){msg.textContent=L('Không thể khôi phục: ','Restore failed: ')+errorText(e);}
     finally{file.value='';}
   };
 }
 let quick=null,giftQuick=null;
 function closeGift(){if(!giftQuick)return;giftQuick.remove();giftQuick=null;G.PKMSVVModalNavQA?.invalidate?.();}
 function openGift(){
   if(giftQuick?.isConnected){giftQuick.querySelector('[data-giftcode-input]')?.focus?.({preventScroll:true});return;}
   if(!G.DB.save||G.DB.guest)return;
   closeQuick();
   const modal=document.createElement('section');modal.id='scr-pkmsvv-giftcode';modal.className='scr dim pkmsvv-quick';modal.setAttribute('translate','no');modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Giftcode');
   modal.innerHTML='<div class="box pkmsvv-quick-box"><div class="row between"><h2>🎁 Giftcode</h2><button class="btn small ghost" id="pkmsvv-giftcode-close" type="button" data-back>'+L('✕ Đóng','✕ Close')+'</button></div><div class="pkmsvv-quick-content"></div></div>';
   document.body.appendChild(modal);giftQuick=modal;
   modal.querySelector('#pkmsvv-giftcode-close').onclick=closeGift;
   modal.onclick=e=>{if(e.target===modal)closeGift();};
   G.PKMSVVGiftcode?.mount(modal.querySelector('.pkmsvv-quick-content'));
   G.PKMSVVModalNavQA?.invalidate?.();
   modal.querySelector('[data-giftcode-input]')?.focus?.({preventScroll:true});
 }
 function isOpen(){return !!quick && quick.isConnected;}
 function closeQuick(){ if(!quick)return;quick.remove();quick=null; }
 function openQuick(){
   if(isOpen()){closeQuick();return;}
   closeGift();
   if(!G.DB.save||G.DB.guest){G.UI.toast(L('Hãy mở hồ sơ chơi đã lưu trước khi sao lưu.','Open your saved profile before backing up.'));return;}
   const modal=document.createElement('section');
   modal.id='scr-pkmsvv-save-quick';
   modal.className='scr dim pkmsvv-quick';modal.setAttribute('translate','no');
   modal.innerHTML='<div class="box pkmsvv-quick-box">'+
     '<div class="row between"><h2>'+L('💾 SAO LƯU & KHÔI PHỤC','💾 BACKUP & RESTORE')+'</h2>'+
     '<button class="btn small ghost" id="pkmsvv-quick-close" type="button">'+L('✕ Đóng','✕ Close')+'</button></div>'+
     '<div class="pkmsvv-quick-content"></div></div>';
   document.body.appendChild(modal);quick=modal;
   modal.querySelector('#pkmsvv-quick-close').onclick=closeQuick;
   modal.onclick=e=>{if(e.target===modal)closeQuick();};
   mount(modal.querySelector('.pkmsvv-quick-content'),'pkmsvv-quick');
   if(G.Pad&&G.Pad.focusFirst)G.Pad.focusFirst();
 }
 function initQuick(){
   const button=document.getElementById('btn-backup');if(!button)return;
   button.innerHTML=G.Icons.html('save',20);
   button.title=L('Sao lưu / Khôi phục Save','Back up / Restore Save');
   button.setAttribute('aria-label',L('Sao lưu hoặc khôi phục Save','Back up or restore save'));
   button.setAttribute('translate','no');
   button.onclick=openQuick;
   const menu=document.querySelector('#scr-menu .menu-left');
   if(menu&&!document.getElementById('btn-giftcode')){
    const gift=document.createElement('button');gift.type='button';gift.id='btn-giftcode';gift.className='btn small';gift.textContent='Giftcode';gift.setAttribute('translate','no');
    gift.onclick=openGift;menu.append(gift);
    G.PKMSVVModalNavQA?.invalidate?.();
   }
   G.PKMSVVGiftcode?.offerUpdate?.();
 }
 return {mount,backup,validate,prepareImportedSave,restore,reviewSummary,reviewRestore,initQuick,openQuick,closeQuick,isOpen,openGift,closeGift};
})();