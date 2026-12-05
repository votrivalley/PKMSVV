/* December P0 pilot: local graphics settings, not progression/save data.
 * Phase 1b covers projectile/orb/Z glyph, native beam/slash, scoped particles,
 * and legacy friendly fields. Unknown ownership and
 * competitive modes fail open at full opacity. No combat, collision or timing changes.
 */
G.PKMSVVEngineP0=(()=>{
 'use strict';
 const key='pkmsvvAttackOpacityV1',roles=['self','ally','enemy'];
 const defaults={self:100,ally:100,enemy:100};
 let values={...defaults},activeRole=null;
 function normalize(v,role){
  if(typeof v!=='number'||!Number.isFinite(v))return defaults[role];
  return Math.round(Math.min(100,Math.max(role==='enemy'?25:0,v)));
 }
 function load(){
  const v=G.Settings.get(key);
  for(const role of roles)values[role]=normalize(v?.[role],role);
 }
 function set(role,v){
  if(!roles.includes(role))return false;
  values={...values,[role]:normalize(v,role)};
  G.Settings.set(key,{...values});return values[role];
 }
 function reset(){values={...defaults};G.Settings.set(key,{...values});}
 function opacity(role){return roles.includes(role)?values[role]/100:1;}
 function competitive(){return !!(G.Royale?.active||G.EggRush?.active||G.Arena?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active);}
 function ownerRole(owner){
  if(!owner||competitive())return null;
  if(owner===G.Game?.player)return 'self';
  // Only called from native player combat / friendly projectile routes.
  if(G.Coop?.active)return 'ally';
  return null;
 }
 function projectileRole(p){
  if(!p||competitive())return null;
  if(p.friendly===false)return 'enemy';
  return p.friendly===true?ownerRole(p.owner):null;
 }
 function visualAlpha(role){return competitive()?1:opacity(role);}
 function projectileAlpha(p){return visualAlpha(projectileRole(p));}
 function fieldAlpha(f){return f?.ghost===true||f?.owner?visualAlpha(ownerRole(f.owner)):1;}
 // Scope only synchronous, explicitly owned cosmetic emission. Never tag
 // warning rings/text. Always unwind after early return or exception.
 function withRole(role,fn){
  const previous=activeRole;activeRole=roles.includes(role)?role:null;
  try{return fn();}finally{activeRole=previous;}
 }
 function withOwner(owner,fn){return withRole(ownerRole(owner),fn);}
 function withProjectile(p,fn){return withRole(projectileRole(p),fn);}

 // Never substitute a national species for an owned regional form.
 // Use the exact native pre-Mega backup only for an unchanged species.
 function learnsetMon(p){
  const old=p?._megaPhase3Backup;
  return p?._megaActive&&old?.mon&&old.dex===p.dex?old.mon:p?.mon;
 }
 const MEGA_WEATHER=Object.freeze({'Drought':'sun','Drizzle':'rain','Sand Stream':'sand','Snow Warning':'snow'});
 function beginMegaWeather(p,f){
  const kind=Object.hasOwn(MEGA_WEATHER,f?.ability)?MEGA_WEATHER[f.ability]:null;
  if(!kind||!p?._megaActive||p.dead||p.remote||Number(p.dex)!==Number(f.dex)||
    G.Game?.state!=='playing'||competitive()||typeof G.Weather?.force!=='function')return false;
  // Guest activation requires a separately authenticated host approval.
  // Never let a guest unilaterally change shared weather.
  if(G.Coop?.active&&!G.Coop.isHost)return false;
  if(p!==G.Game?.player&&!(G.Coop?.isHost&&p.lanBot))return false;
  const duration=30;
  G.Weather.force(kind,duration);
  if(G.Coop?.isHost)G.Coop.broadcast?.(['wx',kind,duration]);
  return true;
 }
 function mount(box){
  if(!box||box.querySelector('[data-p0-opacity]'))return;
  const en=G.I18n?.lang==='en',tr=(vi,eng)=>((typeof G!=='undefined'?G:globalThis.G)?.PKMSVVLocale?.text?.(vi,eng)??(en?eng:vi));
  const panel=document.createElement('section');panel.dataset.p0Opacity='1';panel.setAttribute('translate','no');
  const h=document.createElement('h3');h.className='set-h';h.textContent=tr('Độ trong suốt kỹ năng','Attack opacity');
  const note=document.createElement('p');note.className='sub';note.textContent=tr('Áp dụng cho đạn, orb và hiệu ứng tấn công đã xác định. Vòng cảnh báo nguy hiểm vẫn giữ nguyên.','Applies to projectiles, orbs and identified attack effects. Danger rings remain unchanged.');
  panel.append(h,note);const controls=[];
  for(const [role,vi,eng] of [['self','Bản thân','Your attacks'],['ally','Đồng đội','Ally attacks'],['enemy','Kẻ địch','Enemy attacks']]){
   const row=document.createElement('label');row.className='set-row';row.style.flexWrap='wrap';
   const label=document.createElement('span');label.className='grow';label.textContent=tr(vi,eng);
   const input=document.createElement('input');input.type='range';input.min=role==='enemy'?'25':'0';input.max='100';input.step='5';input.value=String(values[role]);input.dataset.p0OpacityRole=role;
   input.tabIndex=0;input.setAttribute('aria-label',tr(vi,eng));input.style.maxWidth='45%';
   const out=document.createElement('span');out.textContent=values[role]+'%';out.style.minWidth='3.5em';
   // Some host/browser input handlers suppress native range defaults.
   // Handle the focused slider's keys explicitly, once, through the same
   // input event as touch and Pad.slide. Tab/Escape keep native navigation.
   input.addEventListener('keydown',e=>{
    const key=e.key,min=Number(input.min),max=Number(input.max),step=Number(input.step);
    const delta={ArrowLeft:-step,ArrowDown:-step,ArrowRight:step,ArrowUp:step,PageDown:-10,PageUp:10};
    if(key!=='Home'&&key!=='End'&&!Object.hasOwn(delta,key))return;
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();e.stopPropagation();
    const next=key==='Home'?min:key==='End'?max:Math.max(min,Math.min(max,Number(input.value)+delta[key]));
    if(next!==Number(input.value)){
     input.value=String(next);
     input.dispatchEvent(new Event('input',{bubbles:true}));
     input.dispatchEvent(new Event('change',{bubbles:true}));
    }
   },true);
   input.addEventListener('input',()=>{out.textContent=set(role,Number(input.value))+'%';});
   controls.push({role,input,out});row.append(label,input,out);panel.append(row);
  }
  const b=document.createElement('button');b.type='button';b.className='btn small';b.textContent=tr('Khôi phục mặc định','Restore defaults');b.dataset.p0OpacityReset='1';
  b.onclick=()=>{reset();for(const {role,input,out} of controls){input.value=values[role];out.textContent=values[role]+'%';}};
  panel.append(b);box.append(panel);
 }
 load();
 return {opacity,projectileAlpha,fieldAlpha,visualAlpha,ownerRole,withRole,withOwner,withProjectile,learnsetMon,beginMegaWeather,set,reset,mount,get activeRole(){return activeRole;},get values(){return {...values};}};
})();
