'use strict';
// Same compiled full build on two local servers, differing only in host
// capability. A static file is equivalent to the disabled marker.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_RAID_REMOTE_URL||'';
 if(remote&&remote!=='https://beta.pkmsvv-web.pages.dev'&&!(remote==='https://pkmsvv-web.pages.dev'&&process.env.PKMSVV_PUBLIC_WEB_APPROVED==='1'))throw Error('Unexpected remote Raid test origin');
 const root=path.resolve('dist/lan');
 const marker=path.join(root,'game/js/ui/pkmsvv-raid-local-capability.js');
 if(!remote)assert.equal(fs.readFileSync(marker,'utf8'),'window.PKMSVVRaidHostCapability=null;\n');
 let disabled,enabled,browser;
 try{
  if(!remote){
   disabled=await startServer({root,host:'127.0.0.1',port:0});
   enabled=await startServer({root,host:'127.0.0.1',port:0,raidPilot:true,raidAuto:true});
  }
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const reports=[];
  const cases=remote?[[null,'/game/',null],[null,'/ai/game/',null]]:[[disabled,'/game/?pkmsvvRaidLanQA=1',null],[enabled,'/ai/game/?pkmsvvWifi=1',{protocol:1,auto:true}]];
  for(const [server,route,expected] of cases){
   const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await p.goto((remote||'http://127.0.0.1:'+server.port)+route,{waitUntil:'domcontentloaded',timeout:40000});
   await p.waitForFunction(()=>!!window.G?.PKMSVVLegendaryRaidQA,null,{timeout:40000});
   const state=await p.evaluate(()=>({capability:window.PKMSVVRaidHostCapability,socket:!!G.PKMSVVRaidSocketQA,lan:!!G.PKMSVVRaidLanQA}));
   assert.deepEqual(state,{capability:expected,socket:false,lan:false});
   if(remote||server===disabled){
    await p.waitForFunction(()=>!!G.DB?.save,null,{timeout:20000});
    await p.evaluate(()=>{
     const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:false,pkmsvvChapter10Seen:false,pkmsvvRayquazaDefeated:true});
     s.owned={...s.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();
    });
    await p.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
    await p.waitForFunction(()=>!!window.PKMSVVCoop?.open);
    const menuCoop=p.locator('#scr-menu [data-go="multiplayer"]:visible,#scr-menu [data-go="online"]:visible,#pkmsvv-coop-lan-entry:visible,#pkmsvv-full-lan-entry:visible').first();
    await menuCoop.click({timeout:15000});
    const tile=p.locator('#pkmsvv-coop-modes [data-raid-coop-entry]');
    await tile.waitFor({state:'visible'});
    assert.equal(await p.locator('#pkmsvv-coop-modes .pkmsvv-mode-card').count(),6);
    assert.equal(await p.locator('#pkmsvv-coop-modes [data-mode]').count(),6);
    assert.equal(await tile.isDisabled(),true);
    assert.match(await tile.innerText(),/Mở sau Chương 10|Unlock after Chapter 10/);
    assert.equal(await p.evaluate(()=>G.PKMSVVLegendaryRaidQA.open()),false);
    await p.locator('#pkmsvv-coop-close').click();
    await p.evaluate(()=>{const s=G.DB.save;s.pkmsvvChapter10Done=true;s.pkmsvvChapter10Seen=true;G.DB.commit(true);G.Flow.goMenu();});
    assert.equal(await p.locator('#pkmsvv-legendary-raid-entry').count(),0,'no duplicate main-menu Raid entry after Ch10');
    await menuCoop.click({timeout:15000});
    await tile.waitFor({state:'visible'});
    assert.equal(await tile.isEnabled(),true);
    assert.doesNotMatch(await tile.innerText(),/Raid LAN|LAN Raid/);
    await p.setViewportSize({width:620,height:390});await tile.scrollIntoViewIfNeeded();await tile.focus();
    await p.keyboard.press('Enter');
    assert.equal(await tile.getAttribute('aria-pressed'),'true');
    assert.equal(await p.locator('#pkmsvv-legendary-raid-hub').count(),0);
    for(const role of ['host','join','ai'])assert.equal(await p.locator('#pkmsvv-coop-actions [data-role="'+role+'"]').isEnabled(),true);
    // Explicitly exercise the preserved legacy local-host fallback.
    const fallback=p.locator('[data-local-role="host"]');
    if(await fallback.count()){
     await p.locator('details').filter({has:fallback}).locator('summary').click();
     await fallback.click();
    }else await p.locator('[data-role="host"]').click();
    assert.match(await p.locator('#pkmsvv-coop-detail').innerText(),/PC Host/);
    if(await fallback.count())await p.locator('[data-local-role="join"]').click();
    else await p.locator('[data-role="join"]').click();
    assert.equal(await p.locator('#pkmsvv-coop-detail input').count(),1);
    await p.locator('[data-role="ai"]').click();
    await p.locator('[data-raid-ai-pick="0"]').waitFor();
    assert.equal(await p.evaluate(()=>G.Game.state),'ui','AI choice opens lobby before gameplay');
    // Select a different actual AI Pokémon before starting, as a real player.
    const picker=p.locator('[data-raid-ai-pick="0"]');
    const other=await picker.evaluate(el=>[...el.options].find(o=>!o.disabled&&o.value==='133')?.value);
    assert.equal(other,'133');await picker.selectOption(other);
    await p.locator('[data-raid-ai-start]').click();
    await p.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVLegendaryRaidCombatQA.status()?.random===true,null,{timeout:30000});
    const encounter=await p.evaluate(()=>{const s=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(s.bossId);return {dex:s.dex,variant:s.variant,actor:e.dex,shiny:e.shiny,party:s.partySize,reward:s.rewardedMode};});
    assert.ok([150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008].includes(encounter.dex));assert.equal(encounter.actor,encounter.dex);assert.equal(encounter.shiny,encounter.variant==='shiny');assert.equal(encounter.party,4);assert.equal(encounter.reward,true);assert.ok(await p.evaluate(()=>G.PKMSVVRaidPartyQA.actors().some(a=>a.dex===133)),'Selected AI enters the actual battle');
    await p.evaluate(()=>G.Game.quit());
    await p.locator('[data-raid-result="quit"]').waitFor();
    assert.equal(await p.locator('[data-raid-dex],[data-raid-variant],[data-raid-practice],[data-raid-rewarded],.pkmsvv-raid-qa-note').count(),0);
    await p.locator('#pkmsvv-legendary-raid-hub [data-back]').click();
    await tile.waitFor({state:'visible'});assert.equal(await tile.getAttribute('aria-pressed'),'true');
    state.coopRaidGateway={actualMenuClick:true,lockedBefore:true,openedAfter:true,existingModes:5,staticAi:true,randomBattle:encounter,noQaPicker:true};

   }
   assert.deepEqual(errors,[]);reports.push({route,...state});await ctx.close();
  }
  console.log('RAID_LOCAL_CAPABILITY_BROWSER_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await enabled?.close();await disabled?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
