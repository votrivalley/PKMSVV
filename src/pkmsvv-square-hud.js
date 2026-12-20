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
  // Measure once per message, not once per frame. Also wrap text without spaces.
  let cached;
  function drawBanner(ctx,text,w,h,sa,font) {
    const left=sa.left||0,right=sa.right||0;
    const width=Math.max(1,w-left-right-28),x=left+width/2+14;
    const size=Math.min(22,Math.max(14,Math.round(w/24)));
    ctx.font=font(800,size);
    if(!cached||cached.text!==text||cached.width!==width||cached.font!==ctx.font){
      const lines=[];
      let line='';
      const wrapOrb=ctx.measureText(text).width>width;
      for(const word of String(text).trim().split(/\s+/u)){
        if(wrapOrb&&/\)[:：]$/u.test(line)){lines.push(line);line='';}
        const next=line?line+' '+word:word;
        if(ctx.measureText(next).width<=width){line=next;continue;}
        if(line)lines.push(line);
        line='';
        for(const ch of word){
          if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}
          line+=ch;
        }
      }
      if(line)lines.push(line);
      cached={text,width,font:ctx.font,lines};
    }
    const step=size+4,lines=cached.lines;
    const start=Math.max(h*.3-(lines.length-1)*step/2,Math.min(218,h*.36));
    ctx.lineJoin='round';
    lines.forEach((line,i)=>{
      ctx.strokeText(line,x,start+i*step,width);
      ctx.fillText(line,x,start+i*step,width);
    });
  }
  return {layout,sync,drawBanner};
})();
