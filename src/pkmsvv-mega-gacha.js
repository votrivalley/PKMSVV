'use strict';
/* Offline Arena Point Mega Stone banner — separate from Pokemon ticket Gacha.
 * Only completed eligible Arena battles and genuine first story victories credit this balance.
 * Legendary Stones NEVER bypass story/quest unlocks or grant a Pokemon.
 */
G.PKMSVVMegaGacha=(()=>{
 const COST=100,LEGEND_RATE=.015,LEGEND_PITY=30;
 const COMPENSATION_KEY='pkmsvvMegaCompensationV1',COMPENSATION_POINTS=200;
 // Fixed Build 32 audit, not the changing runtime pool. Includes the six
 // repaired forms so a player who could not use a purchased stone is made whole.
 // A later legitimate spin must never become eligible for this one-time grant.
 const LEGACY_UNREADY=Object.freeze(["abomasite","absolite","absolitez","aerodactylite","aggronite","alakazite","altarianite","ampharosite","audinite","banettite","barbaracite","baxcalibrite","beedrillite","blastoisinite","blazikenite","cameruptite","chandelurite","charizarditey","chesnaughtite","chimechite","clefablite","crabominite","delphoxite","dragalgite","dragoninite","drampanite","eelektrossite","emboarite","falinksite","feraligite","floettite","froslassite","galladite","garchompite","garchompitez","gardevoirite","gengarite","glalitite","glimmoranite","golisopite","golurkite","greninjite","gyaradosite","hawluchanite","heatranite","heracronite","houndoominite","kangaskhanite","lopunnite","lucarionitez","magearnite","malamarite","manectite","mawilite","medichamite","meganiumite","meowsticite","metagrossite","mewtwonitex","pidgeotite","pinsirite","pyroarite","raichunitex","raichunitey","sablenite","salamencite","sceptilite","scizorite","scolipite","scovillainite","scraftinite","sharpedonite","skarmorite","slowbronite","staraptite","starminite","steelixite","swampertite","tatsugirinite","tyranitarite","venusaurite","victreebelite"]);

 const ARENA_REWARDS=Object.freeze({crown:Object.freeze([60,30,15]),replay:Object.freeze([50,25,10]),league:Object.freeze([80,40,20]),seal:140,solo:Object.freeze({win:30,loss:10,draw:0}),arena:Object.freeze({win:25,loss:10,draw:5}),champion:Object.freeze({win:60,loss:20,draw:10}),sky:100});
 const $=id=>document.getElementById(id);
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 function ledger(s=G.DB?.save){if(!s)return null;
  if(!s.arenaGacha||typeof s.arenaGacha!=='object')s.arenaGacha={};
  const a=s.arenaGacha;
  a.points=Math.max(0,Math.floor(Number(a.points)||0));
  a.pity=Math.max(0,Math.min(LEGEND_PITY-1,Math.floor(Number(a.pity)||0)));
  a.pulls=Math.max(0,Math.floor(Number(a.pulls)||0));
  a.championPaid=a.championPaid||{};
  a.trophyPaid=a.trophyPaid||{};
  return a;
 }
 const balance=s=>Math.max(0,Math.floor(Number(s?.arenaGacha?.points)||0));
 let transacting=false;
 // Same synchronous persistence contract as the Shop, but keep the Mega
 // module usable in isolated native builds without a Kecleon UI.
 function transact(s,kind,change){
  if(transacting||!s||s!==G.DB?.save||G.DB?.guest||typeof G.DB?.commit!=='function')return null;
  let before,guard,token,ok=false;
  transacting=true;
  try{
   guard=globalThis.window?.PKMSVVSaveGuardian;
   if(guard?.beginTransaction){token=guard.beginTransaction(kind);if(!token)return null;}
   before=JSON.parse(JSON.stringify(s));
   const result=change(s);if(!result)throw Error('No transaction');
   if(G.DB.commit(true)===false)throw Error('Save commit failed');
   ok=true;return result;
  }catch(_){
   if(before){for(const key of Object.keys(s))delete s[key];Object.assign(s,before);}
   return null;
  }finally{
   transacting=false;
   if(token)try{guard.endTransaction(token,ok);}catch(_){}
  }
 }
 const stoneOwned=(save,key)=>{const v=save?.megaStones?.[key];
  return v===true||v===1||!!(v&&typeof v==='object'&&v.unlocked===true);};
 const formCatalog=()=>Array.isArray(G.PKMSVV_MEGA_CATALOG)?G.PKMSVV_MEGA_CATALOG:[];
 // A preview is not a prize: use the same public readiness gate as combat.
 const drawableForms=()=>formCatalog().filter(f=>G.PKMSVVMegaPhase3?.publicCombatSupported?.(f)===true&&
  (!G.PKMSVVMegaEntry?.hasSprite||G.PKMSVVMegaEntry.hasSprite(f,'normal')));
 // The old save records stone ownership, not each duplicate spin. Grant once
 // per distinct legacy stone, keep the stone and store one immutable receipt.
 function compensationCatalogReady(){
  const keys=new Set(formCatalog().map(f=>f?.stoneKey));
  return formCatalog().length>=96&&LEGACY_UNREADY.every(k=>keys.has(k));
 }
 function compensationPlan(s){
  if(!s||s[COMPENSATION_KEY]!==undefined||!compensationCatalogReady())return null;
  const stones=s.megaStones;
  if(stones!==undefined&&(!stones||typeof stones!=='object'||Array.isArray(stones)))return null;
  return LEGACY_UNREADY.filter(k=>stoneOwned(s,k));
 }
 function applyCompensation(draft){
  const keys=compensationPlan(draft);if(!keys)return null;
  const a=ledger(draft),amount=keys.length*COMPENSATION_POINTS;
  if(!Number.isSafeInteger(a.points+amount))return null;
  const paid=Object.fromEntries(keys.map(k=>[k,COMPENSATION_POINTS]));
  a.points+=amount;draft[COMPENSATION_KEY]={schema:1,paid};
  return {amount,keys};
 }
 function notifyCompensation(r){
  if(r?.amount)try{G.UI?.toast?.(tr('Bồi thường Mega chưa khả dụng: +','Unavailable Mega compensation: +')+r.amount+tr(' điểm Arena · ',' Arena Points · ')+r.keys.length+tr(' loại đá (vẫn giữ đá).',' stone types (stones retained).'),6500);}catch(_){}
 }
 function syncMegaCompensation(save=G.DB?.save){
  if(!save||G.DB?.guest||transacting||G.PKMSVVSpecialPowerQA?.busy?.()||!compensationPlan(save))return null;
  // Do not write a receipt for a completely new empty profile merely by
  // visiting the menu. Its first spin creates the receipt atomically.
  if(!Object.keys(save.megaStones||{}).some(k=>stoneOwned(save,k)))return null;
  const r=transact(save,'mega-compensation-v1',applyCompensation);
  notifyCompensation(r);return r;
 }
 let openPowerTab=null;
 function openPower(id='mega'){createUI();return openPowerTab?.(id)||false;}
 function pool(save,legendary){
  const known=new Set();
  return drawableForms().filter(f=>{
   if(!f?.stoneKey||!!f.storyLocked!==legendary||known.has(f.stoneKey))return false;
   known.add(f.stoneKey);return true;
  });
 }
 function canPull(save=G.DB?.save){
  return !!(save?.pkmsvvChapter7Seen&&!G.DB?.guest&&!transacting&&Number.isSafeInteger(balance(save))&&balance(save)>=COST&&
   (pool(save,false).length||pool(save,true).length));
 }
 // Non-legendary Mega stones are common, legendary stones use separate 1.5%
 // base chance with a more attainable 30-roll pity due to expensive Arena Points.
 function pull(save=G.DB?.save,random=Math.random){
  if(G.PKMSVVSpecialPowerQA?.busy?.())return null;
  // Existing legacy inventory may need compensation before affordability check.
  if(save===G.DB?.save&&!G.DB?.guest)syncMegaCompensation(save);
  if(!canPull(save))return null;
  const ordinary=pool(save,false),rare=pool(save,true);
  const result=transact(save,'mega-spin',draft=>{
   // Seal the migration BEFORE awarding a newly drawn stone, even for a
   // fresh profile. A failed transaction rolls back both wallet and receipt.
   if(compensationCatalogReady()&&draft[COMPENSATION_KEY]===undefined&&!applyCompensation(draft))return null;
   const a=ledger(draft),guaranteed=a.pity>=LEGEND_PITY-1;
   const rand=()=>{const value=Number(random());if(!Number.isFinite(value)||value<0||value>=1)throw Error('Invalid roll');return value;};
   const special=rare.length>0&&(guaranteed||!ordinary.length||rand()<LEGEND_RATE);
   const choice=special?rare:ordinary;
   if(!choice.length||!Number.isSafeInteger(a.pulls+1))return null;
   const picked=choice[Math.floor(rand()*choice.length)];if(!picked)return null;
   const duplicate=stoneOwned(draft,picked.stoneKey),refund=duplicate?(special?200:50):0;
   if(!Number.isSafeInteger(a.points-COST+refund))return null;
   a.points-=COST;a.pulls++;a.pity=special?0:Math.min(LEGEND_PITY-1,a.pity+1);
   if(draft.megaStones!==undefined&&(!draft.megaStones||typeof draft.megaStones!=='object'||Array.isArray(draft.megaStones)))return null;
   draft.megaStones=draft.megaStones||{};
   if(!duplicate)draft.megaStones[picked.stoneKey]=1;
   a.points+=refund;
   return {key:picked.key,stoneKey:picked.stoneKey,name:picked.name,stone:picked.stone,
    legendary:special,duplicate,refund,pity:a.pity,balance:a.points};
  });
  // UI/story notification must never make a successful persisted spin look
  // unsuccessful and tempt the player to spend another 100 points.
  if(result)try{G.PKMSVVStory?.onMegaUnlocked?.();}catch(err){console.warn('[Mega story notification]',err);}
  return result;
 }
 function addPoints(save,amount){
  if(!save||!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(balance(save)+amount))return 0;
  ledger(save).points+=amount;return amount;
 }
 function grantTournament(save,region,rank,firstTitle,replay=false){
  if(!save||!region||!Number.isInteger(rank)||rank<1||rank>3)return 0;
  const table=region==='League'?ARENA_REWARDS.league:replay?ARENA_REWARDS.replay:ARENA_REWARDS.crown;
  const amount=region!=='League'&&!replay&&rank===1&&!firstTitle?ARENA_REWARDS.replay[0]:table[rank-1];
  const award=addPoints(save,amount);
  if(award&&rank===1&&firstTitle&&region!=='League'&&!replay)ledger(save).trophyPaid[region]=true;
  return award;
 }
 function grantChampion(save,region){
  if(!save||!region||save.arenaGacha?.championPaid?.[region])return 0;
  const award=addPoints(save,ARENA_REWARDS.seal);
  if(award)ledger(save).championPaid[region]=true;
  return award;
 }
 // PvP uses this noncommitting helper only inside its existing atomic room receipt.
 function creditDuelPoints(save,mode,outcome){
  if(!['solo','arena','champion'].includes(mode)||!['win','loss','draw'].includes(outcome))return 0;
  return addPoints(save,ARENA_REWARDS[mode][outcome]);
 }
 function grantSolo(save,win){
  if(!G.PKMSVVArenaSolo?.active||G.PKMSVVArenaSolo.stage!=='fight'||G.Coop?.active||typeof win!=='boolean')return 0;
  return transact(save,'arena-solo-reward',s=>creditDuelPoints(s,'solo',win?'win':'loss'))||0;
 }
 function grantSky(save){
  if(!G.PKMSVVChampionArena?.active||G.PKMSVVChampionArena.stage!=='sky'||G.Coop?.active||save?.pkmsvvRayquazaDefeated)return 0;
  return transact(save,'arena-sky-reward',s=>{
   const points=addPoints(s,ARENA_REWARDS.sky);if(!points)return null;
   s.pkmsvvRayquazaDefeated=true;return points;
  })||0;
 }
 // Backfill points for genuine regional achievements from before this currency
 // existed. An idempotent marker prevents any new points on reload/reimport.
 function syncLegacyArena(save=G.DB?.save){
  const book=save?.arenas?.pkmChampion;
  if(!book||G.DB?.guest||transacting||G.PKMSVVSpecialPowerQA?.busy?.())return 0;
  const cups=Object.entries(book.trophies||{}).filter(([region,won])=>won===true&&!save.arenaGacha?.trophyPaid?.[region]);
  const seals=Object.entries(book.seals||{}).filter(([region,won])=>won===true&&!save.arenaGacha?.championPaid?.[region]);
  if(!cups.length&&!seals.length)return 0;
  return transact(save,'arena-backfill',draft=>{
   const a=ledger(draft),amount=cups.length*40+seals.length*100;
   if(!Number.isSafeInteger(a.points+amount))return null;
   for(const [region] of cups)a.trophyPaid[region]=true;
   for(const [region] of seals)a.championPaid[region]=true;
   a.points+=amount;return amount;
  })||0;
 }


 // The same sprite sheet is decoded once for the canvas reels. Only the
 // Mega mode invokes this; the ordinary Pokémon Gacha keeps its old draw path.
 let stoneSheet=null,stoneSheetLoad=null;
 function preloadStoneSheet(){
  if(stoneSheet?.complete&&stoneSheet.naturalWidth)return Promise.resolve(true);
  if(stoneSheetLoad)return stoneSheetLoad;
  if(typeof Image==='undefined')return Promise.resolve(false);
  stoneSheetLoad=new Promise(resolve=>{
   const img=new Image();
   stoneSheet=img;
   img.onload=()=>resolve(true);
   img.onerror=()=>resolve(false);
   img.src='assets/mega-items/itemicons-sheet.png';
   if(img.complete&&img.naturalWidth)resolve(true);
  });
  return stoneSheetLoad;
 }
 function drawStoneSlot(ctx,key,x,y,size=24){
  const n=G.PKMSVV_MEGA_ITEM_MAP?.icons?.[key];
  if(!stoneSheet?.complete||!stoneSheet.naturalWidth||!Number.isInteger(n)||!ctx?.drawImage)return false;
  ctx.drawImage(stoneSheet,(n%16)*24,Math.floor(n/16)*24,24,24,x,y,size,size);
  return true;
 }
 // Use the exact pixel item icon from the offline Showdown atlas. One file
 // covers all 92 named Mega Stones; no runtime network access is required.
 function stoneIcon(key,size=72){
  const n=G.PKMSVV_MEGA_ITEM_MAP?.icons?.[key];
  const icon=document.createElement('span');
  icon.className='pkmsvv-mega-item-icon';
  icon.style.width=size+'px';icon.style.height=size+'px';
  if(Number.isInteger(n)&&n>=0){
   icon.classList.add('has-sprite');
   icon.style.backgroundSize=(size*16)+'px auto';
   icon.style.backgroundPosition='-'+((n%16)*size)+'px -'+(Math.floor(n/16)*size)+'px';
  }else{
   icon.textContent='◇';
   icon.classList.add('is-missing');
  }
  icon.setAttribute('role','img');icon.setAttribute('aria-label',key||'Mega Stone');
  return icon;
 }
 function createUI(){
  if($('pkmsvv-mega-gacha-tabs'))return;
  const screen=$('scr-gacha'),container=screen?.querySelector('.box.wide');
  const gens=$('gacha-gens');
  if(!container||!gens)return;
  let busy=false;
  const tabs=document.createElement('div');
  tabs.id='pkmsvv-mega-gacha-tabs';tabs.className='pkmsvv-mega-gacha-tabs';tabs.setAttribute('translate','no');
  const regular=document.createElement('button'),mega=document.createElement('button');
  for(const el of [regular,mega]){el.type='button';el.className='btn pkmsvv-mega-gacha-tab';}
  regular.id='pkmsvv-gacha-tab-pokemon';regular.textContent='◉ Pokémon';
  mega.id='pkmsvv-gacha-tab-mega';mega.textContent=tr('✧ Sức mạnh Đặc biệt','✧ Special Powers');
  tabs.append(regular,mega);container.insertBefore(tabs,gens);
  const panel=document.createElement('div');panel.id='pkmsvv-mega-gacha-panel';
  panel.className='pkmsvv-mega-gacha-panel';panel.hidden=true;panel.setAttribute('translate','no');
  panel.innerHTML='<div class="pkmsvv-mega-gacha-machine">'+
   '<div class="pkmsvv-mega-gacha-plate" id="pkmsvv-power-machine-plate"></div>'+
   '<div id="pkmsvv-mega-gacha-preview" class="pkmsvv-mega-gacha-preview" aria-label="Mega Stone"></div>'+
   '<div class="pkmsvv-mega-gacha-machine-hint" id="pkmsvv-power-machine-hint"></div></div>'+
   '<div class="pkmsvv-mega-gacha-data"><h3 id="pkmsvv-mega-gacha-heading"></h3>'+
   '<p id="pkmsvv-mega-gacha-balance"></p><p id="pkmsvv-mega-gacha-pity"></p>'+
   '<p id="pkmsvv-mega-gacha-odds"></p>'+
   '<p class="pkmsvv-mega-refund">'+tr('Trùng Mega thường: +50 Điểm Arena · Trùng Mega huyền thoại: +200 Điểm Arena',
    'Normal duplicate: +50 Arena Points · Legendary duplicate: +200 Arena Points')+'</p>'+
   '<button class="btn gold" id="pkmsvv-mega-gacha-pull" type="button" data-sfx="none"></button>'+
   '<button class="btn small" id="pkmsvv-power-shop-catalog" type="button"></button>'+
   '<div id="pkmsvv-mega-gacha-result" role="status" aria-live="polite"></div>'+
   '<p id="pkmsvv-mega-gacha-note" class="note"></p></div>';
  container.insertBefore(panel,gens);
  let activeKind='mega',receipt=null,renderedKind=null;
  const api=()=>G.PKMSVVSpecialPowerQA;
  const defs=()=>api()?.catalog||[{id:'mega',name:'Mega Evolution',device:'Mega Stone'}];
  const nav=document.createElement('div');nav.className='pkmsvv-power-gacha-kinds';nav.setAttribute('role','group');nav.setAttribute('aria-label',tr('Chọn loại sức mạnh','Choose power'));
  panel.prepend(nav);
  const buttons=new Map();
  function ensureTabs(){
   for(const def of defs()){
    if(buttons.has(def.id))continue;
    const tab=document.createElement('button');tab.type='button';tab.className='pkmsvv-power-gacha-kind';tab.dataset.powerGachaTab=def.id;
    const icon=api()?.itemIcon?.(def.id,null,32);if(icon)tab.append(icon);
    const label=document.createElement('strong');label.textContent=def.name;const sub=document.createElement('small');sub.textContent=def.device;tab.append(label,sub);
    tab.onclick=()=>{if(!busy){activeKind=def.id;receipt=null;refresh();if(def.id==='mega')G.PKMSVVPippiGuide?.openFeature?.('mega_spin');}};
    buttons.set(def.id,tab);nav.append(tab);
   }
  }
  function show(mode,kind='mega'){
   if(busy)return false;
   const isMega=mode==='mega';screen.classList.toggle('pkmsvv-mega-gacha-mode',isMega);
   panel.hidden=!isMega;regular.classList.toggle('on',!isMega);mega.classList.toggle('on',isMega);
   if(isMega){
    activeKind=defs().some(d=>d.id===kind)?kind:'mega';receipt=null;refresh();
    if(activeKind==='mega')G.PKMSVVPippiGuide?.openFeature?.('mega_spin');
   }return true;
  }
  openPowerTab=kind=>show('mega',kind);
  function refresh(){
   const save=G.DB?.save||{};
   syncMegaCompensation(save);syncLegacyArena(save);G.PKMSVVStory?.onMegaUnlocked?.();
   const a=save.arenaGacha||{},power=api(),def=defs().find(d=>d.id===activeKind)||defs()[0],isMega=activeKind==='mega';
   ensureTabs();panel.dataset.powerMachine=def.id;
   for(const [id,tab] of buttons){tab.classList.toggle('on',id===activeKind);tab.disabled=busy;tab.setAttribute('aria-pressed',String(id===activeKind));}
   $('pkmsvv-power-machine-plate').textContent=def.device.toUpperCase();
   const preview=$('pkmsvv-mega-gacha-preview');preview.replaceChildren();preview.setAttribute('aria-label',def.device);
   if(isMega){
    const sample=drawableForms().filter(f=>f.stoneKey);
    for(const f of [sample[0],sample[Math.floor(sample.length/3)],sample[Math.floor(sample.length*2/3)]])if(f)preview.append(stoneIcon(f.stoneKey,64));
   }else if(power){
    const entries=power.catalogEntries(activeKind,save);
    const samples=receipt?.id===activeKind?[receipt]:activeKind==='zmove'||activeKind==='terastal'?[entries[1],entries[2],entries[4]].filter(Boolean):[entries[0]||{}];
    for(const e of samples)preview.append(power.itemIcon(activeKind,e.type,samples.length>1?54:84));
   }
   $('pkmsvv-power-machine-hint').textContent=isMega?tr('Mỗi lần quay, một viên đá!','One stone per pull!'):activeKind==='dynamax'?tr('Mua một lần · sử dụng lâu dài','One purchase · reusable'):tr('Mỗi lượt nhận một vật phẩm chưa sở hữu','One new item per draw');
   $('pkmsvv-mega-gacha-heading').textContent=def.name+' · '+def.device;
   $('pkmsvv-mega-gacha-balance').textContent=tr('✦ Điểm Arena: ','✦ Arena Points: ')+balance(save);
   const pity=$('pkmsvv-mega-gacha-pity'),odds=$('pkmsvv-mega-gacha-odds'),refund=panel.querySelector('.pkmsvv-mega-refund'),btn=$('pkmsvv-mega-gacha-pull'),note=$('pkmsvv-mega-gacha-note'),index=$('pkmsvv-power-shop-catalog');
   btn.dataset.pkmsvvRepeatBusy=busy?'1':'0';
   index.textContent=tr('Danh mục ','Catalog: ')+def.name;index.dataset.powerGachaCatalog=def.id;index.disabled=busy;
   index.onclick=()=>power?.openCatalog?.(def.id,{onBack:()=>{},backText:tr('← Máy quay','← Machine')});
   pity.hidden=false;odds.hidden=false;refund.hidden=!isMega;
   if(isMega){
    delete btn.dataset.powerBuy;
    pity.textContent=tr('Bảo hiểm Mega huyền thoại: ','Legendary Mega pity: ')+(Number(a.pity)||0)+'/'+LEGEND_PITY;
    odds.textContent=pool(save,true).length&&pool(save,false).length?tr('Mega thường 98,5% · Mega huyền thoại 1,5% · Bảo hiểm lượt thứ 30.','Normal Mega 98.5% · Legendary Mega 1.5% · Guaranteed by pull 30.'):!pool(save,true).length?tr('Chỉ quay Mega đã hỗ trợ chiến đấu. Bảo hiểm huyền thoại được giữ khi chưa có dạng khả dụng.','Only battle-supported Megas can be drawn. Legendary pity is retained until a form is available.'):tr('Chỉ có Mega huyền thoại khả dụng.','Only legendary Megas are available.');
    btn.textContent=tr('🎰 Quay Mega · 100 Điểm Arena','🎰 Mega Spin · 100 Arena Points');
    btn.disabled=busy||!canPull(save)||!!power?.busy?.();
   }else{
    const entries=power.catalogEntries(activeKind,save),owned=entries.filter(e=>e.owned).length;
    pity.textContent=tr('Đã sở hữu: ','Owned: ')+owned+'/'+entries.length;
    odds.textContent=activeKind==='dynamax'?tr('Mở khóa cho mọi Pokémon.','Unlocks for all Pokémon.'):activeKind==='gigantamax'?tr('Cần Dynamax Band · mỗi loài một Max Soup.','Requires Dynamax Band · one Max Soup per species.'):tr('Quay ngẫu nhiên hệ chưa sở hữu · không trùng.','Random unowned type · no duplicates.');
    btn.dataset.powerBuy=activeKind;
    btn.textContent=activeKind==='gigantamax'&&!power.itemOwned(save,'dynamax')?tr('Cần Dynamax Band','Dynamax Band required'):entries.length&&owned===entries.length?tr('Đã sở hữu đủ','Complete'): (activeKind==='dynamax'?tr('Mua','Buy'):tr('Quay','Draw'))+' · '+power.COST+' '+tr('Điểm Arena','Arena Points');
    btn.disabled=busy||!power.canBuy(activeKind,save);
   }
   const out=$('pkmsvv-mega-gacha-result');
   // A receipt belongs only to its active machine; never show a Max Soup or
   // crystal receipt after switching back to Mega (or to any other power).
   if(renderedKind!==activeKind){out.replaceChildren();out.className='pkmsvv-mega-gacha-result';renderedKind=activeKind;}
   if(!isMega){
    out.className='pkmsvv-mega-gacha-result';out.replaceChildren();
    if(receipt?.id===activeKind){const label=document.createElement('strong');label.textContent=def.device+(receipt.dex?' · '+(G.DEX_BY?.[receipt.dex]?.name||'#'+receipt.dex):receipt.type?' · '+receipt.type.toUpperCase():'')+' ✓';out.append(power.itemIcon(activeKind,receipt.type,32),label);}
   }
   note.textContent=!save.pkmsvvChapter7Seen?tr('🔒 Đánh bại Champion đầu tiên ở Chương 8 để mở máy Sức mạnh Đặc biệt.','🔒 Defeat your first Champion in Chapter 8 to unlock Special Powers.'):isMega?tr('Chỉ quay đá của Mega có sprite thật. Đá đã sở hữu được giữ nguyên. Mega huyền thoại vẫn cần nhiệm vụ riêng.','Only stones for real Mega sprites are drawn. Existing stones are kept. Legendary Mega still requires its quest.'):tr('Mua bằng Điểm Arena; vật phẩm mở khóa vĩnh viễn, không tiêu hao.','Purchased with Arena Points; permanent reusable unlocks.');
  }
  function revealStone(root,r){
   root.replaceChildren();
   const card=document.createElement('div');
   card.className='pkmsvv-mega-reveal-card'+(r.legendary?' is-legend':'');
   const heading=document.createElement('strong');
   heading.textContent=r.legendary?tr('✦ MEGA HUYỀN THOẠI!','✦ LEGENDARY MEGA!'):
    tr('✦ NHẬN ĐƯỢC MEGA STONE!','✦ MEGA STONE OBTAINED!');
   const art=stoneIcon(r.stoneKey,112);
   art.setAttribute('aria-label',r.stone||r.name);
   const label=document.createElement('h3');label.textContent=r.stone||r.name;
   const detail=document.createElement('p');
   detail.textContent=r.duplicate?
    tr('Đã sở hữu · Hoàn +','Duplicate · Refund +')+r.refund+' '+tr('Điểm Arena','Arena Points'):
    tr('Đã thêm vào bộ sưu tập Mega Stone.','Added to your Mega Stone collection.');
   card.append(heading,art,label,detail);root.append(card);
   G.Audio?.sfx?.(r.legendary?'legend':'reveal',{rarity:r.legendary?5:3});
  }
  // Exactly the original Pokémon Gacha's animated 3-reel slot machine,
  // including lever, staggered stopping, particles and sound. The stone
  // outcome is already saved before animation, so closing cannot reroll it.
  async function showSpin(r){
   const layer=document.createElement('div');layer.id='pkmsvv-mega-spin-fx';
   layer.className='pkmsvv-mega-spin-fx';
   layer.setAttribute('role','dialog');
   layer.setAttribute('aria-modal','true');
   layer.setAttribute('aria-label',tr('Quay Mega Stone','Mega Stone spin'));
   const stage=document.createElement('section');stage.className='pkmsvv-mega-spin-stage';
   const title=document.createElement('h2');title.textContent=tr('🎰 QUAY MEGA STONE','🎰 MEGA STONE SPIN');
   const canvas=document.createElement('canvas');canvas.id='pkmsvv-mega-spin-slot';
   canvas.width=176;canvas.height=170;
   canvas.title=tr('Chạm để tăng tốc','Tap to speed up');
   const hint=document.createElement('p');hint.className='pkmsvv-mega-spin-hint';
   hint.textContent=tr('Chạm vào máy để tăng tốc vòng quay','Tap the machine to speed up the spin');
   const result=document.createElement('div');result.id='pkmsvv-mega-spin-result';result.hidden=true;
   const close=document.createElement('button');close.type='button';close.className='btn gold pkmsvv-mega-spin-close';
   close.textContent=tr('Tiếp tục','Continue');close.hidden=true;
   close.onclick=()=>{
    layer.remove();busy=false;
    const out=$('pkmsvv-mega-gacha-result');
    if(out){
     out.className='pkmsvv-mega-gacha-result'+(r.legendary?' is-legend':'');
     out.textContent=(r.stone||r.name)+(r.duplicate?
      tr(' · Trùng, hoàn +',' · Duplicate, refund +')+r.refund+' Arena':'');
    }
    refresh();
   };
   stage.append(title,canvas,hint,result,close);layer.append(stage);document.body.append(layer);
   try{
    if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches&&G.Slots?.play){
     await preloadStoneSheet();
     const keys=[...new Set(drawableForms().filter(f=>f.stoneKey).map(f=>f.stoneKey))];
     await G.Slots.play(canvas,[{rarity:r.legendary?5:3,shiny:false}],{
      mega:{prize:r.stoneKey,keys}
     });
    }
   }catch(err){console.warn('Mega slot visual skipped; award already saved',err);}
   if(!layer.isConnected)return;
   canvas.hidden=true;hint.hidden=true;result.hidden=false;
   stage.classList.toggle('is-legend',!!r.legendary);
   revealStone(result,r);close.hidden=false;close.focus?.();
  }
  $('pkmsvv-mega-gacha-pull').onclick=async()=>{
   if(busy)return;
   if(activeKind!=='mega'){
    const power=api(),kind=activeKind;if(!power?.canBuy(kind))return;
    busy=true;receipt=null;refresh();
    try{const r=await power.buy(kind);if(r){receipt=r;G.Audio?.sfx?.('reveal',{rarity:3});}else G.UI?.toast?.(tr('Không mua được. Điểm không bị trừ.','Purchase failed. Points not charged.'));}
    finally{busy=false;refresh();}return;
   }
   // Safety net if this screen was opened programmatically without its tab.
   // Never charge Arena Points on the first tutorial click.
   if(G.PKMSVVPippiGuide?.openFeature?.('mega_spin'))return;
   busy=true;
   const r=pull();
   if(!r){
    busy=false;G.Audio?.sfx?.('error');
    G.UI?.toast?.(tr('Không quay được. Điểm Arena không bị trừ.','Spin failed. Arena Points were not charged.'));
    refresh();return;
   }
   refresh();
   void showSpin(r).catch(err=>{console.error('Mega Gacha screen failed',err);busy=false;refresh();});
  };
  regular.onclick=()=>show('pokemon');mega.onclick=()=>show('mega');
  const oldOpen=G.GachaUI?.open;
  if(typeof oldOpen==='function')G.GachaUI.open=function(...args){
   const result=oldOpen.apply(this,args);if(!busy)show('pokemon');return result;
  };
  show('pokemon');
 }
 // Boot and later imports: wait for the real menu/loaded save, never mutate
 // a placeholder save during initialization or a live match.
 if(typeof setInterval==='function')setInterval(()=>{
  if(G.UI?.isOpen?.('scr-menu')&&G.Game?.state==='ui')syncMegaCompensation();
 },1500);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',createUI,{once:true});
 else createUI();
 return {COST,LEGEND_RATE,LEGEND_PITY,ledger,balance,pool,canPull,pull,
  ARENA_REWARDS,creditDuelPoints,grantSolo,grantSky,grantTournament,grantChampion,syncLegacyArena,syncMegaCompensation,COMPENSATION_POINTS,preloadStoneSheet,drawStoneSlot,stoneIcon,createUI,openPower};
})();
