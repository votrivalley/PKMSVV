'use strict';
// Real-clock engine endurance, not a balance/playthrough or a VRAM claim.
// The only combat interventions are fixture-only player survival protection
// and controlled boss finish after observation. No debugTime, fake RAF, mocked engine,
// forced progression grants or disabled natural spawns.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/engine-p0-soak');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser,context;const samples=[],errors=[],serious=[],bosses=[],started=Date.now();
 function report(status,extra={}){fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({status,samples,bosses,errors,serious,wallSeconds:(Date.now()-started)/1000,fixture:'native clock x1.5, fixture player hurt guard and HP refill, automatic choices, controlled timed-boss finish',...extra},null,2));}
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>errors.push('Renderer crashed'));
  page.on('console',m=>{if(m.type()==='error'&&/\[Game\]|TypeError|ReferenceError|RangeError|Uncaught|game error/i.test(m.text()))serious.push(m.text());});
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  const url='http://127.0.0.1:'+server.port+'/game/';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVEngineP0&&!!G.PKMSVVQuickRegion,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter5Seen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true});
   s.owned={...s.owned,25:{at:1}};
   if(G.DB.commit(true)!==true)throw Error('Disposable soak profile failed');
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save?.partner===25&&G.UI?.isOpen('scr-menu'),null,{timeout:40000});
  await page.evaluate(()=>{
   G.Settings.set('quality','auto');
   G.PKMSVVEngineP0.set('self',70);G.PKMSVVEngineP0.set('ally',35);
   // Some native hazards explicitly reset invuln immediately before hurt().
   // A periodic invuln alone cannot guarantee an engine endurance run.
   // Guard just the disposable Player instance, leaving enemy damage,
   // hazard updates, movement, particles and timers on their native paths.
   const protectedPlayers=new WeakSet();
   window.__soakKeeper=setInterval(()=>{
    try{
     const p=G.Game?.player;
     if(p&&!p.dead){
      if(!protectedPlayers.has(p)){
       const hurt=p.hurt;
       if(typeof hurt!=='function')throw Error('Native hurt missing');
       p.hurt=function(...args){
        this.invuln=Math.max(this.invuln||0,2000);
        return hurt.apply(this,args);
       };
       protectedPlayers.add(p);
      }
      // Direct environmental chip damage still executes. Replenish this
      // fixture's HP rather than changing weather or status mechanics.
      p.hp=p.maxHp;p.invuln=Math.max(p.invuln||0,2000);
     }
     [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
     if(G.Game?.state==='levelup'&&G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
     if(G.UI?.isOpen?.('scr-bond'))G.RunUI.pickBond(0);
     if(G.UI?.isOpen?.('scr-item'))(document.querySelector('#item-cards .pkmsvv-held-action.is-old')||document.querySelector('#item-cards .card'))?.click();
     if(document.querySelector('#pkmsvv-forget-skill'))G.PKMSVVForgetSkill?.selectSlot?.(0);
     document.querySelector('.pkmsvv-evo:not([hidden]) .pkmsvv-evo-skip')?.click();
    }catch(e){window.__soakError=String(e);}
   },100);
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter native Kanto');
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.active,null,{timeout:30000});
  await page.evaluate(()=>{const p=G.Game.player;window.__soakPlayer=p;window.__soakClock=0;window.__soakBosses={};if(!G.PKMSVVRuntimeControlsQA.setSpeed(true))throw Error('Native x1.5 failed');});
  const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
  const deadline=Date.now()+43*60*1000;let nextMinute=0,lastClock=0,lastAdvance=Date.now(),final=false;
  while(Date.now()<deadline){
   if(errors.length||serious.length)throw Error('Native runtime error '+JSON.stringify({errors,serious}));
   const row=await page.evaluate(()=>{
    const p=G.Game.player,q=G.PKMSVVQuickRegion,t=Number(G.Game.st?.time||0);
    if(window.__soakError)throw Error(window.__soakError);
    const same=p===window.__soakPlayer;
    const boss=q.regionalBoss,legend=q.finalBoss,events=[];
    // Let both actual timed actors spawn and run for 8 seconds before using
    // native hurt once to guarantee this resource fixture reaches minute 30.
    for(const [key,e,threshold] of [['badge',boss,900],['final',legend,1800]]){
     if(!e)continue;
     const log=window.__soakBosses;
     if(!log[key])log[key]={first:t,dex:e.dex,id:e.id,hp:e.maxHp,threshold,finished:false};
     const x=log[key];
     if(!x.reported){events.push({event:'spawn',key,...x});x.reported=true;}
     if(!x.finished&&G.Game.state==='playing'&&(e.dead||t>=x.first+8)){
      const natural=!!e.dead;
      if(!natural)e.hurt(e.hp+10,'#fff',0,0,0);
      x.finished=!!e.dead;
      if(x.finished)events.push({event:'finish',key,t,dex:e.dex,natural});
     }
    }
    return {time:t,state:G.Game.state,same,region:q.active,rift:!!G.Rift.inArena,kills:p?.kills||0,bossKills:p?.bosses||0,
     activeMoves:p?.moves?.length||0,playerHp:p?.hp,events,final:!!window.__soakBosses.final?.finished,
     cache:G.Sprites.cacheStats(),vfx:G.VFX.cacheStats(),enemies:G.EnemyMgr.all().length,projectiles:G.Projectiles.count,fields:G.Combat.fieldCount,
     badge:q.hasSeal(0,G.DB.save),mastery:G.DB.save.pkmsvvMastery?.[25]||0,
     screens:[...document.querySelectorAll('.scr:not(.hidden)')].map(e=>e.id)};
   });
   bosses.push(...row.events);
   if(row.events.length){console.log('SOAK_BOSS '+JSON.stringify(row.events));report('running');}
   if(row.time>=lastClock+.1){lastClock=row.time;lastAdvance=Date.now();}
   if(!row.final&&(!row.same||row.state==='over'||row.state==='ui'))throw Error('Run ended before final boss '+JSON.stringify(row));
   if(!row.final&&Date.now()-lastAdvance>90000)throw Error('Native clock stalled '+JSON.stringify(row));
   if(row.time>=nextMinute||row.final){
    const p=await cdp.send('Performance.getMetrics');const metrics=Object.fromEntries(p.metrics.filter(x=>['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents','TaskDuration'].includes(x.name)).map(x=>[x.name,x.value]));
    samples.push({...row,wallSeconds:(Date.now()-started)/1000,metrics});report('running');
    console.log('SOAK_SAMPLE '+JSON.stringify({time:row.time,state:row.state,kills:row.kills,sheets:row.cache.sheets,decoded:row.cache.estimatedDecodedBytes,vfx:row.vfx.entries,metrics}));
    assert.ok(row.vfx.entries<=row.vfx.cap);nextMinute=(Math.floor(row.time/60)+1)*60;
   }
   if(row.final){final=true;break;}
   await page.waitForTimeout(2000);
  }
  assert.equal(final,true,'30-minute boss never completed within real-clock deadline');
  assert.ok(bosses.some(x=>x.key==='badge'&&x.event==='spawn'&&x.first>=900));
  assert.ok(bosses.some(x=>x.key==='final'&&x.event==='spawn'&&x.first>=1800));
  assert.ok(samples.at(-1).time>=1800);
  await page.waitForFunction(()=>G.Game.state==='over',null,{timeout:20000});
  const settlement=await page.evaluate(()=>{
   const s=G.DB.save;return {badge:G.PKMSVVQuickRegion.hasSeal(0,s),mastery:s.pkmsvvMastery?.[25]||0,coins:s.coins};
  });
  assert.equal(settlement.badge,true);assert.ok(settlement.mastery>0);
  await page.screenshot({path:path.join(out,'native-result.png')});
  await page.evaluate(()=>G.Flow.goMenu());
  const menu=await page.evaluate(()=>({state:G.Game.state,cache:G.Sprites.cacheStats(),vfx:G.VFX.cacheStats(),fields:G.Combat.fieldCount,projectiles:G.Projectiles.count}));
  assert.equal(menu.state,'ui');assert.equal(menu.fields,0);assert.equal(menu.projectiles,0);
  assert.ok(menu.cache.lastTrim.after<=Math.max(menu.cache.lastTrim.budget,menu.cache.lastTrim.unavoidable));
  await page.evaluate(()=>{if(!G.PKMSVVQuickRegion.choose(0))throw Error('Second run refused');});
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.Game.player!==window.__soakPlayer&&G.Game.st.time>=3,null,{timeout:40000});
  const second=await page.evaluate(()=>({time:G.Game.st.time,cache:G.Sprites.cacheStats(),mastery:G.DB.save.pkmsvvMastery?.[25]||0}));
  assert.equal(second.mastery,settlement.mastery);assert.deepEqual(errors,[]);assert.deepEqual(serious,[]);
  report('pass',{settlement,menu,second});
  console.log('ENGINE_P0_NATIVE_30MIN_PASS='+JSON.stringify({seconds:samples.at(-1).time,samples:samples.length,settlement,menu,second,bosses}));
 }catch(e){report('failed',{error:String(e)});throw e;}
 finally{await context?.close();await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
