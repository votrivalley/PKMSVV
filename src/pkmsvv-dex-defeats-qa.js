/* Explore-only Pokédex defeat and Recruitment gate — isolated QA only.
 * Ordinary encounters outside Explore never reveal new species. Actual
 * awarded eggs and validated Raid awards are independent discovery sources.
 * Current profile is never overwritten on failed Gacha or defeat save.
 * Old owned collections are grandfathered because historical defeated IDs
 * were not recorded; we never invent a fake enemy-kill history.
 */
(function(){
 'use strict';
 if(typeof G==='undefined')return;
 const own=(s,k)=>Object.prototype.hasOwnProperty.call(s||{},k);
 const dexId=n=>Number.isInteger(Number(n))&&Number(n)>0&&Number(n)<=1025?Number(n):null;
 const L=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 function legacyProfile(s){
  const count=Object.keys(s?.owned||{}).length;
  return count>5 || (Number(s?.stats?.runs)||0)>0;
 }
 function unlocked(s,dex){
  const id=dexId(dex);if(!id||!s)return false;
  if(G.PKMSVVBigUpdateQA?.eggDiscovered?.(s,id)||G.PKMSVVLegendaryRaidRewardsQA?.discovered?.(s,id))return true;
  // Old sighting flags remain in saves for backup compatibility, but NO LONGER unlock new entries.
  if(own(s,'pkmsvvDefeatedDex'))return !!s.pkmsvvDefeatedDex?.[id];
  // Legacy migration: don't erase previously earned collection progress.
  return legacyProfile(s)&&!!(s.owned?.[id]||s.shiny?.[id]);
 }
 function canRecruit(s,dex){
  const policy=G.PKMSVVBigUpdateQA?.eggGachaPolicy?.(s,dex);
  return typeof policy==='boolean'?policy:unlocked(s,dex);
 }
 function ensureLedger(s){
  if(own(s,'pkmsvvDefeatedDex')){
   const value=s.pkmsvvDefeatedDex;
   if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid defeated Pokédex');
   return {...value};
  }
  const previous=legacyProfile(s);
  return previous?Object.fromEntries(Object.keys(s.owned||{}).concat(Object.keys(s.shiny||{}))
   .map(dexId).filter(Boolean).map(id=>[id,true])):{};
 }
 function exploreContext(){
  const region=G.PKMSVVQuickRegion;
  return region?.active===true&&
   Number.isInteger(region.selectedRegion)&&region.selectedRegion>=0&&
   !G.Coop?.active&&!G.PKMSVVChampionArena?.active&&
   !G.PKMSVVArenaSolo?.active&&!G.PKMSVVArenaPvp?.active&&
   !G.Royale?.active&&!G.EggRush?.active;
 }
 function inExplore(){return G.Game?.state==='playing'&&exploreContext();}
 // A combat tick can open a choice or level-up before its remaining hits or
 // manager settlement finish. Require the same live Explore context and an
 // actual native death, not a sighting or menu action.
 function nativeExploreDeath(){return ['playing','levelup','choice'].includes(G.Game?.state)&&exploreContext();}
 function isDefeatable(e){
  return !!e&&!e.remote&&!e.pkmsvvBossGuard&&!e.def?.pkmsvvBossGuard&&
   e.pkmsvvGuardianOf===undefined&&e.def?.pkmsvvGuardianOf===undefined&&
   !e.pkmsvvFriendly&&!e.friendly&&!e.isSupport&&!e.isPlayer&&
   !e.def?.pkmsvvFriendly&&!e.def?.friendly;
 }
 function persistDefeat(s,dex){
  const id=dexId(dex),db=G.DB;
  if(!id||!G.DEX_BY?.[id]||!s||db?.guest||db?.save!==s||G.PKMSVVBigUpdateQA?.isEggOnly?.(id))return false;
  if(unlocked(s,id))return false;
  const previous=s.pkmsvvDefeatedDex,had=own(s,'pkmsvvDefeatedDex');
  try{
   const next=ensureLedger(s);next[id]=true;
   s.pkmsvvDefeatedDex=next;
   if(db?.save===s&&db?.commit?.(true)===false)throw Error('Defeat ledger persistence failed');
   return true;
  }catch(err){
   if(had)s.pkmsvvDefeatedDex=previous;
   else delete s.pkmsvvDefeatedDex;
   console.warn('[Pokédex defeat ledger] save unchanged',err);
   return false;
  }
 }

 function markDefeated(s,dex){return inExplore()&&persistDefeat(s,dex);}
 // Only the ACTUAL player's completed evolution history registers the new form.
 function markEvolved(s,from,to,pl){
  const source=dexId(from),target=dexId(to);
  if(!source||!target||source===target||!pl||pl.remote||
   pl!==G.Game?.player||Number(pl.dex)!==target)return false;
  const hist=pl.pkmEvoHistory;
  if(!Array.isArray(hist)||!hist.some(x=>Number(x?.from)===source&&Number(x?.to)===target))return false;
  if(G.PKMSVVBigUpdateQA?.eggEvolutionParent?.(target))
   return G.PKMSVVBigUpdateQA.markEggEvolution(s,source,target,pl);
  return persistDefeat(s,target);
 }
 // Compiled 2.0 has closure-local evolve(); polling the engine's real tick
 // observes its authentic history without modifying the pinned game bundle.
 const seenEvolution=new WeakMap();
 function observeEvolution(pl){
  if(!pl||pl!==G.Game?.player||pl.remote)return false;
  const hist=pl.pkmEvoHistory;
  if(!Array.isArray(hist)||!hist.length)return false;
  const row=hist[hist.length-1];
  if(!row||Number(row.to)!==Number(pl.dex))return false;
  const stamp=hist.length+':'+row.from+':'+row.to+':'+row.at;
  if(seenEvolution.get(pl)===stamp)return false;
  seenEvolution.set(pl,stamp);
  return markEvolved(G.DB?.save,row.from,row.to,pl);
 }
 function installEvolution(){
  const evo=G.PKMSVVEvo;
  if(!evo||typeof evo.tick!=='function')return false;
  if(!evo.tick._pkmsvvDexEvolution){
   const previous=evo.tick;
   function tick(pl,...args){const result=previous.call(this,pl,...args);observeEvolution(pl);return result;}
   tick._pkmsvvDexEvolution=true;evo.tick=tick;
  }
  if(typeof evo.evolve==='function'&&!evo.evolve._pkmsvvDexEvolution){
   const previous=evo.evolve;
   function evolve(pl,r,...args){const result=previous.call(this,pl,r,...args);if(result)observeEvolution(pl);return result;}
   evolve._pkmsvvDexEvolution=true;evo.evolve=evolve;
  }
  return true;
 }

 // Sightings do not create progress. Do not hook EnemyMgr.add/update.

 const witnessed=new WeakMap();
 function settleNativeDeath(e,record){
  if(!record||G.DB?.save!==record.profile||!e?.dead||!isDefeatable(e))return false;
  return persistDefeat(record.profile,record.dex);
 }
 function installEnemy(){
  const proto=G.Enemy?.prototype;
  if(!proto||typeof proto.die!=='function'||proto.die._pkmsvvDexDefeats)return false;
  const prior=proto.die;
  const wrapped=function(...args){
   const wasDead=!!this.dead;
   const validExploreKill=nativeExploreDeath()&&isDefeatable(this);
   const dex=dexId(this.dex??this.def?.dex),profile=G.DB?.save;
   try{return prior.apply(this,args);}
   finally{
    // The last boss may synchronously end the run in die(). Trust the
    // pre-death snapshot, including a failed first save attempt.
    if(!wasDead&&this.dead)G.PKMSVVBigUpdateQA?.recordArenaDefeat?.(this);
    if(validExploreKill&&!wasDead&&this.dead&&dex&&profile){
     const record={profile,dex};
     witnessed.set(this,record);
     settleNativeDeath(this,record);
    }
   }
  };
  wrapped._pkmsvvDexDefeats=true;
  proto.die=wrapped;return true;
 }
 // Native EnemyMgr.update calls Progress.kill when it removes a real dead
 // enemy. Cover lethal paths that bypass die(), and retry a witnessed death
 // if its first immediate commit failed. Never count fleeing/despawned,
 // guardian-dissolve, remote or non-Explore actors. No extra reward or XP.
 function installProgress(){
  const progress=G.Progress;
  if(!progress||typeof progress.kill!=='function'||progress.kill._pkmsvvDexDefeats)return false;
  const previous=progress.kill;
  function kill(e,...args){
   G.PKMSVVBigUpdateQA?.recordArenaDefeat?.(e);
   const valid=e?.dead===true&&isDefeatable(e);
   const captured=valid?witnessed.get(e):null;
   const native=valid&&nativeExploreDeath()&&typeof e.hp==='number'&&e.hp<=0?
    {profile:G.DB?.save,dex:dexId(e.dex??e.def?.dex)}:null;
   try{return previous.call(this,e,...args);}
   finally{
    const record=captured||native;
    if(record?.profile&&record.dex)settleNativeDeath(e,record);
    if(captured)witnessed.delete(e);
   }
  }
  kill._pkmsvvDexDefeats=true;progress.kill=kill;return true;
 }
 // The native Recruitment screen answers ANY null pull with "not enough tickets", which overwrote the
 // real reason (empty Pokédex generation, storage problem...). Remember our reason and show that instead.
 function refuse(text,ms){const g=G.Gacha;if(g)g._pkmsvvRefusal={text,at:Date.now()};G.UI?.toast?.(text,ms);}
 function installTicketToastGuard(){
  const ui=G.UI;if(!ui||typeof ui.toast!=='function'||ui.toast._pkmsvvTicketGuard)return;
  const previous=ui.toast;
  const guard=function(message,...rest){
   if(typeof message==='string'&&/^(No tienes tickets suficientes|Không đủ vé|Not enough tickets)/.test(message)){
    const r=G.Gacha?._pkmsvvRefusal;
    if(r&&Date.now()-r.at<1500)return previous.call(this,r.text,...rest);
    // Tickets present but Gacha refused: never claim the tickets are missing.
    const t=G.DB?.save?.tickets;
    if(G.DB?.guest&&t&&(t.t1>0||t.t10>0))
     return previous.call(this,L('Chế độ khách không thể Chiêu mộ. Hãy tạo hồ sơ để quay.','Guest mode cannot recruit. Create a profile first.'),...rest);
   }
   return previous.call(this,message,...rest);
  };
  guard._pkmsvvTicketGuard=true;ui.toast=guard;
 }
 function installGacha(){
  const gacha=G.Gacha;if(!gacha||typeof gacha.pull!=='function'||gacha.pull._pkmsvvDexDefeats)return false;
  const previous=gacha.pull,previousPool=gacha.pool;
  gacha.pool=function(...args){
   const all=previousPool?.apply(this,args)||[];
   return Array.isArray(all)?all.filter(m=>canRecruit(G.DB?.save,m?.dex)):all;
  };
  const wrapped=function(s,...args){
   const originals=G.DEX;
   if(!s||!Array.isArray(originals))return previous.apply(this,arguments);
   const gen=Number(args[1]);
   const selectedGen=Number.isInteger(gen)&&gen>=1&&gen<=9?gen:0;
   const allowed=originals.filter(p=>canRecruit(s,p?.dex));
   // A Gen tab MUST NOT borrow an unlocked Pokémon from another generation.
   // Guard before the native paid pull, so tickets, pity and save are intact.
   const available=selectedGen?allowed.filter(p=>Number(p.gen??G.DEX_BY?.[p.dex]?.gen)===selectedGen):allowed;
   if(!available.length){
    const names=['','Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea'];
    const where=names[selectedGen]||'';
    refuse(selectedGen?
     L('Bạn chưa có Pokémon nào thuộc '+where+' trong Pokédex. Hãy hạ gục hoặc tiến hóa để mở khóa!',
       'You have no '+where+' Pokémon unlocked in your Pokédex. Defeat or evolve one first!'):
     L('Chỉ Pokémon đã mở trong Pokédex mới có thể Chiêu mộ. Hãy hạ gục hoặc tiến hóa để mở!',
       'Only Pokédex-unlocked Pokémon can be recruited. Defeat or evolve one first!'),3400);
    return null;
   }
   if(!allowed.length){
    refuse(L('Hãy hạ Pokémon trong Khám phá hoặc tiến hóa để mở Chiêu mộ!','Defeat Pokémon in Explore or evolve to unlock Recruitment!'),2600);
    return null;
   }
   // Native Gacha's private rarity pool reads G.DEX synchronously. Temporarily
   // scope that collection to defeated species; always restore, even on throw.
   try{
    // Scope the actual prize list to the chosen Gen, not merely the global
    // unlocked Dex. Even a native Gacha implementation that ignores the gen
    // argument can never award a Pokémon from another tab.
    G.DEX=available;
    if(G.DEX!==available)throw Error('Dex gate could not be installed');
    const res=previous.apply(this,arguments);
    if(res&&(!Array.isArray(res)||res.some(x=>!canRecruit(s,x.dex)||
       (selectedGen&&Number(G.DEX_BY?.[x.dex]?.gen)!==selectedGen))))
     throw Error('Gacha tried to award undiscovered Pokémon');
    if(!res)refuse(L('Chưa có Pokémon đủ điều kiện cho lượt quay này; vé được giữ nguyên.',
     'No eligible Pokémon for this pull; your ticket was not spent.'),2700);
    return res;
   }catch(err){
    console.warn('[Pokédex Gacha gate] refusing unsafe purchase',err);
    if(/storage guard|Persistence failed|quota/i.test(err?.message)){
     setTimeout(()=>refuse(L('Không lưu được PokéBox. Vé vẫn còn. Hãy sao lưu rồi giải phóng dung lượng.','Could not save PokéBox. Tickets kept. Back up and free storage.'),4500),0);
     return null;
    }
    refuse(L('Không thể quay ở nhóm đã mở. Không trừ vé.',
     'No unlocked species in this rarity group. No ticket charged.'),2700);
    return null;
   }finally{G.DEX=originals;}
  };
  wrapped._pkmsvvDexDefeats=true;gacha.pull=wrapped;
  return true;
 }
 function install(){const enemy=installEnemy(),gacha=installGacha();installTicketToastGuard();installProgress();installEvolution();return enemy&&gacha;}
 install();
 G.PKMSVVDexDefeats={unlocked,canRecruit,markDefeated,markEvolved,observeEvolution,installEvolution,inExplore,isDefeatable,ensureLedger,install,legacyProfile};
})();