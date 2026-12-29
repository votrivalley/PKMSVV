/* E — Lễ Hội Sương Ký Ức (Nov 2026 UTC): visual-only event.
 * Uses host run seed and a host-stamped season ID; no loot, stats, save writes,
 * collisions, enemy pathing, Arena rings, Berry trees or sprite replacements. */
G.PKMSVVSeason=(()=>{
 const CONFIG=Object.freeze({
  enabled:true,id:'mist-memory-2026',
  starts:'2026-11-01T00:00:00Z',ends:'2026-12-01T00:00:00Z',
  activeModes:['solo','coop'],maxDraw:48
 });
 const VARIANTS=Object.freeze([
  {id:'amber-leaves',vi:'Lá Thu Ký Ức',en:'Amber Leaves',color:'#ffd27b'},
  {id:'blue-mist',vi:'Sương Lam',en:'Blue Mist',color:'#a6dffc'},
  {id:'firefly-dusk',vi:'Đom Đóm Hoàng Hôn',en:'Firefly Dusk',color:'#d5b2ff'}
 ]);
 // December is a separate opt-in build pilot. Keep November's exact packet
 // IDs and seed mapping for old rooms; never replace a running stamped season.
 const WINTER=Object.freeze({
  id:'winter-lights-2026',starts:'2026-12-01T00:00:00Z',ends:'2027-01-01T00:00:00+07:00',
  activeModes:CONFIG.activeModes,maxDraw:32
 });
 const WINTER_VARIANTS=Object.freeze([
  {id:'snowdrift',vi:'Tuyết Đầu Mùa',en:'First Snow',color:'#d8f4ff'},
  {id:'winter-lights',vi:'Đèn Mùa Đông',en:'Winter Lights',color:'#ffe2a2'},
  {id:'frost-stars',vi:'Sao Tuyết',en:'Frost Stars',color:'#b8f1ed'}
 ]);
 const tr=(a,b)=>(G?.PKMSVVLocale?.text?.(a,b)??(G.I18n?.lang==='en'?b:a));
 const winterEnd=Date.parse(WINTER.ends);
 // Owner decision 2026-12-30: the event is over from the next update on, whatever the
 // device clock says. Rewards already earned stay in the save and stay claimable.
 const winterEnabled=()=>G.PKMSVV_DECEMBER_EVENT_QA===true&&G.PKMSVV_WINTER_RETIRED!==true;
 const available=id=>id===CONFIG.id&&CONFIG.enabled?CONFIG:id===WINTER.id&&winterEnabled()?WINTER:null;
 const inWindow=(cfg,utc)=>!!cfg&&utc>=Date.parse(cfg.starts)&&utc<Date.parse(cfg.ends);
 const currentSeason=(utc=Date.now())=>inWindow(available(CONFIG.id),utc)?CONFIG:inWindow(available(WINTER.id),utc)?WINTER:null;
 const nowActive=(utc=Date.now())=>!!currentSeason(utc);
 const variantsFor=id=>id===WINTER.id?WINTER_VARIANTS:VARIANTS;
 const visualBudget=()=>{
  const fx=G.Settings?.fx??2;
  if(G.Settings?.get?.('pkmsvvWinterDecor')===false||fx<=0)return 0;
  return fx===1?16:WINTER.maxDraw;
 };
 const int=x=>(Number(x)||0)>>>0;
 const mix=(n)=>{n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return(n^(n>>>16))>>>0;};
 const hash=(seed,x,y)=>mix(int(seed)^Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca6b));
 const skinFor=(seed,id=CONFIG.id)=>{const v=variantsFor(id);return v[mix(int(seed))%v.length];};
 let run=null;
 function hostPacket(seed,mode='coop',date=Date.now()){
  const cfg=currentSeason(date);
  if(!cfg?.activeModes.includes(mode))return {seasonId:null,weatherState:'clear'};
  return {seasonId:cfg.id,weatherState:skinFor(seed,cfg.id).id};
 }
 function begin({seed=0,mode='solo',seasonId,weatherState,utc=Date.now()}={}){
  // An explicit host stamp wins over the local date, including reconnects.
  // Unknown/disabled stamps fail closed, and null always means no event.
  const cfg=seasonId===undefined?currentSeason(utc):available(seasonId);
  const active=!!cfg&&cfg.activeModes.includes(mode);
  const selected=active?(variantsFor(cfg.id).find(v=>v.id===weatherState)||skinFor(seed,cfg.id)):null;
  run=Object.freeze({seed:int(seed),mode,seasonId:active?cfg.id:null,
   weatherState:selected?.id||'clear',skin:selected?.id||null,
   visualOnly:true,active});
  return run;
 }
 function state(){return run?{...run}:null;}
 function draw(ctx,cam){
  if(run?.seasonId===WINTER.id&&Date.now()>=winterEnd)return;
  if(!run?.active||!CONFIG.activeModes.includes(run.mode)||!ctx||!cam||
   typeof cam.left!=='function'||typeof cam.top!=='function')return;
  const scale=Number(cam.scale)||1;
  const width=Math.min(2600,Math.max(0,(ctx.canvas?.width||0)/scale));
  const height=Math.min(1800,Math.max(0,(ctx.canvas?.height||0)/scale));
  if(!width||!height)return;
  const cell=156,ox=cam.left(),oy=cam.top();
  const fromX=Math.floor(ox/cell)-1,toX=Math.ceil((ox+width)/cell)+1;
  const fromY=Math.floor(oy/cell)-1,toY=Math.ceil((oy+height)/cell)+1;
  const winter=run.seasonId===WINTER.id;
  // Skip winter decor in boss/Rift/competitive/berry scenes. Visual-only
  // snow never calls Weather.force or changes map geometry/physics.
  if(winter&&(G.Rift?.inArena||G.Judgment?.active||G.PKMSVVBerryRescue?.active||
   G.Royale?.active||G.EggRush?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active))return;
  const cap=winter?visualBudget():CONFIG.maxDraw,style=run.skin;
  if(!cap)return;
  const calm=G.Settings?.get?.('calm')===true;
  const clock=calm?0:Math.max(0,Number(G.Game?.st?.time)||0);
  ctx.save();let drawn=0;
  for(let y=fromY;y<=toY&&drawn<cap;y++){
   for(let x=fromX;x<=toX&&drawn<cap;x++){
    const n=hash(run.seed,x,y);
    if(n%3!==0)continue;
    const px=x*cell+22+(n%106),py=y*cell+20+((n>>>9)%105);
    if(winter){
     // Small, seeded ground clusters. The optional falling flake is a
     // deterministic function of game time, no persistent particle pool.
     ctx.globalAlpha=.32;ctx.fillStyle='#dcf5ff';
     ctx.fillRect(px,py,12,2);ctx.fillRect(px+3,py-2,6,2);
     ctx.globalAlpha=.68;
     if(style==='winter-lights'){
      ctx.fillStyle=n&1?'#ffd58a':'#a4e9bd';ctx.fillRect(px+5,py-5,3,3);
     }else if(style==='frost-stars'){
      ctx.fillStyle='#b8f1ed';ctx.fillRect(px+5,py-6,2,6);ctx.fillRect(px+3,py-4,6,2);
     }else{ctx.fillStyle='#fff';ctx.fillRect(px+4,py-4,3,2);}
     if(!calm){
      ctx.globalAlpha=.56;ctx.fillStyle='#f7fdff';
      const drift=(clock*9+(n>>>15)%41)%52;
      ctx.fillRect(Math.round(px+Math.sin(clock*.75+(n%31))*7),Math.round(py-52+drift),2,2);
     }
     drawn++;continue;
    }
    ctx.globalAlpha=style==='blue-mist'?.14:style==='amber-leaves'?.21:.26;
    ctx.fillStyle=style==='amber-leaves'?'#ebbc64':
      style==='blue-mist'?'#bedfea':'#d2b2f2';
    if(style==='amber-leaves'){
     ctx.fillRect(px,py,8,3);ctx.fillRect(px+2,py+3,4,2);
    }else if(style==='blue-mist'){
     ctx.fillRect(px,py,22,2);ctx.fillRect(px+7,py-2,11,2);
    }else{
     ctx.fillRect(px,py,4,4);ctx.fillRect(px+1,py-2,2,2);
    }
    drawn++;
   }
  }
  ctx.restore();
 }
 function attachMenu(){
  const cfg=currentSeason();
  const menu=document.getElementById('scr-menu'),left=menu?.querySelector('.menu-left');
  if(!left)return;
  let badge=left.querySelector('.pkmsvv-season-banner');
  if(!cfg){badge?.remove();return;}
  if(!badge){badge=document.createElement('p');badge.className='pkmsvv-season-banner';
   const bottom=left.querySelector('.pkmsvv-v15-bottom');
   if(bottom)left.insertBefore(badge,bottom);else left.append(badge);}
  badge.textContent=cfg.id===WINTER.id?
   tr('❄ Sự kiện Giáng sinh · Ánh Đèn Mùa Đông · 01/12–31/12 (UTC+7) · Lịch quà, thử thách và Vua Tuyết · Đồ họa thấp tắt tuyết',
      '❄ Christmas Event · Winter Lights · Dec 1–Dec 31 (UTC+7) · Gifts, challenge and Snow King · Low graphics disables snow'):
   tr('✨ SỰ KIỆN · Sương Ký Ức (01–30/11) · 3 cảnh quan ngẫu nhiên theo seed · không cộng chỉ số',
      '✨ SEASON · Memory Mist (Nov 1–30) · 3 seed-based landscapes · no stat boosts');
 }
 function installMenu(){
  if(!G.MenuUI||typeof G.MenuUI.open!=='function'||G.MenuUI.__pkmsvvSeason)return false;
  G.MenuUI.__pkmsvvSeason=true;
  const orig=G.MenuUI.open;
  G.MenuUI.open=function(...args){const out=orig.apply(this,args);attachMenu();return out;};
  if(document.readyState!=='loading')attachMenu();
  else document.addEventListener('DOMContentLoaded',attachMenu,{once:true});
  return true;
 }
 installMenu();
 return {CONFIG,VARIANTS,WINTER,WINTER_VARIANTS,nowActive,currentSeason,visualBudget,skinFor,hostPacket,begin,state,draw,attachMenu,installMenu,hash};
})();