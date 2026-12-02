/* Original Web-inspired 3-second G-Max waves. Isolated PKMSVV QA only.
 * Official guide: https://pokesurvivor.com/en/powers/
 * Names/types are canonical; source name/type/fx/deco audit corroborates
 * most effect categories. Unresolved categories and all numeric tuning
 * below are provisional SVV adaptations, not a port of obfuscated code.
 * No new artwork, no persistent save writes, no extra currency generation.
 */
(function(root,factory){
 'use strict';const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root?.G)root.G.PKMSVVWebGmaxWavesQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 // dex, English move, type, effect, radius, damage coefficient, parameter.
 const rows=[
 [3,'Vine Lash','grass','heal',170,.60,.035],
 [6,'Wildfire','fire','burn',180,.80,2],
 [9,'Cannonade','water','slow',185,.72,.35],
 [12,'Befuddle','bug','stun',160,.64,.45],
 [25,'Volt Crash','electric','chain',190,.76,0],
 [52,'Gold Rush','normal','coin',175,.72,0],
 [68,'Chi Strike','fighting','shield',165,.75,.14],
 [94,'Terror','ghost','stun',180,.70,.55],
 [99,'Foam Burst','water','slow',165,.75,.40],
 [131,'Resonance','ice','shield',190,.65,.18],
 [133,'Cuddle','normal','stun',165,.65,.38],
 [143,'Replenish','normal','heal',165,.66,.045],
 [569,'Malodor','poison','poison',180,.73,2],
 [809,'Meltdown','steel','stun',175,.75,.50],
 [812,'Drum Solo','grass','stun',185,.84,.40],
 [815,'Fireball','fire','burn',185,.86,1],
 [818,'Hydrosnipe','water','chain',205,.98,0],
 [823,'Wind Rage','flying','pull',195,.72,125],
 [826,'Gravitas','psychic','slow',180,.70,.42],
 [834,'Stonesurge','water','slow',185,.74,.36],
 [839,'Volcalith','rock','burn',185,.80,1],
 [841,'Tartness','grass','poison',165,.74,2],
 [842,'Sweetness','grass','heal',170,.64,.04],
 [844,'Sandblast','ground','slow',190,.72,.36],
 [849,'Stun Shock','electric','chain',185,.74,0],
 [851,'Centiferno','fire','burn',185,.78,2],
 [858,'Smite','fairy','stun',175,.70,.50],
 [861,'Snooze','dark','stun',180,.69,.55],
 [869,'Finale','fairy','heal',180,.64,.05],
 [879,'Steelsurge','steel','shield',185,.70,.16],
 [884,'Depletion','dragon','chain',195,.78,0],
 [892,'One Blow','dark','shield',175,.86,.12]
 ];
 const catalog=Object.freeze(Object.fromEntries(rows.map(([dex,name,type,effect,radius,damage,param])=>[dex,Object.freeze({dex,name:'G-Max '+name,type,effect,radius,damage,param})])));
 const COLORS={normal:'#eadba7',fire:'#ff7137',water:'#57b9ff',grass:'#77d95f',bug:'#a8c94b',electric:'#ffe86a',fighting:'#f68b63',ghost:'#ad82ec',ice:'#9bf0ff',poison:'#c27ae5',steel:'#b9c9d8',flying:'#a6dbff',psychic:'#f698db',rock:'#d0ac6d',ground:'#e4bb76',dark:'#9c81bb',fairy:'#ffafcf',dragon:'#a794ff'};
 const n=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 function forGame(G){
  const runs=new WeakMap();
  const raid=p=>G.PKMSVVRaidPartyQA?.powerLoadout?.(p)==='gigantamax';
  const active=p=>!!(G.PKMSVV_WEB_GMAX_QA?.enabled&&p&&!p.dead&&p._pkmsvvSpecialPowerActive==='gigantamax'&&
   (raid(p)||(p===G.Game?.player&&!p.remote&&!p.lanBot&&G.PKMSVVQuickRegion?.active===true))&&!G.Coop?.active&&!G.Royale?.active&&!G.EggRush?.active&&!G.Arena?.active&&
   !G.PKMSVVArenaSolo?.active&&!G.PKMSVVChampionArena?.active&&!G.PKMSVVArenaPvp?.active&&!G.PKMSVVBerryRescue?.active&&!G.PKMSVVFossilExpedition?.session&&!G.Judgment?.active&&!G.Rift?.inArena);
  const valid=e=>!!(e&&!e.dead&&!e.remote&&!e.friendly&&!e.pkmsvvFriendly&&!e.isSupport&&!e.arceus&&!e.judge&&Number.isFinite(e.hp)&&e.hp>0&&typeof e.hurt==='function');
  const boss=e=>!!(e.boss||e.legend||e.legendary||e.eterna||e.ecore||e.pkmsvvFossilRotomBoss);
  function begin(p,dex){
   if(!active(p)||!catalog[dex]||p.dex!==dex||runs.has(p))return false;
   runs.set(p,{dex,elapsed:0,next:3,count:0,shieldUntil:0,shield:0,last:null});
   return true;
  }
  function end(p){return !!p&&runs.delete(p);}
  function shield(p){
   const r=p&&runs.get(p);
   return active(p)&&r?.dex===p.dex&&r.elapsed<r.shieldUntil?r.shield:0;
  }
  function state(p){
   const r=p&&runs.get(p);
   return r?{dex:r.dex,elapsed:r.elapsed,next:r.next,count:r.count,shield:shield(p),last:r.last?{...r.last}:null}:null;
  }
  function pulse(p,r){
   const def=catalog[r.dex],color=COLORS[def.type]||'#f191ef';
   const nearby=Array.from(new Set(G.EnemyMgr?.queryCircle?.(p.x,p.y,def.radius)||[]))
    .filter(e=>valid(e)&&Math.hypot(e.x-p.x,e.y-p.y)<=def.radius)
    .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,6);
   const last={name:def.name,effect:def.effect,hits:0,damage:0,status:0,healed:0,shield:0,coins:0};
   G.FX?.ring?.(p.x,p.y,10,def.radius,color,.55,6);
   G.FX?.burst?.(p.x,p.y-(p.bodyH||0)*.5,color,18,145);
   const power=60*Math.max(0,n(p.atk))*def.damage*(1+clamp(n(p.level),0,100)*.04);
   let chainIndex=0;
   for(const e of nearby){
    const heavy=boss(e),mult=G.Types?.mult?G.Types.mult(def.type,e.types||[]):1;
    if(!Number.isFinite(mult)||mult<=0)continue;
    const dmg=power*mult*(heavy?.5:1)*(def.effect==='chain'?Math.max(.45,1-.12*chainIndex++):1);
    if(!(dmg>0))continue;
    const before=e.hp;
    e.hurt(dmg,color,e.x-p.x,e.y-p.y,0,G.Types?.label?.(mult));
    const applied=clamp(before-n(e.hp,before),0,before);
    if(applied<=0)continue;
    last.hits++;last.damage+=applied;
    if(raid(p))G.PKMSVVLegendaryRaidCombatQA?.recordSkillHit(p,e,{id:'gmax-power-'+r.dex,name:def.name},before);
    if(Number.isFinite(p.dmgDealt))p.dmgDealt+=applied;
    if(e.dead)continue;
    switch(def.effect){
     case 'burn': if(typeof e.applyBurn==='function'){e.applyBurn(heavy?1:def.param);last.status++;}break;
     case 'poison': if(typeof e.applyPoison==='function'){e.applyPoison(heavy?1:def.param);last.status++;}break;
     case 'slow': if(typeof e.applySlow==='function'){e.applySlow(heavy?Math.min(.15,def.param):def.param,heavy?.45:1.35);last.status++;}break;
     case 'stun': if(typeof e.applyStun==='function'){e.applyStun(heavy?Math.min(.12,def.param):def.param);last.status++;}break;
     case 'pull': if(!heavy&&Number.isFinite(e.kx)&&Number.isFinite(e.ky)){
      const dx=p.x-e.x,dy=p.y-e.y,dist=Math.hypot(dx,dy)||1;
      e.kx=clamp(e.kx+dx/dist*def.param,-350,350);e.ky=clamp(e.ky+dy/dist*def.param,-350,350);last.status++;
     }break;
     case 'chain': G.FX?.ring?.(e.x,e.y,5,30,color,.25,3);last.status++;break;
     // Gold Rush intentionally pays zero coins in this QA. Keep economic
     // reward policy separate, not an unbounded repeatable payout.
     case 'coin': G.FX?.burst?.(e.x,e.y,'#ffd23f',6,80);break;
    }
   }
   if(def.effect==='heal'&&typeof p.heal==='function'){
    const hp=p.hp;p.heal(Math.max(0,p.maxHp*def.param));last.healed=Math.max(0,p.hp-hp);
   }
   if(def.effect==='shield'){
    r.shield=def.param;r.shieldUntil=Math.min(12,r.elapsed+2);last.shield=shield(p);
   }
   r.count++;r.last=last;
  }
  function tick(p,dt){
   const r=p&&runs.get(p);if(!r)return false;
   if(!active(p)||r.dex!==p.dex||['ui','over'].includes(G.Game?.state)){end(p);return false;}
   if(G.Game?.state!=='playing'||!Number.isFinite(dt)||dt<=0)return false;
   r.elapsed=Math.min(12,r.elapsed+dt);
   if(r.elapsed+1e-7<r.next||r.next>12)return false;
   // At ordinary fixed timesteps: 3, 6, 9, 12s. Tab suspension
   // must not replay multiple missed waves as a damage burst.
   r.next=Math.min(15,(Math.floor((r.elapsed+1e-7)/3)+1)*3);
   pulse(p,r);return true;
  }
  return Object.freeze({catalog,begin,end,tick,shield,state});
 }
 return {catalog,forGame};
});
