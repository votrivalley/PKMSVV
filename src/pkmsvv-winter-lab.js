/* Christmas decor for the actual modular V3 lab, not a flattened concept.
 * Coordinate system is the verified 1500x1049 room manifest. No save,
 * station, wallet, hit area, original backdrop, or aspect-ratio changes.
 * A transparent seasonal plate sits below the original modular furniture.
 */
(function(){
 'use strict';
 const W=1500,H=1049;
 const backdrop=Object.freeze({asset:'winter-room-plate',w:W,h:H});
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
 const observers=new WeakMap();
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
  stage.querySelectorAll('.pkmsvv-lab-winter-part,.pkmsvv-lab-winter-backdrop').forEach(n=>n.remove());
  delete stage.dataset.winterLab;
 }
 function apply(stage,manifest){
  clear(stage);
  if(typeof G==='undefined'||G.PKMSVV_DECEMBER_EVENT_QA!==true||
   G.PKMSVVSeason?.currentSeason?.()?.id!=='winter-lights-2026'||
   !stage?.isConnected||stage.dataset.researchArtMode!=='approved-v3'||!validate(manifest))return false;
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
 const api={backdrop,parts,validate,selectPlacement,layout,apply,clear};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof G!=='undefined'&&G.PKMSVV_DECEMBER_EVENT_QA===true)G.PKMSVVWinterLab=api;
})();
