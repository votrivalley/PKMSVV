/* 4.0 Alpha: read-only per-instance progress panel. No rewards or stat changes. */
(function(){
 'use strict';
 const core=G.PKMSVVPrestigeV4;
 if(!core)throw Error('V4 Prestige core missing');
 const labels={
  defeats:['Đánh bại quái','Defeat enemies'],
  'arena-win':['Thắng Arena AI','Win AI Arena'],
  'explore-clear':['Hoàn thành Khám phá','Clear Explore'],
  'rift-win':['Thắng Khe nứt','Win Rift'],
  'raid-win':['Thắng Raid AI','Win AI Raid'],
  'tower-floor':['Đạt tầng Tháp Thiên Không','Reach Sky Tower floor']
 };
 const L=(vi,en)=>G.I18n?.lang==='vi'?vi:en;
 function status(s,it,rank){
  if(!s||!it||typeof it.id!=='string'||!G.PKMSVVBoxHub?.valid?.(s)||!G.PKMSVVBoxHub.item(s,it.id))return null;
  const map=s.pkmsvvV4Prestige,raw=map?.[it.id];
  if(map!==undefined&&(!map||typeof map!=='object'||Array.isArray(map)))return null;
  if(raw!==undefined&&(!core.valid(raw)||raw.instanceId!==it.id))return null;
  let row;try{row=raw??core.create(it.id);}catch(_){return null;}
  const profile={chapter10Done:s.pkmsvvChapter10Done===true,rank};
  return {instanceId:it.id,level:row.level,bonusBP:core.bonusBasisPoints(row.level),eligible:core.eligible(profile),chapter10Done:profile.chapter10Done,rank,
   tasks:core.tasks(row.level).map((task,i)=>({...task,progress:row.progress[i]})),readOnly:true};
 }
 function mount(profile,it,s,rank){
  const row=status(s,it,rank);if(!row||!profile)return false;
  const doc=profile.ownerDocument||document,el=doc.createElement('section');
  el.dataset.v4Prestige=row.instanceId;el.dataset.v4Eligible=String(row.eligible);el.setAttribute('translate','no');
  el.style.cssText='box-sizing:border-box;padding:10px;margin:8px 0;border:1px solid #85aaac;border-radius:10px;background:#183643;color:#f2f7f7;display:grid;gap:6px;min-width:0';
  const add=(tag,txt)=>{const n=doc.createElement(tag);n.textContent=txt;el.append(n);return n;};
  add('strong',L('Chuyển Sinh · Alpha 4.0','Prestige · Alpha 4.0')+' · '+row.level+'/'+core.MAX_LEVEL);
  const bar=doc.createElement('progress');bar.max=core.MAX_LEVEL;bar.value=row.level;bar.style.width='100%';bar.setAttribute('aria-label',L('Cấp Chuyển Sinh','Prestige level'));el.append(bar);
  add('small',L('Thưởng chỉ số dự kiến: ','Proposed stat bonus: ')+'+'+(row.bonusBP/100).toFixed(1)+'% / 20%');
  if(!row.eligible)add('small',L('Mở sau Chương 10 và Rank 5.','Unlock after Chapter 10 and Rank 5.')+' · Rank '+row.rank+'/5');
  for(const task of row.tasks){
   const label=labels[task.id],p=add('span',L(...label)+' · '+task.progress.toLocaleString()+'/'+task.goal.toLocaleString());p.dataset.v4Task=task.id;
  }
  const store=G.PKMSVVV4PrestigeStore;
  if(store&&row.eligible&&row.level<core.MAX_LEVEL&&row.tasks.every(t=>t.progress===t.goal)){
   const button=add('button',L('Chuyển Sinh cấp tiếp theo','Advance Prestige'));
   button.type='button';button.onclick=()=>{
    if(G.DB?.save!==s||!store.advance(it.id)){button.textContent=L('Không thể lưu, thử lại','Save failed, retry');return;}
    el.remove();mount(profile,it,s,rank);
   };
  }
  add('small',L('Alpha: chưa nhận tiến độ từ trận đấu, chưa cộng chỉ số.','Alpha: battle progress and combat bonuses not connected.'));
  const anchor=profile.querySelector('[data-box-power]')||profile.querySelector('#pkmbx-regional-collection');
  if(anchor)anchor.after(el);else profile.append(el);
  return true;
 }
 G.PKMSVVV4BoxPreview=Object.freeze({status,mount});
})();
