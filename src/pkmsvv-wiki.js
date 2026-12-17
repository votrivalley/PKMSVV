/* Pokémon Chuyển Sinh: Research Lab hub for the former PC utilities.
 * No network dependencies: use the already bundled in-game Pokémon sprite system.
 */
G.PKMSVVWiki=(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 // Display-only labels; preserve existing verified locale assets.
 const researchLabels={
  requirement:['Hoàn thành Co-op Khai quật hóa thạch (Giải cứu Rotom) lần đầu để mở khóa nâng cấp các máy.','Complete Fossil Expedition Co-op (Rescue Rotom) for the first time to unlock machine upgrades.','Terminez le mode coopératif Expédition fossile (sauver Rotom) une première fois pour débloquer les améliorations des machines.','Completa per la prima volta la modalità cooperativa Spedizione fossili (salva Rotom) per sbloccare i potenziamenti delle macchine.','Conclua o modo cooperativo Expedição de Fósseis (Resgate Rotom) pela primeira vez para desbloquear as melhorias das máquinas.','首次完成化石挖掘合作模式（救援洛托姆）后解锁机器升级。','首次完成化石挖掘合作模式（救援洛托姆）後解鎖機器升級。'],
  locked:['🔒 Chưa mở khóa','🔒 Locked','🔒 Verrouillé','🔒 Bloccato','🔒 Bloqueado','🔒 未解锁','🔒 未解鎖'],
  funds:['Không đủ Xu Đồng Đội.','Not enough Co-op Coins.','Pièces coopératives insuffisantes.','Monete cooperative insufficienti.','Moedas cooperativas insuficientes.','合作币不足。','合作幣不足。'],
  art:['Chưa tải được hình máy.','Machine artwork unavailable.','Image de la machine indisponible.','Immagine della macchina non disponibile.','Imagem da máquina indisponível.','机器图片暂不可用。','機器圖片暫不可用。']
 };
 function researchLabel(id){const list=researchLabels[id];if(!list)return '';const i=['vi','en','fr','it','pt-BR','zh-Hans','zh-Hant'].indexOf(G.I18n?.lang||'vi');return list[i<0?1:i];}
 function close(){G.PKMSVVWinterLab?.closePicker?.(false);const el=$('pkmsvv-wiki-overlay');el?.querySelectorAll('.pkmsvv-research-room,.pkmsvv-build-stage').forEach(stage=>G.PKMSVVWinterLab?.clear(stage));el?.remove?.();}
 function megaMewtwoArt(){
  const f=(G.PKMSVV_MEGA_CATALOG||[]).find(f=>f.dex===150&&
   f.artReady&&G.SPRITE_META?.[f.spriteId]?.a?.Idle&&/mewtwo/i.test(f.key||''));
  return f?.spriteId||150; // Fallback preserves a recognizable Mewtwo, never a fake Mega sprite.
 }
 function installStyle(){
  if($('pkmsvv-pc-style'))return;
  const css=document.createElement('style');css.id='pkmsvv-pc-style';
  css.textContent=`
  #pkmsvv-wiki-overlay.pkmsvv-pc-overlay{position:fixed;inset:0;z-index:20000;
   display:flex;align-items:center;justify-content:center;box-sizing:border-box;
   width:100vw;height:100dvh;padding:max(6px,env(safe-area-inset-top))
   max(6px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom))
   max(6px,env(safe-area-inset-left));background:rgba(2,15,27,.82);
   overflow:hidden;overscroll-behavior:contain;touch-action:none}
  .pkmsvv-pc-overlay .pkmsvv-pc-panel{
   box-sizing:border-box;width:min(810px,100%);min-width:0;max-width:100%;
   height:auto;max-height:min(92dvh,880px);min-height:0;
   overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;
   touch-action:pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:thin;
   scrollbar-gutter:stable;overflow-anchor:none;scroll-behavior:auto;
   color:#effbf8;border:2px solid #a2e5db;border-radius:15px;
   box-shadow:0 18px 46px #0009;background:linear-gradient(145deg,#174952,#102b42);
   padding:clamp(8px,2vh,17px)}
  .pkmsvv-pc-header{position:sticky;top:0;z-index:2;
   display:flex;align-items:center;justify-content:space-between;
   gap:12px;margin-bottom:12px;padding:7px 5px;
   background:#17434e;border-radius:8px}
  .pkmsvv-pc-header h2{margin:0;font-size:clamp(19px,3vw,28px);color:#ffe28a}
  .pkmsvv-build-panel .pkmsvv-pc-header{flex-wrap:wrap;gap:6px 12px}
  .pkmsvv-build-wallet{display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;flex-wrap:wrap;padding:6px 10px;border:1px solid #f0d485;border-radius:8px;background:#102f3e;color:#fff0b5;font-size:clamp(11px,1.4vw,15px);font-weight:800}
  .pkmsvv-build-wallet strong{font-size:1.25em;color:#ffe084;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  .pkmsvv-build-unlock{margin:0 0 10px;padding:9px 12px;border:1px solid #f0d485;border-radius:8px;color:#ffe084;background:#263f45;font-weight:750;font-size:clamp(12px,1.5vw,15px);line-height:1.4;overflow-wrap:anywhere}
  #pkmsvv-wiki-overlay .pkmsvv-build-unlock[hidden]{display:none!important}
  @media(max-width:520px){.pkmsvv-build-panel .pkmsvv-build-wallet{order:3;flex:1 1 100%}}
  .pkmsvv-pc-close{border:2px solid #f0d485;background:#ffe084;color:#163847;font-weight:900;
   padding:8px 13px;border-radius:9px;cursor:pointer}
  .pkmsvv-pc-hint{margin:0 0 13px;color:#c0e5e1;font-size:13px}
  .pkmsvv-fossil-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:8px 0 12px;min-width:0}
  .pkmsvv-fossil-tools label{display:flex;flex-direction:column;gap:4px;flex:1 1 145px;min-width:0;font-size:12px;color:#d8eeeb}
  .pkmsvv-fossil-tools select{box-sizing:border-box;width:100%;min-width:0;min-height:36px;background:#173c4c;color:#effbf8;border:1px solid #82b9b5;border-radius:7px;padding:5px}
  .pkmsvv-fossil-tools select:focus-visible{outline:3px solid #ffe084}
  .pkmsvv-fossil-list progress{display:block;box-sizing:border-box;width:100%;height:10px;margin:3px 0 7px;accent-color:#75d4b0}
  .pkmsvv-fossil-row[data-fossil-ready="true"]{border-color:#8bd8ac}
  .pkmsvv-fossil-source{overflow-wrap:anywhere;color:#d6e8bb}
  .pkmsvv-fossil-list [data-fossil-result-count]{font-size:12px;color:#d8eeeb;margin:6px 0}
  .pkmsvv-pc-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
  .pkmsvv-pc-card{border:2px solid #88c9c3;background:linear-gradient(180deg,#235b64,#174450);
   border-radius:13px;padding:10px 9px 13px;cursor:pointer;color:#faffff;
   display:flex;align-items:center;flex-direction:column;text-align:center;gap:6px;
   min-width:0;transition:border-color .15s,transform .15s}
  .pkmsvv-pc-card:hover,.pkmsvv-pc-card:focus-visible{border-color:#ffe18e;transform:translateY(-2px)}
  .pkmsvv-pc-card canvas{width:118px;height:118px;max-width:100%;image-rendering:pixelated}
  .pkmsvv-pc-card strong{font-size:clamp(14px,2.1vw,18px);color:#ffdf89}
  .pkmsvv-pc-card small{font-size:12px;line-height:1.4;color:#d8eeeb}
  .pkmsvv-pc-guide{margin-top:14px;border:1px solid #84c6bc;border-radius:12px;padding:12px;background:#123640}
  .pkmsvv-pc-guide h3{color:#ffe6a0;margin:0 0 9px;font-size:17px}
  .pkmsvv-pc-berry-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
   gap:8px;max-height:none;overflow:visible}
  .pkmsvv-pc-berry-row{display:flex;align-items:center;gap:9px;padding:8px;border:1px solid #5b8e91;border-radius:9px;background:#1b4951}
  .pkmsvv-pc-berry-row img{width:38px;height:38px;object-fit:contain;image-rendering:pixelated;flex-shrink:0}
  .pkmsvv-pc-berry-row strong{color:#ffdf8c;display:block}
  .pkmsvv-pc-berry-row span{font-size:12px;line-height:1.5;color:#e4f5f2}
  .pkmsvv-pc-learn{margin-top:9px;border:1px solid #80bbb2;background:#204e55;border-radius:9px;padding:10px}
  .pkmsvv-pc-learn button{cursor:pointer;color:#ffe3a3;font-weight:bold;border:0;background:transparent;text-align:left;width:100%;padding:5px}
  .pkmsvv-pc-learn p{color:#d8efeb;font-size:13px;line-height:1.65}
  .pkmsvv-fusion-recipes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0}
  .pkmsvv-fusion-recipe{display:grid;grid-template-columns:52px minmax(0,1fr);
    gap:4px 10px;align-items:center;padding:9px;border:1px solid #82b9b5;
    border-radius:9px;background:#173c4c;color:#f4faf8;min-width:0}
  .pkmsvv-fusion-recipe .pkmsvv-fusion-icon{grid-row:1/5;width:52px;height:52px;
    object-fit:contain;filter:drop-shadow(0 0 4px #ffe68c44)}
  .pkmsvv-fusion-recipe .pkmsvv-fusion-move{display:inline-flex;align-items:center;
    gap:5px;min-width:0;color:#d7eeeb;font-size:11px;overflow-wrap:anywhere}
  .pkmsvv-fusion-recipe .pkmsvv-fusion-move svg,
  .pkmsvv-fusion-recipe .pkmsvv-fusion-move img{width:19px;height:19px}
  .pkmsvv-fusion-recipe .pkmsvv-fusion-result{color:#ffe19a;font-size:13px;line-height:1.3}
  .pkmsvv-fusion-recipe .pkmsvv-fusion-benefit{margin:2px 0!important;
    color:#f3fffb!important;font-size:12px!important;line-height:1.48!important}
  @media(max-width:630px){.pkmsvv-fusion-recipes{grid-template-columns:1fr}}
  
  .pkmsvv-pc-orb-details p{margin:7px 0;color:#e4f1ee;font-size:13px;line-height:1.6}
  .pkmsvv-pc-orb-item{display:flex;align-items:flex-start;gap:12px;
   border:1px solid #568a94;border-radius:9px;background:#153c4a;padding:7px 9px}
  .pkmsvv-pc-orb-item img.pkmsvv-orb-guide-icon{
   width:44px;height:44px;flex:0 0 44px;object-fit:contain;
   image-rendering:pixelated;filter:drop-shadow(0 2px 5px #031e38b0)}
  .pkmsvv-pc-orb-item .pkmsvv-orb-guide-copy{flex:1;min-width:0;line-height:1.5}
  .pkmsvv-pc-orb-item strong{color:#ffe29a;display:block;margin-bottom:2px}
  @media(max-width:540px){.pkmsvv-pc-orb-item img.pkmsvv-orb-guide-icon{
   width:37px;height:37px;flex-basis:37px}}


  .pkmsvv-pc-card .pkmsvv-pc-action{margin-top:auto;border-radius:8px;background:#ffdc68;
    color:#103841;padding:7px 12px;font-weight:900;font-size:13px}
  @media(orientation:landscape) and (max-height:500px){
   .pkmsvv-pc-overlay .pkmsvv-pc-panel{max-height:calc(100dvh - 12px)}
   .pkmsvv-pc-grid{gap:7px}
   .pkmsvv-pc-header{margin-bottom:7px}
   .pkmsvv-pc-card canvas{width:72px;height:72px;flex:0 0 72px}
   .pkmsvv-pc-card small{font-size:11px}
  }
  @media(max-width:580px){.pkmsvv-pc-grid{grid-template-columns:1fr;gap:8px}
   .pkmsvv-pc-card{flex-direction:row;justify-content:flex-start;text-align:left;flex-wrap:wrap}
   .pkmsvv-pc-card canvas{width:76px;height:76px;flex:0 0 76px}
   .pkmsvv-pc-card small{max-width:calc(100% - 88px)}.pkmsvv-pc-card .pkmsvv-pc-action{margin-left:auto}
  }`;
  document.head.append(css);
 }
 function installMenu(){
  const list=document.querySelector('#scr-menu .menu-right .menu-list');
  if(!list)return;
  let b=$('pkmsvv-menu-wiki');
  if(!b){
   b=document.createElement('button');b.type='button';b.id='pkmsvv-menu-wiki';
   b.className='menu-item pkmsvv-menu-wiki';
   const upgrade=list.querySelector('[data-go="upgrades"]');
   if(upgrade)list.insertBefore(b,upgrade);else list.append(b);
  }
  // Do not rebuild the same button on every MenuUI.open: Android and PC may
  // scroll-jump when focused descendants are replaced during navigation.
  if(!b.dataset.pkmsvvWikiReady){
   b.innerHTML='<span class="mi-ico">🔬</span><span class="pkmsvv-menu-copy"><span class="pkmsvv-menu-label">Phòng nghiên cứu</span><small>Hóa thạch · Sức mạnh Đặc biệt · Ấp trứng & hỗ trợ · Pippi</small></span>';
   b.dataset.pkmsvvWikiReady='1';
  }
  if(window.__PKMSVV_PIPPI_QA){
   const detail=b.querySelector('.pkmsvv-menu-copy small');
   if(detail){const label=tr('Hóa thạch · Sức mạnh Đặc biệt · Ấp trứng & hỗ trợ · Pippi','Fossils · Special Powers · Eggs & Supports · Pippi');detail.setAttribute('translate','no');if(detail.textContent!==label)detail.textContent=label;}
  }
  b.onclick=e=>{e.preventDefault();e.stopPropagation();open();};
 }
 function makeCard(grid,{title,desc,action,dex,onClick}){
  const b=document.createElement('button');b.type='button';b.className='pkmsvv-pc-card';
  b.setAttribute('aria-label',title+' — '+action);
  const canvas=document.createElement('canvas');canvas.width=144;canvas.height=144;
  canvas.setAttribute('aria-hidden','true');b.append(canvas);
  const name=document.createElement('strong');name.textContent=title;b.append(name);
  const detail=document.createElement('small');detail.textContent=desc;b.append(detail);
  const go=document.createElement('span');go.className='pkmsvv-pc-action';go.textContent=action;b.append(go);
  grid.append(b);
  try{
   if(!grid.hidden&&G.UI?.sprite)G.UI.sprite(canvas,dex,{lively:true,scale:2,hero:true});
   else if(G.UI?.spriteCanvas){const art=G.UI.spriteCanvas(dex,144,144,{lively:true,scale:2,hero:true});canvas.replaceWith(art);}
  }catch(_e){/* UI sprite not initialized yet; card remains usable */ }
  b.onclick=()=>{close();onClick();};
  return b;
 }
 // New fourth PC tile uses the already-persistent Bond save.
 function pippiCorner(){
  close();installStyle();
  const P=G.PKMSVVPippi,save=G.DB?.save;
  const shade=document.createElement('div');shade.id='pkmsvv-wiki-overlay';
  shade.className='pkmsvv-pc-overlay';shade.setAttribute('role','dialog');
  shade.setAttribute('aria-modal','true');
  shade.setAttribute('aria-label',tr('Bạn đồng hành','Companions'));
  shade.setAttribute('translate','no');shade.lang=G.I18n?.lang==='en'?'en':'vi';
  const box=document.createElement('section');box.className='pkmsvv-pc-panel pkmsvv-pippi-corner';
  const head=document.createElement('header');head.className='pkmsvv-pc-header';
  const title=document.createElement('h2');title.textContent=tr('Bạn đồng hành','Companions');
  const back=document.createElement('button');back.type='button';
  back.className='pkmsvv-pc-close';back.textContent=tr('← Phòng nghiên cứu','← Research Lab');
  back.setAttribute('data-back','');back.onclick=open;head.append(title,back);box.append(head);
  const body=document.createElement('div');body.className='pkmsvv-pippi-training';
  box.append(body);shade.append(box);document.body.append(shade);
  const specs=[
   ['heal',1,tr('Hồi máu','Healing'),tr('Mỗi cấp tăng 2% HP hồi phục.','+2% max HP healed per level.')],
   ['buff',2,tr('Cổ vũ','Cheer'),tr('Mỗi cấp tăng 1,5% sức tấn công khi buff.','+1.5% attack during buff per level.')],
   ['slow',3,tr('Làm chậm & Tăng tốc','Slow + Haste'),tr('Làm chậm tối đa 6 quái gần đó, đồng thời tăng tốc chạy 10%. Mỗi cấp huấn luyện tăng thêm 5% tốc độ, cùng hiệu lực làm chậm mạnh và lâu hơn.','Slow up to 6 enemies and boost movement speed by 10%; each training level adds 5% more speed plus stronger, longer slows.')],
   ['shield',7,tr('Khiên trăng','Moon Shield'),tr('Mỗi cấp tăng 0,35 giây bảo vệ nguy cấp.','+0.35 seconds emergency protection per level.')],
   ['cousin',4,tr('Gọi Em Họ','Call Cousin'),
    tr('Khi mất HP thật: Lv1 5% / 4 quái · Lv2 10% / 8 quái · Lv3 15% / 16 quái. Pikachu từ trời đáp xuống, giáng sét trắng gây tê liệt rồi bay đi. Chưa học thì không triệu hồi.',
       'On actual HP loss: Lv1 5% / 4 foes · Lv2 10% / 8 foes · Lv3 15% / 16 foes. Pikachu drops from the sky, calls down white stun lightning, then disappears.')]
  ];
  function draw(focusKey){
   body.replaceChildren();
   if(!P?.bondProgress||!save){
    const note=document.createElement('p');note.className='pkmsvv-pc-hint';
    note.textContent=tr('Chưa tải dữ liệu Pippi. Vào game rồi mở lại PC nhé.',
     'Pippi data is not ready. Enter the game and reopen PC.');
    body.append(note);return;
   }
   const state=P.data(save),progress=P.bondProgress(save),training=state.training;
   const gold=P.goldenStatue?.(save)===true;
   const hero=document.createElement('div');hero.className='pkmsvv-pippi-training-hero';
   const image=document.createElement('img');image.src='images/pippi/portrait/Happy.png';
   image.alt=tr('Pippi vui vẻ','Happy Pippi');image.width=64;image.height=64;
   image.className='pkmsvv-pippi-training-face';
   const summary=document.createElement('div');summary.className='pkmsvv-pippi-training-summary';
   const level=document.createElement('strong');level.textContent=tr('Pippi · Thân thiết ','Pippi · Bond ')+progress.bond+'/10';
   const points=document.createElement('span');points.className='pkmsvv-pippi-training-points';
   points.textContent=tr('Điểm huấn luyện: ','Training points: ')+progress.points;
   const next=document.createElement('span');next.textContent=progress.to===null?
    tr('Thân thiết tối đa · đã mở Moon Miracle','Max Bond · Moon Miracle unlocked'):
    tr('Tiến độ: ','Progress: ')+progress.xp+'/'+progress.to+' XP';
   const bar=document.createElement('progress');
   bar.max=progress.to===null?1:Math.max(1,progress.to-progress.from);
   bar.value=progress.to===null?1:Math.min(bar.max,Math.max(0,progress.xp-progress.from));
   bar.setAttribute('aria-label',tr('Tiến độ Thân thiết','Bond progress'));
   summary.append(level,points,next,bar);hero.append(image,summary);body.append(hero);
   if(gold){const blessing=document.createElement('p');blessing.className='pkmsvv-pc-hint';blessing.dataset.goldPippiBlessing='1';blessing.textContent=tr('🏆 Phúc Lành Pippi: toàn bộ kỹ năng đã kích hoạt trong Khám phá. Gọi Em Họ 18% · Hiệu quả +20% · Hồi chiêu -10%.','🏆 Pippi’s Blessing: all skills active in Explore. Call Cousin 18% · Effects +20% · Cooldown -10%.');body.append(blessing);}
   const hint=document.createElement('p');hint.className='pkmsvv-pc-hint';
   hint.textContent=tr('Mỗi cấp Thân thiết nhận 1 điểm. Sống sót, nhặt rương và để Pippi hỗ trợ để thân thiết hơn (mỗi việc thưởng tối đa 1 lần/trận).',
    'Each Bond level grants 1 point. Train Pippi’s abilities; unused points carry over.');
   body.append(hint);
   const passive=document.createElement('h3');passive.className='pkmsvv-pippi-train-section';
   passive.textContent=tr('Kỹ năng nội tại · học và nâng cấp','Passive skills · learn and upgrade');
   body.append(passive);
   const grid=document.createElement('div');grid.className='pkmsvv-pippi-training-grid';
   for(const [key,gate,name,description] of specs){
    const storyLocked=key==='cousin'&&!P.cousinStoryReady?.(save);
     const lv=training[key]||0,unlocked=!storyLocked&&state.bond>=gate;
     const visibleName=storyLocked&&!gold?tr('Kỹ năng ???','Unknown skill'):name;
    const item=document.createElement('section');item.className='pkmsvv-pippi-training-row';
    item.dataset.pippiSkill=key;
    item.dataset.pippiSkillState=!unlocked?'locked':lv>=3?'max':lv>0?'trained':'ready';
    const heading=document.createElement('div');heading.className='pkmsvv-pippi-skill-heading';
    const frame=document.createElement('span');frame.className='pkmsvv-pippi-skill-icon-frame';
    const art=document.createElement('span');art.className='pkmsvv-pippi-skill-icon';
    art.dataset.pippiSkillIcon=key;art.setAttribute('role','img');art.setAttribute('aria-label',visibleName);
     if(storyLocked&&!gold)art.style.visibility='hidden';
    frame.append(art);
    const details=document.createElement('span');details.className='pkmsvv-pippi-skill-details';
    const nameEl=document.createElement('strong');nameEl.textContent=visibleName;
    const rank=document.createElement('span');rank.className='pkmsvv-pippi-skill-rank';
    rank.textContent=lv>=3?'MAX':lv+'/3';
    const tiers=document.createElement('span');tiers.className='pkmsvv-pippi-skill-tiers';
    tiers.setAttribute('aria-hidden','true');
    for(let n=0;n<3;n++){
     const gem=document.createElement('span');gem.className=n<lv?'filled':'';tiers.append(gem);
    }
    details.append(nameEl,rank,tiers);heading.append(frame,details);
    const info=document.createElement('p');info.textContent=gold&&key==='cousin'?tr('Gọi Em Họ đã kích hoạt: 18% mỗi lần mất HP thật trong Khám phá. Số mục tiêu theo cấp huấn luyện (ít nhất 4), tê liệt +20%.','Call Cousin active: 18% per confirmed HP loss in Explore. Target limit follows training (minimum 4), +20% stun duration.'):storyLocked?
      tr('Hoàn thành cảnh truyện Chương 5 · Đồng Hành để khám phá kỹ năng này. Cấp đã học (nếu có) vẫn được giữ.','Finish the Chapter 5 Companions scene to discover this skill. Any previously trained levels are retained.'):
      key==='cousin'&&
     window.PKMSVV_PIPPI_COUSIN_QA_100===true?
     tr('🧪 BETA TEST: Pikachu gọi em họ 100% mỗi lần mất HP thật trong Khám phá (kể cả chưa học skill). Không áp dụng trong Co-op/Arena. Sau test sẽ trở lại tỉ lệ thông thường.',
      '🧪 BETA TEST: Pikachu triggers on every real HP loss in Explore (even without learning the skill). Not in Co-op/Arena. Normal rates return after QA.'):
     description;
    const button=document.createElement('button');button.type='button';
    button.className='pkmsvv-pippi-train-btn';button.dataset.pippiTrain=key;
    button.disabled=!unlocked||lv>=3||progress.points<1||typeof G.DB?.commit!=='function';
    button.textContent=storyLocked?tr('Mở sau cảnh Chương 5','After Chapter 5 scene'):
      !unlocked?tr('Mở ở Thân thiết ','Unlock at Bond ')+gate:
     lv>=3?tr('Đã MAX','MAX'):progress.points<1?tr('Chưa có điểm','No points'):
     tr('Nâng cấp +1','Train +1');
    const note=document.createElement('small');note.className='pkmsvv-pippi-train-status';
    note.textContent=gold?tr('Đã kích hoạt nhờ tượng · Huấn luyện vẫn theo Thân thiết/cốt truyện','Active via trophy · Training still follows Bond/story'):storyLocked?tr('Chưa đến mốc cốt truyện','Story milestone not reached'):
      unlocked?tr('Dùng 1 điểm huấn luyện','Spend 1 training point'):
     tr('Chưa mở khóa','Not yet unlocked');
    button.onclick=()=>{
     if(button.disabled)return;
     if(button.dataset.confirm!=='1'){
      button.dataset.confirm='1';button.textContent=tr('Xác nhận nâng cấp','Confirm training');return;
     }
     const result=P.train(save,key,()=>G.DB.commit(true));
     if(!result.ok){
      button.dataset.confirm='';button.textContent=tr('Thử lại','Retry');
      note.textContent=tr('Không lưu được hoặc không đủ điểm.','Save failed or insufficient points.');
      return;
     }
     draw(key);
    };
    item.append(heading,info,note,button);grid.append(item);
   }
   body.append(grid);
   const active=document.createElement('section');active.className='pkmsvv-pippi-active-skill';
   const activeName=document.createElement('strong');
   activeName.textContent=tr('Kỹ năng đặc biệt · Moon Miracle','Special skill · Moon Miracle');
   const activeStatus=document.createElement('p');
   activeStatus.textContent=state.bond>=10?
    tr('Đã mở ở Thân thiết 10: Clefairy → Clefable (2 giây) → thức tỉnh, hồi sinh và ngủ kiệt sức.',
       'Bond 10 unlocked: Clefairy → Clefable (2s) → awakening, revival, then exhaustion.'):
    tr('Mở tự động tại Thân thiết 10. Không tiêu tốn điểm huấn luyện.',
       'Automatically unlocks at Bond 10; requires no training points.');
   active.append(activeName,activeStatus);body.append(active);
   const candy=document.createElement('section');candy.className='pkmsvv-pippi-active-skill';
   const candyCount=Number(save.bag?.pippiReset)||0;
   const spent=Object.values(training).reduce((n,v)=>n+v,0);
   const candyName=document.createElement('strong');
   candyName.textContent=tr('Kẹo Tái Huấn Luyện','Training Reset Candy')+' ×'+candyCount;
   const candyDesc=document.createElement('p');
   candyDesc.textContent=tr('Hoàn lại tất cả điểm kỹ năng đã phân. Giữ nguyên cấp Thân thiết và kinh nghiệm. Mua ở Kecleon.',
    'Refund all spent training points. Keep friendship level and XP. Buy it from Kecleon.');
   const reset=document.createElement('button');reset.type='button';
   reset.dataset.pippiReset='1';reset.className='pkmsvv-pippi-train-btn';
   reset.disabled=!candyCount||!spent||typeof G.DB?.commit!=='function';
   reset.textContent=tr('Dùng 1 kẹo · Đặt lại kỹ năng','Use 1 candy · Reset training');
   reset.onclick=()=>{
    if(reset.disabled)return;
    if(reset.dataset.confirm!=='1'){
     reset.dataset.confirm='1';reset.textContent=tr('Xác nhận dùng kẹo','Confirm candy use');return;
    }
    const result=P.resetTraining(save,()=>G.DB.commit(true));
    if(!result.ok){reset.dataset.confirm='';reset.textContent=tr('Lưu lỗi · Thử lại','Save failed · Retry');return;}
    G.UI?.toast?.(tr('Pippi đã nhận lại '+result.refundedPoints+' điểm huấn luyện!',
       'Pippi recovered '+result.refundedPoints+' training points!'),2800);
    draw();body.querySelector('[data-pippi-reset]')?.focus({preventScroll:true});
   };
   candy.append(candyName,candyDesc,reset);body.append(candy);
   if(focusKey)body.querySelector('[data-pippi-train="'+focusKey+'"]')?.focus({preventScroll:true});
  }
  function chooseCompanion(){
   back.onclick=open;back.textContent=tr('← Phòng nghiên cứu','← Research Lab');
   if(!G.V4Tower?.cards?.(body,value=>{
    if(value==='0'){
     back.onclick=chooseCompanion;back.textContent=tr('← Bạn đồng hành','← Companions');draw();
    }else chooseCompanion();
   }))draw();
  }
  chooseCompanion();shade.addEventListener('click',e=>{if(e.target===shade)open();});
  back.focus({preventScroll:true});if(G.Pad?.name)G.Pad?.focusFirst?.();
  G.PKMSVVPippiGuide?.openFeature?.('companion');
  return true;
 }
 function fossilRestoration(){
  close();installStyle();
  const shade=document.createElement('div');shade.id='pkmsvv-wiki-overlay';
  shade.className='pkmsvv-pc-overlay';shade.setAttribute('role','dialog');shade.setAttribute('aria-modal','true');
  const box=document.createElement('section');box.className='pkmsvv-pc-panel pkmsvv-fossil-panel';
  const head=document.createElement('header');head.className='pkmsvv-pc-header';
  const title=document.createElement('h2');title.textContent=tr('🦴 Hồi sinh hóa thạch','🦴 Fossil Restoration');
  const back=document.createElement('button');back.type='button';back.className='pkmsvv-pc-close';
  back.textContent=tr('← Phòng nghiên cứu','← Research Lab');back.setAttribute('data-back','');back.onclick=open;
  head.append(title,back);box.append(head);
  const note=document.createElement('p');note.className='pkmsvv-pc-hint';
  note.textContent=tr('Đập đá đúng thế hệ để tìm hóa thạch. Lần đầu phải hoàn thành nhiệm vụ Co-op Phòng thí nghiệm thất lạc để mở máy vĩnh viễn. Vật liệu vẫn được giữ khi máy khóa.',
   'Find fossils in the right region. First complete the Lost Laboratory Co-op mission to unlock the restoration machine forever. Collected materials are safe.');
  box.append(note);
  // Read-only QA ART preview V2 — composite painting avoids the previous low-res
  // 320×224 blocky placeholder. Furnishings in this image are NOT owned decor;
  // real decorating requires separate transparent sprites and saved slot choices.
  const artArea=document.createElement('section');artArea.className='pkmsvv-lab-art-review';
  artArea.dataset.pkmsvvLabArtPreview='2';
  const artTitle=document.createElement('h3');
  artTitle.textContent=tr('Phòng nghiên cứu · bản phối cảnh chi tiết','Fossil Lab · detailed room preview');
  const artHint=document.createElement('p');artHint.className='pkmsvv-pc-hint';
  artHint.textContent=tr('Đây là phối cảnh mỹ thuật, chưa phải nội thất bạn sở hữu. Chọn một trong tám vị trí để xem. Máy phục nguyên vẫn khóa cho đến khi vượt nhiệm vụ Co-op lần đầu.',
    'This is an art mock-up, NOT your owned furniture. Choose one of eight fixed placements. Restoration stays locked until the first Co-op mission clear.');
  const stage=document.createElement('div');stage.className='pkmsvv-lab-art-stage';
  stage.dataset.labArtVersion='2';
  stage.setAttribute('role','group');
  stage.setAttribute('aria-label',tr('Bản phối cảnh phòng thí nghiệm chi tiết','Detailed laboratory room scene'));
  const detail=document.createElement('p');detail.className='pkmsvv-pc-hint pkmsvv-lab-art-detail';
  detail.textContent=tr('Máy phục nguyên ở trung tâm. Các vật thể đang thấy là minh họa, chưa phải đồ đã mở khóa.',
    'Central fossil machine. Visible furnishings are illustrative, not unlocked or purchased.');
  // These are v2 scene-specific click regions, NOT the final decoration layout.
  // Source coordinates are in normalized 320×224 room space.
  const spots=[
   ['wall_left',43,31,63,32,'Bảng khảo cổ bên trái','Left archaeology board'],
   ['wall_right',213,31,63,32,'Bảng khảo cổ bên phải','Right archaeology board'],
   ['center',111,44,97,98,'Máy phục nguyên','Restoration machine'],
   ['shelf_left',21,70,85,60,'Kệ mẫu hóa thạch','Fossil specimen shelf'],
   ['shelf_right',212,68,89,59,'Bàn nghiên cứu chính','Main research bench'],
   ['garden',5,131,82,70,'Vườn cổ sinh','Prehistoric garden'],
   ['desk',242,134,65,30,'Bàn máy tính khảo cổ','Archaeology computer desk'],
   ['trophy',236,165,64,39,'Bệ danh dự Tượng Vàng Pippi','Gold Pippi trophy pedestal']
  ];
  for(const [id,x,y,w,h,vi,en] of spots){
   const btn=document.createElement('button');btn.type='button';
   btn.className='pkmsvv-lab-art-hotspot';btn.dataset.labSlot=id;
   btn.style.left=x/320*100+'%';btn.style.top=y/224*100+'%';
   btn.style.width=w/320*100+'%';btn.style.height=h/224*100+'%';
   btn.setAttribute('aria-label',tr('Xem vị trí: '+vi,'View spot: '+en));
   btn.onclick=()=>{
    stage.querySelectorAll('.pkmsvv-lab-art-hotspot').forEach(b=>b.classList.remove('selected'));
    btn.classList.add('selected');
    detail.textContent=tr(vi,en)+' · '+tr(
     'Đây mới là vị trí minh họa, không tự mua đồ và không thay đổi save.',
     'Illustrative placement only; no purchases, no saved changes.');
   };stage.append(btn);
  }
  artArea.append(artTitle,artHint,stage,detail);box.append(artArea);
  const tools=document.createElement('div');tools.className='pkmsvv-fossil-tools';
  const makeFilter=(id,label,options)=>{
   const holder=document.createElement('label'),select=document.createElement('select');select.id=id;
   holder.append(document.createTextNode(label),select);
   for(const [value,text] of options){const opt=document.createElement('option');opt.value=String(value);opt.textContent=text;select.append(opt);}
   tools.append(holder);return select;
  };
  const source=G.PKMSVVFossils;
  const gens=[...new Set((source?.recipes||[]).map(r=>r.generation))].sort((a,b)=>a-b);
  const genFilter=makeFilter('pkmsvv-fossil-gen',tr('Vùng tìm hóa thạch','Fossil region'),[[0,tr('Tất cả vùng','All regions')],...gens.map(g=>[g,source?.regionPools?.[g]?.name||'Gen '+g])]);
  const stateFilter=makeFilter('pkmsvv-fossil-filter',tr('Hiển thị','Show'),[['all',tr('Tất cả','All')],['ready',tr('Đủ nguyên liệu','Materials ready')],['missing',tr('Chưa đủ nguyên liệu','Missing materials')],['owned',tr('Đã sở hữu / hồi sinh','Owned / restored')]]);
  genFilter.onchange=stateFilter.onchange=()=>draw();
  box.append(tools);
  const list=document.createElement('div');list.className='pkmsvv-fossil-list';box.append(list);
  // Fossils are tangible rocks until restored; never expose undiscovered
  // Pokémon silhouettes or species names as the primary list artwork.
  const fossilItems=new Set(['helix_fossil','dome_fossil','old_amber','root_fossil','claw_fossil','skull_fossil','armor_fossil','cover_fossil','plume_fossil','jaw_fossil','sail_fossil','fossilized_bird','fossilized_fish','fossilized_drake','fossilized_dino']);
  function fossilStone(id,found){
   const holder=document.createElement('span');holder.className='pkmsvv-fossil-stone'+(found?'':' undiscovered');
   holder.dataset.fossilMaterial=id;holder.setAttribute('aria-hidden','true');
   if(fossilItems.has(id)){
    const sprite=document.createElement('img');sprite.src='assets/fossil-items/'+id.replaceAll('_','-')+'.png';
    sprite.alt='';sprite.width=64;sprite.height=64;sprite.decoding='async';holder.append(sprite);
   }
   return holder;
  }
  function draw(){
   list.replaceChildren();
   const F=G.PKMSVVFossils,bag=F?.inventory?.()||{},s=G.DB?.save;
   const unlocked=s?.pkmsvvCoopLab?.machineUnlocked===true;
   if(!unlocked){
    const locked=document.createElement('p');locked.className='pkmsvv-pc-hint';
    locked.dataset.fossilLabLocked='1';
    locked.textContent=tr('🔒 Máy phục nguyên chưa mở! Pippi đang tìm đội khảo cổ. Nhiệm vụ Co-op hóa thạch sẽ xuất hiện ở bản cập nhật nhiệm vụ; bạn cứ giữ hóa thạch đã nhặt.',
      '🔒 Restoration machine locked! The Fossil Co-op mission is not playable in this QA yet. Keep your collected fossils.');
    list.append(locked);
   }
   if(!F?.recipes?.length){
    const waiting=document.createElement('p');waiting.textContent=tr('Dữ liệu hóa thạch chưa tải. Vào game rồi thử lại.', 'Fossil data not loaded. Enter the game and try again.');
    list.append(waiting);return;
   }
   const stock=document.createElement('p');stock.className='pkmsvv-pc-hint';
   const itemName=m=>G.I18n?.lang==='vi'?(m?.nameVi||m?.id):(m?.nameEn||m?.id);
   const pieces=F.materials.filter(m=>(Number(bag[m.id])||0)>0).map(m=>itemName(m)+' ×'+bag[m.id]);
   stock.textContent=tr('Túi hóa thạch: ','Fossils: ')+(pieces.join(' · ')||tr('Trống trơn. Đá còn cứng hơn đầu bạn đó.','Empty! Try breaking some rocks.'));
   list.append(stock);
   const progress=F.collectionProgress?.(s)||{revived:0,recipes:F.recipes.length,collected:0,total:25,complete:false};
   const medal=document.createElement('p');medal.className='pkmsvv-fossil-medal';
   medal.dataset.fossilAchievement=String(progress.collected);
   medal.dataset.fossilRevived=String(progress.revived);
   medal.textContent=progress.complete?
    tr('🏅 Nhà khảo cổ vĩ đại — Đã sưu tầm đủ 25 Pokémon hóa thạch!',
       '🏅 Great Archaeologist — All 25 fossil Pokémon collected!'):
    tr('🏅 Nhà khảo cổ vĩ đại · Đã sưu tầm '+progress.collected+'/'+progress.total+' Pokémon',
       '🏅 Great Archaeologist · Collected '+progress.collected+'/'+progress.total+' Pokémon');
   const explain=document.createElement('small');explain.className='pkmsvv-fossil-collection-hint';
   explain.textContent=tr('Có 15 loài hồi sinh trực tiếp từ hóa thạch và 10 dạng tiến hóa. Đã phục nguyên '+progress.revived+'/'+progress.recipes+' loài gốc.',
    '15 Pokémon revive directly from fossils; 10 are evolutions. Revived '+progress.revived+'/'+progress.recipes+' base species.');
   const bar=document.createElement('progress');bar.max=progress.total;bar.value=progress.collected;
   bar.setAttribute('aria-label',tr('Tiến độ sưu tầm hóa thạch','Fossil collection progress'));
   list.append(medal,bar,explain);
   const known=id=>!!s?.pkmsvvFossils?.discovered?.[id]||(Number(bag[id])||0)>0;
   const rows=F.recipes.map(formula=>{
    const restored=s?.pkmsvvFossils?.restored?.[formula.dex]===true,own=!!s?.owned?.[formula.dex];
    const found=formula.materialIds.some(known)||restored;
    const enough=formula.materialIds.every(id=>(Number(bag[id])||0)>=formula.materialIds.filter(x=>x===id).length);
    const ready=!own&&!restored&&enough;
    const can=unlocked&&!G.DB?.guest&&!!G.DEX_BY?.[formula.dex]&&!!G.SPRITE_META?.[formula.dex]&&ready;
    return {formula,restored,own,found,enough,ready,can};
   });
   const order=r=>r.can?0:r.ready?1:r.own||r.restored?3:2;
   const selectedGen=Number(genFilter.value),state=stateFilter.value;
   const shown=rows.filter(r=>(!selectedGen||r.formula.generation===selectedGen)&&
    (state==='all'||state==='ready'&&r.ready||state==='missing'&&!r.own&&!r.restored&&!r.enough||state==='owned'&&(r.own||r.restored)))
    .sort((a,b)=>order(a)-order(b)||a.formula.generation-b.formula.generation||a.formula.dex-b.formula.dex);
   const count=document.createElement('p');count.dataset.fossilResultCount=String(shown.length);count.setAttribute('aria-live','polite');
   count.textContent=tr('Có thể hồi sinh: ','Can restore: ')+rows.filter(r=>r.can).length+' · '+tr('Hiển thị: ','Showing: ')+shown.length+'/'+rows.length;
   list.append(count);
   if(!shown.length){const empty=document.createElement('p');empty.className='pkmsvv-pc-hint';empty.textContent=tr('Không có hóa thạch phù hợp.','No matching fossils.');list.append(empty);}
   for(const {formula,restored,own,found,ready,can} of shown){
    const row=document.createElement('article');row.className='pkmsvv-fossil-row';
    row.dataset.fossilGen=String(formula.generation);row.dataset.fossilReady=String(ready);
    const combined=!restored&&formula.materialIds.length===2;
    row.classList.toggle('pkmsvv-fossil-combination',combined);
    row.dataset.fossilState=restored?'restored':found?'found':'unknown';
    const art=document.createElement('div');art.className='pkmsvv-fossil-art';
    if(restored){
     const canvas=document.createElement('canvas');canvas.width=72;canvas.height=72;
     canvas.setAttribute('aria-label',formula.name);
     try{G.UI?.sprite?.(canvas,formula.dex,{hero:true,scale:1.2});}catch(_){}
     art.append(canvas);
    }else{
     const rocks=document.createElement('div');rocks.className='pkmsvv-fossil-rocks';
     if(combined)art.classList.add('is-combination');
     for(const materialId of formula.materialIds){
      const seen=!!s?.pkmsvvFossils?.discovered?.[materialId]||(Number(bag[materialId])||0)>0;
      if(combined){
       if(rocks.children.length){const plus=document.createElement('span');plus.className='pkmsvv-fossil-plus';plus.textContent='+';plus.setAttribute('aria-hidden','true');rocks.append(plus);}
       const card=document.createElement('div');card.className='pkmsvv-fossil-ingredient';card.dataset.materialId=materialId;
       const material=F.materials.find(m=>m.id===materialId),label=document.createElement('span');
       label.textContent=seen?(itemName(material)||materialId):'???';
       const count=document.createElement('strong');count.textContent='×'+(Number(bag[materialId])||0);
       card.append(fossilStone(materialId,seen),label,count);rocks.append(card);
      }else rocks.append(fossilStone(materialId,seen));
     }
     art.append(rocks);
    }
    const detail=document.createElement('div');detail.className='pkmsvv-fossil-detail';
    const name=document.createElement('strong');
    const materialName=id=>{const m=F.materials.find(x=>x.id===id);return restored||known(id)?(itemName(m)||id):'???';};
    const region=F.regionPools?.[formula.generation]?.name||'Gen '+formula.generation;
    name.textContent=restored?formula.name+' · '+region:
     found?formula.materialIds.map(materialName).join(' + ')+' · '+region:
     tr('??? · Hóa thạch chưa phát hiện','??? · Undiscovered fossil')+' · '+region;
    const ingredients=document.createElement('small');
    ingredients.dataset.fossilIngredients='1';
    ingredients.textContent=[...new Set(formula.materialIds)].map(id=>materialName(id)+' ('+(Number(bag[id])||0)+'/'+formula.materialIds.filter(x=>x===id).length+')').join(' + ');
    const hint=document.createElement('small');hint.className='pkmsvv-fossil-source';
    if(!own&&!restored&&!ready)hint.textContent=tr('Tìm bằng cách đập đá tại {name} (Khám phá Solo).','Break rocks in {name} (Solo Explore).').replace('{name}',region);
    const status=document.createElement('small');
    status.textContent=restored?tr('Đã hồi sinh · Hiện Pokémon','Restored · Pokémon revealed'):
     own?tr('Đã sở hữu Pokémon (chưa phục nguyên tại máy)','Already owns Pokémon (not restored at machine)'):
     !unlocked?tr('Máy khóa · Hoàn thành Co-op lần đầu','Machine locked · Complete first Co-op mission'):
     can?tr('Đủ vật liệu · Có thể hồi sinh','Materials ready · Can restore'):
     tr('Cần tìm đủ hóa thạch','Find required fossils');
    detail.append(name,ingredients,status);if(hint.textContent)detail.append(hint);
    // The 10 evolved species are collectible separately, not independent
    // fossil fragments. Never reveal a species name before base restoration.
    if(restored&&Array.isArray(formula.evolutionDexIds)&&formula.evolutionDexIds.length){
     const evolution=document.createElement('small');evolution.className='pkmsvv-fossil-evolution';
     evolution.textContent=formula.evolutionDexIds.map(dex=>
      s?.owned?.[dex]?
       tr('✓ Đã sưu tầm tiến hóa #','✓ Evolution collected #')+dex:
       tr('◇ Chưa sưu tầm tiến hóa #','◇ Evolution missing #')+dex).join(' · ');
     detail.append(evolution);
    }
    const button=document.createElement('button');button.type='button';button.className='pkmsvv-pc-close pkmsvv-fossil-revive';
    button.dataset.fossilDex=String(formula.dex);button.disabled=!can;
    button.textContent=restored?tr('Đã hồi sinh','Restored'):own?tr('Đã sở hữu','Owned'):
     !unlocked?tr('🔒 Chưa mở','🔒 Locked'):tr('Hồi sinh','Restore');
    button.onclick=()=>{
     if(button.disabled)return;
     const result=F.restore(formula.dex);
     if(!result.ok){G.UI?.toast?.(tr('Không thể phục nguyên. Hóa thạch vẫn được giữ.','Could not restore. Materials preserved.'),2600);return;}
     draw();const next=list.querySelector('.pkmsvv-fossil-revive:not(:disabled)');(next||stateFilter).focus({preventScroll:true});
    };
    row.append(art,detail,button);list.append(row);
   }
  }
  draw();shade.append(box);document.body.append(shade);
  back.focus({preventScroll:true});
  G.PKMSVVPippiGuide?.openFeature?.('fossil');
  return true;
 }
 function berryGuide(){
  close();installStyle();
  const shade=document.createElement('div');shade.id='pkmsvv-wiki-overlay';
  shade.className='pkmsvv-pc-overlay';shade.setAttribute('role','dialog');
  shade.setAttribute('aria-modal','true');
  const box=document.createElement('section');box.className='pkmsvv-pc-panel';
  const head=document.createElement('header');head.className='pkmsvv-pc-header';
  const h=document.createElement('h2');h.textContent=tr('🍓 CẨM NANG BERRY','🍓 BERRY GUIDE');
  const back=document.createElement('button');back.type='button';back.className='pkmsvv-pc-close';
  back.textContent=tr('← Phòng nghiên cứu','← Research Lab');back.setAttribute('data-back','');back.onclick=open;
  head.append(h,back);box.append(head);
  const intro=document.createElement('p');intro.className='pkmsvv-pc-hint';
  intro.textContent=tr('Berry dùng một lần, tối đa 2 quả mỗi trận; chọn trong 10 giây trước trận. Chương 6 cần sử dụng 5 loại khác nhau.',
  'Berries are single-use: up to two per match, selected in ten seconds. Chapter 6 requires five distinct kinds.');
  box.append(intro);
  const grid=document.createElement('div');grid.className='pkmsvv-pc-berry-list';
  for(const item of G.PKMSVVBerry?.TYPES||[]){
   const tile=document.createElement('div');tile.className='pkmsvv-pc-berry-row';
   const image=document.createElement('img');image.src='assets/berry/'+encodeURIComponent(item.id)+'.png';
   image.alt=item.name;image.loading='lazy';
   const text=document.createElement('div');const title=document.createElement('strong');
   title.textContent=item.name+' Berry';
   const effect=document.createElement('span');effect.textContent=tr(item.desc?.[0]||'',item.desc?.[1]||'');
   text.append(title,effect);tile.append(image,text);grid.append(tile);
  }
  box.append(grid);
  const note=document.createElement('p');note.className='pkmsvv-pc-hint';
  note.textContent=tr('Berry hiếm nhận từ Giải Cứu Berry. Mua Berry tại Kecleon Shop → Berry.',
   'Rare berries drop in Rescue Berry. Purchase berries in Kecleon Shop → Berry.');
  box.append(note);shade.append(box);document.body.append(shade);
  shade.addEventListener('click',e=>{if(e.target===shade)open();});
  // Focus must never drag the scrollable guide back to the first item.
  back.focus({preventScroll:true});
  // D-pad gets a highlighted button, but touch/mouse must not auto-scroll.
  if(G.Pad?.name)G.Pad?.focusFirst?.();
  G.PKMSVVPippiGuide?.openFeature?.('berry');return true;
 }
 // "Xây dựng" is a separate interaction mode. The room composition is still
 // a concept image, not a set of detachable sprites. Never fake owned decor.
 // Shop is a display/read-only storefront until its Co-op mission adapters
 // and separate decoration/costume sprites are verified. The weekly exchange
 // is a real atomic wallet transaction and uses the SAME Co-op coin balance.
 function coopShop(){
  close();installStyle();
  const E=G.PKMSVVCoopEconomy;
  const overlay=document.createElement('div');overlay.id='pkmsvv-wiki-overlay';
  overlay.className='pkmsvv-pc-overlay';overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  const panel=document.createElement('section');panel.className='pkmsvv-pc-panel pkmsvv-coop-shop-panel';
  const head=document.createElement('header');head.className='pkmsvv-pc-header';
  const title=document.createElement('h2');title.textContent=tr('🛒 Kho Hậu Cần Co-op','🛒 Co-op Supply Depot');
  const back=document.createElement('button');back.type='button';back.className='pkmsvv-pc-close';
  back.setAttribute('data-back','');back.textContent=tr('← Phòng nghiên cứu','← Research Lab');
  back.onclick=open;head.append(title,back);panel.append(head);
  const talk=document.createElement('p');talk.className='pkmsvv-coop-shop-talk';
  talk.textContent=tr('Đây là Kho Hậu Cần. Xem số Xu Đồng Đội và trạng thái từng món trước khi bấm nha.',
   'Welcome to Director Pippi’s Royal Laboratory! I own the shop. You do the hard work. Fair deal!');
  panel.append(talk);
  const state=document.createElement('div');state.className='pkmsvv-coop-shop-wallet';panel.append(state);
  const exchangePanel=document.createElement('section');exchangePanel.className='pkmsvv-coop-shop-exchange';panel.append(exchangePanel);
  const note=document.createElement('p');note.className='pkmsvv-pc-hint';
  note.textContent=tr('Xu Đồng Đội dùng chung cho các nhiệm vụ Co-op. Một số món trang trí vẫn là bản xem trước, chưa mua được; chỉ giao dịch có nút hoạt động mới dùng được.',
   'Co-op Coins are shared across missions. Some décor is preview-only; only enabled exchanges are available.');
  panel.append(note);
  const groups=document.createElement('div');groups.className='pkmsvv-coop-shop-groups';panel.append(groups);
  const cfg=E?.config;
  function renderWallet(){
   state.replaceChildren();exchangePanel.replaceChildren();
   const player=G.DB?.save;
   const balance=E?.normal?.(player);
   const left=document.createElement('strong');
   left.textContent=tr('Xu Đồng Đội: ','Co-op Coins: ')+(balance?.coopCoins??0);
   const right=document.createElement('strong');
   right.textContent='PokéCoins: '+(Number.isSafeInteger(player?.coins)?player.coins:0);
   state.append(left,right);
   if(!cfg?.currency?.exchange)return;
   const e=cfg.currency.exchange;
   const heading=document.createElement('strong');
   heading.textContent=tr('Quy đổi có giới hạn tuần','Weekly limited exchange');
   const text=document.createElement('small');
   const nowWeek=E.weekKey(Date.now());
   const used=balance.lastExchangeWeek===nowWeek?balance.weeklyPokeCoins:0;
   text.textContent=e.costCoopCoins+' '+tr('Xu Đồng Đội','Co-op Coins')+
    ' → '+e.earnPokeCoins+' PokéCoins · '+used+'/'+e.weeklyPokeCoinCap+
    tr(' PokéCoins tuần này',' PokéCoins this week');
   const action=document.createElement('button');action.type='button';
   action.className='pkmsvv-pc-close';action.dataset.coopExchange='1';
   action.textContent=tr('Đổi xu','Exchange coins');
   action.disabled=!E||!!G.DB?.guest||typeof G.DB?.commit!=='function'||
    balance.coopCoins<e.costCoopCoins||used+e.earnPokeCoins>e.weeklyPokeCoinCap;
   action.onclick=()=>{
    if(action.disabled)return;
    const result=E.exchange(G.DB.save,()=>G.DB.commit(true));
    if(result.ok){
     G.UI?.toast?.(tr('Đã đổi +'+result.awarded+' PokéCoins!','Exchanged +'+result.awarded+' PokéCoins!'),2200);
     talk.textContent=tr('Ô kìa, khách chịu chi! Nhớ để dành xu cho quầy Pippi nữa nghen!',
      'Such a big spender! Save a few coins for Pippi’s shop, okay?');
     renderWallet();
    }else{
     talk.textContent=tr('Đổi xu chưa được. Kiểm tra số dư, giới hạn tuần và dữ liệu lưu nhé.',
      'Exchange unavailable. Check balance, weekly cap and save.');
    }
   };
   exchangePanel.append(heading,text,action);
  }
  renderWallet();
  for(const group of cfg?.shop?.sections||[]){
   const block=document.createElement('section');block.className='pkmsvv-coop-shop-section';
   const h=document.createElement('h3');h.textContent=tr(group.nameVi,group.id);block.append(h);
   const items=group.catalogRef==='items'?cfg.items.filter(x=>x.price!==0):(group.items||[]);
   for(const item of items){
    const row=document.createElement('div');row.className='pkmsvv-coop-shop-item';
    const details=document.createElement('div');
    const name=document.createElement('strong');name.textContent=item.nameVi;
    const desc=document.createElement('small');
    desc.textContent=item.descriptionVi||tr('Nội dung đang hoàn thiện.','More content coming soon.');
    details.append(name,desc);
    const action=document.createElement('button');action.type='button';
    action.className='pkmsvv-pc-close';action.disabled=true;
    action.dataset.coopShopItem=item.id;
    action.textContent=item.price===null?tr('Phần thưởng hiếm','Rare reward'):
     item.price+' '+tr('xu · Chưa mở','coins · Unavailable');
    row.append(details,action);block.append(row);
   }
   groups.append(block);
  }
  overlay.append(panel);document.body.append(overlay);
  back.focus({preventScroll:true});
  G.PKMSVVPippiGuide?.openFeature?.('depot');return true;
 }
 // Research Lab modular furnishing renderer: no painted-in purchases.
 // Each owned object is its own alpha asset, positioned by the shared catalog.
 // A screenshot of the original furnished room is reference art only.
 // Public 3.0 uses the same reviewed V3 sprites and machine economy as Beta.
 function approvedLabV3Preview(){
  if(typeof window==='undefined'||!window.location)return false;
  const host=window.location.hostname;
  // Public is enabled only by the packaged feature flag, never a query override.
  if(host==='pkmsvv-web.pages.dev')return window.PKMSVV_RESEARCH_V3_QA===true;
  if(!['localhost','127.0.0.1','beta.pkmsvv-web.pages.dev','research-ui-qa.pkmsvv-web.pages.dev'].includes(host))return false;
  const q=new URLSearchParams(window.location.search);
  if(q.get('pkmsvvLabV3')==='1')return true;
  if(q.get('pkmsvvLabV3')==='0'||q.has('pkmsvvLabLayers'))return false;
  return window.PKMSVV_RESEARCH_V3_QA===true;
 }
 // Only relative files from the approved station catalog can replace a sprite.
 function skinRegistry(){return window.PKMSVVStationSkinEconomy;}
 function machineRegistry(){return window.PKMSVV_RESEARCH_MACHINE_QA===true&&skinRegistry()?.registry?.purchaseEnabled!==true?window.PKMSVVResearchMachines:null;}
 function skinEntry(station,id){return skinRegistry()?.registry?.variants?.find(x=>x.station===station&&x.id===id);}
 function skinFile(station,id){
  const entry=id==='default'?skinRegistry()?.registry?.defaults?.find(x=>x.station===station):skinEntry(station,id);
  const p=entry?.spritePath;
  return typeof p==='string'&&/^images\/coop-lab\/research-v3\/skins\/[a-z0-9_-]+\.png$/.test(p)?p.slice('images/coop-lab/research-v3/'.length):null;
 }
 function pendingLabV3(stage){
  // Never paint the fully furnished legacy reference, even for one frame.
  stage.dataset.researchArtMode='loading-v3';
  stage.setAttribute('aria-busy','true');
  stage.style.setProperty('background-image','none','important');
  stage.style.setProperty('background-color','#102e38','important');
  stage.style.setProperty('aspect-ratio','1500 / 1049','important');
  let status=stage.querySelector('.pkmsvv-lab-v3-loading');
  if(!status){
   status=document.createElement('div');status.className='pkmsvv-lab-v3-loading';
   status.setAttribute('role','status');
   Object.assign(status.style,{position:'absolute',inset:'0',display:'flex',alignItems:'center',justifyContent:'center',zIndex:'12',background:'#102e38',color:'#ffe3a0',textAlign:'center',padding:'12px',boxSizing:'border-box'});
   stage.append(status);
  }
  status.textContent=tr('Đang tải phòng nghiên cứu…','Loading Research Lab…');
  status.onclick=null;
 }
 const labSpriteCenters=new Map();
 function labSpriteCenter(img){
  const width=img.naturalWidth,height=img.naturalHeight,key=img.currentSrc||img.src;
  if(labSpriteCenters.has(key))return labSpriteCenters.get(key);
  let center=width/2;
  try{
   const c=document.createElement('canvas');c.width=width;c.height=height;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(img,0,0);const data=ctx.getImageData(0,0,width,height).data;
   let lo=width,hi=-1;
   for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>=128){
    if(x<lo)lo=x;if(x>hi)hi=x;
   }
   if(hi>=lo)center=(lo+hi+1)/2;
  }catch(_){/* same-origin PNG failure: use the layer center */}
  labSpriteCenters.set(key,center);return center;
 }
 function renderGoldPippi(stage){
  stage.querySelectorAll('[data-gold-pippi-room]').forEach(x=>x.remove());
  const save=G.DB?.save, E=G.PKMSVVGoldenPippiEconomy||G.PKMSVVCoopEconomy;
  const state=E?.normal?.(save)||save?.pkmsvvCoopLab;
  stage.querySelectorAll('[data-gold-lulu-room]').forEach(x=>x.remove());
  if(save?.pkmsvvV4Tower?.legendary===true&&!save.pkmsvvV4Tower.luluStored&&G.V4Tower?.goldenLulu&&(!state?.ownedDecor?.gold_pippi_statue||state.equippedDecorBySlot?.trophy===null)){
   const statue=G.V4Tower.goldenLulu();statue.dataset.goldLuluRoom='1';
   statue.style.cssText='position:absolute;left:43.4375%;top:75%;width:13.125%;height:20.9821%;pointer-events:none;z-index:5';
   stage.append(statue);return;
  }
  if(state?.ownedDecor?.gold_pippi_statue!==true||state.equippedDecorBySlot?.trophy===null)return;
  const inBuild=stage.classList.contains('pkmsvv-build-stage');
  const image=document.createElement('img');
  image.src='images/coop-lab/decor/gold_pippi_statue.gif';image.alt=tr('Tượng Vàng Giáo sư Pippi','Golden Professor Pippi');
  image.draggable=false;image.dataset.furniture='gold_pippi_statue';image.dataset.furnitureSlot='trophy';
  const node=inBuild?image:document.createElement('button');
  node.dataset.goldPippiRoom='1';node.className='pkmsvv-lab-furniture';
  // Legacy room styles hide furniture without this exact data attribute.
  // The room button, not just its inner image, must carry the statue identity.
  node.dataset.furniture='gold_pippi_statue';node.dataset.furnitureSlot='trophy';
  Object.assign(node.style,{position:'absolute',left:'43.4375%',top:'75%',width:'13.125%',height:'20.9821%',objectFit:'contain',zIndex:'5',margin:'0',padding:'0',border:'0',background:'transparent',filter:'drop-shadow(0 3px 2px #14252b88)',imageRendering:'pixelated',pointerEvents:inBuild?'none':'auto'});
  // Existing furniture CSS uses !important; keep the rug hotspot usable in
  // Build mode and the actual statue interactive in the room.
  node.style.setProperty('pointer-events',inBuild?'none':'auto','important');
  node.style.setProperty('z-index','5','important');
  if(!inBuild){node.type='button';node.title=tr('Xem Phúc Lành của Pippi','View Pippi’s blessing');node.setAttribute('aria-label',node.title);
   Object.assign(image.style,{width:'100%',height:'100%',objectFit:'contain',imageRendering:'pixelated',display:'block'});
   node.append(image);node.onclick=()=>construction('gold_rug');
  }
  image.addEventListener('error',()=>node.remove(),{once:true});
  stage.append(node);
 }
 async function renderApprovedLabV3(stage,revision){
  const base='images/coop-lab/research-v3/';
  try{
   const response=await fetch(base+'manifest.json',{cache:'no-store'});
   if(!response.ok)throw Error('Research manifest unavailable');
   const m=await response.json();
   if(m.version!==3||m.canvas?.width!==1500||m.canvas?.height!==1049||
    m.background!=='backdrop.png'||m.readyForFurnitureSwap!==false||
    !Array.isArray(m.layers)||m.layers.length!==6||!Array.isArray(m.labels)||m.labels.length!==5)throw Error('Invalid research manifest');
   const ids=['crest','support','fossil','mega','berry','companion'];
   const slots={crest:'decor',support:'shelf_left',fossil:'center',mega:'shelf_right',berry:'garden',companion:'trophy'};
   const rect=p=>['x','y','w','h'].every(k=>Number.isInteger(p[k]))&&p.x>=0&&p.y>=0&&p.w>0&&p.h>0&&p.x+p.w<=1500&&p.y+p.h<=1049;
   if(!ids.every(id=>m.layers.filter(p=>p.id===id&&p.file===id+'.png'&&p.slot===slots[id]&&rect(p)).length===1)||
     !ids.slice(1).every(id=>m.labels.filter(p=>p.id===id&&rect(p)).length===1))throw Error('Invalid research layers');
   const load=(file)=>new Promise((resolve,reject)=>{
    const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=base+file;
   });
   const preview=stage.classList.contains('pkmsvv-build-stage')&&window.PKMSVV_RESEARCH_SKIN_QA===true;
   const choices=m.layers.map(p=>{
    const machine=machineRegistry()?.status(G.DB?.save,p.id);
    const equipped=machine?.upgraded?p.id+'_advanced':skinRegistry()?.status(G.DB?.save,p.id)?.equipped||'default';
    const selected=preview?stage.dataset['skin'+p.id]:undefined;
    const id=selected===undefined?equipped:selected;
    const file=p.id==='crest'?p.file:skinFile(p.id,id);
    if(!file)throw Error('Research skin registry not ready: '+p.id);
    return {id,file};
   });
   const [background,...images]=await Promise.all([load(m.background),...m.layers.map(async(p,i)=>{
    try{const img=await load(choices[i].file);if(img.naturalWidth!==p.w||img.naturalHeight!==p.h)throw Error('Invalid skin dimensions');return img;}
    catch(_){throw Error('Unable to load selected '+p.id+' skin');}
   })]);
   if(background.naturalWidth!==1500||background.naturalHeight!==1049||
      images.some((img,i)=>img.naturalWidth!==m.layers[i].w||img.naturalHeight!==m.layers[i].h))throw Error('Invalid research sprite dimensions');
   // The old red chest belongs to the background, not to either companion
   // skin. Apply the same verified floor patch in both preview and equipped
   // views. The advanced-only rim restores the lower clipped pedestal edge.
   const companionIndex=m.layers.findIndex(p=>p.id==='companion');
   const companionAdvanced=choices[companionIndex]?.file==='skins/companion-advanced.png';
   let underlay=null,supportUnderlay=null,rim=null;
   const repair=async(file,w,h)=>{
    const img=await load(file);
    if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Invalid companion art repair '+file);
    return img;
   };
   underlay=await repair('skins/companion-basic-floor.png',146,102);
   if(companionAdvanced)rim=await repair('skins/companion-advanced-rim.png',232,24);
   const supportIndex=m.layers.findIndex(p=>p.id==='support');
   if(choices[supportIndex]?.id==='default'&&choices[supportIndex]?.file==='skins/support-basic.png'){
    try{const img=await load('skins/support-basic-wall.png');if(img.naturalWidth===465&&img.naturalHeight===12)supportUnderlay=img;}catch(_){}
   }
   if(stage.dataset.labRenderRevision!==revision||!stage.isConnected)return;
   stage.querySelectorAll('.pkmsvv-lab-furniture,.pkmsvv-lab-source-layer,.pkmsvv-lab-station-prop,.pkmsvv-lab-v3-layer,.pkmsvv-lab-v3-underlay,[data-gold-pippi-room]').forEach(x=>x.remove());
   const place=(el,p)=>{el.style.left=p.x/1500*100+'%';el.style.top=p.y/1049*100+'%';el.style.width=p.w/1500*100+'%';el.style.height=p.h/1049*100+'%';};
   if(underlay){
    underlay.className='pkmsvv-lab-v3-underlay';underlay.dataset.labUnderlay=companionAdvanced?'companion_advanced':'companion_basic';
    underlay.alt='';underlay.draggable=false;underlay.setAttribute('aria-hidden','true');
    Object.assign(underlay.style,{position:'absolute',objectFit:'fill',pointerEvents:'none',zIndex:'0',maxWidth:'none',margin:'0',padding:'0',border:'0'});
    place(underlay,{x:925,y:670,w:146,h:102});stage.prepend(underlay);
   }
   if(rim){
    rim.className='pkmsvv-lab-v3-underlay';rim.dataset.labUnderlay='companion_rim';
    rim.alt='';rim.draggable=false;rim.setAttribute('aria-hidden','true');
    Object.assign(rim.style,{position:'absolute',objectFit:'fill',pointerEvents:'none',zIndex:'0',maxWidth:'none',margin:'0',padding:'0',border:'0'});
    place(rim,{x:1081,y:914,w:232,h:24});stage.prepend(rim);
   }
   if(supportUnderlay){
    supportUnderlay.className='pkmsvv-lab-v3-underlay';supportUnderlay.dataset.labUnderlay='support_basic';
    supportUnderlay.alt='';supportUnderlay.draggable=false;supportUnderlay.setAttribute('aria-hidden','true');
    Object.assign(supportUnderlay.style,{position:'absolute',objectFit:'fill',pointerEvents:'none',zIndex:'0',maxWidth:'none',margin:'0',padding:'0',border:'0'});
    place(supportUnderlay,{x:64,y:350,w:465,h:12});stage.prepend(supportUnderlay);
   }
   for(let i=0;i<m.layers.length;i++){
    const p=m.layers[i],img=images[i];img.className='pkmsvv-lab-v3-layer';img.dataset.labLayer=p.id;img.dataset.labSlot=p.slot;img.dataset.labSkin=choices[i].id;
    img.alt='';img.draggable=false;img.setAttribute('aria-hidden','true');
    Object.assign(img.style,{position:'absolute',objectFit:'fill',pointerEvents:'none',zIndex:'1',maxWidth:'none',margin:'0',padding:'0',border:'0'});
    place(img,p);stage.prepend(img);
   }
   stage.style.setProperty('background-image','url("'+base+m.background+'")','important');
   stage.style.setProperty('background-size','100% 100%','important');
   stage.style.setProperty('aspect-ratio','1500 / 1049','important');
   for(const label of m.labels){
    const part=m.layers.find(p=>p.id===label.id),button=stage.querySelector('[data-research-hotspot="'+label.id+'"]');
    if(button){
     const x=Math.min(part.x,label.x),y=Math.min(part.y,label.y);
     const w=Math.max(part.x+part.w,label.x+label.w)-x,h=Math.max(part.y+part.h,label.y+label.h)-y;
     place(button,{x,y,w,h});button.style.zIndex='4';
     button.querySelectorAll('.pkmsvv-research-scene-object').forEach(n=>n.style.setProperty('display','none','important'));
     const tag=button.querySelector('.pkmsvv-research-hotspot-tag');
     if(tag){
      const sprite=images[m.layers.indexOf(part)],center=(part.x+labSpriteCenter(sprite)-x)/w*100+'%';
      tag.style.setProperty('--pkmsvv-station-center',center);
      Object.assign(tag.style,{position:'absolute',left:center,top:(label.y-y)/h*100+'%',width:'max-content',height:'auto',margin:'0',padding:'0',boxSizing:'border-box',transform:'translateX(-50%)'});
     }
    }
    const spot=stage.querySelector('[data-build-slot="'+part.slot+'"]');if(spot)place(spot,part);
   }
   stage.querySelector('.pkmsvv-lab-v3-loading')?.remove();
   stage.removeAttribute('aria-busy');
   stage.dataset.researchArtMode='approved-v3';
   renderGoldPippi(stage);
   // Optional seasonal decor is independent from the approved furniture.
   try{G.PKMSVVWinterLab?.apply(stage,m);}catch(_){G.PKMSVVWinterLab?.clear(stage);}
  }catch(error){
   if(stage.dataset.labRenderRevision!==revision||!stage.isConnected)return;
   // Fail closed: a broken asset must not pretend that all stations are upgraded.
   stage.dataset.researchArtMode='error-v3';stage.removeAttribute('aria-busy');
   const status=stage.querySelector('.pkmsvv-lab-v3-loading');
   if(status){status.replaceChildren();const retry=document.createElement('button');retry.type='button';retry.textContent=tr('Không tải được phòng. Thử lại','Could not load room. Retry');retry.onclick=()=>renderFurnitureLayers(stage);status.append(retry);}
   console.warn('[Research V3 QA] Asset load failed',String(error));
  }
 }
 function modularLabPreview(){
  if(approvedLabV3Preview())return false;
  if(typeof window==='undefined'||!window.location)return false;
  const host=String(window.location.hostname||'');
  if(!['localhost','127.0.0.1','beta.pkmsvv-web.pages.dev','research-ui-qa.pkmsvv-web.pages.dev'].includes(host))return false;
  // Existing QA hosts opt into the original-art layer scene by default.
  // Explicit 0 returns to the unchanged classic backdrop for comparison.
  const query=String(window.location.search||'');
  if(/(?:^|[?&])pkmsvvLabLayers=1(?:&|$)/.test(query))return true;
  return !/(?:^|[?&])pkmsvvLabLayers=0(?:&|$)/.test(query);
 }
 function renderFurnitureLayers(stage){
  if(!stage)return;
  G.PKMSVVWinterLab?.clear(stage);
  stage.querySelectorAll('.pkmsvv-lab-furniture,.pkmsvv-lab-source-layer,.pkmsvv-lab-station-prop,.pkmsvv-lab-v3-layer,.pkmsvv-lab-v3-underlay,[data-gold-pippi-room]').forEach(x=>x.remove());
  const modular=modularLabPreview();
  const revision=String((Number(stage.dataset.labRenderRevision)||0)+1);
  stage.dataset.labRenderRevision=revision;
  stage.dataset.researchArtMode='classic';
  const layerLoads=[];
  // Artwork must never require a wallet adapter or unlocked save.
  if(approvedLabV3Preview()){
   pendingLabV3(stage);
   void renderApprovedLabV3(stage,revision);
   return;
  }
  const E=G.PKMSVVCoopEconomy,conf=E?.config,save=G.DB?.save;
  const art=window.PKMSVV_RESEARCH_ART_QA||conf?.roomArt;
  if(!art?.slots)return;
  if(modular)for(const part of art.sourceLayers||[]){
   const img=document.createElement('img');
   img.className='pkmsvv-lab-source-layer';
   img.src='images/coop-lab/source-cutouts-qa/'+part.file;
   img.alt='';img.draggable=false;img.loading='eager';
   img.dataset.labLayer=part.id;
   img.dataset.labStation=part.station;
   img.dataset.labSlot=part.slot;
   img.style.left=part.x/960*100+'%';
   img.style.top=part.y/672*100+'%';
   img.style.width=part.w/960*100+'%';
   img.style.height=part.h/672*100+'%';
   img.setAttribute('aria-hidden','true');
   layerLoads.push(new Promise(resolve=>{
    img.addEventListener('load',()=>resolve(true),{once:true});
    img.addEventListener('error',()=>resolve(false),{once:true});
    if(img.complete)resolve(img.naturalWidth>0);
   }));
   stage.prepend(img);
  }
  if(modular&&layerLoads.length){
   const bg=new Image();
   layerLoads.push(new Promise(resolve=>{
    bg.onload=()=>resolve(true);bg.onerror=()=>resolve(false);
    bg.src='images/coop-lab/source-cutouts-qa/clean-backdrop.png';
   }));
   Promise.all(layerLoads).then(ok=>{
    if(stage.dataset.labRenderRevision===revision&&ok.every(Boolean))
     stage.dataset.researchArtMode='modular';
   });
  }
  // Real scenery props, independent from machine skins and clickable labels.
  // A missing QA asset simply leaves the original room and label usable.
  if(modular)for(const prop of art.stationProps||[]){
   const img=document.createElement('img');
   img.className='pkmsvv-lab-station-prop';img.dataset.labProp=prop.id;
   img.src='images/coop-lab/source-cutouts-qa/'+prop.file;
   img.alt='';img.draggable=false;img.setAttribute('aria-hidden','true');
   img.style.left=prop.x/960*100+'%';img.style.top=prop.y/672*100+'%';
   img.style.width=prop.w/960*100+'%';img.style.height=prop.h/672*100+'%';
   img.addEventListener('error',()=>img.remove(),{once:true});
   stage.append(img);
  }
  if(!E?.normal||!conf?.items)return;
  const owned=E.normal(save);
  for(const [slot,coords] of Object.entries(conf.roomArt.slots)){
   const itemId=owned.equippedDecorBySlot?.[slot];
   const item=conf.items.find(it=>it.id===itemId);
   if(!item?.artReady||!item.spritePath||!item.slots.includes(slot))continue;
   // The original center machine has its own alpha-cutout in preview mode.
   if(item.id==='gold_pippi_statue'||(modular&&item.id==='machine_old'))continue;
   const image=document.createElement('img');image.className='pkmsvv-lab-furniture';
   image.src=item.spritePath;image.alt='';image.loading='eager';
   image.dataset.furniture=item.id;image.dataset.furnitureSlot=slot;
   image.style.left=coords.x/320*100+'%';image.style.top=coords.y/224*100+'%';
   image.style.width=coords.w/320*100+'%';image.style.height=coords.h/224*100+'%';
   image.setAttribute('aria-hidden','true');image.draggable=false;stage.prepend(image);
  }
  renderGoldPippi(stage);
 }
 function construction(){
  const initialSlot=arguments[0];
  const statueRow=G.V4Tower?.statueRow;
  close();installStyle();
  const overlay=document.createElement('div');overlay.id='pkmsvv-wiki-overlay';
  overlay.className='pkmsvv-pc-overlay';overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-label',tr('Xây dựng Phòng nghiên cứu','Build Research Lab'));
  const box=document.createElement('section');box.className='pkmsvv-pc-panel pkmsvv-build-panel';
  const head=document.createElement('header');head.className='pkmsvv-pc-header';
  const title=document.createElement('h2');title.textContent=tr('🛠 XÂY DỰNG','🛠 BUILD MODE');
  const back=document.createElement('button');back.type='button';back.className='pkmsvv-pc-close';
  back.textContent=tr('← Phòng nghiên cứu','← Research Lab');back.onclick=open;
  const wallet=document.createElement('div');wallet.className='pkmsvv-build-wallet';wallet.setAttribute('role','status');wallet.setAttribute('aria-live','polite');
  const walletLabel=document.createElement('span');walletLabel.textContent=tr('Xu Đồng Đội','Co-op Coins')+':';
  const walletValue=document.createElement('strong');walletValue.dataset.buildWallet='1';wallet.append(walletLabel,walletValue);
  back.dataset.back='1';head.append(title,wallet,back);box.append(head);
  const E=G.PKMSVVCoopEconomy;
  // Same strict persisted flag used by the rank/egg transaction gates;
  // do not rely on an optional economy facade that may omit the accessor.
  const researchUnlocked=()=>G.DB?.save?.pkmsvvCoopLab?.machineUnlocked===true;
  const unlocked=researchUnlocked();
  const skinQA=approvedLabV3Preview()&&window.PKMSVV_RESEARCH_SKIN_QA===true;
  const current=()=>E?.normal?.(G.DB?.save)||G.DB?.save?.pkmsvvCoopLab||{};
  const note=document.createElement('p');note.className='pkmsvv-pc-hint';
  note.textContent=unlocked?
   tr('Đã giữ lại bối cảnh nghiên cứu cũ. Chọn từng vị trí để xem đồ trang trí; các món chưa bóc tách khỏi tranh vẫn chỉ là bản xem trước.',
      'The original detailed room is restored. Select a furnishing slot; unseparated objects remain previews.'):
   tr('🔒 Xây dựng cần nhiệm vụ Co-op hóa thạch lần đầu. Đây là bối cảnh cũ đẹp đã khôi phục, không phải nền trống phác thảo; hiện chỉ xem được các vị trí.',
      '🔒 Building requires the first fossil Co-op mission. The detailed original room is back, with placement previews only.');
  const requirement=document.createElement('p');requirement.className='pkmsvv-build-unlock';requirement.dataset.researchUnlockHint='1';requirement.setAttribute('role','status');requirement.setAttribute('translate','no');requirement.textContent='🔒 '+researchLabel('requirement');requirement.hidden=unlocked;
  box.append(note,requirement);
  const area=document.createElement('div');area.className='pkmsvv-build-layout';
  const stage=document.createElement('div');stage.className='pkmsvv-build-stage';
  stage.dataset.researchArtMode='classic';
  renderFurnitureLayers(stage);
  const info=document.createElement('section');info.className='pkmsvv-build-info';
  const h=document.createElement('h3'),desc=document.createElement('p'),
   items=document.createElement('div');items.className='pkmsvv-build-items';
  info.append(h,desc,items);
  let slots=[
   ['wall_left',43,31,63,32,'Tường trái','Left wall'],
   ['wall_right',213,31,63,32,'Tường phải','Right wall'],
   ['center',111,62,91,82,'Máy phục nguyên','Revival machine'],
   ['shelf_left',18,75,100,62,'Kệ bên trái','Left shelf'],
   ['shelf_right',220,74,96,59,'Kệ bên phải','Right shelf'],
   ['garden',6,146,87,66,'Góc cây cảnh','Garden'],
   ['desk',235,132,79,34,'Bàn nghiên cứu','Research desk'],
   ['trophy',250,124,29,47,'Bạn đồng hành','Companions'],
   ['gold_rug',134,174,52,50,statueRow?'Tượng vàng lấp lánh':'Tượng Vàng Pippi · Thảm giữa',statueRow?'Sparkling Gold Statues':'Golden Pippi · Center rug']
  ];
  const v3Station={center:'fossil',shelf_left:'support',shelf_right:'mega',garden:'berry',trophy:'companion'};
  if(skinQA){
   slots=slots.filter(s=>s[0]==='gold_rug'||Object.hasOwn(v3Station,s[0]));
   const namesBySlot={center:['Máy phục nguyên','Restoration machine'],shelf_left:['Máy ấp trứng & hỗ trợ','Egg & support station'],shelf_right:['Sức mạnh Đặc biệt','Special Powers'],garden:['Berry','Berries'],trophy:['Bạn đồng hành','Companions'],gold_rug:[statueRow?'Tượng vàng lấp lánh':'Tượng Vàng Pippi · Thảm giữa',statueRow?'Sparkling Gold Statues':'Golden Pippi · Center rug']};
   slots=slots.map(s=>[...s.slice(0,5),...namesBySlot[s[0]]]);
   note.textContent=machineRegistry()?tr('Chọn máy để nâng cấp chỉ số toàn đội bằng Xu Đồng Đội. Xem thử ngoại hình miễn phí.','Select a machine to research permanent team stats with Co-op Coins. Preview is free.'):tr('Chọn máy để xem skin, sở hữu và trang bị. Xem thử miễn phí; skin chưa duyệt không thể mua.','Select a station to view skins, ownership and equipment. Preview is free; unapproved skins cannot be purchased.');
  }
  if(!skinQA)slots=slots.filter(s=>s[0]!=='trophy');
  const names={
   machine_old:['Máy phục nguyên nguyên mẫu','Original restoration machine',0],
   machine_future:['Máy phục nguyên tối tân','Advanced restoration machine',1300],
   kabuto_skeleton:['Bộ xương Kabuto','Kabuto skeleton',320],
   amber_aerodactyl:['Hổ phách Aerodactyl','Aerodactyl amber',750],
   omanyte_model:['Mô hình Omanyte','Omanyte model',280],
   archaeology_certificate:['Chứng nhận khảo cổ','Archaeology certificate',200],
   prehistoric_poster:['Bản đồ sinh vật cổ','Prehistoric poster',420],
   prehistoric_fern:['Chậu dương xỉ tiền sử','Ancient fern',360],
   research_terminal:['Máy tính khảo cổ','Research terminal',540],
   glowing_sample_tube:['Ống mẫu phát sáng','Glowing specimen tube',700],
   gold_pippi_statue:['Tượng Vàng Giáo sư Pippi','Golden Professor Pippi',9999]
  };
  const available={
   wall_left:['archaeology_certificate','prehistoric_poster'],
   wall_right:['archaeology_certificate','prehistoric_poster'],
   center:['machine_old','machine_future'],
   shelf_left:['kabuto_skeleton','amber_aerodactyl','omanyte_model'],
   shelf_right:['kabuto_skeleton','amber_aerodactyl','omanyte_model'],
   garden:['prehistoric_fern'],
   desk:['research_terminal','glowing_sample_tube'],
   trophy:['gold_pippi_statue']
  };
  function inspect(slot){
   const record=slots.find(x=>x[0]===slot);if(!record)return;
   stage.querySelectorAll('.pkmsvv-build-spot').forEach(b=>b.classList.toggle('selected',b.dataset.buildSlot===slot));
   h.textContent=tr(record[5],record[6]);
   const save=current();
   const balance=Number.isSafeInteger(save.coopCoins)&&save.coopCoins>=0?save.coopCoins:0;
   walletValue.textContent=balance.toLocaleString(G.I18n?.locale||'vi-VN');walletValue.dataset.coins=String(balance);
   requirement.hidden=researchUnlocked();
   desc.textContent=tr('Đang trang bị: ','Equipped: ')+
    (tr(names[save.equippedDecorBySlot?.[slot]]?.[0]||'',names[save.equippedDecorBySlot?.[slot]]?.[1]||'')||
    tr('Chưa có vật phẩm','Empty'))+
    ' · '+tr('Xu Đồng Đội: ','Co-op Coins: ')+(save.coopCoins||0);
   items.replaceChildren();
   if(slot==='gold_rug'){
    const id='gold_pippi_statue',T=G.PKMSVVGoldenPippiEconomy;
    const item=T?.item||E?.config?.items?.find(x=>x.id===id);
    const transactionReady=()=>T?typeof T.buy==='function'&&typeof T.equip==='function':typeof E?.buy==='function'&&typeof E?.equip==='function';
    const trophyState=T?.normal?.(G.DB?.save)||save;
    const owned=trophyState.ownedDecor?.[id]===true,displayed=owned&&trophyState.equippedDecorBySlot?.trophy!==null;
    desc.textContent=statueRow?tr('Xịn lắm mua đi!!!','Too good to miss!!!'):tr('Tượng Vàng Giáo sư Pippi · ','Golden Professor Pippi · ')+(owned?tr('Đã sở hữu','Owned'):tr('Chưa sở hữu','Not owned'))+' · '+balance.toLocaleString(G.I18n?.locale||'vi-VN')+' / 9.999';
    const row=document.createElement('section');row.className='pkmsvv-build-item';row.dataset.goldPippiPurchase='1';
    const img=document.createElement('img');img.src=item?.spritePath||'images/coop-lab/decor/gold_pippi_statue.gif';
    img.alt=tr('Xem tượng Pippi vàng lấp lánh','Preview shimmering golden Pippi');img.width=96;img.height=106;
    Object.assign(img.style,{objectFit:'contain',imageRendering:'pixelated',justifySelf:'center'});
    const name=document.createElement('strong');name.textContent=tr('Phúc Lành của Pippi','Pippi’s Blessing');
    const perks=document.createElement('p');perks.textContent=tr('Mọi kỹ năng Pippi hoạt động trong Khám phá · Gọi Em Họ 18% · Hiệu quả +20% · Hồi chiêu -10%. Không cần trưng bày; huấn luyện và cấp Thân thiết vẫn giữ nguyên.','All Pippi skills active in Explore · Call Cousin 18% · Effects +20% · Cooldown -10%. Ownership grants benefits even while stored; training and Bond remain unchanged.');
    const status=document.createElement('small');status.textContent=owned?tr('Đã sở hữu vĩnh viễn','Permanently owned'):tr('Giá: 9.999 Xu Đồng Đội','Price: 9,999 Co-op Coins');
    const action=document.createElement('button');action.type='button';action.className='pkmsvv-pc-close';action.dataset.buildEquip=id;
    const locked=()=>!researchUnlocked()||G.DB?.guest||typeof G.DB?.commit!=='function'||!transactionReady()||!item?.artReady||item.price!==9999;
    let artReady=false;
    const update=()=>{action.disabled=locked()||(!owned&&(!artReady||balance<9999));action.textContent=!researchUnlocked()?tr('🔒 Cần Co-op phục nguyên','🔒 Fossil Co-op required'):owned?(displayed?tr('Cất tượng','Store statue'):tr('Trưng bày','Display statue')):tr('Mua · 9.999 xu','Buy · 9,999 coins');};
    img.addEventListener('load',()=>{artReady=img.naturalWidth===48&&img.naturalHeight===53;update();},{once:true});
    img.addEventListener('error',()=>{artReady=false;update();status.textContent=tr('Chưa tải được sprite, không trừ xu.','Sprite unavailable; no coins charged.');},{once:true});
    if(img.complete)artReady=img.naturalWidth===48&&img.naturalHeight===53;
    action.onclick=()=>{if(action.disabled||locked()||!stage.isConnected||!action.isConnected)return;
     const player=G.DB.save,commit=()=>{
      const old=player.pkmsvvV4Tower;
      if(!statueRow||!old?.legendary)return G.DB.commit(true);
      player.pkmsvvV4Tower={...old,luluStored:true};
      try{if(G.DB.commit(true)===true)return true;}catch(_){}
      player.pkmsvvV4Tower=old;return false;
     };
     const result=T?(owned?T.equip(player,!displayed,commit):T.buy(player,commit)):(owned?E.equip(player,'trophy',displayed?null:id,commit):E.buy(player,id,commit));
     if(!result.ok){G.UI?.toast?.(tr('Giao dịch chưa thành công.','Transaction unavailable.'),2400);return;}
     renderFurnitureLayers(stage);inspect('gold_rug');G.UI?.refreshCoins?.();
    };
    update();
    if(statueRow){
     status.hidden=true;
     img.addEventListener('error',()=>{status.hidden=false;},{once:true});
     statueRow(row,img,name,perks,action,status);
    }else row.append(img,name,perks,status,action);
    items.append(row);
    G.V4Tower?.labCard?.(items,true,()=>construction('gold_rug'));return;
   }
   if(skinQA){
    const station=v3Station[slot];if(!station)return;
    const economy=skinRegistry(),view=economy?.status(G.DB?.save,station);
    const machine=machineRegistry(),mview=machine?.status(G.DB?.save,station);
    const equipped=mview?.upgraded?station+'_advanced':view?.equipped||'default';
    const selected=stage.dataset['skin'+station]??equipped;
    const displayName=id=>id==='default'?tr('Cơ bản','Basic'):tr(skinEntry(station,id)?.nameVi||'Skin',skinEntry(station,id)?.nameEn||'Skin');
    desc.textContent=tr('Đang trang bị: ','Equipped: ')+displayName(equipped)+' · '+tr('Xu Đồng Đội: ','Co-op Coins: ')+(view?.coins??save.coopCoins??0);
    desc.dataset.skinWallet=String(view?.coins??save.coopCoins??0);
    const variants=(view?.variants||[{id:'default',owned:true,available:true,price:0}]).map(v=>mview?.upgraded&&v.id===station+'_advanced'?{...v,owned:true}:v);
    for(const item of variants){
     const id=item.id,variant=id;
     const row=document.createElement('div');row.className='pkmsvv-build-item';row.dataset.skinItem=id;
     const label=document.createElement('span');label.textContent=displayName(id)+(id==='default'?' · '+tr('Miễn phí','Free'):'');
     const state=document.createElement('small');state.dataset.skinState=equipped===id?'equipped':item.owned?'owned':'unowned';
     state.textContent=equipped===id?tr('Đang trang bị','Equipped'):item.owned?tr('Đã sở hữu','Owned'):item.available?tr('Chưa sở hữu','Not owned'):tr('Chưa sở hữu · Chưa bán','Not owned · Not for sale');
     if(item.available&&!item.owned)state.textContent+=' · '+item.price+' '+tr('xu','coins');
     const b=document.createElement('button');b.type='button';b.className='pkmsvv-pc-close';b.dataset.buildPreview=variant;
     b.disabled=variant===selected;b.textContent=variant===selected?tr('Đang xem','Previewed'):tr('Xem thử','Preview');
     b.onclick=()=>{stage.dataset['skin'+station]=variant;renderFurnitureLayers(stage);inspect(slot);};
     const action=document.createElement('button');action.type='button';action.className='pkmsvv-pc-close';action.dataset.skinTransaction=id;
     const gate=economy?.registry?.purchaseEnabled===true&&view?.unlocked===true&&!G.DB?.guest&&typeof G.DB?.commit==='function';
     action.disabled=!gate||!item.available||equipped===id||(!item.owned&&view.coins<item.price);
     action.textContent=equipped===id?tr('Đang đặt','Equipped'):!item.available?tr('Chưa bán','Not for sale'):!gate?tr('Yêu cầu Co-op','Locked'):item.owned?tr('Trang bị','Equip'):tr('Mua · '+item.price+' xu','Buy · '+item.price+' coins');
     action.onclick=async()=>{
      if(action.disabled)return;
      action.disabled=true;
      // Refuse to charge for a missing or wrong-size sprite, even after future catalog approval.
      const player=G.DB?.save;
      if(id!=='default'){
       const file=skinFile(station,id);
       const source=stage.querySelector('[data-lab-layer="'+station+'"]');
       const expected=[source?.naturalWidth,source?.naturalHeight];
       const valid=file&&await new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(img.naturalWidth===expected[0]&&img.naturalHeight===expected[1]);img.onerror=()=>resolve(false);img.src='images/coop-lab/research-v3/'+file;});
       if(!valid){if(stage.isConnected)inspect(slot);return;}
      }
      if(!stage.isConnected||!action.isConnected||player!==G.DB?.save||G.DB?.guest||typeof G.DB?.commit!=='function')return;
      const commit=()=>G.DB.commit(true);
      const result=item.owned?economy.equipSkin(player,station,id,commit):economy.buySkin(player,id,commit);
      if(result.ok){delete stage.dataset['skin'+station];renderFurnitureLayers(stage);G.UI?.refreshCoins?.();}
      else G.UI?.toast?.(tr('Chưa giao dịch được.','Transaction unavailable.'),2200);
      inspect(slot);
     };
     row.append(label,state,b,action);items.append(row);
    }
    if(mview){
     const heading=document.createElement('strong');heading.textContent=tr('Nghiên cứu chỉ số toàn đội','Permanent team research');items.append(heading);
     const tip=document.createElement('small');tip.textContent=tr('Nâng chỉ số lần đầu sẽ tự đổi máy sang Chuyên dụng. Hiệu lực vĩnh viễn từ trận kế tiếp.','First successful rank upgrades this machine. Permanent effect from the next run.');items.append(tip);
     for(const stat of mview.stats){
      const row=document.createElement('div');row.className='pkmsvv-build-item';row.dataset.researchStat=stat.id;
      const label=document.createElement('span');label.textContent=tr(stat.vi,stat.en)+' · Lv '+stat.level+'/'+stat.max;
      const effect=document.createElement('small');effect.textContent=tr(stat.viUnit,stat.enUnit);
      const b=document.createElement('button');b.type='button';b.className='pkmsvv-pc-close';b.dataset.researchUpgrade=stat.id;
      const maxed=stat.level>=stat.max,locked=!mview.unlocked,short=mview.coins<stat.price;
      b.disabled=locked||maxed||short||G.DB?.guest||typeof G.DB?.commit!=='function';
      b.textContent=maxed?'MAX':locked?'🔒 '+stat.price+' '+tr('xu','coins'):tr('Nâng · '+stat.price+' xu','Upgrade · '+stat.price+' coins');
      b.dataset.researchBlocked=maxed?'max':locked?'mission':short?'coins':G.DB?.guest?'guest':'';
      if(!maxed&&(locked||short)){const why=locked?researchLabel('locked'):researchLabel('funds');effect.textContent+=' · '+why;b.title=locked?researchLabel('requirement'):why;}
      b.onclick=async()=>{
       if(b.disabled)return;b.disabled=true;
       const player=G.DB?.save,file=skinFile(station,station+'_advanced');
       const source=stage.querySelector('[data-lab-layer="'+station+'"]');
       const expected=[source?.naturalWidth,source?.naturalHeight];
       const valid=file&&await new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(img.naturalWidth===expected[0]&&img.naturalHeight===expected[1]);img.onerror=()=>resolve(false);img.src='images/coop-lab/research-v3/'+file;});
       if(!stage.isConnected||!b.isConnected||player!==G.DB?.save)return;
       if(!valid){G.UI?.toast?.(researchLabel('art'),2200);inspect(slot);return;}
       const result=machine.upgrade(player,station,stat.id,()=>G.DB.commit(true));
       if(result.ok){delete stage.dataset['skin'+station];renderFurnitureLayers(stage);G.UI?.refreshCoins?.();}
       else G.UI?.toast?.(result.reason==='coins'?researchLabel('funds'):result.reason==='locked'?researchLabel('requirement'):tr('Chưa nâng được.','Upgrade unavailable.'),2200);
       inspect(slot);
       const next=items.querySelector('[data-research-upgrade="'+stat.id+'"]');if(next&&!next.disabled)next.focus({preventScroll:true});
      };
      row.append(label,effect,b);items.append(row);
     }
    }
    const reset=document.createElement('button');reset.type='button';reset.className='pkmsvv-pc-close';reset.dataset.buildPreviewReset='1';
    reset.textContent=tr('Hủy xem thử tất cả','Discard all previews');
    reset.onclick=()=>{for(const id of Object.values(v3Station))delete stage.dataset['skin'+id];renderFurnitureLayers(stage);inspect(slot);};
    items.append(reset);
    if(slot==='shelf_left')G.PKMSVVBigUpdateQA?.renderIncubatorUpgrade?.(items,()=>inspect(slot));
    return;
   }
   for(const id of available[slot]){
    const n=names[id],item=E?.config?.items?.find(x=>x.id===id);
    const owned=!!save?.ownedDecor?.[id]||id==='machine_old';
    const equipped=save.equippedDecorBySlot?.[slot]===id;
    const ready=item?.artReady===true&&item.sceneSwapReady===true&&!!item.spritePath;
    const row=document.createElement('div');row.className='pkmsvv-build-item';
    const label=document.createElement('span');label.textContent=tr(n[0],n[1]);
    const state=document.createElement('small');
    state.textContent=!ready?tr('Đang bóc tách khỏi tranh gốc · Chưa bán','Extracting from the original artwork · Not for sale yet'):
     equipped?tr('Đang trưng bày','Equipped'):
     owned?tr('Đã sở hữu · Có thể trang bị','Owned · Ready to equip'):
     tr('Giá '+n[2]+' Xu Đồng Đội','Price '+n[2]+' Co-op Coins');
    const btn=document.createElement('button');btn.type='button';
    btn.className='pkmsvv-pc-close';btn.dataset.buildEquip=id;
    btn.disabled=approvedLabV3Preview()||!ready||!unlocked||equipped||G.DB?.guest||typeof G.DB?.commit!=='function'||
     (!owned&&(Number(save.coopCoins)||0)<Number(item?.price));
    btn.textContent=approvedLabV3Preview()?tr('Chỉ xem thử V3','V3 preview only'):!ready?tr('Chưa có sprite','No sprite'):
     !unlocked?tr('🔒 Cần Co-op','🔒 Co-op required'):equipped?tr('Đang đặt','Equipped'):
     owned?tr('Trưng bày','Equip'):tr('Mua · '+n[2]+' xu','Buy · '+n[2]+' coins');
    btn.onclick=()=>{
     if(btn.disabled)return;
     const commit=()=>G.DB.commit(true);
     const result=owned?E.equip(G.DB.save,slot,id,commit):
      E.buy(G.DB.save,id,commit);
     if(!result.ok){G.UI?.toast?.(tr('Chưa giao dịch được, kiểm tra save và số xu.','Transaction unavailable; check your save and wallet.'),2400);return;}
     renderFurnitureLayers(stage);
     inspect(slot);
     G.UI?.refreshCoins?.();
    };
    row.append(label,state,btn);items.append(row);
   }
   if(slot==='shelf_left')G.PKMSVVBigUpdateQA?.renderIncubatorUpgrade?.(items,()=>inspect(slot));
  }
  for(const [id,x,y,w,ht,vi,en] of slots){
   const spot=document.createElement('button');spot.type='button';
   spot.className='pkmsvv-build-spot';spot.dataset.buildSlot=id;
   spot.style.left=x/320*100+'%';spot.style.top=y/224*100+'%';
   spot.style.width=w/320*100+'%';spot.style.height=ht/224*100+'%';
   spot.setAttribute('aria-label',tr('Chọn vị trí '+vi,'Select '+en));
   if(id==='gold_rug'&&statueRow){
    spot.title=tr(vi,en);spot.style.cssText+=';z-index:6;padding:0;display:grid;place-items:center';
    spot.innerHTML=`<svg class="v4-jewel" viewBox="0 0 48 48" aria-hidden="true" shape-rendering="crispEdges">
     <path fill="#672c18" d="M3 10h9v4h24v-4h9v9h-3v5h-4v4h-6v5h4v4h5v6H7v-6h5v-4h4v-5h-6v-4H6v-5H3z"/>
     <path fill="#fda226" d="M5 12h4l8 8h14l8-8h4v6l-6 7H11l-6-7zM15 33h18v4H15zM9 38h30v4H9z"/>
     <path fill="#ffef77" d="M5 12l12 8v3L5 16zM43 12l-12 8v3l12-7zM10 38h28v2H10z"/>
     <path fill="#fff698" stroke="#823915" stroke-width="2" d="M24 3l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z"/>
     <path fill="#fb9f17" d="M24 6v15l13-5-7 7 2 9-8-5-8 5 8-11-5-7z"/>
     <path fill="#8e2357" d="M24 12l7 8-7 8-7-8z"/><path fill="#ff5683" d="M24 14l5 6-5 4-5-4z"/>
     <path fill="#fffad0" d="M23 16h3v3h-3zM8 1l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM39 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
    </svg>`;
   }else if(id==='gold_rug'){spot.textContent='🏆';spot.title=tr('Tượng Vàng Pippi · 9.999 xu','Golden Pippi · 9,999 coins');spot.style.zIndex='6';spot.style.fontSize='clamp(14px,3vw,24px)';}
   spot.onclick=()=>inspect(id);stage.append(spot);
  }
  area.append(stage,info);box.append(area);
  const footer=document.createElement('p');footer.className='pkmsvv-pc-hint';
  footer.textContent=tr('Ảnh gốc là tranh ghép một lớp: hiện giữ nguyên để bảo toàn chất lượng. Việc tách từng món và phục dựng phần tường/sàn bị che sẽ cần kiểm định mỹ thuật riêng; không tự trừ xu cho đồ chưa hoàn chỉnh.',
    'The original room is one flattened image, preserved for visual quality. Extracted furnishings and obscured background still require art validation; unfinished items cannot charge coins.');
  if(skinQA)footer.textContent=machineRegistry()?tr('Nghiên cứu dùng Xu Đồng Đội. Lần nâng đầu tiên tự đổi máy sang Chuyên dụng.','Research uses Co-op Coins. First rank upgrades machine appearance.'):tr('Skin chỉ đổi ngoại hình, không đổi chức năng của máy. Danh mục hiện chưa bán.','Skins change appearance only. The current catalog is not for sale.');
  box.append(footer);overlay.append(box);document.body.append(overlay);
  inspect(typeof initialSlot==='string'&&slots.some(s=>s[0]===initialSlot)?initialSlot:'center');back.focus({preventScroll:true});
  G.PKMSVVPippiGuide?.openFeature?.('construction');return true;
 }
 function open(){
  close();installStyle();
  const overlay=document.createElement('div');overlay.id='pkmsvv-wiki-overlay';
  overlay.className='pkmsvv-pc-overlay';overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',tr('Phòng nghiên cứu','Research Lab'));
  const box=document.createElement('section');box.className='pkmsvv-pc-panel pkmsvv-research-panel';
  const head=document.createElement('header');head.className='pkmsvv-pc-header';
  const title=document.createElement('h2');
  title.textContent=tr('🔬 PHÒNG NGHIÊN CỨU','🔬 RESEARCH LAB');
  const x=document.createElement('button');x.type='button';x.className='pkmsvv-pc-close';x.setAttribute('translate','no');x.textContent=tr('✕ Đóng','✕ Close');x.setAttribute('data-back','');x.onclick=close;
  head.append(title,x);box.append(head);
  const hint=document.createElement('p');hint.className='pkmsvv-pc-hint';
  hint.textContent=tr('Căn cứ của Pippi · Ấp trứng & hỗ trợ, Sức mạnh Đặc biệt, Berry, Bạn đồng hành và Phục nguyên hóa thạch.','Pippi’s base · Eggs & supports, Special Powers, Berries, Companions and Fossil restoration.');box.append(hint);
  // Research Lab is now a DIRECT visual hub. Every click target is a real
  // native button on top of the room illustration, not the old PC card UI.
  const hero=document.createElement('section');hero.className='pkmsvv-research-hero pkmsvv-research-interactive';
  hero.dataset.pkmsvvResearchHub='2';
  const room=document.createElement('div');room.className='pkmsvv-research-room';
  room.dataset.researchArtMode='classic';
  if(approvedLabV3Preview())G.PKMSVVWinterLab?.mountThemeButton?.(room,head,x);
  renderFurnitureLayers(room);
  room.setAttribute('role','group');
  room.setAttribute('aria-label',tr('Bản đồ tương tác Phòng nghiên cứu','Interactive Research Lab'));
  const invoke=(kind)=>{
   switch(kind){
    case 'support':close();G.PKMSVVSupportCatalog?.open?.({fromResearchLab:true});
     G.PKMSVVPippiGuide?.openFeature?.('support');return;
    case 'mega':close();if(G.PKMSVVSpecialPowerQA?.openResearch)G.PKMSVVSpecialPowerQA.openResearch();else if(G.PKMSVVSpecialPowerQA?.open)G.PKMSVVSpecialPowerQA.open();else G.PKMSVVMegaEntry?.open?.({fromResearchLab:true});
     G.PKMSVVPippiGuide?.openFeature?.('mega');return;
    case 'berry':berryGuide();return;
    case 'companion':pippiCorner();return;
    case 'fossil':fossilRestoration();return;
   }
  };
  const zones=[
   {id:'support',x:21,y:75,w:94,h:58,vi:'Ấp trứng & hỗ trợ',en:'Eggs & Supports',
    tip:'Ủa, muốn ấp trứng hay tìm trợ lý Pokémon? Bấm vô đây nha!'},
   {id:'mega',x:224,y:75,w:89,h:54,vi:'Sức mạnh Đặc biệt',en:'Special Powers',
    tip:'Tra cứu cả năm sức mạnh ở đây. Muốn trang bị thì vô PokéBox nha!'},
   {id:'berry',x:10,y:150,w:92,h:65,vi:'Berry',en:'Berries',
    tip:'Berry thì ăn được. Còn mẫu cây tiền sử kia? Đừng có hái nấu canh!'},
   // The Pippi sprite identifies the companion pedestal; the egg belongs to Support.
   {id:'companion',x:213,y:151,w:96,h:64,vi:'Bạn đồng hành',en:'Companions',
    tip:'Mèn ơi, chỗ này là để chăm sóc bạn đồng hành. Tui có giành cái bệ đâu nghen!'},
   {id:'fossil',x:115,y:62,w:91,h:82,vi:'Phục nguyên',en:'Restore fossils',
    tip:'Máy phục nguyên chưa tự chạy bằng niềm tin đâu nha. Hoàn thành Co-op lần đầu trước!'}
  ];
  // Four pixel-art furnishings belong INSIDE the illustrated room, each on
  // its own clickable station. The central fossil machine already exists in
  // the background artwork, so its hit area remains visually unobstructed.
  // SVG stays inline: PC/Android/Web QA need no new network image requests.
  const stationArt={
   support:`<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true">
    <ellipse cx="40" cy="72" rx="27" ry="5" fill="#0e1d29" opacity=".48"/>
    <path d="M18 25H62V63H18Z" fill="#122c39" stroke="#0b1827" stroke-width="4"/>
    <path d="M23 29H57V52H23Z" fill="#6ac1b5" stroke="#c8f0db" stroke-width="3"/>
    <rect x="28" y="34" width="10" height="12" rx="4" fill="#fff2bd"/>
    <rect x="41" y="35" width="12" height="11" rx="4" fill="#ffb3c6"/>
    <rect x="35" y="37" width="3" height="3" fill="#5b7280"/>
    <rect x="45" y="37" width="3" height="3" fill="#5b7280"/>
    <path d="M37 18H43V10H49V18H57V24H49V31H43V24H37Z" fill="#b5f394" stroke="#133a38" stroke-width="2"/>
    <path d="M26 57H54V64H26Z" fill="#b58a58" stroke="#0e1d29" stroke-width="3"/>
    <rect x="33" y="60" width="14" height="4" fill="#f8da91"/>
   </svg>`,
   mega:`<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true">
    <ellipse cx="40" cy="73" rx="25" ry="5" fill="#0e1d29" opacity=".45"/>
    <path d="M20 61H60V70H20Z" fill="#805b45" stroke="#172731" stroke-width="4"/>
    <path d="M28 53H52V61H28Z" fill="#caa46c" stroke="#172731" stroke-width="3"/>
    <path d="M40 9L58 27L53 48L40 58L27 48L22 27Z" fill="#cc7eed" stroke="#251b47" stroke-width="4"/>
    <path d="M40 13L40 54L27 45L26 28Z" fill="#b1a4f5"/>
    <path d="M43 15L54 28L49 45L43 53Z" fill="#7137b2"/>
    <path d="M40 19L49 29L42 37L32 30Z" fill="#f5c9ff"/>
    <path d="M14 25H21V20H25V25H32V29H25V35H21V29H14Z" fill="#f9e39a"/>
    <path d="M59 15H64V20H70V24H64V30H59V24H54V20H59Z" fill="#f9e39a"/>
   </svg>`,
   berry:`<img src="assets/berry/oran.png" alt="" width="80" height="80" style="object-fit:contain;image-rendering:pixelated" aria-hidden="true">`,
   companion:`<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true">
    <ellipse cx="40" cy="74" rx="29" ry="5" fill="#111f2d" opacity=".4"/>
    <path d="M15 57L23 68H57L65 57L55 50H25Z" fill="#ae8858" stroke="#28323a" stroke-width="4"/>
    <path d="M25 54C25 32 29 15 40 13C54 13 59 32 57 54C53 63 30 65 25 54Z" fill="#fff0d4" stroke="#493e62" stroke-width="4"/>
    <path d="M30 31L37 28L42 36L36 42L29 39Z" fill="#d989b8"/>
    <path d="M45 23L52 27L54 35L46 36L42 29Z" fill="#d989b8"/>
    <path d="M34 49L42 44L49 51L45 56H37Z" fill="#f5c6dc"/>
    <path d="M24 58H55" stroke="#ffd995" stroke-width="4"/>
    <path d="M61 12L64 18L70 20L64 24L61 30L58 24L52 20L58 18Z" fill="#ffe9a1" stroke="#ad7957" stroke-width="2"/>
   </svg>`
  };
  const speech=document.createElement('p');speech.className='pkmsvv-research-pippi-line';
  speech.setAttribute('aria-live','polite');
  const hotspotButtons=[];
  for(const z of zones){
   const b=document.createElement('button');b.type='button';
   b.className='pkmsvv-research-hotspot';b.dataset.researchHotspot=z.id;
   b.style.left=z.x/320*100+'%';b.style.top=z.y/224*100+'%';
   b.style.width=z.w/320*100+'%';b.style.height=z.h/224*100+'%';
   b.setAttribute('aria-label',tr('Mở '+z.vi,'Open '+z.en));
   // The artwork is scenery, not an icon attached to a UI chip.
   // The whole furnishing (including its small caption) remains tappable.
   if(!modularLabPreview()&&stationArt[z.id]){
    const prop=document.createElement('span');prop.className='pkmsvv-research-scene-object';
    prop.dataset.researchObject=z.id;prop.setAttribute('aria-hidden','true');
    prop.innerHTML=stationArt[z.id];
    // The original pixel-art sprite sheet is sharper than the temporary
    // SVG doodles; this element is visually used in the modular room.
    const pixel=document.createElement('span');pixel.className='pkmsvv-research-pixel-art';
    pixel.dataset.researchPixel=z.id;prop.append(pixel);b.append(prop);
   }
   const tag=document.createElement('span');tag.className='pkmsvv-research-hotspot-tag';
   const label=document.createElement('span');label.className='pkmsvv-research-tag-copy';
   label.setAttribute('translate','no');label.textContent=tr(z.vi,z.en);tag.append(label);b.append(tag);
   b.title=tr('Nhấn vào '+z.vi,'Open '+z.en);
   b.addEventListener('mouseenter',()=>{if(G.I18n?.lang!=='en')speech.textContent=z.tip;});
   b.addEventListener('focus',()=>{speech.textContent=tr(z.tip,'Select '+z.en+' to open this research station.');});
   b.onclick=()=>invoke(z.id);
   room.append(b);hotspotButtons.push(b);
  }
  const toolbar=document.createElement('div');toolbar.className='pkmsvv-research-toolbar';
  const build=document.createElement('button');build.type='button';build.className='pkmsvv-pc-close';
  build.dataset.researchBuild='1';build.textContent=tr('🛠 Xây dựng','🛠 Build / Decorate');
  build.onclick=construction;
  const knowledge=document.createElement('button');knowledge.type='button';knowledge.className='pkmsvv-pc-close';
  knowledge.dataset.researchKnowledge='1';knowledge.textContent=tr('📖 Kiến thức','📖 Knowledge');
  const store=document.createElement('button');store.type='button';store.className='pkmsvv-pc-close';
  store.dataset.researchStore='1';store.textContent=tr('🛒 Kho Hậu Cần','🛒 Supply Depot');
  store.onclick=coopShop;
  // No crude empty-room toggle: preserve the approved original artwork.
  // Unfinished layout geometry remains an internal asset, not a user-facing room.
  toolbar.append(store,build,knowledge);
  const fast=document.createElement('nav');fast.className='pkmsvv-research-quick-actions';
  fast.setAttribute('aria-label',tr('Chọn khu nghiên cứu','Research stations'));
  for(const z of zones){
   const btn=document.createElement('button');btn.type='button';
   btn.className='pkmsvv-research-quick';btn.dataset.researchQuick=z.id;btn.setAttribute('translate','no');
   const glyph=document.createElement('span');glyph.className='pkmsvv-research-glyph';
   glyph.dataset.researchGlyph=z.id;glyph.setAttribute('aria-hidden','true');
   btn.append(glyph,document.createTextNode(tr(z.vi,z.en)));
   btn.onclick=()=>invoke(z.id);fast.append(btn);
  }
  const powers=document.createElement('p');powers.dataset.researchPowerSummary='1';powers.style.cssText='margin:5px 0;text-align:center;font-size:12px;line-height:1.4;color:#e0edff;';
  powers.textContent='Mega Evolution · Dynamax · Gigantamax · Z-Power · Terastal';
  const companion=document.createElement('div');companion.className='pkmsvv-research-pippi';
  const face=document.createElement('div');face.className='pkmsvv-research-pippi-head';
  const portrait=document.createElement('img');portrait.src='images/pippi/portrait/Happy.png';
  portrait.alt=tr('Pippi — Giám đốc Phòng nghiên cứu','Pippi — Research Director');
  portrait.width=52;portrait.height=52;portrait.loading='lazy';
  const lead=document.createElement('div');
  const name=document.createElement('strong');name.textContent=tr('Giáo sư Pippi','Professor Pippi');
  const position=document.createElement('small');
  position.textContent=tr('Tự phong giám đốc · Bạn làm thực tập sinh','Self-appointed director · You are the intern');
  lead.append(name,position);face.append(portrait,lead);
  const save=G.DB?.save,unlocked=save?.pkmsvvCoopLab?.machineUnlocked===true;
  const hasFossil=!!(save?.pkmsvvFossils?.guaranteedKabuto||
   Object.values(save?.pkmsvvFossils?.inventory||{}).some(v=>(Number(v)||0)>0));
  const lines=unlocked?[
   tr('Máy chạy rồi! Công lao thuộc về Pippi. Còn bạn… được lên ảnh tập thể.','The machine works! Full credit to Pippi. You may appear in the group photo.'),
   tr('Đừng tiêu sạch Xu Đồng Đội nha. Bệ vàng kia đang chờ một hiện vật cực kỳ xứng đáng với nhan sắc tui.','Save your Co-op Coins. That trophy pedestal deserves someone as gorgeous as me.')
  ]:hasFossil?[
   tr('Đào được hóa thạch rồi, nhưng máy vẫn khóa! Nhiệm vụ Co-op đầu tiên đâu? Đừng nhìn tui, tui đâu có biết sửa điện!','Fossil found, machine still locked! Finish the first Co-op mission; I do not fix wiring!'),
   tr('Một cục đá cổ mà bạn mừng như trúng số. Rồi ai phải làm báo cáo? Đương nhiên là… bạn!','One old rock and you are celebrating? Guess who writes the report. You!')
  ]:[
   tr('Chào mừng tới Phòng nghiên cứu! Tui phụ trách hướng dẫn, bạn phụ trách bấm nút. Ai làm hư máy tự sửa nha!','Welcome to my lab! I am the director, and you are the unpaid assistant. Perfect!'),
   tr('Máy giữa phòng phục nguyên hóa thạch. Nếu nó đang khóa thì qua Co-op làm nhiệm vụ, bấm mãi cũng không mở đâu.','See the central machine? Fossils only. Last time someone tried to cook in it…')
  ];
  lines.push(
   tr('Ấp trứng & hỗ trợ, Sức mạnh Đặc biệt, Berry, Bạn đồng hành và Phục nguyên nằm ở từng máy. Chạm máy nào là mở đúng mục đó.','Eggs & supports, Special Powers, Berries, Companions and Fossils: tap each station directly.'),
   tr('Muốn xem hoặc đổi nội thất thì bấm Xây dựng. Món nào chưa mở sẽ có ghi rõ nha.','To replace furniture, use Build. Clicking the wrong thing incurs consultation fees!'),
   tr('PokéBox và Pokédex vẫn ở nút Pokémon ngoài menu. Lỡ đi lạc thì quay ra đó nhé.','PokéBox and Pokédex stay in the separate Pokémon menu. My lab is not a warehouse!'),
   tr('Thấy cái bệ danh dự kia không? Để dành tượng vàng Pippi. Đề nghị không ai tranh chỗ!','See that trophy pedestal? Reserved for golden Pippi. No competitors!')
  );
  if(G.PKMSVVPippi?.mistakenCousin?.(save)){
   lines[0]=unlocked?tr('Máy chạy rồi em họ! Anh có công, em có mặt trong ảnh tập thể nghen.','The machine works, cousin! I get the credit; you get the group photo.'):
    hasFossil?tr('Em họ đào được hóa thạch rồi hả? Cất kỹ, máy còn chờ nhiệm vụ Co-op đầu tiên.','Found a fossil, cousin? Keep it safe until the first Co-op mission.'):
    tr('Em họ, tới phòng của anh rồi nè! Anh chỉ đường, em bấm máy nghen.','Welcome to my lab, little cousin! I guide, you press buttons.');
   lines[1]=unlocked?tr('Để dành Xu Đồng Đội nghen em, bệ vàng còn đang chờ tượng anh!','Save your Co-op Coins, cousin. That pedestal awaits my statue!'):
    hasFossil?tr('Mừng dữ ta! Em giữ hóa thạch, anh lo chỉ cách phục nguyên.','Nice find, cousin! Keep the fossil; I will explain restoration.'):
    lines[1];
   lines[lines.length-1]=tr('Em họ thấy cái bệ danh dự hông? Để dành tượng vàng anh đó!','See the pedestal, cousin? Reserved for my golden statue!');
  }
  let speechIndex=0;speech.textContent=lines[0];
  const actions=document.createElement('div');actions.className='pkmsvv-research-pippi-actions';
  const talk=document.createElement('button');talk.type='button';talk.className='pkmsvv-pc-close';
  talk.dataset.researchPippiTalk='1';talk.textContent=tr('Pippi cà khịa','Pippi roasts');
  talk.onclick=()=>{speechIndex=(speechIndex+1)%lines.length;speech.textContent=lines[speechIndex];};
  const tour=document.createElement('button');tour.type='button';tour.className='pkmsvv-pc-close';
  tour.dataset.researchPippiTour='1';tour.textContent=tr('Pippi dẫn tour','Guided tour');
  tour.onclick=()=>{if(!G.PKMSVVPippiGuide?.open?.('laboratory',{replay:true}))
   speech.textContent=tr('Tui dẫn tour rồi! Còn muốn nghe tui cà khịa thì nhấn nút bên cạnh.','Tour completed! Use the roast button for more.');};
  actions.append(talk,tour);
  const status=document.createElement('small');status.className='pkmsvv-research-machine-state';
  status.dataset.machineUnlocked=String(unlocked);
  status.textContent=unlocked?tr('Máy phục nguyên: ĐÃ MỞ','Restoration: UNLOCKED'):
   tr('Máy phục nguyên: KHÓA · cần Co-op hóa thạch lần đầu','Restoration: LOCKED · first Fossil Co-op required');
  companion.append(face,speech,actions,status);
  hero.append(room,fast,powers,toolbar,companion);box.append(hero);
  const grid=document.createElement('div');grid.className='pkmsvv-pc-grid';
  if(window.__PKMSVV_PIPPI_QA)grid.dataset.pippiQaRevision=window.__PKMSVV_PIPPI_QA;
  grid.hidden=true;grid.setAttribute('aria-hidden','true');box.append(grid);
  makeCard(grid,{title:tr('Máy ấp trứng & hỗ trợ','Egg & support station'),dex:175,
   desc:tr('Ấp trứng thu phục và xem Pokémon hỗ trợ.','Incubate recruitment eggs and view support Pokémon.'),
   action:tr('Mở máy ấp trứng & hỗ trợ','Open eggs & supports'),onClick:()=>invoke('support')});
  makeCard(grid,{title:tr('Sức mạnh Đặc biệt','Special Powers'),dex:megaMewtwoArt(),
   desc:'Mega Evolution · Dynamax · Gigantamax · Z-Power · Terastal',
   action:tr('Mở Sức mạnh Đặc biệt','Open Special Powers'),onClick:()=>invoke('mega')});
  makeCard(grid,{title:'Berry',dex:420,
   desc:tr('Cherubi · Tra cứu công dụng 10 loại Berry.','Cherubi · Learn the effects of all ten Berries.'),
   action:tr('Xem cẩm nang','View guide'),onClick:berryGuide});
   makeCard(grid,{title:tr('Bạn đồng hành','Companions'),dex:35,
    desc:tr('Thân thiết · Nâng cấp hồi máu, cổ vũ, khống chế và bảo vệ.','Bond · Healing, buff, control and defense.'),
    action:tr('Chăm sóc Pippi','Train Pippi'),onClick:pippiCorner});
  makeCard(grid,{title:tr('Hồi sinh hóa thạch','Fossil Restoration'),dex:140,
   desc:tr('Sưu tầm hóa thạch · Mở máy sau nhiệm vụ Co-op lần đầu.','Collect fossils · Unlock the machine on your first Co-op lab clear.'),
   action:tr('Xem máy phục nguyên','View restoration machine'),onClick:fossilRestoration});
  const help=document.createElement('section');help.className='pkmsvv-pc-guide';help.hidden=true;
  knowledge.setAttribute('aria-expanded','false');
  knowledge.onclick=()=>{help.hidden=!help.hidden;knowledge.setAttribute('aria-expanded',String(!help.hidden));
   if(!help.hidden)G.PKMSVVPippiGuide?.openFeature?.('knowledge');};
  const sub=document.createElement('h3');sub.textContent=tr('Kiến thức Pokémon','Pokémon knowledge');
  help.append(sub);
  const articles=[
   [tr('Thức tỉnh kỹ năng','Skill Awakening'),
    tr('Bắt đầu với 3 ô kỹ năng. Mở thêm 5 ô vĩnh viễn bằng cách hạ tổng 50, 100, 200 quái và đạt tổng 10, 20 cấp Nâng cấp. Tiến độ cộng dồn qua nhiều trận và áp dụng cho MỌI Pokémon. Khi lên cấp trong trận, bạn chọn chiêu để học/nâng cấp; mở ô không tự tặng chiêu.',
       'Start with 3 move slots. Permanently unlock 5 more by defeating 50, 100 and 200 enemies in total and earning 10 and 20 combined Upgrade ranks. Progress carries across runs for ALL Pokémon. Choose moves on level-up; unlocking a slot does not grant a free move.')],
   [tr('Cộng hưởng kỹ năng','Skill Resonance'),
    tr('Cả hai chiêu gốc phải đạt MAX. Giữ nguyên hai chiêu và chọn một cộng hưởng mỗi trận Khám phá Solo. Dấu tồn tại 5 giây; phản ứng hồi 3 giây. Bond từ Khe Nứt là cơ chế riêng.',
       'Train both source moves to MAX and choose one resonance per Solo Explore run. Both moves remain. Marks last 5 seconds; reactions have a 3-second cooldown. Rift Bonds are separate.')],
   [tr('Mystery Orb','Mystery Orb'),null]
  ];
  // The permanent Skill Awakening achievement is 8/8 shared move SLOTS.
  // A completed story chapter or eight temporarily learned run moves must
  // never hide this beginner guide before permanent unlock is complete.
  const skillAwakeningDone=!!G.DB?.save&&
    (G.PKMSVVSkillTrack?.progress?.(G.DB.save)?.count||0)>=8;
  for(const [name,description] of articles.filter(([name])=>
   !skillAwakeningDone||name!==tr('Thức tỉnh kỹ năng','Skill Awakening'))){
   const detail=document.createElement('div');detail.className='pkmsvv-pc-learn';
   const awakening=name===tr('Thức tỉnh kỹ năng','Skill Awakening');
   if(awakening)detail.dataset.pkmsvvKnowledge='awakening';
   const toggle=document.createElement('button');toggle.type='button';toggle.textContent=(awakening?'▾ ':'▸ ')+name;
   toggle.setAttribute('aria-expanded',String(awakening));
   const p=document.createElement('div');p.hidden=!awakening;p.className='pkmsvv-pc-orb-details';
   if(description!==null){
    const paragraph=document.createElement('p');paragraph.textContent=description;p.append(paragraph);
    if(awakening){
     const guide=G.PKMSVVSkillTrack?.guide?.(G.DB?.save,G.I18n?.lang);
     if(guide){
      const title=document.createElement('strong');title.className='pkmsvv-awakening-progress';title.textContent=guide.headline;p.append(title);
      const note=document.createElement('p');note.textContent=guide.note;p.append(note);
      const list=document.createElement('ul');list.className='pkmsvv-awakening-milestones';
      for(const line of guide.lines){const item=document.createElement('li');item.textContent=line;list.append(item);}
      p.append(list);
     }
    }
    if(name===tr('Cộng hưởng kỹ năng','Skill Resonance')){detail.dataset.pkmsvvKnowledge='resonance';
     const recipes=document.createElement('div');recipes.className='pkmsvv-fusion-recipes';
     for(const formula of G.PKMSVVFusionPilot?.RECIPES||[]){
      const row=document.createElement('div');row.className='pkmsvv-fusion-recipe';
      row.style.gridTemplateColumns='minmax(0,1fr)';
      const pair=document.createElement('span');pair.textContent=tr(formula.viPair,formula.enPair);row.append(pair);
      const result=document.createElement('strong');result.className='pkmsvv-fusion-result';
      result.textContent='▶ '+tr(formula.vi,formula.en)+' · MAX + MAX';row.append(result);
      const effect=document.createElement('p');effect.className='pkmsvv-fusion-benefit';
      effect.textContent=tr(formula.viEffect||'',formula.enEffect||'')||
       tr('Hiệu ứng tùy theo cộng hưởng.','Effect depends on the resonance.');
      row.append(effect);recipes.append(row);
     }
     p.append(recipes);
    }
   }else{
    const intro=document.createElement('p');
    intro.textContent=tr('Mystery Orb xuất hiện ngay từ đầu mỗi trận, không cần đầy kỹ năng. Hàng đợi tối đa 10 Orb; dùng đúng thứ tự đã nhặt (FIFO), hồi 5 giây giữa hai lần kích hoạt. Kẻ địch boss chịu hiệu ứng khống chế yếu hơn.',
      'Mystery Orbs appear from the start of each run without a skill requirement. Hold up to 10 in first-in-first-out order, with 5 seconds between uses. Bosses resist crowd-control effects.');
    p.append(intro);
    const spriteIds=new Set(['slumber','slow','blowback','focus','luminous','quick']);
    for(const orb of G.Orbs?.LIST||[]){
     const item=document.createElement('p');item.className='pkmsvv-pc-orb-item';
     const label=tr(orb.name?.[0]||orb.id,orb.name?.[1]||orb.id);
     if(spriteIds.has(orb.id)){
      // Same six offline SVG sprites used by the real in-game Orb renderer.
      const art=document.createElement('img');art.className='pkmsvv-orb-guide-icon';
      art.src='assets/orbs/'+orb.id+'.svg';art.alt=label;art.loading='lazy';
      item.append(art);
     }
     const copy=document.createElement('span');copy.className='pkmsvv-orb-guide-copy';
     const strong=document.createElement('strong');strong.textContent=label;
     copy.append(strong,document.createTextNode(tr(orb.desc?.[0]||'',orb.desc?.[1]||'')));
     item.append(copy);p.append(item);
    }
    const note=document.createElement('p');note.textContent=tr('Chương Orb: sử dụng đủ 6 loại khác nhau. Phím Orb theo thiết lập tay cầm/bàn phím hiện tại; không tự thêm cơ chế Orb mới.',
      'Orb chapter: use all 6 distinct types. The Orb shortcut follows current controls; no new Orb mechanics added.');
    p.append(note);
   }
   toggle.onclick=()=>{p.hidden=!p.hidden;toggle.textContent=(p.hidden?'▸ ':'▾ ')+name;toggle.setAttribute('aria-expanded',String(!p.hidden));};
   detail.append(toggle,p);help.append(detail);
  }
  box.append(help);
  overlay.append(box);document.body.append(overlay);
  // Keep the native knowledge cleanup when old PC handlers are bypassed by
  // the capture-phase Research Lab launcher; never erase the Lab lock hint.
  G.PKMSVVMenuCleanQA?.mountPC?.();
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  // Avoid browser scrollIntoView repositioning the entire PC/Android panel.
  x.focus({preventScroll:true});
  // Run the introduction AT ROOM ENTRY, never after leaving the room.
  // Guide.queue opens immediately if no other dialogue is active, or stores
  // the Lab tour behind the current starter dialogue without overlaying it.
  if(G.DB?.save&&!G.DB.save.pkmsvvPippiGuide?.laboratory)
   G.PKMSVVPippiGuide?.queue?.('laboratory');
  // Only a connected controller may auto-select a focusable menu item.
  if(G.Pad?.name&&!G.PKMSVVPippiGuide?.isOpen)G.Pad?.focusFirst?.();return true;
 }
 function install(){
  installStyle();installMenu();
  // A cached legacy PC handler can overwrite the button's onclick during
  // MenuUI.open. Intercept in WINDOW CAPTURE before legacy document/target
  // handlers. Do not replace Pokémon's native fast button or modify save.
  if(!window.__pkmsvvResearchEntryCapture){
   window.__pkmsvvResearchEntryCapture=true;
   window.addEventListener('click',e=>{
    const launch=e.target?.closest?.('#pkmsvv-menu-wiki');
    if(!launch||!document.querySelector('#scr-menu')?.contains(launch))return;
    e.preventDefault();e.stopImmediatePropagation();open();
   },true);
  }
  const old=G.MenuUI?.open;
  if(typeof old==='function'&&!G.MenuUI.__pkmsvvWiki){
   G.MenuUI.__pkmsvvWiki=true;
   G.MenuUI.open=function(...args){const out=old.apply(this,args);installMenu();return out;};
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('pkmsvv-wiki-overlay')){close();e.stopPropagation();}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
 return {open,close,berryGuide,pippiCorner,fossilRestoration,construction,coopShop,installMenu,researchLabel};
})();
