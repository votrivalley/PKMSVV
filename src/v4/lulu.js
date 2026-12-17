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
  let age=0,facing=0;
  change(133);
  if(initial!==133)G.Sprites.preload([initial]);
  function evolve(id){
   const dir=anim.dir;
   G.FX.ring(x,y,5,42,'#ffdb79',.45,3);
   G.FX.burst(x,y-12,'#fff3cc',12,85);
   change(id);anim.dir=dir;anim.play('Charge');facing=.45;
  }
  function tick(dt,p){
   age+=dt;facing-=dt;
   if(x==null){x=p.x-30;y=p.y+14;}
   const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy);
   const move=d>36;
   if(move){
    const step=Math.min(d-34,dt*Math.min(340,95+2*(d-36)));
    x+=step*dx/d;y+=step*dy/d;
    if(facing<=0)anim.dir=G.Sprites.dirFromAngle(Math.atan2(dy,dx));
   }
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
  return {tick,regroup(){x=y=null;marked=fire=null;stacks=0;},draw(ctx){if(x!=null)anim.draw(ctx,x,y);},
   get motion(){return {action:anim.cur,dir:anim.dir,frame:anim.frame};},
   get name(){return forms.find(f=>f[0]===form)[1];},
   multiplier(e){return form===196&&marked===e&&markT>0?1.18:1;}};
 }
 G.V4Lulu={forms,choose,companion};
})();
