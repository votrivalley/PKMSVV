/* Christmas decor for the actual modular V3 lab, not a flattened concept.
 * Coordinate system is the verified 1500x1049 room manifest. No save,
 * station, wallet, hit area, original backdrop, or aspect-ratio changes.
 * A transparent seasonal plate sits below the original modular furniture.
 */
(function(){
 'use strict';
 const W=1500,H=1049;
 const backdrop=Object.freeze({asset:'winter-room-plate',w:W,h:H});
 const skins=Object.freeze(['support','fossil','mega','berry','companion']);
 const skinBase='images/coop-lab/winter-2026/';
 const themeKey='pkmsvv.research.backdrop.v1',themes=Object.freeze(['classic','full','winter']);
 const manifests=new WeakMap();
 function maxedCount(save,machine){
  if(!save||typeof machine?.status!=='function')return 0;
  return skins.filter(id=>{
   try{
    const view=machine.status(save,id);
    return view?.unlocked===true&&Array.isArray(view.stats)&&view.stats.length>0&&view.stats.every(r=>Number.isSafeInteger(r.level)&&Number.isSafeInteger(r.max)&&r.max>0&&r.level>=r.max);
   }catch(_){return false;}
  }).length;
 }
 function resolveTheme(preference,count,winter){
  if(!themes.includes(preference))return winter?'winter':'classic';
  if(preference==='winter'&&!winter||preference==='full'&&count!==skins.length)return 'classic';
  return preference;
 }
 const winterActive=()=>typeof G!=='undefined'&&G.PKMSVVSeason?.currentSeason?.()?.id==='winter-lights-2026';
 const preference=()=>{try{return localStorage.getItem(themeKey);}catch(_){return null;}};
 let sessionChoice=null;
 function themeState(){
  const count=maxedCount(G.DB?.save,globalThis.PKMSVVResearchMachines);
  const winter=winterActive(),pref=sessionChoice??preference();
  return {count,winter,selected:resolveTheme(pref,count,winter)};
 }
 function setTheme(stage,id){
  const m=manifests.get(stage),state=themeState();
  if(!m||!stage?.isConnected||stage.dataset.researchArtMode!=='approved-v3'||!themes.includes(id)||resolveTheme(id,state.count,state.winter)!==id)return false;
  sessionChoice=id;
  try{localStorage.setItem(themeKey,id);}catch(_){/* session remains usable */}
  apply(stage,m);return true;
 }
 let picker=null,launcher=null,covered=null;
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 function closePicker(focus=true){
  if(picker){picker.remove();picker=null;}
  if(covered){
   const {owner,inert,hidden}=covered;covered=null;owner.inert=inert;
   if(hidden===null)owner.removeAttribute('aria-hidden');else owner.setAttribute('aria-hidden',hidden);
  }
  G.PKMSVVModalNavQA?.invalidate?.();
  if(focus&&launcher?.isConnected)launcher.focus({preventScroll:true});
  launcher=null;
 }
 function openPicker(stage,button){
  if(!stage?.isConnected||stage.dataset.researchArtMode!=='approved-v3'||!manifests.has(stage))return false;
  const owner=stage.closest('#pkmsvv-wiki-overlay');if(!owner)return false;
  closePicker(false);launcher=button;
  const state=themeState(),root=document.createElement('div');picker=root;
  root.id='pkmsvv-lab-background-picker';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',tr('Đổi nền','Choose background'));
  const panel=document.createElement('section'),head=document.createElement('header'),title=document.createElement('h3'),back=document.createElement('button');
  title.textContent=tr('Đổi nền','Choose background');back.type='button';back.className='pkmsvv-pc-close';back.dataset.back='1';back.setAttribute('translate','no');back.textContent=tr('Đóng','Close');back.onclick=()=>closePicker();
  head.append(title,back);panel.append(head);
  const intro=document.createElement('p');intro.textContent=tr('Chỉ đổi nền tổng, không đổi cấp máy hay skin đang dùng.','Change the room background only, not machine ranks or equipped skins.');panel.append(intro);
  const grid=document.createElement('div');grid.className='pkmsvv-lab-background-options';
  const labels={classic:tr('Cơ bản','Basic'),full:tr('Full · Phòng Hoàng gia','Full · Royal lab'),winter:tr('Noel · Giới hạn','Christmas · Limited')};
  for(const id of themes){
   if(id==='winter'&&G.PKMSVV_WINTER_RETIRED===true)continue;
   const available=resolveTheme(id,state.count,state.winter)===id;
   const b=document.createElement('button');b.type='button';b.dataset.labThemeOption=id;b.disabled=!available;
   b.setAttribute('aria-pressed',String(state.selected===id));
   const thumb=document.createElement('img');thumb.className='pkmsvv-lab-background-thumb';thumb.dataset.theme=id;thumb.setAttribute('aria-hidden','true');
   thumb.src=skinBase+'background-'+id+'-preview.png';thumb.alt='';thumb.draggable=false;thumb.width=600;thumb.height=420;
   const name=document.createElement('strong');name.textContent=labels[id]+(state.selected===id?' ✓':'');
   const note=document.createElement('small');
   note.textContent=id==='classic'?tr('Luôn mở','Always available'):id==='full'?tr('Máy đạt MAX: ','Maxed machines: ')+state.count+'/5':state.winter?tr('Đang diễn ra','Event active'):tr('Chỉ mở khi có sự kiện','Seasonal event only');
   b.append(thumb,name,note);b.onclick=()=>{if(setTheme(stage,id))closePicker();};grid.append(b);
  }
  panel.append(grid);root.append(panel);root.onclick=e=>{if(e.target===root)closePicker();};
  document.body.append(root);
  // The picker is a sibling of the z=20000 research dialog. Hide the
  // underlying dialog from controller/keyboard focus without changing layout.
  covered={owner,inert:owner.inert,hidden:owner.getAttribute('aria-hidden')};
  owner.inert=true;owner.setAttribute('aria-hidden','true');
  G.PKMSVVModalNavQA?.invalidate?.();
  (grid.querySelector('[aria-pressed="true"]:not([disabled])')||back).focus({preventScroll:true});return true;
 }
 function mountThemeButton(stage,header,before){
  const b=document.createElement('button');b.type='button';b.className='btn small gold pkmsvv-lab-theme-launch';b.dataset.researchBackdrop='1';b.setAttribute('translate','no');
  b.textContent=tr('Đổi nền','Background');b.disabled=true;b.onclick=()=>openPicker(stage,b);
  header.insertBefore(b,before);return b;
 }
 function setLauncher(stage,ready){
  const b=stage.closest('.pkmsvv-research-panel')?.querySelector('[data-research-backdrop]');
  if(b)b.disabled=!ready;
 }
 function addFullPlate(stage){
  const plate=document.createElement('img');plate.className='pkmsvv-lab-full-backdrop';plate.src=skinBase+'full-room-plate.svg';plate.alt='';plate.draggable=false;plate.setAttribute('aria-hidden','true');
  Object.assign(plate.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'fill',pointerEvents:'none',zIndex:'0',maxWidth:'none',margin:'0',padding:'0',border:'0'});
  plate.addEventListener('error',()=>{plate.remove();if(stage.dataset.labTheme==='full')stage.dataset.labTheme='classic';},{once:true});stage.prepend(plate);
 }
 // All coordinates are within the original room and clear of live labels.
 // Shared SVG files are independently replaceable and contain no text.
 const parts=Object.freeze([
  {id:'wall-lights',asset:'string-lights',x:50,y:15,w:1400,h:64},
  {id:'wall-left-wreath',asset:'wreath',x:392,y:112,w:104,h:88},
  {id:'wall-right-wreath',asset:'wreath',x:1004,y:112,w:104,h:88},
  {id:'floor-tree',asset:'tree',x:548,y:711,w:110,h:164},
  {id:'floor-gifts',asset:'gifts',x:843,y:865,w:108,h:68},
  {id:'support-ribbon',asset:'bow',x:79,y:284,w:84,h:48},
  {id:'fossil-ribbon',asset:'star-ribbon',x:899,y:218,w:66,h:64},
  {id:'power-ribbon',asset:'bow',x:1350,y:278,w:84,h:48},
  {id:'berry-holly',asset:'holly',x:53,y:690,w:90,h:42},
  {id:'companion-holly',asset:'holly',x:1370,y:690,w:90,h:42}
 ].map(Object.freeze));
 const valid=p=>[p.x,p.y,p.w,p.h].every(Number.isInteger)&&p.x>=8&&p.y>=8&&p.w>0&&p.h>0&&p.x+p.w<=W-8&&p.y+p.h<=H-8;
 const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 function validate(manifest){
  if(manifest?.canvas?.width!==W||manifest?.canvas?.height!==H||
   !Array.isArray(manifest.labels)||manifest.labels.length!==5)return false;
  return parts.every(p=>valid(p)&&manifest.labels.every(b=>!intersects(p,b)))&&new Set(parts.map(p=>p.id)).size===parts.length;
 }
 // Layout candidates use the live label bounding boxes, expressed in the
 // original scene coordinate system. Prefer the art-directed location;
 // never overlap a rendered label or another decoration to fill a slot.
 function selectPlacement(part,reserved,margin=8){
  const gap=Math.max(8,Number(margin)||8);
  const safe=p=>valid(p)&&p.x>=gap&&p.y>=gap&&p.x+p.w<=W-gap&&p.y+p.h<=H-gap&&
   reserved.every(b=>!intersects(p,{x:b.x-gap,y:b.y-gap,w:b.w+gap*2,h:b.h+gap*2}));
  const offsets=[];
  for(const dx of [0,-48,48,-96,96,-144,144,-192,192])
   for(const dy of [0,48,-48,96,-96,144,-144,192,-192])
    offsets.push([dx,dy]);
  offsets.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
  for(const scale of [1,.85,.7]){
   const w=Math.round(part.w*scale),h=Math.round(part.h*scale);
   for(const [dx,dy] of offsets){
    const p={...part,x:Math.round(part.x+(part.w-w)/2+dx),y:Math.round(part.y+(part.h-h)/2+dy),w,h};
    if(safe(p))return p;
   }
  }
  return null;
 }
 const observers=new WeakMap(),swaps=new WeakMap();
 function restoreSkin(img){
  const old=swaps.get(img);if(!old)return;
  img.removeEventListener('error',old.error);swaps.delete(img);delete img.dataset.winterSkin;
  img.setAttribute('src',old.src);
 }
 function swapSkin(img,id){
  const old={src:img.getAttribute('src'),error:null};
  old.error=()=>restoreSkin(img);swaps.set(img,old);
  img.addEventListener('error',old.error,{once:true});
  img.dataset.winterSkin=id;img.src=skinBase+id+'-winter-2026.png';
 }
 function layout(stage){
  if(!stage?.isConnected)return;
  const bounds=stage.getBoundingClientRect();
  if(!stage.clientWidth||!stage.clientHeight||!stage.offsetWidth||!stage.offsetHeight)return;
  const sx=bounds.width/stage.offsetWidth,sy=bounds.height/stage.offsetHeight;
  const fx=stage.clientWidth*sx/W,fy=stage.clientHeight*sy/H;
  if(!(fx>0&&fy>0))return;
  const left=bounds.left+stage.clientLeft*sx,top=bounds.top+stage.clientTop*sy;
  const map=b=>({x:(b.left-left)/fx,y:(b.top-top)/fy,w:b.width/fx,h:b.height/fy});
  const reserved=[...stage.querySelectorAll('.pkmsvv-research-hotspot-tag,.pkmsvv-research-tag-copy')]
   .map(n=>n.getBoundingClientRect()).filter(b=>b.width>0&&b.height>0).map(map);
  // Two actual display pixels of breathing room, even on a tiny screen.
  const margin=Math.max(8,2/fx,2/fy);
  for(const part of parts){
   const img=stage.querySelector('[data-winter-part="'+part.id+'"]');
   if(!img)continue;
   const p=selectPlacement(part,reserved,margin);
   if(!p){img.style.visibility='hidden';img.dataset.winterPlacement='hidden';continue;}
   Object.assign(img.style,{left:p.x/W*100+'%',top:p.y/H*100+'%',width:p.w/W*100+'%',height:p.h/H*100+'%',visibility:'visible'});
   img.dataset.winterPlacement=p.x===part.x&&p.y===part.y&&p.w===part.w?'original':'adjusted';
   reserved.push(p);
  }
 }
 function clear(stage){
  if(!stage)return;
  observers.get(stage)?.disconnect();
  observers.delete(stage);
  stage.querySelectorAll('[data-winter-skin]').forEach(restoreSkin);
  stage.querySelectorAll('[data-winter-hidden-rim]').forEach(n=>{n.hidden=false;n.style.removeProperty('display');delete n.dataset.winterHiddenRim;});
  stage.querySelectorAll('.pkmsvv-lab-winter-part,.pkmsvv-lab-winter-backdrop,.pkmsvv-lab-winter-support-repair,.pkmsvv-lab-full-backdrop').forEach(n=>n.remove());
  delete stage.dataset.winterLab;delete stage.dataset.labTheme;
 }
 function apply(stage,manifest){
  clear(stage);
  if(typeof G==='undefined'||G.PKMSVV_DECEMBER_EVENT_QA!==true||
   !stage?.isConnected||stage.classList.contains('pkmsvv-build-stage')||stage.dataset.researchArtMode!=='approved-v3'||!validate(manifest))return false;
  manifests.set(stage,manifest);setLauncher(stage,true);
  const theme=themeState();stage.dataset.labTheme=theme.selected;
  if(theme.selected==='full')addFullPlate(stage);
  if(!theme.winter)return theme.selected==='full';
  const stations=skins.map(id=>stage.querySelector('.pkmsvv-lab-v3-layer[data-lab-layer="'+id+'"]'));
  if(stations.some(n=>!n))return false;
  for(let i=0;i<skins.length;i++)swapSkin(stations[i],skins[i]);
  // The seasonal silhouette is based on Basic artwork; keep the native
  // Basic floor repairs, not an equipped Advanced-only pedestal extension.
  for(const n of stage.querySelectorAll('[data-lab-underlay="companion_rim"]')){n.dataset.winterHiddenRim='1';n.hidden=true;n.style.display='none';}
  if(!stage.querySelector('[data-lab-underlay="support_basic"]')){
   const repair=document.createElement('img');repair.className='pkmsvv-lab-winter-support-repair';repair.src='images/coop-lab/research-v3/skins/support-basic-wall.png';repair.alt='';repair.setAttribute('aria-hidden','true');repair.draggable=false;
   Object.assign(repair.style,{position:'absolute',left:64/W*100+'%',top:350/H*100+'%',width:465/W*100+'%',height:12/H*100+'%',objectFit:'fill',pointerEvents:'none',zIndex:'0',maxWidth:'none',margin:'0',padding:'0',border:'0'});stage.prepend(repair);
  }
  stage.dataset.winterLab='winter-lights-2026';
  if(theme.selected!=='winter')return true;
  // The plate is a sibling, never a filter on station artwork or a replacement
  // for the classic background. Prepend before z0 station underlays and z1 skins.
  const plate=document.createElement('img');
  plate.className='pkmsvv-lab-winter-backdrop';plate.dataset.winterBackdrop=backdrop.asset;
  plate.src='images/coop-lab/winter-2026/'+backdrop.asset+'.svg';plate.alt='';
  plate.draggable=false;plate.setAttribute('aria-hidden','true');
  Object.assign(plate.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',objectFit:'fill',pointerEvents:'none',userSelect:'none',zIndex:'0',maxWidth:'none',minWidth:'0',padding:'0',margin:'0',border:'0'});
  plate.addEventListener('error',()=>plate.remove(),{once:true});stage.prepend(plate);
  for(const p of parts){
   const img=document.createElement('img');
   img.className='pkmsvv-lab-winter-part';img.dataset.winterPart=p.id;
   img.src='images/coop-lab/winter-2026/'+p.asset+'.svg';img.alt='';
   img.draggable=false;img.setAttribute('aria-hidden','true');
   Object.assign(img.style,{position:'absolute',left:p.x/W*100+'%',top:p.y/H*100+'%',width:p.w/W*100+'%',height:p.h/H*100+'%',objectFit:'contain',pointerEvents:'none',userSelect:'none',zIndex:'2',maxWidth:'none',minWidth:'0',padding:'0',margin:'0',border:'0'});
   // Failed decorations never hide the original machine or block a button.
   img.addEventListener('error',()=>img.remove(),{once:true});stage.append(img);
  }
  stage.dataset.winterLab='winter-lights-2026';
  layout(stage);
  // Only observe room/label geometry, not images we reposition. Explicit
  // close/rerender disconnects the observer; no polling in battle frames.
  if(typeof ResizeObserver==='function'){
   const observer=new ResizeObserver(()=>{if(!stage.isConnected){observer.disconnect();return;}layout(stage);});
   observer.observe(stage);
   for(const n of stage.querySelectorAll('.pkmsvv-research-hotspot-tag,.pkmsvv-research-tag-copy'))observer.observe(n);
   observers.set(stage,observer);
  }
  return true;
 }
 function expire(){
  if(winterActive())return;
  if(picker)closePicker();
  for(const stage of document.querySelectorAll('[data-winter-lab]')){
   const manifest=manifests.get(stage);
   if(manifest)apply(stage,manifest);
   else clear(stage);
  }
 }
 const api={expire,backdrop,skins,parts,themes,themeKey,maxedCount,resolveTheme,themeState,setTheme,openPicker,closePicker,mountThemeButton,validate,selectPlacement,layout,apply,clear};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof G!=='undefined'&&G.PKMSVV_DECEMBER_EVENT_QA===true)G.PKMSVVWinterLab=api;
})();
