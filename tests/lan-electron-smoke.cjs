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
  if(raid)args.push('--raid-qa');
  app=await _electron.launch({executablePath:packaged||require('electron'),args});
  const page=await app.firstWindow();
  await page.waitForFunction(()=>window.G?.DB?.save&&window.PKMSVVLANDesktop?.connect,null,{timeout:30000});
  assert.equal(await page.evaluate(()=>window.PKMSVV_LOCAL_UI_MODE),'lan');
  if(raid){
   await page.waitForFunction(()=>!!G.PKMSVVRaidLanQA,null,{timeout:30000});
   assert.deepEqual(await page.evaluate(()=>window.PKMSVVRaidHostCapability),{protocol:1,auto:true});
   assert.equal(new URL(page.url()).search,'');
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
