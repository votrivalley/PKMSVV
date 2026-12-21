(function(){
 'use strict';
 if(document.head){
  const css=document.createElement('style');
  css.textContent=`
#v4-tower-lobby{font-family:inherit;line-height:1.4}
#v4-tower-lobby::backdrop{background:#071b2ca6}
#v4-tower-lobby .tower-art{position:relative;overflow:hidden;isolation:isolate}
#v4-tower-lobby .tower-art strong{font-weight:900;line-height:1.15}
#v4-tower-lobby .tower-line{display:grid;grid-template-columns:clamp(48px,12vw,74px) minmax(0,1fr);gap:12px;align-items:center;padding:12px;background:#f6fbf5;color:#193a40;border:1px solid #a4cdbd;border-radius:13px;font-size:clamp(14px,2vw,17px);line-height:1.45}
#v4-tower-lobby .tower-line img{border:2px solid #d0ae62;box-sizing:border-box}
#v4-tower-lobby .tower-line small{float:right;font-variant-numeric:tabular-nums;color:#526e71}
#v4-tower-lobby .tower-actions{display:flex;gap:8px}
#v4-tower-lobby .tower-actions .btn{flex:1;min-width:0;white-space:normal}
#v4-tower-lobby .tower-actions .gold{flex:2}
#v4-tower-lobby #tower-points{color:#234743!important;background:#e5f5ea;border:1px solid #95c6b1;border-radius:10px;padding:9px;font-weight:800}
@media(max-height:480px){#v4-tower-lobby .tower-art{height:64px!important}#v4-tower-lobby .tower-line{padding:7px;gap:8px;font-size:13px}}
#tower-lulu-talk{position:fixed;z-index:48;pointer-events:none;top:30%;right:max(10px,env(safe-area-inset-right));box-sizing:border-box;width:clamp(162px,25vw,252px);max-width:40vw;display:flex;gap:7px;align-items:flex-start;padding:8px;color:#fff8e7;background:linear-gradient(125deg,#463148,#2b263f);border:2px solid #ffdb93;border-radius:12px;box-shadow:0 3px 9px #091b3966;font-size:clamp(11px,1.2vw,14px);line-height:1.3}
#tower-lulu-talk img{width:clamp(30px,5vw,44px);image-rendering:pixelated;border-radius:7px;background:#ffeca9}
#tower-lulu-talk strong{display:block;color:#ffdc8f;margin-bottom:2px}
@media(max-width:480px){#tower-lulu-talk{top:24%;max-width:42vw;padding:5px;gap:4px}}
[data-v4-prestige]{display:grid;gap:8px;padding:12px;margin:4px 0 0;min-width:0;border:1px solid #a4c9b8;border-radius:14px;background:linear-gradient(160deg,#fbfff6,#e2f3ec);color:#223f42;font-size:13px;line-height:1.38;box-shadow:0 3px 0 #10293824}
[data-v4-prestige] .v4-row{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;font-weight:700;color:#234746}
[data-v4-prestige] .v4-row b{font-variant-numeric:tabular-nums;color:#12624f}
[data-v4-prestige]>.v4-row:first-child{font-size:17px;font-weight:900}
[data-v4-prestige]>.v4-row:first-child b{border-radius:8px;background:#195c56;color:#fff;padding:3px 8px;font-size:14px}
[data-v4-prestige] progress{appearance:none;display:block;width:100%;height:7px;background:#cadfd5;border:none;border-radius:8px;overflow:hidden}
[data-v4-prestige] progress::-webkit-progress-bar{background:#cadfd5}
[data-v4-prestige] progress::-webkit-progress-value{background:#148976;border-radius:8px}
[data-v4-prestige] progress::-moz-progress-bar{background:#148976}
[data-v4-prestige] [data-v4-task]{display:grid;gap:4px}
[data-v4-prestige] [data-v4-task] progress{height:4px}
[data-v4-prestige] .tower-cost{background:#fff1c2;border:1px solid #dfc77f;color:#654a13;padding:7px;border-radius:8px}
[data-v4-prestige] small{font-size:12px;color:#345650}
#pkmsvv-pokebox-overlay[data-pkmbx-screen="detail"] #pkmbx-profile .pkmbx-profile-tools>.pkmbx-hub-tabs:not(:has(.pkmbx-rank-tab)){grid-template-columns:repeat(2,minmax(0,1fr))!important}
@media(min-width:520px) and (max-width:1050px) and (min-aspect-ratio:4/5) and (max-aspect-ratio:3/2){
 #scr-menu#scr-menu.pkmsvv-v15-menu:not(.hidden){display:grid!important;grid-template-columns:minmax(0,1fr) clamp(195px,36vw,310px)!important;grid-template-rows:minmax(0,1fr)!important;gap:10px!important;padding:var(--pkmsvv-home-header-space,76px) 10px 28px!important}
 #scr-menu#scr-menu .menu-left,#scr-menu#scr-menu .menu-right.pkmsvv-v15-nav{width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-width:100%!important;padding:0!important;overflow-y:auto!important;justify-content:flex-start!important;box-sizing:border-box!important}
 #scr-menu#scr-menu .menu-left{grid-column:1!important;grid-row:1!important;gap:8px!important}
 #scr-menu#scr-menu .menu-right.pkmsvv-v15-nav{grid-column:2!important;grid-row:1!important}
 #scr-menu#scr-menu .menu-right.pkmsvv-v15-nav>.box{width:100%!important;max-width:100%!important;margin:0!important;padding:7px!important;box-sizing:border-box!important}
 #scr-menu#scr-menu .menu-right .menu-list{display:flex!important;flex-direction:column!important;gap:6px!important}
 #scr-menu#scr-menu .menu-left>.logo{margin:0!important;padding:0!important}
 #scr-menu#scr-menu .menu-left .partner-card{width:100%!important;box-sizing:border-box!important;margin:0!important;min-width:0!important;padding:10px!important;grid-template-columns:clamp(74px,14vw,125px) minmax(0,1fr)!important}
 #scr-menu#scr-menu .menu-left #menu-partner{width:100%!important;max-width:120px!important;height:auto!important;aspect-ratio:1}
 #scr-menu#scr-menu .menu-left .pkmsvv-v15-bottom{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;width:100%!important}
 #scr-menu#scr-menu .menu-left .pkmsvv-v15-bottom>*{width:100%!important;min-width:0!important;box-sizing:border-box!important;padding:8px!important}
 #topbar#topbar{max-width:100vw!important;gap:4px!important;overflow-x:auto!important;justify-content:flex-start!important}
 #topbar#topbar .pill,#topbar#topbar .btn{font-size:12px!important;padding:5px!important;min-width:0!important}
 #topbar#topbar .pkmsvv-top-actions,#topbar#topbar .pkmsvv-top-meta{gap:4px!important}
}
@media(max-width:519px) and (orientation:portrait){
 #scr-menu#scr-menu .menu-right.pkmsvv-v15-nav{width:100%!important;align-self:center!important}
 #scr-menu#scr-menu .menu-right>.box{width:94vw!important;margin-inline:auto!important}
}
.pkmsvv-build-items:has(.v4-statue-row){container-type:inline-size}
.v4-statue-row{display:grid;grid-template-columns:96px minmax(0,1fr) 150px;gap:12px;align-items:center;border:1px solid #70b4b4;border-radius:12px;padding:12px;background:#143e46;color:white;grid-column:1/-1}
.v4-statue-row strong{color:#ffe297;font-size:16px}
.v4-statue-row p{font-size:13px;line-height:1.4;margin:4px 0;color:#d9eeef}
.v4-statue-row>.btn.gold{width:100%;height:auto;min-height:44px;padding:8px 5px;white-space:normal;font-size:14px;line-height:1.3}
.v4-statue-row>img,.v4-statue-row>.v4-trophy{width:100%;height:auto;aspect-ratio:48/53;align-self:center}
@container(max-width:500px){.v4-statue-row{grid-template-columns:17% minmax(0,1fr) 29%;gap:6px;padding:6px}.v4-statue-row>.btn.gold{font-size:12px}.v4-statue-row strong{font-size:14px}.v4-statue-row p{font-size:12px}}
.pkmsvv-build-spot .v4-jewel{display:block;width:88%;height:88%;margin:auto;filter:drop-shadow(0 2px 1px #401825);pointer-events:none}
.pkmsvv-build-stage:has([data-gold-pippi-room],[data-gold-lulu-room]) .v4-jewel{display:none}
.v4-trophy{display:inline-block;position:relative;width:96px;height:106px;flex:none;background:radial-gradient(ellipse,#ffca4240,transparent 70%)}
.v4-trophy canvas{width:96px;height:106px;image-rendering:pixelated}
.v4-trophy i{position:absolute;left:7%;top:20%;width:14px;height:16px;background:#fff5ac;clip-path:polygon(50% 0,63% 39%,100% 50%,63% 61%,50% 100%,37% 61%,0 50%,37% 39%);animation:v4glint 2s infinite}
.v4-trophy i:nth-child(3){left:80%;top:42%;animation-delay:-.7s}
.v4-trophy i:nth-child(4){left:68%;top:6%;animation-delay:-1.3s}
@keyframes v4glint{0%,60%,100%{transform:scale(.12);opacity:0}80%{transform:scale(1.15);opacity:1}}
@media(prefers-reduced-motion:reduce){.v4-trophy i{animation:none}}
.v4-trophy canvas{width:100%;height:100%}
`;
  document.head.append(css);
 }
 const rules=G.PKMSVVTowerRules,store=G.PKMSVVV4PrestigeStore;
 const L=(vi,en)=>G.I18n?.lang==='vi'?vi:en;
 const name=()=>L('Tháp Thiên Không','Sky Tower');
 const tales=()=>[
  L('Thường · Tiếng chuông lạc nhịp','Normal · The missing chime'),
  L('Khó · Dấu chân dưới đá','Hard · Footprints in stone'),
  L('Nghịch Cảnh · Những người ở lại','Adversity · Those left behind')
 ];
 function tale(i){
  return [
   L('Lulu áp tai vào bậc đá. “Ba tiếng… rồi im. Mewtwo Y giữ mất tiếng cuối. Lần trước cậu lên đây, cậu đã hứa sẽ quay về đón tớ.”','Lulu listens at the steps. “Three chimes… then silence. Mewtwo Y kept the last one. You promised to come back for me.”'),
   L('Pippi tìm thấy dấu chân Lulu hóa đá, hướng ngược lên đỉnh. “Ní coi kỹ đi, đôi chân kia là của ní đó!” Mỗi lần Tyranitar giậm chân, một ký ức về lần leo đầu lại vỡ.','Pippi finds Lulu’s footprints in stone, leading back uphill. “Look! Those other tracks are yours!” Each stomp of Tyranitar shatters a memory of your first ascent.'),
   L('Sau lớp đá là những chiếc chuông mang tên cậu. Mỗi lần Chuyển Sinh, một người bạn đã ở lại giữ cửa. Lulu ngẩng nhìn Rayquaza giữa tâm bão. “Lần này, mình đưa tất cả về nhà.”','Behind the stone lie bells bearing your name. Each rebirth left a friend guarding the door. Lulu looks up at Rayquaza in the storm. “This time we bring everyone home.”')
  ][i];
 }
 const unlocked=s=>s?.pkmsvvChapter10Done===true&&!G.DB.guest;
 const record=s=>s.pkmsvvV4Tower===undefined?rules.create():s.pkmsvvV4Tower;
 const failed=()=>L('Không lưu được tiến độ Tháp.','Could not save Tower progress.');
 let run=null;
 // Only replace immutable fields. Restore original references if persistence fails.
 function save(s,next,extra={},stage=()=>{}){
  if(!unlocked(s)||G.DB.save!==s||!rules.valid(next))return false;
  const keys=['pkmsvvV4Tower','pkmsvvV4Prestige',...Object.keys(extra)];
  const old=Object.fromEntries(keys.filter(k=>Object.hasOwn(s,k)).map(k=>[k,s[k]]));
  try{
   Object.assign(s,extra,{pkmsvvV4Tower:next});stage();
   if(G.DB.commit(true)!==true)throw Error('commit');
   return true;
  }catch(_){
   for(const k of keys)if(Object.hasOwn(old,k))s[k]=old[k];else delete s[k];
   return false;
  }
 }
 function purchase(s){
  const r=record(s),w=s.pkmsvvCoopLab;
  if(!rules.valid(r)||!r.met||r.legendary||!Number.isSafeInteger(w?.coopCoins)||w.coopCoins<9999)return false;
  return save(s,{...r,legendary:true},{pkmsvvCoopLab:{...w,coopCoins:w.coopCoins-9999,equippedDecorBySlot:{...w.equippedDecorBySlot,trophy:null}}});
 }
 function cleared(r){return rules.valid(r)&&r.highest===50&&r.claimed.includes(50);}
 let outside=null;
 function leaveExplore(){outside?.actor?.quiet();outside=null;}
 function exploreLulu(){
  const pl=G.Game?.player,s=G.DB.save;
  if(run||!pl||pl.dead||G.Game.state==='ui'||!G.PKMSVVQuickRegion?.active||G.Coop?.active||G.Social?.room||G.Royale?.active||
     G.EggRush?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active||G.PKMSVVLegendaryRaidCombatQA?.active){
   if(outside)leaveExplore();
   return null;
  }
  if(outside?.pl===pl&&outside.s===s)return outside.actor;
  leaveExplore();
  if(G.Game.state!=='playing')return null;
  const r=record(s),choice=unlocked(s)&&r?.met&&cleared(r)?choiceOf(r):'0';
  outside={pl,s,actor:makeLulu(choice)};
  return outside.actor;
 }
 function makeLulu(choice){return choice==='0'?null:G.V4Lulu.companion(choice==='auto'?134:Number(choice),choice==='auto');}
 function choiceOf(r){
  if(!r)return '0';
  if(r.legendary&&r.choice==='auto')return 'auto';
  return G.V4Lulu.forms.some(f=>String(f[0])===r.choice)?r.choice:cleared(r)?'0':'133';
 }
 function cards(parent,onSelect,back){
  const s=G.DB.save,r=record(s);
  if(!unlocked(s)||!rules.valid(r)||!r.met)return false;
  const selected=choiceOf(r);
  function choose(value){
   if(record(s)!==r||!save(s,{...r,choice:value}))return G.UI.toast(failed());
   onSelect(value);
  }
  function render(forms){
   parent.replaceChildren();
   parent.setAttribute('data-tower-lab','companion');
   const hint=document.createElement('strong');
   hint.textContent=forms?L('Lulu · Chọn dạng tiến hóa','Lulu · Choose evolution'):cleared(r)?L('Chọn một bạn cho cả Khám phá và Tháp','Choose one companion for Exploration and the Tower'):L('Pippi ở Khám phá · Lulu ở Tháp. Mở rương tầng 50 để đổi bạn giữa hai nơi.','Pippi explores. Lulu climbs. Open the floor 50 chest to swap companions.');
   hint.style.color='#ffe297';parent.append(hint);
   const grid=document.createElement('div');
   grid.style.cssText='display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr));margin:12px 0';
   parent.append(grid);
   function card(id,dex,title,desc,active,fn){
    const b=document.createElement('button');b.type='button';b.id='tower-pick-'+id;b.setAttribute('aria-pressed',String(active));b.onclick=fn;
    b.style.cssText='display:grid;grid-template-columns:62px 1fr;align-items:center;text-align:left;gap:8px;min-height:98px;padding:10px;border-radius:12px;cursor:pointer;white-space:normal;color:white;border:2px solid '+(active?'#ffdb68':'#64979c')+';background:'+(active?'#284e62':'#143841');
    const portrait=id==='lulu'||id==='pippi';
    const cv=document.createElement(portrait?'img':'canvas');
    if(portrait){cv.alt='';cv.src=id==='lulu'?'images/v4-lulu/portrait_happy.png':'images/pippi/portrait/Happy.png';}
    cv.width=cv.height=60;cv.style.imageRendering='pixelated';
    const copy=document.createElement('span'),top=document.createElement('strong'),sub=document.createElement('small');
    top.textContent=title+(active?' ✓':'');top.style.color='#ffe297';sub.textContent=desc;sub.style.cssText='display:block;margin-top:4px;line-height:1.35;color:#daeeee';
    copy.append(top,sub);b.append(cv,copy);grid.append(b);if(!portrait)G.UI.sprite(cv,dex,{lively:true,scale:1.4});
   }
   if(!forms){
    card('pippi',35,'Pippi',L('Thân thiết và huấn luyện','Bond and training'),selected==='0',()=>cleared(r)?choose('0'):onSelect('0'));
    card('lulu',133,'Lulu',L('Chọn dạng tiến hóa','Choose evolution'),selected!=='0',()=>render(true));
   }else{
    if(r.legendary)card('auto',133,L('Huyền thoại','Legendary'),L('Tự đổi dạng trong trận','Switch automatically'),selected==='auto',()=>choose('auto'));
    for(const [dex,title,vi,en] of G.V4Lulu.forms)card(dex,dex,title,L(vi,en),selected===String(dex),()=>choose(String(dex)));
   }
   if(forms||back){
    const b=document.createElement('button');b.className='btn small ghost';b.textContent=L('← Quay lại','← Back');
    b.onclick=forms?()=>render(false):back;parent.append(b);
   }
   grid.firstElementChild?.focus?.({preventScroll:true});
   G.PKMSVVModalNavQA?.invalidate?.();
  }
  render(false);return true;
 }
 function memories(scroll,close){
  const s=G.DB.save,r=record(s);
  if(!unlocked(s)||!r?.met)return;
  for(const chapter of cleared(r)?[0,1,2]:r.summitSeen||r.highest>=49?[0,1]:[0]){
   const summit=chapter===1,ending=chapter===2;
   const btn=document.createElement('button');btn.type='button';btn.className='btn pkmsvv-memory-chapter gold is-open';
   btn.id=ending?'tower-ending-replay':summit?'tower-summit-replay':'tower-replay';
   const title=document.createElement('span'),hint=document.createElement('small');
   title.className='pkmsvv-memory-name';hint.className='pkmsvv-memory-requirement';
   title.textContent=ending?L('Chuyển Sinh · Tiếng chuông thứ tư','Rebirth · The fourth chime'):summit?L('Tháp Thiên Không · Tầng 50','Sky Tower · Floor 50'):L('Chương · Chuyển Sinh','Chapter · Rebirth');
   hint.textContent='✅ '+(ending?L('Mở rương tầng 50 · Pippi và Lulu có thể đổi chỗ','Open the floor 50 chest · Pippi and Lulu can switch places'):summit?L('Đặt chân lên tầng 50 · Tiếng chuông trong bóng tối','Reach floor 50 · A chime in the dark'):L('Hoàn thành Chương 10 và gặp Lulu ở chân Tháp','Complete Chapter 10 and meet Lulu at the tower'));
   btn.append(title,hint);
   btn.onclick=()=>{close();lobby(true,summit,false,ending?'replay':false);};scroll.append(btn);
  }
  for(const i of [1,2]){
   if(!rules.canEnter(r,i))continue;
   const btn=document.createElement('button');btn.type='button';
   btn.className='btn pkmsvv-memory-chapter gold is-open';
   btn.id='tower-route-memory-'+i;
   const label=document.createElement('span'),hint=document.createElement('small');
   label.className='pkmsvv-memory-name';label.textContent=tales()[i];
   hint.className='pkmsvv-memory-requirement';hint.textContent=L('Xem lại câu chuyện của Tháp','Replay this Tower story');
   btn.append(label,hint);btn.onclick=()=>{close();lobby(false,false,false,false,i);};scroll.append(btn);
  }
 }
 function lobby(replay=false,summit=false,live=false,ending=false,routeIndex=0){
  const s=G.DB.save;
  if(!unlocked(s)||(!live&&(run||G.Game.state!=='ui'))||G.Coop.active||G.Social?.room)return;
  const r=record(s);if(!rules.valid(r))return G.UI.toast(failed());
  const dialog=document.createElement('dialog');
  dialog.id='v4-tower-lobby';
  dialog.style.cssText='box-sizing:border-box;color:white;background:#112d42;border:2px solid #8ddad5;border-radius:16px;width:min(94vw,650px);max-height:93dvh;overflow:auto;padding:14px;box-shadow:0 12px 80px #061427aa';
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();
  const add=(tag,text,fn)=>{
   const el=document.createElement(tag);el.textContent=text;
   if(fn){el.className='btn';el.onclick=fn;el.style.cssText='display:block;width:100%;margin:8px 0 0;padding:8px;min-height:40px;white-space:normal;';}
   dialog.append(el);return el;
  };
  const banner=add('div','');
  banner.className='tower-art';banner.style.cssText='height:clamp(82px,26dvh,230px);border-radius:10px;display:flex;align-items:end;padding:12px;background:linear-gradient(transparent 45%,#09192be6),url("images/regions/10-sky-tower.webp") center 35% / cover';
  const actions=document.createElement('div');actions.className='tower-actions';
  const title=document.createElement('strong');title.textContent=name()+(r.met&&!replay?' · '+r.highest+'/50':'');title.style.cssText='font-size:clamp(18px,3vw,26px);color:#fff3bc;text-shadow:0 2px 4px #13283e';banner.append(title);
  if(routeIndex&&rules.canEnter(r,routeIndex)){
   title.textContent=tales()[routeIndex];
   add('p',tale(routeIndex));
   add('button',L('Về Ký ức','Back to Memories'),()=>{dialog.close();G.PKMSVVStory?.memories();});
   dialog.showModal();return;
  }
  if(!r.met||replay===true){
   title.textContent=ending?L('Chuyển Sinh · Tiếng chuông thứ tư','Rebirth · The fourth chime'):summit?L('Tháp Thiên Không · Tầng 50','Sky Tower · Floor 50'):L('Chương · Chuyển Sinh','Chapter · Rebirth');
   const beats=ending?[
    [null,'Một… hai… ba… Tớ chỉ gõ ba tiếng thôi. Tiếng thứ tư… từ trong rương à?','One… two… three… I only rang it three times. Did that fourth chime come from the chest?'],
    ['Inspired','Từ dưới chân Tháp đó! Tui rung chuông đáp lại. Rồi tự dưng… ủa, tui đang đứng trên đỉnh thiệt nè!','From the foot of the Tower! I rang back and suddenly… hey, I’m actually up here!'],
    [null,'Cánh cửa mở rồi. Tớ bước qua thử nhé… Cỏ ướt quá! Tớ cứ tưởng mình quên mất mùi mưa rồi.','The door’s open. Let me try… The grass is so wet! I thought I’d forgotten the smell of rain.'],
    ['Happy','Mai đổi ca nghen Lulu! Để tui leo Tháp với ní, còn bữa nào đi xa thì Lulu dẫn đường.','Let’s trade places tomorrow, Lulu! I’ll take a turn climbing and you can lead the way out there.'],
    [null,'Dù cậu Chuyển Sinh bao nhiêu lần, cứ gõ ba tiếng. Đứa nào ở nhà sẽ gõ tiếng thứ tư.','No matter how many times you’re reborn, ring three times. Whoever’s home will answer with the fourth.']
   ]:summit?[
    ['Surprised','Ủa, sao trên này có tiếng chân nữa? Tui đếm kỹ rồi nghen. Tui nghe qua chuông mà đếm được tới ba đứa lận!','Did you hear those footsteps? I counted twice. I can hear three sets of footsteps through the bell!'],
    [null,'Suỵt… Ba bước ngắn, một bước dài. Giống hệt lúc cậu qua cầu lần đầu.','Shh… Three short steps, one long one. Just like you the first time you crossed the bridge.'],
    ['Worried','Cái bóng của Rayquaza đang bước theo ký ức của ní đó! Đường nào nó vừa vẽ sáng lên thì né liền nghen!','Rayquaza’s shadow is following your memories! Get clear of the glowing trails before it strikes!'],
    [null,'Tớ đã nghe tiếng chân ấy suốt bao năm. Tớ tưởng lần này cậu cũng sẽ đi qua mà chẳng nhớ tớ.','I’ve heard those steps for years. I thought you’d walk right past me again.'],
    ['Determined','Lulu, gõ ba tiếng lên chuông đi. Tụi mình sẽ trả lời tiếng thứ tư. Lần này không ai bị bỏ lại hết!','Lulu, ring the bell three times. We’ll answer with the fourth. This time everyone comes home!']
   ]:[
    ['Surprised','Ní ơi, dậy coi! Mười Ấn Chứng vừa ngân lên. Mà tui đếm được… mười một tiếng.','Wake up! The ten seals just chimed. Only I counted… eleven.'],
    ['Inspired','Ủa, cái chuông nhỏ dưới chân cầu! Trên đó khắc tên ní. Nét chữ này… của ní mà?','Look, a little bell by the bridge! Your name is carved into it. Isn’t that your handwriting?'],
    ['Worried','“Nếu mình quên đường về, hãy rung chuông.” Hồi Arceus đưa ní qua đây, ai đã đứng chờ ở đầu cầu bên kia vậy?','“If I forget the way home, ring the bell.” When Arceus brought you here, who was waiting on the other side?'],
    [null,'Là tớ. Lulu đây. Cậu cứ sợ Chuyển Sinh lần nữa sẽ quên hết. Nên tớ giấu tiếng chuông của cậu trên tầng 50. Giờ có thứ gì đó đang gõ lại từ trong bóng tối…','It was me. Lulu. You were afraid another rebirth would cost you your memories. I hid the sound of your bell on floor 50. Now something in the dark is ringing it back…'],
    ['Determined','Hồi đó ní đâu có được chọn. Lần này thì có! Ní theo Lulu lên Tháp đi. Tui ở chân Tháp, cứ nói vào chuông là tui nghe!','Last time you didn’t get a choice. This time you do! Follow Lulu up. I’ll stay at the foot of the Tower. Speak into the bell and I’ll hear you!']
   ];
   const line=add('div','');line.className='tower-line';line.style.marginTop='10px';
   const guide=add('small','');guide.style.cssText='display:block;color:#d4eee5;line-height:1.4;margin-top:6px';
   let index=0;
   const done=()=>{
    dialog.close();dialog.remove(); // close event is asynchronous, avoid two dialogs sharing the lobby ID.
    if(!r.met&&((s.pkmsvvV4Tower!==undefined&&record(s)!==r)||!save(s,{...r,met:true})))return G.UI.toast(failed());
    if(live&&run)run.story=null;
    else if(ending==='first')return;
    else if(replay)G.PKMSVVStory?.memories();
    else lobby();
   };
   if(live){G.PKMSVVRuntimeControlsQA?.setSpeed(false);run.story=dialog;dialog.oncancel=e=>{e.preventDefault();done();};}
   const next=add('button','',()=>{if(++index===beats.length)done();else show();});
   next.id='tower-next';next.className='btn gold';
   function show(){
    const [emotion,vi,en]=beats[index],face=document.createElement('img');
    face.src=emotion?'images/pippi/portrait/'+emotion+'.png':'images/v4-lulu/'+(ending?'portrait_happy':summit?'portrait_tired':'portrait_focused')+'.png';
    face.alt=emotion?'Pippi':'Lulu';
    face.style.cssText='width:100%;image-rendering:pixelated;background:#ffe19b;border-radius:10px';
    const copy=document.createElement('div'),speaker=document.createElement('strong');speaker.style.color='#1a655d';speaker.textContent=emotion?'Pippi':'Lulu';
    const count=document.createElement('small');count.textContent=(index+1)+' / '+beats.length;
    copy.append(count,speaker,document.createElement('br'),L(vi,en));line.replaceChildren(face,copy);
    guide.hidden=index!==4||summit;
    if(!guide.hidden)guide.textContent=ending?L('Đã mở đồng hành chéo! Chọn Pippi hoặc Lulu tại Phòng nghiên cứu → Bạn đồng hành cho cả Khám phá và Tháp.','Choose Pippi or Lulu in Research Lab → Companions for both Exploration and the Tower.'):L('Chọn dạng Lulu trong Phòng nghiên cứu → Bạn đồng hành. Để Chuyển Sinh, đạt Rank 5, hoàn thành 3 nhiệm vụ và tích đủ Điểm Tháp.','Choose Lulu’s form in Research Lab → Companions. Prestige requires Rank 5, three completed tasks and enough Tower Points.');
    next.textContent=index===4?(live?L('Chiến đấu','Battle'):replay?L('Đóng','Close'):L('Vào sảnh Tháp','Enter lobby')):L('Tiếp ▶','Next ▶');
   }
   show();
   const skip=add('button',L('Bỏ qua','Skip'),done);skip.id='tower-skip';
   actions.append(skip,next);dialog.append(actions);
  }else{
   const it=G.PKMSVVBoxHub?.active?.(s),core=G.PKMSVVPrestigeV4;
   const level=it?s.pkmsvvV4Prestige?.[it.id]?.level??0:0;
   const cost=core?.towerCost(level);
   const points=add('p',L('Điểm Tháp: ','Tower points: ')+(r.points||0)+(cost?' / '+cost+L(' để Chuyển Sinh',' for Prestige'):L(' · Chuyển Sinh tối đa',' · Max Prestige')));
   points.id='tower-points';points.style.cssText='text-align:center;color:#ffe297;margin:12px 0';
   const modes=add('div','');modes.id='tower-modes';
   modes.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px';
   let mode;
   const names=[L('Thường','Normal'),L('Khó','Hard'),L('Nghịch Cảnh','Adversity')];
   const info=add('p','');info.style.cssText='font-weight:700;color:#ffe297;text-align:center;margin:10px 0';
   const chapter=add('div','');chapter.className='tower-chapter';
   const chapterTitle=document.createElement('strong'),story=document.createElement('p');
   chapter.append(chapterTitle);chapter.append(story);
   chapter.style.cssText='margin:8px 0;padding:10px 12px;background:#edf4ff;border-radius:12px;color:#20364e;line-height:1.45';
   story.style.cssText='margin:4px 0 0;color:#20364e';
   let cp=0;
   const pick=index=>{
    if(!rules.canEnter(r,index))return;
    const route=rules.lane(r,index);
    title.textContent=name()+' · '+route.highest+'/50';
    chapterTitle.textContent=tales()[index];story.textContent=tale(index);
    cp=rules.checkpoint(route);
    resume.hidden=!cp;resume.style.display=cp?'block':'none';
    resume.textContent=L('Vào Tháp · Tầng ','Enter Tower · Floor ')+(cp+1);
    start.textContent=cp?L('Chơi lại từ tầng 1','Restart at floor 1'):L('Vào Tháp','Enter Tower');
    mode=rules.modes[index];
    dialog.querySelector?.('#tower-team')?.remove();
    if(mode.adversity&&G.V4TowerParty&&!(r.nextEntry>Date.now())){
     add('button','Co-op LAN · 2–4',()=>{dialog.close();window.PKMSVVCoop.open('tower');}).id='tower-team';
    }
    Array.from(modes.children).forEach((btn,i)=>{
     btn.className=i===index?'btn gold':'btn';
     btn.setAttribute('aria-pressed',String(i===index));
    });
    const chest=[mode.ten&&mode.ten+' ×10',mode.chest&&mode.chest+L(' vé đơn',' singles')].filter(Boolean).join(' + ');
    info.textContent='Shadow Mega '+G.V4Guardians.pick(50,0,mode)[3]+' · '+L('Điểm & xu ','Points & coins ')+mode.percent+'% · Boss: '+mode.boss+L(' vé đơn · Rương: ',' singles · Chest: ')+chest+(mode.adversity?L(' · Né vòng tím trước khi nó phát nổ!',' · Dodge violet circles before they burst!'):'');
   };
   rules.modes.forEach((m,i)=>{
    const btn=document.createElement('button');btn.type='button';btn.id='tower-mode-'+i;
    btn.style.cssText='white-space:pre-line;line-height:1.4;padding:6px 2px;font-size:clamp(12px,2vw,16px)';
    btn.textContent=names[i]+'\n'+m.seconds/60+':00 · HP '+m.hp+'%';
    btn.disabled=!rules.canEnter(r,i);
    if(btn.disabled)btn.textContent='🔒 '+names[i]+'\n'+L('Qua tầng 50 · ','Clear floor 50 · ')+names[i-1];
    btn.onclick=()=>pick(i);modes.append(btn);
   });

   const note=add('p',L('Hồi 12 giờ ngay khi vào trận, kể cả khi thua hoặc thoát. Hết giờ trước khi lên cầu thang hoặc mở rương sẽ kết thúc lượt leo.', '12h cooldown on entry, even on defeat or exit. Reach the stairs or open the chest before time runs out.'));
   note.style.cssText='font-size:.9em;line-height:1.4;color:#d4eee5;margin:8px 0';
   const bells=add('p',L('Tầng 5, 15, 25, 35, 45 · Chạm hai chuông trong 25 giây để hồi 15% HP và nhận thêm xu khi lên tầng.', 'Floors 5, 15, 25, 35, 45 · Touch both bells in 25s to heal 15% HP and earn bonus coins on exit.'));
   bells.style.cssText=note.style.cssText;

   const enter=n=>{dialog.close();begin(s,n,choiceOf(r),mode);};
   const resume=add('button','',()=>{if(cp)enter(cp+1);});resume.id='tower-resume';
   const start=add('button',cp?L('Chơi lại từ tầng 1','Restart at floor 1'):L('Vào Tháp','Enter Tower'),()=>enter(1));
   start.id='tower-start';
   pick(0);
   if(rules.canEnter(r,2)&&G.V4TowerParty?.ticket())add('button','Trở lại đội Tháp',()=>G.V4TowerParty.rejoin(dialog,
    cfg=>begin(s,1,choiceOf(r),rules.modes[2],cfg),receive)).id='tower-rejoin';
   if(r.nextEntry>Date.now()){
    const clock=add('p','');clock.id='tower-clock';clock.style.textAlign='center';
    const tick=()=>{
     const left=Math.max(0,Math.ceil((r.nextEntry-Date.now())/1000));
     start.disabled=left>0;
     const resume=dialog.querySelector?.('#tower-resume');
     if(resume)resume.disabled=start.disabled;
     clock.textContent=left?L('Lượt tiếp theo sau ','Next run in ')+[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(v=>String(v).padStart(2,'0')).join(':'):'';
     if(left&&dialog.isConnected&&typeof setTimeout==='function')setTimeout(tick,1000);
    };
    tick();
   }
  }
  if(r.met&&!replay)add('button',L('Quay lại','Back'),()=>dialog.close());
  if(r.met&&!replay){
   const primary=dialog.querySelector?.('#tower-resume, #tower-start');
   if(primary)primary.className='btn gold';
   const back=dialog.lastElementChild;
   if(back)back.className='btn ghost';
  }
  dialog.showModal();
 }
 function begin(s,n,choice,mode,party){
  if(run||G.Game.state!=='ui'||G.DB.save!==s||!unlocked(s)||G.Coop.active||G.Social?.room)return;
  const r=record(s);
  const index=rules.modes.indexOf(mode);
  if(!rules.canEnter(r,index)||(party&&index!==2)||(!party?.resuming&&r.nextEntry>Date.now())||!r.met||![1,rules.checkpoint(rules.lane(r,index))+1].includes(n))return;
  if(choice==='auto'?!r.legendary:choice!=='0'&&!G.V4Lulu.forms.some(f=>String(f[0])===choice))return;
  leaveExplore();
  run={s,mode,party,lulu:makeLulu(choice),scaled:new WeakSet()};
  run.first=n;
  // The pre-battle Berry picker defers native start. Bind only on the
  // first simulation tick, after the actual player has been created.
  try{
   G.Game.startRun(party);
   if(party){
    if(!G.Coop.active||!G.Game.player){run=null;return false;}
    if(!run.p)bind(G.Game.player);
   }
   return !!run;
  }catch(e){finish(failed());throw e;}
 }
 function bind(p){
  try{
   const r=record(run.s),now=Date.now();
   if(!run.party?.resuming&&(r.nextEntry>now||!save(run.s,{...r,nextEntry:now+rules.COOLDOWN}))){
    finish(failed());return;
   }
   run.p=p;store.beginTower(p,run.s);
   const hud=document.createElement('div');hud.id='tower-hud';
   hud.style.cssText='position:fixed;top:calc(env(safe-area-inset-top,0px) + clamp(62px,10vh,95px));left:calc(env(safe-area-inset-left,0px) + 12px);color:#ffea9c;text-shadow:0 2px 2px #0a142a,-1px -1px 1px #0a142a;font-weight:900;pointer-events:none;font-size:clamp(13px,1.7vw,17px)';
   const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
   canvas.style.cssText='display:block;width:clamp(78px,min(18vw,18vh),136px);aspect-ratio:1;border-radius:9px;border:2px solid #93b7d1;margin-bottom:4px;opacity:.93';
   const counter=document.createElement('div');counter.id='tower-counter';
   const timer=document.createElement('div');timer.id='tower-timer';
   timer.style.cssText='font-variant-numeric:tabular-nums;background:#0a193bd9;border-radius:6px;padding:3px 8px;width:fit-content;margin-top:3px';
   hud.append(canvas,counter,timer);document.body.append(hud);Object.assign(run,{hud,canvas,counter,timer});
   floor(run.first);
  }catch(e){finish(failed());throw e;}
 }
 function floor(n){
  G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();G.Spawner.reset();
  run.lulu?.regroup();
  let seed=(run.party?.seed||0)+n*1000003;
  const random=run.party?()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296):Math.random;
  run.map=G.V4TowerMap.generate(n,random);run.nextMap=0;run.ready=false;
  // Opposite ends of the guaranteed clear central lane. No extra spawns.
  const side=random()<.5?-1:1;
  run.curse=run.mode.adversity?{cool:6,wind:0,flash:0,zones:[]}:null;
  run.bell=n%10===5?{x:16+side*384,y:16,hits:0}:null;
  G.World.reset(Math.floor(random()*2147483646)+1);
  G.Pickups.clear();
  run.p.x=G.Camera.x=16;run.p.y=G.Camera.y=n>1?144:16;
  run.title?.remove();
  const title=document.createElement('div');title.id='tower-floor-title';
  title.style.cssText='position:fixed;top:23%;left:50%;transform:translateX(-50%);pointer-events:none;color:#fff1bc;text-shadow:0 2px 4px #101632,0 0 12px #23325b;font-size:clamp(24px,5vw,42px);font-weight:900;white-space:nowrap';
  title.textContent=L('Tầng ','Floor ')+n;document.body.append(title);run.title=title;run.hud.hidden=true;
  Object.assign(run,{f:rules.floor(n),time:0,nextSync:0,sentReady:false,sentBell:false,spell:null,start:run.p.kills,target:null,count:0});
 }
 function finish(msg){
  if(!run)return;
  G.PKMSVVRuntimeControlsQA?.setSpeed(false);
  const old=run;old.lulu?.quiet();run=null;old.story?.remove();old.hud?.remove();old.title?.remove();store.cancelTower(old.p);
  if(old.party)G.V4TowerParty.stop();
  G.UI.hideAll();G.Flow.goMenu();G.UI.toast(msg||L('Đã rời Tháp','Left Sky Tower'));
 }
 // Count dying actors until EnemyMgr removes them and increments kills.
 // This prevents a burst in the same frame from consuming a second slot.
 function acceptEnemy(boss){
  if(!run?.p||!run.f||run.ready||run.story)return false;
  if(run.party&&!run.party.leader)return true;
  const {f,p,start}=run;
  if(f.kind==='survival')return !boss&&run.time<f.goal;
  if(f.kind!=='kills')return boss&&!!run.summoning;
  return !boss&&p.kills-start+G.EnemyMgr.all().length<f.goal;
 }
 function populate(spawn,p,t){
  if(!run?.f||run.ready)return true;
  if(run.f.kind==='survival')return run.time>=run.f.goal;
  if(run.f.kind!=='kills')return true;
  // Place the full 35/50/65 roster on small floors. Later floors use a
  // bounded active group, reserving the rest until slots become free.
  const count=()=>G.EnemyMgr.all().length;
  const limit=Math.min(65,run.f.goal-(run.p.kills-run.start));
  const budget=limit-count();
  for(let i=0;i<budget;i++){
   const e=spawn(p,t,(count()*2.39996323)%(2*Math.PI));
   if(!e)continue;
   const extent=(run.map.radius-2)*32;
   for(let j=0;j<24;j++){
    const x=16+(Math.random()*2-1)*extent,y=16+(Math.random()*2-1)*extent;
    if(Math.hypot(x-p.x,y-p.y)<285||!G.World.isFree(x,y,26))continue;
    if(G.EnemyMgr.all().some(o=>o!==e&&Math.hypot(x-o.x,y-o.y)<54))continue;
    e.x=x;e.y=y;break;
   }
  }
  return true;
 }
 function update(dt,p){
  if(run.story)return true;
  if(!run.p)bind(p);
  if(!run)return true;
  const a=run,{s,f}=a;
  if(s!==G.DB.save||!unlocked(s)||a.p!==p){finish(failed());return true;}
  if(!a.party&&(p.dead||p.hp<=0))return false;
  a.time+=dt;
  const left=Math.ceil(a.mode.seconds-a.time-1e-8);
  if(left<=0){
   const msg=L('Hết giờ · Tầng ','Time up · Floor ')+f.number;
   if(a.party?.leader)G.Net.broadcast({k:'towerEnd'});
   if(G.Game.quit){G.Game.quit();G.UI.toast(msg);}else finish(msg);
   return true;
  }
  const clock=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  if(a.timer.textContent!==clock){
   a.timer.textContent=clock;a.timer.style.color=left<=30?'#ff9999':'#fff';
  }
  const bound=a.map.radius*32-20;
  p.x=Math.max(16-bound,Math.min(16+bound,p.x));p.y=Math.max(16-bound,Math.min(16+bound,p.y));
  const living=a.party?G.Coop.players().filter(u=>!u.dead):[p];
  if(!a.map.chest)G.Spawner.update(dt,[living[0]||p],Math.min(45,a.time)+Math.min(100,20+f.number*1.6));
  if(f.kind==='elite'||f.kind==='boss'){
   if(a.target?.dead&&a.target.hp<=0){a.count++;a.target=null;}
   if(!a.target&&a.count<f.goal){

    a.summoning=true;
    try{a.target=G.V4Guardians.spawn(a,living[0]||p);}
    finally{a.summoning=false;}
    if(a.target&&f.kind==='elite')a.target.hp=a.target.maxHp=Math.ceil(a.target.maxHp*.35/Math.sqrt(f.goal));
   }
  }
  for(const e of G.EnemyMgr.all())if(!a.scaled.has(e)&&!e.dead){
   a.scaled.add(e);const scale=f.enemyBasisPoints/10000;
   const size=a.party?.members.length||1;
   const mult=(e.boss?[0,1,2.1,3.25,4.5]:[0,1,1.85,2.65,3.5])[size];
   const hp=value=>Math.ceil(Math.ceil(value*scale*1.6)*a.mode.hp*mult/100);
   e.dmg*=1+.08*(size-1);
   e.maxHp=hp(e.maxHp);e.hp=hp(e.hp);e.dmg*=1.15*Math.sqrt(scale);
  }
  G.V4Guardians.tick(a,dt,p);
  if(!a.party&&(p.dead||p.hp<=0))return false;
  if(!p.dead)a.lulu?.tick(dt,p);
  const progress=f.kind==='kills'?p.kills-a.start:f.kind==='survival'?Math.floor(a.time):a.count;
  const label={kills:L('Hạ','Defeat'),survival:L('Sống (giây)','Survive (s)'),boss:'Boss',elite:L('Tinh anh','Elite')}[f.kind];
  if(a.title){
   if(a.time>=1.8){a.title.remove();a.title=null;a.hud.hidden=false;}
   else a.title.style.opacity=String(Math.min(1,(1.8-a.time)/.55));
  }
  const ready=progress>=f.goal;
  if(ready&&!a.ready){
   if(f.kind==='survival'){G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();}
   if(f.final){
    // Leave room to approach from any side without paying on the kill tick.
    a.map.chest=true;a.map.x=p.x>16?-80:112;a.map.y=16;
    G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();a.nextMap=0;
   }
   a.curse=null;
   a.ready=true;a.leaveFirst=Math.hypot(p.x-a.map.x,p.y-a.map.y)<46;
   G.FX.ring(a.map.x,a.map.y,10,70,'#ffdb5d',.7,4);
  }
  const team=a.party?G.Coop.players().filter(u=>!u.dead):[p];
  const b=a.bell;
  if(b&&b.hits<2){
   if(a.time>25)a.bell=null;
   else if(team.some(u=>Math.hypot(u.x-b.x,u.y-b.y)<=44)){
    G.FX.ring(b.x,b.y,10,72,'#7bffea',.6,4);
    b.hits++;b.x=32-b.x;a.nextMap=0;
    if(b.hits===2){
     if(!p.dead)p.hp=Math.min(p.maxHp,p.hp+Math.ceil(p.maxHp*.15));
     G.UI.toast(L('Chuông đôi · Hồi 15% HP · +xu khi lên tầng','Twin bells · Heal 15% HP · Bonus coins on exit'));
    }
   }
  }
  const objective=a.ready?(f.final?L('Mở rương','Open chest'):L('↑ Cầu thang','↑ Stairs')):a.spell?.wind>0?'⚠ '+a.spell.label:label+' '+progress+'/'+f.goal;
  const text=objective+(a.bell&&b.hits<2?' · '+L('Chuông ','Bells ')+b.hits+'/2 · '+Math.ceil(25-a.time)+'s':'');
  if(a.counter.textContent!==text)a.counter.textContent=text;
  G.V4TowerMap.minimap(a);
  if(a.party&&(a.time>=a.nextSync||a.ready&&!a.sentReady||b?.hits===2&&!a.sentBell)){
   a.sentReady=a.ready;a.sentBell=b?.hits===2;a.nextSync=a.time+.08;
   const zone=o=>o&&({wind:o.wind,flash:o.flash,zones:o.zones,damage:o.e?.dmg,cool:o.cool,i:o.i,label:o.label,cast:o.cast});
   G.Net.broadcast({k:'towerState',n:f.number,time:a.time,text,clock,ready:a.ready,x:a.map.x,y:a.map.y,
    start:a.start,bell:b,count:a.count,spell:zone(a.spell),curse:zone(a.curse)});
  }
  const distance=Math.min(...team.map(u=>Math.hypot(u.x-a.map.x,u.y-a.map.y)));
  if(distance>46)a.leaveFirst=false;
  if(!a.ready||a.leaveFirst||distance>34)return false;
  return settle(a,b);
 }
 function receive(m){
  const a=run;
  if(!a?.party||a.party.leader||!a.f||m?.n!==a.f.number)return;
  const p=a.p;
  if(m.k==='towerClear'){
   if(a.ready)settle(a,a.bell);
   else finish(failed());
   return;
  }
  if(m.k!=='towerState'||!Number.isFinite(m.time)||m.time<a.time)return;
  if(m.ready&&!a.ready&&(a.f.final||a.f.kind==='survival')){
   G.EnemyMgr.clear();G.Hazards.clear();G.Projectiles.clear();
  }
  if(m.bell?.hits===2&&a.bell?.hits!==2&&!p.dead)p.hp=Math.min(p.maxHp,p.hp+Math.ceil(p.maxHp*.15));
  if(!p.dead)a.lulu?.tick(Math.min(.25,m.time-a.time),p);
  a.count=m.count;a.start=m.start;a.time=m.time;a.ready=m.ready;a.bell=m.bell;
  if(m.ready&&a.f.final)Object.assign(a.map,{chest:true,x:m.x,y:m.y});
  if(a.time>=1.8){a.title?.remove();a.title=null;a.hud.hidden=false;}
  a.counter.textContent=m.text;a.timer.textContent=m.clock;
  for(const key of ['curse','spell']){
   const z=m[key];
   if(z?.flash>0&&!(a[key]?.flash>0)&&!p.dead&&z.zones.some(v=>G.V4Guardians.inside(v,p))){
    p.hurt(key==='curse'?p.maxHp*.12:Math.min(p.maxHp*.3,z.damage*.75),null,false,'special');
   }
   a[key]=z&&{...z,e:{}};
  }
  for(const e of G.EnemyMgr.all())if(e.boss&&!e.dead)G.V4Guardians.decorate(a,e,m.count);
  G.V4TowerMap.minimap(a);
 }
 function snapshot(){
  const a=run;
  return {k:'towerSync',n:a.f.number,time:a.time,start:a.start,count:a.count,ready:a.ready,
   bell:a.bell,x:a.map.x,y:a.map.y,actors:G.EnemyMgr.all().filter(e=>!e.dead).map(e=>({
    id:e.id,dex:e.dex,x:e.x,y:e.y,hp:e.maxHp,current:e.hp,dmg:e.dmg,boss:e.boss,shiny:e.shiny,
    beh:e.behavior,spd:e.spd,xp:e.xp,shotCd:e.def.shotCd,shotDmg:e.def.shotDmg,range:e.def.range}))};
 }
 function restore(m,returning){
  const a=run,p=a.p;
  if(a.f.number!==m.n){
   floor(m.n);
   // A disconnected player skips missed rewards, but can finish the new floor.
   const r=record(a.s);
   const route=rules.lane(r,2);
   if(route.highest<m.n-1&&!save(a.s,rules.mergeLane(r,2,{...route,highest:m.n-1})))return finish(failed());
  }
  Object.assign(a,{time:m.time,start:m.start,count:m.count,ready:m.ready,bell:m.bell});
  Object.assign(a.map,{x:m.x,y:m.y,chest:a.f.final&&m.ready});
  G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();
  for(const o of m.actors){
   const e=G.EnemyMgr.addRemote(o);e.hp=o.current;e.spd=o.spd;e.xp=o.xp;
   Object.assign(e.def,{shotCd:o.shotCd,shotDmg:o.shotDmg,range:o.range});
   if(e.boss)G.V4Guardians.decorate(a,e,m.count);
  }
  if(returning)a.party.resuming=false;
 }
 function promote(){
  const a=run;
  a.nextSync=0;a.target=null;
  for(const e of G.EnemyMgr.all()){
   if(e.dead)continue;
   e.remote=false;e.net=null;a.scaled.add(e);
   if(e.boss){
    a.target=e;
    if(a.spell)a.spell.e=e;
    else a.spell={e,i:G.V4Guardians.pick(a.f.number,a.count,a.mode)[2],label:e.name,cool:2,cast:0,zones:[],flash:0};
   }
  }
  if(!a.ready&&!a.target&&a.f.kind==='boss'&&a.count===0)a.spell=null;
 }
 function settle(a,b){
  const {s,f,p}=a;
  const index=rules.modes.indexOf(a.mode),root=record(s);
  const next=rules.complete(rules.lane(root,index),f.number),reward=rules.claim(next,f.number);
  const progress=rules.mergeLane(root,index,reward||next);
  const summit=index===0&&f.number===49&&!next?.summitSeen;
  if(next){
   if(summit&&!a.party)next.summitSeen=true;
   const points=(root.points??0)+rules.points(f.number,a.mode);
   progress.points=points;
  }
  const loot=rules.loot(s,f.number,!!reward,b?.hits===2,a.mode);
  if(!next||!loot||!save(s,progress,loot,()=>store.stageTowerFloor(p,s,f.number))){
   finish(failed());return true;
  }
  if(a.party?.leader)G.Net.broadcast({k:'towerClear',n:f.number});
  const singles=f.final?a.mode.chest:a.mode.boss;
  const gifts=[loot.coins&&'+'+((reward?a.mode.percent:0)+(b?.hits===2?a.mode.percent*1.5:0))+' PokéCoins',
   loot.tickets&&singles&&'+'+singles+L(' vé đơn',' tickets'),f.final&&a.mode.ten&&'+'+a.mode.ten+L(' vé ×10',' ×10 ticket(s)')].filter(Boolean).join(' · ');
  if(f.final){G.FX.burst(a.map.x,a.map.y,'#ffdc7a',18,95);finish((reward?L('Tiếng chuông thứ tư vang lên. Lulu đã về nhà.','The fourth chime rings. Lulu is home.')+' · ':name()+' ' )+'50/50'+' · '+gifts);if(reward&&index===0)lobby(true,false,false,'first');
   if(reward&&index===1)G.UI.toast(L('Đá vỡ. Từ dưới chân Tháp, hàng trăm tiếng chuông đáp lại. Đã mở Nghịch Cảnh và Co-op!','Stone breaks. Hundreds of bells answer. Adversity and Co-op unlocked!'));
   if(reward&&index===2)G.UI.toast(L('Bão tan. Lần đầu tiên, cả đoàn cùng bước xuống. Trên đỉnh không còn ai phải chờ.','The storm lifts. For once everyone walks down together. No one is left waiting.'));
   return true;}
  if(gifts)G.UI.toast(gifts);
  floor(f.number+1);if(summit&&!a.party){lobby(true,true,true);return true;}return false;
 }
 function sync(){
  const list=document.querySelector('.menu-right .menu-list');
  if(!list)return;
  let btn=document.getElementById('v4-tower');
  if(!unlocked(G.DB?.save)){btn?.remove();return;}
  if(!btn){
   btn=document.createElement('button');btn.id='v4-tower';btn.className='menu-item';btn.onclick=()=>lobby();
   const icon=document.createElement('span');icon.className='mi-ico';
   icon.innerHTML='<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" shape-rendering="crispEdges"><path fill="#243652" d="M15 0h2v4h2v3h2v3h2v3h-2v5h4v3h-2v6h4v4H5v-4h4v-6H7v-3h4v-5H9v-3h2V7h2V4h2z"/><path fill="#539ddd" d="M15 4h2v2h2v2h2v2H11V8h2V6h2z"/><path fill="#f5ffff" d="M12 13h8v5h-8zM10 21h12v6H10z"/><path fill="#89acc9" d="M18 13h2v5h-2zM20 21h2v6h-2z"/><path fill="#e9a834" d="M10 11h12v2H10zM8 19h16v2H8zM7 28h18v2H7zM15 1h2v3h-2z"/><path fill="#325682" d="M15 14h2v4h-2zM14 23h4v5h-4zM11 23h1v3h-1zM20 23h1v3h-1z"/></svg>';
   const label=document.createElement('span');label.className='pkmsvv-menu-copy';btn.append(icon,label);
   list.insertBefore(btn,list.children[5]||null);
  }
  if(btn.lastElementChild&&btn.lastElementChild.textContent!==name())btn.lastElementChild.textContent=name();
 }
 function goldenLulu(){
  const el=document.createElement('span');el.className='v4-trophy';el.setAttribute('role','img');el.setAttribute('aria-label',L('Tượng vàng Lulu','Golden Lulu'));
  const canvas=document.createElement('canvas');canvas.width=48;canvas.height=53;el.append(canvas);
  for(let i=0;i<3;i++)el.append(document.createElement('i'));
  const img=document.createElement('img');
  img.onload=()=>{
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   // Front idle frame of the supplied 54px sheet. Preserve alpha and
   // remap luminance to the metal ramp, including the original outline.
   ctx.drawImage(img,18,25,19,21,5,1,38,42);
   const pixels=ctx.getImageData(0,0,48,43),d=pixels.data;
   const gold=[[81,40,10],[144,72,11],[195,106,6],[232,148,16],[255,191,40],[255,220,87],[255,243,155],[255,253,210]];
   for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const y=(i/192)|0,x=i/4%48;
    const shine=(x+y>24&&x+y<32)||(x+y>54&&x+y<59);
    const l=(d[i]*.35+d[i+1]*.55+d[i+2]*.1);
    d.set(gold[Math.min(7,Math.floor(l/32)+(shine&&l>55?2:0))],i);
   }
   ctx.putImageData(pixels,0,0);
   for(const [y,w,h,color] of [[42,36,3,'#8a4919'],[42,34,1,'#fff09a'],[45,40,5,'#7c4019'],[45,38,2,'#ffc339'],[47,36,2,'#d68618'],[50,44,2,'#6e3812'],[50,42,1,'#ffe475']]){
    ctx.fillStyle=color;ctx.fillRect(24-w/2,y,w,h);
   }
   canvas.dataset.ready='true';
  };
  img.src='images/v4-lulu/eevee.png';return el;
 }
 function statueRow(row,art,title,desc,button,status){
  row.className='v4-statue-row';
  const copy=document.createElement('div');
  copy.append(title,desc);if(status)copy.append(status);
  button.className='btn gold';button.type='button';
  row.append(art);row.append(copy);row.append(button);
 }
 function labCard(parent,statue,refresh){
  const s=G.DB.save;
  if(!statue||!unlocked(s))return;
  const r=record(s);if(!rules.valid(r)||!r.met)return;
  const card=document.createElement('section');
  card.dataset.towerLab='statue';
  const title=document.createElement('strong'),desc=document.createElement('p');
  title.textContent=L('Lulu huyền thoại','Legendary Lulu');
  desc.textContent=L('Lulu tự đổi dạng tiến hóa theo tình huống trong Tháp.','Lulu adapts her evolution to battle conditions in the Tower.');
  const btn=document.createElement('button');
  const w=s.pkmsvvCoopLab,visible=r.legendary&&!r.luluStored&&(!w?.ownedDecor?.gold_pippi_statue||w.equippedDecorBySlot?.trophy===null);
  btn.textContent=r.legendary?(visible?L('Cất tượng','Store statue'):L('Trưng bày','Display statue')):L('Mua · 9.999 xu','Buy · 9,999 coins');
  btn.disabled=!r.legendary&&!(w?.coopCoins>=9999);
  if(r.legendary)btn.onclick=()=>{
   if(!btn.isConnected||record(s)!==r||w!==s.pkmsvvCoopLab)return;
   if(!save(s,{...r,luluStored:visible},{pkmsvvCoopLab:{...w,equippedDecorBySlot:{...w?.equippedDecorBySlot,trophy:null}}}))return G.UI.toast(failed());
   refresh();
  };
  else btn.onclick=()=>{
   if(!btn.isConnected||!confirm(title.textContent+' · '+btn.textContent+'?'))return;
   if(!purchase(s))return G.UI.toast(failed());
   refresh();G.UI.refreshCoins?.();
  };
  statueRow(card,goldenLulu(),title,desc,btn);
  parent.append(card);
 }
 function partyAction(role,detail,close){
  const s=G.DB.save,r=record(s);
  if(!unlocked(s)||!rules.canEnter(r,2)||run)return;
  if(!r.met){close();lobby();return;}
  const start=cfg=>begin(s,1,choiceOf(r),rules.modes[2],cfg);
  if(G.V4TowerParty.ticket())return G.V4TowerParty.rejoin({close},start,receive);
  if(r.nextEntry>Date.now()){
   detail.textContent=L('Tháp đang hồi lượt.','Tower cooldown active.');return;
  }
  G.V4TowerParty.open(detail,s,start,receive,role,close);
 }
 G.V4Tower={partyAction,get partyUnlocked(){return unlocked(G.DB?.save)&&rules.canEnter(record(G.DB.save),2);},snapshot,restore,promote,get number(){return run?.f?.number;},acceptEnemy,populate,memories,get reading(){return !!run?.story||!!G.V4TowerParty?.waiting;},get map(){return run?.map;},get exitOpen(){return !!run?.ready;},drawExit(ctx){G.V4TowerMap.draw(ctx,run);G.V4Guardians.draw(ctx,run);},cards,labCard,statueRow,goldenLulu,get active(){return !!run;},leaveExplore,get lulu(){return run?run.lulu:exploreLulu();},sync,update,finish};
 setInterval(sync,800);
})();
