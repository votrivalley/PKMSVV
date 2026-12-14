/* PKMSVV — Dynamax steady sprite. Render-only; keep native damage and timers. */
G.PKMSVVDynamaxVisual=(()=>{
 'use strict';
 const playerProto=G.Player?.prototype,animProto=G.Sprites?.Animator?.prototype;
 if(typeof playerProto?.draw!=='function'||typeof animProto?.draw!=='function')
  throw Error('Dynamax visual requires native draw functions');
 if(playerProto.draw._pkmsvvDynamaxVisual||animProto.draw._pkmsvvDynamaxVisual)
  throw Error('Dynamax visual installed twice');
 function selectedDmax(p){
  if(!p||p.dead)return false;
  if(p._pkmsvvSpecialPowerActive==='dynamax'||p._pkmsvvRaidDmaxVisual)return true;
  if(G.PKMSVVRaidPartyQA?.selectedPower?.(p)==='dynamax')return true;
  return p===G.Game?.player&&G.PKMSVVSpecialPowerQA?.state?.(p)?.id==='dynamax';
 }
 // The original invulnerability indicator toggles alpha 1/.45 at 18 Hz.
 // Keep the native hurt/softFlash color, aura and effects; only eliminate
 // that opacity alternation for a real Dynamax-equipped battle actor.
 function transformed(p){
  return !!p&&!p.dead&&(['dynamax','gigantamax'].includes(p._pkmsvvSpecialPowerActive)||p._pkmsvvRaidDmaxVisual);
 }
 function stableAlpha(p,alpha){
  return alpha===.45&&p?.invuln>0&&(selectedDmax(p)||transformed(p))?1:alpha;
 }
 let owner=null;
 const drawPlayer=playerProto.draw,drawAnimator=animProto.draw;
 function playerDraw(...args){
  const prior=owner;owner=this;
  try{return drawPlayer.apply(this,args);}finally{owner=prior;}
 }
 function animatorDraw(ctx,x,y,options,...args){
  // The main sprite (including an alternate costume animator) is drawn
  // at the player coordinates. Do not modify enemy or auxiliary art,
  // menu previews, or unrelated alpha/fade effects.
  if(owner&&x===owner.x&&y===owner.y&&options){
   const alpha=stableAlpha(owner,options.alpha);
   const flash=transformed(owner)&&options.flash===true?false:options.flash;
   if(alpha!==options.alpha||flash!==options.flash)return drawAnimator.call(this,ctx,x,y,{...options,alpha,flash},...args);
  }
  return drawAnimator.call(this,ctx,x,y,options,...args);
 }
 playerDraw._pkmsvvDynamaxVisual=true;animatorDraw._pkmsvvDynamaxVisual=true;
 playerProto.draw=playerDraw;animProto.draw=animatorDraw;
 return Object.freeze({selectedDmax,stableAlpha});
})();
