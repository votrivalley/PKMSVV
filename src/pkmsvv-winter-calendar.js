/* December 2026 Advent calendar. Local profile only, one synchronous wallet
 * transaction and unique receipt per day. Offline clocks are not trusted
 * security authorities; this is a fan game's catch-up event, not monetization.
 */
(function(){
 'use strict';
 const KEY='pkmsvvWinterCalendar2026',START=Date.parse('2026-12-01T00:00:00Z'),END=Date.parse('2027-01-01T00:00:00+07:00'),DAY=86400000;
 const validDay=d=>Number.isInteger(d)&&d>=1&&d<=24;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function receipts(raw){
  if(raw===undefined)return {};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const ids=new Set(),out={};
  for(const [k,v] of Object.entries(raw)){
   if(!/^(?:[1-9]|1[0-9]|2[0-4])$/.test(k)||typeof v!=='string'||!/^[a-f0-9]{32}$/.test(v)||ids.has(v))return null;
   ids.add(v);out[k]=v;
  }
  return out;
 }
 function unlocked(utc=Date.now()){
  if(!Number.isFinite(utc)||utc<START||utc>=END)return 0;
  return Math.min(24,Math.floor((utc-START)/DAY)+1);
 }
 function reward(day){
  if(!validDay(day))return null;
  return day===24?{coins:500,tickets:3}:day%4===0?{coins:250,tickets:1}:{coins:100,tickets:0};
 }
 function award(s,day,utc,id){
  if(!s||!validDay(day)||day>unlocked(utc)||typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))return false;
  const claims=receipts(s[KEY]),gift=reward(day);
  if(!claims||own(claims,day)||Object.values(claims).includes(id))return false;
  if(!Number.isSafeInteger(s.coins)||s.coins<0||!s.tickets||!Number.isSafeInteger(s.tickets.t1)||s.tickets.t1<0||
   !Number.isSafeInteger(s.coins+gift.coins)||!Number.isSafeInteger(s.tickets.t1+gift.tickets))return false;
  s.coins+=gift.coins;s.tickets.t1+=gift.tickets;s[KEY]={...claims,[day]:id};
  return {ok:true,day,...gift};
 }
 const policy={KEY,START,END,receipts,unlocked,reward,award};
 if(typeof module!=='undefined'&&module.exports)module.exports=policy;
 if(typeof G==='undefined'||G.PKMSVV_DECEMBER_EVENT_QA!==true)return;
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 const rootId='pkmsvv-winter-calendar',entryId='pkmsvv-winter-calendar-entry';
 const retired=()=>G.PKMSVV_WINTER_RETIRED===true;
 const menu=()=>G.Game?.state==='ui'&&G.UI?.isOpen?.('scr-menu')===true;
 const eligible=()=>menu()&&G.DB?.mode==='local'&&!G.DB?.guest&&!!G.DB?.save&&typeof G.Shop?.transaction==='function';
 function claim(day){
  if(retired()||!eligible()||!unlocked())return null;
  let id;try{id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');}catch(_){return null;}
  return G.Shop.transaction('winter-calendar-'+day,s=>award(s,day,Date.now(),id));
 }
 let root=null;
 function close(){
  if(root){root.remove();root=null;G.PKMSVVModalNavQA?.invalidate?.();}
  mount();document.getElementById(entryId)?.focus?.({preventScroll:true});
 }
 function render(message='',focusDay=0){
  if(!root)return;
  const s=G.DB?.save,claims=receipts(s?.[KEY]),limit=unlocked(),available=eligible()&&!!claims&&limit>0;
  root.replaceChildren();
  const panel=document.createElement('section');panel.className='pkmsvv-winter-panel';root.append(panel);
  const header=document.createElement('header'),h=document.createElement('h2'),back=document.createElement('button');
  h.textContent=tr('🎄 Sự kiện Giáng sinh','🎄 Christmas Event');
  back.type='button';back.className='btn small ghost';back.dataset.back='';back.textContent=tr('Đóng','Close');back.onclick=close;
  header.append(h,back);panel.append(header);
  const intro=document.createElement('p');
  intro.textContent=tr('Lịch quà Giáng sinh: 24 ô quà (01–24/12). Nhận bù đến hết 31/12 (UTC+7), mỗi ô một lần.','Christmas Calendar: 24 gifts (Dec 1–24). Catch up through Dec 31 (UTC+7); claim each once.');
  panel.append(intro);
  const summary=document.createElement('ul');summary.className='pkmsvv-winter-summary';summary.dataset.winterSummary='';
  const rows=[
   tr('01/12–31/12 (UTC+7): cảnh tuyết, phòng nghiên cứu Noel và lời thoại Pippi theo mùa.','Dec 1–Dec 31 (UTC+7): snowy maps, Christmas lab decor and seasonal Pippi dialogue.'),
   tr('24 ô quà: tổng 3.550 PokéCoins + 8 vé chiêu mộ.','24 gifts: 3,550 PokéCoins + 8 recruitment tickets in total.')
  ];
  if(G.PKMSVVWinterCostumeQA&&G.PKMSVV_WINTER_COSTUME_ART){
   rows.push(tr('7 skin Pokémon (3 có Shiny), chỉ đổi ngoại hình khi Khám phá Solo.','7 Pokémon costumes (3 with Shiny versions), visual-only in Solo Explore.'));
   rows.push(tr('Skin ngày 4: Piplup; 8: Glaceon; 12: Stantler; 16: Primarina; 20: Lopunny; 24: Tropius.','Costumes: day 4 Piplup; 8 Glaceon; 12 Stantler; 16 Primarina; 20 Lopunny; 24 Tropius.'));
   rows.push(tr('Skin Snorlax: hoàn thành nhiệm vụ mùa đông. Xem và mặc skin trong PokéBox.','Snorlax costume: complete the winter mission. Preview and equip in PokéBox.'));
  }
  for(const text of rows){const item=document.createElement('li');item.textContent=text;summary.append(item);}
  panel.append(summary);
  const note=document.createElement('p');note.className='pkmsvv-winter-note';note.setAttribute('aria-live','polite');
  note.textContent=message||(!claims?tr('Dữ liệu lịch quà không hợp lệ. Hãy giữ bản sao save.','Invalid calendar data. Keep a save backup.'):!limit?tr('Sự kiện đã kết thúc hoặc chưa bắt đầu.','Event is not active.'):!eligible()?tr('Chỉ nhận quà trên hồ sơ offline chính, ngoài trận.','Claim on the main offline profile, outside a run.'):tr('Đã nhận '+Object.keys(claims).length+'/24 ngày.','Claimed '+Object.keys(claims).length+'/24 days.'));
  panel.append(note);
  // Seasonal challenge is separate from login gifts; earned egg remains in
  // the native incubator even after the calendar expires.
  const mission=document.createElement('p');mission.dataset.winterMission='boss15';
  mission.style.cssText='border:1px solid #d9b86a;border-radius:8px;padding:8px;color:#ffe7ad';
  let state='locked';
  try{state=G.PKMSVVBigUpdateQA?.winterStatus?.()||'locked';}catch(_){state='invalid';}
  mission.textContent=tr('❄ Nhiệm vụ: hạ Boss vùng phút 15 trong Khám phá Solo, kết thúc trận → 1 trứng Baby (một lần).','❄ Mission: defeat the 15-minute regional boss in Solo Explore and finish the run → 1 Baby egg (once).')+' · '+
   (state==='claimed'?tr('Đã nhận','Claimed'):state==='pending'?tr('Hoàn thành · Nhận tại máy ấp','Complete · Claim at incubator'):state==='invalid'?tr('Cần kiểm tra save','Check save'):tr('Chưa hoàn thành','Incomplete'));
  panel.append(mission);
  const boss=document.createElement('p');boss.dataset.winterEncounter='snow-king';
  boss.style.cssText='border:1px solid #84c9ef;border-radius:8px;padding:8px;color:#d9f3ff;line-height:1.5';
  boss.textContent=tr('Vua Tuyết Abomasnow: hạ Boss phút 15, gặp từ phút 20 trong Khám phá Solo. 3 giai đoạn, khiên Snorunt và Bão Tuyết. Hạ trước 29:30, nhặt 2 vé; Boss phút 30 vẫn giữ nguyên.','Snow King Abomasnow: defeat the 15-minute boss; encounter from minute 20 in Solo Explore. 3 phases, Snorunt shield and Blizzard. Win before 29:30, collect 2 tickets; regular 30-minute boss unchanged.');
  if(G.PKMSVVWinterBoss)panel.append(boss);
  const grid=document.createElement('div');grid.className='pkmsvv-winter-grid';panel.append(grid);
  for(let day=1;day<=24;day++){
   const gift=reward(day),done=!!claims&&own(claims,day),locked=day>limit,btn=document.createElement('button');
   btn.type='button';btn.className='pkmsvv-winter-gift'+(done?' is-claimed':locked?' is-locked':' is-open');
   btn.dataset.winterDay=String(day);btn.disabled=!available||done||locked;
   const num=document.createElement('strong');num.textContent=String(day).padStart(2,'0')+(done?' ✓':'');
   const label=document.createElement('span');label.textContent=gift.coins+' 🪙'+(gift.tickets?' + '+gift.tickets+' 🎟':'');
   const state=document.createElement('small');state.textContent=done?tr('Đã nhận','Claimed'):locked?tr('Chưa mở','Locked'):tr('Nhận quà','Claim');
   btn.append(num,label,state);btn.onclick=()=>{
    const result=claim(day);
    render(result?tr('Đã nhận '+result.coins+' PokéCoins'+(result.tickets?' và '+result.tickets+' vé chiêu mộ':'')+'!', 'Received '+result.coins+' PokéCoins'+(result.tickets?' and '+result.tickets+' tickets':'')+'!'):tr('Chưa nhận được quà. Kiểm tra save hoặc tải lại game nếu đang mở nhiều tab.','Claim failed. Check your save or reload if another tab is open.'),day);
   };
   grid.append(btn);
  }
  const target=focusDay?grid.querySelector('[data-winter-day="'+focusDay+'"]:not([disabled])'):null;
  (target||grid.querySelector('button:not([disabled])')||back).focus({preventScroll:true});
  G.PKMSVVModalNavQA?.invalidate?.();
 }
 function open(){
  if(retired()||!menu()||!unlocked())return false;
  if(!root){root=document.createElement('div');root.id=rootId;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',tr('Sự kiện Giáng sinh','Christmas Event'));document.body.append(root);}
  render();return true;
 }
 function mount(){
  // Reuse the existing v1.5 Event card, not a second calendar button.
  const tile=document.querySelector('#scr-menu .pkmsvv-v15-event');
  const existing=document.getElementById(entryId);
  if(existing&&existing.parentElement!==tile)existing.remove();
  if(!tile)return false;
  const entry=tile.querySelector(':scope > button');
  if(!entry)return false;
  const active=unlocked()>0&&G.PKMSVVSeason?.currentSeason?.()?.id==='winter-lights-2026';
  const expired=(retired()||Date.now()>=END)&&!G.PKMSVVSeason?.currentSeason?.();
  if(expired!==tile.classList.contains('winter-expired'))tile.classList.toggle('winter-expired',expired);
  const mounted=entry.id===entryId;
  if(!active){
   if(mounted){
    const heading=entry.querySelector('strong'),label=entry.querySelector('span');
    if(heading)tile.insertBefore(heading,entry);
    if(label)tile.insertBefore(label,entry);
    entry.removeAttribute('id');entry.removeAttribute('aria-haspopup');
    entry.className='btn small';entry.onclick=null;entry.disabled=true;
    entry.textContent=tr('Sắp diễn ra','Coming soon');
    delete tile.dataset.winterEvent;
    G.PKMSVVModalNavQA?.invalidate?.();
   }
   return false;
  }
  if(!mounted){
   const heading=tile.querySelector(':scope > strong'),label=tile.querySelector(':scope > span');
   if(!heading||!label)return false;
   entry.replaceChildren(heading,label);
   entry.id=entryId;entry.type='button';entry.className='pkmsvv-winter-event-card';
   entry.onclick=open;entry.setAttribute('aria-haspopup','dialog');
   tile.dataset.winterEvent='true';
   G.PKMSVVModalNavQA?.invalidate?.();
  }
  entry.disabled=false;entry.hidden=false;
  const heading=entry.querySelector('strong'),label=entry.querySelector('span');
  const n=receipts(G.DB?.save?.[KEY]);
  const title=tr('🎄 Sự kiện Giáng sinh','🎄 Christmas Event');
  const detail=tr('01/12–31/12 · Quà ','Dec 1–Dec 31 · Gifts ')+(n?Object.keys(n).length+'/24':'—');
  for(const [el,value] of [[heading,title],[label,detail]]){
   if(el){el.setAttribute('translate','no');if(el.textContent!==value)el.textContent=value;}
  }
  return true;
 }
 function install(){
  if(!G.MenuUI||typeof G.MenuUI.open!=='function')return;
  // Recheck the deadline after sleep or a frozen background tab as well as at midnight.
  let timer;
  function deadline(){
   clearTimeout(timer);
   const left=END-Date.now();
   if(left>0){timer=setTimeout(deadline,Math.min(left,86400000));return;}
   document.removeEventListener('visibilitychange',deadline);
   window.removeEventListener('pageshow',deadline);
   close();
   G.PKMSVVSeason?.attachMenu?.();
   G.PKMSVVWinterLab?.expire?.();
  }
  if(Date.now()<END){
   document.addEventListener('visibilitychange',deadline);
   window.addEventListener('pageshow',deadline);
   deadline();
  }
  const original=G.MenuUI.open;
  G.MenuUI.open=function(...a){const r=original.apply(this,a);mount();return r;};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
 }
 G.PKMSVVWinterCalendar={claim,open,close,mount,reward,unlocked,receipts};
 install();
})();
