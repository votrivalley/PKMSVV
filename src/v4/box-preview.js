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
  const add=(tag,txt)=>{const n=doc.createElement(tag);n.textContent=txt;el.append(n);return n;};
  const pair=(label,value,parent=el)=>{
   const line=doc.createElement('div'),count=doc.createElement('b');
   line.className='v4-row';line.textContent=label;count.textContent=value;
   line.append(count);parent.append(line);return line;
  };
  const gauge=(parent,label,value,max)=>{
   const bar=doc.createElement('progress');bar.max=max;bar.value=value;bar.setAttribute('aria-label',label);parent.append(bar);
  };
  const heading=L('Chuyển Sinh','Prestige');
  pair(heading,row.level+'/'+core.MAX_LEVEL);gauge(el,heading,row.level,core.MAX_LEVEL);
  add('small',L('Thưởng dự kiến ','Projected bonus ')+'+'+(row.bonusBP/100).toFixed(1)+'%'+L(' · Tối đa +20%',' · Max +20%'));
  if(!row.eligible)add('small',L('Mở sau Chương 10 và Rank 5.','Unlock after Chapter 10 and Rank 5.')+' · Rank '+row.rank+'/5');
  for(const task of row.tasks){
   const label=L(...labels[task.id]),p=add('div','');p.dataset.v4Task=task.id;
   pair((task.progress===task.goal?'✓ ':'')+label,task.progress.toLocaleString()+'/'+task.goal.toLocaleString(),p);
   gauge(p,label,task.progress,task.goal);
  }
  const cost=core.towerCost(row.level),points=s.pkmsvvV4Tower?.points??0;
  if(cost)pair(L('Điểm Tháp','Tower Points'),points+' / '+cost).classList.add('tower-cost');
  const mon=G.DEX_BY?.[it.dex];
  if(mon?.types&&G.Moves?.poolFor&&G.PKMSVVDecemberMovesQA?.v4Ids&&!it.formId){
   const ids=new Set(G.PKMSVVDecemberMovesQA.v4Ids);
   const moves=G.Moves.poolFor({...mon,dex:it.dex}).filter(id=>ids.has(id)).map(id=>G.Moves.BY_ID[id]).filter(Boolean);
   const details=add('details',''),summary=doc.createElement('summary');
   details.dataset.v4Moves=String(moves.length);
   summary.textContent=L('Chiêu mới 4.0 có thể học','New 4.0 moves available')+' · '+moves.length;
   details.append(summary);
   for(const m of moves){
    const line=doc.createElement('p');line.textContent=m.name+(m.desc?' — '+G.T(m.desc):'');details.append(line);
   }
  }

  const store=G.PKMSVVV4PrestigeStore;
  if(store&&row.eligible&&row.level<core.MAX_LEVEL&&row.tasks.every(t=>t.progress===t.goal)){
   const button=add('button',L('Chuyển Sinh cấp tiếp theo','Advance Prestige'));
   button.className='btn gold';button.type='button';button.disabled=points<cost;
   if(button.disabled)button.textContent=L('Cần thêm '+(cost-points)+' điểm Tháp','Earn '+(cost-points)+' more Tower points');
   button.onclick=()=>{
    if(G.DB?.save!==s||!store.advance(it.id)){button.textContent=L('Không thể lưu, thử lại','Save failed, retry');return;}
    el.remove();mount(profile,it,s,rank);
   };
  }
  if(row.eligible&&row.level<core.MAX_LEVEL){
   const remaining=row.tasks.filter(t=>t.progress<t.goal).length;
   if(remaining)add('small',L('Còn '+remaining+' nhiệm vụ để mở nút Chuyển Sinh.',remaining+' tasks left to unlock Advance Prestige.'));
  }
  add('small',L('Alpha · Thưởng chỉ số chưa áp dụng trong trận.','Alpha · Stat bonuses are not active in combat yet.'));
  const anchor=profile.querySelector('[data-box-power]')||profile.querySelector('#pkmbx-regional-collection');
  if(anchor)anchor.after(el);else profile.append(el);
  return true;
 }
 G.PKMSVVV4BoxPreview=Object.freeze({status,mount});
})();
