'use strict';
/* Crown Arena — real SOLO boss combat with a 16-entrant knockout bracket.
 * The other seven matches in round 1 are simulated, never paid as human wins.
 * Opening round: 5m, mini-boss at 4m; next rounds 2m, final mini-boss at 1m.
 * No LAN >10, no fake Mega sprite, no invented Champion victory.
 */
G.PKMSVVChampionArena=(()=>{
 const REGIONS=Object.freeze([
  ['Kanto',6,'Charizard'],['Johto',212,'Scizor'],['Hoenn',260,'Swampert'],
  ['Sinnoh',445,'Garchomp'],['Unova',530,'Excadrill'],
  ['Kalos',658,'Greninja'],['Alola',768,'Golisopod'],['Galar',870,'Falinks'],
  ['Paldea',998,'Baxcalibur'],['Votri Valley',149,'Dragonite']
 ]);
 const displayRegion=name=>name==='Votri Valley'?tr('Tháp Thiên Không','Sky Pillar'):name;
 // Legacy seal save key remains 'Votri Valley'; display is not a player name.
 // Temporary regional Champion stand-ins; no fake Mega combat sprites.
 // Ten distinct regional Megas. Only use the original art when Idle animation
 // really exists; otherwise the matching natural form is a safe stand-in.
 const MEGA_KEYS=['charizardmegax','tyranitarmega','gardevoirmega','lucariomega',
  'excadrillmega','dragalgemega','drampamega',null,'tatsugiricurlymega','dragonitemega'];
 const MEGA_NAMES=['Charizard X','Tyranitar','Gardevoir','Lucario','Excadrill',
  'Dragalge','Drampa','Corviknight','Tatsugiri Curly','Dragonite'];
 const TEMP_CHAMPIONS={
  1:[248,'Tyranitar'],2:[282,'Gardevoir'],3:[448,'Lucario'],
  5:[691,'Dragalge'],6:[780,'Drampa'],7:[823,'Corviknight'],
  8:[978,'Tatsugiri'],9:[149,'Dragonite']
 };
 function regionChampion(index){
  const v=REGIONS[index],f=MEGA_KEYS[index]?G.PKMSVV_MEGA_CATALOG?.find?.(m=>m.key===MEGA_KEYS[index]):null;
  const ready=!!(f?.artReady&&G.SPRITE_META?.[f.spriteId]?.a?.Idle);
  if(ready)return {dex:f.dex||v[1],name:G.DEX_BY?.[f.dex||v[1]]?.name||v[2],spriteId:f.spriteId,temporary:index!==0&&index!==4};
  const sub=TEMP_CHAMPIONS[index]||[v[1],v[2]];
  const dex=G.DEX_BY?.[sub[0]]?sub[0]:v[1];
  return {dex,name:dex===sub[0]?sub[1]:v[2],spriteId:null,temporary:dex!==v[1]};
 }
 const PREP_SECONDS=120,FIRST_PREP_SECONDS=300,FIGHT_SECONDS=120;
 const FIRST_FARM_BOSS_TIMES=[240],FINAL_FARM_BOSS_TIMES=[60];
 const CHAMPION_PHASE_SECONDS=180;
 const FIRST_PREVIEW_SECONDS=60,NEXT_PREVIEW_SECONDS=30,WARN_SECONDS=15;
 const clock=secs=>{const n=Math.max(0,Math.ceil(secs));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
 const DUEL_TYPES=['normal','fighting','psychic','steel','rock','ghost'];
 // EXACT same Gen -> native terrain mapping as Explore (Kanto = starter map 0).
 const REGION_THEMES=['normal','ground','water','ice','steel','rock','bug','fighting','fire','dragon'];
 // Each regional arena has a distinct symmetrical combat rule. These affect
 // the match actors only and never permanently modify Pokémon or save stats.
 const MAP_EFFECTS=Object.freeze({
  normal:{name:'Kanto · Đồng cỏ',hint:'Sân đấu cân bằng',atk:1,spd:1},
  ground:{name:'Johto · Đất',hint:'Tốc độ chạy -8%',atk:1,spd:.92},
  water:{name:'Hoenn · Nước',hint:'Pokémon trên mặt đất chạy chậm 10%',atk:1,spd:.90,groundOnly:true},
  ice:{name:'Sinnoh · Băng',hint:'Tốc độ chạy -10%',atk:1,spd:.90},
  steel:{name:'Unova · Thép',hint:'Sát thương -8%',atk:.92,spd:1},
  rock:{name:'Kalos · Núi đá',hint:'Sát thương -5%, tốc độ -6%',atk:.95,spd:.94},
  bug:{name:'Alola · Rừng',hint:'Tốc độ chạy +12%',atk:1,spd:1.12},
  fighting:{name:'Galar · Võ đài',hint:'Sát thương +10%',atk:1.10,spd:1},
  fire:{name:'Paldea · Lửa',hint:'Sát thương +8%',atk:1.08,spd:1},
  dragon:{name:'Tháp Thiên Không · Rồng',hint:'Sát thương +15%, tốc độ +5%',atk:1.15,spd:1.05}
 });
 function mapEffect(type=duelType){return MAP_EFFECTS[type]||MAP_EFFECTS.fire;}
 function ignoresWater(p){return !!(p?._pkmsvvMegaIgnoresWater||
  G.PKMSVVWaterHoverDex?.has?.(p?.dex)||p?.mon?.types?.includes?.('flying')||
  p?.mon?.types?.includes?.('water'));}
 function applyMapEffect(pl,enemy){
  const e=mapEffect();if(!pl||!enemy)return;
  const playerSpeed=e.groundOnly&&ignoresWater(pl)?1:e.spd;
  const enemySpeed=e.groundOnly&&ignoresWater(enemy)?1:e.spd;
  pl.atkMul*=e.atk;pl.spdMul*=playerSpeed;
  if(Number.isFinite(enemy.dmg))enemy.dmg*=e.atk;
  if(Number.isFinite(enemy.spd))enemy.spd*=enemySpeed;
  G.UI?.toast?.('🏟️ '+e.name+' · '+arenaHint(e.hint),3300);
 }
 // Progressive HP and boss tempo: difficulty grows without instant one-hit attacks.
 const REGION_BALANCE=Object.freeze([
  {hp:1.00,atk:1.00,tempo:1.00},{hp:1.02,atk:1.00,tempo:.98},
  {hp:1.04,atk:1.01,tempo:.96},{hp:1.06,atk:1.01,tempo:.95},
  {hp:1.08,atk:1.02,tempo:.93},{hp:1.10,atk:1.03,tempo:.91},
  {hp:1.12,atk:1.04,tempo:.90},{hp:1.13,atk:1.05,tempo:.88},
  {hp:1.14,atk:1.06,tempo:.86},{hp:1.15,atk:1.07,tempo:.84}
 ]);
 // Stage-specific AI scaling is measured against the ACTUAL player fighter
 // after story normalization. No off-spec regional/tier multiplier may push
 // HP, damage or speed above these round-dependent percentile ranges.
 const ROUND_STAT_RANGES=Object.freeze([
  Object.freeze([.90,1.10]), // 16 entrants
  Object.freeze([.95,1.15]), // final 8
  Object.freeze([1.00,1.20]), // final 4
  Object.freeze([1.10,1.25]), // championship final
  Object.freeze([1.00,1.20])  // third place
 ]);
 function roundStatRange(at=round){return ROUND_STAT_RANGES[Math.min(4,Math.max(0,Math.round(Number(at)||0)))];}
 function sampleRoundRatio(at=round,random=rand){
  const [low,high]=roundStatRange(at),n=Number(random());
  return low+(high-low)*Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
 }
 const FARM_SPAWN_MULT=2,FARM_XP_MULT=2;
 const DUEL_COUNTDOWN=3,MEGA_TRANSITION_SECONDS=1;
 let startingOwnRun=false,transitionClock=0,transitionOrigin='fight',fightCue=0;
 const $=id=>document.getElementById(id);
 // Keep the Champion panel bilingual; do not let legacy automatic text
 // translation mix English and Vietnamese after it is rendered.
 const ownLanguage=el=>{el?.setAttribute('translate','no');el?.classList?.add('notranslate');};
 const arenaHint=hint=>tr(hint,{
  'Sân đấu cân bằng':'Balanced arena','Tốc độ chạy -8%':'Movement speed -8%',
  'Sát thương +8%':'Damage +8%','Sát thương -8%':'Damage -8%',
  'Pokémon trên mặt đất chạy chậm 10%':'Grounded Pokémon move 10% slower',
  'Tốc độ chạy -12%':'Movement speed -12%',
  'Sát thương -5%, tốc độ -6%':'Damage -5%, speed -6%',
  'Sát thương +6%, tốc độ -3%':'Damage +6%, speed -3%',
  'Tốc độ chạy +12%':'Movement speed +12%',
  'Sát thương +10%':'Damage +10%',
  'Tốc độ chạy -10%':'Movement speed -10%',
  'Sát thương +15%, tốc độ +5%':'Damage +15%, speed +5%'
 }[hint]||hint);

 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 let region=0,stage='idle',round=0,elapsed=0,opp=null,bracket=[],target=null,active=false,paid=false,lastSecond=-1,prepBossStage=0,previewSeen=false,warnSeen=false,semiLosers=[],lastPodium=null,mode='story',mapChoice='random',duelType='normal',farmBagTick=0,previousBiome=null;
 // The rival is not spawned until the center-screen 3-2-1 ends.
 function battleCountdown(text,kind='duel'){
  let el=$('pkmsvv-champion-countdown');
  if(!el){el=document.createElement('div');el.id='pkmsvv-champion-countdown';
   el.className='pkmsvv-champion-countdown';document.body.append(el);}
  if(el.dataset)el.dataset.phase=kind;
  el.textContent=text;el.hidden=false;return el;
 }
 function hideBattleCountdown(){const el=$('pkmsvv-champion-countdown');if(el)el.hidden=true;}
 const ROUNDS=['Vòng sơ kết','Tứ kết','Bán kết','Chung kết','Tranh hạng ba'];
 const SEL=['Preliminary Round','Quarterfinal','Semifinal','Final','Reigning Champion'];
 // Generations 1–9 are strict, tenth Sky Pillar is a mixed-generation Dragon tournament.
 const GEN_POOLS=Object.freeze([
  [6,9,25,65,94,112,115,128,130,131,134,143,149],
  [154,157,160,181,196,197,208,212,214,227,230,232,248],
  [254,257,260,282,286,306,319,330,334,350,373,376],
  [389,392,395,405,407,426,428,430,437,445,448,461,468,471,475],
  [497,500,503,523,530,534,537,553,560,571,579,589,609,612,623,635],
  [652,655,658,663,668,671,675,681,687,691,693,700,706,715],
  [724,727,730,733,738,740,745,748,752,758,763,768,778,784,799],
  [812,815,818,823,826,834,839,841,844,849,858,861,865,870,887],
  [908,911,914,923,934,937,945,952,959,964,967,970,977,978,998],
  [149,230,330,373,445,635,706,715,780,784,887,998]
 ]);
 const GEN_BOUNDS=[[1,151],[152,251],[252,386],[387,493],[494,649],[650,721],[722,809],[810,905],[906,1025]];
 const regionalPool=(index=region)=>GEN_POOLS[index]||GEN_POOLS[0];
 // Gradual Region progression without an abrupt HP or spawn-rate cliff.
 const REGION_FARM_BALANCE=Object.freeze(REGIONS.map((_,i)=>Object.freeze({
  density:1+i*.025,hp:1+i*.045,dmg:1+i*.023,spd:1+i*.008
 })));
 const selectedRegion=()=>mode==='story'?region:Math.max(0,REGION_THEMES.indexOf(duelType));
 const farmProfile=(index=selectedRegion())=>REGION_FARM_BALANCE[index]||REGION_FARM_BALANCE[0];
 function farmSpecies(index=selectedRegion()){
  const ids=regionalPool(index),range=GEN_BOUNDS[index];
  return ids.filter(dex=>Number.isInteger(dex)&&!!G.DEX_BY?.[dex]&&
   (index===9||!!range&&dex>=range[0]&&dex<=range[1]));
 }
 // Swap only the visible species in a wave, not enemy tier recipes or drops.
 // The tenth (Sky Pillar) pool intentionally contains dragons across generations.
 function regionizeBag(bag,index=selectedRegion()){
  if(!Array.isArray(bag))return bag;
  const pool=farmSpecies(index);
  if(!pool.length)return bag;
  const range=GEN_BOUNDS[index],shift=farmBagTick++ + Math.floor(Math.max(0,elapsed)/35);
  return bag.map((def,i)=>{
   if(!def||typeof def!=='object'||!Number.isInteger(Number(def.dex)))return def;
   const dex0=Number(def.dex);
   if(index!==9&&dex0>=range[0]&&dex0<=range[1]||index===9&&pool.includes(dex0))return def;
   const dex=pool[(shift+i)%pool.length];
   return {...def,dex,name:G.DEX_BY[dex]?.name||'Pokémon '+dex};
  });
 }
 function regionBiome(){
  const index=selectedRegion();
  // Explore is authoritative; do not compute a second, drifting Gen map.
  const shared=G.PKMSVVQuickRegion?.targetBiome?.(index);
  if(Number.isInteger(shared)&&shared>=0)return shared;
  if(index===0)return 0; // Even while QuickRegion is still initializing.
  const biome=G.Tiles?.arenaBiome?.(REGION_THEMES[index]);
  return Number.isFinite(biome)?biome:null;
 }
 function applyRegionBiome(){
  const biome=regionBiome();
  if(biome!==null)G.World?.setBiome?.(biome,true);
 }

 const rand=()=>Math.random();
 function ledger(save=G.DB?.save){
  if(!save)return null;
  save.arenas=save.arenas||{};
  save.arenas.pkmChampion=save.arenas.pkmChampion||{trophies:{},seals:{},rewards:{}};
  const book=save.arenas.pkmChampion;book.history=book.history||[];return book;
 }
 // A bracket seed is not a win; only player defeat of a real Enemy counts.
 // Crown Journey has three elite rivals; post-game Top 1 gives all 15 AI elite strength.
 function makeBracket(random=rand){
  const opponents=Array.from({length:15},(_,i)=>({id:'ai-'+i,name:'AI '+String(i+1).padStart(2,'0'),
   dex:regionalPool(selectedRegion())[Math.min(regionalPool(selectedRegion()).length-1,Math.floor(random()*regionalPool(selectedRegion()).length))],
   tier:mode==='league'||i<3?'elite':random()<Math.min(.93,.64+region*.025)?'trained':'novice'}));
  const seats=[{id:'you',name:tr('Bạn','You'),dex:G.DB?.save?.partner||25,tier:'human'},...opponents];
  for(let i=seats.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(random()*(i+1))));[seats[i],seats[j]]=[seats[j],seats[i]];}
  return seats;
 }
 function aiWinner(a,b,random=rand){
  const p={elite:.68,trained:.5,novice:.35};
  return random()<(p[a.tier]||.5)/((p[a.tier]||.5)+(p[b.tier]||.5))?a:b;
 }
 function futureBracket(won){
  const next=[],losses=[];
  for(let i=0;i<bracket.length;i+=2){
   const a=bracket[i],b=bracket[i+1];
   if(a.id==='you'||b.id==='you'){const winner=a.id==='you'?(won?a:b):(won?b:a);
    next.push(winner);losses.push(winner===a?b:a);
   }else{const winner=aiWinner(a,b);next.push(winner);losses.push(winner===a?b:a);}
  }
  if(round===2)semiLosers=losses;
  bracket=next;
 }
 const playerOpponent=()=>{const at=bracket.findIndex(p=>p.id==='you');
  return at<0?null:bracket[at%2===0?at+1:at-1];};
 const prepSeconds=()=>round===0?FIRST_PREP_SECONDS:PREP_SECONDS;
 const farmBossTimes=()=>round===0?FIRST_FARM_BOSS_TIMES:round===3?FINAL_FARM_BOSS_TIMES:[];
 const previewSeconds=()=>round===0?FIRST_PREVIEW_SECONDS:NEXT_PREVIEW_SECONDS;
 function nextOpponent(){
  const c=REGIONS[region];
  const opponent=round===4?(semiLosers.find(x=>x.id!=='you')||{id:'ai-3rd',name:'AI',dex:c[1],tier:'elite'}):playerOpponent();
  if(!opponent||round!==3)return opponent;
  const leagueRegion=mode==='league'?(mapChoice==='random'?Math.max(0,REGION_THEMES.indexOf(duelType)):Math.max(0,Math.min(9,Number(mapChoice)||0))):region;
  const champion=regionChampion(leagueRegion);
  // A Champion final cannot be a novice merely because a novice AI survived the bracket.
  return {...opponent,dex:champion.dex,name:champion.name,tier:'elite',
   pkmsvvMegaSprite:champion.spriteId,pkmsvvTemporaryChampion:champion.temporary};
 }
 function regionUnlocked(index,save=G.DB?.save){
  if(!Number.isInteger(index)||index<0||index>=REGIONS.length)return false;
  if(index===0)return true;
  const seals=save?.arenas?.pkmChampion?.seals||{};
  return seals[REGIONS[index][0]]===true||REGIONS.slice(0,index).every(([name])=>seals[name]===true);
 }
 function storyCompleted(save=G.DB?.save){return REGIONS.every(([name])=>save?.arenas?.pkmChampion?.seals?.[name]===true);}
 function nextStoryRegion(save=G.DB?.save){const seals=save?.arenas?.pkmChampion?.seals||{};
  const index=REGIONS.findIndex(([name],i)=>seals[name]!==true&&regionUnlocked(i,save));return index<0?0:index;}
 function clearResult(){lastPodium=null;const box=$('pkmsvv-champion-podium');if(box){box.hidden=true;box.replaceChildren?.();box.classList?.remove?.('celebrate');}}
 function menu(){
  const nav=document.querySelector('#scr-menu .menu-right .menu-list');
  if(!nav)return false;
  let btn=$('pkmsvv-champion-entry');
  if(!btn){
   btn=document.createElement('button');btn.id='pkmsvv-champion-entry';
   btn.className='menu-item pkmsvv-champion-menu';btn.type='button';
   btn.innerHTML='<span class="pkmsvv-champion-menu-icon">🏆</span><span class="pkmsvv-menu-copy"><span class="pkmsvv-menu-label">Arena</span><small>'+tr('Hành Trình Vương Miện · Giải Champion','Crown Journey · Champion League')+'</small></span>';
   btn.addEventListener('click',openArena);
  }
  const mult=nav.querySelector('[data-go="multiplayer"]')||nav.querySelector('[data-go="play"]');
  // Reparenting an existing menu button can reset the user's scroll position
  // (especially inside Android WebView and Windows Electron scroll columns).
  if(mult){if(mult.nextElementSibling!==btn)mult.after(btn);}
  else if(btn.parentElement!==nav)nav.append(btn);
  const save=G.DB?.save;
  const gate=G.PKMSVVStory?.arenaUnlocked?.(save);
  const small=btn.querySelector?.('small');
  if(small){
   // Arena is Chapter 7. The 2/2 tasks belong to Chapter 5 and Berry
   // belongs to Chapter 6, so the Arena menu must not show a premature 0/2.
   small.textContent=gate?tr('✅ Đã mở · 16 chiến binh · 10 vùng','✅ Unlocked · 16 entrants · 10 regions'):
    !save?.pkmsvvChapter6Seen?
     (save?.pkmsvvBerryChapterDone?
      tr('🔒 Xem cốt truyện Chương 7 để mở Arena','🔒 Watch Chapter 7 story to unlock Arena'):
      tr('🔒 Hoàn thành Chương 6 để mở Arena','🔒 Complete Chapter 6 to unlock Arena')):
     tr('🔒 Kiểm tra tiến độ Chương 5 trong Ký Ức','🔒 Check Chapter 5 progress in Memories');
   small.setAttribute('translate','no');
   small.setAttribute('aria-label',small.textContent);
  }
  return true;
 }
 function arenaHub(){
  let o=$('pkmsvv-arena-hub');if(o)return o;
  o=document.createElement('section');o.id='pkmsvv-arena-hub';o.className='pkmsvv-champion-overlay';o.hidden=true;
  ownLanguage(o);
  o.innerHTML='<div class="pkmsvv-champion-panel pkmsvv-arena-hub-panel" role="dialog" aria-modal="true">'+
   '<div class="pkmsvv-champion-heading"><h2>⚔ Arena</h2><button class="btn ghost" id="pkmsvv-arena-hub-close" type="button">×</button></div>'+
   '<p>'+tr('Chọn Solo hoặc Champion','Choose Solo or Champion')+'</p><div class="pkmsvv-arena-hub-choices">'+
   '<button id="pkmsvv-arena-hub-solo" class="btn gold" type="button">⚔ Solo<small>'+tr('🤖 Random AI hoặc 🤝 Mời người chơi','🤖 Random AI or 🤝 Invite Player')+'</small></button>'+
   '<button id="pkmsvv-arena-hub-champion" class="btn gold" type="button">🏆 Champion<small>'+tr('16 chiến binh AI hoặc mời bạn bè đấu Champion','16 AI opponents or invite friends to Champion')+'</small></button></div></div>';
  document.body.append(o);
  $('pkmsvv-arena-hub-close').onclick=()=>{o.hidden=true;};
  $('pkmsvv-arena-hub-solo').onclick=()=>{o.hidden=true;G.PKMSVVArenaSolo?.open?.();};
  $('pkmsvv-arena-hub-champion').onclick=()=>{o.hidden=true;mode='story';region=nextStoryRegion();clearResult();updatePanel();};
  o.addEventListener('click',event=>{if(event.target===o)o.hidden=true;});
  return o;
 }
 function openArena(){
  if(!open())return false; // Retain existing story, Berry and chapter gates.
  panel().hidden=true;arenaHub().hidden=false;return true;
 }
 function panel(){
  let overlay=$('pkmsvv-champion-screen');if(overlay)return overlay;
  overlay=document.createElement('section');overlay.id='pkmsvv-champion-screen';
  overlay.className='pkmsvv-champion-overlay';overlay.hidden=true;ownLanguage(overlay);
  overlay.innerHTML='<div class="pkmsvv-champion-panel" role="dialog" aria-modal="true" aria-labelledby="pkmsvv-champion-title">'+
   '<div class="pkmsvv-champion-heading"><h2 id="pkmsvv-champion-title">🏆 Arena · Champion</h2><div class="pkmsvv-champion-heading-actions"><button class="btn ghost" id="pkmsvv-champion-close" type="button">×</button></div></div>'+
   '<div class="pkmsvv-crown-journey"><button id="pkmsvv-arena-mode-champion" type="button" class="btn gold">'+tr('👑 Hành Trình Vương Miện','👑 Crown Journey')+'</button></div><p id="pkmsvv-champion-info"></p><div id="pkmsvv-champion-regions" class="pkmsvv-champion-regions"></div>'+
   '<div class="pkmsvv-arena-mode-tabs"><button id="pkmsvv-champion-vs-ai" type="button" class="btn gold">'+tr('🤖 Đấu với AI · 16 người','🤖 Fight AI · 16 players')+'</button><button id="pkmsvv-champion-vs-human" type="button" class="btn">'+tr('🤝 Mời người chơi','🤝 Invite Player')+'</button><button id="pkmsvv-arena-mode-league" type="button" class="btn">'+tr('🏆 Giải Champion hậu truyện','🏆 Postgame Champion League')+'</button></div>'+
   '<div id="pkmsvv-champion-map-row" class="pkmsvv-champion-map-row" hidden><label for="pkmsvv-champion-map">Sân thi đấu</label><select id="pkmsvv-champion-map"></select><small>Chọn một sân đấu sau khi mở khóa hậu truyện.</small></div>'+ 
    '<div id="pkmsvv-champion-progress" class="pkmsvv-champion-progress"></div>'+'<div id="pkmsvv-champion-bracket" class="pkmsvv-champion-bracket"></div>'+'<div id="pkmsvv-champion-hall" class="pkmsvv-champion-hall"></div>'+'<div id="pkmsvv-champion-podium" class="pkmsvv-champion-podium" hidden></div>'+
   '<div class="pkmsvv-champion-actions"><button id="pkmsvv-champion-start" type="button" class="btn gold">'+tr('Bắt đầu giải đấu','Start Tournament')+'</button><button id="pkmsvv-champion-sky" type="button" class="btn gold" hidden>'+tr('🐉 Thách đấu Rayquaza','🐉 Challenge Rayquaza')+'</button>'+
   '<button id="pkmsvv-champion-rematch" type="button" class="btn gold" hidden>'+tr('Thách đấu lại Champion','Challenge Champion Again')+'</button>'+

   '<button id="pkmsvv-champion-ready" type="button" class="btn gold" hidden>'+tr('Sẵn sàng','Ready')+'</button></div></div>';
  document.body.append(overlay);
  $('pkmsvv-champion-close').onclick=()=>{overlay.hidden=true;clearResult();if(active)returnToMenu();};
  $('pkmsvv-champion-vs-ai').onclick=()=>{mode='story';clearResult();updatePanel();};
  $('pkmsvv-champion-vs-human').onclick=()=>{overlay.hidden=true;
   if(typeof window!=='undefined'&&window.PKMSVVCoop?.open)window.PKMSVVCoop.open('champion');
   else G.UI?.toast?.(tr('Mời bạn bằng PC Host hoặc Wi-Fi để đấu Champion.','Invite a friend over PC Host or Wi-Fi for Champion PvP.'));
  };
  $('pkmsvv-arena-mode-champion').onclick=()=>{mode='story';clearResult();updatePanel();};
   $('pkmsvv-arena-mode-league').onclick=()=>{if(!storyCompleted())return;mode='league';clearResult();updatePanel();};
   $('pkmsvv-champion-map').onchange=()=>{
    mapChoice=String($('pkmsvv-champion-map').value||'random');
    const hint=$('pkmsvv-champion-map-row')?.querySelector?.('small');
    if(hint)hint.textContent=mapChoice==='random'?
     tr('🎲 Chọn ngẫu nhiên trong 10 sân đã mở','🎲 Random arena among 10 unlocked'):
     '🏟️ '+mapEffect(REGION_THEMES[Number(mapChoice)||0]).name+' · '+
      arenaHint(mapEffect(REGION_THEMES[Number(mapChoice)||0]).hint);
   };
  $('pkmsvv-champion-start').onclick=()=>entryPick(()=>start());
  $('pkmsvv-champion-sky').onclick=()=>{if(storyCompleted()&&!G.DB?.save?.pkmsvvChapter10Done)entryPick(()=>startSky());};
  $('pkmsvv-champion-rematch').onclick=rematch;
  $('pkmsvv-champion-ready').onclick=()=>{if(active&&elapsed>=prepSeconds())nextDuel();};
  overlay.addEventListener('click',e=>{if(e.target===overlay&&!active){overlay.hidden=true;clearResult();}});
  return overlay;
 }
 function updatePanel(){
  const o=panel(),led=G.DB?.save?.arenas?.pkmChampion||{trophies:{},seals:{}};
  $('pkmsvv-champion-info').textContent=mode==='story'?tr(
   'Hành Trình Vương Miện: vòng đầu 5 phút; các vòng sau 2 phút. Miniboss ở phút 4 và 1 phút trước Chung kết. Cả 10 Champion chuyển pha Mega ở 50% HP: hồi đầy HP ×2, sát thương ×2, đánh nhanh hơn. Nếu thiếu sprite Mega sẽ có hào quang pha 2.',
   'Crown Journey: 5-minute opener, then 2-minute preparations. Mini-boss at minute 4 and one minute before the final. All 10 Champions switch to a Mega phase at 50% HP: full doubled HP and double damage. Missing Mega art uses a Phase-2 aura.'):
   tr('Giải Champion hậu truyện: 15 AI tinh nhuệ. Vòng đầu 5 phút, các vòng sau 2 phút; miniboss phút 4 và trước Chung kết 1 phút. Tranh Top 1!',
   'Post-game Champion League: 15 elite rivals. 5-minute opener, then 2-minute preparations; mini-boss at minute 4 and one minute before the final. Compete for Top 1!');
  $('pkmsvv-champion-info').textContent+=' '+(mode==='story'?tr('Điểm Arena: hạng 1/2/3 = 60/30/15; Ấn Chứng mới +140; đánh lại vùng đã hoàn thành 50/25/10.','Arena Points: ranks 1/2/3 = 60/30/15; new seal +140; cleared region replay 50/25/10.'):tr('Điểm Arena: hạng 1/2/3 = 80/40/20.','Arena Points: ranks 1/2/3 = 80/40/20.'));
  const leagueTab=$('pkmsvv-arena-mode-league');leagueTab.disabled=!storyCompleted();
  leagueTab.classList?.toggle?.('gold',mode==='league');
  $('pkmsvv-arena-mode-champion').classList?.toggle?.('gold',mode==='story');
  const mapRow=$('pkmsvv-champion-map-row');if(mapRow)mapRow.hidden=true; // select from the large region tiles, no dropdown
  const chooser=$('pkmsvv-champion-map');if(chooser&&mode==='league'){
   chooser.replaceChildren();
   for(const [v,label] of [['random',tr('🎲 Ngẫu nhiên','🎲 Random')],...REGIONS.map(([name],i)=>[String(i),displayRegion(name)+' · '+arenaHint(mapEffect(REGION_THEMES[i]).hint)])]){
    const option=document.createElement('option');option.value=v;option.textContent=label;option.selected=mapChoice===v;chooser.append(option);
   }
  }
  const regionBox=$('pkmsvv-champion-regions');
  regionBox.replaceChildren();regionBox.hidden=false;
  REGIONS.forEach(([name,dex,champion],i)=>{
   const b=document.createElement('button');b.type='button';b.className='pkmsvv-champion-region'+(region===i?' chosen':'');
   const completed=!!led.seals?.[name],unlocked=mode==='story'?regionUnlocked(i):completed;
   b.className+=' '+(completed?'is-cleared ':'')+(unlocked?'is-unlocked':'is-locked');
   b.classList?.toggle?.('chosen',mode==='story'?region===i:mapChoice===String(i));
   const title=document.createElement('strong');title.textContent=(completed?'✓ ':unlocked?'🏟️ ':'🔒 ')+displayRegion(name);
   const tier=Math.min(5,1+Math.floor(i/2));
   const difficulty=document.createElement('small');difficulty.className='pkmsvv-region-difficulty';
   difficulty.textContent=(i===9?tr('Rồng · Đa thế hệ','Dragon · Mixed Gen'):'Gen '+(i+1))+
    ' · '+tr('Độ khó ','Difficulty ')+tier+'/5';
   const rule=document.createElement('small');rule.textContent=arenaHint(mapEffect(REGION_THEMES[i]).hint);
   const status=document.createElement('span');status.className='pkmsvv-region-status';
   status.textContent=completed?tr('Đã hoàn thành','Completed'):unlocked?tr('Đang mở','Unlocked'):tr('Chưa mở','Locked');
   b.replaceChildren(title,difficulty,rule,status);
   b.disabled=active||!unlocked;
   b.title=displayRegion(name)+' · '+rule.textContent;
   b.onclick=()=>{if(mode==='league')mapChoice=String(i);else region=i;clearResult();updatePanel();};
   regionBox.append(b);
  });
  if(mode==='league'){
   const random=document.createElement('button');random.type='button';
   random.className='pkmsvv-champion-region pkmsvv-region-random'+(mapChoice==='random'?' chosen':'');
   random.textContent=tr('🎲 Ngẫu nhiên · chọn một sân đã mở','🎲 Random · choose an unlocked arena');
   random.disabled=active;
   random.onclick=()=>{mapChoice='random';clearResult();updatePanel();};
   regionBox.append(random);
  }
  const journey=$('pkmsvv-arena-mode-champion');
  if(journey){
   const finished=storyCompleted();
   journey.classList?.toggle?.('pkmsvv-crown-finished',finished);
   journey.disabled=finished&&!active;
   journey.textContent=finished?tr('✓ Hành Trình Vương Miện · Hoàn thành','✓ Crown Journey · Completed'):tr('👑 Hành Trình Vương Miện','👑 Crown Journey');
  }
  const progress=$('pkmsvv-champion-progress');
  progress.textContent=active?tr('Vòng ','Round ')+Math.min(round+1,4)+'/4 · '+(ROUNDS[round]||'')+
   (stage==='prep'?' · '+tr('Vào trận sau ','Battle in ')+clock(prepSeconds()-elapsed):
    opp?' · VS '+opp.name:''):
   tr('Đã có ','Collected ')+Object.values(led.seals||{}).filter(Boolean).length+'/10 '+
   tr('Ấn Chứng Vương Miện.','Crown Seals.');
  const bracketEl=$('pkmsvv-champion-bracket');
  if(bracketEl)bracketEl.textContent=active?bracket.map((p,i)=>
   (i%2===0?'\n':' VS ')+(p.id==='you'?'⭐ ':'')+p.name).join(''):
   tr('Đã lưu ','Recorded ')+(led.history?.length||0)+tr(' giải đấu.',' tournaments.');
  const hall=$('pkmsvv-champion-hall');
  if(hall){const past=(led.history||[]).slice(-5).reverse();
   hall.textContent=past.length?tr('Sảnh Danh Vọng: ','Hall of Fame: ')+
    past.map(x=>'🏆 '+displayRegion(x.region)+' · '+(G.DEX_BY?.[x.dex]?.name||'Pokémon')+
    ' · '+(x.wins||4)+tr(' trận thắng',' wins')).join(' | '):
    tr('Chưa có cúp Champion nào trong hồ sơ.','No recorded Champion titles yet.');
  }
  $('pkmsvv-champion-start').hidden=active;
  const regionName=REGIONS[region][0];
  const replayTitle=!active&&!!led.trophies?.[regionName]&&!led.seals?.[regionName];
  $('pkmsvv-champion-rematch').hidden=!replayTitle;
  $('pkmsvv-champion-rematch').textContent=tr('⚔️ Thách đấu lại Champion','⚔️ Rematch Champion');
  // Champion prep is mandatory; never expose a button that skips its timer.
  $('pkmsvv-champion-ready').hidden=true;
  $('pkmsvv-champion-ready').disabled=true;
  $('pkmsvv-champion-start').disabled=!G.PKMSVVStory?.arenaUnlocked?.()||(mode==='story'?!regionUnlocked(region):!storyCompleted());
  const sky=$('pkmsvv-champion-sky');
  if(sky){
   // The story replay lives in Ký Ức. Keep the playable Rayquaza encounter accessible until defeated.
   sky.hidden=!storyCompleted()||!!G.DB?.save?.pkmsvvChapter10Done||active;
   sky.disabled=active;
   sky.textContent=tr('🐉 Thách đấu Rayquaza','🐉 Challenge Rayquaza');
  }
  $('pkmsvv-champion-start').textContent=mode==='story'?tr('Bắt đầu Hành Trình Vương Miện','Start Crown Journey'):tr('Bắt đầu Giải Champion · AI','Start Champion League · AI');
  o.hidden=false;
 }
 function open(){
  menu();
  const save=G.DB?.save;
  if(!save?.pkmsvvChapter3Seen){
   G.UI?.toast?.(tr('🔒 Hoàn thành Chương 6 để mở Arena. Hãy tiếp tục cốt truyện theo thứ tự.','🔒 Complete Chapter 6 to unlock Arena. Continue the story in order.'),3800);
   return false;
  }
  if(!save.pkmsvvChapter5Seen){
   return !!G.PKMSVVStory?.chapter5?.(ok=>{if(ok)openArena();});
  }
  if(!G.PKMSVVStory?.allMultiplayerCompleted?.(save)&&
     !G.PKMSVVStory?.arenaUnlocked?.(save)){
   const missing=G.PKMSVVStory?.multiplayerProgress?.(save)?.missing||[];
   const names={coop:'Sống Sót',royale:'Sống Còn'};
   G.UI?.toast?.(tr('🔒 Arena mở sau Chương 6. Chương 5 cần hoàn thành Sống Sót và Sống Còn. Còn: ','🔒 Arena unlocks after Chapter 6. Chapter 5 requires Survival and Battle Royale. Missing: ')+
    missing.map(m=>names[m]||m).join(', '),3800);
   return false;
  }
  if(!save.pkmsvvChapter6Seen&&!save.pkmsvvBerryChapterDone){
   const used=G.PKMSVVBerry?.chapterProgress?.()||0;
   G.UI?.toast?.(tr('🍓 Hoàn thành Chương 6 để mở Arena: sử dụng 5 loại Berry ('+used+'/5).',
    '🍓 Complete Chapter 6 to unlock Arena: use five Berry types ('+used+'/5).'),3800);
   return false;
  }
  if(!save.pkmsvvChapter6Seen){
   return !!G.PKMSVVStory?.chapter6?.(ok=>{if(ok)openArena();});
  }
  if(!G.PKMSVVStory?.arenaUnlocked?.(save))return false;
  mode='story';region=nextStoryRegion(save);clearResult();updatePanel();return true;
 }
 function battleName(){
  const ch=REGIONS[region];
  const standIn=regionChampion(region);
  return tr('Champion ','Champion ')+displayRegion(ch[0])+' · '+standIn.name+
   (standIn.temporary?tr(' (tạm thời)',' (stand-in)'):'');
 }
 // Champion challengers arrive with REAL, separately targetable Support
 // Pokémon (not a floating decorative aura). Round 16: 1–2; later rounds:
 // two. These are hostile non-boss actors with 0 XP and modest offense.
 const SUPPORT_DEX=Object.freeze([172,173,174,360,440,447]);
 let opponentSupports=[];
 function clearOpponentSupports(){
  for(const it of opponentSupports){
   if(!it)continue;
   it.dead=true;it.hp=0;it.pkmsvvChampionSupportOwner=null;
  }
  opponentSupports=[];
 }
 function supportCount(at=round,random=rand){
  return at===0?(Number(random())<.5?1:2):2;
 }
 function spawnOpponentSupports(champion,pl,random=rand){
  clearOpponentSupports();
  if(!champion||!pl||!G.Enemy||!G.EnemyMgr?.add)return [];
  const pool=SUPPORT_DEX.filter(dex=>!!G.DEX_BY?.[dex]);
  if(!pool.length)return [];
  const count=Math.min(supportCount(round,random),pool.length);
  const available=pool.slice();
  for(let i=0;i<count;i++){
   const index=Math.min(available.length-1,Math.max(0,Math.floor(Math.max(0,Number(random())||0)*available.length)));
   const dex=available.splice(index,1)[0],source=G.DEX_BY[dex];
   const hp=Math.max(15,Math.round(Math.max(1,Number(pl.maxHp)||320)*.22));
   const def={dex,name:source?.name||'Support Pokémon',hp,
    spd:Math.max(50,Math.round((Number(pl.baseSpd)||112)*.90)),
    dmg:Math.max(.1,Math.round((Number(champion.dmg)||12)*.23*100)/100),
    xp:0,behavior:'chase',pkmsvvChampionSupport:true};
   const ally=new G.Enemy(def,champion.x+(i===0?-65:65),
    champion.y+64,{hp:1,spd:1,dmg:1},false);
   ally.maxHp=hp;ally.hp=hp;ally.dmg=def.dmg;ally.spd=def.spd;
   ally.boss=false;ally.isBoss=false;ally.xp=0;
   ally.pkmsvvChampionSupport=true;
   ally.pkmsvvChampionSupportOwner=champion;
   ally.pkmsvvSupportRole=dex===440?'heal':dex===173?'slow':
    dex===174?'sleep':dex===447?'physical':dex===360?'special':'attack';
   ally.pkmsvvSupportHealClock=0;
   G.EnemyMgr.add(ally);
   opponentSupports.push(ally);
  }
  champion.pkmsvvChampionSupports=opponentSupports.slice();
  return opponentSupports.slice();
 }
 function updateOpponentSupports(dt){
  if(!opponentSupports.length)return;
  // Support actors persist during the 1s final Mega transition, but cannot cast.
  if(stage==='mega-transition'&&target&&!target.dead)return;
  if(!target||target.dead||stage!=='fight'){
   clearOpponentSupports();return;
  }
  if(G.PKMSVVCombatTacticsQA?.updateArenaTeam?.(target,G.Game?.player,opponentSupports,dt))return;
  for(const it of opponentSupports){
   if(!it||it.dead||it.hp<=0||it.pkmsvvSupportRole!=='heal')continue;
   it.pkmsvvSupportHealClock+=Math.max(0,Number(dt)||0);
   if(it.pkmsvvSupportHealClock<12)continue;
   it.pkmsvvSupportHealClock-=12;
   if(target._pkmsvvMegaTransition||target.dead)continue;
   const restored=Math.max(1,Math.round((Number(target.maxHp)||1)*.035));
   target.hp=Math.min(target.maxHp,target.hp+restored);
   G.FX?.ring?.(target.x,target.y,12,45,'#70e9a3',.28,2);
  }
 }
 function spawn(){
  const pl=G.Game?.player;
  if(!pl||!G.Enemy||!G.EnemyMgr)return false;
  // The countdown can run native passive casts. Start the duel without
  // pre-seeded projectiles/fields, while preserving all learned skills and buffs.
  clearRoundEffects();
  const c=REGIONS[region];
  opp=nextOpponent();
  if(!opp)return false;
  const dex=G.DEX_BY?.[opp.dex]?opp.dex:25;
  const targetName=opp.pkmsvvMegaSprite?opp.name:(G.DEX_BY?.[dex]?.name||opp.name);
  // Same baseline HP and movement for both sides. Skill builds still matter.
  pl._arenaOriginal={mon:pl.mon,maxHp:pl.maxHp,baseAtk:pl.baseAtk,baseSpd:pl.baseSpd,
   atkMul:pl.atkMul,spdMul:pl.spdMul};
  // In the post-game Top 1 league all AI must match the player's real build,
  // instead of resetting the player's trained stats to the 320 HP Story baseline.
  const userBaseline={hp:Math.max(320,Number(pl.maxHp)||320),
   dmg:Math.max(12.4,12.4*Math.max(1,Number(pl.atkMul)||1)*Math.max(1,Number(pl.baseAtk)||1)/1.3),
   spd:Math.max(112,Number(pl.baseSpd)||112)};
  if(mode!=='league'&&!G.PKMSVVCombatTacticsQA?.arenaStats){
   pl.mon={...pl.mon,hp:320,pa:130,sa:130,atk:130,df:110,sd:110,spd:112};
   pl.maxHp=320;pl.hp=320;pl.baseAtk=1.3;pl.baseSpd=112;
   pl.atkMul=1;pl.spdMul=1;
  }else pl.hp=pl.maxHp;
  const aiTier=opp.tier==='elite'?'elite':opp.tier==='trained'?'trained':'novice';
  const playerStats={hp:Math.max(1,Number(pl.maxHp)||320),
   dmg:Math.max(.1,12.4*Math.max(.1,Number(pl.baseAtk)||1.3)/1.3*
    Math.max(.1,Number(pl.atkMul)||1)),
   spd:Math.max(1,(Number(pl.baseSpd)||112)*Math.max(.1,Number(pl.spdMul)||1))};
  // A separate seeded roll per stat; ALL stay inside the exact requested range.
  const ratios={hp:sampleRoundRatio(),dmg:sampleRoundRatio(),spd:sampleRoundRatio()};
  const level=Math.min(255,Math.max(1,Math.floor(Number(pl.level)||1)+10));
  const raw={dex,name:targetName,level,
   hp:Math.max(1,Math.round(playerStats.hp*ratios.hp)),
   spd:Math.max(1,Math.round(playerStats.spd*ratios.spd)),
   dmg:Math.round(playerStats.dmg*ratios.dmg*100)/100,
   xp:0,behavior:'champion',
   shotCd:Math.max(.7,1.85/ratios.dmg)};
  const adaptive=G.PKMSVVCombatTacticsQA?.arenaStats?.(pl,ratios,{mode:'champion',round});
  if(adaptive)Object.assign(raw,adaptive);
  // The full build is retained in postgame; do not additionally scale by
  // Region, AI tier or native boss difficulty outside the agreed range.
  const champion=new G.Enemy(raw,pl.x+Math.min(300,190+round*15),pl.y-35,
    {hp:1,spd:1,dmg:1},true);
  // Native boss constructor must not override the agreed player-relative stats.
  champion.maxHp=raw.hp;champion.hp=raw.hp;champion.dmg=raw.dmg;champion.spd=raw.spd;
  champion.pkmsvvArenaStatRatios=ratios;champion.pkmsvvArenaPlayerBaseline=playerStats;
  champion.level=level;champion.pkmsvvArenaLevel=level;
  // A ten-level tactical advantage grants quicker boss casts, while base
  // HP/damage/speed remain inside their exact agreed round percentages.
  champion.pkmsvvArenaSkillTempo=Math.max(.68,1-.04*round);
  // Add companions BEFORE the Champion so the boss remains the last added
  // entity, preserving current target selection and QA actor identity.
  spawnOpponentSupports(champion,pl);
  target=G.EnemyMgr.add(champion);

  // Duel opponents still use boss combat mechanics, but MUST draw like normal
  // player Pokémon rather than the enlarged boss species artwork.
  if(target&&G.Sprites){
   const visualDex=dex; // phase 1 always uses ordinary Pokémon artwork
   const visualScale=G.Sprites.playerScale?.(visualDex);
   if(Number.isFinite(visualScale)&&visualScale>0){
    target.scale=visualScale;
    if(G.Sprites.Animator)target.anim=new G.Sprites.Animator(visualDex,visualScale,!!target.shiny);
    target.r=G.Sprites.bodyRadius?.(visualDex,visualScale)??target.r;
    target.bodyH=G.Sprites.bodyHeight?.(visualDex,visualScale)??target.bodyH;
   }
  }
  if(target)applyMapEffect(pl,target);
  target.pkmsvvChampion=true;
  if(adaptive){target.pkmsvvArenaBuild=adaptive.profile;G.PKMSVVCombatTacticsQA?.arenaEquip?.(target,pl);}
  // Story and post-story Champion finals both transform at the half-HP boundary.
  target._pkmsvvChampionMegaEligible=round===3;
  target._pkmsvvMegaSprite=opp?.pkmsvvMegaSprite||null;
  target._pkmsvvMegaPhase2=false;
  target._pkmsvvMegaTransition=0;
  target.skillCd=Math.max(.45,1.4/ratios.dmg);
  if(target.ai&&Number.isFinite(target.ai.cd))
   target.ai.cd=Math.min(target.ai.cd,1.2);
  // AI difficulty comes from the measured round ratio and real Support
  // companions, not hidden 1.38× multipliers exceeding the stated limits.
  installChampionCombat(target);
  stage='fight';elapsed=0;lastSecond=-1;
  fightCue=.65;battleCountdown(tr('⚔ BẮT ĐẦU!','⚔ FIGHT!'),'start');panel().hidden=true;
  G.UI?.toast?.(tr('Arena · ','Arena · ')+(ROUNDS[round]||'')+' — '+opp.name+' · Lv.'+level,3000);
  return true;
 }
 function launch(championOnly=false){
  if(active||!G.PKMSVVStory?.arenaUnlocked?.()||G.Coop?.active)return false;
  if(mode==='story'&&!regionUnlocked(region)||mode==='league'&&!storyCompleted())return false;
  paid=false;round=0;elapsed=0;opp=null;target=null;semiLosers=[];lastPodium=null;farmBagTick=0;
  previousBiome=Number.isFinite(G.World?.biome)?G.World.biome:0;
  duelType=mode==='story'?REGION_THEMES[region]:(mapChoice==='random'?REGION_THEMES[Math.floor(rand()*REGION_THEMES.length)]:REGION_THEMES[Math.max(0,Math.min(9,Number(mapChoice)||0))]);
  bracket=makeBracket(); // Select Gen-native opponents AFTER choosing the arena map.
  active=true;stage='prep';
  startingOwnRun=true;
  try{G.Game.startRun(null);}finally{startingOwnRun=false;}
  // Champion and Sky use the same permanent Skill Awakening capacity as
  // Explore; changing Arena mode must never revert an unlocked team to 3.
  const fighter=G.Game?.player,skillSave=G.DB?.save;
  G.PKMSVVBigUpdateQA?.beginArenaEggProgress?.(fighter);
  const unlocked=Number(G.PKMSVVSkillTrack?.progress?.(skillSave,fighter?.kills)?.count);
  if(fighter&&Number.isFinite(unlocked)&&unlocked>=3&&unlocked<=8)
   fighter.maxMoves=Math.max(Number(fighter.maxMoves)||3,unlocked);
  const zoneType=mode==='league'?'normal':duelType;
  G.World?.setArena?.({tx:0,ty:0,r:22,type:zoneType});
  applyRegionBiome();
  const bar=$('pkmsvv-champion-hud')||document.createElement('div');
  bar.id='pkmsvv-champion-hud';bar.className='pkmsvv-champion-hud';
  document.body.append(bar);bar.hidden=false;
  beginPrep();return true;
 }

 // All Arena entry screens read the exact 1–6 Ready Team individual slots.
 // Never show the full owned collection or silently inject an unready partner.
 let pendingPick=null;
 function entryPick(next){
  if(active||pendingPick)return false;
  const save=G.DB?.save,ready=G.PKMSVVBoxHub?.arenaReady?.(save)||[];
  if(!save||!ready.length){
   G.UI?.toast?.(tr('Vào PokéBox và thêm Pokémon vào Đội hình 6 sẵn sàng trước khi vào Arena.',
     'Set up your PokéBox Ready Team of 6 before entering Arena.'),3100);
   return false;
  }
  const shell=document.createElement('div');shell.id='pkmsvv-champion-entry-pick';
  shell.setAttribute('translate','no');shell.setAttribute('role','dialog');
  shell.setAttribute('aria-modal','true');
  const box=document.createElement('div');box.className='pkmsvv-champion-entry-card';
  const heading=document.createElement('h2');
  heading.textContent=tr('⚔ Chọn 1 trong Đội hình 6 Pokémon sẵn sàng',
   '⚔ Choose 1 from PokéBox Ready Team of 6');
  const clock=document.createElement('strong');clock.id='pkmsvv-champion-entry-clock';clock.textContent='10s';
  const hint=document.createElement('p');hint.className='pkmsvv-arena-ready-hint';
  hint.textContent=tr('Đội hình đã thiết lập trong PokéBox · Không thay đổi sáu ô sẵn sàng.',
   'Your PokéBox Ready Team · These six slots will not change.');
  const list=document.createElement('div');list.className='pkmsvv-champion-entry-list pkmsvv-arena-ready-grid';
  const buttons=document.createElement('div');buttons.className='pkmsvv-champion-entry-actions';
  const ok=document.createElement('button');ok.type='button';ok.className='btn gold';ok.textContent=tr('✓ Xác nhận','✓ Confirm');
  const cancel=document.createElement('button');cancel.id='pkmsvv-champion-entry-cancel';cancel.type='button';cancel.className='btn ghost';cancel.textContent=tr('Hủy','Cancel');
  buttons.append(ok,cancel);box.append(heading,clock,hint,list,buttons);shell.append(box);document.body.append(shell);
  let selected=ready.find(x=>x.id===save.pkmsvvSelectedInstanceId)||
   ready.find(x=>x.dex===Number(save.partner)&&x.shiny===!!save.partnerShiny)||ready[0];
  let left=10,finished=false,timer=null;const oldFocus=document.activeElement;
  const paint=()=>{
   list.replaceChildren();
   for(const item of ready){
    const b=document.createElement('button');b.type='button';
    b.className='btn small pkmsvv-arena-ready-option'+(item.id===selected.id?' gold':'');
    b.dataset.readyId=item.id;b.dataset.dex=String(item.dex);
    b.setAttribute('aria-pressed',String(item.id===selected.id));
    b.textContent=(item.id===selected.id?'✓ ':'')+
     (G.DEX_BY?.[item.dex]?.name||('#'+item.dex))+(item.shiny?' ✨ Shiny':'');
    if(G.UI?.sprite){
     const sprite=document.createElement('canvas');sprite.width=56;sprite.height=56;
     sprite.className='pkmsvv-arena-ready-art';
     try{G.UI.sprite(sprite,item.dex,{shiny:item.shiny});b.append(sprite);}
     catch(_){}
    }
    b.onclick=()=>{selected=item;paint();};
    list.append(b);
   }
  };
  const close=shouldStart=>{
   if(finished)return;
   finished=true;pendingPick=null;clearInterval(timer);shell.remove();oldFocus?.focus?.();
   if(!shouldStart)return;
   // Revalidate after 10 seconds: a separate PokéBox window or a save
   // restore could have changed the slots while this picker was open.
   const permitted=G.PKMSVVBoxHub?.arenaReady?.(save)||[];
   const choice=permitted.find(x=>x.id===selected.id);
   if(!choice){
    G.UI?.toast?.(tr('Đội hình PokéBox đã thay đổi, hãy chọn lại.',
     'Your PokéBox Ready Team changed. Please select again.'),2500);
    return;
   }
   const oldDex=save.partner,oldShiny=save.partnerShiny;
   const oldId=save.pkmsvvSelectedInstanceId;
   try{
    if(G.PKMSVVBoxHub?.valid?.(save)){
     if(choice.id!==oldId&&!G.PKMSVVBoxHub?.safeSelect?.(choice.id))
      throw Error('Cannot select Ready Team instance');
    }else if(choice.dex!==Number(oldDex)||choice.shiny!==!!oldShiny){
     save.partner=choice.dex;save.partnerShiny=choice.shiny;
     if(G.DB.commit?.(true)===false)throw Error('Cannot save legacy Ready Team selection');
    }
   }catch(error){
    save.partner=oldDex;save.partnerShiny=oldShiny;
    if(oldId===undefined)delete save.pkmsvvSelectedInstanceId;else save.pkmsvvSelectedInstanceId=oldId;
    G.UI?.toast?.(tr('Không lưu được Pokémon đã chọn, giữ lựa chọn cũ.',
     'Could not save selection; previous Pokémon retained.'),2400);
    return;
   }
   next();
  };
  ok.onclick=()=>close(true);cancel.onclick=()=>close(false);
  paint();
  G.PKMSVVModalNavQA?.first?.(shell);
  timer=setInterval(()=>{left--;clock.textContent=Math.max(0,left)+'s';if(left<=0)close(true);},1000);
  pendingPick={cancel:()=>close(false)};
  return true;
 }
 function start(){
  const save=G.DB?.save;
  if(mode==='story'&&save?.pkmsvvChapter6Seen&&!save.pkmsvvChapter8IntroSeen&&
     typeof G.PKMSVVStory?.chapter8==='function'){
   panel().hidden=true;
   return G.PKMSVVStory.chapter8(ok=>{if(ok){open();launch(false);}});
  }
  return launch(false);
 }
 // Defeating Rayquaza is a genuine solo encounter, never a free cutscene.
 function startSky(){
  const save=G.DB?.save;
  if(active||!G.PKMSVVStory?.tenChampionCompleted?.(save)||save.pkmsvvChapter10Done||G.Coop?.active)return false;
  if(!G.Game?.startRun||!G.Enemy||!G.EnemyMgr?.add)return false;
  active=true;stage='sky';paid=false;target=null;opp=null;elapsed=0;
  startingOwnRun=true;
  try{G.Game.startRun(null);}finally{startingOwnRun=false;}
  // Champion and Sky use the same permanent Skill Awakening capacity as
  // Explore; changing Arena mode must never revert an unlocked team to 3.
  const fighter=G.Game?.player,skillSave=G.DB?.save;
  G.PKMSVVBigUpdateQA?.beginArenaEggProgress?.(fighter);
  const unlocked=Number(G.PKMSVVSkillTrack?.progress?.(skillSave,fighter?.kills)?.count);
  if(fighter&&Number.isFinite(unlocked)&&unlocked>=3&&unlocked<=8)
   fighter.maxMoves=Math.max(Number(fighter.maxMoves)||3,unlocked);
  const hero=G.Game?.player;
  if(!hero){active=false;stage='idle';return false;}
  G.World?.setArena?.({tx:0,ty:0,r:25,type:'dragon'});
  if(G.Tiles?.arenaBiome)G.World?.setBiome?.(G.Tiles.arenaBiome('dragon'),true);
  hero.x=0;hero.y=110;hero.invuln=Math.max(3,hero.invuln||0);
  G.EnemyMgr?.clear?.();G.Pickups?.clear?.();G.Projectiles?.clear?.();G.Hazards?.clear?.();
  const dex=384,raw={dex,name:'Rayquaza',hp:4200,spd:90,dmg:28,xp:0,
   behavior:'champion',shotCd:1.55};
  target=G.EnemyMgr.add(new G.Enemy(raw,hero.x+225,hero.y-115,{hp:1,spd:1,dmg:1},true));
  if(!target){returnToMenu();return false;}
  target.pkmsvvChampion=true;target._pkmsvvSkyBoss=true;target._pkmsvvMegaPhase2=false;target._pkmsvvMegaTransition=0;target.skillCd=1.35;
  installChampionCombat(target);
  const art=G.Sprites?.playerScale?.(dex);
  if(art>0&&G.Sprites?.Animator){
   target.scale=art;target.anim=new G.Sprites.Animator(dex,art,false);
   target.r=G.Sprites.bodyRadius?.(dex,art)??target.r;
  }
  panel().hidden=true;
  const bar=$('pkmsvv-champion-hud');if(bar){bar.hidden=false;bar.textContent='🐉 SKY · RAYQUAZA';}
  G.UI?.toast?.(tr('🐉 Chương 10: Đánh bại Rayquaza trên bầu trời!',
    '🐉 Chapter 10: Defeat Rayquaza in the Sky!'),3500);
  return true;
 }
 // The real second phase starts at <=50% HP, restores a full doubled health pool
 // and doubles combat attributes. Only verified sprite sheets are used for Mega art.
 // First-phase 50% HP barrier is inviolable, even on overkill.
 function canMegaTransition(enemy){
  return !!(enemy&&!enemy._pkmsvvMegaPhase2&&!enemy._pkmsvvMegaTransition&&
   (enemy._pkmsvvSkyBoss===true||enemy._pkmsvvChampionMegaEligible===true));
 }
 function beginMegaTransition(enemy){
  if(!active||!canMegaTransition(enemy))return false;
  const half=Math.max(1,Number(enemy.maxHp)||1)*.5;
  if(enemy.hp>half&&!enemy.dead)return false;
  enemy.hp=half;enemy.dead=false;
  enemy._pkmsvvMegaTransition=MEGA_TRANSITION_SECONDS;
  transitionClock=MEGA_TRANSITION_SECONDS;transitionOrigin=stage;
  stage='mega-transition';
  const pl=G.Game?.player;
  G.PKMSVVCombatTacticsQA?.arenaSkillInterrupt?.(enemy,pl);
  if(enemy.pkmsvvChampion&&!enemy._pkmsvvSkyBoss){
   // Cancel even an original native cast; it cannot resume after the form swap.
   if(enemy.ai){enemy.ai.cast=null;enemy.ai.cd=Math.max(.85,Number(enemy.ai.cd)||0);}
   G.PKMSVVCombatTacticsQA?.arenaTeamTransition?.(enemy,opponentSupports);
  }
  if(pl)pl.invuln=Math.max(Number(pl.invuln)||0,MEGA_TRANSITION_SECONDS+.2);
  G.Projectiles?.clear?.();G.Hazards?.clear?.();
  battleCountdown(tr('⚡ TIẾN HÓA MEGA!','⚡ MEGA EVOLUTION!'),'mega');
  G.FX?.burst?.(enemy.x||0,enemy.y||0,'#dfb4ff',35,155);
  return true;
 }
 function megaPhase(targetEnemy){
  if(!targetEnemy||targetEnemy._pkmsvvMegaPhase2)return false;
  const sky=targetEnemy._pkmsvvSkyBoss===true;
  if(!sky&&!targetEnemy._pkmsvvChampionMegaEligible)return false;
  const half=Math.max(1,Number(targetEnemy.maxHp)||1)*.5;
  if(targetEnemy.hp>half&&!targetEnemy.dead)return false;
  targetEnemy._pkmsvvMegaPhase2=true;targetEnemy.dead=false;
  const previousHp=Math.max(1,Number(targetEnemy.maxHp)||1);
  targetEnemy.maxHp=previousHp*2;targetEnemy.hp=targetEnemy.maxHp;
  // Preserve double offensive power while limiting movement speed so the
  // attacks remain avoidable on Android touchscreen (actual cadence uses ai.cd).
  for(const key of ['dmg','atk','pa','sa','baseAtk'])
   if(Number.isFinite(targetEnemy[key]))targetEnemy[key]*=2;
  const speedBoost=sky?1.25:Math.min(1.32,1.16+selectedRegion()*.018);
  for(const key of ['spd','baseSpd'])
   if(Number.isFinite(targetEnemy[key]))targetEnemy[key]*=speedBoost;
  if(Number.isFinite(targetEnemy.shotCd))targetEnemy.shotCd=Math.max(.5,targetEnemy.shotCd*.75);
  if(Number.isFinite(targetEnemy.skillCd))targetEnemy.skillCd=Math.max(.5,targetEnemy.skillCd*.75);
  if(targetEnemy.ai){
   targetEnemy.ai.fury=true;
   targetEnemy.ai.cd=Math.min(targetEnemy.ai.cd,1.05);
  }
  // Full second-phase battle time rather than an immediate 1st-phase timeout.
  elapsed=0;lastSecond=-1;
  const catalog=G.PKMSVV_MEGA_CATALOG||[];
  const form=sky?catalog.find(x=>x.key==='rayquazamega'&&x.artReady):null;
  const sprite=sky?form?.spriteId:targetEnemy._pkmsvvMegaSprite;
  if(sprite&&G.SPRITE_META?.[sprite]?.a?.Idle&&G.Sprites?.Animator){
   const sc=G.Sprites.playerScale?.(sprite)||targetEnemy.scale||1;
   targetEnemy.anim=new G.Sprites.Animator(sprite,sc,!!targetEnemy.shiny);
   targetEnemy.scale=sc;targetEnemy.r=G.Sprites.bodyRadius?.(sprite,sc)||targetEnemy.r;
   targetEnemy.bodyH=G.Sprites.bodyHeight?.(sprite,sc)||targetEnemy.bodyH;
  }
  G.FX?.burst?.(targetEnemy.x||0,targetEnemy.y||0,'#c282ff',65,210);
  G.UI?.toast?.(tr('⚡ '+(sky?'Rayquaza':'Champion')+' vào PHA MEGA! Hồi đầy HP ×2, sát thương ×2; tốc độ vẫn có thể né!',
   '⚡ '+(sky?'Rayquaza':'Champion')+' enters MEGA PHASE! Full doubled HP and double damage, dodgeable speed!'),4200);
  return true;
 }
 function finishSky(victory){
  if(!active||stage!=='sky')return;
  G.PKMSVVBigUpdateQA?.finishArenaEggProgress?.(G.Game?.player);
  const save=G.DB?.save;
  let points=0;
  if(victory&&save&&!save.pkmsvvRayquazaDefeated){
   if(G.PKMSVVMegaGacha?.grantSky)points=G.PKMSVVMegaGacha.grantSky(save);
   else{save.pkmsvvRayquazaDefeated=true;G.DB.commit(true);}
  }
  returnToMenu();updatePanel();
  if(points)G.UI?.toast?.('✦ +'+points+' '+tr('Điểm Arena','Arena Points'));
  if(victory&&save?.pkmsvvRayquazaDefeated){
   panel().hidden=true;G.PKMSVVStory?.chapter10?.(()=>G.Flow?.goMenu?.());
  }else G.UI?.toast?.(tr('Rayquaza vẫn chờ ngươi thách đấu lại.',
   'Rayquaza awaits your rematch.'),3200);
 }
 // Champion combat hooks are placed on the live Enemy actor. The upstream
 // manager removes dead enemies and pays loot BEFORE its update() returns.
 // Intercept fatal hits in die() to avoid a detached/missing Mega boss.
 function installChampionCombat(enemy){
  if(!enemy||enemy._pkmsvvChampionCombatInstalled)return;
  enemy._pkmsvvChampionCombatInstalled=true;
  if(typeof enemy.die==='function'){
   const original=enemy.die;
   enemy.die=function(...args){
    if(beginMegaTransition(this))return;
    return original.apply(this,args);
   };
  }
  if(typeof enemy.hurt==='function'){
   const original=enemy.hurt;
   enemy.hurt=function(...args){
    if(this._pkmsvvMegaTransition>0)return;
    const out=original.apply(this,args);
    if(!this.dead)beginMegaTransition(this);
    return out;
   };
  }
  if(typeof enemy.update==='function'){
   const original=enemy.update;
   enemy.update=function(...args){
    if(this._pkmsvvMegaTransition>0)return; // 1s: no attacks, no movement.
    return original.apply(this,args);
   };
  }
  // Enemy.bossEnd controls REAL boss attack cadence; shotCd is not used here.
  if(typeof enemy.bossEnd==='function'){
   const original=enemy.bossEnd;
   enemy.bossEnd=function(...args){
    const out=original.apply(this,args);
    const prof=REGION_BALANCE[selectedRegion()]||REGION_BALANCE[0];
    if(this.ai&&Number.isFinite(this.ai.cd)){
     const final=round===3||this._pkmsvvSkyBoss===true;
     const k=prof.tempo*(final?.90:1)*(this._pkmsvvMegaPhase2?.80:1);
     this.ai.cd=Math.max(.65,this.ai.cd*k);
    }
    return out;
   };
  }
  if(typeof enemy.bossInit==='function'){
   const original=enemy.bossInit;
   enemy.bossInit=function(...args){
    const out=original.apply(this,args);
    if(this._pkmsvvMegaPhase2&&this.ai)this.ai.fury=true;
    return out;
   };
  }
  // Distinctive phase-2 glow if an authentic Mega battle sprite is unavailable.
  if(typeof enemy.draw==='function'){
   const original=enemy.draw;
   enemy.draw=function(ctx,...args){
    if(this._pkmsvvMegaPhase2&&ctx?.save&&ctx?.beginPath&&ctx?.ellipse){
     ctx.save();ctx.globalAlpha=.42;ctx.strokeStyle='#ce8dff';ctx.lineWidth=2.5;
     ctx.beginPath();ctx.ellipse(this.x,this.y-(this.bodyH||35)*.36,
      Math.max(20,(this.r||15)*1.65),Math.max(22,(this.bodyH||35)*.78),0,0,Math.PI*2);
     ctx.stroke();ctx.restore();
    }
    return original.call(this,ctx,...args);
   };
  }
 }
 // Previous Champion rematch is superseded by the four-round title.
 function rematch(){return false;}
 function restoreStats(){
  const p=G.Game?.player,old=p?._arenaOriginal;
  if(!old)return;
  p.mon=old.mon;p.maxHp=old.maxHp;p.hp=Math.max(1,p.maxHp);
  p.baseAtk=old.baseAtk;p.baseSpd=old.baseSpd;
  p.atkMul=old.atkMul;p.spdMul=old.spdMul;
  delete p._arenaOriginal;
 }
 function clearRoundEffects(){
  G.Projectiles?.clear?.();G.Hazards?.clear?.();G.Combat?.clearFields?.();
 }
 function beginPrep(){
  clearOpponentSupports(); // No hostile followers carry across bracket rounds.
  clearRoundEffects(); // Neither old hostile shots nor player fields leak into prep.
  hideBattleCountdown();fightCue=0;
  restoreStats();
  stage='prep';elapsed=0;lastSecond=-1;prepBossStage=0;previewSeen=false;warnSeen=false;opp=null;target=null;
  G.World?.setArena?.(null); // Open farming terrain, same Region biome.
  applyRegionBiome();
  panel().hidden=true;
  // Previous builds created a floating skip button. Suppress it in timed Champion.
  const ready=$('pkmsvv-arena-ready-float');if(ready){ready.hidden=true;ready.disabled=true;}
  const preview=$('pkmsvv-champion-preview');if(preview)preview.hidden=true;
  const message=round===0?
   tr('5 phút chuẩn bị, miniboss tiến hóa ở phút 4; xem đối thủ phút cuối.','5-minute prep, evolution mini-boss at minute 4; preview final minute.'):
   round===3?tr('2 phút chuẩn bị · miniboss tiến hóa trước Chung kết 1 phút.','2-minute prep · evolution mini-boss one minute before the final.'):
   tr('2 phút chuẩn bị, xem đối thủ trong 30 giây cuối.','2-minute prep, preview in final 30 seconds.');
  G.UI?.toast?.(message+tr(' Quái ×2 · EXP ×2.',' 2x mobs · 2x EXP.'),2800);
 }
 function revealUpcoming(){
  if(previewSeen||stage!=='prep')return;
  previewSeen=true;
  // Reveal opponent via UI only. Remain on ordinary world terrain until the fight.
  const opponent=nextOpponent();if(!opponent)return;
  let box=$('pkmsvv-champion-preview');
  if(!box){box=document.createElement('div');box.id='pkmsvv-champion-preview';
   box.className='pkmsvv-champion-preview';document.body.append(box);}
  box.replaceChildren();
  const portrait=G.UI?.spriteCanvas?.(opponent.pkmsvvMegaSprite||opponent.dex,52,52,{scale:2,lively:true});
  if(portrait)box.append(portrait);
  const name=document.createElement('span');name.textContent='🏆 '+(ROUNDS[round]||'')+' · '+opponent.name;
  box.append(name);box.hidden=false;
  G.UI?.toast?.(tr('Đối thủ xuất hiện: ','Opponent revealed: ')+opponent.name+' · '+clock(prepSeconds()-elapsed),3000);
 }
 // Real boss kills grant ordinary evolution shards, never a free reward.
 function spawnPrepBoss(){
  if(!active||stage!=='prep'||![0,3].includes(round))return false;
  const pl=G.Game?.player,defs=G.Enemies?.BOSSES;
  if(!pl||!Array.isArray(defs)||!defs.length||!G.Enemy||!G.EnemyMgr?.add)return false;
  const wave=round===3?2:1,source=defs[Math.min(wave-1,defs.length-1)];
  if(!source)return false;
  const pool=farmSpecies(),dex=pool.length?pool[(region+wave*3)%pool.length]:Number(source.dex);
  const def=Number.isInteger(dex)&&G.DEX_BY?.[dex]?
   {...source,dex,name:G.DEX_BY[dex].name||'Pokémon '+dex}:source;
  const balance=farmProfile();
  const boss=new G.Enemy(def,pl.x+(wave===1?210:-210),pl.y-130,
   G.Enemies.bossScale?.(elapsed)||{hp:1,dmg:1,spd:1},true);
  boss._pkmsvvChampionPrepBoss=wave;
  boss.hp=boss.maxHp=Math.round(Math.max(boss.maxHp||1,wave===1?450:850)*balance.hp);
  if(Number.isFinite(boss.dmg))boss.dmg*=balance.dmg;
  if(Number.isFinite(boss.spd))boss.spd*=balance.spd;
  G.EnemyMgr.add(boss);
  G.Spawner?.say?.('🏆 '+tr('MINIBOSS TIẾN HÓA','EVOLUTION MINI-BOSS')+' '+wave+'/2',3);
  return true;
 }
 function settle(rank,cup=false){
  if(paid)return;
  paid=true;
  const save=G.DB?.save;if(!save)return;
  const book=ledger(save);const name=REGIONS[region][0];
  const tickets=rank===1?10:rank===2?6:rank===3?3:0;
  if(mode==='league'){
   const points=G.PKMSVVMegaGacha?.grantTournament?.(save,'League',rank,false)||0;
   if(points)G.UI?.toast?.('✦ +'+points+' Điểm Arena · Giải Champion');
   G.DB.commit(true);return;
  }
  if(book.seals[name]===true){ // Replay earns only Arena Points; no duplicate story rewards or seals.
   const points=G.PKMSVVMegaGacha?.grantTournament?.(save,name,rank,false,true)||0;
   if(points){G.DB.commit(true);G.UI?.toast?.('✦ +'+points+' '+tr('Điểm Arena','Arena Points'));}return;
  }
  // One actual tournament finish, no grant for lobby/start/abandon.
  const arenaEarned=G.PKMSVVMegaGacha?.grantTournament?.(
   save,name,rank,!book.trophies[name])||0;
  if(arenaEarned)G.UI?.toast?.('✦ +'+arenaEarned+' Điểm Arena');
  // Rewards are paid once per successful rank per region. No infinite refresh farming.
  if(!book.rewards[name]||book.rewards[name].rank>rank){
   const old=book.rewards[name]?.tickets||0;
   const delta=Math.max(0,tickets-old);
   save.tickets=save.tickets||{t1:0,t10:0};
   save.tickets.t1=(Number(save.tickets.t1)||0)+delta;
   save.coins=(Number(save.coins)||0)+(rank===1?500:rank===2?350:rank===3?200:120);
   book.rewards[name]={rank,tickets};
  }
  if(cup)book.trophies[name]=true;
  G.DB.commit(true);
 }
 function claimSeal(){
  if(mode!=='story')return; // Only Crown Journey can mint one-time regional seals.
  const save=G.DB?.save,book=ledger(save);if(!book)return;
  const name=REGIONS[region][0];
  if(!book.trophies[name])return; // never grant seal without an earned cup
  if(book.seals[name])return; // one Champion payout per region, forever
  const first=Object.values(book.seals).every(v=>v!==true);
  book.seals[name]=true;
  const arenaEarned=G.PKMSVVMegaGacha?.grantChampion?.(save,name)||0;
  if(arenaEarned)G.UI?.toast?.('👑 +'+arenaEarned+' '+tr('Điểm Arena','Arena Points')+' · Champion '+name);
  G.DB.commit(true);
  G.PKMSVVStory?.onChampionSeal?.();
  if(G.PKMSVVStory?.tenChampionCompleted?.(save))
   G.UI?.toast?.(tr('🐉 Đã có đủ 10 Ấn Chứng! Trận Rayquaza ở Chương 10 đã mở.','🐉 Ten Crown Seals earned! Chapter 10 Rayquaza awaits.'),4000);
 }
 // Session owns only its own startRun. A new Berry/Co-op/Solo run,
 // quit or external menu action MUST invalidate every Arena timer/actor.
 function cancelSession(){
  G.PKMSVVBigUpdateQA?.cancelArenaEggProgress?.(G.Game?.player);
  clearOpponentSupports();
  if(!active)return false;
  clearRoundEffects();
  if(target&&!target.dead)G.PKMSVVCombatTacticsQA?.arenaPowerStop?.(target);
  restoreStats();
  active=false;stage='idle';elapsed=0;lastSecond=-1;round=0;
  target=null;opp=null;transitionClock=0;fightCue=0;paid=false;
  G.World?.setArena?.(null);
  if(previousBiome!==null)G.World?.setBiome?.(previousBiome,true);
  previousBiome=null;
  hideBattleCountdown();
  for(const id of ['pkmsvv-champion-hud','pkmsvv-champion-preview',
   'pkmsvv-arena-ready-float']){
   const el=$(id);if(el)el.hidden=true;
  }
  const screen=$('pkmsvv-champion-screen');if(screen)screen.hidden=true;
  return true;
 }
 function returnToMenu(){
  cancelSession();
  if(G.Game?.state!=='ui')G.Game?.toUI?.();
  G.Flow?.goMenu?.();
 }
 function done(reason,rank){
  if(!active)return;
  G.PKMSVVBigUpdateQA?.finishArenaEggProgress?.(G.Game?.player);
  if(rank===2&&!lastPodium&&opp){
   lastPodium=[opp,{id:'you',name:tr('Bạn','You'),dex:G.DB?.save?.partner||25},
    semiLosers.length===2?aiWinner(semiLosers[0],semiLosers[1]):semiLosers[0]].filter(Boolean);
  }
  if(rank)settle(rank,rank===1);
  if(reason==='seal'&&mode==='story'){
   const book=ledger(G.DB?.save);
   if(book){book.history.push({region:REGIONS[region][0],dex:G.DB.save.partner,
    wins:4,rank:1,at:new Date().toISOString(),
    podium:lastPodium?.map(p=>({dex:p.dex,name:p.name}))||[]});
    if(book.history.length>75)book.history.shift();G.DB.commit(true);}
  }
  const label=reason==='seal'?(mode==='league'?tr('Hoàn thành Giải Champion!','Champion League complete!'):tr('Đăng quang Champion! Ấn Chứng đã lưu nếu lần đầu thắng.','Champion crowned! First-time Crown Seal recorded.')):
   reason==='title-loss'?tr('Thua Champion, nhưng vẫn giữ cúp vô địch.','Champion defeated you, but your cup is safe.'):
   tr('Kết thúc giải. Hạng ','Tournament over. Rank ')+rank;
  returnToMenu();
  updatePanel();
  $('pkmsvv-champion-progress').textContent=label;
  if(lastPodium)renderPodium(lastPodium);
  if(reason==='seal'&&mode==='story'&&G.DB?.save?.pkmsvvChapter8Pending&&
     !G.DB.save.pkmsvvChapter8IntroSeen){
   panel().hidden=true;G.PKMSVVStory?.chapter8?.(()=>G.Flow?.goMenu?.());
  }
 }
 function nextDuel(bypassBerry=false){
  if(!active||(stage!=='prep'&&stage!=='berry'))return false;
  if(!bypassBerry&&G.PKMSVVBerry?.offer){
   stage='berry';
   G.PKMSVVBerry.offer({mode:'pvp',onDone:()=>{
    if(active&&stage==='berry'){stage='prep';nextDuel(true);}
   }});
   return true;
  }
  G.EnemyMgr?.clear?.();G.Pickups?.clear?.();clearRoundEffects();
  const surfaceType=mode==='league'?'normal':duelType;
  G.World?.setArena?.({tx:0,ty:0,r:20,type:surfaceType});
  applyRegionBiome();
  const pl=G.Game?.player;if(pl){pl.x=0;pl.y=100;pl.invuln=2;}
  const ready=$('pkmsvv-arena-ready-float');if(ready)ready.hidden=true;
  const preview=$('pkmsvv-champion-preview');if(preview)preview.hidden=true;
  stage='countdown';elapsed=0;lastSecond=-1;
  battleCountdown('3');return true;
 }
 function update(dt){
  if(!active||G.Game?.state!=='playing')return;
  const pl=G.Game.player;
  if(!pl)return;
  G.PKMSVVBigUpdateQA?.beginArenaEggProgress?.(pl);
  if(stage==='mega-transition'){
   transitionClock=Math.max(0,transitionClock-Math.max(0,Number(dt)||0));
   if(transitionClock<=0){
    const enemy=target;
    if(enemy)enemy._pkmsvvMegaTransition=0;
    stage=transitionOrigin;hideBattleCountdown();
    if(enemy)megaPhase(enemy);
   }
   return; // 1s transform is excluded from timed duel.
  }
  if(pl.dead&&stage==='sky'){finishSky(false);return;}
  if(stage==='sky'&&target&&beginMegaTransition(target))return;
  if(stage==='sky'&&target?.dead){finishSky(true);return;}
  if(pl.dead){
   if(round===2){futureBracket(false);round=4;pl.dead=false;pl.hp=Math.max(1,pl.maxHp);beginPrep();return;}
   done('lost',round===0?9:round===1?5:round===4?4:2);return;
  }
  elapsed+=Math.max(0,dt);
  const second=Math.floor(elapsed);
  if(lastSecond!==second){
   lastSecond=second;
   const bar=$('pkmsvv-champion-hud');
   if(bar&&stage==='sky')bar.textContent='🐉 SKY · RAYQUAZA · '+clock(elapsed);
   else if(bar)bar.textContent='🏆 '+(mode==='league'?mapEffect().name:displayRegion(REGIONS[region][0]))+' · '+(ROUNDS[round]||'')+
    (stage==='fight'?(target?._pkmsvvMegaPhase2?' ⚡ MEGA':'')+' · '+clock((round===3?CHAMPION_PHASE_SECONDS:FIGHT_SECONDS)-elapsed):' · '+tr('Vào trận sau ','Battle in ')+clock(prepSeconds()-elapsed));
   if(stage==='prep'){
    const label=$('pkmsvv-champion-progress');
    if(label)label.textContent=tr('Chuẩn bị trận tiếp theo: ','Next round in ')+
     clock(prepSeconds()-elapsed)+' · '+(ROUNDS[round]||'');
   }
  }
  if(stage==='sky')return;
  if(stage==='countdown'){
   if(elapsed>=DUEL_COUNTDOWN){hideBattleCountdown();spawn();}
   else battleCountdown(String(Math.max(1,Math.ceil(DUEL_COUNTDOWN-elapsed))));
   return;
  }
  if(stage==='prep'){
   const milestones=farmBossTimes();
   while(prepBossStage<milestones.length&&elapsed>=milestones[prepBossStage]){
    if(!spawnPrepBoss())break;
    prepBossStage++;
   }
   const remaining=prepSeconds()-elapsed;
   if(!previewSeen&&remaining<=previewSeconds())revealUpcoming();
   if(!warnSeen&&remaining<=WARN_SECONDS&&remaining>0){
    warnSeen=true;
    G.UI?.toast?.(tr('⚔️ 15 giây nữa vào trận!','⚔️ Battle starts in 15 seconds!'),2200);
   }
   if(elapsed>=prepSeconds())nextDuel();
   return;
  }
  if(stage!=='fight')return;
  if(fightCue>0){
   fightCue=Math.max(0,fightCue-Math.max(0,Number(dt)||0));
   if(!fightCue)hideBattleCountdown();
  }
  if(target&&beginMegaTransition(target))return;
  if(target?.dead){
   target=null;
   if(round===4){
    const title=aiWinner(bracket[0],bracket[1]);
    lastPodium=[title,bracket.find(p=>p!==title),
      {id:'you',name:tr('Bạn','You'),dex:G.DB?.save?.partner||25}].filter(Boolean);
    done('third',3);return;}
   if(round===3){
    lastPodium=[bracket.find(x=>x.id==='you'),bracket.find(x=>x.id!=='you'),
     semiLosers.length===2?aiWinner(semiLosers[0],semiLosers[1]):semiLosers[0]].filter(Boolean);
    settle(1,true);claimSeal();
    G.FX?.burst?.(pl.x,pl.y,'#ffe49c',55,250);
    done('seal',0);return;
   }
   futureBracket(true);round++;beginPrep();return;
  }
  if(elapsed>=(round===3?CHAMPION_PHASE_SECONDS:FIGHT_SECONDS)){
    // Finalists must survive and defeat both HP phases; no synthetic timeout kill.
    if(round===3){done('timeout',2);return;}
   if(pl.hp/Math.max(1,pl.maxHp)>(target?.hp||0)/Math.max(1,target?.maxHp||1)){
    target.dead=true;update(0);
   }else if(round===2){futureBracket(false);round=4;beginPrep();}
   else done('timeout',round===0?9:round===1?5:round===4?4:2);
  }
 }
 function renderPodium(podium){
  const box=$('pkmsvv-champion-podium');if(!box)return;
  box.hidden=false;box.replaceChildren();
  ['🥇','🥈','🥉'].forEach((symbol,i)=>{
   const p=podium[i];if(!p)return;
   const step=document.createElement('div');step.className='pkmsvv-champion-podium-place place-'+i;
   const art=G.UI?.spriteCanvas?.(p.dex,92,92,{scale:2,lively:true,hero:true});
   if(art)step.append(art);
   const name=document.createElement('strong');name.textContent=symbol+' '+p.name;
   step.append(name);box.append(step);
  });box.classList?.add?.('celebrate');
 }
 function exit(){clearResult();if(active){returnToMenu();}const o=$('pkmsvv-champion-screen');if(o)o.hidden=true;}
 // Patch the live runtime rather than source js/game.js: Web/iOS and LAN builds
 // subsequently apply their own exact-code game patches. Wrappers compose safely.
 function guardUpdate(object,key,fn){
  const previous=object?.[key];if(typeof previous!=='function')return;
  object[key]=function(...args){return fn.call(this,previous,args);};
 }
 guardUpdate(G.Spawner,'update',function(original,args){
  if(!active)return original.apply(this,args);
  if(stage==='prep'){
   const copy=args.slice(),profile=farmProfile();
   if(copy.length>2)copy[2]=elapsed;
   if(copy.length>0)copy[0]=Math.max(0,Number(copy[0])||0)*FARM_SPAWN_MULT*profile.density;
   // Scope the native spawn bag and level scaling to this Champion tick.
   const enemies=G.Enemies,bagAt=enemies?.bagAt,manager=G.EnemyMgr,add=manager?.add;
   if(typeof bagAt==='function')enemies.bagAt=function(...args){
    return regionizeBag(bagAt.apply(this,args));
   };
   if(typeof add==='function')manager.add=function(enemy,...rest){
    if(enemy&&typeof enemy==='object'&&!enemy.pkmsvvChampion){
     const max=Number(enemy.maxHp)||0;
     if(max>0){
      const health=Math.max(0,Math.min(1,(Number(enemy.hp)||max)/max));
      enemy.maxHp=Math.max(1,Math.round(max*profile.hp));
      enemy.hp=Math.max(1,Math.round(enemy.maxHp*health));
     }
     if(Number.isFinite(enemy.dmg))enemy.dmg*=profile.dmg;
     if(Number.isFinite(enemy.spd))enemy.spd*=profile.spd;
     enemy._pkmsvvRegionFarm=selectedRegion();
    }
    return add.call(this,enemy,...rest);
   };
   try{return original.apply(this,copy);}
   finally{
    if(typeof bagAt==='function')enemies.bagAt=bagAt;
    if(typeof add==='function')manager.add=add;
   }
  }
  return undefined;
 });
 // Double XP applies strictly to the farming phases, never boss kills.
 guardUpdate(G.Pickups,'dropXp',function(original,args){
  if(active&&stage==='prep'){
   const copy=args.slice();copy[2]=Math.max(0,Number(copy[2])||0)*FARM_XP_MULT;
   return original.apply(this,copy);
  }
  return original.apply(this,args);
 });
 // Native four-minute biome rotation cannot change an active Region.
 // Outside Champion tournaments, preserve all original survival maps.
 guardUpdate(G.World,'setBiome',function(original,args){
  if(!active||stage==='sky')return original.apply(this,args);
  const biome=regionBiome();
  if(biome===null)return original.apply(this,args);
  const copy=args.slice();copy[0]=biome;
  return original.apply(this,copy);
 });
 // Optional ambient events can spawn random cross-generation Pokémon.
 // Regional Champion farming is self-contained, unlike free Survival.
 guardUpdate(G.Events,'update',function(original,args){
  return active?undefined:original.apply(this,args);
 });
 guardUpdate(G.Rift,'update',function(original,args){
  return active?undefined:original.apply(this,args);
 });
 guardUpdate(G.Judgment,'update',function(original,args){
  return active?undefined:original.apply(this,args);
 });
 guardUpdate(G.EnemyMgr,'update',function(original,args){
  const out=original.apply(this,args);
  updateOpponentSupports(args[0]);
  update(args[0]); // observe actual boss HP/death AFTER combat manager update
  return out;
 });
 // Any external game transition ends the previous Champion session.
 // This prevents Berry Rescue inheriting Arena's old match countdown.
 guardUpdate(G.Game,'startRun',function(original,args){
  if(active&&!startingOwnRun)cancelSession();
  return original.apply(this,args);
 });
 guardUpdate(G.Game,'toUI',function(original,args){
  if(active)cancelSession();return original.apply(this,args);
 });
 guardUpdate(G.Game,'quit',function(original,args){
  if(active)cancelSession();return original.apply(this,args);
 });
 guardUpdate(G.Flow,'goMenu',function(original,args){
  if(active)cancelSession();return original.apply(this,args);
 });
 // If menu is opened externally, create its entry without opening a match.
 const oldOpen=G.MenuUI?.open;
 if(typeof oldOpen==='function')G.MenuUI.open=function(...args){if(active&&!startingOwnRun)cancelSession();const out=oldOpen.apply(this,args);menu();return out;};
 // Do not intercept the real Multiplayer/Co-op click.
 // Chapter 5 is explicitly accessible through Memories and Arena intro.
 // In particular, first LAN access must never be blocked by a cutscene.
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',menu,{once:true});else menu();
 return {REGIONS,REGION_THEMES,REGION_BALANCE,REGION_FARM_BALANCE,ROUND_STAT_RANGES,roundStatRange,sampleRoundRatio,regionBiome,SUPPORT_DEX,supportCount,spawnOpponentSupports,updateOpponentSupports,clearOpponentSupports,regionizeBag,farmSpecies,farmProfile,CHAMPION_PHASE_SECONDS,DUEL_COUNTDOWN,MEGA_TRANSITION_SECONDS,MAP_EFFECTS,mapEffect,MEGA_KEYS,TEMP_CHAMPIONS,GEN_POOLS,GEN_BOUNDS,regionalPool,displayRegion,megaPhase,regionChampion,regionUnlocked,storyCompleted,ROUNDS,PREP_SECONDS,FIRST_PREP_SECONDS,FIGHT_SECONDS,WARN_SECONDS,prepSeconds,previewSeconds,makeBracket,aiWinner,open,openArena,arenaHub,entryPick,start,startSky,rematch,exit,nextDuel,renderPodium,
  update,settle,claimSeal,ledger,cancelSession,get active(){return active},get stage(){return stage},get round(){return round},
  get opponent(){return opp}};
})();
