'use strict';
// Only the visual renderer gets a different sprite ID. Native Animator,
// actor identity, hitbox, timing, stats, moves and network packets stay intact.
function create(G,policy,storage){
 const catalog=policy.catalog,byDex=new Map(catalog.map(s=>[s.dex,s])),runs=new WeakMap();
 const prefix='pkmsvvWinterCostumeWear2026:';
 const L=(vi,en)=>G.I18n?.lang==='en'?en:vi;
 const profile=s=>Number.isSafeInteger(s?.created)&&s.created>=0?String(s.created):null;
 const slot=(s,dex,shiny)=>profile(s)===null?null:prefix+profile(s)+':'+dex+':'+(shiny?'s':'n');
 const artOf=s=>G.PKMSVV_WINTER_COSTUME_ART?.[s?.id];
 function winter(s){try{return G.PKMSVVBigUpdateQA?.winterStatus?.(s)||'locked';}catch(_){return 'invalid';}}
 function eligible(s,dex,shiny){
  const skin=byDex.get(dex),art=artOf(skin);
  return !!(skin&&policy.available(s,skin.id,{dex,shiny,winterStatus:winter(s),art})&&G.DEX_BY?.[dex]&&!G.DEX_BY[art.spriteId]&&G.SPRITE_META?.[art.spriteId]?.a?.Idle&&(!shiny||G.Sprites?.hasShiny?.(art.spriteId)===true));
 }
 function selected(s,dex,shiny=false){
  if(typeof shiny!=='boolean'||!eligible(s,dex,shiny))return null;
  const skin=byDex.get(dex),key=slot(s,dex,shiny);
  if(!key)return null;
  try{return storage?.getItem(key)===skin.id?artOf(skin):null;}catch(_){return null;}
 }
 function wear(s,dex,shiny,on){
  if(s!==G.DB?.save||G.DB?.mode!=='local'||G.DB?.guest||G.Game?.state!=='ui'||typeof shiny!=='boolean'||typeof on!=='boolean'||!eligible(s,dex,shiny))return false;
  const key=slot(s,dex,shiny);if(!key||!storage)return false;
  try{if(on)storage.setItem(key,byDex.get(dex).id);else storage.removeItem(key);return (selected(s,dex,shiny)!==null)===on;}catch(_){return false;}
 }
 function preview(it,s=G.DB?.save){
  if(!it||!Number.isInteger(it.dex)||typeof it.shiny!=='boolean')return it?.dex;
  return selected(s,it.dex,it.shiny)?.spriteId||it.dex;
 }
 function scope(p){
  return !!(p&&!p.remote&&!p.lanBot&&!p.regionalIdentity&&G.DB?.mode==='local'&&!G.DB?.guest&&G.PKMSVVQuickRegion?.active===true&&
   !G.Coop?.active&&!G.Royale?.active&&!G.EggRush?.active&&!G.Arena?.active&&!G.PKMSVVArenaSolo?.active&&!G.PKMSVVChampionArena?.active&&!G.PKMSVVArenaPvp?.active&&!G.PKMSVVBerryRescue?.active&&!G.PKMSVVFossilExpedition?.session&&!G.PKMSVVRaidPartyQA?.groupActive?.()&&!G.PKMSVVLegendaryRaidCombatQA?.lobbyLoadout?.());
 }
 function begin(s,p,coop){
  if(!p)return false;
  runs.delete(p);
  if(coop||s!==G.DB?.save||!scope(p))return false;
  const a=selected(s,p.dex,!!p.shiny);if(!a)return false;
  const anim=new G.Sprites.Animator(a.spriteId,p.anim?.scale||p.scale||1,!!p.shiny);
  runs.set(p,{profile:profile(s),dex:p.dex,shiny:!!p.shiny,art:a,anim});
  Promise.resolve(G.Sprites.preload?.([a.spriteId],3500,!!p.shiny)).catch(()=>{});
  return true;
 }
 function frameFor(native,src,dst){
  if(!src?.d?.length||!dst?.d?.length)return null;
  if(src.n===dst.n&&src.d.every((v,i)=>v===dst.d[i]))return Math.max(0,Math.min(dst.n-1,native.frame||0));
  const total=src.d.reduce((a,b)=>a+b,0),target=dst.d.reduce((a,b)=>a+b,0),frame=Math.max(0,Math.min(src.n-1,native.frame||0));
  const passed=src.d.slice(0,frame).reduce((a,b)=>a+b,0)+Math.min(src.d[frame],Math.max(0,native.t||0));
  let t=Math.min(target-1e-6,target*passed/total);
  for(let i=0;i<dst.n;i++){if(t<dst.d[i])return i;t-=dst.d[i];}
  return dst.n-1;
 }
 function draw(p,ctx,x,y,opts){
  const r=p&&runs.get(p),native=p?.anim;
  if(!r||p!==G.Game?.player||!scope(p)||profile(G.DB?.save)!==r.profile||p.dex!==r.dex||!!p.shiny!==r.shiny||native?.dex!==p.dex||p._megaActive||p._pkmsvvSpecialPowerActive)return false;
  const action=native.cur,actions=r.shiny?r.art.shinyActions:r.art.normalActions;
  if(!actions.includes(action)||!G.Sprites.sheet(r.art.spriteId,action,r.shiny)?.ready)return false;
  const src=G.Sprites.animMeta(native.dex,action,native.shiny),dst=G.Sprites.animMeta(r.art.spriteId,action,r.shiny),frame=frameFor(native,src,dst);
  if(frame===null)return false;
  const a=r.anim;a.cur=action;a.frame=frame;a.dir=native.dir;a.scale=native.scale;
  a.draw(ctx,x,y,opts);return true;
 }
 function mount(host,it,onChange){
  const skin=byDex.get(it?.dex);if(!skin||!host||it.regional)return;
  const s=G.DB?.save,shiny=!!it.shiny,art=artOf(skin),equipped=!!selected(s,it.dex,shiny),can=eligible(s,it.dex,shiny);
  const doc=host.ownerDocument,wrap=doc.createElement('section'),button=doc.createElement('button'),note=doc.createElement('small');
  wrap.dataset.winterCostume=skin.id;wrap.style.cssText='display:grid;gap:4px;margin:8px 0;padding:8px;border:1px solid #6b91a4;border-radius:8px;min-width:0';
  button.type='button';button.className='btn small'+(equipped?' gold':'');button.dataset.winterCostumeWear=skin.id;button.setAttribute('aria-pressed',String(equipped));button.setAttribute('translate','no');
  button.textContent=(equipped?L('✓ Đang mặc · ','✓ Equipped · '):'🎄 ')+skin.name;
  button.disabled=!can||G.DB?.guest||G.DB?.mode!=='local'||G.Game?.state!=='ui'||profile(s)===null;
  note.textContent=shiny&&!art?.shinyReady?L('Skin này chưa có bản Shiny.','No verified Shiny costume.'):!policy.unlocked(s,skin.id,winter(s))?(skin.unlock.kind==='calendar-day'?L('Nhận quà Noel ngày ','Claim Christmas gift day ')+skin.unlock.day:L('Hoàn thành nhiệm vụ mùa đông.','Complete the winter mission.')):L('Chỉ đổi ngoại hình trong Khám phá Solo. Tùy chọn lưu trên thiết bị.','Visual only in Solo Explore. Preference stored on this device.');
  button.onclick=()=>{if(!button.isConnected||button.disabled||s!==G.DB?.save)return;if(wear(s,it.dex,shiny,!equipped)){onChange?.();host.querySelector('[data-winter-costume-wear]')?.focus?.({preventScroll:true});}else G.UI?.toast?.(L('Không lưu được trang phục.','Could not save costume preference.'),2200);};
  wrap.append(button,note);
  const hero=host.querySelector('.pkmbx-hub-hero');if(hero)hero.after(wrap);else host.append(wrap);
 }
 return Object.freeze({selected,wear,preview,begin,draw,mount,frameFor});
}
module.exports={create};
