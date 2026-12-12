'use strict';
// Real compiled Web and Android root pages, separate signaling-only lab.
// Browser interception injects the opt-in meta tag ONLY into test HTML.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),lab=require('../tools/coop2-lab.cjs');
(async()=>{
 const web=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const android=await startServer({root:path.resolve('mobile/www'),host:'127.0.0.1',port:0});
 const origins={web:'http://127.0.0.1:'+web.port,android:'http://127.0.0.1:'+android.port};
 const dir=await lab({additionalOrigins:Object.values(origins)});
 const endpoint=dir.url.replace('http:','ws:')+'/pair',browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const report=[],errors=[];
 assert.equal(new Set([...Object.values(origins),dir.url]).size,3);
 async function prepare(platform){
  const origin=origins[platform],pathname=platform==='web'?'/ai/game/':'/index.html';
  const context=await browser.newContext({viewport:platform==='android'?{width:720,height:720}:{width:1280,height:800},hasTouch:platform==='android',serviceWorkers:'block'});
  const p=await context.newPage();
  p.on('pageerror',e=>errors.push(platform+': '+e.message));
  // A controlled test server response, not a production query switch.
  await context.route(url=>url.origin===origin&&url.pathname===pathname,async route=>{
   const response=await route.fetch(),html=await response.text();
   assert.match(html,/<head>/i);
   await route.fulfill({response,body:html.replace(/<head>/i,'<head><meta name="coop2-lab" content="'+endpoint+'">')});
  });
  await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await p.goto(origin+pathname+'?pkmsvvWifi=1',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>window.G?.DB?.save&&G.SimplePair?.enabled&&G.LanBus.transport()==='webrtc',null,{timeout:45000});
  await p.evaluate(async()=>{
   const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true});
   s.owned={...s.owned,25:{at:1},4:{at:1}};await G.DB.commit(true);G.Flow.goMenu();
  });
  return {p,context,platform};
 }
 try{
  for(const side of ['web','android']){
   const host=await prepare(side),guest=await prepare(side==='web'?'android':'web');
   try{
    const [h,g]=[host.p,guest.p];
    await h.evaluate(()=>G.Social.createRoom('coop').then(()=>G.LobbyUI.open()));
    await h.waitForFunction(()=>G.SimplePair.code,null,{timeout:20000});
    const code=await h.evaluate(()=>G.SimplePair.code);assert.match(code,/^[1-9]\d{5}$/);
    await g.evaluate(()=>PKMSVVWifiUI.join('coop'));
    await g.fill('.pkmsvv-wifi-panel textarea',code);await g.press('.pkmsvv-wifi-panel textarea','Enter');
    await g.waitForSelector('#coop2-ready',{timeout:25000});
    await h.waitForFunction(()=>G.Social.room.members.length===2);
    await h.selectOption('#coop2-pick','4');
    await h.waitForFunction(()=>G.Social.room.members.find(m=>m.uid===G.LanBus.uid).dex===4);
    await h.evaluate(async()=>{for(let i=0;i<2;i++)await G.LanBus.request('addBot');});
    await g.click('#coop2-ready');await h.click('#lobby-start',{timeout:10000});
    for(const p of [h,g])await p.waitForFunction(()=>G.Game.state==='playing'&&G.Game.st.time>0,null,{timeout:20000});
    await h.waitForFunction(()=>G.Game.st.time>3,null,{timeout:20000});
    const actual=await h.evaluate(()=>({uid:G.Game.player.uid,x:G.Game.player.x,y:G.Game.player.y,players:G.Coop.players().length,dex:G.Game.player.mon.dex,savePartner:G.DB.save.partner}));
    assert.equal(actual.players,4);assert.equal(actual.dex,4);assert.equal(actual.savePartner,25);
    await g.waitForFunction(a=>{const m=G.Coop.mate(a.uid);return m&&Math.hypot(m.pl.x-a.x,m.pl.y-a.y)<10;},actual,{timeout:15000});
    assert.equal(dir.rooms.size,0);
    report.push({host:side,guest:guest.platform,realRTC:true,compiledGame:true,physicalDevices:false,players:4,directoryReleased:true,savePartnerUnchanged:true});
   }finally{await host.context.close();await guest.context.close();}
  }
  assert.deepEqual(errors,[]);
  fs.mkdirSync('dist/coop2-cross-origin-qa',{recursive:true});fs.writeFileSync('dist/coop2-cross-origin-qa/report.json',JSON.stringify(report,null,2));
  console.log('COOP2_CROSS_ORIGIN_GAME_PASS='+JSON.stringify(report));
 }finally{await browser.close();dir.close();await web.close();await android.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
