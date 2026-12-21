/* Isolated QA: main Pokémon hub owns PokéBox/Pokédex/Upgrades, Research Lab keeps former PC utilities.
 * Display-only routing; never changes save, modes, Pokémon IDs or rewards. */
(()=>{
 'use strict';
 if(typeof document==='undefined'||typeof G==='undefined')return;
 const d=document,$=q=>d.querySelector(q),isEn=()=>G.I18n?.lang==='en';
 const L=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(isEn()?en:vi));
 const typeVi={psychic:'Siêu linh',grass:'Cỏ',fire:'Lửa',water:'Nước',bug:'Bọ',normal:'Thường',dragon:'Rồng',flying:'Bay',electric:'Điện',ice:'Băng',poison:'Độc',ground:'Đất',rock:'Đá',steel:'Thép',dark:'Bóng tối',ghost:'Ma',fairy:'Tiên',fighting:'Giác đấu'};
 const typeColors={normal:'#a7a9af',fire:'#ff7c48',water:'#4aabff',
  electric:'#ffd447',grass:'#64d884',ice:'#7fe5ea',fighting:'#ec876a',
  poison:'#bf80e8',ground:'#d6af67',flying:'#a6bffb',psychic:'#f982b4',
  bug:'#aad36d',rock:'#c5ac83',ghost:'#aa90e7',dragon:'#9681ff',
  dark:'#9e8a9c',steel:'#b0d1da',fairy:'#ffabd7'};
 const dexIcon='<svg class="pkmsvv-pc-gen1-icon" viewBox="0 0 48 48" width="57" height="57" aria-hidden="true"><rect x="6" y="2" width="35" height="44" rx="5" fill="#d72e39" stroke="#631b30" stroke-width="2"/><rect x="10" y="6" width="27" height="4" rx="2" fill="#f57c79"/><circle cx="14" cy="17" r="5" fill="#b9efff" stroke="#31506a" stroke-width="2"/><circle cx="25" cy="15" r="2" fill="#64d8ba"/><circle cx="32" cy="15" r="2" fill="#f6c36b"/><rect x="10" y="23" width="27" height="13" rx="2" fill="#203c4d" stroke="#7bdbcd" stroke-width="2"/><rect x="14" y="26" width="19" height="7" rx="1" fill="#6ed0b6"/><rect x="12" y="39" width="12" height="3" rx="1" fill="#293b4b"/><circle cx="32" cy="40" r="3" fill="#f5d36f" stroke="#5c3040"/></svg>';
 let observerBusy=false,knowledgeObserver=null,observedKnowledge=null;
 function card(id,icon,label,action){
  const b=d.createElement('button');b.id=id;b.type='button';b.className='pkmsvv-pc-card pkmsvv-pc-unified-card';
  b.setAttribute('aria-label',label);
  const art=d.createElement('div');art.className='pkmsvv-pc-unified-icon';art.innerHTML=icon;
  const name=d.createElement('strong');name.textContent=label;
  b.append(art,name);b.onclick=action;return b;
 }
 function knowledgeDone(){
  // Skill Awakening is complete when all eight permanent skill slots unlock.
  // Never remove the guide from a save still missing unlock milestones.
  const save=G.DB?.save,tracker=G.PKMSVVSkillTrack;
  if(!save||typeof tracker?.progress!=='function')return false;
  try{return tracker.progress(save).count>=8;}catch(error){
   console.warn('[PC Skill Awakening status]',error);return false;
  }
 }
 function tidyPcKnowledge(overlay){
  if(!overlay)return;
  // The Research Lab's hint explains the mission lock; it is not legacy PC filler.
  if(!overlay.querySelector('[data-pkmsvv-research-hub]'))overlay.querySelector('.pkmsvv-pc-hint')?.remove();
  const allDone=knowledgeDone();
  // Hide the ENTIRE accordion row at 8/8, never leave an empty heading.
  if(allDone)overlay.querySelectorAll('[data-pkmsvv-knowledge="awakening"]')
   .forEach(row=>row.remove());
  const labels=overlay.querySelectorAll('.pkmsvv-pc-learn>button');
  for(const btn of labels){
   const label=String(btn.textContent||'').trim();
   const seasonal=/Sương Ký Ức|Memory Mist|Season(?:al)? Event|Sự kiện mùa/i.test(label);
   const awakened=allDone&&/Skill Awakening|Thức tỉnh kỹ năng/i.test(label);
   if(!seasonal&&!awakened)continue;
   // Each knowledge entry is a full framed .pkmsvv-pc-learn row.
   // Removing only its button left an empty panel / repeated Awakening area.
   const row=btn.closest('.pkmsvv-pc-learn');
   if(row){row.remove();continue;}
   const detail=btn.nextElementSibling;
   if(detail?.matches?.('.pkmsvv-pc-orb-details,.pkmsvv-pc-learn-panel,[data-pkmsvv-knowledge-detail]'))detail.remove();
   btn.remove();
  }
 }
 function mountPC(){
  const overlay=$('#pkmsvv-wiki-overlay'),grid=overlay?.querySelector('.pkmsvv-pc-grid');
  if(!grid)return false;
  // The native Wiki can rebuild its knowledge rows after initial mount,
  // so reapply cleanup on every open and DOM change, not just once.
  tidyPcKnowledge(overlay);
  // Reapply knowledge cleanup if the legacy PC rebuilds its accordions.
  const knowledge=overlay.querySelector('.pkmsvv-pc-learn');
  if(knowledge&&knowledge!==observedKnowledge&&typeof MutationObserver==='function'){
   knowledgeObserver?.disconnect();observedKnowledge=knowledge;
   knowledgeObserver=new MutationObserver(()=>tidyPcKnowledge(overlay));
   knowledgeObserver.observe(knowledge,{childList:true,subtree:true});
  }
  if(grid.dataset.pkmsvvUnified==='1')return true;
  grid.dataset.pkmsvvUnified='1';
  return true;
 }
 function number(s,keys){
  for(const key of keys){const v=s?.[key];if(v===null||v===undefined||v==='')continue;const n=Number(v);if(Number.isFinite(n)&&n>=0)return n;}
  return null;
 }
 function format(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
 function restorePartner(){
  const menu=$('#scr-menu'),s=G.DB?.save;if(!menu||!s||!Number.isFinite(Number(s.partner)))return;
  const identity=G.PKMSVVRegionalSelectionQA?.current?.();
  const form=identity&&G.PKMSVV_REGIONAL_FORMS_QA?.forms?.find(f=>f.id===identity.formId);
  const mon=form?.mon||G.DEX_BY?.[s.partner],meta=menu.querySelector('.pkmsvv-v15-meta');if(!mon||!meta)return;
  const displayDex=form?.id||Number(s.partner),displayShiny=form?identity.shiny:!!s.partnerShiny;
  const name=meta.querySelector('#menu-partner-name'),info=meta.querySelector('#menu-partner-info'),stats=meta.querySelector('#menu-stats');
  // Native localization can rerun after closing PokéBox/PC/Gacha. Keep only
  // these already-localized labels out of translation; data saves stay intact.
  for(const node of [name,info,stats]){
   if(!node)continue;
   node.setAttribute('translate','no');
   node.classList.add('notranslate');
   node.lang=G.I18n?.lang||'vi';
  }
  const monName=typeof mon.name==='string'?mon.name:Array.isArray(mon.name)?mon.name[isEn()?1:0]:'Pokémon #'+s.partner;
  // Always update: previous species' text can remain after returning from battle.
  const displayName=form?(G.PKMSVVRegionalActorsQA?.name?.(form)||monName):(['vi','en'].includes(G.I18n?.lang)?monName:(G.T?.(monName)||monName));
  if(name&&name.textContent!==displayName)name.textContent=displayName;
  const portrait=menu.querySelector('#menu-partner');
  const portraitKey=String(displayDex)+':'+String(displayShiny);
  if(portrait&&portrait.dataset.pkmsvvPortraitKey!==portraitKey&&G.UI?.sprite){
   try{G.UI.sprite(portrait,displayDex,{hero:true,lively:true,spin:false,scale:3,shiny:displayShiny});
    portrait.dataset.pkmsvvPortraitKey=portraitKey;
   }catch(err){console.warn('[Pokemon home portrait]',err);}
  }
  const types=Array.isArray(mon.types)?mon.types:[];
  const oldTypes=meta.querySelector('#pkmsvv-home-types'),typesKey=G.I18n.lang+':'+types.join(',');
  if(oldTypes&&oldTypes.dataset.pkmsvvTypesKey!==typesKey)oldTypes.remove();
  if(types.length&&name&&!meta.querySelector('#pkmsvv-home-types')){
   const row=d.createElement('div');row.id='pkmsvv-home-types';row.setAttribute('translate','no');row.className='pkmsvv-home-type-row';row.dataset.pkmsvvTypesKey=typesKey;
   for(const t of types){
    const code=String(t).toLowerCase(),chip=d.createElement('span');chip.className='pkmsvv-home-type-chip';
    chip.style.setProperty('background-color',typeColors[code]||typeColors.normal,'important');
    chip.textContent=L(typeVi[code]||t,code[0].toUpperCase()+code.slice(1));
    row.append(chip);
   }
   name.insertAdjacentElement('afterend',row);
  }
  const st=s.stats||{};
  if(info){
   const runs=number(st,['runs']),best=number(st,['bestTime']),lines=[];
   if(runs!==null)lines.push(L('Lượt chơi ','Runs ')+runs.toLocaleString(G.I18n?.locale||(isEn()?'en-US':'vi-VN')));
   if(best!==null)lines.push(L('Kỷ lục sống sót ','Best survival ')+format(best));
   if(form)lines.unshift(L('Hình thái vùng · Khám phá Solo','Regional form · Solo Explore'));
   const text=lines.join(' · ');if(info.textContent!==text)info.textContent=text;
  }
  if(stats){
   const level=number(st,['bestLevel','maxLevel','bestLv','highestLevel','maxLv','levelBest']);
   const kills=number(st,['kills','totalKills','enemiesKilled','defeated']),lines=[];
   if(level!==null)lines.push(L('Cấp cao nhất ','Highest level ')+level);
   if(kills!==null)lines.push(L('Đã hạ ','Defeated ')+kills.toLocaleString(G.I18n?.locale||(isEn()?'en-US':'vi-VN')));
   const text=lines.join(' · ');if(stats.textContent!==text)stats.textContent=text;
  }
  // PokéBox selections can refresh the portrait without reopening the menu.
  // Use the same existing details renderer so Nature/Ability/TMs follow it too.
  G.PKMSVVHomePartnerDetails?.refresh?.();
 }
 // Reorder exactly the five HOME launchers; preserve original Pokémon action,
 // registered click handlers, and the position of all unrelated menu items.
 function reorderMainMenu(menu){
  const list=menu?.querySelector('.menu-right .menu-list');
  if(!list)return false;
  const nodes=[...list.children];
  const entry=(selector,names)=>{
   const found=list.querySelector(selector);
   const item=found?.closest?.('.menu-item')||found;
   if(item?.parentElement===list)return item;
   return nodes.find(node=>{
    const label=(node.querySelector('.pkmsvv-menu-label,.menu-label,strong')?.textContent||node.textContent||'').trim().toLowerCase();
    return names.some(name=>label===name||label.startsWith(name+' '));
   })||null;
  };
  const play=entry('[data-go="play"]',['khám phá','explore','chơi ngay','play','play now']);
  const pokemon=entry('[data-go="dex"]',['pokémon','pokemon']);
  const pc=entry('#pkmsvv-menu-wiki',['phòng nghiên cứu','research lab','pc']);
  const coop=entry('[data-go="multiplayer"],[data-go="coop"],[data-go="co-op"],[data-go="coOp"]',['co-op','coop']);
  const arena=entry('#pkmsvv-champion-entry,[data-go="arena"]',['arena']);
  const order=[play,pokemon,pc,coop,arena].filter((el,i,all)=>el&&all.indexOf(el)===i);
  if(!order.length)return false;
  // Move exact native button nodes, in reverse, preserving click actions and controller focus.
  // The reverse prepend loop used to move every launcher even when already
  // sorted, which reset scroll anchoring after every Normal/Shiny refresh.
  for(let i=0;i<order.length;i++){
   const item=order[i],at=list.children[i];
   if(item!==at)list.insertBefore(item,at||null);
  }
  return true;
 }
 // Relabel the existing action in place; never append a second title
 // underneath a native menu item's original text.
 function relabel(btn,from,to){
  if(!btn)return false;
  if(btn.getAttribute('aria-label')!==to)btn.setAttribute('aria-label',to);
  let label=btn.querySelector('.pkmsvv-menu-label,.menu-label,.mi-text,.mi-name,strong');
  if(!label){
   const text=[...btn.childNodes].find(n=>n.nodeType===3&&n.nodeValue?.trim());
   if(text){label=d.createElement('span');label.className='pkmsvv-menu-label';text.replaceWith(label);}
  }
  if(!label)return false;
  // Labels already use the selected dictionary. French Explorer must not be
  // translated again as the English noun "Explorer" → "Explorateur".
  if(label.getAttribute('translate')!=='no')label.setAttribute('translate','no');
  if(label.textContent!==to)label.textContent=to;
  return true;
 }
 function syncLauncherLabels(menu){
  const play=menu.querySelector('[data-go="play"]');
  relabel(play,['Chơi ngay','Play now','Play'],L('Khám phá','Explore'));
  const recruitment=menu.querySelector('[data-go="gacha"]');
  if(recruitment)relabel(recruitment,
   ['Gacha','Chiêu mộ','Recruitment'],L('Chiêu mộ','Recruitment'));
  relabel(menu.querySelector('[data-go="shop"]'),[],L('Cửa hàng Kecleon','Kecleon Shop'));
  const goals=menu.querySelector('#menu-goals-sub');
  if(goals&&G.Progress?.pending){
   const pending=G.Progress.pending();
   const label=pending?G.I18n.f(pending===1?'{x} premio por recoger':'{x} premios por recoger',pending):G.T('Misiones, logros y perfil');
   goals.setAttribute('translate','no');
   if(goals.textContent!==label)goals.textContent=label;
  }
  const seg=menu.querySelector('#menu-shiny');
  if(seg){
   const labels=[L('Bình thường','Normal'),['vi','en'].includes(G.I18n.lang)?'Shiny':G.T('Shiny')];
   for(const b of seg.querySelectorAll('button[data-v]')){
    const i=b.dataset.v==='1'?1:0,label=labels[i];
    b.setAttribute('translate','no');b.setAttribute('aria-label',label);
    const html=(i?(G.Icons?.html?.('shiny',12)||'')+' ':'')+label;
    if(b.innerHTML!==html)b.innerHTML=html;
   }
  }
  const pokemon=menu.querySelector('[data-go="dex"]');
  if(!pokemon)return;
  // Undo the accidental extra synthetic line added by the previous QA patch.
  for(const label of [...pokemon.children].filter(e=>e.classList?.contains('pkmsvv-menu-label'))){
   if(/^(Khám phá|Explore)$/i.test(label.textContent.trim())&&
      [...pokemon.childNodes].some(n=>n!==label&&/Pok[eé]mon/i.test(n.textContent||'')))
    label.remove();
  }
  relabel(pokemon,['Khám phá','Explore','Pokémon','Pokemon'],'Pokémon');
 }
 function removeOldMenuGlyphs(button,newIcon){
  // Legacy launchers carry emoji plus an icon. Remove only purely decorative
  // glyphs to avoid two icons alongside Co-op and Arena on Android/Web/PC.
  for(const node of [...button.childNodes]){
   if(node===newIcon)continue;
   if(node.nodeType===3){
    const old=node.nodeValue||'';
    const updated=old.replace(/^\s*[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u,'');
    if(updated!==old)node.nodeValue=updated;
   }else if(node.nodeType===1&&node.matches?.('.menu-emoji,.mi-emoji,.mi-icon')){
    node.remove();
   }
  }
  for(const icon of [...button.querySelectorAll(':scope > .mi-ico')]){
   if(icon!==newIcon)icon.remove();
  }
 }
 function normalizeLauncherGrid(button,art,type){
  // One coherent row: [original 42px sprite] [title + subtitle].
  // Android's legacy menu injects text nodes and nested copies during refresh.
  const title={pc:L('Phòng nghiên cứu','Research Lab'),coop:'Co-op',arena:'Arena'}[type];
  let copy=[...button.children].find(el=>el.classList.contains('pkmsvv-menu-copy'));
  if(!copy){copy=d.createElement('span');copy.className='pkmsvv-menu-copy';}
  let label=copy.querySelector('.pkmsvv-menu-label');
  if(!label){label=d.createElement('span');label.className='pkmsvv-menu-label';copy.prepend(label);}
  if(label.textContent!==title)label.textContent=title;
  const subtitles={
   pc:L('Hóa thạch · Sức mạnh Đặc biệt · Ấp trứng & hỗ trợ · Pippi','Fossils · Special Powers · Eggs & Supports · Pippi'),
   coop:L('Co-op LAN · cùng Wi-Fi','Co-op LAN · same Wi-Fi'),
   arena:L('Hoàn thành Chương 6 để mở Arena','Complete Chapter 6 to unlock Arena')
  };
  let small=copy.querySelector('small')||button.querySelector(':scope > small');
  if(!small){small=d.createElement('small');}
  if(small.parentElement!==copy)copy.appendChild(small);
  if(type==='pc')small.setAttribute('translate','no');
  if((type==='pc'||type==='coop')&&small.textContent!==subtitles[type])small.textContent=subtitles[type];
  else if(!small.textContent.trim()&&!button.classList.contains('locked'))small.textContent='';
  else if(!small.textContent.trim())small.textContent=subtitles[type];
  // All legacy glyphs, standalone labels, text nodes and duplicated icon
  // containers are decorative. Preserve the button itself and its listeners.
  for(const node of [...button.childNodes]){
   if(node===art||node===copy)continue;
   if(node.nodeType===1&&node.matches?.('.menu-lock,.lock-badge,[data-lock]')){
    copy.appendChild(node);continue;
   }
   if(node.nodeType===1&&node.matches?.('small')&&!copy.querySelector('small')){
    copy.appendChild(node);continue;
   }
   node.remove();
  }
  art.className='mi-ico pkmsvv-new-menu-icon pkmsvv-menu-icon-'+type;
  art.setAttribute('aria-hidden','true');
  if(art!==button.firstElementChild)button.prepend(art);
  if(copy!==art.nextElementSibling)art.after(copy);
  button.classList.add('pkmsvv-icon-unified');
  button.dataset.pkmMenuRow='true';
 }
 function syncMenuIcons(menu){
  // Three tiny WebP sprite cells; do not affect routing, click handlers,
  // controller focus or the other Pokémon/Ký Ức menu icons.
  const definitions=[
   ['#pkmsvv-menu-wiki','pc'],
   ['[data-go="multiplayer"],[data-go="coop"],[data-go="co-op"]','coop'],
   ['#pkmsvv-champion-entry,[data-go="arena"]','arena']
  ];
  for(const [selector,type] of definitions){
   // Arena's existing native action has different data-go identifiers
   // across PC/Web/Android builds. Use its visible menu label as a fallback,
   // while keeping the ORIGINAL interactive button and handler intact.
   let button=menu.querySelector(selector);
   if(!button&&type==='arena'){
    const list=menu.querySelector('.menu-right .menu-list');
    const item=[...list?.children||[]].find(node=>{
     const go=node.getAttribute('data-go')||node.querySelector('[data-go]')?.getAttribute('data-go')||'';
     const label=(node.querySelector('.pkmsvv-menu-label,.menu-label,strong')?.textContent||
      node.textContent||'').trim().toLowerCase();
     return /arena/i.test(go)||label==='arena'||label.startsWith('arena ');
    });
    // Some compiled builds render Arena as a plain button, not .menu-item.
    // Keep the native event target and keyboard focus rather than a proxy.
    button=item?.matches?.('button,[role="button"]')?item:
     item?.querySelector?.('button,[role="button"]')||item||null;
   }
   if(!button)continue;
   let art=button.querySelector(':scope > .mi-ico');
   if(!art){art=d.createElement('span');art.className='mi-ico';button.prepend(art);}
   removeOldMenuGlyphs(button,art);
   // Co-op/Arena use their native 3-cell WebP; Research Lab has an independent
   // square PNG. Render as an <img> so sprite-sheet background-position rules
   // can never squash it or display three stacked bands on some WebViews.
   if(type==='pc'){
    const existing=art.querySelector(':scope > img.pkmsvv-research-menu-image');
    if(!existing||art.childNodes.length!==1){
     const image=d.createElement('img');image.className='pkmsvv-research-menu-image';
     image.src='images/pkmsvv-research-lab-icon.png';
     image.width=42;image.height=42;image.alt='';image.decoding='async';
     art.replaceChildren(image);
    }
   }else if(art.hasChildNodes())art.replaceChildren();
   if(!art.classList.contains('pkmsvv-menu-icon-'+type))
    art.className='mi-ico pkmsvv-new-menu-icon pkmsvv-menu-icon-'+type;
   art.setAttribute('aria-hidden','true');
   normalizeLauncherGrid(button,art,type);
  }
 }
 function syncEvent(menu){
  const event=menu?.querySelector('.pkmsvv-v15-event');
  if(!event)return;
  if(G.PKMSVVWinterCalendar?.mount?.())return;
  const season=G.PKMSVVSeason?.currentSeason?.()?.id;
  const label=event.querySelector(':scope > span'),heading=event.querySelector(':scope > strong'),button=event.querySelector(':scope > button');
  const title=L('Sự kiện','Event');
  const expected=season==='mist-memory-2026'?L('Sương Ký Ức · 01–30/11 · 3 cảnh quan ngẫu nhiên','Memory Mist · Nov 1–30 · 3 landscape variants'):
    season==='winter-lights-2026'?L('Giáng sinh · 01/12–31/12','Christmas · Dec 1–Dec 31'):
    L('Chưa có sự kiện mới','No current events');
  for(const [el,value] of [[heading,title],[label,expected]])if(el){
   el.setAttribute('translate','no');if(el.textContent!==value)el.textContent=value;
  }
  if(button){button.hidden=!!season;button.disabled=true;}
 }
 function syncHomeHeader(){
  const home=$('#scr-menu'),bar=$('#topbar');
  if(!home||!bar||!home.getClientRects().length||!bar.getClientRects().length)return;
  const rect=home.getBoundingClientRect(),header=bar.getBoundingClientRect();
  if(rect.height<1||header.height<1)return;
  // CSS zoom and device-pixel ratio must not turn a toolbar measured in
  // visual coordinates into an oversized/undersized CSS padding.
  const scale=rect.height/Math.max(1,home.offsetHeight);
  const bottom=Math.max(header.bottom,...Array.from(bar.children,e=>e.getBoundingClientRect().bottom));
  // Only measure the bar itself on mobile. CSS tracks late inset changes
  // for both the bar and the rails, even after the last resize callback.
  const liveTop=getComputedStyle(home).getPropertyValue('--pkmsvv-menu-top');
  const value=liveTop?
   'calc(var(--pkmsvv-menu-top) + '+Math.ceil((bottom-header.top+6)/scale)+'px)':
   Math.max(0,Math.ceil((bottom-rect.top+6)/scale))+'px';
  if(home.style.getPropertyValue('--pkmsvv-home-header-space')!==value)
   home.style.setProperty('--pkmsvv-home-header-space',value);
 }
 function syncHome(){
  const menu=$('#scr-menu');if(!menu)return;
  if(menu.querySelector('#pkmsvv-menu-wiki')){
   const pokemon=menu.querySelector('[data-go="dex"]');
   if(pokemon){
    const sub=pokemon.querySelector('.pkmsvv-menu-copy small, small');
    if(sub){const label=L('PokéBox · Pokédex · Nâng cấp','PokéBox · Pokédex · Upgrades');sub.setAttribute('translate','no');if(sub.textContent!==label)sub.textContent=label;}
   }
   const pc=menu.querySelector('#pkmsvv-menu-wiki');
   const pcSub=pc?.querySelector('.pkmsvv-menu-copy small, small');
   if(pcSub){const label=L('Hóa thạch · Sức mạnh Đặc biệt · Ấp trứng & hỗ trợ · Pippi','Fossils · Special Powers · Eggs & Supports · Pippi');pcSub.setAttribute('translate','no');if(pcSub.textContent!==label)pcSub.textContent=label;}
   // Nâng cấp remains a tab within Pokémon; never remove the real upgrade screen.
   menu.querySelector('[data-go="upgrades"]')?.remove();
  }
  syncLauncherLabels(menu);
  reorderMainMenu(menu);
  syncMenuIcons(menu);
  const left=menu.querySelector('.menu-left'),bottom=menu.querySelector('.pkmsvv-v15-bottom');
  if(left){
   let banner=left.querySelector('.pkmsvv-save-banner')||left.querySelector('.pkmsvv-season-banner');
   if(!banner){banner=d.createElement('p');if(bottom?.parentElement===left)bottom.before(banner);else left.append(banner);}
   for(const extra of left.querySelectorAll('.pkmsvv-season-banner'))if(extra!==banner)extra.remove();
   banner.className='pkmsvv-save-banner notranslate';banner.setAttribute('role','note');
   banner.setAttribute('translate','no');banner.lang=G.I18n?.lang||'vi';
   const backupLabel=L('💾 Nhớ sao lưu thường xuyên để tránh mất dữ liệu!','💾 Back up regularly to avoid losing your save!');if(banner.textContent!==backupLabel)banner.textContent=backupLabel;
   left.querySelector('.pkmsvv-offline-save-note')?.remove();
   syncEvent(menu);
  }
  restorePartner();syncHomeHeader();
 }
 function install(){
  if(!G.MenuUI||G.MenuUI._pkmsvvPcUnified)return;
  G.MenuUI._pkmsvvPcUnified=true;
  const old=G.MenuUI.open;
  if(typeof old==='function')G.MenuUI.open=function(...args){const result=old.apply(this,args);const portrait=$('#menu-partner');if(portrait)delete portrait.dataset.pkmsvvPortraitKey;syncHome();return result;};
  // PKMSVV_POKEMON_HUB_GUARD_255 — keep the old native [data-go=dex] click
  // from reopening the legacy Pokémon chooser if the PokéBox module is stale.
  // The installed PokéBox handler normally runs first and consumes this click.
  d.addEventListener('click',event=>{
   const launcher=event.target?.closest?.('#scr-menu [data-go="dex"]');
   if(!launcher)return;
   event.preventDefault();event.stopImmediatePropagation();
   const hub=G.PKMSVVBoxHubUI;
   if(typeof hub?.openBox==='function')hub.openBox();
   else G.UI?.toast?.(L('PokéBox chưa tải xong. Hãy tải lại bản Beta.','PokéBox did not load. Refresh the Beta.'),3800);
  },true);
  d.addEventListener('click',e=>{if(e.target?.closest?.('#pkmsvv-menu-wiki')){
   Promise.resolve().then(mountPC);requestAnimationFrame(mountPC);
  }},true);
  const observer=new MutationObserver(()=>{
   if(observerBusy)return;
   observerBusy=true;
   try{
    syncEvent($('#scr-menu'));
    const banner=$('#scr-menu .pkmsvv-save-banner');
    const expectedBanner=L('💾 Nhớ sao lưu thường xuyên để tránh mất dữ liệu!','💾 Back up regularly to avoid losing your save!');
    if(banner&&banner.textContent!==expectedBanner)syncHome();
    mountPC();
   }finally{observerBusy=false;}
  });
  // Watch the home menu only; never observe combat HUD/FX mutations globally.
  // Never observe document.body: combat DOM updates otherwise trigger expensive
  // PC synchronization on every effect and can overwhelm slower WebViews.
  const home=$('#scr-menu');
  if(home){
   observer.observe(home,{childList:true,subtree:true});
   // Keep the two independent scroll rails anchored when native Normal/Shiny
   // calls the public, fully localized MenuUI.open path. No synthetic purchase
   // or variant selection, no save changes here.
   let scrollFrame=0;
   home.addEventListener('click',event=>{
    if(!event.target?.closest?.('#menu-shiny button'))return;
    const rails=[...home.querySelectorAll('.menu-left,.menu-right')],tops=rails.map(el=>el.scrollTop);
    cancelAnimationFrame(scrollFrame);
    scrollFrame=requestAnimationFrame(()=>{syncHomeHeader();rails.forEach((el,i)=>{if(el.isConnected)el.scrollTop=tops[i];});});
   },true);
   if(typeof ResizeObserver==='function'){
    const ro=new ResizeObserver(syncHomeHeader);
    ro.observe(home);const bar=$('#topbar');if(bar)ro.observe(bar);
   }
   // Orientation and browser chrome can settle on separate layout frames.
   let pending=0;
   function scheduleHeader(){
    cancelAnimationFrame(pending);
    pending=requestAnimationFrame(()=>{syncHomeHeader();pending=requestAnimationFrame(syncHomeHeader);});
   }
   window.addEventListener('resize',scheduleHeader,{passive:true});
   window.visualViewport?.addEventListener('resize',scheduleHeader,{passive:true});
   window.screen?.orientation?.addEventListener?.('change',scheduleHeader);
   document.fonts?.ready?.then(scheduleHeader);
  }
  else console.warn('[PC menu] not mounted yet; MenuUI.open will synchronize');
  // Old Android/Web menu scripts can add icon children AFTER MenuUI.open().
  // Reconcile only menu structure mutations; never observe combat/HUD nodes.
  const nav=$('#scr-menu .menu-right .menu-list');
  if(nav){
   let scheduled=false;
   const iconObserver=new MutationObserver(records=>{
    if(scheduled||!records.some(m=>m.addedNodes.length||m.removedNodes.length))return;
    scheduled=true;
    requestAnimationFrame(()=>{
     scheduled=false;
     const current=$('#scr-menu');
     if(current&&current.contains(nav))syncMenuIcons(current);
    });
   });
   iconObserver.observe(nav,{childList:true,subtree:true});
  }

  syncHome();mountPC();
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
 G.PKMSVVMenuCleanQA={syncHome,mountPC,restorePartner};
})();
