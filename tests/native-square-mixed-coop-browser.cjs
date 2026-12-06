'use strict';
// Browser tests of the actual Android package root and Web route, not physical network certification.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const web=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const android=await startServer({root:path.resolve('mobile/www'),host:'127.0.0.1',port:0});
 const urls={web:'http://127.0.0.1:'+web.port+'/game/',android:'http://127.0.0.1:'+android.port+'/index.html'};
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'}),errors=[],report={sizes:[],pairings:[]};
 fs.mkdirSync('dist/native-square-mixed-qa',{recursive:true});
 async function prepare(platform,viewport){
  const context=await browser.newContext({viewport,hasTouch:platform==='android'}),p=await context.newPage();
  p.on('pageerror',e=>errors.push(platform+': '+e.message));
  await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await p.goto(urls[platform],{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>window.G?.DB?.save&&window.PKMSVVCoop,null,{timeout:45000});
  await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();});
  return {p,context,platform};
 }
 async function enter(client,role){
  const {p,platform}=client,expected=platform==='android'?'/index.html':'/ai/game/';
  await p.evaluate(()=>window.PKMSVVCoop.open('coop'));
  await Promise.all([p.waitForURL(u=>u.pathname===expected&&u.searchParams.get('pkmsvvWifi')==='1'&&u.searchParams.get('pkmsvvRole')===role,{timeout:45000,waitUntil:'domcontentloaded'}),p.locator('#pkmsvv-coop-actions [data-role="'+role+'"]').click()]);
  await p.waitForFunction(()=>window.PKMSVV_WIFI===true&&G.LanBus?.transport?.()==='webrtc',null,{timeout:45000});
 }
 try{
  const {p,context}=await prepare('android',{width:720,height:680});
  for(const [width,height] of [[720,680],[720,720],[480,444],[480,480],[360,330],[360,360],[480,444]]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(()=>{
    const menu=document.querySelector('#scr-menu'),left=menu?.querySelector('.menu-left'),right=menu?.querySelector('.menu-right'),top=document.querySelector('#topbar'),foot=document.querySelector('#credits-line');
    if(!left||!right||!top||!foot||menu.classList.contains('hidden'))return false;
    const a=left.getBoundingClientRect(),b=right.getBoundingClientRect(),t=top.getBoundingClientRect(),f=foot.getBoundingClientRect();
    return document.documentElement.classList.contains('pkmsvv-native-fixed-fullscreen')&&getComputedStyle(menu).display==='grid'&&
     a.width>100&&b.width>100&&a.right<=b.left+2&&Math.abs(a.top-b.top)<3&&a.top>=t.bottom-2&&b.top>=t.bottom-2&&
     b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&(!f.height||foot.classList.contains('hidden')||b.bottom<=f.top+2);
   },null,{timeout:12000});
   assert.equal(await p.locator('#btn-full').isVisible(),false);
   assert.equal(await p.locator('#btn-settings').isVisible(),true);
   assert.equal(await p.locator('#btn-backup').isVisible(),true);
   const item=p.locator('#scr-menu [data-go="multiplayer"],#pkmsvv-coop-lan-entry,#pkmsvv-full-lan-entry').first();
   await item.scrollIntoViewIfNeeded();await item.click();await p.locator('#pkmsvv-unified-coop').waitFor();await p.locator('#pkmsvv-coop-close').click();
   await p.screenshot({path:'dist/native-square-mixed-qa/square-'+width+'x'+height+'.png'});
   report.sizes.push({width,height,twoColumns:true,toolbarClear:true,footerClear:true,coopAccessible:true});
  }
  await context.close();
  for(const hostPlatform of ['web','android']){
   const guestPlatform=hostPlatform==='web'?'android':'web';
   const host=await prepare(hostPlatform,{width:844,height:650}),guest=await prepare(guestPlatform,{width:720,height:680});
   try{
    await enter(host,'host');await host.p.waitForFunction(()=>G.Social?.room?.isHost&&G.Social.room.mode==='coop',null,{timeout:35000});
    await enter(guest,'join');await guest.p.locator('.pkmsvv-wifi-panel textarea:not([readonly])').waitFor({timeout:30000});
    // The real RTC handshake crosses distinct HTTP origins and uses both packed and plain codes.
    const offer=await host.p.evaluate(()=>G.LanBus.invitation());
    const plain=await host.p.evaluate(code=>G.LanBus.compatibleCode(code),offer);
    assert.match(plain,/^PKMWIFI1\.J\./);
    const response=await guest.p.evaluate(code=>G.LanBus.answer(code),plain);
    await host.p.evaluate(code=>G.LanBus.accept(code),response);
    const joined=await guest.p.evaluate(()=>G.Social.joinRoom(G.LanBus.pendingRoom));
    assert.equal(joined.ok,true);
    await host.p.waitForFunction(()=>G.Social?.room?.members?.length===2,null,{timeout:30000});
    const a=await host.p.evaluate(()=>({id:G.Social.room.id,mode:G.Social.room.mode,members:G.Social.room.members.length}));
    const b=await guest.p.evaluate(()=>({id:G.Social.room.id,mode:G.Social.room.mode,members:G.Social.room.members.length}));
    assert.deepEqual(a,b);assert.equal(a.members,2);report.pairings.push({host:hostPlatform,guest:guestPlatform,members:2,distinctOrigins:true,realRTC:true,physicalDevices:false});
   }finally{await host.context.close();await guest.context.close();}
  }
  assert.deepEqual(errors,[]);fs.writeFileSync('dist/native-square-mixed-qa/report.json',JSON.stringify(report,null,2));console.log('NATIVE_SQUARE_MIXED_COOP_PASS='+JSON.stringify(report));
 }finally{await browser.close();await web.close();await android.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
