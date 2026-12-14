'use strict';
// Native Electron regression: actual menu actions must navigate within the trusted /game/ route.
const {_electron}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const executablePath=process.env.PKMSVV_PC_EXE;assert.ok(executablePath,'Use the packaged Windows app');
 const app=await _electron.launch({executablePath,args:['--smoke-test']});
 try{
  const p=await app.firstWindow();await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await p.waitForFunction(()=>!!window.G?.DB?.save&&!!window.PKMSVVCoop&&!!window.PKMSVVLANDesktop,null,{timeout:45000});
  const home=new URL('/game/',p.url()).href;
  async function open(role){
   await p.evaluate(()=>{window.__pkmsvvPippiGuideQABypass=true;const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();window.PKMSVVCoop.open('coop');});
   await Promise.all([
    p.waitForURL(u=>u.pathname==='/game/'&&u.searchParams.get('pkmsvvWifi')==='1'&&u.searchParams.get('pkmsvvRole')===role,{timeout:45000,waitUntil:'domcontentloaded'}),
    p.locator('#pkmsvv-coop-actions [data-role="'+role+'"]').click()
   ]);
   await p.waitForFunction(()=>window.PKMSVV_WIFI===true&&G.LanBus?.transport?.()==='webrtc',null,{timeout:45000});
  }
  await open('host');await p.waitForFunction(()=>G.Social?.room?.isHost&&G.Social.room.mode==='coop',null,{timeout:35000});
  assert.equal(await p.evaluate(()=>!!G.LanBus.invitation),true);
  if(await p.evaluate(()=>G.PKMSVVCoop2Internet?.available===true)){
   await p.waitForFunction(()=>G.SimplePair?.protocol===3&&/^[1-9]\d{5}$/.test(G.SimplePair.code||''),null,{timeout:35000});
   assert.equal(await p.evaluate(()=>G.PKMSVVWifiPairing.iceConfiguration('directory').iceServers.length),0);
  }
  await p.goto(home,{waitUntil:'domcontentloaded',timeout:45000});await p.waitForFunction(()=>window.G?.DB?.save&&window.PKMSVVCoop,null,{timeout:45000});
  await open('join');await p.locator('.pkmsvv-wifi-panel textarea:not([readonly])').waitFor({timeout:30000});
  assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('pkmsvv-native-fixed-fullscreen')),true);
  assert.equal(await p.locator('#btn-full').isVisible(),false);
  console.log('PC_NATIVE_WIFI_HOST_JOIN_BUTTONS_PASS');
 }finally{await app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
