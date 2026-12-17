/* Individual save.pupg and global save.globalUpgrades remain independent. */
G.PKMSVVUpgradeChooser=(()=>{
 const $=id=>document.getElementById(id);
 const en=()=>G.I18n&&G.I18n.lang==='en';
 const t=(vi,eng)=>(G?.PKMSVVLocale?.text?.(vi,eng)??(en()?eng:vi));
 let returnTo=null;
 function openIndividual(back){
  returnTo=typeof back==='function'?back:null;
  G.MenuUI.openUpgrades();
 }
 // Native menu back handlers point directly to Home. Intercept only a child
 // upgrade opened with a parent; keyboard/controller invoke this same button.
 document.addEventListener('click',event=>{
  if(!returnTo||!event.target?.closest?.('#scr-upgrades [data-back]'))return;
  event.preventDefault();event.stopImmediatePropagation();
  const back=returnTo;returnTo=null;G.UI.hide('scr-upgrades');back();
 },true);
 function open(){
  $('pkmsvv-upgrade-title').textContent=t('Chọn kiểu nâng cấp','Choose upgrade type');
  $('pkmsvv-upgrade-intro').textContent=t('Hai nhóm nâng cấp khác nhau sử dụng cùng PokéCoins.','Two upgrade tracks using the same PokéCoins.');
  $('pkmsvv-upgrade-single-title').textContent=t('Nâng lẻ Pokémon','Individual Pokémon');
  $('pkmsvv-upgrade-single-desc').textContent=t('CHỈ áp dụng cho một Pokémon được chọn. Pokémon khác không nhận chỉ số này.','Applies ONLY to your selected Pokémon. Other Pokémon get no bonus.');
  const research=typeof window!=='undefined'&&window.PKMSVV_RESEARCH_MACHINE_QA===true&&window.PKMSVVResearchMachines;
  if(research)$('pkmsvv-upgrade-intro').textContent=t('Nâng riêng bằng PokéCoins; nghiên cứu toàn đội bằng Xu Đồng Đội.','Individual upgrades use PokéCoins; team research uses Co-op Coins.');
  $('pkmsvv-upgrade-all-title').textContent=research?t('Phòng nghiên cứu','Research Lab'):t('Nâng toàn đội','Team upgrades');
  $('pkmsvv-upgrade-all-desc').textContent=research?t('Nâng cấp máy và chỉ số toàn đội bằng Xu Đồng Đội.','Upgrade machines and team stats with Co-op Coins.'):t('Tăng sức mạnh vĩnh viễn cho TẤT CẢ Pokémon.','Permanent bonuses for ALL Pokémon.');
  $('pkmsvv-upgrade-hint').textContent=t('Nâng cấp được lưu độc lập. Quên Kỹ Năng: khi đủ 8 kỹ năng, bảng chọn xuất hiện đúng 1 lần/trận để chọn 1 trong 8 chiêu để quên.','Upgrade tracks are independent. Forget Skill: with 8 learned moves, pick 1 of 8 to forget; appears once per match.');
  // Guides in order: Mystery Orb first, then permanent skill awakening.
  let panel=$('pkmsvv-skill-guide');
  if(!panel){
   panel=document.createElement('section');panel.id='pkmsvv-skill-guide';
   $('pkmsvv-upgrade-hint').insertAdjacentElement('afterend',panel);
  }
  panel.className='pkmsvv-skill-guide pkmsvv-orb-guides';
  panel.replaceChildren();
  const section=(title,build)=>{
   const details=document.createElement('details');details.className='pkmsvv-guide-accordion';
   const summary=document.createElement('summary');summary.textContent=title;
   const content=document.createElement('div');content.className='pkmsvv-guide-inner';
   build(content);details.append(summary,content);panel.append(details);
  };
  section(t('Hướng dẫn Mystery Orb','Mystery Orb Guide'),body=>{
   const info=document.createElement('p');
   const orbKey=String(G.Input?.bound?.('orb')||'digit4').replace(/^(digit|key|numpad)/,'').toUpperCase();
   info.textContent=t('Nhặt Mystery Orb ngay từ đầu trận, xếp hàng và sử dụng bằng phím '+orbKey+'; tối đa 10 Orb trong trận, hồi chiêu 5 giây.',
     'Collect Orbs from the beginning of each match in FIFO order and use key '+orbKey+'; up to 10 Orbs per run with a 5-second cooldown.');
   body.append(info);
   (G.Orbs?.LIST||[]).forEach(orb=>{
    const row=document.createElement('div');row.className='pkmsvv-orb-guide-row';
    row.style.borderLeftColor=orb.col;
    const name=document.createElement('strong');name.textContent=t(orb.name[0],orb.name[1]);
    const detail=document.createElement('small');detail.textContent=t(orb.desc[0],orb.desc[1]);
    row.append(name,detail);body.append(row);
   });
  });
  // Completed accounts do not need the unlock walkthrough any more.
  const awakening=G.PKMSVVSkillTrack?.guide?.(G.DB.save,en()?'en':'vi');
  if(!awakening||awakening.count<8){
   section(t('Hướng dẫn Thức tỉnh kỹ năng','Skill Awakening Guide'),body=>{
    if(!awakening)return;
    const name=document.createElement('strong');name.textContent=awakening.headline;
    const desc=document.createElement('p');desc.textContent=awakening.note;
    body.append(name,desc);
    for(const line of awakening.lines||[]){
     const row=document.createElement('div');row.className='pkmsvv-skill-milestone';
     row.textContent=line;body.append(row);
    }
   });
  }
  $('pkmsvv-upgrade-back').textContent=t('Trở về','Back');
  $('pkmsvv-upgrade-single').onclick=()=>{
   openIndividual(()=>{open();requestAnimationFrame(()=>$('pkmsvv-upgrade-single')?.focus());});
   const note=$('pkmsvv-single-note');
   if(note)note.textContent=t('CHỈ ÁP DỤNG CHO 1 POKÉMON ĐƯỢC CHỌN — không ảnh hưởng Pokémon khác.','ONLY APPLIES TO THE SELECTED POKÉMON — other Pokémon are unaffected.');
  };
  $('pkmsvv-upgrade-all').onclick=()=>G.GlobalPowerUI.open();
  $('pkmsvv-upgrade-back').onclick=()=>G.MenuUI.open();
  G.UI.show('scr-upgrade-select',true);
 }
 function filterPokemon(select, owned, selected, levelOf){
  document.getElementById('pkmsvv-upgrade-filters')?.remove();
  const filters=document.createElement('div');
  filters.id='pkmsvv-upgrade-filters';
  filters.className='pkmsvv-upgrade-filters';
  const search=document.createElement('input');
  search.type='search';
  search.placeholder=t('Tìm tên hoặc #Pokédex','Search name or #Pokédex');
  search.setAttribute('aria-label',search.placeholder);
  const type=document.createElement('select');
  type.setAttribute('aria-label',t('Lọc theo hệ','Filter by type'));
  type.add(new Option(t('Tất cả hệ','All types'),''));
  const types=new Set(owned.flatMap(dex=>G.DEX_BY[dex].types||[]));
  for(const key of types)type.add(new Option(G.T(G.U.TYPE_NAME[key]||key),key));
  const status=document.createElement('small');
  status.setAttribute('role','status');
  const normalize=value=>String(value).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
  const lock=()=>{const list=$('upg-list');if(list)list.inert=!select.value;};
  select.addEventListener('change',lock);
  let active=selected;
  select.addEventListener('change',()=>{if(select.value)active=Number(select.value);});
  const render=()=>{
   const query=normalize(search.value.trim()).replace(/^#/,'');
   const matches=owned.filter(dex=>{
    const mon=G.DEX_BY[dex];
    return (!type.value||mon.types.includes(type.value))&&(!query||normalize(mon.name).includes(query)||String(dex).startsWith(query));
   });
   select.replaceChildren();
   if(!matches.includes(active)){
    const placeholder=new Option(t('Chọn Pokémon','Select Pokémon'),'');
    placeholder.disabled=true;
    select.add(placeholder);
   }
   for(const dex of matches){
    const levels=levelOf(dex),name=G.DEX_BY[dex].name;
    select.add(new Option(name+(dex===G.DB.save.partner?t(' (đồng hành)',' (partner)'):'')+
     (levels?' · '+t(levels+' cấp',levels+' levels'):''),String(dex)));
   }
   select.value=matches.includes(active)?String(active):'';
   select.disabled=matches.length===0;lock();
   status.textContent=matches.length?t(matches.length+' Pokémon',matches.length+' Pokémon'):t('Không tìm thấy Pokémon','No matching Pokémon');
  };
  search.addEventListener('input',render);
  type.addEventListener('change',render);
  select.before(filters);
  filters.append(search,type,status);
  render();
 }
 function describeMoves(picker){
  for(const button of picker.querySelectorAll('button[data-id]')){
   const move=G.Moves.BY_ID[button.dataset.id];
   if(typeof move?.desc!=='string'||!move.desc.trim())continue;
   const description=document.createElement('small');
   description.className='pkmsvv-upgrade-move-desc';
   description.textContent=G.T(move.desc);
   button.append(description);
  }
 }
 return {open,openIndividual,filterPokemon,describeMoves};
})();
