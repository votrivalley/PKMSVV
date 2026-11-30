/* December P0 pilot: local graphics settings, not progression/save data.
 * Phase 1a covers native projectile/orb/Z glyph art. Unknown ownership and
 * competitive modes fail open at full opacity. No combat, collision or timing changes.
 */
G.PKMSVVEngineP0=(()=>{
 'use strict';
 const key='pkmsvvAttackOpacityV1',roles=['self','ally','enemy'];
 const defaults={self:100,ally:100,enemy:100};
 let values={...defaults};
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
 function projectileAlpha(p){
  if(!p||competitive())return 1;
  if(p.friendly===false)return opacity('enemy');
  if(p.friendly!==true||!p.owner)return 1;
  if(p.owner===G.Game?.player)return opacity('self');
  // Friendly collision class is authoritative in cooperative play only.
  if(G.Coop?.active&&p.owner!==G.Game?.player)return opacity('ally');
  return 1;
 }
 function mount(box){
  if(!box||box.querySelector('[data-p0-opacity]'))return;
  const en=G.I18n?.lang==='en',tr=(vi,eng)=>en?eng:vi;
  const panel=document.createElement('section');panel.dataset.p0Opacity='1';panel.setAttribute('translate','no');
  const h=document.createElement('h3');h.className='set-h';h.textContent=tr('Độ trong suốt đạn kỹ năng','Attack projectile opacity');
  const note=document.createElement('p');note.className='sub';note.textContent=tr('Áp dụng cho đạn và orb. Vòng cảnh báo nguy hiểm vẫn giữ nguyên.','Applies to projectiles and orbs. Danger rings remain unchanged.');
  panel.append(h,note);const controls=[];
  for(const [role,vi,eng] of [['self','Bản thân','Your attacks'],['ally','Đồng đội','Ally attacks'],['enemy','Kẻ địch','Enemy attacks']]){
   const row=document.createElement('label');row.className='set-row';row.style.flexWrap='wrap';
   const label=document.createElement('span');label.className='grow';label.textContent=tr(vi,eng);
   const input=document.createElement('input');input.type='range';input.min=role==='enemy'?'25':'0';input.max='100';input.step='5';input.value=String(values[role]);input.dataset.p0OpacityRole=role;
   input.setAttribute('aria-label',tr(vi,eng));input.style.maxWidth='45%';
   const out=document.createElement('span');out.textContent=values[role]+'%';out.style.minWidth='3.5em';
   input.addEventListener('input',()=>{out.textContent=set(role,Number(input.value))+'%';});
   controls.push({role,input,out});row.append(label,input,out);panel.append(row);
  }
  const b=document.createElement('button');b.type='button';b.className='btn small';b.textContent=tr('Khôi phục mặc định','Restore defaults');b.dataset.p0OpacityReset='1';
  b.onclick=()=>{reset();for(const {role,input,out} of controls){input.value=values[role];out.textContent=values[role]+'%';}};
  panel.append(b);box.append(panel);
 }
 load();
 return {opacity,projectileAlpha,set,reset,mount,get values(){return {...values};}};
})();
