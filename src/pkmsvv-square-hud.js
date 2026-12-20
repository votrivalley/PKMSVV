/* Portrait and near-square screens reserve the bottom row for eight passive skill slots. */
G.PKMSVVSquareHUD = (() => {
  function layout(w,h,sa={}) {
    if(w/h>1.3)return null;
    const left=sa.left||0,right=sa.right||0,bottom=sa.bottom||0,gap=6;
    const size=Math.min(54,Math.floor((w-left-right-24-7*gap)/8));
    const width=8*size+7*gap,x=left+(w-left-right-width)/2,y=h-bottom-size-12;
    return {size,gap,x,y,width,item:{x:left+10,y:y-size-30},
      manual:{x:w-right-74,y:y-94},orb:{x:w-right-135,y:y-86},
      speed:x-left>=100?{x:left+6,bottom:bottom+9}:{x:left+size+28,bottom:h-y+30}};
  }
  let previous='';
  function sync(ctx,w,h,box) {
    const key=[w,h,innerWidth,innerHeight,box?.size,box?.y,box?.speed.x].join(':');
    if(key===previous)return;previous=key;
    const style=document.documentElement.style;
    document.documentElement.classList.toggle('pkmsvv-square-hud',!!box);
    if(!box){style.removeProperty('--pkmsvv-square-speed-bottom');style.removeProperty('--pkmsvv-square-speed-left');return;}
    const rect=ctx.canvas.getBoundingClientRect(),scaleX=rect.width/w,scaleY=rect.height/h;
    style.setProperty('--pkmsvv-square-speed-bottom',(innerHeight-rect.bottom+box.speed.bottom*scaleY)+'px');
    style.setProperty('--pkmsvv-square-speed-left',(rect.left+box.speed.x*scaleX)+'px');
  }
  return {layout,sync};
})();
