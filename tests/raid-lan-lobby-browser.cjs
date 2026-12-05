'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');

(async()=>{
 const auto=process.env.PKMSVV_TEST_RAID_AUTO==='1';
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true,raidAuto:auto});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const errors=[],pages=[];
  const regional=process.env.PKMSVV_REGIONAL_FORMS_QA==='1';
  for(const dex of [25,9,3,4]){
   const context=await browser.newContext({viewport:dex===25?{width:1280,height:800}:{width:844,height:390},hasTouch:dex===9});
   const page=await context.newPage();pages.push(page);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{
    window.__pkmsvvPippiGuideQABypass=true;
    window.__raidPad={connected:true,id:'QA controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__raidPadEnabled?[window.__raidPad]:[]});
   });
   await page.goto('http://127.0.0.1:'+server.port+'/game/'+(auto?'':'?pkmsvvRaidLanQA=1'),{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:40000});
   if(auto)assert.deepEqual(await page.evaluate(()=>({query:location.search,capability:window.PKMSVVRaidHostCapability})),{query:'',capability:{protocol:1,auto:true}});
   await page.evaluate(({dex,regional})=>{
    const s=G.DB.save;Object.assign(s,{partner:dex,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1},6:{at:1},[dex]:{at:1}};
    if(regional&&dex===9)G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:raid-lobby:1',baseDex:37,formId:500037,shiny:true});
    G.DB.commit(true);G.Flow.goMenu();
   },{dex,regional});
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
  }
  const [host,guest,third,fourth]=pages;
  const original=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const ctl=(p,id)=>p.locator('[data-raid-lobby-control="'+id+'"]');
  assert.equal(await host.locator('#pkmsvv-legendary-raid-entry').count(),0);
  await host.evaluate(()=>G.PKMSVVLegendaryRaidQA.open());
  await host.locator('[data-raid-lobby-entry]:enabled').press('Enter');
  await host.locator('[data-raid-lobby-control="create"]:enabled').waitFor();
  await ctl(host,'create').press('Enter');
  await ctl(host,'share').waitFor();
  assert.equal(await ctl(host,'start').isDisabled(),true);
  const code=await ctl(host,'share').inputValue();

  // Deterministically exercise the touch-before-sprite-decode race; delay
  // completion of real Image.decode, never bypass resource verification.
  await guest.bringToFront();
  await guest.evaluate(()=>{
   const decode=Image.prototype.decode;let release;
   const gate=new Promise(resolve=>{release=resolve;});
   Image.prototype.decode=function(...args){const result=decode.apply(this,args);return result.then(v=>gate.then(()=>v));};
   window.__raidReleaseDecode=()=>{Image.prototype.decode=decode;release();delete window.__raidReleaseDecode;};
  });
  assert.equal(await guest.locator('#pkmsvv-legendary-raid-entry').count(),0);
  await guest.evaluate(()=>{void G.PKMSVVLegendaryRaidQA.open();});
  await guest.locator('#pkmsvv-legendary-raid-hub[data-raid-verifying="1"]').waitFor();
  assert.equal(await guest.locator('[data-raid-lobby-entry]').isDisabled(),true,'early touch must not target a soon-replaced entry');
  assert.equal(await guest.locator('#pkmsvv-legendary-raid-hub [data-back]').isEnabled(),true,'can close while verifying');
  await guest.evaluate(()=>window.__raidReleaseDecode());
  await guest.locator('#pkmsvv-legendary-raid-hub[data-raid-verifying="0"] [data-raid-lobby-entry]:enabled').tap();
  await ctl(guest,'code').fill(code);
  await ctl(guest,'join').tap();
  await ctl(guest,'pick').waitFor();
  await ctl(guest,'pick').selectOption(regional?'37:500037:1':'25:0:0');
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members[1]?.dex!==9);
  await ctl(guest,'ready').tap();

  await host.bringToFront();
  await host.evaluate(()=>{G.Settings.set('gamepad',true);window.__raidPadEnabled=true;});
  const press=async n=>host.evaluate(n=>{
   window.__raidPad.buttons[n]={pressed:true,value:1};G.Pad.poll(.016);
   window.__raidPad.buttons[n]={pressed:false,value:0};G.Pad.poll(.016);
  },n);
  const joinFrom=async p=>{
   assert.equal(await p.locator('#pkmsvv-legendary-raid-entry').count(),0);
  await p.evaluate(()=>G.PKMSVVLegendaryRaidQA.open());
   await p.locator('[data-raid-lobby-entry]:enabled').press('Enter');
   await ctl(p,'code').fill(code);
   await ctl(p,'join').press('Enter');
   await ctl(p,'pick').waitFor();
  };
  await ctl(host,'ready').focus();await press(0);
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members.every(m=>m.ready));
  assert.equal(await ctl(host,'start').isDisabled(),false);
  const editCharizard=async()=>{
   await ctl(host,'pick').focus();await press(0);
   assert.equal(await ctl(host,'pick').getAttribute('data-pkmsvv-pad-edit'),'1');
   const steps=await ctl(host,'pick').evaluate(el=>{
    const target=Array.from(el.options).findIndex(o=>o.value==='6:0:0');
    if(target<0)throw Error('Missing owned Charizard');
    return (target-el.selectedIndex+el.options.length)%el.options.length;
   });
   assert.ok(steps>0);
   for(let i=0;i<steps;i++)await press(13);
   assert.equal(await ctl(host,'pick').inputValue(),'6:0:0');
  };
  // A remote join must not remove the actual focused native select.
  await editCharizard();
  await host.evaluate(()=>{window.__raidEditedPicker=document.querySelector('[data-raid-lobby-control="pick"]');});
  await joinFrom(third);
  await host.bringToFront();
  await host.waitForFunction(()=>{const room=G.PKMSVVRaidLanQA.lobby(),cards=[...document.querySelectorAll('[data-raid-lobby-members] [data-raid-member]')];return room?.members.length===3&&cards.length===3&&cards.every((c,i)=>c.dataset.raidMember===room.members[i].uid);});
  assert.equal(await host.locator('[data-raid-lobby-members] .lob-card').count(),4);
  assert.equal(await host.locator('[data-raid-lobby-members] .lob-card.empty').count(),1);
  assert.equal(await host.evaluate(()=>window.__raidEditedPicker===document.querySelector('[data-raid-lobby-control="pick"]')),true);
  assert.equal(await ctl(host,'pick').inputValue(),'6:0:0');
  assert.equal(await ctl(host,'pick').getAttribute('data-pkmsvv-pad-edit'),'1');
  assert.equal(await ctl(host,'start').isDisabled(),true);
  await press(1);
  assert.equal(await ctl(host,'pick').inputValue(),'25:0:0');
  assert.equal(await ctl(host,'pick').getAttribute('data-pkmsvv-pad-edit'),null);
  assert.equal(await host.evaluate(()=>G.PKMSVVRaidLanQA.lobby().members[0].ready),true);
  await editCharizard();await press(0);
  await host.waitForFunction(()=>{const m=G.PKMSVVRaidLanQA.lobby()?.members[0];return m?.dex===6&&!m.ready;});
  assert.equal(await ctl(host,'start').isDisabled(),true);
  await ctl(third,'ready').press('Enter');
  await joinFrom(fourth);
  await host.bringToFront();
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members.length===4);
  assert.equal(await ctl(host,'start').isDisabled(),true);
  await ctl(fourth,'ready').press('Enter');
  await host.bringToFront();
  await ctl(host,'ready').focus();await press(0);
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.lobby()?.members.length===4&&G.PKMSVVRaidLanQA.lobby().members.every(m=>m.ready));
  await ctl(host,'start').focus();
  await press(1);
  await host.locator('[data-raid-lobby-entry]').waitFor();
  assert.equal(await host.evaluate(()=>G.Game.state),'ui');
  await host.locator('[data-raid-lobby-entry]:enabled').press('Enter');
  await ctl(host,'start').press('Enter');
  await Promise.all(pages.map(page=>page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVRaidLanQA.status().seq>0)));
  assert.equal(await host.evaluate(()=>G.Game.player.dex),6);
  assert.equal(await guest.evaluate(()=>G.Game.player.dex),regional?500037:25);
  assert.equal(await third.evaluate(()=>G.Game.player.dex),3);
  assert.equal(await fourth.evaluate(()=>G.Game.player.dex),4);
  const rosters=await Promise.all(pages.map(page=>page.evaluate(()=>G.PKMSVVRaidLanQA.status().frame.team.map(({uid,dex,shiny,formId})=>({uid,dex,shiny,...(formId?{formId}: {})})))));
  const expected=[{dex:6,shiny:false},regional?{dex:37,shiny:true,formId:500037}:{dex:25,shiny:false},{dex:3,shiny:false},{dex:4,shiny:false}];
  for(const roster of rosters){
   assert.equal(new Set(roster.map(m=>m.uid)).size,4);
   assert.deepEqual(roster.map(({uid,...m})=>m).sort((a,b)=>a.dex-b.dex),[...expected].sort((a,b)=>a.dex-b.dex));
  }
  const roster=rosters[0];
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),original);
  await host.evaluate(()=>G.Game.quit());
  await Promise.all(pages.map(page=>page.locator('[data-raid-result="quit"]').waitFor()));
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),original);
  await host.locator('[data-raid-lobby-entry]:enabled').press('Enter');
  await ctl(host,'leave').press('Enter');
  await ctl(host,'create').waitFor();
  assert.deepEqual(errors,[]);
  console.log('RAID_LAN_LOBBY_NATIVE_PASS='+JSON.stringify({regional,roster,keyboard:true,touch:true,gamepad:true,gamepadPickCancel:true,remoteJoinDuringPick:true,loadingTouchGate:true,plainUrl:auto,players:4}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
