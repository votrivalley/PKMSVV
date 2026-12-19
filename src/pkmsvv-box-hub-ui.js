/* PokéBox Hub — one screen for owned individual Pokémon, items/TM, Rank and Team 6.
 * Read-only Pokédex is separate and shows species/evolution routes only.
 * Injected ONLY into isolated Web/PC/Android QA; no production menu edits.
 */
(function(){
 'use strict';
 if(typeof window==='undefined'||!window.G?.PKMSVVBox||!G.PKMSVVBoxHub)return;
 const Hub=G.PKMSVVBoxHub,Box=G.PKMSVVBox,Rank=()=>G.PKMSVVRankUI;
 const doc=document,$=id=>doc.getElementById(id);
 const L=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 const natVi={hardy:'Chăm chỉ',bold:'Táo bạo',modest:'Khiêm tốn',calm:'Điềm tĩnh',
  timid:'Nhút nhát',lonely:'Cô độc',docile:'Ngoan ngoãn',mild:'Dịu dàng',
  gentle:'Hiền hòa',hasty:'Vội vàng',adamant:'Kiên định',impish:'Tinh nghịch',
  bashful:'Rụt rè',careful:'Thận trọng',rash:'Liều lĩnh',jolly:'Vui vẻ',
  naughty:'Nghịch ngợm',lax:'Thoải mái',quirky:'Kỳ quặc',naive:'Ngây thơ',
  brave:'Dũng cảm',relaxed:'Thư thái',quiet:'Trầm lặng',sassy:'Bướng bỉnh',serious:'Nghiêm túc'};
 const typeVi={fire:'Lửa',water:'Nước',grass:'Cỏ',electric:'Điện',flying:'Bay',
  bug:'Bọ',steel:'Thép',poison:'Độc',psychic:'Siêu linh',fighting:'Giác đấu',
  dark:'Bóng tối',ghost:'Ma',rock:'Đá',ground:'Đất',dragon:'Rồng',ice:'Băng',
  fairy:'Tiên',normal:'Thường'};
 const monName=dex=>{const name=G.DEX_BY?.[dex]?.name||('#'+dex);return !['vi','en'].includes(G.I18n?.lang)&&G.T?G.T(name):name;};
 const englishLabel=value=>String(value).charAt(0).toUpperCase()+String(value).slice(1);
 const typeName=t=>L(typeVi[t]||String(t),englishLabel(t));
 const natureName=id=>L(natVi[id]||String(id),englishLabel(id));
 const branchName=id=>id==='offense'?L('Tấn công','Offense'):id==='defense'?L('Phòng thủ','Defense'):typeName(id);
 const abilityName=id=>G.Mons?.abilityName?.(id)||G.ABIL?.[id]?.[1]||L('Không có','None');
 // Existing in-game AbilityText has localized descriptions of the ACTUAL
 // PokéSurvivor mechanics (Blaze low HP, Compound Eyes critical +6%, etc).
 // G.ABIL arrays contain language NAMES [es,en,fr,...], NOT descriptions.
 function abilityBenefit(id,dex,formMon){
  const mon=formMon||G.DEX_BY?.[Number(dex)]||{types:['normal']};
  const english=G.I18n?.lang==='en';
  try{
   const fx=G.AbilityFX?.of?.(id,mon);
   const text=G.PKMSVVAbilityText?.display?.(id,mon,fx)??G.PKMSVVAbilityText?.summary?.(id,mon,fx,english);
   if(typeof text==='string'&&text.trim())return text;
  }catch(_){/* missing optional AbilityFX must not crash the Box */ }
  const by=G.PKMSVVAbilityText?.BY?.[id];
  if(Array.isArray(by)&&by[english?1:0])return L(String(by[0]),String(by[1]));
  return L('Chưa có mô tả hiệu ứng chính xác trong phiên bản này.',
   'No verified effect description in this version.');
 }
 const currentSave=()=>G.DB?.save;
 let rankBusy=false,feedback=null;
 let boxPane=null,dexPane=null,upgradePane=null,focused=null,infoDex=1,dexShinyView=false,query='',onlyFavorites=false,onlyShiny=false,
  onlyRankReady=false,boxGen=0,boxSort='dex',view='info',page=0,dexQuery='',dexPage=0,
  dexGen=0,dexRarity=0,dexStatus='all',dexType='',dexSort='num',dexFavorites=false;
 const PAGE=30,DEX_PAGE=35;
 // UI preferences only, separate from the save, ownership and ready team.
 // Scope by the existing local profile; guests/unknown profiles use only
 // an in-memory snapshot of their actual save object.
 const BOX_SORTS=['dex','name','rank','copies','rarity','new','favorite'];
 const BOX_SCROLL=['.pkmbx-hub-panel','.pkmbx-hub-left','.pkmbx-box-sidebar','.pkmbx-box-frame','#pkmbx-grid','#pkmbx-profile'];
 let boxViewKey=null,boxViewSave=null,boxViewMemory=null,boxScroll={},boxFilterOpen=false;
 let detailView=false,detailOrigin=null,dexListScroll=0;
 // Native Android keeps its landscape policy outside this menu. Browser
 // fullscreen can release its orientation lock here on supported devices.
 let orientationQueue=Promise.resolve(),webOrientationReleased=false;
 function pokemonOrientation(open){
  const cap=window.Capacitor,plugin=cap?.Plugins?.PKMSVVScreen;
  if(cap?.isNativePlatform?.()&&cap.getPlatform?.()==='android'){
   orientationQueue=orientationQueue.catch(()=>{}).then(()=>plugin?.pokemonOrientation?.({allowPortrait:open})).catch(()=>{});
   return;
  }
  if(!window.matchMedia?.('(pointer:coarse)').matches)return;
  const orientation=window.screen?.orientation;
  if(open&&document.fullscreenElement&&orientation?.unlock){
   try{orientation.unlock();webOrientationReleased=true;}catch(_){}
  }else if(!open&&webOrientationReleased){
   webOrientationReleased=false;
   if(document.fullscreenElement&&orientation?.lock)Promise.resolve(orientation.lock('landscape')).catch(()=>{});
  }
 }
 function detailBackLabel(tab){
  return L('❮ Về ','❮ Back to ')+(tab==='dex'?'Pokédex':'PokéBox');
 }
 function detailBackMarkup(tab){
  return '<button type="button" class="btn small pkmbx-detail-back" data-pokemon-detail-back="'+tab+'" hidden>'+detailBackLabel(tab)+'</button>';
 }
 function syncDetailLayout(){
  if(!boxPane?.isConnected)return;
  const tab=currentTab(),box=tab==='box'&&detailView,dex=tab==='dex'&&detailView;
  boxPane.dataset.pkmbxScreen=box||dex?'detail':'list';
  boxPane.querySelector('.pkmbx-hub-left').hidden=box;
  boxPane.querySelector('#pkmbx-profile').hidden=!box;
  if(dexPane?.isConnected){
   dexPane.querySelector('.pkmbx-dex-results').hidden=dex;
   dexPane.querySelector('#pkmbx-dex-details').hidden=!dex;
  }
  const origin=detailOrigin||tab;
  for(const b of boxPane.querySelectorAll('[data-pokemon-detail-back]')){
   b.hidden=!(detailView&&b.dataset.pokemonDetailBack===tab);
   b.textContent=detailBackLabel(origin);
   b.dataset.returnTab=origin;
  }
  // A detail owns its navigation. Do not leave an invisible tab/close
  // focus target behind for keyboard, controller or assistive technology.
  for(const el of boxPane.querySelectorAll('.pkmbx-head > .pkmbx-pc-tabs,.pkmbx-head > h2,.pkmbx-head > button[id$="-close"]'))
   el.hidden=detailView&&el.closest('.pkmbx-upgrade-panel')===null;
 }
 function rememberList(){
  if(currentTab()==='box')captureBoxView();
  else if(currentTab()==='dex'&&!detailView)dexListScroll=dexPane.querySelector('#pkmbx-dex-list').scrollTop;
 }
 function showDetail(){
  if(!boxPane?.isConnected)return;
  if(!detailView){rememberList();detailOrigin=currentTab();detailView=true;syncDetailLayout();
   const pane=currentTab()==='dex'?dexPane:boxPane;
   pane.querySelector(currentTab()==='dex'?'#pkmbx-dex-details':'#pkmbx-profile').scrollTop=0;
   pane.querySelector('[data-pokemon-detail-back]:not([hidden])')?.focus({preventScroll:true});
  }
 }
 function backToList(){
  const tab=currentTab();
  if(!detailView||!['box','dex'].includes(tab))return false;
  const origin=detailOrigin||tab;
  if(origin!==tab){
   // Related species can open in the other kind of profile, but Back
   // always leads to the collection that started this detail journey.
   showPC(origin);return true;
  }
  detailView=false;detailOrigin=null;syncDetailLayout();
  if(tab==='box'){
   restoreBoxScroll();
   const tile=[...boxPane.querySelectorAll('#pkmbx-grid [data-box-id]')].find(x=>x.dataset.boxId===focused);
   (tile||boxPane.querySelector('#pkmbx-query'))?.focus({preventScroll:true});
  }else{
   const list=dexPane.querySelector('#pkmbx-dex-list');
   list.scrollTop=dexListScroll;
   const tile=[...list.querySelectorAll('[data-dex]')].find(x=>Number(x.dataset.dex)===(regionalDexFocus??infoDex));
   (tile||dexPane.querySelector('#pkmbx-dex-search'))?.focus({preventScroll:true});
  }
  return true;
 }
 function viewStorageKey(){
  if(G.DB?.guest)return null;
  try{const id=JSON.parse(localStorage.getItem('ps.session')||'null');
   return typeof id==='string'&&id.length>0&&id.length<=96?'pkmsvv.box-view.v1.'+encodeURIComponent(id):null;
  }catch(_){return null;}
 }
 function readBoxView(){
  const key=viewStorageKey(),save=currentSave();let data=null;
  if(key&&key===boxViewKey||!key&&!boxViewKey&&save===boxViewSave)data=boxViewMemory;
  if(!data&&key)try{data=JSON.parse(localStorage.getItem(key)||'null');}catch(_){}
  boxViewKey=key;boxViewSave=save;
  return data&&typeof data==='object'&&!Array.isArray(data)?data:{};
 }
 function captureBoxView(){
  if(!boxPane?.isConnected||boxPane.querySelector('.pkmbx-hub-panel')?.hidden)return;
  if(viewStorageKey()!==boxViewKey||!boxViewKey&&currentSave()!==boxViewSave)return;
  // A hidden list reports scrollTop=0. Do not destroy its remembered position.
  for(const sel of BOX_SCROLL){
   if(detailView&&sel!=='#pkmbx-profile'||!detailView&&sel==='#pkmbx-profile')continue;
   boxScroll[sel]=Math.max(0,Math.round(boxPane.querySelector(sel)?.scrollTop||0));
  }
  boxFilterOpen=boxPane.querySelector('#pkmbx-box-filter-fields')?.dataset.open==='true';
  const data={query,onlyFavorites,onlyShiny,onlyRankReady,boxGen,boxSort,page,focused,boxScroll,boxFilterOpen};
  boxViewMemory=data;
  if(boxViewKey)try{localStorage.setItem(boxViewKey,JSON.stringify(data));}catch(_){}
 }
 function restoreBoxScroll(){
  for(const sel of BOX_SCROLL){const el=boxPane?.querySelector(sel),n=boxScroll[sel];
   if(el&&Number.isFinite(n)&&n>=0)el.scrollTop=Math.min(n,Math.max(0,el.scrollHeight-el.clientHeight));
  }
 }
 function syncBoxControls(){
  if(!boxPane)return;
  for(const [id,value] of [['pkmbx-query',query],['pkmbx-sort',boxSort],['pkmbx-box-gen',String(boxGen)]])
   boxPane.querySelector('#'+id).value=value;
  for(const [id,value] of [['pkmbx-favorite',onlyFavorites],['pkmbx-shiny',onlyShiny],['pkmbx-ready',onlyRankReady]])
   boxPane.querySelector('#'+id).checked=value;
  boxPane.querySelector('#pkmbx-box-filter-fields').dataset.open=String(boxFilterOpen);
  boxPane.querySelector('#pkmbx-box-filter-toggle').setAttribute('aria-expanded',String(boxFilterOpen));
 }
 function filterChanged(){
  page=0;boxScroll={};renderBox();
  const grid=boxPane.querySelector('#pkmbx-grid');if(grid)grid.scrollTop=0;
  captureBoxView();
 }
 function resetBoxFilters(){
  query='';onlyFavorites=false;onlyShiny=false;onlyRankReady=false;boxGen=0;boxSort='dex';
  syncBoxControls();filterChanged();
 }
 // Cache read-only preview until the next full Box render/save action.
 let boxItemsCache=null;
 const regionalPalette=new Map();let regionalDexFocus=null;
 const TYPE_FRAME_COLORS={normal:'#a7a9af',fire:'#ff7c48',water:'#4aabff',
  electric:'#ffd447',grass:'#64d884',ice:'#7fe5ea',fighting:'#ec876a',
  poison:'#bf80e8',ground:'#d6af67',flying:'#a6bffb',psychic:'#f982b4',
  bug:'#aad36d',rock:'#c5ac83',ghost:'#aa90e7',dragon:'#9681ff',
  dark:'#9e8a9c',steel:'#b0d1da',fairy:'#ffabd7'};
 const getStored=()=>Hub.valid(currentSave());
 function listPreview(){
  const s=currentSave();
  if(!s)return [];
  if(Hub.valid(s))return s.pkmsvvBox;
  try{
   return Box.listLegacy(s,{natureOf:d=>G.Mons?.natureOf?.(d),
    abilityOf:d=>G.Mons?.abilityOf?.(d)});
  }catch(_){return [];}
 }
 function focusedItem(){
  const s=currentSave();
  if(regionalFocus()!==null)return null;
  if(Hub.valid(s))return Hub.item(s,focused)||Hub.active(s)||s.pkmsvvBox[0]||null;
  const prev=boxItemsCache||listPreview();
  return prev.find(x=>x.id===focused)||prev.find(x=>x.dex===Number(s?.partner))||prev[0]||null;
 }
 // Legacy preview is still playable. Keep selection and favorites on the old
 // schema without automatically migrating or touching Rank/items/save history.
 function legacyCommit(mutator){
  const s=currentSave();
  if(!s||G.DB?.guest)throw Error(L('Hồ sơ này không thể lưu.','This profile cannot save.'));
  const before=JSON.stringify(s);
  try{
   mutator(s);
   if(G.DB.commit(true)===false)throw Error('Save commit failed');
  }catch(e){
   const old=JSON.parse(before);
   for(const key of Object.keys(s))delete s[key];
   Object.assign(s,old);throw e;
  }
 }
 function legacySelect(it){
  legacyCommit(s=>{
   if(!s.owned?.[it.dex]||(it.shiny&&!s.shiny?.[it.dex]))
    throw Error(L('Chưa sở hữu Pokémon này.','Pokémon is not owned.'));
   s.partner=it.dex;s.partnerShiny=it.shiny;
  });
  // The old-save collection has no individual IDs, but its chosen fighter
  // still needs to appear at HOME immediately without entering a battle.
  try{G.PKMSVVMenuCleanQA?.restorePartner?.();}
  catch(error){console.warn('[PokéBox legacy home portrait refresh]',error);}
 }
 function legacyFavorite(it){
  legacyCommit(s=>{
   const overrides=s.pkmsvvLegacyFavoriteOverrides;
   if(overrides!==undefined&&(typeof overrides!=='object'||overrides===null||Array.isArray(overrides)))
    throw Error('Invalid legacy favorites');
   s.pkmsvvLegacyFavoriteOverrides=overrides||{};
   s.pkmsvvLegacyFavoriteOverrides[it.dex]=!it.favorite;
  });
 }
 function saveAction(fn){
  try{fn();renderBox();return true}
  catch(e){alert(L('Không thể lưu thay đổi: ','Could not save change: ')+e.message);return false;}
 }
 // Rendering dozens of animated PokéBox thumbnails in a single click can
 // block the main thread. Paint the hero immediately, then distribute tiny
 // collection thumbnails over animation frames (without touching any saves).
 const thumbnailQueue=[],thumbnailSet=new WeakSet();
 let thumbnailScheduled=false;
 function paintSprite(canvas,dex,shiny,hero,unknown){
  if(!canvas||!G.UI?.sprite||!canvas.isConnected)return;
  try{G.UI.sprite(canvas,dex,{lively:hero,spin:hero,hero,
    silhouette:unknown,scale:hero?3:2,shiny});}
  catch(_){try{G.UI.sprite(canvas,dex,{scale:2,shiny,silhouette:unknown});}catch(__){}}
 }
 function flushThumbnails(){
  thumbnailScheduled=false;
  const start=typeof performance==='object'?performance.now():Date.now();
  let painted=0;
  while(thumbnailQueue.length&&painted<5){
   const [canvas,dex,shiny,unknown]=thumbnailQueue.shift();
   if(canvas?.isConnected)paintSprite(canvas,dex,shiny,false,unknown);
   painted++;
   if((typeof performance==='object'?performance.now():Date.now())-start>7)break;
  }
  if(thumbnailQueue.length){
   thumbnailScheduled=true;requestAnimationFrame(flushThumbnails);
  }
 }
 function draw(canvas,dex,shiny=false,hero=false,unknown=false){
  if(!canvas||!G.UI?.sprite)return;
  if(hero||typeof requestAnimationFrame!=='function'){
   paintSprite(canvas,dex,shiny,hero,unknown);return;
  }
  // Repeated focus changes never queue two paints for the same canvas.
  if(thumbnailSet.has(canvas))return;
  thumbnailSet.add(canvas);
  thumbnailQueue.push([canvas,dex,shiny,unknown]);
  if(!thumbnailScheduled){thumbnailScheduled=true;requestAnimationFrame(flushThumbnails);}
 }
 // Read-only selection must not rebuild the grid or re-evaluate all species.
 function chooseFocus(id){
  if(!boxPane?.isConnected){focused=id;return;}
  const s=currentSave(),items=boxItemsCache||listPreview();
  const it=items.find(x=>x.id===id);
  if(focused===id){showDetail();return;}
  if(String(id).startsWith('regional:')||regionalFocus()!==null){
   if(!it&&!(String(id).startsWith('regional:')&&regionalRecord(s,Number(String(id).slice(9)))))return;
   showDetail();focused=id;renderBox();
   if(detailView)boxPane.querySelector('#pkmbx-profile').scrollTop=0;
   return;
  }
  if(!it)return;
  showDetail();focused=id;
  const grid=boxPane.querySelector('#pkmbx-grid');
  grid?.querySelector('.pkmbx-hub-slot.focused')?.classList.remove('focused');
  const tile=Array.from(grid?.querySelectorAll('.pkmbx-hub-slot')||[])
   .find(el=>Number(el.dataset.dex)===it.dex);
  if(tile){
   if(tile.dataset.boxId===id)tile.classList.add('focused');
   else{
    // Normal/Shiny switching redraws only this one card.
    const active=Hub.valid(s)?Hub.active(s)?.id:
     items.find(x=>x.dex===Number(s?.partner)&&x.shiny===!!s?.partnerShiny)?.id;
    const count=items.reduce((n,x)=>n+(x.dex===it.dex&&!x.shiny?1:0),0);
    tile.replaceWith(slot(it,active,!getStored(),new Set(Hub.team(s)),
     Hub.rankOverview(s,it),count));
   }
  }
  const members=Hub.team(s);
  for(const t of boxPane.querySelectorAll('#pkmbx-six .pkmbx-team-slot')){
   t.classList.toggle('focused',t.dataset.boxId===id);
   if(t.dataset.boxId)continue;
   const canAdd=!members.includes(id)&&!G.DB?.guest;
   t.disabled=!canAdd;
   t.title=canAdd?L('Thêm Pokémon đang chọn','Add selected Pokémon'):L('Ô trống','Empty slot');
   t.setAttribute('aria-label',t.title);
   t.onclick=canAdd?()=>chooseFocus(id):null;
  }
  renderStats(boxPane,it,getStored());
  renderRegionalBox(s);
  if(detailView)boxPane.querySelector('#pkmbx-profile').scrollTop=0;
 }
 function badgeText(x){return '#'+x.dex+(x.shiny?' ✨':'')+' · R'+x.rank;}
 function rankStars(rank){
  const n=Math.max(0,Math.min(5,Number.isInteger(rank)?rank:0));
  return '<span class="pkmbx-rank-stars" aria-label="'+L('Hạng ','Rank ')+n+'/5">'+
   '★'.repeat(n)+'<span class="pkmbx-rank-empty">'+'☆'.repeat(5-n)+'</span></span>';
 }
 function rankBlock(it,progress){
  const {rank,max,cost,copies,fragments,protectedForms=0,available,missing,enabled,canRank}=progress;
  const next=G.PKMSVVBox2?.formatRank?.(Math.min(max,rank+1))||{hp:(rank+1)*6,damage:(rank+1)*6};
  const current=G.PKMSVVBox2?.formatRank?.(rank)||{hp:rank*6,damage:rank*6};
  const stored=copies+protectedForms,percent=cost?Math.round(100*available/cost):100;
  const note=rank>=max?L('Đã đạt Rank tối đa.','Maximum Rank reached.'):
    !enabled?L('Cần chuyển dữ liệu PokéBox một lần để sử dụng Rank.','One-time PokéBox migration is required.'):
    canRank?L('✓ Đủ bản trùng — nhấn Nâng Rank để dùng ngay.','✓ Duplicates ready — tap Rank Up to apply.'):
    L('Thiếu ','Need ')+missing+L(' bản trùng để lên Rank kế tiếp.',' more duplicate(s) for next Rank.');
  return '<section class="pkmbx-rank-overview'+(canRank?' is-rank-ready':' is-rank-disabled')+'" aria-label="'+L('Tiến trình Rank','Rank progress')+'">'+
   '<div class="pkmbx-rank-heading"><b>⭐ Rank</b>'+rankStars(rank)+
   '<strong>'+rank+'/'+max+'</strong></div>'+
   '<div class="pkmbx-rank-progress" role="progressbar" aria-label="'+
      L('Tiến trình nguyên liệu','Material progress')+'" aria-valuemin="0" aria-valuemax="'+
      (cost||1)+'" aria-valuenow="'+available+'"><span style="width:'+percent+'%"></span></div>'+
   '<p class="pkmbx-rank-materials"><b>'+L('Bản trùng khả dụng: ','Usable duplicates: ')+
      stored+'</b>'+(fragments?' · '+L('Mảnh cũ: ','Old shards: ')+fragments:'')+'</p>'+
   (rank<max?'<p class="pkmbx-rank-requirement">'+L('Cần ','Need ')+cost+
      L(' để lên Rank ',' for Rank ')+(rank+1)+'</p>':'')+
   '<p class="pkmbx-rank-status'+(canRank?' is-ready':'')+'">'+note+'</p>'+
   '<button type="button" class="btn pkmbx-rank-shortcut'+(canRank?' gold':' rank-disabled')+'" id="pkmbx-rank-shortcut" '+
      (!canRank||G.DB?.guest?'disabled':'')+'>'+
      L('⬆ Nâng Rank','⬆ Rank Up')+'</button>'+
   '<p class="pkmbx-rank-auto-note">'+(rank>=max?
    L('Pokémon thường chiêu mộ trùng sau Rank 5 chỉ nhận PokéCoins; không tạo thêm cá thể.','After Rank 5, duplicate normal Recruitment pulls return PokéCoins without adding a copy.'):
    L('Pokémon quay trùng tự động được tính làm nguyên liệu. Không cần đổi thành Mảnh Rank.',
      'Duplicate Recruitment pulls count as materials automatically. No shard conversion needed.'))+'</p>'+
   '<p class="pkmbx-rank-next"><b>'+L('Hạng kế tiếp','Next Rank')+':</b> '+
      (rank>=max?L('Tối đa','Max'):L('Máu ','HP ')+'+'+next.hp+
      '% · '+L('Sát thương ','Damage ')+'+'+next.damage+'%'+
      (rank===3?' · '+L('Hồi chiêu −5%','Cooldown −5%'):''))+
   '</p></section>';
 }
 // Apply an available Rank instantly. Engine commits atomically and the UI
 // rerenders immediately. No native confirm dialog or shard picker.
 function performRank(it,ready){
  if(rankBusy)return false;
  if(!ready){
   alert(L('Hồ sơ cũ cần được chuyển sang PokéBox một lần. Hãy xuất file JSON dự phòng trước khi chuyển.',
    'This older save needs a one-time PokéBox migration. Export a JSON backup first.'));
   return false;
  }
  const api=G.PKMSVVBox2,s=currentSave();
  const plan=api?.rankMaterials?.(s,it.id);
  if(!plan?.cost){
   G.UI?.toast?.(L('Đã đạt Rank tối đa.','Maximum Rank reached.'),2000);return false;
  }
  if(plan.available<plan.cost){
   const missing=plan.cost-plan.available;
   G.UI?.toast?.(L('Còn thiếu ','Need ')+missing+
    L(' bản trùng cùng loài.',' more same-species duplicates.'),2600);
   return false;
  }
  rankBusy=true;
  try{
   return saveAction(()=>{
    api.rankUpAuto(it.id,s);
    G.UI?.toast?.(L('Đã nâng Rank cho ','Rank upgraded for ')+monName(it.dex),2300);
   });
  }finally{rankBusy=false;}
 }
 function renderTeam(root,s,items){
  const selection=G.PKMSVVRegionalSelectionQA,regional=selection?.team(s)||[];
  const team=Hub.team(s),holder=root.querySelector('#pkmbx-six');
  const byId=new Map(items.map(x=>[x.id,x]));
  holder.replaceChildren();
  const active=Hub.valid(s)?Hub.active(s)?.id:
   byId.get('b1-'+s?.partner+(s?.partnerShiny?'-s':'-n'))?.id;
  const focusedId=focusedItem()?.id,regionalActive=selection?.current(),focusedRegional=regionalRecord(s,regionalFocus());
  for(let i=0;i<Hub.TEAM_MAX;i++){
   const id=team[i],it=id?byId.get(id):null;
   const ri=i>=team.length?regional[i-team.length]:null,rf=ri?regionalDefinition(ri.formId):null;
   const b=doc.createElement('button');
   b.type='button';
   b.className='pkmbx-team-slot'+(it?.id===focused?' focused':'')+(it?.id===active?' active':'');
   if(ri&&rf){
    const name=regionalFormName(rf),chosen=regionalActive?.formId===ri.formId&&regionalActive.shiny===ri.shiny;
    b.dataset.boxId='regional:'+ri.formId;b.dataset.regionalTeamSlot=ri.formId+':'+Number(ri.shiny);
    b.classList.toggle('active',chosen);b.classList.toggle('focused',regionalFocus()===ri.formId);
    b.title=L('Sử dụng ','Use ')+name+(ri.shiny?' Shiny':'')+' · Solo';
    b.setAttribute('aria-label',b.title);
    b.innerHTML='<canvas width="56" height="56"></canvas><span>'+clean(name)+(ri.shiny?' ✨':'')+'</span><small>Solo</small>';
    b.disabled=!!G.DB?.guest;
    b.onclick=()=>{regionalPalette.set(ri.formId,ri.shiny);chooseFocus('regional:'+ri.formId);renderBox();};
    draw(b.querySelector('canvas'),ri.formId,ri.shiny);
   }else if(it){
    b.classList.toggle('active',!regionalActive&&it.id===active);
    b.dataset.boxId=it.id;
    b.title=monName(it.dex)+(it.shiny?' Shiny':'');
    b.setAttribute('aria-label',L('Xem ','View ')+monName(it.dex));
    b.innerHTML='<canvas width="56" height="56"></canvas><span>'+clean(monName(it.dex))+'</span>';
    b.onclick=()=>chooseFocus(it.id);
   }else{
    const rf=focusedRegional&&regionalDefinition(focusedRegional.formId),shiny=rf?regionalVariant(focusedRegional):false;
     const addRegional=rf&&selection&&!regional.some(x=>x.formId===rf.id&&x.shiny===shiny);
     const canAdd=(addRegional||!!focusedId&&!team.includes(focusedId))&&!G.DB?.guest;
    b.title=canAdd?L('Thêm Pokémon đang chọn','Add selected Pokémon'):L('Ô trống','Empty slot');
    b.setAttribute('aria-label',b.title);
    b.innerHTML='<span class="pkmbx-team-empty">+</span>';
    b.disabled=!canAdd;
    if(canAdd)b.onclick=()=>chooseFocus(addRegional?'regional:'+rf.id:focusedId);
   }
   holder.appendChild(b);
   if(it)draw(b.querySelector('canvas'),it.dex,it.shiny);
  }
  root.querySelector('#pkmbx-team-count').textContent=Math.min(Hub.TEAM_MAX,team.length+regional.length)+'/'+Hub.TEAM_MAX;
 }
 function slot(it,selected,pre=false,members,progress,duplicates=1){
  const b=doc.createElement('button');b.type='button';
  b.dataset.boxId=it.id;b.dataset.dex=String(it.dex);
  const forms=regionalGroups(currentSave()).get(it.dex)||[];
  b.className='pkmbx-slot pkmbx-hub-slot'+(it.id===focused?' focused':'')+
   (it.id===selected?' selected':'')+(progress?.canRank?' rank-ready':'');
  const team=(members||new Set(Hub.team(currentSave()))).has(it.id);
  const rank=progress?.rank??it.rank??0;
  if(G.V4Tower&&progress?.enabled)duplicates=Math.max(0,Math.min(
   15-rank*(rank+1)/2-progress.fragments,progress.copies+progress.protectedForms));
  b.innerHTML='<canvas width="76" height="76"></canvas>'+
   '<span class="pkmbx-name">'+clean(monName(it.dex))+'</span>'+
   '<small>#'+it.dex+(it.shiny?' ✨':'')+(forms.length?' · '+forms.length+' '+L('dạng','forms'):'')+'</small>'+
   '<span class="pkmbx-slot-meta">'+rankStars(progress?.rank??it.rank)+'</span>'+
   (!it.shiny&&duplicates>1?'<span class="pkmbx-stack pkmbx-stack-count" title="'+
     (G.V4Tower?L('Bản trùng để nâng sao','Rank materials'):L('Số Pokémon thường cùng loài. Shiny không tính bản trùng.',
       'Number of ordinary individuals of the same species. Shiny does not count.'))+'">×'+duplicates+'</span>':
    G.V4Tower&&!it.shiny&&progress?.enabled&&duplicates===1?'<span class="pkmbx-stack pkmbx-stack-count">×1</span>':'')+
   '<span class="pkmbx-mini-icons">'+(it.favorite?'★ ':'')+(team?'⑥ ':'')+
    (it.id===selected?'✓':'')+'</span>';
  b.onclick=()=>chooseFocus(it.id);
  b.setAttribute('aria-label',monName(it.dex)+' '+badgeText(it));
  draw(b.querySelector('canvas'),it.dex,it.shiny);
  return b;
 }
 function profileStatsMarkup(mon,rank){
  const bonuses=G.PKMSVVBox2?.formatRank?.(rank)||{hp:0,damage:0,cooldown:0};
  const number=k=>Number.isFinite(Number(mon?.[k]))?Number(mon[k]):null;
  // The actual combat engine uses mon.atk as base attack. The pa/sa
  // coefficients belong to the physical/special category fit, NOT a damage stat.
  // Display the same number used by Player.baseAtk instead of a misleading "1".
  const hp=number('hp'),baseAttack=number('atk');
  const attack=baseAttack!==null&&baseAttack>0?baseAttack:
   Math.max(number('pa')||0,number('sa')||0);
  const speed=number('spd'),cooldown=Number(bonuses.cooldown)||0;
  const rows=[
   ['hp','♥',L('Máu','HP'),hp,hp===null?'—':String(Math.round(hp))+' · +'+bonuses.hp+'%',hp===null?0:hp/255*100],
   ['damage','✦',L('Sát thương','Damage'),attack,attack?String(Number(attack.toFixed(3)))+' · +'+bonuses.damage+'%':'—',attack/255*100],
   ['speed','➤',L('Tốc độ','Speed'),speed,speed===null?'—':String(Math.round(speed)),speed===null?0:speed/255*100],
   ['cooldown','⌛',L('Hồi chiêu','Cooldown'),cooldown,'−'+cooldown+'%',cooldown/20*100]
  ];
  const statRows=rows.map(([key,icon,label,value,display,width])=>
   '<div class="pkmbx-stat-meter" data-stat="'+key+'" data-value="'+(value===null?'':value)+'">'+
    '<span class="pkmbx-meter-label"><i aria-hidden="true">'+icon+'</i>'+label+'</span>'+
    '<span class="pkmbx-meter-track" role="progressbar" aria-label="'+label+
    '" aria-valuemin="0" aria-valuemax="'+(key==='cooldown'?20:255)+'" aria-valuenow="'+
    Math.max(0,Number(value)||0)+'"><span class="pkmbx-meter-fill pkmbx-meter-'+key+
    '" style="width:'+Math.min(100,Math.max(0,width)).toFixed(1)+'%"></span></span>'+
    '<strong>'+clean(display)+'</strong></div>').join('');
  return '<section class="pkmbx-hub-stats" aria-label="'+L('Chỉ số Pokémon','Pokémon stats')+'">'+
      '<h3>▥ '+L('Chỉ số','Stats')+'</h3>'+statRows+
      '<p class="pkmbx-stat-caption">'+L('Thanh thể hiện chỉ số cơ bản. Tăng Rank cộng thêm sức mạnh khi chiến đấu.',
       'Bars show base stats. Rank grants combat bonuses.')+'</p></section>';
 }
 function profilePalette(profile,types){
  const PALETTE={
   normal:['#a7a9af','#515d72'],fire:['#ff7c48','#7c302f'],
   water:['#4aabff','#174d83'],electric:['#ffd447','#806420'],
   grass:['#64d884','#245b44'],ice:['#7fe5ea','#306b83'],
   fighting:['#ec876a','#773b37'],poison:['#bf80e8','#603a86'],
   ground:['#d6af67','#795d30'],flying:['#a6bffb','#546a9d'],
   psychic:['#f982b4','#783853'],bug:['#aad36d','#53672d'],
   rock:['#c5ac83','#685845'],ghost:['#aa90e7','#4b397c'],
   dragon:['#9681ff','#473c96'],dark:['#9e8a9c','#413b55'],
   steel:['#b0d1da','#466678'],fairy:['#ffabd7','#965675']
  };
  const primary=String(types[0]||'normal').toLowerCase();
  const palette=PALETTE[primary]||PALETTE.normal;
  profile.dataset.pkmType=primary;
  profile.style.setProperty('--pkmbx-type',palette[0]);
  profile.style.setProperty('--pkmbx-type-dark',palette[1]);
  const typePills=types.map(t=>{
   const color=(PALETTE[String(t).toLowerCase()]||PALETTE.normal)[0];
   return '<span class="pkmbx-type-pill" style="--pkmbx-pill:'+color+'">'+
    clean(typeName(t))+'</span>';
  }).join('');
  return typePills;
 }
 function profileTabsMarkup(progress){
  if(G.PKMSVVV4BoxPreview&&view==='rank')view='info';
  return '<div class="pkmbx-hub-tabs" role="group" aria-label="'+L('Chi tiết Pokémon','Pokémon details')+'">'+
    '<button type="button" class="btn small'+(view==='info'?' gold':'')+'" data-box-tab="info" aria-pressed="'+(view==='info')+'">'+L('Thông tin','Details')+'</button>'+
    (G.PKMSVVV4BoxPreview?'':'<button type="button" class="btn small pkmbx-rank-tab'+(view==='rank'?' gold':'')+(progress.canRank?'':' rank-disabled')+'" data-box-tab="rank" aria-pressed="'+(view==='rank')+'" aria-label="'+
     (progress.canRank?L('Có thể nâng Rank','Rank available'):L('Chưa đủ nguyên liệu nâng Rank','Not enough Rank duplicates'))+'">⭐ Rank</button>')+
    (G.PKMSVVBigUpdateQA?'<button type="button" class="btn small'+(view==='mastery'?' gold':'')+'" data-box-tab="mastery" aria-pressed="'+(view==='mastery')+'">✦ '+L('Tinh thông','Mastery')+'</button>':'')+'</div>'+
    '<div class="pkmbx-hub-tab-content" id="pkmbx-tab-content"></div>';
 }
 // Group existing live nodes into independently stacked columns.
 function groupProfileColumns(profile){
  const hero=profile.querySelector(':scope > .pkmbx-hub-hero');
  const variants=profile.querySelector(':scope > .pkmbx-box-variants');
  const stats=profile.querySelector(':scope > .pkmbx-hub-stats');
  const tabs=profile.querySelector(':scope > .pkmbx-hub-tabs');
  const content=profile.querySelector(':scope > #pkmbx-tab-content');
  if(!hero||!variants||!stats||!tabs||!content)return;
  const identity=doc.createElement('div');identity.className='pkmbx-profile-identity';
  const tools=doc.createElement('div');tools.className='pkmbx-profile-tools';
  hero.before(identity);identity.append(hero,variants,stats);
  tabs.before(tools);tools.append(tabs,content);
 }
 function renderStats(root,it,ready){
  const s=currentSave(),selected=Hub.active(s);
  const isCurrent=!!(it&&(ready?selected?.id===it.id:
    Number(s?.partner)===it.dex&&!!s?.partnerShiny===!!it.shiny));
  const profile=root.querySelector('#pkmbx-profile');
  // Preserve the independent regional collection DOM, including its open
  // state and session-only selection, when the focused national card changes.
  const regional=profile.querySelector('#pkmbx-regional-collection')||doc.createElement('section');
  if(!regional.id){regional.id='pkmbx-regional-collection';regional.hidden=true;regional.setAttribute('translate','no');}
  regional.remove();
  delete profile.dataset.regionalProfile;
  if(!it&&regionalFocus()!==null){
   const r=regionalRecord(s,regionalFocus()),f=regionalDefinition(r?.formId);
   if(r&&f){renderRegionalProfile(profile,s,r,f);return;}
  }
  if(!it){
   profile.innerHTML='<p>'+L('Chưa có Pokémon trong kho.','No Pokémon in this box.')+'</p>';
   profile.append(regional);return;
  }
  const nature=Hub.nature(currentSave(),it),ability=Hub.ability(currentSave(),it);
  const abText=abilityName(ability?.id||'');
  const desc=abilityBenefit(ability?.id||'',it.dex);
  const attr={hp:L('Máu','HP'),pa:L('Tấn công','Attack'),sa:L('Đặc công','Sp. Atk'),
   df:L('Phòng thủ','Defense'),sd:L('Đặc thủ','Sp. Def'),spd:L('Tốc độ','Speed')};
  const natureHint=nature?.up&&nature?.down?
   L('Tăng 10% ','+10% ')+attr[nature.up]+L(' · Giảm 10% ',' · −10% ')+attr[nature.down]:
   L('Tính cách trung tính, không tăng/giảm chỉ số.','Neutral Nature: no stat increases or penalties.');
  const mon=G.DEX_BY?.[it.dex],types=Array.isArray(mon?.types)?mon.types:[];
  const typePills=profilePalette(profile,types);
  const team=Hub.team(s),member=team.includes(it.id);
  const progress=Hub.rankOverview(s,it);
  const allForms=(boxItemsCache||listPreview()).filter(x=>x.dex===it.dex);
  const normalForm=allForms.find(x=>!x.shiny),shinyForm=allForms.find(x=>x.shiny);
  const sharedFav=allForms.some(x=>x.favorite);
  const statMarkup=profileStatsMarkup(mon,progress.rank);
  profile.innerHTML='<div class="pkmbx-hub-hero">'+
    '<div class="pkmbx-hero-title"><strong>#'+it.dex+' · '+clean(monName(it.dex))+'</strong>'+
      '<span>'+L('Pokémon đã sở hữu','Owned Pokémon')+(it.shiny?' ✨ Shiny':'')+
      (G.PKMSVVBigUpdateQA?'<small id="pkmbx-mastery-title" hidden style="color:#ffe28b;font-size:12px"></small>':'')+'</span></div>'+
    '<div class="pkmbx-hero-stage"><canvas id="pkmbx-hero" width="176" height="176"></canvas>'+
      '<div class="pkmbx-type-pills">'+typePills+'</div></div></div>'+
    '<div class="pkmbx-box-variants" role="group" aria-label="'+L('Dạng Pokémon','Pokémon form')+'">'+
    '<button type="button" data-box-variant="normal" class="btn small'+(!it.shiny?' gold':'')+'" '+(!normalForm?'disabled':'')+'>'+L('Bình thường','Normal')+'</button>'+
    '<button type="button" data-box-variant="shiny" class="btn small'+(it.shiny?' gold':'')+'" '+(!shinyForm?'disabled':'')+'>✨ Shiny</button></div>'+
    rankBlock(it,progress)+
    statMarkup+
    '<div class="pkmbx-hub-buttons">'+
    '<button class="btn small gold" id="pkmbx-use" '+(G.DB?.guest||(isCurrent&&!G.PKMSVVRegionalSelectionQA?.current?.())?'disabled':'')+'>'+
     (isCurrent?L('✓ Sử dụng','✓ Use'):L('✓ Sử dụng','✓ Use'))+'</button>'+
    '<button class="btn small" id="pkmbx-star" '+(G.DB?.guest?'disabled':'')+'>'+
     (sharedFav?L('★ Bỏ yêu thích','★ Unfavorite'):L('☆ Yêu thích','☆ Favorite'))+'</button>'+
    '<button class="btn small" id="pkmbx-team" '+(G.DB?.guest?'disabled':'')+'>'+
     (member?L('− Rời đội','− Leave Team'):L('+ Vào đội hình','+ Add to Team'))+'</button></div>'+
    profileTabsMarkup(progress);
  draw(profile.querySelector('#pkmbx-hero'),G.PKMSVVWinterCostumeQA?.preview(it,s)||it.dex,it.shiny,true);
  G.PKMSVVWinterCostumeQA?.mount(profile,it,renderBox);
  G.PKMSVVBigUpdateQA?.applyMasteryPortrait(profile.querySelector('#pkmbx-hero'),it.dex);
  for(const b of profile.querySelectorAll('[data-box-variant]'))b.onclick=()=>{
   const variant=b.dataset.boxVariant==='shiny'?shinyForm:normalForm;
   if(variant&&variant.id!==focused)chooseFocus(variant.id);
  };
  // Primary actions belong ABOVE the Pokémon portrait and stats, not below.
  const topActions=profile.querySelector('.pkmbx-hub-buttons');
  if(topActions)profile.insertBefore(topActions,profile.firstChild);
  // Species-specific loadout is an obvious, permanent action in the owned
  // Pokémon profile, independent of the current Details/Rank/Mastery tab.
  // Keep the portrait first; regional collection and loadout follow in order.
  const hero=profile.querySelector('.pkmbx-hub-hero');
  hero.after(regional);
  const powers=G.PKMSVVSpecialPowerQA;
  if(powers?.open){
   const powerButton=doc.createElement('button');powerButton.type='button';powerButton.className='btn small pkmbx-power-action';powerButton.dataset.boxPower=String(it.dex);powerButton.setAttribute('translate','no');
   const refreshPower=()=>{const unlocked=currentSave()?.pkmsvvChapter7Seen===true,id=powers.selected(currentSave(),it.dex);
    powerButton.textContent=unlocked?L('Sức mạnh Đặc biệt: ','Special Power: ')+(powers.catalog.find(x=>x.id===id)?.name||'—'):L('🔒 Sức mạnh Đặc biệt · Thắng Champion đầu tiên','🔒 Special Power · Win first Champion');
    powerButton.disabled=!unlocked||!!G.DB?.guest;
   };
   refreshPower();
   powerButton.onclick=()=>{if(currentSave()!==s||focusedItem()?.id!==it.id)return;powers.open({dex:it.dex,shiny:it.shiny,fromBox:true,onChange:refreshPower});};
   regional.after(powerButton);
  }
  G.PKMSVVV4BoxPreview?.mount(profile,it,s,progress.rank);
  profile.querySelector('#pkmbx-rank-shortcut').dataset.pkmsvvRepeatKey='rank:shortcut:'+it.id;
  profile.querySelector('#pkmbx-rank-shortcut').onclick=()=>performRank(it,ready);
  profile.querySelector('#pkmbx-use').onclick=()=>saveAction(()=>{
   if(!isCurrent){
    if(ready){if(!Hub.safeSelect(it.id))throw Error('Could not select this Pokémon');}
    else legacySelect(it);
   }
   // Explicitly choosing a national partner clears the saved Explore form.
   G.PKMSVVRegionalSelectionQA?.clear?.();
   G.UI?.toast?.(L('Đã chọn ','Selected ')+monName(it.dex),2400);
  });
  profile.querySelector('#pkmbx-star').onclick=()=>saveAction(()=>ready?Hub.toggleFavorite(normalForm?.id||it.id):legacyFavorite(normalForm||it));
  profile.querySelector('#pkmbx-team').onclick=()=>saveAction(()=>Hub.toggleTeam(it.id));
  for(const b of profile.querySelectorAll('[data-box-tab]'))
   b.onclick=()=>{view=b.dataset.boxTab;renderBox();
    profile.querySelector('[data-box-tab="'+view+'"]')?.focus({preventScroll:true});
    if(view==='rank')G.PKMSVVPippiGuide?.openFeature?.('rank');};
  if(view==='rank')renderRank(profile.querySelector('#pkmbx-tab-content'),it,ready);
  else if(view==='mastery'&&G.PKMSVVBigUpdateQA)
   G.PKMSVVBigUpdateQA.renderMastery(profile.querySelector('#pkmbx-tab-content'),it.dex);
  else{
   profile.querySelector('#pkmbx-tab-content').innerHTML='<div class="pkmbx-hub-info">'+
    '<p><b>'+L('Tính cách','Nature')+':</b> '+clean(natureName(nature?.id||it.natureId))+'</p>'+
    '<p class="pkmbx-hint">'+clean(natureHint)+'</p>'+
    '<div class="pkmbx-hub-ability-explained"><b>'+L('Đặc tính','Ability')+
     ': '+clean(abText)+'</b><p class="pkmbx-ability-effect">'+clean(desc)+'</p></div>'+
    '<p><b>'+L('TM đã học','Learned TMs')+':</b> '+
     (Hub.learned(currentSave(),it).map(id=>clean(G.Moves?.BY_ID?.[id]?G.T(G.Moves.BY_ID[id].name,'move'):id)).join(', ')||L('Chưa có','None'))+
    '</p>'+
    '<div class="pkmbx-inline-actions">'+
     '<button type="button" class="btn small" data-pkmbx-action="mint">'+L('✧ Đổi tính cách','✧ Reroll Nature')+'</button>'+
     '<button type="button" class="btn small" data-pkmbx-action="ability">'+L('⚙ Đổi đặc tính','⚙ Reroll Ability')+'</button>'+
     '<button type="button" class="btn small" data-pkmbx-action="tm">TM</button>'+
     (G.Shop?.ITEMS?.blankTm?'<button type="button" class="btn small" data-pkmbx-action="erase">'+L('Xóa TM','Erase TM')+'</button>':'')+'</div>'+
    (feedback?.id===it.id?'<div class="pkmbx-action-feedback" role="status">✓ '+clean(feedback.message)+'</div>':'')+
    '</div>';
   for(const btn of profile.querySelectorAll('[data-pkmbx-action]'))
    btn.onclick=()=>openItemConfirmation(profile,it,ready,btn.dataset.pkmbxAction);
  }
  groupProfileColumns(profile);
 }

 // All item actions happen in Details. The player picks an ITEM TYPE, never
 // a target Nature or Ability. Confirmation is required BEFORE any save write.
 function openItemConfirmation(profile,it,ready,action){
  profile.querySelector('.pkmbx-action-backdrop')?.remove();
  const s=currentSave(),bag=s?.bag||{},tmBag=s?.tms||{};
  if(!ready||G.DB?.guest){
   G.UI?.toast?.(L('Hãy sao lưu và chuyển PokéBox trước khi dùng vật phẩm.',
    'Back up and migrate your PokéBox before using items.'),2600);return;
  }
  const base=Hub.speciesBase(s,it),ability=Hub.ability(s,it);
  const validMoves=Object.keys(tmBag).filter(k=>tmBag[k]>0&&Hub.canTeach(s,base,k));
  const abilities=G.DEX_ABIL?.[it.dex]||[];
  const alternatives=Hub.abilityAlternatives(abilities,ability?.slot||0);
  const hiddenOnly=alternatives.length===1&&alternatives[0]===2;
  const eraseMoves=Hub.learned(s,base).filter(id=>G.Moves?.BY_ID?.[id]);
  const name=clean(monName(it.dex));
  const body=action==='ability'?
   '<p>'+L('Chọn loại Viên nang cho ','Choose a Capsule for ')+name+
    '. '+L('Đặc tính được quay ngẫu nhiên.','Ability is randomly rerolled.')+'</p>'+
    '<p class="pkmbx-confirm-note">'+L('Viên thường: 5% ra Đặc tính Ẩn. Viên Ẩn: 15% (gấp 3). Không có Đặc tính khác thì không mất vật phẩm.',
      'Standard: 5% Hidden. Hidden Capsule: 15% (3×). No item is lost if there is no alternative.')+'</p>'+
    '<label><input type="radio" name="pkmbx-confirm-choice" value="cap" checked /> '+
     L('Viên nang Đặc tính','Ability Capsule')+' ×'+(bag.cap||0)+'</label>'+
    '<label><input type="radio" name="pkmbx-confirm-choice" value="caph" /> '+
     L('Viên nang Đặc tính Ẩn','Hidden Ability Capsule')+' ×'+(bag.caph||0)+'</label>'+
    (hiddenOnly?'<p class="pkmbx-confirm-warning">'+
     L('Chỉ còn Đặc tính Ẩn: Viên thường 5% cơ hội, Viên Ẩn 15%. Quay trượt không mất viên.',
      'Only Hidden Ability remains: 5% normal, 15% Hidden Capsule. Misses cost nothing.')+'</p>':
     !alternatives.length?'<p class="pkmbx-confirm-warning">'+
     L('Pokémon này chỉ có một Đặc tính.',
       'This Pokémon has only one Ability.')+'</p>':''):
   action==='erase'?
    '<p>'+L('Dùng 1 TM Trống để xóa chiêu đã học của ','Spend 1 Blank TM to erase a learned move from ')+name+'. '+L('Không hoàn lại TM cũ; bỏ cấm chiêu và thiết lập khởi đầu tương ứng.','No original TM refund; matching veto and start settings are cleared.')+'</p>'+
    '<p>'+L('TM Trống: ','Blank TMs: ')+(bag.blankTm||0)+'</p>'+
    (eraseMoves.length?'<select class="pkmbx-confirm-tm" aria-label="TM">'+eraseMoves.map(id=>'<option value="'+clean(id)+'">'+clean(G.T(G.Moves.BY_ID[id].name,'move'))+'</option>').join('')+'</select>':'<p>'+L('Chưa học TM nào.','No learned TM.')+'</p>'):
   action==='mint'?
    '<p>'+L('Dùng 1 Bạc hà để đổi ngẫu nhiên Tính cách cho ','Use 1 Mint to reroll the Nature of ')+
     name+'?</p><strong>'+L('Bạc hà hiện có: ','Mints: ')+(bag.mint||0)+'</strong>':
    '<p>'+L('Chọn TM để dạy cho ','Choose a TM to teach ')+name+':</p>'+
    (validMoves.length?'<select class="pkmbx-confirm-tm" aria-label="TM">'+
      validMoves.map(id=>'<option value="'+clean(id)+'">'+clean(G.T?G.T(G.Moves.BY_ID[id].name,'move'):id)+
      ' ×'+tmBag[id]+'</option>').join('')+'</select>':
      '<p>'+L('Chưa có TM tương thích trong Túi đồ.','No compatible TM available in your Bag.')+'</p>');
  const modal=doc.createElement('div');
  modal.className='pkmbx-action-backdrop';
  modal.innerHTML='<section class="pkmbx-action-dialog" role="dialog" aria-modal="true" aria-label="'+
   clean(action==='ability'?L('Đổi đặc tính','Reroll Ability'):action==='mint'?L('Đổi tính cách','Reroll Nature'):'TM')+'">'+
   '<h3>'+clean(action==='ability'?L('Đổi đặc tính?','Reroll Ability?'):
    action==='mint'?L('Đổi tính cách?','Reroll Nature?'):action==='erase'?L('Xóa TM?','Erase TM?'):L('Dạy TM?','Teach TM?'))+'</h3>'+
   body+'<div class="pkmbx-confirm-buttons">'+
   '<button type="button" class="btn small" data-confirm-cancel>'+L('Hủy','Cancel')+'</button>'+
   '<button type="button" class="btn small gold" data-confirm-apply>'+L('Xác nhận','Confirm')+'</button></div></section>';
  profile.appendChild(modal);
  const apply=modal.querySelector('[data-confirm-apply]');
  const radios=Array.from(modal.querySelectorAll('[name="pkmbx-confirm-choice"]'));
  function refresh(){
   const which=radios.find(x=>x.checked)?.value||'cap';
   const allowed=action==='ability'?!!bag[which]&&alternatives.length>0:
    action==='mint'?!!bag.mint:action==='erase'?!!bag.blankTm&&eraseMoves.length>0:(validMoves.length>0);
   apply.disabled=!allowed;
  }
  radios.forEach(x=>x.onchange=refresh);refresh();
  function dismiss(){modal.remove();profile.querySelector('[data-pkmbx-action="'+action+'"]')?.focus();}
  modal.querySelector('[data-confirm-cancel]').onclick=dismiss;
  modal.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();dismiss();}
   if(e.key==='Tab'){
    const nodes=Array.from(modal.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)'));
    const first=nodes[0],last=nodes.at(-1);
    if(e.shiftKey&&doc.activeElement===first){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&doc.activeElement===last){e.preventDefault();first?.focus();}
   }
  });
  apply.onclick=()=>{
   if(apply.disabled||!apply.isConnected||s!==currentSave())return;
   apply.disabled=true; // no accidental double spend on touch/controller
   const selected=radios.find(x=>x.checked)?.value||'cap';
   const move=modal.querySelector('.pkmbx-confirm-tm')?.value;
   let receipt=null;
   const ok=saveAction(()=>{
    if(action==='ability')receipt=Hub.useCapsule(it.id,selected);
    else if(action==='mint')receipt=Hub.useMint(it.id);
    else if(action==='erase')receipt=Hub.eraseTM(it.id,move);
    else receipt=Hub.teach(it.id,move);
    if(action==='ability'&&receipt.changed===false){
     G.UI?.toast?.(receipt.reason==='hidden-missed'?
      L('Chưa trúng Đặc tính Ẩn. Không mất Viên nang, có thể thử lại.',
       'Hidden Ability roll missed. No Capsule spent; try again.'):
      L('Pokémon này không có Đặc tính khác. Không mất Viên nang.',
       'No other Ability available; no Capsule spent.'),2800);
     return;
    }
    feedback={id:it.id,message:action==='ability'?
     L('Đặc tính mới: ','New Ability: ')+abilityName(receipt.abilityId):
     action==='mint'?L('Tính cách mới: ','New Nature: ')+natureName(receipt.natureId):
     (action==='erase'?L('Đã xóa TM: ','TM erased: '):L('Đã học TM: ','TM learned: '))+String(G.T?G.T(G.Moves.BY_ID[move].name,'move'):move)};
   });
   if(!ok){apply.disabled=false;refresh();}
  };
  modal.querySelector('[name="pkmbx-confirm-choice"]:checked')?.focus()||
   modal.querySelector('.pkmbx-confirm-tm')?.focus();
  if(!doc.activeElement||doc.activeElement===doc.body)apply.focus();
 }

 // Rank tab remains informative. One confirmation automatically picks usable
 // Gacha duplicates; no checkbox step and no Convert-to-Shards action.
 function rankDetailsMarkup(progress,total){
  const stock=progress.copies+progress.protectedForms;
  const next=progress.rank+1;
  return '<section class="pkmbx-hub-rank">'+
   '<h3>⭐ Rank '+progress.rank+'/5</h3>'+
   '<p class="pkmbx-rank-material-summary"><b>'+L('Đang sở hữu: ','Owned: ')+
    total+L(' cá thể · Bản trùng khả dụng: ',' individuals · Usable duplicates: ')+stock+'</b></p>'+
   (progress.fragments?'<p>'+L('Mảnh Rank cũ: ','Old Rank shards: ')+progress.fragments+'</p>':'')+
   (progress.rank>=5?'<p>'+L('Đã đạt Rank tối đa.','Maximum Rank reached.')+'</p>':'<p>'+L('Lên Rank ','Next Rank ')+next+L(' cần thêm ',' requires ')+progress.cost+
    L(' bản trùng. ',' duplicates. ')+
    (progress.canRank?L('✓ Đã đủ.','✓ Ready.'):L('Còn thiếu ','Missing ')+progress.missing+'.')+'</p>')+
   '<p class="pkmbx-rank-auto-note">'+L('Các bản trùng từ Chiêu mộ tự động nằm trong kho nguyên liệu. Không cần đổi Pokémon thành Mảnh Rank. Chỉ trừ nguyên liệu khi bạn xác nhận nâng cấp.',
     'Duplicate Recruitment pulls are automatically available for Rank. No shard conversion. Materials are spent only after your confirmation.')+'</p>'+
   '<button type="button" id="pkmbx-rank-direct" class="btn'+(progress.canRank?' gold':' rank-disabled')+'" '+
    (!progress.canRank||G.DB?.guest?'disabled':'')+'>'+
    L('⬆ Nâng Rank','⬆ Rank Up')+'</button></section>';
 }
 function renderRank(host,it,ready){
  const progress=Hub.rankOverview(currentSave(),it);
  host.innerHTML=rankDetailsMarkup(progress,(boxItemsCache||listPreview()).filter(x=>x.dex===it.dex).length);
  host.querySelector('#pkmbx-rank-direct').dataset.pkmsvvRepeatKey='rank:direct:'+it.id;
  host.querySelector('#pkmbx-rank-direct').onclick=()=>performRank(it,ready);
 }
 function refreshRankCash(s,ready){
  const btn=boxPane?.querySelector('#pkmbx-rank-cash');if(!btn)return;
  const plan=ready&&!G.DB?.guest?G.PKMSVVBox2?.rankCashPlan?.(s):null;
  btn.hidden=!plan?.count;
  btn.textContent=plan?.count?L('Quy đổi dư','Sell extras')+' ('+plan.count+')':'';
  btn.setAttribute('aria-label',L('Quy đổi Pokémon dư','Sell extra Pokémon'));
  btn.title=L('Chỉ bản sao thường đủ điều kiện sau Rank 5.','Only eligible extra normal copies after Rank 5.');
 }
 function openRankCashConfirmation(){
  const s=currentSave(),api=G.PKMSVVBox2,plan=api?.rankCashPlan?.(s);
  if(!boxPane?.isConnected||!getStored()||!plan?.count||G.DB?.guest)return;
  boxPane.querySelector('#pkmbx-rank-cash-confirm')?.remove();
  const fmt=n=>Number(n).toLocaleString(G.I18n?.lang==='vi'?'vi-VN':'en-US');
  const modal=doc.createElement('div');modal.id='pkmbx-rank-cash-confirm';
  modal.className='pkmbx-action-backdrop';modal.setAttribute('translate','no');
  modal.innerHTML='<section class="pkmbx-action-dialog" role="dialog" aria-modal="true" aria-label="'+L('Quy đổi Pokémon dư','Sell extra Pokémon')+'">'+
   '<h3>'+L('Quy đổi tất cả Pokémon dư?','Sell all extra Pokémon?')+'</h3>'+
   '<p>'+L('Tất cả PokéBox, không chỉ bộ lọc hiện tại.','Entire PokéBox, not just the current filter.')+'</p>'+
   '<p><strong>'+fmt(plan.count)+' Pokémon → '+fmt(plan.coins)+' PokéCoins</strong></p>'+
   '<div class="pkmbx-cash-tiers">'+Object.entries(plan.tiers).map(([rarity,row])=>
    '<div><span>'+('★'.repeat(Number(rarity)))+' × '+fmt(row.count)+'</span><strong>+'+fmt(row.coins)+'</strong></div>').join('')+'</div>'+
   '<p class="pkmbx-confirm-note">'+L('Giữ cá thể chính, Shiny, đội hình, khóa, yêu thích, bản đã tính Rank, cá thể có TM hoặc Đặc tính Ẩn. Không thay đổi Rank hay Pokédex.',
    'Keeps originals, Shiny, team members, locked/favorite copies, claimed Rank credits, learned TMs and Hidden Abilities. Rank and Pokédex stay unchanged.')+'</p>'+
   '<div class="pkmbx-confirm-buttons"><button type="button" class="btn small" data-confirm-cancel>'+L('Hủy','Cancel')+'</button>'+
   '<button type="button" class="btn small gold" data-confirm-apply>'+L('Quy đổi tất cả','Sell all')+'</button></div></section>';
  boxPane.appendChild(modal);
  const cancel=modal.querySelector('[data-confirm-cancel]'),apply=modal.querySelector('[data-confirm-apply]');
  const dismiss=()=>{modal.remove();boxPane?.querySelector('#pkmbx-rank-cash:not([hidden])')?.focus({preventScroll:true});};
  cancel.onclick=dismiss;
  modal.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();dismiss();}
   if(e.key==='Tab'&&((e.shiftKey&&doc.activeElement===cancel)||(!e.shiftKey&&doc.activeElement===apply))){
    e.preventDefault();(e.shiftKey?apply:cancel).focus();
   }
  });
  apply.onclick=()=>{
   if(apply.disabled||!modal.isConnected||s!==currentSave())return;
   apply.disabled=true;
   try{
    const result=api.cashOutRankMax(plan,s);
    modal.remove();renderBox();
    G.UI?.toast?.(L('Đã quy đổi ','Sold ')+fmt(result.count)+' Pokémon · +'+fmt(result.coins)+' PokéCoins',3500);
    boxPane?.querySelector('#pkmbx-box-filter-toggle')?.focus({preventScroll:true});
   }catch(err){
    dismiss();renderBox();
    G.UI?.toast?.(L('Chưa quy đổi. Hãy kiểm tra lại kho.','No copies sold. Recheck your Box.')+' '+err.message,3500);
   }
  };
  // Safe default: controller A initially selects Cancel, not Sell all.
  cancel.focus({preventScroll:true});G.PKMSVVModalNavQA?.setFocus?.(cancel);
 }
 function ensureBox(){
  if(boxPane?.isConnected)return;
  boxPane=doc.createElement('div');boxPane.id='pkmsvv-pokebox-overlay';
  boxPane.setAttribute('translate','no');
  boxPane.innerHTML='<section class="pkmbx-panel pkmbx-hub-panel" role="dialog" aria-modal="true" aria-label="PokéBox">'+
   '<header class="pkmbx-head"><h2>◉ Pokémon</h2>'+detailBackMarkup('box')+pcTabs('box')+'<button class="btn small" id="pkmbx-close">'+L('✕ Đóng','✕ Close')+'</button></header>'+
   '<div class="pkmbx-hub-main"><div class="pkmbx-hub-left">'+
   '<aside class="pkmbx-box-sidebar" aria-label="'+L('Đội hình và bộ lọc','Ready team and filters')+'">'+
   '<div class="pkmbx-hub-team-title"><h3>'+L('Đội hình','Ready team')+'</h3><b id="pkmbx-team-count">0/6</b></div>'+
   '<div id="pkmbx-six" class="pkmbx-team-six"></div>'+
   '<div class="pkmbx-actions pkmbx-hub-tools">'+
   '<input type="search" id="pkmbx-query" autocomplete="off" aria-label="'+L('Tìm Pokémon / #Dex','Search Pokémon / #Dex')+'" placeholder="'+L('Tên / #Dex','Name / #Dex')+'"/>'+ 
   '<button type="button" class="btn small pkmbx-box-filter-toggle" id="pkmbx-box-filter-toggle" aria-expanded="false" aria-controls="pkmbx-box-filter-fields">'+L('☷ Lọc','☷ Filter')+'</button>'+
   '<button type="button" class="btn small gold" id="pkmbx-rank-cash" hidden></button>'+ 
   '<div class="pkmbx-box-filter-fields" id="pkmbx-box-filter-fields" data-open="false">'+
   '<label><input type="checkbox" id="pkmbx-favorite"/> '+L('★ Yêu thích','★ Favorites')+'</label>'+
   '<label><input type="checkbox" id="pkmbx-shiny"/> Shiny</label>'+
   '<label><input type="checkbox" id="pkmbx-ready"/> '+L('Có thể nâng Rank','Rank ready')+'</label>'+
   '<label>'+L('Gen','Gen')+': <select id="pkmbx-box-gen"><option value="0">'+L('Tất cả','All')+'</option>'+Array.from({length:9},(_,i)=>'<option value="'+(i+1)+'">Gen '+(i+1)+'</option>').join('')+'</select></label>'+
   '<button type="button" class="btn small" id="pkmbx-regional-extra" hidden></button>'+
   '<label class="pkmbx-box-sort">'+L('Sắp xếp','Sort')+': <select id="pkmbx-sort">'+
    '<option value="dex">'+L('Số Pokédex','Dex number')+'</option>'+
    '<option value="name">'+L('Tên','Name')+'</option>'+
    '<option value="rank">Rank</option>'+
    '<option value="copies">'+L('Số bản sao','Copies')+'</option>'+
    '<option value="rarity">'+L('Độ hiếm','Rarity')+'</option>'+
    '<option value="new">'+L('Mới sở hữu','Recently acquired')+'</option>'+
    '<option value="favorite">'+L('Yêu thích trước','Favorites first')+'</option></select></label>'+
   '<button type="button" class="btn small" id="pkmbx-reset-filters">'+L('Đặt lại','Reset')+'</button>'+
   '</div><span id="pkmbx-found-count" class="pkmbx-found-count" aria-live="polite"></span></div></aside>'+
   '<div class="pkmbx-box-catalog" aria-label="'+L('Kho Pokémon','Pokémon collection')+'">'+
   '<div id="pkmbx-legacy-migration" class="pkmbx-legacy-migration" hidden></div>'+
   '<nav class="pkmbx-page pkmbx-box-carousel" aria-label="'+L('Chuyển hộp Pokémon','Switch Pokémon boxes')+'">'+
   '<button type="button" class="btn small" id="pkmbx-prev" aria-label="'+L('Hộp trước','Previous box')+'">❮</button>'+
   '<div class="pkmbx-box-heading"><strong id="pkmbx-box-label">BOX 1</strong>'+
   '<span id="pkmbx-pagenum">1/1</span></div>'+
   '<button type="button" class="btn small" id="pkmbx-next" aria-label="'+L('Hộp tiếp','Next box')+'">❯</button></nav>'+
   '<div class="pkmbx-box-frame"><div class="pkmbx-grid" id="pkmbx-grid"></div></div></div></div>'+
   '<aside id="pkmbx-profile" class="pkmbx-profile"></aside></div></section>';
  doc.body.appendChild(boxPane);
  boxPane.querySelector('#pkmbx-close').onclick=closeBox;
  boxPane.querySelector('[data-pokemon-detail-back="box"]').onclick=backToList;
  bindPcTabs(boxPane);
  pokemonOrientation(true);
  boxPane.addEventListener('click',e=>{if(e.target===boxPane)closeBox();});
  const boxFilterToggle=boxPane.querySelector('#pkmbx-box-filter-toggle');
  const boxFilters=boxPane.querySelector('#pkmbx-box-filter-fields');
  boxFilterToggle.onclick=()=>{
   const open=boxFilters.dataset.open!=='true';
   boxFilters.dataset.open=String(open);
   boxFilterToggle.setAttribute('aria-expanded',String(open));captureBoxView();
  };
  boxPane.querySelector('#pkmbx-rank-cash').onclick=openRankCashConfirmation;
  boxPane.querySelector('#pkmbx-query').maxLength=100;
  boxPane.querySelector('#pkmbx-query').oninput=e=>{query=e.target.value;filterChanged();};
  boxPane.querySelector('#pkmbx-favorite').onchange=e=>{onlyFavorites=e.target.checked;filterChanged();};
  boxPane.querySelector('#pkmbx-shiny').onchange=e=>{onlyShiny=e.target.checked;filterChanged();};
  boxPane.querySelector('#pkmbx-ready').onchange=e=>{onlyRankReady=e.target.checked;filterChanged();};
  boxPane.querySelector('#pkmbx-box-gen').onchange=e=>{boxGen=Number(e.target.value);filterChanged();};
  boxPane.querySelector('#pkmbx-sort').onchange=e=>{boxSort=e.target.value;filterChanged();};
  boxPane.querySelector('#pkmbx-reset-filters').onclick=resetBoxFilters;
  const turnPage=delta=>{page=Math.max(0,page+delta);renderBox();boxPane.querySelector('#pkmbx-grid').scrollTop=0;captureBoxView();};
  boxPane.querySelector('#pkmbx-prev').onclick=()=>turnPage(-1);
  boxPane.querySelector('#pkmbx-next').onclick=()=>turnPage(1);
 }
 function renderBox(){
  if(!boxPane?.isConnected)return;
  const s=currentSave(),ready=getStored(),items=listPreview();
  boxItemsCache=items;
  refreshRankCash(s,ready);
  const q=query.trim().toLocaleLowerCase();
  const counts=new Map(),groups=new Map();
  for(const x of items){
   // Do not label normal+Shiny as x2. Only independently summoned NORMAL
   // instances count as ordinary copies; Shiny stays its own unique form.
   if(!x.shiny)counts.set(x.dex,(counts.get(x.dex)||0)+1);
   if(!groups.has(x.dex))groups.set(x.dex,[]);
   groups.get(x.dex).push(x);
  }
  // One card per species; do not destroy legacy Normal/Shiny instance records.
  // Rank checks scan individual copies. Only evaluate visible species,
  // unless an explicit Rank filter/sort requires the full collection.
  const regional=regionalGroups(s);
  for(const records of regional.values())for(const r of records)groups.set(r.formId,[{id:'regional:'+r.formId,dex:r.formId,baseDex:r.baseDex,regionalOnly:true,favorite:G.PKMSVVRegionalSelectionQA?.favorites(s).includes(r.formId),shiny:r.shiny,record:r}]);
  const ranks=new Map();
  const rankFor=x=>{
   if(x.regionalOnly)return G.PKMSVVRegionalProgressionQA?.rankState(s,x.dex)||null;
   if(!ranks.has(x.dex))ranks.set(x.dex,Hub.rankOverview(s,x));
   return ranks.get(x.dex);
  };
  const shown=[...groups.values()].filter(group=>{
   const species=group[0],f=species.regionalOnly?regionalDefinition(species.dex):null;
   const mon=f?.mon||G.DEX_BY?.[species.dex],name=f?regionalFormName(f):monName(species.dex);
   return (!boxGen||(f?regionalGen(f):mon?.gen)===boxGen)&&(!onlyFavorites||group.some(x=>x.favorite))&&
    (!onlyShiny||group.some(x=>x.shiny))&&(!onlyRankReady||group.some(x=>(ready||x.regionalOnly)&&rankFor(x)?.canRank))&&
    (!q||String(name).toLocaleLowerCase().includes(q)||String(f?regionalDexNumber(f):species.dex).includes(q)||!!f&&String(f.baseDex).includes(q));
  }).map(group=>{
   const chosen=group.find(x=>x.id===focused);
   if(group[0].regionalOnly)return group[0];
   return (onlyShiny?group.find(x=>x.shiny):null)||chosen||
    group.find(x=>x.dex===Number(s?.partner)&&x.shiny===!!s?.partnerShiny)||
    group.find(x=>!x.shiny)||group[0];
  });
  const boxName=x=>x.regionalOnly?regionalFormName(regionalDefinition(x.dex)):monName(x.dex);
  const boxMon=x=>x.regionalOnly?regionalDefinition(x.dex)?.mon:G.DEX_BY?.[x.dex];
  const dexOrder=(a,b)=>{const fa=a.regionalOnly?regionalDefinition(a.dex):null,fb=b.regionalOnly?regionalDefinition(b.dex):null;return (fa?regionalGen(fa):boxMon(a)?.gen||0)-(fb?regionalGen(fb):boxMon(b)?.gen||0)||(fa?regionalDexNumber(fa):a.dex)-(fb?regionalDexNumber(fb):b.dex)||a.dex-b.dex;};
  // The national owned/shiny ledgers store real acquisition dates. Old
  // receipts (including regional forms) without dates sort last, by Dex.
  const dateFor=x=>x.regionalOnly?0:Math.max(0,...[s?.owned?.[x.dex]?.at,s?.shiny?.[x.dex]?.at].filter(n=>typeof n==='number'&&Number.isFinite(n)&&n>0));
  const favoriteFor=x=>groups.get(x.dex)?.some(it=>it.favorite)?1:0;
  shown.sort((a,b)=>{
   if(boxSort==='new')return dateFor(b)-dateFor(a)||dexOrder(a,b);
   if(boxSort==='favorite')return favoriteFor(b)-favoriteFor(a)||dexOrder(a,b);
   if(boxSort==='name')return String(boxName(a)).localeCompare(String(boxName(b)))||dexOrder(a,b);
   if(boxSort==='rank')return (rankFor(b)?.rank||0)-(rankFor(a)?.rank||0)||dexOrder(a,b);
   if(boxSort==='copies')return (counts.get(b.dex)||0)-(counts.get(a.dex)||0)||dexOrder(a,b);
   if(boxSort==='rarity')return (Number(boxMon(b)?.rarity)||0)-(Number(boxMon(a)?.rarity)||0)||dexOrder(a,b);
   return dexOrder(a,b);
  });
  const pages=Math.max(1,Math.ceil(shown.length/PAGE));page=Math.max(0,Math.min(page,pages-1));
  const selected=G.PKMSVVRegionalSelectionQA?.current?.()?null:ready?Hub.active(s)?.id:
   items.find(x=>x.dex===Number(s?.partner)&&x.shiny===!!s?.partnerShiny)?.id;
  const grid=boxPane.querySelector('#pkmbx-grid');grid.replaceChildren();
  const members=new Set(Hub.team(s));
  for(const x of shown.slice(page*PAGE,(page+1)*PAGE))
   grid.appendChild(x.regionalOnly?regionalSlot(x,x.record):slot(x,selected,!ready,members,rankFor(x),counts.get(x.dex)||1));
  // Real PC-style boxes keep the same 6-column capacity and visible empty
  // slots instead of a floating list of cards.
  if(shown.length){
   const visibleCount=shown.slice(page*PAGE,(page+1)*PAGE).length;
   for(let i=visibleCount;i<PAGE;i++){
    const emptySlot=doc.createElement('div');emptySlot.className='pkmbx-empty-slot';
    emptySlot.setAttribute('aria-hidden','true');grid.appendChild(emptySlot);
   }
  }
  if(!shown.length){
   const empty=doc.createElement('p');empty.className='pkmbx-box-empty';
   empty.textContent=onlyRankReady&&!ready?
     L('Save cũ chưa lưu số bản trùng. Hãy chuyển PokéBox để theo dõi Chiêu mộ mới.',
       'Old save does not track duplicates. Migrate PokéBox to track future Recruitment pulls.'):
    onlyRankReady?L('Chưa có Pokémon đủ nguyên liệu nâng Rank.','No Pokémon has enough eligible Rank materials.'):
    L('Không tìm thấy Pokémon phù hợp.','No matching Pokémon found.');
   grid.appendChild(empty);
  }
  boxPane.querySelector('#pkmbx-found-count').textContent=shown.length+' / '+groups.size+' '+L('loài','species');
  const banner=boxPane.querySelector('#pkmbx-legacy-migration');
  banner.hidden=ready;
  if(!ready){
   banner.innerHTML='<strong>'+L('Save cũ chưa theo dõi Pokémon quay trùng.','This older save does not track individual duplicates.')+'</strong>'+
    '<span>'+L('Các lượt Chiêu mộ cũ không có nhật ký cá thể nên không thể khôi phục số bản trùng. Bạn có thể kích hoạt ngay, hoặc game sẽ sao lưu và tự kích hoạt PokéBox khi quay Chiêu mộ mới thành công.',
      'Past Recruitment duplicates without individual IDs cannot be reconstructed. Activate now, or the game will safely back up and activate PokéBox on your next successful Recruitment purchase.')+'</span>'+
    '<button type="button" class="btn small" id="pkmbx-activate-migration">'+
    L('💾 Sao lưu và kích hoạt PokéBox','💾 Back up & activate PokéBox')+'</button>';
   banner.querySelector('button').onclick=migrateLegacyFromBox;
  }
  if(!focused||(!items.some(x=>x.id===focused)&&!regionalRecord(s,regionalFocus())))focused=selected||items[0]?.id||shown[0]?.id||null;
  boxPane.querySelector('#pkmbx-box-label').textContent='BOX '+(page+1)+' · '+
   L('Kho Pokémon','Collection');
  boxPane.querySelector('#pkmbx-pagenum').textContent=(page+1)+' / '+pages;
  boxPane.querySelector('#pkmbx-prev').disabled=page===0;
  boxPane.querySelector('#pkmbx-next').disabled=page>=pages-1;
  renderTeam(boxPane,s,items);
  renderStats(boxPane,focusedItem(),ready);
  renderRegionalBox(s);refreshRegionalExtra(s,items);
 }
 // Shared in-game PC window: Pokédex is the FIRST PC tab, not a separate
 // home-menu button or a Windows-only feature.
 function pcTabs(selected){
  const tab=(id,label)=>'<button type="button" class="btn small pkmbx-pc-tab'+
   (selected===id?' gold':'')+'" data-pc-tab="'+id+'" role="tab" aria-selected="'+
   String(selected===id)+'">'+label+'</button>';
  return '<nav class="pkmbx-pc-tabs" role="tablist" aria-label="'+L('Pokémon · L1/R1 chuyển tab','Pokémon · L1/R1 switches tabs')+'" title="'+L('L1 / R1: PokéBox ↔ Pokédex ↔ Nâng cấp','L1 / R1: PokéBox ↔ Pokédex ↔ Upgrades')+'">'+
   tab('box','📦 PokéBox')+
   tab('dex',pokedexIcon()+' Pokédex')+
   tab('upgrade','⬆️ '+L('Nâng cấp','Upgrades'))+'</nav>';
 }
 function bindPcTabs(parent){
  for(const button of parent.querySelectorAll('[data-pc-tab]'))
   button.onclick=()=>{if(!detailView)showPC(button.dataset.pcTab);};
 }
 // The legacy upgrade economy is authoritative. This tab is navigation only:
 // save.pupg = one Pokémon; save.globalUpgrades = all Pokémon.
 function openLegacyUpgrade(kind){
  const single=kind==='single';
  const fn=single?(G.MenuUI?.openUpgrades||G.PKMSVVUpgradeChooser?.open):G.GlobalPowerUI?.open;
  if(typeof fn!=='function'){
   alert(L('Bảng nâng cấp chưa sẵn sàng trong bản thử nghiệm này.','Upgrade screen is unavailable in this QA build.'));
   return false;
  }
  closeBox();
  if(single&&typeof G.MenuUI?.openUpgrades==='function'){
   G.PKMSVVUpgradeChooser.openIndividual(()=>{openPC('upgrade');requestAnimationFrame(()=>$('pkmbx-upgrade-single')?.focus());});
  }else if(single){
   G.PKMSVVUpgradeChooser.open();
  }else{
   G.GlobalPowerUI.open();
  }
  return true;
 }
 function ensureUpgrades(){
  if(upgradePane?.isConnected)return;
  upgradePane=doc.createElement('div');
  upgradePane.id='pkmbx-upgrade-overlay';
  upgradePane.className='pkmbx-upgrades-inside-pokemon';
  upgradePane.hidden=true;
  upgradePane.setAttribute('translate','no');
  upgradePane.innerHTML='<section class="pkmbx-panel pkmbx-upgrade-panel" role="region" aria-label="'+L('Nâng cấp Pokémon','Pokémon upgrades')+'">'+
   '<header class="pkmbx-head"><h2>◉ Pokémon</h2>'+pcTabs('upgrade')+'<button type="button" class="btn small" id="pkmbx-upgrade-close">'+L('✕ Đóng','✕ Close')+'</button></header>'+
   '<div class="pkmbx-upgrade-heading"><h3>'+L('Nâng cấp Pokémon','Pokémon upgrades')+'</h3></div>'+
   '<div class="pkmbx-upgrade-options">'+
   '<article class="pkmbx-upgrade-option"><h4>'+L('Nâng cấp từng Pokémon','Individual Pokémon')+'</h4>'+
   '<p>'+L('Áp dụng cho Pokémon đang chọn; dùng điểm nâng cấp và PokéCoins như trước.','Applies to your selected Pokémon using the existing PokéCoins economy.')+'</p>'+
   '<p id="pkmbx-upgrade-single-info"></p><button type="button" class="btn gold" id="pkmbx-upgrade-single">'+L('Mở nâng cấp riêng','Open individual upgrades')+'</button></article>'+
   '<article class="pkmbx-upgrade-option"><h4>'+L('Nâng cấp toàn đội','Team upgrades')+'</h4>'+
   '<p>'+L('Thưởng vĩnh viễn cho toàn bộ Pokémon, lưu riêng với nâng cấp từng con.','Permanent bonuses for every Pokémon, stored independently.')+'</p>'+
   '<p id="pkmbx-upgrade-team-info"></p><button type="button" class="btn gold" id="pkmbx-upgrade-team">'+L('Mở nâng cấp toàn đội','Open team upgrades')+'</button></article></div>'+
   '<p class="pkmbx-upgrade-footnote">'+L('Nâng Rank trong PokéBox là hệ thống riêng, không thay thế các nâng cấp hiện có.','PokéBox Rank is separate and does not replace existing upgrades.')+'</p></section>';
  boxPane.appendChild(upgradePane);
  bindPcTabs(upgradePane);
  upgradePane.querySelector('#pkmbx-upgrade-close').onclick=closeBox;
  upgradePane.querySelector('#pkmbx-upgrade-single').onclick=()=>openLegacyUpgrade('single');
  upgradePane.querySelector('#pkmbx-upgrade-team').onclick=()=>openLegacyUpgrade('team');
 }
 function renderUpgrades(){
  if(!upgradePane?.isConnected)return;
  const s=currentSave()||{},dex=Number(s.partner);
  const name=monName(dex)||('#'+dex);
  const money=Number.isFinite(Number(s.coins))?Number(s.coins).toLocaleString(G.I18n?.lang==='en'?'en-US':'vi-VN'):'—';
  upgradePane.querySelector('#pkmbx-upgrade-single-info').textContent=
   L('Đang chọn: ','Selected: ')+name+' · '+L('PokéCoins: ','PokéCoins: ')+money;
  upgradePane.querySelector('#pkmbx-upgrade-team-info').textContent=
   L('PokéCoins hiện có: ','Available PokéCoins: ')+money;
 }
 function showPC(which,detail=false){
  if(!boxPane?.isConnected)return;
  const target=['box','dex','upgrade'].includes(which)?which:'box';
  boxPane.querySelector('#pkmbx-rank-cash-confirm')?.remove();
  // A just-created overlay has not rendered its list yet. Preserve the
  // saved scroll/filter preferences until the first real layout exists.
  if(boxPane.dataset.pkmbxScreen)rememberList();
  if(target==='dex')ensureDex();
  if(target==='upgrade')ensureUpgrades();
  const hubPanel=boxPane.querySelector('.pkmbx-hub-panel');
  if(hubPanel)hubPanel.hidden=target!=='box';
  if(dexPane?.isConnected)dexPane.hidden=target!=='dex';
  if(upgradePane?.isConnected)upgradePane.hidden=target!=='upgrade';
  for(const button of boxPane.querySelectorAll('[data-pc-tab]')){
   const on=button.dataset.pcTab===target;
   button.classList.toggle('gold',on);
   button.setAttribute('aria-selected',String(on));
  }
  const nextDetail=detail===true&&target!=='upgrade';
  detailOrigin=nextDetail?(detailOrigin||target):null;
  detailView=nextDetail;
  syncDetailLayout();
  if(target==='dex'){renderDex();if(!detailView)dexPane.querySelector('#pkmbx-dex-list').scrollTop=dexListScroll;}
  else if(target==='upgrade'){
   renderUpgrades();
   // Restore the entry view, not a stale position below the action buttons.
   upgradePane.scrollTop=0;
   upgradePane.querySelector('.pkmbx-upgrade-panel').scrollTop=0;
   boxPane.scrollTop=0;
  }
  else{renderBox();if(!detailView)restoreBoxScroll();}
  if(detailView){
   const pane=target==='dex'?dexPane:boxPane;
   pane.querySelector(target==='dex'?'#pkmbx-dex-details':'#pkmbx-profile').scrollTop=0;
   pane.querySelector('[data-pokemon-detail-back]:not([hidden])')?.focus({preventScroll:true});
  }
  G.PKMSVVPippiGuide?.openFeature?.(target);
 }
 // Controller shoulder navigation works in the SAME overlay, preserving the
 // focused Pokémon, filters, search and team. No save mutation, no recreation.
 const PC_TAB_ORDER=Object.freeze(['box','dex','upgrade']);
 function currentTab(){
  if(!boxPane?.isConnected)return null;
  if(dexPane?.isConnected&&!dexPane.hidden)return 'dex';
  if(upgradePane?.isConnected&&!upgradePane.hidden)return 'upgrade';
  return 'box';
 }
 function cycleTab(step){
  const now=currentTab();
  if(!now||detailView)return false;
  const move=Number(step);
  if(!Number.isFinite(move)||move===0)return false;
  const at=PC_TAB_ORDER.indexOf(now);
  const next=PC_TAB_ORDER[(at+(move>0?1:-1)+PC_TAB_ORDER.length)%PC_TAB_ORDER.length];
  showPC(next);
  return currentTab()===next;
 }
 function openPC(target='dex',nextView='info'){
  if(!currentSave())return;
  G.PKMSVVLegendaryRaidRewardsQA?.repairLocalBox?.();
  closeBox();
  view=(['rank','info'].includes(nextView)||nextView==='mastery'&&G.PKMSVVBigUpdateQA)?nextView:'info';
  const prefs=readBoxView();
  query=typeof prefs.query==='string'?prefs.query.slice(0,100):'';
  onlyFavorites=prefs.onlyFavorites===true;onlyShiny=prefs.onlyShiny===true;onlyRankReady=prefs.onlyRankReady===true;
  boxGen=Number.isInteger(prefs.boxGen)&&prefs.boxGen>=0&&prefs.boxGen<=9?prefs.boxGen:0;
  boxSort=BOX_SORTS.includes(prefs.boxSort)?prefs.boxSort:'dex';
  page=Number.isInteger(prefs.page)&&prefs.page>=0&&prefs.page<10000?prefs.page:0;
  boxScroll=prefs.boxScroll&&typeof prefs.boxScroll==='object'?prefs.boxScroll:{};
  boxFilterOpen=prefs.boxFilterOpen===true;
  const s=currentSave();
  try{G.PKMSVVBox2?.autoRankAll?.(s);}catch(e){console.warn('[Auto Rank]',e);}
  if(G.V4Tower&&getStored()){
   try{
    const sale=G.PKMSVVBox2?.settleOverflow?.(s);
    if(sale){
     G.UI?.refreshCoins?.();
     G.UI?.toast?.(L('Đã đổi ','Converted ')+sale.count+L(' bản dư · +',' extra copies · +')+sale.coins.toLocaleString(G.I18n?.lang==='vi'?'vi-VN':'en-US')+' PokéCoins',3500);
    }
   }catch(e){G.UI?.toast?.(L('Không thể lưu. Đã giữ nguyên kho.','Save failed. Box unchanged.'));}
  }
  const active=G.PKMSVVRegionalSelectionQA?.current?.(),items=listPreview();
  regionalPalette.clear();regionalDexFocus=null;
  const remembered=typeof prefs.focused==='string'&&prefs.focused.length<128?prefs.focused:null;
  const exists=remembered&&(items.some(x=>x.id===remembered)||(/^regional:[0-9]+$/.test(remembered)&&regionalRecord(s,Number(remembered.slice(9)))));
  focused=exists?remembered:active?'regional:'+active.formId:
   Hub.active(s)?.id||items.find(x=>x.dex===Number(s?.partner)&&x.shiny===!!s?.partnerShiny)?.id||null;
  ensureBox();syncBoxControls();
  // Explicit Rank/Mastery shortcuts still open the requested detail.
  showPC(target,target==='box'&&view!=='info');
 }
 function openBox(nextView='info'){openPC('box',nextView);}
 function openUpgrades(){if(!boxPane?.isConnected)openPC('upgrade');else showPC('upgrade');}
 function closeBox(){const wasOpen=!!boxPane?.isConnected;captureBoxView();boxPane?.remove();boxPane=null;dexPane=null;upgradePane=null;detailView=false;detailOrigin=null;dexListScroll=0;if(wasOpen)pokemonOrientation(false);}
 function evoRules(){
  return G.PKMSVV_EVOLUTION_DATA?.rules||[];
 }
 function evoLabel(r){
  if(G.PKMSVVEvo?.requirement)return G.PKMSVVEvo.requirement(r);
  if(G.I18n?.lang!=='en')return G.PKMSVVEvo?.requirement?.(r)||L('Điều kiện đặc biệt','Special condition');
  const parts=[];
  if(r.level)parts.push('Lv. '+r.level);
  if(r.item)parts.push('Item: '+r.item.replaceAll('-',' '));
  if(r.friendship)parts.push('Friendship '+r.friendship);
  if(r.knownMove)parts.push('Move: '+r.knownMove.replaceAll('-',' '));
  if(r.time)parts.push('Time: '+r.time);
  return parts.join(' · ')||'Special evolution requirement';
 }
 function ensureDex(){
  if(dexPane?.isConnected)return;
  const genOptions=Array.from({length:9},(_,i)=>'<option value="'+(i+1)+'">Gen '+(i+1)+'</option>').join('');
  const typeOptions=Object.keys(typeVi).sort().map(t=>'<option value="'+clean(t)+'">'+clean(typeName(t))+'</option>').join('');
  dexPane=doc.createElement('div');dexPane.id='pkmbx-dex-overlay';
  dexPane.className='pkmbx-dex-inside-pc';dexPane.setAttribute('translate','no');dexPane.hidden=true;
  dexPane.innerHTML='<section class="pkmbx-panel pkmbx-dex-panel" role="dialog" aria-modal="true" aria-label="Pokédex">'+
   '<header class="pkmbx-head"><h2>◉ Pokémon</h2>'+detailBackMarkup('dex')+pcTabs('dex')+'<button class="btn small" id="pkmbx-dex-close">'+L('✕ Đóng','✕ Close')+'</button></header>'+


   '<div class="pkmbx-dex-toolbar"><input id="pkmbx-dex-search" type="search" autocomplete="off" placeholder="'+L('Tìm tên Pokémon hoặc số Pokédex','Search Pokémon name or Dex number')+'"/>'+
   '<button type="button" class="btn small" id="pkmbx-dex-discovered" aria-pressed="false">'+L('✓ Đã phát hiện','✓ Discovered')+'</button>'+ 
   '<button type="button" class="btn small" id="pkmbx-dex-fav" aria-pressed="false">'+L('☆ Yêu thích','☆ Favorites')+'</button>'+
   '<button type="button" class="btn small" id="pkmbx-dex-sort-toggle" aria-expanded="false">'+L('☷ Sắp xếp / Lọc','☷ Sort / Filter')+'</button></div>'+
   '<div class="pkmbx-dex-filters" id="pkmbx-dex-filters" hidden>'+
   '<label>'+L('Thế hệ','Generation')+'<select id="pkmbx-dex-gen"><option value="0">'+L('Tất cả Gen','All generations')+'</option>'+genOptions+'</select></label>'+
   '<label>'+L('Tình trạng','Collection')+'<select id="pkmbx-dex-status"><option value="all">'+L('Tất cả','All')+'</option>'+
    '<option value="owned">'+L('Đã phát hiện','Discovered')+'</option><option value="missing">'+L('Chưa đánh bại','Not defeated')+'</option><option value="shiny">Shiny</option></select></label>'+
   '<label>'+L('Độ hiếm','Rarity')+'<select id="pkmbx-dex-rarity"><option value="0">'+L('Tất cả độ hiếm','All rarities')+'</option>'+
    [1,2,3,4,5].map((n)=>'<option value="'+n+'">'+L(['','Thường','Khá hiếm','Hiếm','Sử thi','Huyền thoại'][n],['','Common','Uncommon','Rare','Epic','Legendary'][n])+'</option>').join('')+'</select></label>'+
   '<label>'+L('Hệ','Type')+'<select id="pkmbx-dex-type"><option value="">'+L('Tất cả hệ','All types')+'</option>'+typeOptions+'</select></label>'+
   '<label>'+L('Thứ tự','Sort')+'<select id="pkmbx-dex-order"><option value="num">'+L('Số Pokédex','Dex number')+'</option>'+
   '<option value="name">'+L('Tên','Name')+'</option><option value="rar">'+L('Độ hiếm','Rarity')+'</option>'+
   '<option value="new">'+L('Mới thu thập','Recently caught')+'</option><option value="used">'+L('Chơi nhiều nhất','Most used')+'</option></select></label>'+
   '<button type="button" class="btn small" id="pkmbx-dex-clear">'+L('Xóa lọc','Clear filters')+'</button>'+
   '<button type="button" class="btn small" id="pkmbx-dex-sort-close">'+L('✕ Đóng bộ lọc','✕ Close filters')+'</button></div>'+
   '<p class="pkmbx-dex-count" id="pkmbx-dex-count"></p>'+
   '<div class="pkmbx-dex-main"><div class="pkmbx-dex-results"><div id="pkmbx-dex-list" class="pkmbx-dex-grid"></div>'+
    '<nav class="pkmbx-page"><button class="btn small" id="pkmbx-dex-prev">◀</button><span id="pkmbx-dex-pages">1/1</span><button class="btn small" id="pkmbx-dex-next">▶</button></nav></div>'+
   '<aside id="pkmbx-dex-details" class="pkmbx-profile"></aside></div></section>';
  boxPane.appendChild(dexPane);
  dexPane.querySelector('#pkmbx-dex-close').onclick=closeBox;
  for(const [id,value] of [['search',dexQuery],['gen',String(dexGen)],['status',dexStatus],['rarity',String(dexRarity)],['type',dexType],['order',dexSort]])
   dexPane.querySelector('#pkmbx-dex-'+id).value=value;
  dexPane.querySelector('[data-pokemon-detail-back="dex"]').onclick=backToList;
  bindPcTabs(dexPane);
  const field=(id,fn)=>{dexPane.querySelector(id).onchange=e=>{fn(e.target.value);dexPage=0;renderDex();};};
  dexPane.querySelector('#pkmbx-dex-search').oninput=e=>{dexQuery=e.target.value;dexPage=0;renderDex();};
  field('#pkmbx-dex-gen',v=>dexGen=Number(v));
  field('#pkmbx-dex-status',v=>dexStatus=v);
  field('#pkmbx-dex-rarity',v=>dexRarity=Number(v));
  field('#pkmbx-dex-type',v=>dexType=v);
  field('#pkmbx-dex-order',v=>dexSort=v);
  dexPane.querySelector('#pkmbx-dex-discovered').onclick=()=>{
   dexStatus=dexStatus==='owned'?'all':'owned';dexPage=0;
   dexPane.querySelector('#pkmbx-dex-status').value=dexStatus;
   renderDex();
  };
  dexPane.querySelector('#pkmbx-dex-fav').onclick=()=>{dexFavorites=!dexFavorites;dexPage=0;renderDex();};
  const panel=dexPane.querySelector('#pkmbx-dex-filters'),toggle=dexPane.querySelector('#pkmbx-dex-sort-toggle');
  const show=on=>{panel.hidden=!on;toggle.setAttribute('aria-expanded',String(on));};
  toggle.onclick=()=>show(panel.hidden);
  dexPane.querySelector('#pkmbx-dex-sort-close').onclick=()=>show(false);
  dexPane.querySelector('#pkmbx-dex-clear').onclick=()=>{
   dexQuery='';dexGen=0;dexRarity=0;dexStatus='all';dexType='';dexSort='num';dexFavorites=false;dexPage=0;
   for(const id of ['#pkmbx-dex-search','#pkmbx-dex-gen','#pkmbx-dex-rarity','#pkmbx-dex-status','#pkmbx-dex-type','#pkmbx-dex-order'])
    dexPane.querySelector(id).value=id==='#pkmbx-dex-search'?'':id==='#pkmbx-dex-status'?'all':id==='#pkmbx-dex-order'?'num':id==='#pkmbx-dex-type'?'':'0';
   renderDex();show(false);
  };
  dexPane.querySelector('#pkmbx-dex-prev').onclick=()=>{dexPage--;renderDex();};
  dexPane.querySelector('#pkmbx-dex-next').onclick=()=>{dexPage++;renderDex();};
 }
 function pokedexIcon(){
  // Editable vector inspired by the classic Gen 1 red handheld Pokédex.
  return '<svg class="pkmbx-gen1-icon" viewBox="0 0 48 48" width="39" height="39" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
   '<rect x="6" y="2" width="35" height="44" rx="5" fill="#d72e39" stroke="#631b30" stroke-width="2"/>'+
   '<rect x="10" y="6" width="27" height="4" rx="2" fill="#f57c79"/>'+
   '<circle cx="14" cy="17" r="5" fill="#b9efff" stroke="#31506a" stroke-width="2"/>'+
   '<circle cx="25" cy="15" r="2" fill="#64d8ba"/><circle cx="32" cy="15" r="2" fill="#f6c36b"/>'+
   '<rect x="10" y="23" width="27" height="13" rx="2" fill="#203c4d" stroke="#7bdbcd" stroke-width="2"/>'+
   '<rect x="14" y="26" width="19" height="7" rx="1" fill="#6ed0b6"/>'+
   '<path d="M16 30h15" stroke="#2a725e" stroke-width="2"/>'+
   '<rect x="12" y="39" width="12" height="3" rx="1" fill="#293b4b"/>'+
   '<circle cx="32" cy="40" r="3" fill="#f5d36f" stroke="#5c3040"/>'+
   '</svg>';
 }
 // The form catalogue is a separate read-only visual inventory. It must
 // never feed a regional web sprite key to ownership, Rank, recruitment,
 // region pools, save migration or the normal species evolution actions.
 function regionalFormName(f){
  if(!f)return '—';
  if(G.PKMSVVRegionalActorsQA?.name)return G.PKMSVVRegionalActorsQA.name(f);
  return monName(f.baseDex)+' '+f.region.charAt(0).toUpperCase()+f.region.slice(1)+
   (f.slug.includes('aqua-breed')?L(' (Thủy)',' (Aqua)'):f.slug.includes('blaze-breed')?L(' (Hỏa)',' (Blaze)'):f.slug.includes('combat-breed')?L(' (Chiến đấu)',' (Combat)'):'');
 }
 function regionalOwnedState(s){
  const api=G.PKMSVVRegionalOwnershipQA;
  if(!api||!G.PKMSVV_REGIONAL_FORMS_QA)return null;
  try{return {owned:api.owned(s?.[api.FIELD]),invalid:false};}
  catch(_){return {owned:[],invalid:true};}
 }
 // Merge regional ownership into the visible species grid only.
 // The national ledger, Rank copies and team IDs stay independent.
 function regionalFocus(){return typeof focused==='string'&&/^regional:[0-9]+$/.test(focused)?Number(focused.slice(9)):null;}
 function regionalDefinition(id){return G.PKMSVV_REGIONAL_FORMS_QA?.forms?.find(f=>f.id===id);}
 function regionalDexNumber(f){return f?.pkmsvvDex||f?.sourceDex;}
 function regionalGen(f){return ({alola:7,galar:8,hisui:8,paldea:9})[f?.region]||0;}
 function regionalGroups(s){
  const out=new Map();
  for(const r of regionalOwnedState(s)?.owned||[]){
   if(!regionalDefinition(r.formId))continue;
   if(!out.has(r.baseDex))out.set(r.baseDex,[]);
   out.get(r.baseDex).push(r);
  }
  return out;
 }
 function regionalRecord(s,id){
  if(!Number.isSafeInteger(id))return null;
  return (regionalOwnedState(s)?.owned||[]).find(r=>r.formId===id&&regionalDefinition(id))||null;
 }
 function regionalVariant(r){
  if(onlyShiny&&r.shiny)return true;
  const preview=regionalPalette.get(r.formId);
  if(typeof preview==='boolean'&&r[preview?'shiny':'normal'])return preview;
  const active=G.PKMSVVRegionalSelectionQA?.current?.();
  return active?.formId===r.formId?active.shiny:!r.normal;
 }
 function regionalSlot(it,r){
  const f=regionalDefinition(r.formId),active=G.PKMSVVRegionalSelectionQA?.current?.(),shiny=regionalVariant(r);
  const chosen=active?.formId===f.id&&active.shiny===shiny;
  const b=doc.createElement('button');b.type='button';b.dataset.boxId=it.id;b.dataset.dex=String(f.id);
  b.dataset.regionalBase=String(f.baseDex);b.dataset.regionalFormId=String(f.id);
  b.className='pkmbx-slot pkmbx-hub-slot pkmbx-regional-slot'+(focused===it.id?' focused':'')+(chosen?' selected':'');
  const plan=G.PKMSVVRegionalProgressionQA.rankState(currentSave(),f.id);
  b.classList.toggle('rank-ready',plan.canRank);
  b.innerHTML='<canvas width="76" height="76"></canvas><span class="pkmbx-name">'+clean(regionalFormName(f))+'</span><small>#'+regionalDexNumber(f)+(shiny?' ✨':'')+'</small>'+
   '<span class="pkmbx-slot-meta" data-regional-rank-stars="'+plan.rank+'">'+rankStars(plan.rank)+'</span>'+
   (plan.copies>1?'<span class="pkmbx-stack pkmbx-stack-count">×'+plan.copies+'</span>':'')+
   '<span class="pkmbx-mini-icons">'+(G.PKMSVVRegionalSelectionQA?.favorites(currentSave()).includes(f.id)?'★ ':'')+((G.PKMSVVRegionalSelectionQA?.team(currentSave())||[]).some(x=>x.formId===f.id&&x.shiny===shiny)?'⑥ ':'')+(chosen?'✓':'')+'</span>';
  b.setAttribute('aria-label',regionalFormName(f)+(shiny?' Shiny':''));b.onclick=()=>chooseFocus(it.id);
  draw(b.querySelector('canvas'),f.id,shiny);return b;
 }
 function regionalStatsMarkup(f){
  const m=f.mon,rows=[
   ['hp','♥',L('Máu','HP'),m.hp,255],['damage','✦',L('Sát thương cơ bản','Base attack'),m.atk,2],
   ['speed','➤',L('Tốc độ','Speed'),m.spd,255],['defense','▣',L('Phòng thủ','Defense'),m.df,255],
   ['spdef','◇',L('Đặc thủ','Sp. Def'),m.sd,255]
  ];
  return '<section class="pkmbx-hub-stats" data-regional-stats><h3>▥ '+L('Chỉ số','Stats')+'</h3>'+
   rows.map(([key,icon,label,v,max])=>'<div class="pkmbx-stat-meter" data-stat="'+key+'" data-value="'+v+'"><span class="pkmbx-meter-label"><i aria-hidden="true">'+icon+'</i>'+label+'</span><span class="pkmbx-meter-track" role="progressbar" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="'+Math.max(max,v)+'" aria-valuenow="'+v+'"><span class="pkmbx-meter-fill pkmbx-meter-'+key+'" style="width:'+Math.min(100,v/max*100).toFixed(1)+'%"></span></span><strong>'+clean(String(v))+'</strong></div>').join('')+
   '<p class="pkmbx-stat-caption">'+L('Hệ số chiêu vật lý: ','Physical move multiplier: ')+m.pa+' · '+L('Hệ số chiêu đặc biệt: ','Special move multiplier: ')+m.sa+'</p></section>';
 }
 function regionalMoveName(id){const move=G.Moves?.BY_ID?.[id];return move?(G.T?.(move.name,'move')||id):id;}
 function regionalSkillsMarkup(f){
  const m=f.mon,start=G.Moves?.startFor?.(m),pool=[...new Set(G.Moves?.poolFor?.(m)||[])].filter(id=>G.Moves?.BY_ID?.[id]&&(!G.Moves.BY_ID[id].only?.length||G.Moves.BY_ID[id].only.includes(f.id)));
  const ability=G.PKMSVVRegionalActorsQA?.defaultAbility?.(f)||'',possibilities=(f.abilities||[]).filter(Boolean);
  return '<section class="pkmbx-hub-info pkmbx-regional-skills" data-regional-skills><h3>'+L('Kỹ năng và đặc tính','Moves and Ability')+'</h3>'+
   '<p data-regional-starter="'+clean(start||'')+'"><b>'+L('Chiêu khởi đầu','Starting move')+':</b> '+clean(start?regionalMoveName(start):'—')+'</p>'+
   '<details><summary>'+L('Kho chiêu theo hệ','Type-based move pool')+' ('+pool.length+')</summary><div class="pkmbx-regional-moves">'+pool.map(id=>'<span data-regional-move="'+clean(id)+'">'+clean(regionalMoveName(id))+'</span>').join('')+'</div></details>'+
   '<p data-regional-ability="'+clean(ability)+'"><b>'+L('Đặc tính mặc định','Default Ability')+':</b> '+clean(ability?abilityName(ability):L('Chưa hỗ trợ','Not supported'))+'</p>'+
   (ability?'<p class="pkmbx-ability-effect">'+clean(abilityBenefit(ability,f.id,m))+'</p>':'')+
   '<p><b>'+L('Đặc tính của hình thái','Form abilities')+':</b> '+clean(possibilities.map(id=>G.ABIL?.[id]?abilityName(id):id).join(', ')||'—')+'</p>'+
   '<p class="pkmbx-hint">'+L('Kho chiêu lấy từ hệ của hình thái này. Chưa hỗ trợ đổi Tính cách, Đặc tính hoặc TM cho hình thái vùng.','The move pool follows this form’s types. Changing its Nature or Ability and teaching TMs are not supported yet.')+'</p></section>';
 }
 function regionalHeroMarkup(f,shiny,owned){
  const types=f.mon.types.map(t=>'<span class="pkmbx-type-pill" style="--pkmbx-pill:'+(TYPE_FRAME_COLORS[t]||TYPE_FRAME_COLORS.normal)+'">'+clean(typeName(t))+'</span>').join('');
  return '<div class="pkmbx-hub-hero"><div class="pkmbx-hero-title"><strong>PKMSVV #'+regionalDexNumber(f)+' · '+clean(regionalFormName(f))+'</strong><span>Gen '+regionalGen(f)+' · '+f.region+' · National #'+f.baseDex+' · '+(owned?L('Đã sở hữu','Owned'):L('Chưa sở hữu','Not owned'))+(shiny?' ✨ Shiny':'')+'</span></div><div class="pkmbx-hero-stage"><canvas data-regional-hero="'+f.id+'" width="176" height="176"></canvas><div class="pkmbx-type-pills">'+types+'</div></div></div>';
 }
 function openRegionalDex(id){const f=regionalDefinition(id);if(!f)return;regionalDexFocus=id;dexShinyView=false;infoDex=f.baseDex;showPC('dex',true);}
 function openNationalDex(id){
  regionalDexFocus=null;infoDex=id;dexShinyView=false;
  showPC('dex',true);
 }
 function openRelatedForm(id){if(regionalRecord(currentSave(),id)){focused='regional:'+id;showPC('box',true);}else openRegionalDex(id);}
 function openRelatedNational(id){
  const items=listPreview(),it=items.find(x=>x.dex===id&&!x.shiny)||items.find(x=>x.dex===id);
  if(it){focused=it.id;showPC('box',true);}else openNationalDex(id);
 }
 function relatedButton(host,label,attribute,id,onClick){
  const b=doc.createElement('button');b.type='button';b.className='btn small';b.setAttribute(attribute,String(id));b.textContent=label;b.onclick=onClick;host.append(b);
 }
 function renderRegionalLinks(host,f){
  const forms=G.PKMSVV_REGIONAL_FORMS_QA?.forms||[],s=currentSave(),links=doc.createElement('section');
  links.className='pkmbx-regional-links';links.innerHTML='<h3>'+L('Hình thái liên quan','Related forms')+'</h3>';
  relatedButton(links,String(monName(f.baseDex))+' · '+L('Dạng gốc','Base form'),'data-regional-national-link',f.baseDex,()=>openRelatedNational(f.baseDex));
  for(const other of forms.filter(x=>x.baseDex===f.baseDex&&x.id!==f.id))relatedButton(links,regionalFormName(other)+(regionalRecord(s,other.id)?' ✓':''),'data-regional-link',other.id,()=>openRelatedForm(other.id));
  host.append(links);
  const routes=(G.PKMSVVRegionalProgressionQA?.RULES||[]).filter(r=>r.from===f.id||r.to===f.id);
  const evolution=doc.createElement('section');evolution.className='pkmbx-regional-links';evolution.innerHTML='<h3>'+L('Tiến hóa trong trận','In-run evolution')+'</h3>';
  for(const r of routes){const target=regionalDefinition(r.from===f.id?r.to:r.from);if(!target)continue;
   relatedButton(evolution,(r.from===f.id?'→ ':'← ')+regionalFormName(target)+' · '+evoLabel(r),'data-regional-evolution-link',target.id,()=>openRelatedForm(target.id));}
  if(!evolution.querySelector('button'))evolution.insertAdjacentHTML('beforeend','<p>'+L('Chưa có tuyến tiến hóa được triển khai cho hình thái này trong game.','No evolution route has been implemented for this form in the game yet.')+'</p>');
  host.append(evolution);
 }
 function renderRegionalProfile(profile,s,r,f){
  const selection=G.PKMSVVRegionalSelectionQA,progression=G.PKMSVVRegionalProgressionQA;
  const shiny=regionalVariant(r),active=selection?.current(),identity={baseDex:f.baseDex,formId:f.id,shiny};
  const chosen=active?.formId===f.id&&active.shiny===shiny,member=selection?.team(s).some(x=>x.formId===f.id&&x.shiny===shiny);
  const favorite=selection?.favorites(s).includes(f.id),plan=progression.rankState(s,f.id);
  const progress={rank:plan.rank,max:5,cost:plan.cost,copies:plan.available.length,protectedForms:0,fragments:0,
   available:Math.min(plan.cost,plan.available.length),missing:Math.max(0,plan.cost-plan.available.length),enabled:true,canRank:plan.canRank};
  profile.dataset.regionalProfile=String(f.id);profilePalette(profile,f.mon.types);
  profile.innerHTML='<div class="pkmbx-hub-buttons" data-regional-owned-form="'+f.id+'">'+
   '<button type="button" class="btn small gold" id="pkmbx-use" data-regional-play="'+(shiny?'shiny':'normal')+'" aria-pressed="'+chosen+'">'+L('✓ Sử dụng','✓ Use')+'</button>'+
   '<button type="button" class="btn small" id="pkmbx-star" data-regional-favorite="'+f.id+'">'+(favorite?L('★ Bỏ yêu thích','★ Unfavorite'):L('☆ Yêu thích','☆ Favorite'))+'</button>'+
   '<button type="button" class="btn small" id="pkmbx-team" data-regional-team="'+(shiny?'shiny':'normal')+'" aria-pressed="'+!!member+'">'+(member?L('− Rời đội','− Leave Team'):L('+ Vào đội hình','+ Add to Team'))+'</button></div>'+
   regionalHeroMarkup(f,shiny,true)+'<div class="pkmbx-box-variants" role="group" aria-label="'+L('Dạng Pokémon','Pokémon form')+'"><button type="button" data-regional-variant-view="normal" class="btn small'+(!shiny?' gold':'')+'" '+(!r.normal?'disabled':'')+'>'+L('Bình thường','Normal')+'</button><button type="button" data-regional-variant-view="shiny" class="btn small'+(shiny?' gold':'')+'" '+(!r.shiny?'disabled':'')+'>✨ Shiny</button></div>'+
   rankBlock(null,progress)+profileStatsMarkup(f.mon,plan.rank)+profileTabsMarkup(progress);
  groupProfileColumns(profile);
  profile.querySelector('.pkmbx-hub-stats').setAttribute('data-regional-stats','');
  const rankPanel=profile.querySelector('.pkmbx-rank-overview');rankPanel.dataset.regionalRank=String(f.id);
  rankPanel.querySelector('.pkmbx-rank-auto-note').textContent=L('Bản trùng cùng Pokémon tự động được tính làm nguyên liệu. Không cần đổi thành Mảnh Rank.','Duplicates of this Pokémon count as materials automatically. No shard conversion needed.');
  const up=rankPanel.querySelector('#pkmbx-rank-shortcut');up.dataset.regionalRankUp=String(f.id);up.dataset.pkmsvvRepeatKey='regional:rank:shortcut:'+f.id+':'+Number(shiny);up.onclick=()=>saveAction(()=>progression.rankUp(f.id));
  if(plan.rank>=3&&!plan.branch)for(const branch of plan.branches){const b=doc.createElement('button');b.type='button';b.className='btn small';b.dataset.regionalBranch=branch;b.textContent=L('Chọn hướng: ','Choose branch: ')+branchName(branch);b.onclick=()=>saveAction(()=>progression.chooseRankBranch(f.id,branch));rankPanel.append(b);}
  if(plan.branch){const label=doc.createElement('p');label.textContent=L('Hướng Rank: ','Rank branch: ')+branchName(plan.branch);rankPanel.append(label);}
  draw(profile.querySelector('[data-regional-hero]'),f.id,shiny,true);
  const use=profile.querySelector('#pkmbx-use'),team=profile.querySelector('#pkmbx-team'),star=profile.querySelector('#pkmbx-star');
  use.disabled=!selection||!!G.DB?.guest||chosen;star.disabled=!selection||!!G.DB?.guest;
  team.disabled=!selection||!!G.DB?.guest||(!member&&Hub.team(s).length+(selection?.team(s).length||0)>=Hub.TEAM_MAX);
  use.onclick=()=>saveAction(()=>{selection.select(identity);regionalPalette.set(f.id,shiny);});
  team.onclick=()=>saveAction(()=>selection.toggleTeam(identity));star.onclick=()=>saveAction(()=>selection.toggleFavorite(f.id));
  for(const b of profile.querySelectorAll('[data-regional-variant-view]'))b.onclick=()=>{regionalPalette.set(f.id,b.dataset.regionalVariantView==='shiny');renderBox();};
  for(const b of profile.querySelectorAll('[data-box-tab]'))b.onclick=()=>{view=b.dataset.boxTab;renderBox();boxPane?.querySelector('[data-box-tab="'+view+'"]')?.focus();};
  const content=profile.querySelector('#pkmbx-tab-content');
  if(view==='rank'){
   content.innerHTML=rankDetailsMarkup(progress,plan.copies+(s.pkmsvvRegionalOwnershipQA?.entries||[]).filter(x=>x.formId===f.id&&x.shiny).length);
   content.querySelector('#pkmbx-rank-direct').dataset.regionalRankDirect=String(f.id);
   content.querySelector('#pkmbx-rank-direct').dataset.pkmsvvRepeatKey='regional:rank:direct:'+f.id+':'+Number(shiny);
   content.querySelector('#pkmbx-rank-direct').onclick=()=>saveAction(()=>progression.rankUp(f.id));
   return;
  }
  if(view==='mastery'){
   const m=progression.summary(s,f.id);
   content.innerHTML='<section class="pkmbx-hub-info"><h3>✦ '+L('Tinh thông','Mastery')+'</h3><p data-regional-mastery="'+f.id+'">'+m.points+(m.next===null?' MAX':' / '+m.next)+' · '+L('Bậc ','Tier ')+m.tier+'</p></section>';
   return;
  }
  content.innerHTML=regionalSkillsMarkup(f);
  const shop=doc.createElement('details');shop.className='pkmbx-hub-info';shop.dataset.regionalUpgrades=String(f.id);
  const heading=doc.createElement('summary');heading.textContent=L('Nâng cấp riêng bằng PokéCoins','Individual upgrades with PokéCoins');shop.append(heading);
  try{
   const state=progression.upgradeState(s,f.id);
   for(const def of G.Upgrades.LIST){
    const level=state.levels[def.id]||0,max=level>=def.max,cost=max?0:G.Upgrades.cost(def.id,level);
    const row=doc.createElement('div');row.className='pkmbx-regional-upgrade-row';
    const name=doc.createElement('span');name.textContent=String(G.T?.(def.name)||def.name)+' '+level+'/'+def.max;
    const buy=doc.createElement('button');buy.type='button';buy.className='btn small';buy.dataset.regionalUpgrade=def.id;buy.dataset.pkmsvvRepeatKey='regional:upgrade:'+f.id+':'+Number(shiny)+':'+def.id;buy.textContent=max?'MAX':cost+' 🪙';buy.disabled=max||s.coins<cost||!!G.DB?.guest;
    buy.onclick=()=>saveAction(()=>progression.buyUpgrade(f.id,def.id));row.append(name,buy);shop.append(row);
   }
   const moves=progression.movePool(f.id);
   if(state.levels.start){
    const label=doc.createElement('label');label.textContent=L('Chiêu khởi đầu: ','Starting move: ');
    const pick=doc.createElement('select');pick.dataset.regionalStart='1';pick.add(new Option(L('Mặc định','Default'),''));for(const id of moves.filter(k=>!state.banned.includes(k)))pick.add(new Option(regionalMoveName(id),id));pick.value=state.start||'';
    pick.onchange=()=>saveAction(()=>progression.setMovePreference(f.id,'start',pick.value||null));label.append(pick);shop.append(label);
   }
   if(state.levels.ban){
    const label=doc.createElement('label');label.textContent=L('Chặn tối đa ','Ban up to ')+state.levels.ban+L(' chiêu (Ctrl để chọn nhiều)',' moves (Ctrl for multiple)');
    const pick=doc.createElement('select');pick.multiple=true;pick.size=4;pick.dataset.regionalBans='1';for(const id of moves.filter(k=>k!==state.start)){const o=new Option(regionalMoveName(id),id);o.selected=state.banned.includes(id);pick.add(o);}
    pick.onchange=()=>saveAction(()=>progression.setMovePreference(f.id,'banned',[...pick.selectedOptions].map(o=>o.value)));label.append(pick);shop.append(label);
   }
  }catch(e){const note=doc.createElement('p');note.textContent=e.message;shop.append(note);}
  content.append(shop);
  renderRegionalLinks(content,f);
  if(chosen){const cancel=doc.createElement('button');cancel.type='button';cancel.className='btn small';cancel.dataset.regionalCancel='';cancel.textContent=L('Bỏ chọn','Clear selection');cancel.onclick=()=>saveAction(()=>selection.clear());content.append(cancel);}
 }
 function refreshRegionalExtra(s){
  const b=boxPane?.querySelector('#pkmbx-regional-extra');if(!b)return;
  const state=regionalOwnedState(s),pending=G.PKMSVVRegionalEncountersQA?.pendingCount?.()||0;
  b.hidden=!pending&&!state?.invalid;
  b.textContent=state?.invalid?L('⚠ Dữ liệu hình thái không hợp lệ','⚠ Invalid regional data'):L('⚠ Thử lưu lại hình thái','⚠ Retry saving forms')+' ('+pending+')';
  b.disabled=!!state?.invalid;
  b.onclick=()=>{G.PKMSVVRegionalEncountersQA?.retryPending?.();renderBox();};
 }
 function renderRegionalBox(s,baseDex=focusedItem()?.dex,host=boxPane?.querySelector('#pkmbx-profile > #pkmbx-regional-collection')){
  if(!host)return;host.replaceChildren();
  const forms=(G.PKMSVV_REGIONAL_FORMS_QA?.forms||[]).filter(f=>f.baseDex===baseDex);host.hidden=!forms.length;
  if(!forms.length)return;
  const title=doc.createElement('strong');title.textContent=L('Hình thái liên quan','Related forms');host.append(title);
  for(const f of forms)relatedButton(host,regionalFormName(f)+(regionalRecord(s,f.id)?' ✓':' · '+L('Chưa sở hữu','Not owned')),'data-regional-link',f.id,()=>openRelatedForm(f.id));
 }
 function renderRegionalDexProfile(detail,f,s){
  const r=regionalRecord(s,f.id),shiny=!!r&&!r.normal&&r.shiny;
  detail.classList.remove('pkmbx-dex-undefeated');detail.style.setProperty('--pkmbx-type',TYPE_FRAME_COLORS[f.mon.types[0]]||TYPE_FRAME_COLORS.normal);
  detail.innerHTML=regionalHeroMarkup(f,shiny,!!r)+(r?regionalStatsMarkup(f)+regionalSkillsMarkup(f):'<p>'+L('Hãy thu phục hình thái này trong Khám phá để mở hồ sơ đầy đủ.','Capture this form in Explore to unlock its complete profile.')+'</p>');
  draw(detail.querySelector('[data-regional-hero]'),f.id,shiny,true,!r);
  if(r)relatedButton(detail,L('Xem trong PokéBox','View in PokéBox'),'data-regional-box-link',f.id,()=>openRelatedForm(f.id));
  renderRegionalLinks(detail,f);
 }
 function renderRegionalForms(host,baseDex){
  const catalog=G.PKMSVV_REGIONAL_FORMS_QA;
  if(!catalog||!host||!Array.isArray(catalog.forms))return;
  const forms=catalog.forms.filter(f=>f.baseDex===baseDex);
  if(!forms.length)return;
  const section=doc.createElement('section');section.className='pkmbx-dex-summary';
  section.dataset.regionalForms=String(baseDex);
  const heading=doc.createElement('h4');heading.textContent=L('Hình thái vùng','Regional forms')+' ('+forms.length+')';section.append(heading);
  const note=doc.createElement('p');note.textContent=L('Thu phục trong Khám phá theo Gen và chọn sử dụng trong PokéBox · Không tính thêm vào tổng Pokédex quốc gia.',
   'Recruit in the corresponding generation and select in PokéBox. Does not add to national Pokédex total.');section.append(note);
  const select=doc.createElement('select');select.className='field';select.dataset.regionalSelect='1';
  select.setAttribute('aria-label',L('Chọn hình thái vùng','Select regional form'));
  select.style.cssText='width:100%;max-width:100%;margin:6px 0';
  const name=regionalFormName;
  for(const f of forms){const o=doc.createElement('option');o.value=String(f.id);o.textContent=name(f);select.append(o);}
  section.append(select);
  const body=doc.createElement('div');section.append(body);host.append(section);
  let shiny=false;
  function render(){
   const f=forms.find(f=>String(f.id)===select.value)||forms[0],mon=f.mon;
   const canShiny=G.Sprites?.hasShiny?.(f.id)===true;
   if(!canShiny)shiny=false;
   body.replaceChildren();body.dataset.regionalId=String(f.id);body.dataset.regionalShiny=String(shiny);
   const card=doc.createElement('div');card.className='pkmbx-hub-hero';
   const canvas=doc.createElement('canvas');canvas.width=176;canvas.height=176;canvas.dataset.regionalSprite=String(f.id);
   const info=doc.createElement('div'),title=doc.createElement('strong');title.textContent=name(f)+(shiny?' ✨ Shiny':'');info.append(title);
   const badges=doc.createElement('div');badges.className='pkmbx-dex-badges';
   for(const type of mon.types){const badge=doc.createElement('span');badge.className='pkmbx-type-pill pkmbx-dex-type-pill';badge.style.setProperty('--pkmbx-pill',TYPE_FRAME_COLORS[type]||TYPE_FRAME_COLORS.normal);badge.textContent=typeName(type);badges.append(badge);}
   info.append(badges);
   const stats=doc.createElement('p');stats.textContent='HP '+mon.hp+' · '+L('Tốc độ','Speed')+' '+mon.spd+' · ATK '+mon.atk+' · DEF '+mon.df+' · Sp.DEF '+mon.sd;info.append(stats);
   card.append(canvas,info);body.append(card);
   const variants=doc.createElement('div');variants.className='pkmbx-dex-variants';
   for(const [key,label] of [['normal',L('Bình thường','Normal')],['shiny','✨ Shiny']]){
    const b=doc.createElement('button');b.type='button';b.dataset.regionalVariant=key;
    b.textContent=label;b.disabled=key==='shiny'&&!canShiny;
    b.classList.toggle('active',(key==='shiny')===shiny);
    b.setAttribute('aria-pressed',String((key==='shiny')===shiny));
    b.onclick=()=>{if(!b.disabled){shiny=key==='shiny';render();}};variants.append(b);
   }
   body.append(variants);
   const state=regionalOwnedState(currentSave());
   if(state){
    const owned=state.owned.find(x=>x.formId===f.id),status=doc.createElement('p');
    const has=!!owned?.[shiny?'shiny':'normal'];
    status.dataset.regionalOwnership=state.invalid?'invalid':has?'owned':'missing';
    status.textContent=state.invalid?L('Dữ liệu sở hữu không hợp lệ.','Invalid ownership data.'):
     has?L('✓ Đã sở hữu (QA)','✓ Owned (QA)'):L('Chưa sở hữu','Not yet owned');
    body.append(status);
   }
   if(!canShiny){const locked=doc.createElement('small');locked.textContent=L('Chưa có sprite Shiny đã xác minh.','No verified Shiny sprite available.');body.append(locked);}
   relatedButton(body,L('Xem hồ sơ riêng','Open separate profile'),'data-regional-dex-link',f.id,()=>openRegionalDex(f.id));
   draw(canvas,f.id,shiny,true,false);
  }
  select.onchange=()=>{shiny=false;render();};render();
 }
 function renderDex(){
  if(!dexPane?.isConnected)return;
  const s=currentSave()||{},nums=Object.keys(G.DEX_BY||{}).map(Number)
   .filter(n=>Number.isSafeInteger(n)&&n>0&&n<=1025&&G.DEX_BY[n]).sort((a,b)=>a-b);
  const formMap=new Map((G.PKMSVV_REGIONAL_FORMS_QA?.forms||[]).map(f=>[f.id,f]));
  nums.push(...formMap.keys());
  const dexNumber=n=>formMap.has(n)?regionalDexNumber(formMap.get(n)):n;
  const dexMon=n=>formMap.get(n)?.mon||G.DEX_BY[n];
  const dexName=n=>formMap.has(n)?regionalFormName(formMap.get(n)):monName(n);
  const favorites=new Set([...(Hub.valid(s)?s.pkmsvvBox:listPreview()).filter(x=>x.favorite).map(x=>x.dex),...(G.PKMSVVRegionalSelectionQA?.favorites(s)||[])]);
  const q=dexQuery.trim().toLocaleLowerCase();
  const has=n=>formMap.has(n)?!!regionalRecord(s,n):(G.PKMSVVDexDefeats?.unlocked?.(s,n)??!!(s.owned?.[n]||s.shiny?.[n]));
  const list=nums.filter(n=>{
   const f=formMap.get(n),p=dexMon(n);
   if(q&&!String(dexNumber(n)).includes(q)&&!dexName(n).toLocaleLowerCase().includes(q))return false;
   if(dexGen&&(f?regionalGen(f):p.gen)!==dexGen)return false;
   if(dexFavorites&&!favorites.has(n))return false;
   if(dexType&&!(p.types||[]).includes(dexType))return false;
   if(dexStatus==='owned'&&!has(n))return false;
   if(dexStatus==='missing'&&has(n))return false;
   if(dexStatus==='shiny'&&!(f?regionalRecord(s,n)?.shiny:s.shiny?.[n]))return false;
   if(dexRarity&&(dexRarity===5?!(p.rarity>=5):p.rarity!==dexRarity))return false;
   return true;
  });
  if(dexSort==='name')list.sort((a,b)=>dexName(a).localeCompare(dexName(b))||dexNumber(a)-dexNumber(b));
  else if(dexSort==='rar')list.sort((a,b)=>(dexMon(b).rarity||0)-(dexMon(a).rarity||0)||dexNumber(a)-dexNumber(b));
  else if(dexSort==='new')list.sort((a,b)=>(Number(s.owned?.[b]?.at)||0)-(Number(s.owned?.[a]?.at)||0)||a-b);
  else if(dexSort==='used')list.sort((a,b)=>(Number(s.pused?.[b])||0)-(Number(s.pused?.[a])||0)||a-b);
  if(dexSort==='num')list.sort((a,b)=>{const fa=formMap.get(a),fb=formMap.get(b);return (fa?regionalGen(fa):dexMon(a).gen)-(fb?regionalGen(fb):dexMon(b).gen)||dexNumber(a)-dexNumber(b);});
  const pages=Math.max(1,Math.ceil(list.length/DEX_PAGE));dexPage=Math.min(Math.max(0,dexPage),pages-1);
  const host=dexPane.querySelector('#pkmbx-dex-list');host.replaceChildren();
  if(!list.length)host.innerHTML='<p class="pkmbx-dex-empty">'+L('Không có Pokémon phù hợp bộ lọc.','No Pokémon match these filters.')+'</p>';
  for(const dex of list.slice(dexPage*DEX_PAGE,(dexPage+1)*DEX_PAGE)){
   const b=doc.createElement('button');b.type='button';
   b.className='pkmbx-dex-card'+((formMap.has(dex)?regionalDexFocus===dex:regionalDexFocus===null&&infoDex===dex)?' focused':'')+(has(dex)?'':' is-undefeated');
   b.innerHTML='<canvas width="56" height="56"></canvas><span>'+ (formMap.has(dex)?'PKMSVV #':'#')+dexNumber(dex)+(favorites.has(dex)&&has(dex)?' ★':'')+'</span><b>'+ (has(dex)?clean(dexName(dex)):'???')+'</b>';
   b.dataset.dex=String(dex);if(formMap.has(dex))b.dataset.regionalDexNumber=String(dexNumber(dex));
   b.onclick=()=>{showDetail();regionalDexFocus=formMap.has(dex)?dex:null;infoDex=formMap.get(dex)?.baseDex||dex;dexShinyView=false;renderDex();};
   host.appendChild(b);draw(b.querySelector('canvas'),dex,false,false,!has(dex));
  }
  dexPane.querySelector('#pkmbx-dex-pages').textContent=(dexPage+1)+' / '+pages;
  dexPane.querySelector('#pkmbx-dex-prev').disabled=dexPage===0;
  dexPane.querySelector('#pkmbx-dex-next').disabled=dexPage>=pages-1;
  dexPane.querySelector('#pkmbx-dex-count').textContent=list.length+' / '+nums.length+' Pokémon';
  const discoveredButton=dexPane.querySelector('#pkmbx-dex-discovered');
  discoveredButton.classList.toggle('gold',dexStatus==='owned');
  discoveredButton.setAttribute('aria-pressed',String(dexStatus==='owned'));
  const favButton=dexPane.querySelector('#pkmbx-dex-fav');favButton.classList.toggle('gold',dexFavorites);
  favButton.setAttribute('aria-pressed',String(dexFavorites));
  if(regionalDexFocus!==null){const f=regionalDefinition(regionalDexFocus);if(f){renderRegionalDexProfile(dexPane.querySelector('#pkmbx-dex-details'),f,s);return;}regionalDexFocus=null;}
  if(!detailView&&!list.includes(infoDex))infoDex=list[0]||null;
  if(formMap.has(infoDex)){regionalDexFocus=infoDex;renderRegionalDexProfile(dexPane.querySelector('#pkmbx-dex-details'),formMap.get(infoDex),s);return;}
  const mon=G.DEX_BY?.[infoDex],detail=dexPane.querySelector('#pkmbx-dex-details');
  const primaryDexType=String(mon?.types?.[0]||'normal').toLowerCase();
  detail.style.setProperty('--pkmbx-type',TYPE_FRAME_COLORS[primaryDexType]||'#e64a93');
  if(!mon){detail.innerHTML='<p>'+L('Không có Pokémon phù hợp.','No matching species.')+'</p>';return;}
  const eggHint=G.PKMSVVBigUpdateQA?.eggHint?.(infoDex);
  if(!has(infoDex)){
   detail.classList.add('pkmbx-dex-undefeated');
   detail.innerHTML='<div class="pkmbx-hub-hero"><canvas id="pkmbx-dex-hero" width="176" height="176"></canvas>'+
    '<strong>#'+infoDex+' · ???</strong><p>'+clean(eggHint||L('Chưa phát hiện Pokémon này. Hạ gục trong Khám phá hoặc tiến hóa thành loài này để mở Pokédex và Chiêu mộ.',
     'Not discovered. Defeat it in Explore or evolve into this species to unlock Pokédex and Recruitment.'))+'</p></div>';
   draw(detail.querySelector('#pkmbx-dex-hero'),infoDex,false,true,true);
   return;
  }
  detail.classList.remove('pkmbx-dex-undefeated');
  const owned=has(infoDex),from=evoRules().filter(r=>r.to===infoDex),to=evoRules().filter(r=>r.from===infoDex);
  const evos=(label,rules,target)=>'<section class="pkmbx-dex-evo" data-evo-section="'+target+'"><h4>'+label+'</h4>'+
   (rules.length?rules.slice(0,15).map(r=>'<button type="button" data-evo-dex="'+r[target]+'" class="btn small">'+
    clean(monName(r[target]))+' (#'+r[target]+') · '+clean(evoLabel(r))+'</button>').join(''):
    '<p>'+L('Không có dữ liệu tiến hóa trong game.','No evolution records for this species.')+'</p>')+'</section>';
  const rarity=['',L('Thường','Common'),L('Khá hiếm','Uncommon'),L('Hiếm','Rare'),L('Sử thi','Epic'),L('Huyền thoại','Legendary')][Math.min(Number(mon.rarity)||1,5)];
  // The Pokédex displays all species abilities and their gameplay benefits.
  // Equipped Nature/Ability/TMs remain available in the individual's PokéBox.
  const possibleAbilities=[...new Set((G.DEX_ABIL?.[infoDex]||[]).filter(Boolean))];
  const abilityRows=possibleAbilities.map(id=>
   '<div class="pkmbx-dex-ability-row"><strong>'+clean(abilityName(id))+'</strong>'+
   '<span>'+clean(abilityBenefit(id,infoDex))+'</span></div>').join('');
  const used=Number(s.pused?.[infoDex]);
  const statLine=Number.isFinite(used)&&used>0?'<p>'+L('Lượt sử dụng: ','Times used: ')+used.toLocaleString(G.I18n?.lang==='en'?'en-US':'vi-VN')+'</p>':'';
  const shinyAvailable=!!s.shiny?.[infoDex];
  if(!shinyAvailable)dexShinyView=false;
  detail.innerHTML='<div class="pkmbx-hub-hero"><canvas id="pkmbx-dex-hero" width="176" height="176"></canvas>'+
   '<div><strong>'+clean(monName(infoDex))+'</strong><div class="pkmbx-dex-badges">'+
    '<span class="pkmbx-dex-badge">#'+infoDex+'</span>'+
    '<span class="pkmbx-dex-badge">'+clean(rarity)+'</span>'+
    (mon.types||[]).map(t=>{
     const color=TYPE_FRAME_COLORS[String(t).toLowerCase()]||TYPE_FRAME_COLORS.normal;
     return '<span class="pkmbx-type-pill pkmbx-dex-type-pill" style="--pkmbx-pill:'+color+'">'+
      clean(typeName(t))+'</span>';
    }).join('')+'</div>'+
    '<p>'+(owned?L('✓ Đã khám phá','✓ Discovered'):L('Chưa sở hữu','Not yet owned'))+'</p>'+
    (eggHint&&G.PKMSVVDexDefeats?.canRecruit?.(s,infoDex)===false?'<p class="pkmbx-hint">'+clean(eggHint)+'</p>':'')+
    statLine+'</div></div>'+
   '<div class="pkmbx-dex-variants"><button type="button" data-dex-variant="normal" class="'+(!dexShinyView?'active':'')+'">'+L('Bình thường','Normal')+'</button>'+
   '<button type="button" data-dex-variant="shiny" class="'+(dexShinyView?'active':'')+'" '+(!shinyAvailable?'disabled':'')+'>✨ Shiny</button></div>'+
   '<div class="pkmbx-dex-summary"><h4>'+L('Đặc tính','Abilities')+'</h4>'+
   (abilityRows||'<p>'+L('Chưa có dữ liệu','No data')+'</p>')+'</div>'+
   evos(L('Tiến hóa từ','Evolves from'),from,'from')+
   evos(L('Tiến hóa thành','Evolves into'),to,'to');
  draw(detail.querySelector('#pkmbx-dex-hero'),infoDex,dexShinyView,true,!owned);
  renderRegionalForms(detail,infoDex);
  for(const variant of detail.querySelectorAll('[data-dex-variant]'))variant.onclick=()=>{
   if(variant.dataset.dexVariant==='shiny'&&!shinyAvailable)return;
   dexShinyView=variant.dataset.dexVariant==='shiny';renderDex();
  };
  for(const button of detail.querySelectorAll('[data-evo-dex]'))button.onclick=()=>{
   regionalDexFocus=null;infoDex=Number(button.dataset.evoDex);dexShinyView=false;
   renderDex();detail.scrollTop=0;
  };
 }
 function openDex(){
  if(!currentSave())return;
  if(!boxPane?.isConnected){
   dexQuery='';dexPage=0;infoDex=Number(currentSave()?.partner)||1;
   openPC('dex');
  }else showPC('dex');
 }
 function closeDex(){closeBox();}
 function syncMenu(){
  const extra=doc.querySelector('#scr-menu [data-go="dex"]');
  const original=doc.querySelector('#scr-menu #pkmsvv-menu-wiki');
  $('pkmsvv-pokebox-button')?.remove();
  // Keep the original PC that already owns Support, Mega, Berry and the guide.
  // Only remove the newer duplicated launcher, never the real PC.
  if(original&&extra){
    // The Pokémon hub stays Pokémon. "Khám phá" is the separate Play
    // launcher [data-go=play], not the [data-go=dex] collection menu.
    extra.setAttribute('aria-label','Pokémon');
    const label=extra.querySelector('.pkmsvv-menu-label, strong, .menu-label');
    if(label)label.textContent='Pokémon';
   }
  if(extra){
   const sub=extra.querySelector('.pkmsvv-menu-copy small, small');
   if(sub)sub.textContent=L('PokéBox · Pokédex · Nâng cấp','PokéBox · Pokédex · Upgrades');
  }
  if(original){
   const sub=original.querySelector('.pkmsvv-menu-copy small, small');
   if(sub)sub.textContent=L('Pokémon hỗ trợ · Mega · Berry','Support Pokémon · Mega · Berries');
  }
 }
 // The collection is visible even on old saves. A one-click, explicitly
 // requested migration lives here rather than behind a different menu.
 // Never infer historical duplicates: legacy owned[] is per species only.
 function migrateLegacyFromBox(){
  const s=currentSave();
  if(getStored()||!s||G.DB?.guest)return false;
  if(!confirm(L('Tạo bản sao lưu an toàn rồi kích hoạt PokéBox? Các lượt Chiêu mộ cũ không lưu bản trùng sẽ không thể khôi phục.',
   'Back up the current save and enable individual PokéBox? Older duplicates were not recorded and cannot be recovered.')))return false;
  try{
   const backup=G.PKMSVVSaveUI?.backup?.();
   if(typeof backup!=='string'||!backup)throw Error('Save backup is unavailable');
   const session=JSON.parse(localStorage.getItem('ps.session')||'null');
   if(typeof session!=='string'||!/^[a-z0-9_ñáéíóú-]{2,48}$/i.test(session))
    throw Error('Active offline profile not found');
   const key='pkmsvv.prepokebox.'+session;
   if(!localStorage.getItem(key))localStorage.setItem(key,backup);
   if(!localStorage.getItem(key))throw Error('Backup storage failed');
   Box.persistMigration();
   if(!getStored())throw Error('PokéBox migration was not saved');
   onlyRankReady=false;page=0;
   const filter=boxPane?.querySelector('#pkmbx-ready');if(filter)filter.checked=false;
   G.UI?.toast?.(L('Đã kích hoạt PokéBox. Các lượt Chiêu mộ mới sẽ có bản trùng riêng.',
     'PokéBox activated. New Recruitment pulls now track duplicates.'),3600);
   renderBox();return true;
  }catch(error){
   G.UI?.toast?.(L('Chưa chuyển PokéBox: ','Migration stopped: ')+error.message,3800);
   return false;
  }
 }
 // Keep migration in Save Management, never in the regular PokéBox UI.
 // It is explicit and reversible: original JSON is saved under the profile
 // BEFORE converting. If backup persistence fails, conversion is blocked.
 function attachMigrationToSaveManager(){
  const wrap=doc.querySelector('#scr-pkmsvv-save-quick .pkm-backup');
  const s=currentSave();
  if(!wrap||!s||G.DB?.guest||getStored()||wrap.querySelector('#pkmbx-save-migration'))return;
  const section=doc.createElement('details');
  section.id='pkmbx-save-migration';
  section.setAttribute('translate','no');
  section.innerHTML='<summary>'+L('Dữ liệu PokéBox','PokéBox Data')+'</summary>'+
   '<button class="btn small" type="button" id="pkmbx-save-convert">'+
    L('Chuyển dữ liệu','Migrate Collection')+'</button>';
  wrap.appendChild(section);
  section.querySelector('#pkmbx-save-convert').onclick=()=>{
   if(!confirm(L('Chuyển bộ sưu tập sang PokéBox? Bản lưu cũ sẽ được giữ riêng.',
    'Convert this collection to PokéBox? The old save will be kept separately.')))return;
   const button=section.querySelector('#pkmbx-save-convert');button.disabled=true;
   try{
    const text=G.PKMSVVSaveUI?.backup?.();
    if(typeof text!=='string'||!text)throw Error('Save backup unavailable');
    const session=JSON.parse(localStorage.getItem('ps.session')||'null');
    if(typeof session!=='string'||!/^[a-z0-9_ñáéíóú-]{2,48}$/i.test(session))
     throw Error('Active offline profile not found');
    const key='pkmsvv.prepokebox.'+session;
    if(!localStorage.getItem(key))localStorage.setItem(key,text);
    if(!localStorage.getItem(key))throw Error('Could not preserve old save');
    const result=Box.persistMigration();
    if(!result||!Hub.valid(currentSave()))throw Error('PokéBox conversion was not saved');
    G.UI?.toast?.(L('Đã cập nhật PokéBox','PokéBox collection updated'),2300);
    section.remove();
    if(boxPane?.isConnected)renderBox();
   }catch(error){
    alert(L('Không thể chuyển dữ liệu: ','Could not migrate: ')+error.message);
   }finally{button.disabled=false;}
  };
 }
 function installSaveManagerHook(){
  // The original Save UI binds #btn-backup to a closed-over function,
  // so support both direct method calls and the existing toolbar action.
  if(G.PKMSVVSaveUI?.openQuick&&!G.PKMSVVSaveUI._pkmbxMigrationHook){
   const old=G.PKMSVVSaveUI.openQuick;
   G.PKMSVVSaveUI.openQuick=function(...args){
    const result=old.apply(this,args);
    Promise.resolve().then(attachMigrationToSaveManager);
    return result;
   };
   G.PKMSVVSaveUI._pkmbxMigrationHook=true;
  }
  doc.addEventListener('click',event=>{
   if(event.target?.closest?.('#btn-backup'))Promise.resolve().then(attachMigrationToSaveManager);
  },true);
 }
 let menuInitialized=false;
 function init(){
  if(menuInitialized)return;
  menuInitialized=true;
  if(G.Mons)Hub.installMons(G.Mons);
  installSaveManagerHook();
  if(G.MenuUI?.openDex&&!G.MenuUI._pkmbxReadonlyDex){
   G.MenuUI.openDex=openDex;
   G.MenuUI._pkmbxReadonlyDex=true;
  }
  if(/Pok[eé]mon Sinh T[oồ]n/i.test(doc.title))doc.title='Pokémon Chuyển Sinh — Votri Valley';

  // The Stage 2 overlay is retained, but Rank works on the *focused* individual.
  Box.focusedId=()=>focused||currentSave()?.pkmsvvSelectedInstanceId||null;
  Box.open=openBox; // External PokéBox actions still open the Box tab.
  if(G.MenuUI?.open&&!G.MenuUI._pkmbxHubWrapped){
   const old=G.MenuUI.open;
   G.MenuUI.open=function(...args){const ret=old.apply(this,args);syncMenu();return ret;};
   G.MenuUI._pkmbxHubWrapped=true;
  }
  doc.addEventListener('click',e=>{
   const b=e.target?.closest?.('#scr-menu [data-go="dex"], #pkmsvv-pokebox-button, #scr-menu [data-go="bag"]');
   if(!b)return;
   if(b.matches('[data-go="bag"]')){
    e.preventDefault();e.stopImmediatePropagation();
    // Main-menu Bag is the native Kecleon inventory, NOT a PokéBox tab.
    // Preserve its Mint/Capsule/TM/Berry picker and normal controller focus.
    if(typeof G.KecleonUI?.open==='function')G.KecleonUI.open('bag');
    else G.UI?.toast?.(L('Túi đồ đang tải.','Bag is loading.'),2200);
    return;
   }
   e.preventDefault();e.stopImmediatePropagation();
   openBox();
  },true);
  syncMenu();
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
 G.PKMSVVBoxHubUI={openBox,openDex,openUpgrades,closeBox,closeDex,renderBox,renderDex,currentTab,cycleTab,PC_TAB_ORDER,
  focus:chooseFocus,focusedId:()=>focused,backToList,screen:()=>boxPane?.isConnected?(detailView?'detail':'list'):null};
})();
