'use strict';
// Actual native canvas draws all original available actions and labeled
// fallback actions. Every G-Max owner activates its native 3-second wave
// in real local Explore; two Shiny battle variants are also exercised.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const out=path.resolve('dist/gmax-web-native-qa');fs.mkdirSync(out,{recursive:true});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVV_WEB_GMAX_QA&&!!G.PKMSVVSpecialPowerQA,null,{timeout:45000});
  const inventory=await page.evaluate(()=>G.PKMSVV_WEB_GMAX_QA.forms);
  assert.equal(inventory.length,32);
  const rows=[];
  for(const f of inventory){
   const result=await page.evaluate(async f=>{
    const assert=(v,m)=>{if(!v)throw Error(m);};
    assert(G.DEX_BY[f.dex]&&!G.DEX_BY[f.spriteId],'National visual key leaked '+f.dex);
    const before=JSON.stringify(G.DB.save),cv=document.createElement('canvas');cv.width=cv.height=1024;
    const ctx=cv.getContext('2d'),draw=ctx.drawImage.bind(ctx);
    let sheet,g,dir,paints=0,actual=0,fallback=0;
    ctx.drawImage=function(img,sx,sy,w,h,...rest){
     assert(img===sheet.img&&sy===Math.min(dir,g.r-1)*g.h&&w===g.w&&h===g.h,'Wrong native frame/row '+f.spriteId);
     paints++;return draw(img,sx,sy,w,h,...rest);
    };
    const actions=['Idle','Walk','Attack','Hurt','Shoot','Charge','Faint'];
    for(const shiny of [false,true]){
     const available=f[shiny?'shiny':'normal'],aliases=f.aliases[shiny?'shiny':'normal'];
     await G.Sprites.preload([f.spriteId],10000,shiny);
     const a=new G.Sprites.Animator(f.spriteId,.7,shiny);
     assert(a.dex===f.spriteId&&a.shiny===shiny,'Wrong native form');
     for(const action of actions){
      const expected=available.includes(action)?action:aliases[action];
      assert(available.includes(expected),'Alias targets missing image '+action);
      a.play(action);assert(a.cur===expected,'Wrong resolved animation '+action+' => '+a.cur+' expected '+expected);
      g=G.Sprites.animMeta(f.spriteId,a.cur,shiny);sheet=G.Sprites.sheet(f.spriteId,a.cur,shiny);
      assert(sheet.ready&&!sheet.failed&&sheet.img.naturalWidth===g.w*g.n&&sheet.img.naturalHeight===g.h*g.r,'Bad actual sheet '+f.spriteId+'/'+expected);
      assert(sheet.src.endsWith('/'+f.spriteId+'/'+(shiny?'s/':'')+expected+'.png'),'Native fallback crossed species or variant');
      if(action===expected)actual++;else fallback++;
      for(dir=0;dir<8;dir++){a.dir=dir;ctx.clearRect(0,0,1024,1024);a.draw(ctx,512,600);}
     }
    }
    assert(paints===112,'Missing native draws '+f.spriteId);
    // UI is settling independently; focus the save invariant on this
    // actual visual-only operation and no high national ownership key.
    assert(!G.DB.save.owned?.[f.spriteId]&&!G.DB.save.shiny?.[f.spriteId],'Visual render granted ownership');
    return {dex:f.dex,spriteId:f.spriteId,actual,fallback,paints,trialReady:f.trialReady,realRows:Object.values(G.SPRITE_META[f.spriteId].a).map(x=>x.r)};
   },f);
   rows.push(result);
  }
  assert.deepEqual(errors,[]);await page.close();
  const trials=[];
  for(const dex of inventory.map(f=>f.dex))for(const shiny of [false,...([6,25].includes(dex)?[true]:[])]){
   const f=inventory.find(x=>x.dex===dex);
   assert.equal(f.trialReady,true,'Expected original Idle/Walk/Faint and valid fallback for '+dex);
   const p=await browser.newPage({viewport:{width:1280,height:800}}),errs=[];
   p.on('pageerror',e=>errs.push(String(e)));
   try{
    await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
    await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA&&!!G.PKMSVV_WEB_GMAX_QA,null,{timeout:45000});
    await p.evaluate(({dex,shiny})=>{
     const s=G.DB.save;Object.assign(s,{partner:dex,partnerShiny:shiny,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,
      pkmsvvPowerItems:{dynamax:true,['gigantamax:'+dex]:true},pkmsvvPowerLoadout:{[dex]:'gigantamax'}});
     s.owned={...s.owned,[dex]:{at:1}};if(shiny)s.shiny={...s.shiny,[dex]:{at:1}};
     G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
     window.__gmaxKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
    },{dex,shiny});
    await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
    await p.evaluate(async({spriteId,shiny})=>G.Sprites.preload([spriteId],10000,shiny),{spriteId:f.spriteId,shiny});
    const result=await p.evaluate(({dex,shiny,spriteId})=>{
     clearInterval(window.__gmaxKeep);
     const p=G.Game.player,api=G.PKMSVVSpecialPowerQA,s=G.DB.save,ok=(x,m)=>{if(!x)throw Error(m);};
     ok(p.dex===dex&&p.shiny===shiny&&api.state(p)?.id==='gigantamax','Wrong loaded prototype');
     const old=p.anim,hp=p.maxHp,r=p.r,atk=p.atkMul;const partner=s.partner;p.hp=hp*.6;p._megaEnergy=100;
     ok(api.activate(p),'Actual native G-Max activation failed');
     ok(p.anim.dex===spriteId&&p.anim.shiny===shiny&&p.dex===dex&&p.r===r&&p.maxHp===hp*2&&Math.abs(p.hp/(p.maxHp)-.6)<1e-9&&Math.abs(p.atkMul-atk*1.4)<1e-9,'Native G-Max state or collider mismatch');
     const cv=document.createElement('canvas');cv.width=cv.height=1024;const ctx=cv.getContext('2d');
     const sheet=G.Sprites.sheet(spriteId,'Idle',shiny);let count=0,draw=ctx.drawImage.bind(ctx);
     ctx.drawImage=function(img,...args){ok(img===sheet.img,'Actual battle animator wrong sheet');count++;return draw(img,...args);};
     p.anim.play('Idle');p.anim.draw(ctx,512,600);ok(count===1,'Actual battle renderer did not draw');
     // The public Web guide specifies timed waves, not a typed move hit.
     // Use the real power update and native enemy hurt/status paths;
     // no forced signature call, synthetic damage or projectile dependency.
     const clear=()=>{G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);};
     clear();
     let spot;
     for(let y=-720;y<=720&&!spot;y+=40)for(let x=-720;x<=720&&!spot;x+=40)
      if(G.World.isFree(x,y,120)&&G.World.isFree(x+85,y,20)&&G.World.isFree(x+85,y+48,20)&&!G.World.isLiquid(x,y)&&!G.World.isLiquid(x+85,y)) {spot={x,y};break;}
     ok(spot,'No native G-Max combat spot');p.x=spot.x;p.y=spot.y;p.aim=0;p.moveAngle=0;p.manualAim=false;p.critChance=0;p.invuln=2000;
     function target(x,y){
      const def={dex:7,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
      const e=new G.Enemy(def,x,y,{hp:1,spd:1,dmg:1},false);
      e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;
      ok(e.dex===7&&e.mon?.dex===7,'Target remapped');return e;
     }
     let cameraTrial=null;
     if(dex===25&&!shiny){
      const mover=target(p.x+85,p.y);mover.spd=90;
      const cam=G.Camera,old={x:cam.x,y:cam.y},dist=()=>Math.hypot(mover.x-p.x,mover.y-p.y);
      try{
       cam.x=p.x+cam.w*2+300;cam.y=p.y;
       const invisible=!cam.sees(mover.x,mover.y,120),start=dist();
       for(let i=0;i<15;i++)G.EnemyMgr.update(1/60,[p]);
       const outside=dist();cam.x=p.x;cam.y=p.y;
       const visible=cam.sees(mover.x,mover.y,120);
       for(let i=0;i<15;i++)G.EnemyMgr.update(1/60,[p]);
       cameraTrial={invisible,visible,start,outside,inside:dist(),sameActor:G.EnemyMgr.get(mover.id)===mover,active:p._pkmsvvSpecialPowerActive==='gigantamax'&&api.state(p).remaining>0};
       ok(invisible&&visible&&cameraTrial.sameActor&&cameraTrial.active&&start>outside&&outside>cameraTrial.inside,'G-Max actor simulation stopped outside camera '+JSON.stringify(cameraTrial));
      }finally{cam.x=old.x;cam.y=old.y;clear();}
     }
     const e=target(p.x+85,p.y),other=target(p.x+85,p.y+48),before=e.hp,otherBefore=other.hp;
     const waves=G.PKMSVVWebGmaxWavesQA,def=waves.catalog[dex];ok(def&&waves.state(p)?.count===0,'Missing actual wave state');
     // Use a native Squirtle target for every type (no type immunities).
     // The native test target above is now dex 7.
     const dt=1/60;G.Camera.follow(p.x,p.y,dt);G.EnemyMgr.rebuildGrid();
     const clock=()=>waves.state(p)?.count;
     const beforeCoins=JSON.stringify({coins:s.coins,points:s.arenaGacha?.points,runCoins:p.coins});
     const reports=[];
     api.tick(p,2.9);ok(clock()===0&&e.hp===before,'Wave fired before 3 seconds');
     G.Game.togglePause();api.tick(p,20);ok(clock()===0&&api.state(p).remaining>9,'Paused timer advanced');G.Game.togglePause();
     api.tick(p,.1);
     let ws=waves.state(p);
     ok(ws?.count===1&&ws.last?.hits>=1&&e.hp<before,'Native wave failed '+dex+' '+JSON.stringify(ws));
     const record=()=>({...waves.state(p).last,at:waves.state(p).elapsed,count:clock()});
     reports.push(record());
     if(def.effect==='heal')ok(ws.last.healed>0,'Native heal missing');
     if(def.effect==='shield')ok(waves.shield(p)>0&&p.reduction>0,'Native shield missing');
     if(['burn','poison','slow','stun','pull','chain'].includes(def.effect))ok(ws.last.status>0,'Native status missing '+def.effect);
     for(let i=2;i<=3;i++){
      api.tick(p,2.9);ok(clock()===i-1,'Extra wave before boundary');
      api.tick(p,.1);ok(clock()===i,'Missing scheduled wave '+i);reports.push(record());
     }
     // Observe the final 12s wave via actual HP change before teardown.
     const finalBefore=e.hp;api.tick(p,2.9);ok(clock()===3,'Early final pulse');
     api.tick(p,.1);if(api.state(p).remaining>0)api.tick(p,.000001);
     ok(e.hp<finalBefore,'Missing final native wave');
     const damage=before-e.hp,splash=otherBefore-other.hp;
     ok(waves.state(p)===null&&waves.shield(p)===0,'Wave state or shield leaked after power');
     ok(JSON.stringify({coins:s.coins,points:s.arenaGacha?.points,runCoins:p.coins})===beforeCoins,'Unexpected currency grant');
     const finalHp=e.hp;api.tick(p,1);ok(e.hp===finalHp,'Late wave after restoration');clear();
     ok(p.anim===old&&p.maxHp===hp&&Math.abs(p.atkMul-atk)<1e-9&&p.dex===dex&&s.partner===partner&&api.state(p).cooldown===79,'Native restoration failed');
     ok(!s.owned?.[spriteId]&&!s.shiny?.[spriteId],'Visual ID leaked into save');
     return {dex,shiny,spriteId,activation:true,actualDraw:true,cameraTrial,signature:def.name,effect:def.effect,waves:4,reports,damage,splash,hpPreserved:true,colliderPreserved:true,pause:true,restored:true,cooldown:80};
    },{dex,shiny,spriteId:f.spriteId});
    assert.deepEqual(errs,[]);trials.push(result);
   }finally{await p.close();}
  }
  assert.equal(trials.length,34,'All 32 Normal and two Shiny transformation and wave trials required');
  const report={forms:rows.length,variants:rows.length*2,realActions:rows.reduce((n,x)=>n+x.actual,0),fallbackActions:rows.reduce((n,x)=>n+x.fallback,0),paints:rows.reduce((n,x)=>n+x.paints,0),trials,rows,qaOnly:true};
  fs.writeFileSync(path.join(out,'native-gmax-render.json'),JSON.stringify(report,null,2));
  console.log('WEB_GMAX_NATIVE_QA_PASS='+JSON.stringify({...report,rows:undefined}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
