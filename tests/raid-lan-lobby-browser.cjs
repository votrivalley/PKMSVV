'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');

(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const errors=[],pages=[];
  const regional=process.env.PKMSVV_REGIONAL_FORMS_QA==='1';
  for(const dex of [25,9]){
   const context=await browser.newContext({viewport:dex===25?{width:1280,height:800}:{width:844,height:390},hasTouch:dex===9});
   const page=await context.newPage();pages.push(page);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{
    window.__pkmsvvPippiGuideQABypass=true;
    window.__raidPad={connected:true,id:'QA controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__raidPadEnabled?[window.__raidPad]:[]});
   });
   await page.goto('http://127.0.0.1:'+server.port+'/game/?pkmsvvRaidLanQA=1',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:40000});
   await page.evaluate(({dex,regional})=>{
    const s=G.DB.save;Object.assign(s,{partner:dex,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1},6:{at:1},[dex]:{at:1}};
    if(regional&&dex===9)G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:raid-lobby:1',baseDex:37,formId:500037,shiny:true});
    G.DB.commit(true);G.Flow.goMenu();
   },{dex,regional});
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
  }
  const [host,guest]=pages;
  const original=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const ctl=(p,id)=>p.locator('[data-raid-lobby-control="'+id+'"]');
  await host.locator('#pkmsvv-legendary-raid-entry').press('Enter');
  await host.locator('[data-raid-lobby-entry]').press('Enter');
  await host.locator('[data-raid-lobby-control="create"]:enabled').waitFor();
  await ctl(host,'create').press('Enter');
  await ctl(host,'share').waitFor();
  assert.equal(await ctl(host,'start').isDisabled(),true);
  const code=await ctl(host,'share').inputValue();

  await guest.locator('#pkmsvv-legendary-raid-entry').tap();
  await guest.locator('[data-raid-lobby-entry]').tap();
  await ctl(guest,'code').fill(code);
  await ctl(guest,'join').tap();
  await ctl(guest,'pick').waitFor();
  await ctl(guest,'pick').selectOption(regional?'37:500037:1':'25:0:0');
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members[1]?.dex!==9);
  await ctl(guest,'ready').tap();

  await ctl(host,'pick').selectOption('6:0:0');
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members[0]?.dex===6);
  assert.equal(await ctl(host,'start').isDisabled(),true);
  await host.bringToFront();
  await host.evaluate(()=>{G.Settings.set('gamepad',true);window.__raidPadEnabled=true;});
  const press=async n=>host.evaluate(n=>{
   window.__raidPad.buttons[n]={pressed:true,value:1};G.Pad.poll(.016);
   window.__raidPad.buttons[n]={pressed:false,value:0};G.Pad.poll(.016);
  },n);
  await ctl(host,'ready').focus();
  await press(0);
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members.every(m=>m.ready));
  await ctl(host,'start').focus();
  await press(1);
  await host.locator('[data-raid-lobby-entry]').waitFor();
  assert.equal(await host.evaluate(()=>G.Game.state),'ui');
  await host.locator('[data-raid-lobby-entry]').press('Enter');
  await ctl(host,'start').press('Enter');
  for(const page of pages)await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVRaidLanQA.status().seq>0);
  assert.equal(await host.evaluate(()=>G.Game.player.dex),6);
  assert.equal(await guest.evaluate(()=>G.Game.player.dex),regional?500037:25);
  const roster=await guest.evaluate(()=>G.PKMSVVRaidLanQA.status().frame.team.map(({dex,shiny,formId})=>({dex,shiny,...(formId?{formId}: {})})));
  assert.deepEqual(roster,[{dex:6,shiny:false},regional?{dex:37,shiny:true,formId:500037}:{dex:25,shiny:false}]);
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),original);
  await host.evaluate(()=>G.Game.quit());
  for(const page of pages)await page.locator('[data-raid-result="quit"]').waitFor();
  await host.locator('[data-raid-lobby-entry]').press('Enter');
  await ctl(host,'leave').press('Enter');
  await ctl(host,'create').waitFor();
  assert.deepEqual(errors,[]);
  console.log('RAID_LAN_LOBBY_NATIVE_PASS='+JSON.stringify({regional,roster,keyboard:true,touch:true,gamepad:true}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
