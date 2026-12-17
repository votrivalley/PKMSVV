(function(){
 'use strict';
 // One companion per run. All temporary effects use simulated combat time.
 const forms=[
  [133,'Eevee','Giữ nguyên · Húc, bảo vệ 0,18 giây và làm chậm','Stay Eevee · Tackle, 0.18s guard and slow'],
  [134,'Vaporeon','Suối hồi máu, làm chậm','Healing pool, slow'],
  [135,'Jolteon','Sét chuyền, làm choáng ngắn','Chain lightning, brief stagger'],
  [136,'Flareon','Tích lửa, nổ sau 3 đòn','Burn, burst on third hit'],
  [196,'Espeon','Đánh dấu, tăng sát thương nhận','Mark for extra damage'],
  [197,'Umbreon','Chắn đòn, hãm đối thủ','Guard and hinder'],
  [470,'Leafeon','Hồi máu khi hạ mục tiêu','Heal on marked kill'],
  [471,'Glaceon','Đóng băng diện rộng','Area freeze'],
  [700,'Sylveon','Giải chậm, bảo vệ ngắn','Clear slow, brief protection']
 ];
 function choose(p,near){
  if(p.slowT>0)return 700;
  if(p.hp<p.maxHp*.32)return 197;
  if(p.hp<p.maxHp*.65)return near.some(e=>!e.boss&&e.hp<e.maxHp*.3)?470:134;
  if(near.length>=7)return 471;
  if(near.some(e=>e.boss))return p.level>=12?196:136;
  return 135;
 }
 function companion(initial,auto){
  let form,anim,x,y,attack=0,swap=0,marked=null,markT=0,fire=null,stacks=0;
  function change(id){
   form=id;anim=new G.Sprites.Animator(id,1,false);G.Sprites.preload([id]);
   fire=marked=null;stacks=0;
  }
  let thisScan=0,age=0,facing=0,notice='',noticeT=0,nextNotice=3,side=-1,noticedBoss=null,sawExit=false;
  let bubble=null,until=0,nextLine=0,phrase=0;
  const lines={
   boss:['focused','Tai trái rung rồi. Có thứ gì to lắm…','My left ear twitched. Something big is coming…'],
   danger:['hurt','Nép về phía tớ! Tớ canh sau lưng cậu.','Stay close! I’ll watch your back.'],
   stairs:['happy','Có gió luồn qua bậc đá. Lối lên mở rồi!','I feel a draft between the steps. The way up is open!'],
   chest:['happy','Cậu nghe không? Tiếng chuông ở trong rương!','Hear that? The chime is inside the chest!'],
   idle:['sleepy','Tớ nhắm mắt tí thôi. Hai tai vẫn thức mà.','Just resting my eyes. Both ears are on duty.'],
   listen:['focused','Suỵt… hình như có ai bước cùng nhịp với mình.','Shh… Someone is walking in step with us.'],
   outside:['happy','Mùi cỏ sau mưa! Tớ chạy trước một chút nhé?','Grass after rain! Can I run ahead a little?'],
   start:['happy','Tớ đếm bậc thang. Cậu đếm quái nhé!','I’ll count the steps. You count the monsters!']
  };
  let expires;
  function quiet(){if(expires)clearTimeout(expires);expires=null;bubble?.remove();bubble=null;}
  const muted=()=>G.Settings?.get?.('pkmsvvMutePippiExplore')===true;
  function say(key){
   if(!document.head||muted()||G.Game?.state!=='playing'||G.V4Tower?.reading||age<nextLine)return;
   quiet();
   const [face,vi,en]=lines[key],img=document.createElement('img');
   img.alt='';img.src='images/v4-lulu/portrait_'+face+'.png';
   bubble=document.createElement('aside');bubble.id='tower-lulu-talk';bubble.setAttribute('role','status');
   const text=document.createElement('div'),title=document.createElement('strong');title.textContent='Lulu';
   text.append(title,G.I18n?.lang==='vi'?vi:en);bubble.append(img,text);document.body.append(bubble);
   until=performance.now()+3600;expires=setTimeout(quiet,3600);nextLine=age+14;
  }
  function react(mark,tx,ty){
   say(mark==='↑'?(G.V4Tower?.map?.chest?'chest':'stairs'):mark==='!'?'boss':mark==='♥'?'danger':phrase++%2?'listen':'idle');
   notice=mark;noticeT=1.65;nextNotice=age+9;
   if(facing<=0){anim.dir=G.Sprites.dirFromAngle(Math.atan2(ty-y,tx-x));facing=.65;}
  }
  function follow(dt,p){
   const gap=Math.min(125,Math.max(64,(p.r||14)+42,(p.bodyH||28)*.8+30));
   const free=(a,b)=>!G.World?.isFree||G.World.isFree(a,b,13);
   if(!free(p.x+side*gap,p.y+14)&&free(p.x-side*gap,p.y+14))side=-side;
   let tx=p.x+side*gap,ty=p.y+14;
   if(!free(tx,ty))for(let i=1;i<=12;i++){
    const a=i*Math.PI/6,ax=p.x+side*Math.cos(a)*gap,ay=p.y+Math.sin(a)*gap;
    if(free(ax,ay)){tx=ax;ty=ay;break;}
   }
   if(x==null||Math.hypot(x-p.x,y-p.y)>360){x=tx;y=ty;}
   const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy),move=d>6;
   if(move){
    const step=Math.min(d,dt*Math.min(450,75+d*5));
    x+=step*dx/d;y+=step*dy/d;
    if(facing<=0)anim.dir=G.Sprites.dirFromAngle(Math.atan2(dy,dx));
   }
   const r=Math.hypot(x-p.x,y-p.y);
   if(r<gap*.83||!free(x,y)){
    const k=gap*.83/Math.max(r,.001),ax=p.x+(x-p.x)*k,ay=p.y+(y-p.y)*k;
    if(r>1&&r<gap*.83&&free(ax,ay)){x=ax;y=ay;}else{x=tx;y=ty;}
   }
   noticeT-=dt;
   if(age>=nextNotice&&noticeT<=0&&age>=thisScan){
    thisScan=age+.5;
    const map=G.V4Tower?.map,boss=G.EnemyMgr.all().find(e=>e.boss&&!e.dead&&e!==noticedBoss);
    if(G.V4Tower?.exitOpen&&!sawExit&&map){sawExit=true;react('↑',map.x,map.y);}
    else if(boss){noticedBoss=boss;react('!',boss.x,boss.y);}
    else if(p.hp<p.maxHp*.33)react('♥',p.x,p.y);
    else if(!move&&age>nextNotice+6)react('♪',p.x,p.y);
   }
   return move;
  }
  change(133);
  if(initial!==133)G.Sprites.preload([initial]);
  function evolve(id){
   const dir=anim.dir;
   G.FX.ring(x,y,5,42,'#ffdb79',.45,3);
   G.FX.burst(x,y-12,'#fff3cc',12,85);
   change(id);anim.dir=dir;anim.play('Charge');facing=.45;
  }
  function tick(dt,p){
   const before=age;age+=dt;facing-=dt;
   if(bubble&&(performance.now()>=until||muted()))quiet();
   if(before<2.5&&age>=2.5&&p.hp>p.maxHp*.5&&!G.EnemyMgr.all().some(e=>e.boss&&!e.dead))say(G.V4Tower.active?'start':'outside');
   const move=follow(dt,p);
   anim.loop(move?'Walk':'Idle',move?1.3:1);
   anim.update(dt);swap-=dt;attack-=dt;markT-=dt;
   if(marked&&(markT<=0||marked.dead)){
    if(markT>0&&marked.dead&&marked.hp<=0&&form===470)p.heal(p.maxHp*.055);
    marked=null;
   }
   if(p.dead||p.hp<=0||(attack>0&&(!auto||swap>0)))return;
   const dist=e=>(e.x-p.x)**2+(e.y-p.y)**2;
   const near=G.EnemyMgr.all().filter(e=>!e.dead&&dist(e)<240**2).sort((a,b)=>dist(a)-dist(b));
   if(form===133&&(auto||initial!==133)){
    if(age<1.6)return;
    evolve(auto?choose(p,near):initial);swap=10;attack=.6;return;
   }
   if(auto&&swap<=0){
    const id=choose(p,near);if(form!==id){evolve(id);attack=Math.max(.6,attack);}
    swap=10;
   }
   if(attack>0)return;
   attack=2.5;
   const base=10+3*p.level,hit=(e,m)=>e.hurt(base*m,'#ffe199');
   const area=(radius,slow,seconds,mult)=>{
    G.FX.ring(p.x,p.y,8,radius,'#85eaff',.5,3);
    for(const e of near)if(dist(e)<radius**2){e.applySlow(slow,seconds);hit(e,mult);}
   };
   const target=near.find(e=>e.boss)||near[0];
   if(target){
    anim.dir=G.Sprites.dirFromAngle(Math.atan2(target.y-y,target.x-x));facing=.45;
    anim.play(form===133||form===136||form===470?'Attack':'Shoot');
   }
   switch(form){
    case 133:
     if(target){
      p.invuln=Math.max(p.invuln,.18);
      target.applySlow(.35,1.2);hit(target,1.15);
      G.FX.ring(p.x,p.y,6,24,'#ffdfa4',.25,2);
     }break;
    case 134:if(p.hp<p.maxHp)p.heal(.025*p.maxHp);area(115,.3,1.4,.55);break;
    case 135:for(const e of near.slice(0,5)){hit(e,1);e.applyStun(.35);}break;
    case 136:
     if(target){
      if(fire!==target){fire=target;stacks=0;}
      target.applyBurn(1);hit(target,++stacks%3===0?5:1.4);
     }break;
    case 196:case 470:
     marked=form===470?near.find(e=>!e.boss)||target:target;markT=3;
     if(marked)hit(marked,1.5);break;
    case 197:p.invuln=Math.max(p.invuln,.55);area(100,.5,1,.65);break;
    case 471:area(160,.95,1.25,.75);break;
    case 700:p.slowT=0;p.invuln=Math.max(p.invuln,.32);area(120,.25,1,.8);break;
   }
  }
  function draw(ctx){
   if(x==null)return;
   const bounce=noticeT>1.25?Math.sin((1.65-noticeT)*Math.PI/.4)*6:0;
   anim.draw(ctx,x,y-bounce);
   if(noticeT>0){
    ctx.save();ctx.translate(x,y-G.Sprites.bodyHeight(form,1)-17-bounce);
    ctx.globalAlpha*=Math.min(1,noticeT*3);ctx.fillStyle='#10293feb';ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=notice==='♥'?'#ff93a9':'#ffe67c';ctx.font='bold 17px sans-serif';ctx.textAlign='center';ctx.fillText(notice,0,6);ctx.restore();
   }
  }
  return {tick,quiet,regroup(){quiet();x=y=null;marked=fire=noticedBoss=null;sawExit=false;noticeT=stacks=0;nextNotice=age+2;},draw,
   get position(){return {x,y,notice:noticeT>0?notice:''};},
   get motion(){return {action:anim.cur,dir:anim.dir,frame:anim.frame};},
   get name(){return forms.find(f=>f[0]===form)[1];},
   multiplier(e){return form===196&&marked===e&&markT>0?1.18:1;}};
 }
 G.V4Lulu={forms,choose,companion};
})();
