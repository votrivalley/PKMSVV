/* PKMSVV isolated QA: 8-skill auto level picks, 2s F auto active skill,
 * and an explicit 1×/1.5×/2× game-speed toggle. No production/save rewrites. */
(function(){
 'use strict';
 if(typeof G==='undefined'||typeof document==='undefined')return;
 const KEY='pkmsvvAutoPickMaxSkill';
 const L=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 const settings=()=>G.Settings;
 const enabled=()=>settings()?.get?.(KEY)===true;
 const setEnabled=value=>{settings()?.set?.(KEY,!!value);refreshLabels();};
 // MAX means eight learned moves each at its true catalog max level.
 const maxLevel=m=>Number(m?.def?.maxLvl??G.Moves?.BY_ID?.[m?.id]?.maxLvl??G.Moves?.BY?.[m?.id]?.maxLvl);
 const full=()=>Array.isArray(G.Game?.player?.moves)&&G.Game.player.moves.length>=8&&
  G.Game.player.moves.slice(0,8).every(m=>{
   const cap=maxLevel(m);return Number.isFinite(cap)&&cap>=1&&Number(m?.lvl)>=cap;
  });
 const playing=()=>G.Game?.state==='playing'&&!G.Game?.player?.dead;
 // Level-up and selection dialogs temporarily suspend 'playing', but may
 // NEVER cancel the user's chosen 1.5x speed for this SAME active run.
 const runContext=()=>!!G.Game?.player&&!G.Game.player.dead&&
  !['ui','over','ended','idle'].includes(String(G.Game?.state||'ui'));
 const byId=id=>document.getElementById(id);
 let fast=false,autoDash=false,held=false,heldTimer=null,choiceToken=null,choicePending=false;
 let speedOwner=null,speedOwnerScope=null,lastSpeedRepairTs=0;
 let lastCast=0,lastUI=0,lastChoiceShow=false,lastSpeedState=null,lastRiftState=false,riftPassage=false;
 // The HUD's native touch dash is a canvas button, not a DOM <button>.
 // Track only G.Touch.addButton's pad=4 active-skill hitbox. Its callback is
 // kept for ordinary taps; a 2s stationary press toggles automatic casting.
 let nativeDashBox=null,nativeDashStamp=0,touchHeld=null,touchHoldTimer=null;
 let padDashHeldSince=null,padDashToggled=false,autoSkillHighlight=null;
 let touchBoundCanvas=null,suppressNativeDashUntil=0;
 function toast(vi,en){G.UI?.toast?.(L(vi,en),2000);}
 // Solo and AI use direct switching. Human cooperative rooms require a vote.
 function arenaMatch(){
  return !!(G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||
   G.PKMSVVArenaPvp?.active||G.ArenaPvp?.active);
 }
 const humanPvp=()=>!!(G.PKMSVVArenaPvp?.active||G.ArenaPvp?.active);
 const networkRaid=()=>!!(G.PKMSVVLegendaryRaidCombatQA?.lanActive?.()||G.PKMSVVRaidPartyQA?.groupActive?.());
 function isBot(member){return !!(member&&(member.bot===true||member.lanBot===true||member.isAI===true||member.ai===true));}
 // 4.1 reward and unanimous speed dialogs share keyboard and controller navigation.
 let panel=null, padDir=0,offeredTo=null;
 function closePanel(){
  if(!panel)return;
  panel.box.close();panel.box.remove();panel=null;
 }
 function ask(kind,title,labels,done){
  if(panel)return false;
  const box=document.createElement('dialog');
  box.className='pkm41-dialog';box.setAttribute('aria-label',title);
  const h=document.createElement('h3');h.textContent=title;box.append(h);
  function choose(i){if(panel?.box!==box)return;const same=panel.player===G.Game.player;closePanel();if(same)done(i);}
  const buttons=labels.map((label,i)=>{
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onclick=()=>choose(i);box.append(b);return b;
  });
  panel={kind,box,buttons,choose,player:G.Game.player};
  box.oncancel=e=>{e.preventDefault();choose(labels.length-1);};
  box.onkeydown=e=>{
   e.stopPropagation();
   if(/^Arrow/.test(e.key)){e.preventDefault();shiftFocus(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1);}
  };
  document.body.append(box);box.showModal();buttons[0].focus();return true;
 }
 function shiftFocus(step){
  const b=panel.buttons;b[(b.indexOf(document.activeElement)+step+b.length)%b.length].focus();
 }
 function padPanel(hit,p){
  if(!panel)return false;
  const map=G.PKMSVVPadOrb?.bindings?.()||{};
  const axis=p.axes?.slice(0,2).find(v=>Math.abs(v)>.65)||0,dir=Math.sign(axis);
  if(hit(12)||hit(14))shiftFocus(-1);
  else if(hit(13)||hit(15))shiftFocus(1);
  else if(dir&&dir!==padDir)shiftFocus(dir);
  else if(hit(map.back??1))panel.choose(panel.buttons.length-1);
  else if(hit(map.confirm??0))panel.choose(Math.max(0,panel.buttons.indexOf(document.activeElement)));
  padDir=dir;return true;
 }
 const strategyKey='pkmsvvMaxReward41';
 const strategies=['buff','coins','random'];
 function pickReward(offers,mode,complete){
  const cards=offers.filter(c=>c&&typeof c.apply==='function');
  const buffs=cards.filter(c=>c.type==='stat'&&c.key!=='stat:heal');
  const pool=buffs.length?buffs:cards;
  const coin=mode==='coins'||(mode==='random'&&Math.random()<.5);
  const chosen=cards.find(c=>G.PKMSVVSignaturePlusQA?.isEvolutionCard(c))||
   (coin?{type:'stat',key:'reward:coins',apply:p=>{if(G.V4Tower?.active){
    const s=G.DB.save;
    if(!G.DB.guest&&Number.isSafeInteger(s?.coins)){
     s.coins+=10;
     if(G.DB.commit(true)===false)s.coins-=10;
    }
   }else if(G.Coop?.active)p.personalLevelCoins=(p.personalLevelCoins||0)+10;
   else p.coins=(p.coins||0)+10;}}:pool[Math.floor(Math.random()*pool.length)]);
  const player=G.Game.player;
  setTimeout(()=>{if(G.Game.player===player)complete(chosen);},0);
 }
 function chooseStrategy(callback){
  return ask('reward',L('Đã MAX 8 kỹ năng · Tự chọn mỗi cấp','8 moves MAX · Auto reward per level'),
   [L('Tăng chỉ số','Stat buff'),L('+10 xu trong trận','+10 run coins'),L('Ngẫu nhiên 50/50','Random 50/50'),L('Chọn tay lần này','Manual this time')],
   i=>{const mode=strategies[i];if(mode){settings().set(strategyKey,mode);setEnabled(true);}callback(mode);});
 }
 let rate=1,approved=1,vote=null,roomKey='',hooked=null,serial=0;
 const denied=new Map();
 const tag='speed41';
 function group(){
  const n=G.Net;
  if(G.V4TowerParty?.waiting||G.V4TowerParty?.missing||!runContext()||!G.Coop?.active||humanPvp()||networkRaid()||!n?.open_||!n.uid||!n.hostUid)return null;
  const room=G.Social?.room;
  if(!G.V4Tower?.active&&!['coop','survival','berry','berryeasy','fossil_lab','eggrush'].includes(String(room?.mode).toLowerCase()))return null;
  const ids=G.V4Tower?.active?[n.uid,...n.peers()]:(room?.members||[]).filter(x=>!isBot(x)).map(x=>x.uid);
  if(ids.length<2||!ids.includes(n.uid)||!ids.includes(n.hostUid)||new Set(ids).size!==ids.length)return null;
  return {n,ids,key:JSON.stringify([room?.id||'',room?.matchSerial||0,n.hostUid,...ids.sort()])};
 }
 function clearVote(){
  if(panel?.kind==='speed')closePanel();
  vote=null;
 }
 function resetGroup(){
  clearVote();roomKey='';approved=1;
  if(speedOwnerScope==='party')setSpeed(false);
 }
 function publish(g,msg){
  for(const id of g.ids)if(id!==g.n.uid)g.n.send(id,{k:tag,...msg});
 }
 function finishVote(g,ok,rejected=false){
  const {id,by,k}=vote;
  if(rejected)denied.set(by,(denied.get(by)||0)+1);
  publish(g,{op:'result',id,ok,count:denied.get(by)||0});
  settle(g,ok,denied.get(by)||0);
 }
 function settle(g,ok,count){
  const {by,k}=vote;clearVote();
  if(ok){approved=k;setSpeed(k);}
  else if(by===g.n.uid){
   denied.set(by,count);
   toast('Chưa được đồng ý · Từ chối '+count+'/3','Not approved · Refusals '+count+'/3');
  }
 }
 function reply(g,id,uid,yes){
  if(!vote||vote.id!==id||!vote.pending.has(uid))return;
  if(!yes)return finishVote(g,false,true);
  vote.pending.delete(uid);if(!vote.pending.size)finishVote(g,true);
 }
 function promptVote(g){
  const {id,k,by}=vote;
  if(by===g.n.uid){vote.agreed=true;toast('Đang chờ đồng đội…','Waiting for teammates…');return;}
  const respond=i=>{
   if(vote?.id!==id)return;
   vote.agreed=i===0;
   if(g.n.isHost)reply(g,id,g.n.uid,i===0);
   else g.n.toHost({k:tag,op:'reply',id,yes:i===0});
  };
  if(panel){vote.deferred=true;return;}
  vote.deferred=false;
  ask('speed',L('Cả đội tăng tốc lên ','Speed up the team to ')+k+'×?', [L('Đồng ý','Accept'),L('Từ chối','Decline')],respond);
 }
 function propose(g,by,k){
  if(vote||panel||![1.5,2].includes(k)||k<=approved||(denied.get(by)||0)>=3)return;
  const id=Date.now()+'-'+(++serial);
  vote={by,k,id,until:Date.now()+15000,pending:new Set(g.ids.filter(u=>u!==by))};
  publish(g,{op:'ask',by,id,rate:k});promptVote(g);
 }
 function receiveSpeed(from,m){
  if(m?.k!==tag)return;
  const g=group();if(!g||from===g.n.uid||!g.ids.includes(from))return;
  if(g.n.isHost){
   if(m.op==='request')propose(g,from,m.rate);
   if(m.op==='reply'&&typeof m.yes==='boolean')reply(g,m.id,from,m.yes);
   if(m.op==='stop')stopParty(g);
  }else if(from===g.n.hostUid){
   if(m.op==='stop')stopParty(g);
   if(m.op==='ask'&&!vote&&g.ids.includes(m.by)&&[1.5,2].includes(m.rate)){
    vote={id:m.id,by:m.by,k:m.rate,until:Date.now()+17000};promptVote(g);
   }
   if(m.op==='result'&&vote&&vote.id===m.id)settle(g,m.ok===true&&vote.agreed===true,m.count);
  }
 }
 function stopParty(g){
  if(g.n.isHost)publish(g,{op:'stop'});
  clearVote();approved=1;setSpeed(false);
 }
 function syncParty(){
  if(panel&&(panel.player!==G.Game?.player||!runContext()))closePanel();
  if(G.Net?.on&&G.Net.on!==hooked){G.Net.on(receiveSpeed);hooked=G.Net.on;}
  const g=group();
  if((!g||roomKey!==g.key)&&(roomKey||vote))resetGroup();
  if(g)roomKey=g.key;
  if(g&&vote?.deferred&&!panel)promptVote(g);
  if(vote&&Date.now()>vote.until){if(g?.n.isHost)finishVote(g,false);else clearVote();}
 }
 function cycleSpeed(){
  const g=group(),k=rate===1?1.5:rate===1.5?2:1;
  if(!g)return setSpeed(k);
  if(vote)return;
  if(k===1||(rate>1&&(denied.get(g.n.uid)||0)>=3))return g.n.isHost?stopParty(g):g.n.toHost({k:tag,op:'stop'});
  if((denied.get(g.n.uid)||0)>=3)return toast('Đã bị từ chối 3 lần trong trận này','Three refusals this match');
  if(g.n.isHost)propose(g,g.n.uid,k);
  else g.n.toHost({k:tag,op:'request',rate:k});
 }
 function speedScope(){
  if(approved>1&&group())return 'party';
  if(!runContext()||humanPvp()||networkRaid())return null;
  const room=G.Social?.room,mode=String(room?.mode||'').toLowerCase();
  if(G.Coop?.active){
   if(!['coop','survival','berry','berryeasy','fossil_lab','royale','eggrush'].includes(mode)||
      room?.isHost!==true||G.Coop.isHost===false)return null;
   const members=room.members,uid=G.Social?.uid||G.Game?.player?.uid;
   if(!uid||!Array.isArray(members)||members.length<2||
      members.some(m=>!m||typeof m.uid!=='string'||!m.uid)||
      new Set(members.map(m=>m.uid)).size!==members.length)return null;
   const humans=members.filter(m=>!isBot(m));
   if(humans.length!==1||humans[0].uid!==uid||members.length-humans.length<1)return null;
   return 'room:'+String(room.id||'')+':'+mode;
  }
  if(G.V4Tower?.active)return !G.V4Tower.reading&&!room&&!G.Coop?.active&&!arenaMatch()&&
   !G.PKMSVVLegendaryRaidCombatQA?.active&&!G.Royale?.active&&!G.EggRush?.active?'sky-tower':null;
  if(G.PKMSVVArenaSolo?.active)return 'arena-solo';
  if(G.PKMSVVChampionArena?.active)return 'champion';
  if(G.PKMSVVLegendaryRaidCombatQA?.active)
   return G.PKMSVVLegendaryRaidCombatQA.lanActive?.()===false?'raid-local':null;
  if(G.Royale?.active||G.EggRush?.active||['royale','eggrush','arena','champion','pvp','solo','raid'].includes(mode))return null;
  return G.PKMSVVQuickRegion?.active===true?'explore':null;
 }
 function canSpeed(){return speedScope()!==null;}
 // Rift entry/exit briefly changes native Game.state. Preserve the selected
 // multiplier only for this same solo Explore run, never for competitive modes.
 function riftActive(){return G.Rift?.inArena===true;}
 function riftSpeedContext(){return !!G.Game?.player&&!G.Game.player.dead&&
  G.PKMSVVQuickRegion?.active===true&&!G.Coop?.active&&
  !arenaMatch()&&!G.Royale?.active&&!G.EggRush?.active;}
 // Keep the chosen multiplier with the SAME battle/player, not with the
 // transient Explore/Rift UI flag. Rift transitions can temporarily clear
 // QuickRegion.active and sometimes reset native Game.debugSpeed silently.
 function speedOwnerSafe(){
  const pl=G.Game?.player;
  if(!fast||!pl||pl!==speedOwner||pl.dead||humanPvp()||networkRaid())return false;
  if(speedScope()===speedOwnerScope&&speedOwnerScope!==null)return true;
  // Preserve the original solo Explore actor during explicit Rift transfers.
  // Never carry this fallback into a different game mode or a LAN room.
  const mode=String(G.Social?.room?.mode||'').toLowerCase();
  return speedOwnerScope==='explore'&&
   !['over','ended','idle'].includes(String(G.Game?.state||'ui'))&&
   !arenaMatch()&&!G.PKMSVVLegendaryRaidCombatQA?.active&&!G.Royale?.active&&!G.EggRush?.active&&!G.Coop?.active&&
   !['royale','eggrush','arena','champion','pvp','solo','raid'].includes(mode);
 }
 // Production uses the authorized native setter, not debugSpeed (which
 // deliberately marks a run tampered). Fallback supports old isolated fixtures.
 function applySpeed(k){
  const fn=G.Game?.battleSpeed||G.Game?.debugSpeed;
  return typeof fn==='function'&&fn.call(G.Game,k)!==false;
 }
 function setSpeed(on){
  if(on===1)on=false;
  if(on&&!canSpeed())return false;
  const k=on===true?1.5:on===false?1:on;
  if(![1,1.5,2].includes(k)||(group()&&k!==1&&k!==approved)||!applySpeed(k))return false;
  rate=k;on=k!==1;
  fast=!!on;speedOwner=fast?G.Game?.player:null;
  speedOwnerScope=fast?speedScope():null;
  lastSpeedRepairTs=0;
  refreshLabels();return true;
 }
 function autoButtonLabel(){return L('⚡ Tự chọn khi 8 kỹ năng MAX: ','⚡ Auto-pick when all 8 moves MAX: ')+
  (enabled()?L('BẬT','ON'):L('TẮT','OFF'));}
 function refreshLabels(){
  const b=byId('pkmsvv-maxskill-autopick');if(b){
   b.textContent=autoButtonLabel();b.setAttribute('aria-pressed',String(enabled()));
  }
  const cb=byId('pkmsvv-settings-autopick');if(cb)cb.checked=enabled();
  const speed=byId('pkmsvv-speed-button');if(speed){
   speed.textContent=fast?(rate===2?'⏩ ×2':'⏩ ×1,5'):'▶ ×1';
   speed.setAttribute('aria-pressed',String(fast));
   speed.setAttribute('aria-label',L('Tốc độ trận đấu ','Battle speed ')+(fast?(rate===2?'2×':'1,5×'):'1×'));
  }
  const tag=byId('pkmsvv-active-auto');if(tag){
   tag.hidden=!autoDash;tag.textContent=L('✓ F/X · TỰ DÙNG','✓ F/X · AUTO');
  }
 }
 function ensureSettings(){
  const root=byId('scr-settings'),body=byId('set-body');if(!root||!body||root.classList.contains('hidden'))return;
  if(body.querySelector('#pkmsvv-support-settings,#pkmsvv-settings-autopick'))return;
  const row=document.createElement('label');row.className='set-row pkmsvv-qa-auto-option';
  const name=document.createElement('span');
  name.textContent=L('Tự chọn khi cả 8 kỹ năng đã MAX · Tắt rồi bật để chọn lại','Auto-pick after 8 MAX moves · Toggle off and on to reset');
  const input=document.createElement('input');input.id='pkmsvv-settings-autopick';
  input.type='checkbox';input.checked=enabled();input.addEventListener('change',()=>{settings().set(strategyKey,'');setEnabled(input.checked);});
  row.append(name,input);body.append(row);
 }
 function ensureLevelup(){
  const screen=byId('scr-levelup'),cards=byId('cards');if(!screen||!cards)return;
  let b=byId('pkmsvv-maxskill-autopick');
  if(!b){b=document.createElement('button');b.type='button';b.id='pkmsvv-maxskill-autopick';
   b.className='btn small pkmsvv-maxskill-toggle';
   b.addEventListener('click',event=>{event.stopPropagation();if(!enabled())chooseStrategy(mode=>{if(mode&&b.isConnected)b.hidden=true;});});
   cards.before(b);
  }
  b.hidden=!full()||enabled();
  const shown=!screen.classList.contains('hidden')&&!screen.hidden;
  if(!shown||!full()){choicePending=false;choiceToken=null;lastChoiceShow=false;return;}
  if(!lastChoiceShow){refreshLabels();lastChoiceShow=true;}
  // See installAutoPick: handle the native completion callback BEFORE
  // opening any level-up popup, never click a card after it is rendered.
 }
 function installAutoPick(){
  const run=G.RunUI,original=run?.showLevelUp;
  if(typeof original!=='function'||original._pkmsvvMaxAutoPick)return false;
  function wrapped(level,offers,complete,...rest){
   if(!full()||!Array.isArray(offers)||!offers.length||
      typeof complete!=='function')
    return original.call(this,level,offers,complete,...rest);
   const available=offers.filter(card=>card&&typeof card.apply==='function');
   if(!available.length)return original.call(this,level,offers,complete,...rest);
   const first=settings()?.get?.(KEY)==null&&offeredTo!==G.Game.player;
   if(!enabled()&&!first)return original.call(this,level,offers,complete,...rest);
   offeredTo=G.Game.player;
   const mode=settings().get(strategyKey);
   const manual=()=>original.call(this,level,offers,complete,...rest);
   if(enabled()&&strategies.includes(mode))pickReward(available,mode,complete);
   else if(!chooseStrategy(m=>m?pickReward(available,m,complete):manual()))return manual();
   return undefined;
  }
  wrapped._pkmsvvMaxAutoPick=true;run.showLevelUp=wrapped;return true;
 }
 // Arena gives tournament wins/points, never persistent wild Shiny claims.
 // Suppress the REAL callback and DB grant, not only the results decoration.
 // Both wrappers are guarded by active mode, so Explore/normal Co-op continue
 // granting catches with the original implementation.
 function ensureArenaShinyGuard(){
  const caught=G.onShinyCaught;
  if(typeof caught==='function'&&!caught._pkmsvvArenaNoShiny){
   const wrapper=function(...args){
    if(arenaMatch())return false;
    return caught.apply(this,args);
   };
   wrapper._pkmsvvArenaNoShiny=true;G.onShinyCaught=wrapper;
  }
  const db=G.DB,grant=db?.grantShiny;
  if(typeof grant==='function'&&!grant._pkmsvvArenaNoShiny){
   const wrapper=function(...args){
    if(arenaMatch())return false;
    return grant.apply(this,args);
   };
   wrapper._pkmsvvArenaNoShiny=true;db.grantShiny=wrapper;
  }
  const show=G.RunUI?.showOver;
  if(typeof show==='function'&&!show._pkmsvvArenaNoShiny){
   const wrapper=function(summary,...rest){
    if(arenaMatch()&&summary&&typeof summary==='object')
     summary={...summary,caught:[]};
    return show.call(this,summary,...rest);
   };
   wrapper._pkmsvvArenaNoShiny=true;G.RunUI.showOver=wrapper;
  }
 }
 function ensureSpeed(){
  let button=byId('pkmsvv-speed-button'),indicator=byId('pkmsvv-active-auto');
  if(!button){
   button=document.createElement('button');button.id='pkmsvv-speed-button';
   button.className='pkmsvv-speed-button';button.type='button';
   button.addEventListener('pointerdown',e=>e.stopPropagation());
   button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();cycleSpeed();});
   document.body.append(button);
  }
  if(!indicator){indicator=document.createElement('span');indicator.id='pkmsvv-active-auto';
   indicator.className='pkmsvv-active-auto';document.body.append(indicator);}
  syncParty();const available=canSpeed()||!!group(),preserved=speedOwnerSafe();
  // A Rift UI transfer must not clear ×1.5 merely because Explore.active
  // becomes false for one tick. A different player, match scope or human opponent does clear it.
  if(fast&&!preserved)setSpeed(false);
  button.hidden=!(available||(preserved&&playing()));indicator.hidden=!playing()||!autoDash;
  refreshLabels();
 }
 function toggleDash(){
  if(!playing()||(!autoDash&&G.PKMSVVDash?.isActive&&!G.Game.player.moves?.some(G.PKMSVVDash.isActive)))return false;
  autoDash=!autoDash;
  toast(autoDash?'Đã BẬT tự động dùng kỹ năng (giữ F 2 giây để tắt).':
   'Đã TẮT tự động dùng kỹ năng.',
   autoDash?'Auto active skill ON (hold F for 2 seconds to disable).':
   'Auto active skill OFF.');
  refreshLabels();refreshAutoSkillHighlight();return true;
 }
 // A reversible Co-op ranking panel, derived from LIVE party states.
 // It never modifies kills, rank rewards or a player's save.
 let rankingOpen=false,wasCoop=false,prevPadSpeed=false,prevPadRank=false;
 function canRanking(){
  if(G.V4TowerParty?.waiting||G.V4TowerParty?.missing||!runContext()||!G.Coop?.active||arenaMatch()||G.Royale?.active||G.EggRush?.active)return false;
  const mode=String(G.Social?.room?.mode||'coop').toLowerCase();
  return ['coop','berry','berryeasy','survival'].includes(mode);
 }
 function rankingRows(){
  const members=Array.isArray(G.Social?.room?.members)?G.Social.room.members:[];
  const mates=Array.isArray(G.Coop?.mates)?G.Coop.mates:[];
  const raw=G.Coop?.players?.()||[];
  const list=Array.isArray(raw)?raw:(raw&&typeof raw[Symbol.iterator]==='function'?[...raw]:[]);
  const seen=new Set();
  return list.filter(p=>p&&!p.isEnemy&&!p.enemy).map((p,i)=>{
   const uid=String(p.uid||p.id||'player-'+i);
   if(seen.has(uid))return null;seen.add(uid);
   const member=members.find(m=>String(m?.uid)===uid)||
    mates.find(m=>String(m?.uid)===uid||m?.pl===p);
   return {uid,name:String(member?.name||p.name||p.mon?.name||'Trainer').slice(0,25),
    kills:Math.max(0,Math.floor(Number(p.kills)||0)),
    bosses:Math.max(0,Math.floor(Number(p.bosses)||0)),
    level:Math.max(1,Math.floor(Number(p.level)||1))};
  }).filter(Boolean).sort((a,b)=>b.kills-a.kills||b.bosses-a.bosses||b.level-a.level||a.uid.localeCompare(b.uid));
 }
 function toggleRanking(){
  if(!canRanking())return false;
  rankingOpen=!rankingOpen;ensureRanking();return true;
 }
 function ensureRanking(){
  const eligible=canRanking();
  if(!eligible){rankingOpen=false;wasCoop=false;}
  let button=byId('pkmsvv-coop-ranking-toggle');
  if(!button&&eligible){
   button=document.createElement('button');button.id='pkmsvv-coop-ranking-toggle';
   button.type='button';button.className='pkmsvv-coop-ranking-toggle';
   button.addEventListener('click',e=>{e?.preventDefault?.();e?.stopPropagation?.();toggleRanking();});
   document.body.append(button);
  }
  if(button){
   button.hidden=!eligible;
   button.textContent=rankingOpen?L('🏆 Ẩn TOP','🏆 Hide TOP'):L('🏆 TOP','🏆 TOP');
   button.setAttribute?.('aria-expanded',String(rankingOpen&&eligible));
   button.setAttribute?.('aria-label',L('Bật hoặc tắt bảng xếp hạng Co-op','Toggle Co-op ranking'));
  }
  let panel=byId('pkmsvv-coop-ranking-list');
  if(!panel&&eligible&&rankingOpen){
   panel=document.createElement('section');panel.id='pkmsvv-coop-ranking-list';
   panel.className='pkmsvv-coop-ranking-list';panel.setAttribute('role','region');
   panel.setAttribute('aria-label',L('Bảng xếp hạng Co-op','Co-op ranking'));
   document.body.append(panel);
  }
  if(panel){
   panel.hidden=!eligible||!rankingOpen;
   if(!panel.hidden){
    const rows=rankingRows();
    panel.replaceChildren();
    const title=document.createElement('strong');
    title.textContent=L('🏆 Bảng hạng Co-op','🏆 Co-op Top');
    panel.append(title);
    for(let i=0;i<rows.length;i++){
     const p=rows[i],line=document.createElement('div');
     line.className='pkmsvv-coop-rank-row';
     line.textContent=(i+1)+'. '+p.name+' · '+p.kills+
      L(' hạ · Lv.',' KOs · Lv.')+p.level;
     panel.append(line);
    }
    if(!rows.length){
     const pending=document.createElement('div');
     pending.textContent=L('Đang đợi dữ liệu đồng đội…','Waiting for teammate data…');
     panel.append(pending);
    }
   }
  }
  wasCoop=eligible;
 }
 function actionKey(id,fallback){
  const saved=G.PKMSVVPadOrb?.keyboardBindings?.()?.[id]||
   G.Settings?.get?.('keys')?.[id]||fallback;
  return String(saved).toLowerCase();
 }
 function isEditing(){
  const target=document.activeElement;
  return !!target&&(target.isContentEditable||
   target.matches?.('input,textarea,select,[contenteditable="true"]'));
 }
 function pollPadShortcuts(){
  if(panel)return;
  const pads=typeof navigator!=='undefined'&&navigator.getGamepads?.();
  const pad=pads&&[...pads].find(p=>p?.connected);
  if(!pad){prevPadSpeed=false;prevPadRank=false;padDashHeldSince=null;padDashToggled=false;return;}
  const map=G.PKMSVVPadOrb?.bindings?.()||{};
  const pressed=index=>Number.isInteger(index)&&!!pad.buttons?.[index]&&
   (pad.buttons[index].pressed||pad.buttons[index].value>.5);
  const speed=pressed(Number.isInteger(map.speed)?map.speed:5);
  const board=pressed(Number.isInteger(map.leaderboard)?map.leaderboard:11);
  const open=typeof G.SettingsUI?.isOpen==='function'?G.SettingsUI.isOpen():!!G.SettingsUI?.isOpen;
  // R becomes the level-up skill-choice modifier; it must not toggle speed.
  const level=document.getElementById?.('scr-levelup');
  const levelShown=!!level&&!level.hidden&&
   !level.classList?.contains?.('hidden')&&
   level.getAttribute?.('aria-hidden')!=='true';
  const editing=open||isEditing()||levelShown||!!G.PKMSVVModalNavQA?.active?.(true);
  if(!editing&&speed&&!prevPadSpeed&&(canSpeed()||group()))cycleSpeed();
  if(!editing&&board&&!prevPadRank&&canRanking())toggleRanking();
  // Hold the configured active-skill pad button for 2 seconds. Native quick
  // taps still go to the actual game combat handler.
  const dashPressed=pressed(Number.isInteger(map.dash)?map.dash:2);
  if(editing||!playing()||!dashPressed){padDashHeldSince=null;padDashToggled=false;}
  else{
   const now=typeof performance!=='undefined'&&typeof performance.now==='function'?
    performance.now():Date.now();
   if(padDashHeldSince===null)padDashHeldSince=now;
   if(!padDashToggled&&now-padDashHeldSince>=2000){
    padDashToggled=true;toggleDash();
   }
  }
  prevPadSpeed=speed;prevPadRank=board;
 }
 function dashKey(){
  if(G.PKMSVVDash?.inputKey)return G.PKMSVVDash.inputKey();
  const raw=G.PKMSVVPadOrb?.keyboardBindings?.()?.dash||
   G.Settings?.get?.('keys')?.dash||'keyf';
  const name=String(raw).toLowerCase().trim();
  // Older saves stored 'f' or 'x'; native KeyboardEvent.code is KeyF/KeyX.
  if(/^[a-z]$/.test(name))return 'key'+name;
  if(/^[0-9]$/.test(name))return 'digit'+name;
  return name;
 }
 function cancelHold(){
  held=false;
  if(heldTimer!==null){clearTimeout(heldTimer);heldTimer=null;}
 }
 document.addEventListener('keydown',e=>{
  if(panel||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!playing()||isEditing())return;
  const code=String(e.code||'').toLowerCase();
  if(code===actionKey('speed','keyg')&&(canSpeed()||group())){
   e.preventDefault?.();cycleSpeed();return;
  }
  if(code===actionKey('leaderboard','keyl')&&canRanking()){
   e.preventDefault?.();toggleRanking();return;
  }
  if(code!==dashKey())return;
  cancelHold();held=true;
  const owner=G.Game.player;
  heldTimer=setTimeout(()=>{heldTimer=null;if(held){held=false;if(G.Game.player===owner&&playing()&&!isEditing()&&!G.PKMSVVPippiGuide?.isOpen)toggleDash();}},2000);
 },true);
 document.addEventListener('keyup',e=>{
  if(String(e.code||'').toLowerCase()===dashKey())cancelHold();
 },true);
 if(typeof window!=='undefined')window.addEventListener('blur',()=>{cancelHold();clearTouchHold();});
 function target(pl){
  const raw=G.EnemyMgr?.all?.()||[];
  const kind=Object.prototype.toString.call(raw);
  const enemies=kind==='[object Map]'||kind==='[object Set]'?raw.values():
   Array.isArray(raw)?raw:typeof raw?.[Symbol.iterator]==='function'?raw:[];
  let nearest=null,dist=Infinity;
  for(const e of enemies){
   if(!e||e.dead||e.remote||e.friendly||e.pkmsvvFriendly||e.isSupport||
    !Number.isFinite(e.x)||!Number.isFinite(e.y))continue;
   const n=(e.x-pl.x)**2+(e.y-pl.y)**2;
   if(n<dist){dist=n;nearest=e;}
  }
  return nearest;
 }
 function castTowardsNearest(){
  if(!autoDash||!playing()||G.PKMSVVPippiGuide?.isOpen||
     typeof G.Combat?.manualDash!=='function')return false;
  if([...document.querySelectorAll('.scr.dim:not(.hidden)')].some(x=>!x.hidden))return false;
  const pl=G.Game.player,e=target(pl);if(!e)return false;
  const dx=e.x-pl.x,dy=e.y-pl.y,distance=Math.hypot(dx,dy);
  if(!(distance>2))return false;
  // Native manualDash() actually calls G.PKMSVVDash.direction(pl,
  // G.Input.axis()), NOT pl.lanBotAxis. Previous AUTO only changed
  // lanBotAxis, so the real dash kept reading an idle/joystick direction.
  // Supply the target vector through the exact native input path for this
  // ONE synchronous cast. Restore every manual controller value afterward.
  const input=G.Input,priorAxis=input?.axis,priorBotAxis=pl.lanBotAxis;
  const aim=[dx/distance,dy/distance];
  let scopedAxis=false;
  try{
   pl.lanBotAxis=aim; // compatibility with older LAN bot dispatch
   if(input&&typeof priorAxis==='function'){
    input.axis=()=>aim;
    scopedAxis=input.axis!==priorAxis;
   }
   return !!G.Combat.manualDash(pl,Math.atan2(dy,dx));
  }finally{
   if(scopedAxis)input.axis=priorAxis;
   pl.lanBotAxis=priorBotAxis;
  }
 }

 // Mobile WebView renders the active dash using G.Touch.addButton(x,y,w,h,
 // callback,4) in canvas#game. Listen to its TRUE hitbox instead of guessing
 // a CSS position which breaks at different resolutions, DPR and safe areas.
 function nativeDashHit(e){
  const canvas=touchBoundCanvas;
  if(!canvas||!nativeDashBox||Date.now()-nativeDashStamp>1000||!playing())return null;
  const rect=canvas.getBoundingClientRect?.();
  if(!rect||rect.width<=0||rect.height<=0)return null;
  const px=Number(e.clientX),py=Number(e.clientY);
  if(!Number.isFinite(px)||!Number.isFinite(py))return null;
  const x=(px-rect.left)*(canvas.width/rect.width);
  const y=(py-rect.top)*(canvas.height/rect.height);
  const b=nativeDashBox;
  return x>=b.x-3&&x<=b.x+b.w+3&&y>=b.y-3&&y<=b.y+b.h+3
   ?{x,y}:null;
 }
 function clearTouchHold(){
  if(touchHoldTimer!==null){clearTimeout(touchHoldTimer);touchHoldTimer=null;}
  touchHeld=null;
 }
 // Tint the exact native active-skill canvas hitbox, regardless of resolution.
 // The highlight receives NO pointers, so it never steals the normal dash.
 function refreshAutoSkillHighlight(){
  let layer=autoSkillHighlight;
  if(!layer&&autoDash){
   layer=document.createElement('span');layer.id='pkmsvv-auto-skill-highlight';
   layer.className='pkmsvv-auto-skill-highlight';
   layer.setAttribute('aria-hidden','true');
   document.body.append(layer);autoSkillHighlight=layer;
  }
  if(!layer)return;
  const cv=touchBoundCanvas||byId('game'),box=nativeDashBox;
  const rect=cv?.getBoundingClientRect?.();
  const shown=autoDash&&playing()&&!!box&&!!rect&&rect.width>0&&rect.height>0&&
   Number(cv?.width)>0&&Number(cv?.height)>0&&Date.now()-nativeDashStamp<1200;
  layer.hidden=!shown;
  if(!shown)return;
  if(!layer.style)layer.style={};
  const scaleX=rect.width/cv.width,scaleY=rect.height/cv.height;
  layer.style.left=(rect.left+box.x*scaleX)+'px';
  layer.style.top=(rect.top+box.y*scaleY)+'px';
  layer.style.width=(box.w*scaleX)+'px';
  layer.style.height=(box.h*scaleY)+'px';
 }
 function startTouchHold(e){
  if(touchHeld||!playing())return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  const at=nativeDashHit(e);if(!at)return;
  const token=e.pointerId??'touch';
  touchHeld={token,x:at.x,y:at.y,triggered:false};
  touchHoldTimer=setTimeout(()=>{
   touchHoldTimer=null;
   if(!touchHeld||touchHeld.token!==token||!playing())return;
   touchHeld.triggered=true;
   suppressNativeDashUntil=Date.now()+1400;
   toggleDash();
  },2000);
 }
 function moveTouchHold(e){
  if(!touchHeld||touchHeld.token!==(e.pointerId??'touch'))return;
  const canvas=touchBoundCanvas,r=canvas?.getBoundingClientRect?.();
  if(!r||!r.width||!r.height)return;
  const x=(e.clientX-r.left)*(canvas.width/r.width);
  const y=(e.clientY-r.top)*(canvas.height/r.height);
  // Native touch joystick gestures must not accidentally enable AUTO.
  if(Math.hypot(x-touchHeld.x,y-touchHeld.y)>18)clearTouchHold();
 }
 function endTouchHold(e){
  if(!touchHeld||touchHeld.token!==(e.pointerId??'touch'))return;
  const long=touchHeld.triggered;clearTouchHold();
  if(long){
   suppressNativeDashUntil=Date.now()+1400;
   e.preventDefault?.();e.stopPropagation?.();e.stopImmediatePropagation?.();
  }
 }
 function installTouchAuto(){
  const t=G.Touch,canvas=byId('game');
  if(!t||typeof t.addButton!=='function'||!canvas)return false;
  if(!t.addButton._pkmsvvLongPressAuto){
   const original=t.addButton;
   const wrapped=function(x,y,w,h,callback,pad=6){
    if(pad===4&&typeof callback==='function'&&
       [x,y,w,h].every(Number.isFinite)){
     nativeDashBox={x,y,w,h};nativeDashStamp=Date.now();
     const nativeCallback=callback;
     callback=function(...args){
      if(Date.now()<suppressNativeDashUntil)return false;
      return nativeCallback.apply(this,args);
     };
    }
    return original.call(this,x,y,w,h,callback,pad);
   };
   wrapped._pkmsvvLongPressAuto=true;t.addButton=wrapped;
  }
  if(touchBoundCanvas!==canvas){
   touchBoundCanvas=canvas;
   canvas.addEventListener('pointerdown',startTouchHold,{capture:true,passive:true});
   canvas.addEventListener('pointermove',moveTouchHold,{capture:true,passive:true});
   document.addEventListener('pointerup',endTouchHold,true);
   document.addEventListener('pointercancel',clearTouchHold,true);
  }
  return true;
 }

 const oldStart=G.Game?.startRun;
 if(typeof oldStart==='function'&&!oldStart._pkmsvvRuntimeControls){
  function wrapped(...args){
   const riftTransfer=speedOwnerSafe()&&(riftActive()||riftPassage);
   const autoRiftTransfer=autoDash&&riftSpeedContext()&&(riftActive()||riftPassage);
   if(!riftTransfer){offeredTo=null;rate=1;resetGroup();denied.clear();closePanel();}
   fast=false;speedOwner=null;speedOwnerScope=null;lastSpeedRepairTs=0;
   autoDash=false;rankingOpen=false;cancelHold();clearTouchHold();nativeDashBox=null;padDashHeldSince=null;padDashToggled=false;refreshAutoSkillHighlight();choiceToken=null;choicePending=false;lastSpeedState=null;lastRiftState=false;riftPassage=false;
   applySpeed(1);
   const result=oldStart.apply(this,args);
   if(autoRiftTransfer&&G.Game?.player&&!arenaMatch()&&!G.Coop?.active){
    autoDash=true;refreshLabels();refreshAutoSkillHighlight();
   }
   if(riftTransfer&&G.Game?.player&&!G.Game.player.dead&&
      !arenaMatch()&&!G.Coop?.active&&!G.Royale?.active&&!G.EggRush?.active){
    // Some Rift implementations reuse startRun() to return to the map.
    // Preserve the choice only for an explicit Rift transfer, never a
    // normal newly started match.
    fast=true;speedOwner=G.Game.player;speedOwnerScope='explore';applySpeed(rate);
   }
   return result;
  }
  wrapped._pkmsvvRuntimeControls=true;G.Game.startRun=wrapped;
 }
 // Terrain exemption for actual hovering species, not for every Dragon type.
 // Reshiram (#643) floats despite its Dragon/Fire typing; all Flying-types
 // also fly above water and swamp. Other species retain normal slowdown.
 // Reuse the native speed getter so combat buffs, weather and Rank remain exact.
 function installHoverWater(){
  const proto=G.Player?.prototype;
  if(!proto)return false;
  const descriptor=Object.getOwnPropertyDescriptor(proto,'spd');
  if(!descriptor?.configurable||typeof descriptor.get!=='function')return false;
  if(descriptor.get._pkmsvvHoverWater)return true;
  const native=descriptor.get;
  function getSpeed(){
   const types=Array.isArray(this.mon?.types)?this.mon.types:[];
   const flying=types.some(x=>String(x).toLowerCase()==='flying')||
    Number(this.dex??this.mon?.dex)===643;
   if(!flying||!this.inLiquid)return native.call(this);
   const liquid=G.World?.liquidEffect?.(types);
   // Only shallow water/swamp movement penalty, never rewrite damaging
   // terrain behavior (lava, acid) or ice-slide physics.
   if(!liquid||!Number.isFinite(Number(liquid.slow))||
     !(Number(liquid.slow)>0&&Number(liquid.slow)<1)||
     Number(liquid.dmg)>0||liquid.slide)return native.call(this);
   const was=this.inLiquid;this.inLiquid=false;
   try{return native.call(this);}
   finally{this.inLiquid=was;}
  }
  getSpeed._pkmsvvHoverWater=true;
  // A later hover-water install must preserve an already-installed Pippi
  // haste wrapper, otherwise Pippi can double-count the 10-25% movement buff.
  getSpeed._pkmsvvPippiHaste=native._pkmsvvPippiHaste===true;
  Object.defineProperty(proto,'spd',{...descriptor,get:getSpeed});
  return true;
 }
 installHoverWater();
 function frame(ts){
  if(ts-lastUI>=250){
   lastUI=ts;installHoverWater();installAutoPick();ensureArenaShinyGuard();installTouchAuto();ensureSpeed();refreshAutoSkillHighlight();ensureRanking();ensureSettings();ensureLevelup();
    const state=G.Game?.state,riftNow=riftActive();
    if(riftNow&&riftSpeedContext())riftPassage=true;
    if(fast&&state==='playing'&&(canSpeed()||speedOwnerSafe())&&
       (lastSpeedState!=='playing'||lastRiftState!==riftNow||
        ts-lastSpeedRepairTs>=750)){
     // Native Rift transitions may reset speed without changing Game.state.
     // Reassert at most once per 750 ms while the ORIGINAL safe solo battle
     // is still alive or the same party still has unanimous consent.
     applySpeed(rate);
     lastSpeedRepairTs=ts;
    }
    if(state==='playing'&&!riftNow&&G.PKMSVVQuickRegion?.active)riftPassage=false;
    lastSpeedState=state;lastRiftState=riftNow;
   // Royale already checks this from its native draw loop; avoid a duplicate.
   if(!G.Royale?.active&&(G.EggRush?.active||G.PKMSVVArenaSolo?.active||
     G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active)){
    G.PKMSVVEvo?.tryLiveCompetitive?.(G.Game?.player,G.Game?.st?.time||0);
   }
  }
  pollPadShortcuts();
  if(!playing()&&held)cancelHold();
  if(autoDash&&ts-lastCast>=180){lastCast=ts;castTowardsNearest();}
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(frame);
 }
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(frame);
 G.PKMSVVRuntimeControlsQA={padPanel,cycleSpeed,full,maxLevel,enabled,setEnabled,canSpeed,speedOwnerSafe,speedScope,riftActive,riftSpeedContext,arenaMatch,setSpeed,toggleDash,target,castTowardsNearest,ensureLevelup,installAutoPick,ensureArenaShinyGuard,canRanking,rankingRows,toggleRanking,ensureRanking,pollPadShortcuts,actionKey,ensureSettings,ensureSpeed,installTouchAuto,nativeDashHit,refreshAutoSkillHighlight,installHoverWater};
})();
