/* Local regional encounter QA. Automatic solo Explore encounters in the
 * isolated roster build only. No public distribution, shop or network.
 */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.G)root.G.PKMSVVRegionalEncountersQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const REGION=Object.freeze({alola:6,galar:7,hisui:7,paldea:8});
 // Provisional tuning, not production balance. Preserve native spawn cap.
 const POLICY=Object.freeze({first:120,interval:90,backoff:8,last:1790,maxPerRun:12,shinyChance:1/64});
 const fail=msg=>{throw Error('Regional encounter: '+msg);};
 function rarityAt(t){return t>=900?5:t>=600?4:t>=300?3:2;}
 function eligible(forms,index,t){
  if(![6,7,8].includes(index)||!Number.isFinite(t)||t<POLICY.first||t>POLICY.last)return [];
  return forms.filter(f=>REGION[f.region]===index&&Number.isInteger(f.mon?.rarity)&&f.mon.rarity>=1&&f.mon.rarity<=rarityAt(t));
 }
 function choose(forms,index,t,owned,random=Math.random){
  const all=eligible(forms,index,t);
  if(!all.length)return null;
  const records=new Map(owned.map(r=>[r.formId,r]));
  const sample=xs=>{const r=random();if(!Number.isFinite(r)||r<0||r>=1)fail('invalid random sample');return xs[Math.floor(r*xs.length)];};
  const roll=random();if(!Number.isFinite(roll)||roll<0||roll>=1)fail('invalid shiny roll');
  const shinies=all.filter(f=>f.shiny===true);
  const shiny=roll<POLICY.shinyChance&&shinies.length>0;
  const pool=shiny?shinies:all;
  const missing=pool.filter(f=>!records.get(f.id)?.[shiny?'shiny':'normal']);
  const f=sample(missing.length?missing:pool);
  return {baseDex:f.baseDex,formId:f.id,shiny};
 }
 function forGame(G){
  const records=new WeakMap(),pending=new Map(),schedules=new WeakMap(),MAX_PENDING=32;
  const actors=()=>G.PKMSVVRegionalActorsQA,ownership=()=>G.PKMSVVRegionalOwnershipQA;
  function local(){return G.DB?.mode==='local'&&!G.DB?.guest&&!!G.DB?.save;}
  function context(){
   const region=G.PKMSVVQuickRegion,index=region?.selectedRegion,p=G.Game?.player;
   if(!local()||G.Game?.state!=='playing'||region?.active!==true||!Number.isInteger(index)||!p||p.dead||p.remote||
      G.Coop?.active||G.Rift?.inArena||G.Judgment?.active||G.PKMSVVChampionArena?.active||
      G.PKMSVVArenaSolo?.active||G.PKMSVVArenaPvp?.active||G.Arena?.active||G.Royale?.active||G.EggRush?.active)
    return null;
   return {index,p,profile:G.DB.save};
  }
  function validActor(e,r){
   const i=r.identity;
   return actors()?.isEnemy(e)===true&&e.regionalIdentity===r.actorIdentity&&e.dex===i.formId&&e.def?.dex===i.formId&&
     e.anim?.dex===i.formId&&e.shiny===i.shiny&&e.anim?.shiny===i.shiny&&
     !e.remote&&!e.boss&&!e.legend&&!e.judge&&!e.friendly&&!e.pkmsvvFriendly;
  }
  function isRegionEnemy(e,index){
   // Keep identity across pauses, levelups and temporary Rift transitions;
   // actual capture still requires the narrower live solo Explore context.
   const r=records.get(e),region=G.PKMSVVQuickRegion;
   return !!r&&local()&&region?.active===true&&region.selectedRegion===index&&r.index===index&&
    r.profile===G.DB.save&&r.player===G.Game?.player&&validActor(e,r);
  }
  function spawn(identity,x,y){return spawnAt(identity,x,y,null);}
  function spawnAt(identity,x,y,natural){
   const c=context();if(!c)fail('active solo Explore required');
   const f=actors().resolve(identity);
   if(REGION[f.region]!==c.index)fail('wrong region');
   if(pending.size>=MAX_PENDING)fail('retry unsaved captures first');
   const limit=natural?G.Camera.outerRadius()+120:360;
   if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(limit)||Math.hypot(x-c.p.x,y-c.p.y)>limit||
      (natural&&G.Camera.sees(x,y,32)))fail('invalid encounter position');
   const def={hp:Math.max(25,Math.round(f.mon.hp)),spd:f.mon.spd*.55,dmg:Math.max(1,f.mon.atk*4),xp:0,behavior:'chase'};
   const scale=natural?G.Enemies.scale(natural.time):{hp:1,spd:1,dmg:1};
   if(natural&&f.mon.rarity===5)scale.hp*=1.7;
   const e=actors().createEnemy(identity,def,x,y,scale);
   if(!G.World.isFree(x,y,Math.max(12,e.r)))fail('blocked encounter position');
   const uuid=globalThis.crypto?.randomUUID?.();
   if(typeof uuid!=='string'||!/^[a-f0-9-]{36}$/.test(uuid))fail('receipt entropy unavailable');
   const event={receipt:'regional:'+uuid+':1',baseDex:f.baseDex,formId:f.id,shiny:identity.shiny};
   const r={index:c.index,profile:c.profile,player:c.p,identity:{baseDex:f.baseDex,formId:f.id,shiny:identity.shiny},
     actorIdentity:e.regionalIdentity,event,state:'armed',natural:!!natural};
   records.set(e,r);
   try{
    G.EnemyMgr.add(e);
    if(G.EnemyMgr.get(e.id)!==e||!isRegionEnemy(e,c.index))fail('native manager identity changed');
    return e;
   }catch(err){records.delete(e);throw err;}
  }
  function notify(vi,en){try{G.UI?.toast?.(G.I18n?.lang==='en'?en:vi,3200);}catch(_){}}
  function pendingCount(){return [...pending.values()].filter(r=>r.profile===G.DB?.save).length;}
  function settle(r){
   if(r.profile!==G.DB?.save||!local())return false;
   let result;
   try{
    const api=ownership(),i=r.identity;
    const existing=api.owned(r.profile[api.FIELD]).find(x=>x.formId===i.formId);
    // Natural encounters grant a new variant only. Each new ordinary capture keeps its receipt for per-form Rank.
    // Repeated Shiny never creates ordinary materials or pays currency.
    result=r.natural&&i.shiny&&existing?.shiny?
     {changed:false,unlocked:false,alreadyOwned:true}:api.persistLocalReceipt(r.event);
   }catch(_){
    const first=r.state!=='pending';r.state='pending';pending.set(r.event.receipt,r);
    if(first)notify('Chưa lưu được hình thái. Giữ game mở và thử lưu lại trong PokéBox.','Form not saved. Keep the game open and retry in PokéBox.');
    return false;
   }
   r.state='settled';pending.delete(r.event.receipt);
   if(r.natural){
    const f=actors().resolve(r.identity),name=G.DEX_BY[f.baseDex].name+' '+f.region+(r.identity.shiny?' ✨':'');
    if(result.unlocked)notify('Đã thu phục '+name+'!','Recruited '+name+'!');
    else notify(name+' đã có trong PokéBox.',name+' is already in your PokéBox.');
   }
   return result;
  }
  // Native spawner invokes this after the normal boss check, before its
  // ordinary horde loop. At most one extra live encounter within the cap.
  function maybeSpawn(t,pl,point,cap){
   const c=context();
   if(!c||c.p!==pl||![6,7,8].includes(c.index)||!Number.isFinite(t)||t<0||
      t>POLICY.last||!Number.isFinite(cap)||typeof point!=='function')return null;
   let q=schedules.get(pl);
   if(!q||q.profile!==c.profile||q.index!==c.index){
    q={profile:c.profile,index:c.index,next:POLICY.first,last:0,count:0,active:null,retryAt:0};
    schedules.set(pl,q);
   }
   if(t<q.last)return null;
   q.last=t;
   if(pendingCount()&&t>=q.retryAt){q.retryAt=t+5;retryPending();}
   if(pendingCount()||t<q.next||q.count>=POLICY.maxPerRun||
      G.EnemyMgr.count>=cap||G.EnemyMgr.bossAlive()||
      (q.active&&!q.active.dead&&G.EnemyMgr.get(q.active.id)===q.active))return null;
   q.next=t+POLICY.backoff;
   try{
    const api=ownership(),owned=api.owned(c.profile[api.FIELD]);
    const identity=choose(G.PKMSVV_REGIONAL_FORMS_QA.forms,c.index,t,owned);
    if(!identity)return null;
    const f=actors().resolve(identity);
    for(let i=0;i<8;i++){
     const pt=point(f.id);
     if(!Array.isArray(pt)||pt.length!==2||!pt.every(Number.isFinite)||G.Camera.sees(pt[0],pt[1],32)||
        !G.World.isFree(pt[0],pt[1],Math.max(12,G.Sprites.bodyRadius(f.id,1))))continue;
     const e=spawnAt(identity,pt[0],pt[1],{time:t});
     q.active=e;q.count++;q.next=t+POLICY.interval;
     const name=G.DEX_BY[f.baseDex].name+' '+f.region+(identity.shiny?' ✨':'');
     try{G.Spawner.say(((typeof G!=='undefined'?G:globalThis.G)?.PKMSVVLocale?.text?.(name+' xuất hiện gần đây!',name+' appeared nearby!')??(G.I18n?.lang==='en'?name+' appeared nearby!':name+' xuất hiện gần đây!')),3.5,true);}catch(_){}
     return e;
    }
   }catch(err){console.warn('[Regional encounter QA] spawn deferred',err.message);}
   return null;
  }
  function schedule(pl=G.Game?.player){
   const q=pl&&schedules.get(pl);
   return q?{count:q.count,next:q.next,activeId:q.active?.id??null,index:q.index}:null;
  }
  // Called only at native Enemy.die after dead=true, before generic loot
  // and onShinyCaught. A tagged regional enemy must NEVER fall through to
  // national ownership, even when a capture fails or is out of scope.
  function onDeath(e){
   if(actors()?.isEnemy(e)!==true)return false;
   const r=records.get(e),c=context();
   if(!r||r.state!=='armed'||!c||!validActor(e,r)||c.profile!==r.profile||
      c.p!==r.player||c.index!==r.index||e.dead!==true||!(e.hp<=0)||G.EnemyMgr?.get(e.id)!==e)
    return true;
   if(pending.size>=MAX_PENDING){r.state='rejected';return true;}
   r.state='defeated';settle(r);return true;
  }
  function retryPending(){
   if(!local())return {saved:0,pending:0};
   let saved=0,left=0;
   for(const r of [...pending.values()]){
    if(r.profile!==G.DB.save)continue;
    if(settle(r))saved++;else left++;
   }
   return {saved,pending:left};
  }
  function status(e){return records.get(e)?.state||null;}
  return Object.freeze({spawn,maybeSpawn,schedule,isRegionEnemy,onDeath,retryPending,pendingCount,status});
 }
 return {REGION,POLICY,rarityAt,eligible,choose,forGame};
});
