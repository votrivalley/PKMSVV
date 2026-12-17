(function(){
 'use strict';
 // One companion per run. All temporary effects use simulated combat time.
 const forms=[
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
  change(initial);
  function tick(dt,p){
   x=(x??p.x)+(p.x-26-(x??p.x))*Math.min(1,dt*6);
   y=(y??p.y)+(p.y+12-(y??p.y))*Math.min(1,dt*6);
   anim.update(dt);swap-=dt;attack-=dt;markT-=dt;
   if(marked&&(markT<=0||marked.dead)){
    if(markT>0&&marked.dead&&marked.hp<=0&&form===470)p.heal(p.maxHp*.055);
    marked=null;
   }
   if(p.dead||p.hp<=0||(attack>0&&(!auto||swap>0)))return;
   const dist=e=>(e.x-p.x)**2+(e.y-p.y)**2;
   const near=G.EnemyMgr.all().filter(e=>!e.dead&&dist(e)<240**2).sort((a,b)=>dist(a)-dist(b));
   if(auto&&swap<=0){
    const id=choose(p,near);if(form!==id)change(id);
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
   switch(form){
    case 134:if(p.hp<p.maxHp)p.heal(.025*p.maxHp);area(115,.3,1.4,.55);break;
    case 135:for(const e of near.slice(0,5)){hit(e,1);e.applySlow(.95,.35);}break;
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
  return {tick,draw(ctx){if(x!=null)anim.draw(ctx,x,y);},
   get name(){return forms.find(f=>f[0]===form)[1];},
   multiplier(e){return form===196&&marked===e&&markT>0?1.18:1;}};
 }
 G.V4Lulu={forms,choose,companion};
})();
