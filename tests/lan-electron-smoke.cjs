'use strict';
// Hidden native PC window; disposable save directory. Requires prepare:lan.
const {_electron}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const {startServer}=require('../lan-server/server.cjs');
async function run(){
 const host=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const stalledSockets=new Set(),stalled=http.createServer(()=>{});
 stalled.on('connection',s=>{stalledSockets.add(s);s.on('close',()=>stalledSockets.delete(s));});
 await new Promise(r=>stalled.listen(0,'127.0.0.1',r));
 let app;
 try{
  const packaged=process.env.PKMSVV_PC_EXE,raid=process.env.PKMSVV_TEST_RAID_AUTO==='1';
  const args=packaged?['--smoke-test']:[path.resolve('desktop/lan-main.cjs'),'--smoke-test'];
  // Deliberately NO --raid-qa: test the actual public launcher.
  app=await _electron.launch({executablePath:packaged||require('electron'),args});
  const page=await app.firstWindow();
  const rendererErrors=[];page.on('pageerror',e=>rendererErrors.push(String(e)));page.on('console',m=>{if(['error','warning'].includes(m.type()))rendererErrors.push(m.type()+': '+m.text().slice(0,500));});
  page.on('response',r=>{if(r.status()>=400&&r.url().includes('/assets/pokemon/'))rendererErrors.push('sprite HTTP '+r.status()+' '+r.url());});
  page.on('requestfailed',r=>{if(r.url().includes('/assets/pokemon/'))rendererErrors.push('sprite request '+r.failure()?.errorText+' '+r.url());});
  await page.waitForFunction(()=>window.G?.DB?.save&&window.PKMSVVLANDesktop?.connect,null,{timeout:30000});
  assert.equal(await page.evaluate(()=>window.PKMSVV_LOCAL_UI_MODE),'lan');
  if(raid){
   await page.waitForFunction(()=>!!G.PKMSVVRaidLanQA,null,{timeout:30000});
   assert.deepEqual(await page.evaluate(()=>window.PKMSVVRaidHostCapability),{protocol:1,auto:true});
   assert.equal(new URL(page.url()).search,'');
   // The ordinary user runs a visible Electron window. Image.decode and
   // background UI scheduling can be throttled when the smoke window is hidden.
   // Keep the isolated smoke profile and actual packaged launcher, show only
   // this test window during Raid interaction; never bypass the sprite gate.
   await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(x=>!x.isDestroyed());if(!w)throw Error('Missing packaged PC window');w.show();w.focus();});
   await page.waitForFunction(()=>document.visibilityState==='visible',null,{timeout:15000});
   // Exercise the actual public menu and a real Host room, not just a marker.
   await page.evaluate(()=>{window.__pkmsvvPippiGuideQABypass=true;const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});s.owned={...s.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();});
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
   await page.locator('#scr-menu [data-go="multiplayer"]:visible,#scr-menu [data-go="online"]:visible,#pkmsvv-coop-lan-entry:visible,#pkmsvv-full-lan-entry:visible').first().click();
   await page.locator('[data-raid-coop-entry]').click();
   assert.equal(await page.locator('[data-raid-coop-entry]').getAttribute('aria-pressed'),'true');
   try{
    const oldHost=page.locator('[data-local-role="host"]');
    if(await oldHost.count()){
     await page.locator('details').filter({has:oldHost}).locator('summary').click();
     await oldHost.click();
    }else await page.locator('#pkmsvv-coop-actions [data-role="host"]').click();
    await page.locator('[data-raid-lobby-control="share"]').waitFor({timeout:45000});
   }catch(err){
    const state=await page.evaluate(()=>({url:location.href,visibility:document.visibilityState,state:G.Game?.state,menu:G.UI?.isOpen?.('scr-menu'),mode:window.PKMSVVCoop?.mode,capability:window.PKMSVVRaidHostCapability,raidSocketConnected:G.PKMSVVRaidSocketQA?.connected,unlocked:G.PKMSVVStory?.endgameUnlocked?.(),catalog:G.PKMSVVLegendaryRaidQA?.catalog?.().map(({dex,normal,shiny})=>({dex,normal,shiny})),lobby:G.PKMSVVRaidLanQA?.lobby?.(),status:G.PKMSVVRaidLanQA?.status?.()?.error,hub:document.getElementById('pkmsvv-legendary-raid-hub')?.innerText.slice(0,2000),coop:document.getElementById('pkmsvv-coop-detail')?.innerText.slice(0,1000)})).catch(e=>({readError:String(e)}));
    console.error('PACKAGED_PC_RAID_FAILURE='+JSON.stringify({state,rendererErrors:rendererErrors.slice(-20)}));
    throw err;
   }
   assert.equal(await page.evaluate(()=>G.PKMSVVRaidLanQA.lobby()?.raid),null);
   assert.ok(/^[A-Za-z0-9_-]{16}$/.test(await page.locator('[data-raid-lobby-control="share"]').inputValue()));
   const invite=page.locator('[data-raid-lobby-control="invite"]');
   await invite.waitFor();
   const info=await page.evaluate(()=>fetch('/lan/info',{cache:'no-store'}).then(r=>r.json()));
   if(info.addresses?.length){
    await page.waitForFunction(()=>{const v=document.querySelector('[data-raid-lobby-control="invite"]')?.value;return !!v&&!/localhost|127\.0\.0\.1/.test(v);},null,{timeout:15000});
    const url=new URL(await invite.inputValue());assert.ok(info.addresses.includes(url.hostname));assert.equal(url.searchParams.get('pkmsvvMode'),'raid');assert.equal(url.searchParams.get('pkmsvvCode'),await page.locator('[data-raid-lobby-control="share"]').inputValue());
   }else assert.equal(await invite.inputValue(),'','No LAN address must not produce a loopback invitation');
   await page.locator('[data-raid-lobby-control="leave"]').click();
   await page.locator('[data-raid-coop-entry]').waitFor();
   const oldJoin=page.locator('[data-local-role="join"]');
   if(await oldJoin.count()){
    const details=page.locator('details').filter({has:oldJoin});
    if(!await details.evaluate(el=>el.open))await details.locator('summary').click();
    await oldJoin.click();
   }else await page.locator('[data-role="join"]').click();
   await page.locator('[data-raid-other-host]').waitFor({timeout:45000});
   await page.locator('#pkmsvv-legendary-raid-hub [data-back]').click();await page.locator('#pkmsvv-coop-close').click();
   console.log('PACKAGED_PC_PUBLIC_RAID_HOST_PASS');

  }
  if(process.env.PKMSVV_TEST_CONTROLLER_AUDIT==='1'){
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await page.evaluate(()=>localStorage.setItem('ps.lang','en'));await page.reload();
   await page.waitForFunction(()=>G.DB?.save&&G.PKMSVVModalNavQA,null,{timeout:40000});
   await page.evaluate(()=>{window.__auditPad={connected:true,id:'QA standard controller',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__auditPad]});});
   const proof=await page.evaluate(require('./helpers/controller-settings-lobby.cjs'));
   console.log((packaged?'PACKAGED_PC_CONTROLLER_PASS=':'DEV_PC_CONTROLLER_PASS=')+JSON.stringify(proof));
  }
  assert.equal(await page.evaluate(()=>typeof window.PKMSVVUpdater?.status),'function');
  assert.equal((await page.evaluate(()=>window.PKMSVVUpdater.status())).build,require('../config/update-channel.json').build);
  const initial=page.url(),start=Date.now();
  const failed=await page.evaluate(address=>window.PKMSVVLANDesktop.connect({address}), '127.0.0.1:'+stalled.address().port);
  assert.equal(failed.ok,false);assert.match(failed.error,/không phản hồi/);assert.equal(page.url(),initial);
  assert.ok(Date.now()-start<6500);
  // Verify the renderer remains responsive and the same window can retry.
  assert.equal(await page.evaluate(()=>2+2),4);
  const target='http://127.0.0.1:'+host.port+'/game/';
  // Deliberately pending nonessential image: a real ready game must still Join.
  await page.route('**/qa-never-finishes.png',()=>{});
  await page.route('http://127.0.0.1:'+host.port+'/game/?*',async route=>{
   const response=await route.fetch();const html=await response.text();
   await route.fulfill({response,body:html.replace('</body>','<img src="/qa-never-finishes.png" alt="" style="position:fixed;left:-200px;top:-200px;width:1px;height:1px"></body>')});
  });
  await Promise.all([
   page.waitForURL(url=>url.origin==='http://127.0.0.1:'+host.port&&url.pathname==='/game/',{waitUntil:'domcontentloaded'}),
   page.evaluate(address=>{void window.PKMSVVLANDesktop.connect({address,role:'join',mode:'eggrush'});},target)
  ]);
  await page.waitForFunction(()=>window.G?.LanBus&&window.PKMSVVCoop?.mode==='eggrush');
  let nativeLog='';for(let i=0;i<40;i++){
   const folder=await app.evaluate(({app})=>app.getPath('userData'));
   nativeLog=require('node:fs').readFileSync(path.join(folder,'lan-host-startup.log'),'utf8');
   if(nativeLog.includes('Joined LAN Host '+new URL(target).origin))break;
   await page.waitForTimeout(100);
  }
  assert.ok(nativeLog.includes('Joined LAN Host '+new URL(target).origin),'Native IPC must complete Join, without timeout/rollback: '+nativeLog);
  assert.equal(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed()).length),1);
  if(raid)assert.deepEqual(await page.evaluate(()=>({capability:window.PKMSVVRaidHostCapability,socket:!!G.PKMSVVRaidSocketQA})),{capability:null,socket:false});
  console.log('PASS native PC: stalled IP times out, same window retries and joins another Host despite a pending image, mode preserved');
 }finally{
  await app?.close();for(const s of stalledSockets)s.destroy();await new Promise(r=>stalled.close(r));await host.close();
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
