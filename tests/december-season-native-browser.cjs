'use strict';
// Exact compiled build, actual solo run, real native settings service.
// Explicit date stamp only when runner is outside the seasonal window.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const reports=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.__pkmsvvWinterReplayQA=true;});
    await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSeason&&G.PKMSVV_DECEMBER_EVENT_QA===true,null,{timeout:40000});
    await page.evaluate(()=>{
     const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
     s.owned={...s.owned,25:{at:1}};
     if(G.DB.commit(true)!==true)throw Error('Disposable QA save failed');
     G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
     window.__winterKeep=setInterval(()=>{
      [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
      const p=G.Game?.player;if(p&&!p.dead){p.hp=p.maxHp;p.invuln=2000;p.moves=[];p.slots=[];}
      if(G.Game?.state==='levelup'&&G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
     },100);
    });
    await page.waitForFunction(()=>G.Game?.state==='playing'&&G.Game.player?.dex===25,null,{timeout:30000});
    const row=await page.evaluate(()=>{
     const api=G.PKMSVVSeason,actual=api.state(),current=api.currentSeason()?.id||null;
     if(!actual||actual.mode!=='solo'||actual.seasonId!==current)throw Error('Actual native run did not stamp current season');
     const before=JSON.stringify(G.DB.save),weather=G.Weather.current?.kind||null;
     const cfg={seed:actual.seed,mode:'solo',utc:Date.parse('2026-12-15T00:00:00Z')};
     api.begin(cfg);
     const c=document.createElement('canvas');c.width=1280;c.height=720;
     const ctx=c.getContext('2d'),cam={scale:1,left:()=>0,top:()=>0};
     function count(){ctx.clearRect(0,0,1280,720);api.draw(ctx,cam);let n=0;const data=ctx.getImageData(0,0,1280,720).data;for(let i=3;i<data.length;i+=4)if(data[i])n++;return n;}
     const variants=[];
     for(const v of api.WINTER_VARIANTS){
      api.begin({...cfg,weatherState:v.id});G.Settings.set('quality','high');const high=count();
      G.Settings.set('quality','mid');const mid=count();
      G.Settings.set('quality','low');const low=count();variants.push({id:v.id,high,mid,low});
     }
     G.Settings.set('quality','high');api.begin(cfg);
     return {actual,fixture:api.state(),variants,weatherUnchanged:weather===(G.Weather.current?.kind||null),saveUnchanged:before===JSON.stringify(G.DB.save)};
    });
    for(const v of row.variants){assert.ok(v.high>0,v.id);assert.ok(v.mid>0&&v.mid<=v.high,v.id);assert.equal(v.low,0,v.id);}
    assert.equal(row.weatherUnchanged,true);assert.equal(row.saveUnchanged,true);assert.equal(row.fixture.visualOnly,true);assert.deepEqual(errors,[]);
    await page.screenshot({path:path.join(out,mobile?'winter-touch.png':'winter-desktop.png')});
    // Check the existing native companion's deferred renderer in the same
    // compiled Explore run. No synthetic Pippi DOM or extra speech timer.
    await page.waitForFunction(()=>G.PKMSVVPippi?.run&&G.Game?.state==='playing'&&!G.PKMSVVPippi.visual.blocked,null,{timeout:20000});
    await page.evaluate(()=>{
     window.__pkmsvvPippiTickDisabled=true; // isolate deliberate render probes
     G.PKMSVVPippi.show('cheer',true);
    });
    await page.waitForFunction(()=>{const e=document.querySelector('#pkmsvv-pippi');return e&&!e.hidden&&e.dataset.event==='cheer'&&e.dataset.speechPool==='winter:cheer';},null,{timeout:5000});
    const first=await page.locator('#pkmsvv-pippi .pippi-line').textContent();
    assert.match(first,/Noel|Giáng sinh|Christmas/);
    await page.screenshot({path:path.join(out,mobile?'pippi-winter-touch.png':'pippi-winter-desktop.png')});
    await page.evaluate(()=>G.PKMSVVPippi.show('cheer',true));
    await page.waitForFunction(old=>document.querySelector('#pkmsvv-pippi .pippi-line')?.textContent!==old,first,{timeout:5000});
    const second=await page.locator('#pkmsvv-pippi .pippi-line').textContent();
    assert.match(second,/Noel|Giáng sinh|Christmas/);assert.notEqual(first,second);
    await page.evaluate(()=>{G.PKMSVVSeason.begin({seed:1,mode:'solo',seasonId:null});G.PKMSVVPippi.show('cheer',true);});
    await page.waitForFunction(()=>document.querySelector('#pkmsvv-pippi')?.dataset.speechPool==='cheer',null,{timeout:5000});
    const classic=await page.locator('#pkmsvv-pippi .pippi-line').textContent();
    assert.doesNotMatch(classic,/Noel|Giáng sinh|Christmas/);
    assert.deepEqual(errors,[]);
    reports.push({mobile,...row,pippi:{first,second,classic,noRepeat:first!==second}});
   }finally{await context.close();}
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(reports,null,2));console.log('DECEMBER_SEASON_NATIVE_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
