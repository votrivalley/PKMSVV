/* Christmas decor for the actual modular V3 lab, not a flattened concept.
 * Coordinate system is the verified 1500x1049 room manifest. No save,
 * station, wallet, hit area, backdrop, or aspect-ratio changes.
 */
(function(){
 'use strict';
 const W=1500,H=1049;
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
  {id:'berry-holly',asset:'holly',x:53,y:602,w:90,h:42},
  {id:'companion-holly',asset:'holly',x:1370,y:611,w:90,h:42}
 ].map(Object.freeze));
 const valid=p=>[p.x,p.y,p.w,p.h].every(Number.isInteger)&&p.x>=8&&p.y>=8&&p.w>0&&p.h>0&&p.x+p.w<=W-8&&p.y+p.h<=H-8;
 const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 function validate(manifest){
  if(manifest?.canvas?.width!==W||manifest?.canvas?.height!==H||
   !Array.isArray(manifest.labels)||manifest.labels.length!==5)return false;
  return parts.every(p=>valid(p)&&manifest.labels.every(b=>!intersects(p,b)))&&new Set(parts.map(p=>p.id)).size===parts.length;
 }
 function clear(stage){
  if(!stage)return;
  stage.querySelectorAll('.pkmsvv-lab-winter-part').forEach(n=>n.remove());
  delete stage.dataset.winterLab;
 }
 function apply(stage,manifest){
  clear(stage);
  if(typeof G==='undefined'||G.PKMSVV_DECEMBER_EVENT_QA!==true||
   G.PKMSVVSeason?.currentSeason?.()?.id!=='winter-lights-2026'||
   !stage?.isConnected||stage.dataset.researchArtMode!=='approved-v3'||!validate(manifest))return false;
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
  return true;
 }
 const api={parts,validate,apply,clear};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof G!=='undefined'&&G.PKMSVV_DECEMBER_EVENT_QA===true)G.PKMSVVWinterLab=api;
})();
