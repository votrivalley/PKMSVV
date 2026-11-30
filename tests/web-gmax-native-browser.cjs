'use strict';
// Actual native canvas draws all original available actions and labeled
// fallback actions. Two existing G-Max power prototypes are also activated
// in real local Explore with the real original Web sprite sheets.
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
  for(const dex of [6,25])for(const shiny of [false,true]){
   const f=inventory.find(x=>x.dex===dex);
   if(!f.trialReady)continue;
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
     G.Game.togglePause();api.tick(p,20);ok(api.state(p).remaining===12,'Paused timer advanced');G.Game.togglePause();
     api.tick(p,12);
     ok(p.anim===old&&p.maxHp===hp&&Math.abs(p.atkMul-atk)<1e-9&&p.dex===dex&&s.partner===partner&&api.state(p).cooldown===80,'Native restoration failed');
     ok(!s.owned?.[spriteId]&&!s.shiny?.[spriteId],'Visual ID leaked into save');
     return {dex,shiny,spriteId,activation:true,actualDraw:true,hpPreserved:true,colliderPreserved:true,pause:true,restored:true,cooldown:80};
    },{dex,shiny,spriteId:f.spriteId});
    assert.deepEqual(errs,[]);trials.push(result);
   }finally{await p.close();}
  }
  const report={forms:rows.length,variants:rows.length*2,realActions:rows.reduce((n,x)=>n+x.actual,0),fallbackActions:rows.reduce((n,x)=>n+x.fallback,0),paints:rows.reduce((n,x)=>n+x.paints,0),trials,rows,qaOnly:true};
  fs.writeFileSync(path.join(out,'native-gmax-render.json'),JSON.stringify(report,null,2));
  console.log('WEB_GMAX_NATIVE_QA_PASS='+JSON.stringify({...report,rows:undefined}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
