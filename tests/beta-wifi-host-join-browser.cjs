'use strict';
// Real Chromium regression: old /ai/game/ Cloudflare URL was an empty screen.
// Verify host + join from two independent browser profiles using manual WiFi WebRTC.
const {chromium}=require('playwright'),path=require('node:path');
const assert=require('node:assert/strict');
const {startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=String(process.env.PKMSVV_WIFI_REMOTE_URL||'').replace(/\/$/,'');
 const server=remote?null:await startServer({root:path.resolve(__dirname,'../dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,...(process.env.PKMSVV_BROWSER?{executablePath:process.env.PKMSVV_BROWSER}:{})});
 const host=await browser.newPage({viewport:{width:1100,height:740}}),guest=await browser.newPage({viewport:{width:1100,height:740}});
 const errs=[];
 for(const [role,p] of [['host',host],['join',guest]])p.on('pageerror',e=>errs.push(role+': '+String(e)));
 const base=remote||('http://127.0.0.1:'+server.port);
 const mode=process.env.PKMSVV_WIFI_TEST_MODE==='fossil_lab'?'fossil_lab':'coop';
 async function prepare(p){
  await p.goto(base+'/game/',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>!!window.G?.DB?.save,{timeout:35000});
  await p.evaluate(()=>{
   Object.assign(G.DB.save,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   G.DB.commit?.();
  });
 }
 async function openFossilRole(p,role){
  await p.evaluate(()=>G.MenuUI.open());
  await p.locator('#scr-menu [data-go="multiplayer"]').click();
  await p.locator('#pkmsvv-coop-modes [data-mode="fossil_lab"]').click();
  const guide=await p.evaluate(()=>{
   const g=G.PKMSVVPippiGuide,lines=[];
   let n=0;while(g?.current?.kind==='mode_fossil_lab'&&n++<8){
    lines.push(document.querySelector('.pkmsvv-pippi-guide-line')?.textContent||'');g.next();
   }
   return lines;
  });
  const offline=p.locator('.pkmsvv-coop-help [data-local-role="'+role+'"]');
  if(await offline.count()){
   await p.locator('details.pkmsvv-coop-help:has([data-local-role]) summary').click();
   await offline.click();
  }else await p.locator('#pkmsvv-coop-actions [data-role="'+role+'"]').click();
  return guide;
 }
 try{
  await prepare(host);
  await prepare(guest);
  if(mode==='fossil_lab'){
   await guest.evaluate(()=>G.SettingsUI.open('gfx'));
   await guest.locator('#pkmsvv-theme [data-theme-choice=dark]').click();
   await guest.evaluate(()=>G.SettingsUI.close());
  }
  const hostGuide=mode==='fossil_lab'?await openFossilRole(host,'host'):null;
  if(mode!=='fossil_lab')await host.goto(base+'/ai/game/?pkmsvvWifi=1&pkmsvvRole=host&pkmsvvMode='+mode,{waitUntil:'domcontentloaded',timeout:45000});
  await host.waitForTimeout(1400);
  console.log('COOP_WEBRTC_HOST_BOOT_PROBE='+JSON.stringify(await host.evaluate(()=>({
   href:location.href,ready:document.readyState,wifi:window.PKMSVV_WIFI,
   standalone:window.PKMSVV_STANDALONE_AI,mode:window.PKMSVV_LOCAL_UI_MODE,
   hasGame:!!window.G,hasBus:!!window.G?.LanBus,hasSocial:!!window.G?.Social,
   room:window.G?.Social?.room||null,
   activeGuide:window.G?.PKMSVVPippiGuide?.current?.kind||null,
   status:document.body?.innerText?.slice(-700)
  }))));
  console.log('COOP_WEBRTC_PAGE_ERRORS='+JSON.stringify(errs));
  await host.evaluate(m=>window.__expectedWifiRoomMode=m,mode);
  await host.waitForFunction(()=>window.PKMSVV_WIFI===true&&G.Social?.room?.mode===window.__expectedWifiRoomMode&&G.Social.room?.isHost,{timeout:35000});
  const hostStatus=await host.evaluate(()=>({ready:!!G.LanBus?.invitation,wifi:window.PKMSVV_WIFI,
   mode:G.Social.room?.mode,members:G.Social.room?.members?.length,
   documentHasGame:!!document.querySelector('#scr-menu'),base:document.querySelector('base')?.href}));
  assert.deepEqual({wifi:hostStatus.wifi,mode:hostStatus.mode,documentHasGame:hostStatus.documentHasGame},
   {wifi:true,mode,documentHasGame:true});
  console.log('COOP_WEBRTC_REAL_HOST_PASS='+JSON.stringify(hostStatus));
  if(mode==='fossil_lab'){
   // Pippi is allowed to teach players first, but the native Fossil room
   // MUST already exist and keep the requested mode across this modal.
   const tutorial=await host.evaluate(()=>{
    const guide=G.PKMSVVPippiGuide,lines=[];
    if(guide?.current?.kind==='mode_fossil_lab'){
     let n=0;while(guide.current?.kind==='mode_fossil_lab'&&n++<5){
      lines.push(document.querySelector('.pkmsvv-pippi-guide-line')?.textContent||'');
      guide.next();
     }
    }
    return {kind:guide?.current?.kind||null,lines,
     nativeReady:G.PKMSVVFossilExpedition?.nativeReady};
   });
   assert.equal(tutorial.nativeReady,true,'Fossil expedition must be ready inside real Wi-Fi Co-op');
   if(hostGuide?.length)tutorial.lines=hostGuide;
   assert.equal(tutorial.lines.length,3,'Pippi must explain all three actual fossil phases');
   assert.match(tutorial.lines.join(' '),/9 mảnh/);
   assert.match(tutorial.lines.join(' '),/Golurk/);
   assert.match(tutorial.lines.join(' '),/phút 4/);
   assert.match(tutorial.lines.join(' '),/phút 8/);
   assert.match(tutorial.lines.join(' '),/Mèn đét ơi|Mèn ơi|U là trời/);
   console.log('COOP_FOSSIL_PIPPI_SOUTHERN_GUIDE_PASS='+JSON.stringify(tutorial));
  }

  if(mode==='fossil_lab')await openFossilRole(guest,'join');
  else await guest.goto(base+'/ai/game/?pkmsvvWifi=1&pkmsvvRole=join&pkmsvvMode='+mode,{waitUntil:'domcontentloaded',timeout:45000});
  await guest.waitForFunction(()=>window.PKMSVV_WIFI===true&&!!G.LanBus?.answer&&!!window.PKMSVVWifiUI?.join,{timeout:35000});
  await guest.waitForFunction(()=>!!document.querySelector('.pkmsvv-wifi-panel')||!!document.querySelector('#pkmsvv-unified-coop'),{timeout:18000});
  assert.equal(await guest.evaluate(()=>!!document.querySelector('#scr-menu')),true,'Co-op Join must never load an empty page');
  console.log('COOP_WEBRTC_REAL_JOIN_PAGE_PASS');
  // This is not simulated remote gameplay. Exchange real WebRTC SDP between two
  // Chromium pages, following exactly the user's Host / Join manual code path.
  if(mode==='fossil_lab'){
   await host.evaluate(()=>G.PKMSVVPippiGuide?.close?.());
   await guest.evaluate(()=>G.PKMSVVPippiGuide?.close?.());
   await host.locator('#pkmsvv-lan-copy-invite').click();
   await host.getByRole('button',{name:/1\. Tạo lời mời|1\. Create an invitation/}).click();
   const out=p=>p.locator('.pkmsvv-wifi-output textarea');
   await host.waitForFunction(()=>document.querySelector('.pkmsvv-wifi-output textarea')?.value.startsWith('PKMWIFI1.'),null,{timeout:25000});
   const invitation=await out(host).inputValue();
   await guest.locator('.pkmsvv-wifi-panel textarea:not([readonly])').fill(invitation);
   await guest.getByRole('button',{name:/2\. Tạo phản hồi|2\. Create reply/}).click();
   await guest.waitForFunction(()=>document.querySelector('.pkmsvv-wifi-output textarea')?.value.startsWith('PKMWIFI1.'),null,{timeout:25000});
   await host.locator('.pkmsvv-wifi-panel textarea:not([readonly])').fill(await out(guest).inputValue());
   await host.getByRole('button',{name:/3\. Nhận phản hồi|3\. Accept reply/}).click();
   await host.waitForFunction(()=>/Đã nhận phản hồi|Reply accepted/.test(document.querySelector('.pkmsvv-wifi-panel [role=status]')?.textContent||''),null,{timeout:25000});
   await guest.getByRole('button',{name:/3\. Vào phòng|3\. Join Room/}).click();
   await guest.waitForFunction(()=>G.Social.room?.mode==='fossil_lab'&&G.UI.isOpen('scr-lobby'),null,{timeout:25000});
   await host.locator('.pkmsvv-wifi-panel > button').first().click();
   console.log('COOP_FOSSIL_MENU_AND_PAIRING_UI_PASS');
  }else{
   const invitation=await host.evaluate(()=>G.LanBus.invitation());
   assert.match(invitation,/^PKMWIFI1\./);
   const answer=await guest.evaluate(v=>G.LanBus.answer(v),invitation);
   assert.match(answer,/^PKMWIFI1\./);
   await host.evaluate(v=>G.LanBus.accept(v),answer);
   const result=await guest.evaluate(async()=>G.Social.joinRoom(G.LanBus.pendingRoom));
   assert.ok(result?.ok,'Join must return real LAN room success: '+JSON.stringify(result));
  }
  await host.waitForFunction(()=>G.Social?.room?.members?.length>=2,{timeout:12000});
  const room=await host.evaluate(()=>({id:G.Social.room.id,mode:G.Social.room.mode,members:G.Social.room.members.map(m=>m.uid)}));
  assert.equal(room.members.length,2);
  assert.equal(room.mode,mode,'Wi-Fi room mode must never silently fall back to Survival');
  const guestRoom=await guest.evaluate(()=>G.Social.room?.mode);
  assert.equal(guestRoom,mode,'Guest must receive exactly the Host-selected game mode');
  assert.deepEqual(errs,[],'No uncaught host/join runtime errors');
  console.log('COOP_WEBRTC_TWO_REAL_PAGES_JOIN_PASS='+JSON.stringify({room,guestRoom,errors:errs}));
  if(mode==='fossil_lab'&&process.env.PKMSVV_WIFI_START_MISSION==='1'){
   await guest.evaluate(()=>{G.PKMSVVPippiGuide?.close?.();G.LobbyUI?.open?.();});
   await host.evaluate(()=>G.PKMSVVPippiGuide?.close?.());
   await host.locator('#lobby-start').click({timeout:18000});
   await host.waitForFunction(()=>G.Game?.state==='playing'&&G.PKMSVVFossilExpedition?.active===true,null,{timeout:30000});
   await guest.waitForFunction(()=>G.Game?.state==='playing'&&G.PKMSVVFossilExpedition?.active===true,null,{timeout:30000});
   const state=await host.evaluate(()=>({
    mode:G.Social.room?.mode,playerCount:G.Social.room?.members?.length,
    sites:G.PKMSVVFossilExpedition.session?.sites?.length,
    phase:G.PKMSVVFossilExpedition.session?.phase
   }));
   assert.equal(state.mode,'fossil_lab');
   assert.equal(state.playerCount,2);
   assert.equal(state.sites,3);
   for(const [p,expected] of [[host,'light'],[guest,'dark']]){
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.pkmsvvTheme),expected);
    await p.locator('#fossil-guide button').waitFor({state:'visible'});
    const color=await p.locator('#fossil-guide button').evaluate(b=>getComputedStyle(b).backgroundColor);
    assert.equal(color,expected==='dark'?'rgb(28, 75, 86)':'rgb(247, 250, 255)');
   }
   console.log('COOP_FOSSIL_TWO_HUMAN_WIRELESS_REAL_GAME_PASS='+JSON.stringify(state));
   if(process.env.PKMSVV_WIFI_MENU_ONLY==='1'){assert.deepEqual(errs,[]);console.log('FOSSIL_BETA_MENU_HOST_JOIN_ONLY_PASS');return;}
   await require('./fossil-revival-browser-helper.cjs').wipe([host,guest],false);
   const geometry=p=>p.evaluate(()=>{const s=G.PKMSVVFossilExpedition.session;return [s.machine,...s.sites].map(o=>[o.x,o.y]);});
   assert.deepEqual(await geometry(guest),await geometry(host),'same world objective coordinates');
   const actor=await guest.evaluate(()=>{
    const p=G.Game.player,s=G.PKMSVVFossilExpedition.session.sites[0];
    p.x=s.x;p.y=s.y+65;
    return {uid:p.uid,x:p.x,y:p.y};
   });
   // The map is random: when this spot touches an obstacle, native collision moves the guest out.
   // The host must then agree with where the guest really stands, still next to the excavation site.
   await guest.waitForTimeout(400);
   const settled=await guest.evaluate(()=>({x:G.Game.player.x,y:G.Game.player.y}));
   const pushed=Math.hypot(settled.x-actor.x,settled.y-actor.y);
   console.log('COOP_FOSSIL_GUEST_SETTLED='+JSON.stringify({pushed}));
   assert.ok(pushed<60,'Collision may only nudge the guest: '+pushed);
   Object.assign(actor,settled);
   await host.waitForFunction(a=>{const m=G.Coop.mate(a.uid);return m&&Math.hypot(m.pl.x-a.x,m.pl.y-a.y)<18;},actor,{timeout:12000});
   await guest.locator('#pkmsvv-fossil-expedition-action').waitFor({state:'visible',timeout:8000});
   for(let i=1;i<=3;i++){
    if(i===1)await guest.keyboard.press('e');else await guest.locator('#pkmsvv-fossil-expedition-action').click();
    await host.waitForFunction(n=>G.PKMSVVFossilExpedition.session.sites[0].hits===n,i,{timeout:5000});
    await guest.waitForFunction(n=>G.PKMSVVFossilExpedition.session.sites[0].hits===n,i,{timeout:5000});
    await guest.waitForTimeout(850);
   }
   assert.equal(await host.evaluate(a=>G.PKMSVVFossilExpedition.session.events.some(e=>e.type==='specimens'&&e.uid===a),actor.uid),true);
   assert.equal(await host.evaluate(()=>G.PKMSVVFossilExpedition.rewardEligible),false,'human party payout remains disabled');
   assert.deepEqual(errs,[]);
   console.log('COOP_FOSSIL_GUEST_REAL_MINING_PASS='+JSON.stringify({hits:3,guest:actor.uid,hostSnapshot:true,guestSnapshot:true,realInput:true,controlledPosition:true}));
  }

 }finally{await browser.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
