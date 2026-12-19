/* 4.0 Alpha: per-instance progression and local combat bonus. */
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
  add('small',L('HP và sát thương ','HP and damage ')+'+'+(row.bonusBP/100).toFixed(1)+'%'+L(' · Tối đa +50%',' · Max +50%'));
  if(!row.eligible)add('small',L('Mở sau Chương 10 và Rank 5.','Unlock after Chapter 10 and Rank 5.')+' · Rank '+row.rank+'/5');
  const hints={
   defeats:L('Khám phá Solo · Cộng số quái hạ khi kết toán, kể cả trận thua. Thắng Raid AI cộng 1.','Solo Explore · Kills accumulate at settlement even on defeat. AI raid wins add one.'),
   'arena-win':L('Arena → Đấu AI · Chọn đúng cá thể này và hạ đối thủ.','Arena → AI · Select this individual and defeat the opponent.'),
   'explore-clear':L('Khám phá Solo · Hạ trùm cuối vùng và kết toán trận.','Solo Explore · Beat the final regional boss and finish the run.'),
   'rift-win':L('Khám phá Solo · Vào Khe Nứt, thắng thử thách rồi kết toán trận.','Solo Explore · Win a Rift and finish the run.'),
   'raid-win':L('Co-op → Raid Huyền Thoại · Chọn đấu với AI và thắng.','Co-op → Legendary Raid · Win with AI.'),
   'tower-floor':L('Tháp Thiên Không · Chơi đơn và vượt tầng yêu cầu. Các tầng không cộng dồn.','Sky Tower · Clear the required floor solo. Floor numbers do not add up.')
  };
  function fold(parent,title){
   const d=doc.createElement('details'),t=doc.createElement('summary');
   t.textContent=title;d.append(t);parent.append(d);return d;
  }
  function note(parent,text){const n=doc.createElement('div');n.textContent=text;parent.append(n);}
  const guide=fold(el,L('Hướng dẫn Chuyển Sinh','Prestige guide'));
  note(guide,L('Hoàn thành Chương 10 và nâng cá thể này lên 5 sao trước khi làm nhiệm vụ. Chọn từng dòng bên dưới để xem nơi thực hiện.','Finish Chapter 10 and reach Rank 5 first. Select each task for directions.'));
  note(guide,L('Điểm Tháp dùng chung, kiếm khi vượt tầng. Đủ 3 nhiệm vụ và điểm thì bấm Chuyển Sinh. Cấp mới đặt lại 3 nhiệm vụ, giữ mọi thưởng đã mở.','Earn shared points by clearing floors. Complete all tasks and spend points to advance. Tasks reset and bonuses stack.'));
  note(guide,L('Thưởng áp dụng trong Khám phá Solo, Arena AI, Raid AI và Tháp. PvP giữ nguyên.','Bonuses apply to Solo Explore, AI Arena, AI Raids and Tower. PvP stays unchanged.'));
  const rewards=fold(el,L('Xem thưởng 100 cấp','Preview 100 levels'));
  const perks={
   5:L('Tốc độ +5%','Speed +5%'),10:L('Chí mạng +5 điểm % · Hào quang lam','Crit +5 pp · Blue aura'),
   20:L('Hồi chiêu giảm 5%','Cooldown −5%'),25:L('Hào quang tím','Purple aura'),
   30:L('Sát thương trùm +10%','Boss damage +10%'),40:L('Giảm 8% sát thương nhận','Damage taken −8%'),
   50:L('Hồi sinh 1 lần/trận với 30% HP · Hào quang vàng','Revive once at 30% HP · Gold aura'),
   60:L('Thêm 10% tốc độ','Another 10% speed'),70:L('Sát thương chí mạng +25%','Critical damage +25%'),
   75:L('Hào quang đỏ','Red aura'),80:L('Hồi 1% HP mỗi 5 giây','Heal 1% every 5s'),
   90:L('Thêm 15% sát thương trùm','Another 15% boss damage'),
   100:L('Vương miện và hào quang cầu vồng. Dưới 30% HP, trong 12 giây tăng 80% sát thương, giảm 50% sát thương nhận và miễn làm chậm, choáng và đóng băng. Hồi 90 giây.','Crown and rainbow aura. Below 30% HP gain +80% damage, −50% damage taken and slow, stun and freeze immunity for 12s. Cooldown 90s.')
  };
  note(rewards,L('Mỗi cấp +0,5% HP và sát thương. Tổng thưởng theo cấp','Each level adds 0.5% HP and damage. Totals by level'));
  for(let start=1;start<=100;start+=10){
   const group=fold(rewards,'CS '+start+'–'+(start+9)+' · '+perks[start+9]);
   for(let i=start;i<start+10;i++)note(group,(i<=row.level?'✓ ':'')+'CS '+i+' · +'+i/2+'%'+(perks[i]?' · '+perks[i]:''));
  }
  const fx=doc.createElement('button');fx.type='button';
  function caption(){
   const hero=profile.querySelector('#pkmbx-hero');
   if(hero)hero.style.outline=row.level===100&&!s.csHideFX?'3px solid #da9223':'';
   fx.textContent=s.csHideFX?L('Bật hiệu ứng CS','Show effects'):L('Tắt hiệu ứng CS','Hide effects');}
  caption();fx.onclick=()=>{if(s!==G.DB.save)return;s.csHideFX=!s.csHideFX;if(G.DB.commit(true)===false)s.csHideFX=!s.csHideFX;caption();};rewards.append(fx);
  for(const task of row.tasks){
   const label=L(...labels[task.id]),p=add('div','');p.dataset.v4Task=task.id;
   note(fold(p,(task.progress===task.goal?'✓ ':'')+label+' · '+task.progress.toLocaleString()+'/'+task.goal.toLocaleString()),hints[task.id]);
   gauge(p,label,task.progress,task.goal);
  }
  if(row.level===100){
   const crown=add('button','');crown.type='button';crown.className='btn';
   function label(){crown.textContent=s.csHideCrown?L('Hiện vương miện','Show crown'):L('Ẩn vương miện','Hide crown');}
   label();crown.onclick=()=>{if(s!==G.DB.save)return;s.csHideCrown=!s.csHideCrown;if(G.DB.commit(true)===false)s.csHideCrown=!s.csHideCrown;label();};
  }
  const cost=core.towerCost(row.level),points=s.pkmsvvV4Tower?.points??0;
  if(cost)pair(L('Điểm Tháp','Tower Points'),points+' / '+cost).classList.add('tower-cost');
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
  const anchor=profile.querySelector('.pkmbx-rank-overview');
  (anchor||profile).append(el);
  return true;
 }
 G.PKMSVVV4BoxPreview=Object.freeze({status,mount});
})();
