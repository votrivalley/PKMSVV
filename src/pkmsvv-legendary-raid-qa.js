/* Postgame Raid/Hunter hub, QA only. Verified species/variant eligibility.
 * Mewtwo/Rayquaza solo have practice and isolated rewarded QA routes. */
(function(){
 'use strict';
 const PILOT=Object.freeze([150,384]),ACTIONS=Object.freeze(['Idle','Walk','Attack','Charge','Shoot','Hurt','Faint']);
 function sheets(meta,shiny=false){
  return !!meta&&(!shiny||meta.sh===1||meta.sh===true)&&ACTIONS.every(a=>!!meta.a?.[a]&&(!shiny||!meta.sm?.includes(a)));
 }
 function plan(dex,progress,meta,assets){
  if(!PILOT.includes(dex)||progress==='locked-story'||progress==='unavailable')return null;
  const normal=sheets(meta)&&assets?.normal===true,shiny=sheets(meta,true)&&assets?.shiny===true;
  return {dex,progress,normal,shiny,hunt:normal&&shiny&&(progress==='hunt'||progress==='collected'),collected:progress==='collected'};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={PILOT,ACTIONS,sheets,plan};
 if(typeof document==='undefined'||typeof G==='undefined'||!G.PKMSVVStory?.legendaryRaidProgress)return;
 const tr=(vi,en)=>G.I18n?.lang==='en'?en:vi;
 const rootId='pkmsvv-legendary-raid-hub',entryId='pkmsvv-legendary-raid-entry';
 const verified=new Map();
 let root=null,selected=150,variant='normal',serial=0,party=false;
 const menu=()=>G.Game?.state==='ui'&&G.UI?.isOpen?.('scr-menu')===true;
 const unlocked=()=>!G.DB?.guest&&G.PKMSVVStory.endgameUnlocked();
 function catalog(){
  if(!unlocked())return [];
  return PILOT.map(d=>plan(d,G.PKMSVVStory.legendaryRaidProgress(d),G.SPRITE_META?.[d],verified.get(d))).filter(Boolean);
 }
 async function verify(dex){
  if(!PILOT.includes(dex))return null;
  const meta=G.SPRITE_META?.[dex];
  const check=async shiny=>{
   if(!sheets(meta,shiny))return false;
   try{
    await Promise.all(ACTIONS.map(async a=>{
     const i=new Image();i.src='assets/pokemon/'+dex+'/'+(shiny?'s/':'')+a+'.png';
     await i.decode();
     if(!i.naturalWidth||!i.naturalHeight)throw Error('Missing decoded sprite');
    }));return true;
   }catch(_){return false;}
  };
  const [normal,shiny]=await Promise.all([check(false),check(true)]);
  const result=Object.freeze({normal,shiny});verified.set(dex,result);return result;
 }
 function button(label,fn,cls='btn small'){
  const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.setAttribute('translate','no');b.onclick=fn;return b;
 }
 function close(){
  serial++;
  if(root){root.remove();root=null;G.PKMSVVModalNavQA?.invalidate?.();}
  document.getElementById(entryId)?.focus?.({preventScroll:true});
 }
 function render(loading=false){
  if(!root)return;
  if(!menu()||!unlocked()){close();return;}
  const choices=catalog(),chosen=choices.find(c=>c.dex===selected)||choices[0];
  if(chosen){selected=chosen.dex;if(!chosen.hunt)variant='normal';}
  root.replaceChildren();
  const panel=document.createElement('section');panel.className='pkmsvv-raid-panel';root.append(panel);
  const head=document.createElement('header'),h=document.createElement('h2'),back=button(tr('Đóng','Close'),close,'btn small ghost');
  h.textContent=tr('Thử thách Huyền thoại','Legendary Raid');back.dataset.back='1';head.append(h,back);panel.append(head);
  const intro=document.createElement('p');intro.textContent=tr('Endgame sau Chương 10 · Thắng Raid thường, rồi săn Shiny của đúng Pokémon đã sở hữu.','Postgame after Chapter 10 · Clear Normal Raid, then hunt the Shiny of that species.');panel.append(intro);
  const cards=document.createElement('div');cards.className='pkmsvv-raid-roster';panel.append(cards);
  for(const c of choices){
   const b=button('',()=>{selected=c.dex;variant='normal';render();},'pkmsvv-raid-species');
   b.dataset.raidDex=String(c.dex);b.setAttribute('aria-pressed',String(c.dex===selected));
   const cv=document.createElement('canvas');cv.width=128;cv.height=104;
   if(c.normal)G.UI.sprite(cv,c.dex,{scale:2,lively:true,shiny:false});
   const name=document.createElement('strong');name.textContent=G.DEX_BY[c.dex].name;
   const status=document.createElement('small');status.textContent=c.progress==='normal'?tr('Chưa sở hữu','Not owned'):c.progress==='collected'?tr('Đã có Shiny','Shiny collected'):tr('Đã có bản thường','Normal owned');
   b.append(cv,name,status);cards.append(b);
  }
  if(chosen){
   const detail=document.createElement('div');detail.className='pkmsvv-raid-detail';panel.append(detail);
   const view=document.createElement('canvas');view.width=180;view.height=144;view.dataset.raidPreview=variant;
   if(chosen.normal&&(variant==='normal'||chosen.hunt))G.UI.sprite(view,selected,{scale:2.5,lively:true,shiny:variant==='shiny'});
   const desc=document.createElement('div'),label=document.createElement('strong');label.textContent=G.DEX_BY[selected].name+(variant==='shiny'?' · Shiny':'');
   const tabs=document.createElement('div');tabs.className='pkmsvv-raid-tabs';
   const normal=button(tr('Raid thường','Normal Raid'),()=>{variant='normal';render();});
   normal.dataset.raidVariant='normal';normal.setAttribute('aria-pressed',String(variant==='normal'));normal.disabled=!chosen.normal;
   const shiny=button(tr('Săn Shiny','Shiny Hunter'),()=>{if(chosen.hunt){variant='shiny';render();}});
   shiny.dataset.raidVariant='shiny';shiny.setAttribute('aria-pressed',String(variant==='shiny'));shiny.disabled=!chosen.hunt;
   tabs.append(normal,shiny);const note=document.createElement('p');
   note.textContent=loading?tr('Đang xác minh tài nguyên...','Verifying sprites...'):!chosen.normal?tr('Thiếu tài nguyên chiến đấu.','Combat assets unavailable.'):chosen.progress==='normal'?tr('Cần sở hữu bản thường để mở Săn Shiny.','Own the Normal Pokémon to unlock Shiny Hunter.'):!chosen.shiny?tr('Chưa đủ sprite Shiny.','Shiny assets incomplete.'):chosen.collected?tr('Đã hoàn tất bộ sưu tập loài này.','This species collection is complete.'):tr('Đủ điều kiện săn Shiny.','Eligible for Shiny Hunter.');
   desc.append(label,tabs,note);
   let policy=null;
   try{policy=G.PKMSVVLegendaryRaidRewardsQA?.progress(G.DB.save,selected);}catch(_){
    note.textContent=tr('Dữ liệu Raid bị lỗi. Hãy dùng Save Guardian để khôi phục.','Invalid Raid history. Use Save Guardian to recover.');
   }
   if(policy&&chosen.hunt&&!policy.collected){
    const info=document.createElement('small');
    info.dataset.raidPityPreview='1';
    info.textContent=tr('Dự kiến: '+Math.round(policy.rate*100)+'% Shiny mỗi lần thắng, bảo đảm ở lần '+policy.guarantee+' · '+policy.clears+'/'+policy.guarantee+' (thông số QA).','Proposed: '+Math.round(policy.rate*100)+'% Shiny per win, guaranteed by clear '+policy.guarantee+' · '+policy.clears+'/'+policy.guarantee+' (QA balance).');
    desc.append(info);
   }
   const combat=G.PKMSVVLegendaryRaidCombatQA,team=G.PKMSVVRaidPartyQA;
   if(!team?.available())party=false;
   const partyTabs=document.createElement('div');partyTabs.className='pkmsvv-raid-tabs';
   for(const [value,label] of [[false,tr('Solo','Solo')],[true,tr('Đội 4 · 3 AI','Team of 4 · 3 AI')]]){
    const b=button(label,()=>{party=value;render();});b.dataset.raidParty=value?'team':'solo';
    b.setAttribute('aria-pressed',String(party===value));b.disabled=value&&!team?.available();partyTabs.append(b);
   }
   desc.append(partyTabs);
   if(party){const line=document.createElement('small');line.textContent=tr('Venusaur · Charizard · Blastoise. Boss +60% HP. Bạn gục là thua.','Venusaur · Charizard · Blastoise. Boss +60% HP. Your defeat ends the run.');desc.append(line);}
   const practice=button(tr('Thử chiến đấu','Combat practice'),()=>{
    if(combat?.canStart(selected,variant,false,party))combat.start(selected,variant,false,party);
   },'btn gold');
   practice.dataset.raidPractice='1';practice.disabled=!combat?.canStart(selected,variant,false,party);
   const reward=button(tr('Raid nhận thưởng · QA','Rewarded Raid · QA'),()=>{
    if(combat?.canStart(selected,variant,true,party))combat.start(selected,variant,true,party);
   },'btn gold');
   reward.dataset.raidRewarded='1';reward.disabled=!combat?.canStart(selected,variant,true,party);
   desc.append(practice,reward);detail.append(view,desc);
  }
  const preview=document.createElement('p');preview.className='pkmsvv-raid-qa-note';preview.textContent=tr('BẢN QA · Mewtwo và Rayquaza, 3 phase, 8 phút. Solo hoặc đội 4 với AI. Thưởng lưu thật trong hồ sơ QA. LAN chưa mở.','QA · Mewtwo and Rayquaza, three phases, 8 minutes. Solo or four-member AI party. Test rewards persist in the QA profile. LAN not available yet.');panel.append(preview);
  const result=G.PKMSVVLegendaryRaidCombatQA?.result?.();
  if(result){const p=document.createElement('p');p.dataset.raidResult=result.reason;
   const reward=result.reward;
   const label=result.awaitingAward?tr('Đang xác nhận thưởng LAN…','Confirming LAN reward…'):result.rewardPending?tr('Lưu thưởng thất bại. Thử lưu lại, không quay lại tỷ lệ.','Reward save failed. Retry the same roll.'):result.rewardDiscarded?tr('Đã bỏ thưởng chưa lưu','Unsaved reward discarded'):reward?.award?tr('Đã nhận ','Received ')+G.DEX_BY[reward.award.dex].name+(reward.award.shiny?' Shiny':''):reward&&!reward.unchanged?tr('Tiến độ Shiny: ','Shiny progress: ')+reward.clears+'/15':tr('Không nhận thưởng','No reward');
   p.textContent=(G.DEX_BY[result.dex]?.name||'Raid')+(result.variant==='shiny'?' Shiny':'')+' · '+(result.reason==='win'?tr('Chiến thắng','Victory'):result.reason==='timeout'?tr('Hết thời gian','Time expired'):result.reason==='lost'?tr('Thất bại','Defeat'):tr('Đã rời trận','Abandoned'))+' · '+Math.floor(result.seconds)+'s · '+label;panel.append(p);
   if(Array.isArray(result.skillStats)&&result.skillStats.length){
    const stats=document.createElement('section');stats.className='pkmsvv-raid-skill-stats';stats.dataset.raidSkillStats='1';
    const title=document.createElement('h3');title.textContent=tr('Thống kê kỹ năng','Skill damage');stats.append(title);
    const note=document.createElement('small');note.textContent=tr('HP boss mất do đòn kỹ năng ghi nhận. Không tính lá chắn, sát thương dư, độc/thiêu đốt theo thời gian hoặc nguồn chưa xác định.','Boss HP lost to recorded skill hits. Excludes shields, overkill, poison/burn ticks and unattributed sources.');stats.append(note);
    const fmt=new Intl.NumberFormat(G.I18n?.lang==='en'?'en':'vi',{maximumFractionDigits:1});
    for(const [i,actor] of result.skillStats.entries()){
     const group=document.createElement('div');group.dataset.raidSkillActor=String(i);
     const header=document.createElement('strong');header.textContent=actor.name+' · '+(actor.peer?tr('Đồng đội','Teammate'):actor.ally?'AI':tr('Bạn','You'))+' · '+fmt.format(actor.total);group.append(header);
     if(!actor.moves.length){const empty=document.createElement('small');empty.textContent=tr('Chưa gây sát thương bằng kỹ năng','No recorded skill damage');group.append(empty);}
     for(const move of actor.moves){
      const row=document.createElement('div');row.className='pkmsvv-raid-skill-row';row.dataset.raidSkillMove=move.id;
      const name=document.createElement('span');name.textContent=G.T?.(move.name,'move')||move.name;
      const damage=document.createElement('span');damage.textContent=fmt.format(move.damage)+' · '+move.hits+' '+tr('lượt trúng','hits');
      const bar=document.createElement('progress');bar.max=Math.max(1,actor.total);bar.value=move.damage;
      row.append(name,damage,bar);group.append(row);
     }
     stats.append(group);
    }
    panel.append(stats);
   }
   if(result.rewardPending){
    const retry=button(tr('Lưu thưởng lại','Retry reward save'),()=>{G.PKMSVVLegendaryRaidCombatQA.retryAward();render();},'btn gold');retry.dataset.raidRetry='1';
    const discard=button(tr('Bỏ thưởng chưa lưu','Discard unsaved reward'),()=>{if(globalThis.confirm(tr('Bỏ thưởng của trận này?','Discard the reward for this battle?'))){G.PKMSVVLegendaryRaidCombatQA.discardAward();render();}},'btn ghost');
    panel.append(retry,discard);
   }
  }
  G.PKMSVVModalNavQA?.invalidate?.();
  (panel.querySelector('[data-raid-dex][aria-pressed="true"]')||back).focus({preventScroll:true});
 }
 async function open(){
  if(!menu()||!unlocked())return false;
  if(root)return true;
  root=document.createElement('div');root.id=rootId;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('translate','no');document.body.append(root);
  const last=G.PKMSVVLegendaryRaidCombatQA?.result?.();
  selected=PILOT.includes(last?.dex)?last.dex:150;variant='normal';party=last?.party===true;const turn=++serial;render(true);
  await Promise.all([...PILOT.map(verify),G.PKMSVVRaidPartyQA?.verify()]);
  if(root&&turn===serial)render();
  return true;
 }
 function mount(){
  const list=document.querySelector('#scr-menu .menu-right .menu-list');
  let b=document.getElementById(entryId);
  if(!list||!unlocked()){b?.remove();return;}
  if(!b){b=button('',()=>{void open();},'menu-item');b.id=entryId;list.append(b);}
  b.textContent=tr('⚔ Thử thách Huyền thoại','⚔ Legendary Raid');
 }
 const old=G.MenuUI?.open;
 if(typeof old==='function')G.MenuUI.open=function(...args){const r=old.apply(this,args);mount();return r;};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
 G.PKMSVVLegendaryRaidQA=Object.freeze({PILOT,ACTIONS,catalog,verify,open,close,mount,refreshResult(){if(root)render();}});
})();
