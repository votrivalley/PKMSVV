'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const remote=process.env.PKMSVV_AI_LOBBY_REMOTE_URL||process.env.PKMSVV_QA_URL||'';
 if(remote&&!['https://beta.pkmsvv-web.pages.dev','http://127.0.0.1:17869'].includes(remote))throw Error('Unexpected QA origin');
 const server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0}),origin=remote||'http://127.0.0.1:'+server.port;
 const out=path.resolve('dist/coop-ai-lobby-qa');fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'}),errors=[],checks=[];
 try{for(const touch of [false,true])for(const lang of ['vi','en']){
  const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:800},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});await ctx.addInitScript(lang=>{localStorage.setItem('ps.lang',lang);window.__pkmsvvPippiGuideQABypass=true;},lang);
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin+'/game/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVLegendaryRaidCombatQA,null,{timeout:90000});
  await p.evaluate(()=>{Object.assign(G.DB.save,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});G.DB.save.owned={...G.DB.save.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();});
  for(const mode of ['coop','royale','eggrush','berry','berryeasy','fossil_lab']){
   await p.evaluate(async mode=>{await G.Social.createRoom(mode,'private');await G.LanBus.request('addBot',{dex:1});G.LobbyUI.open();},mode);
   const state=await p.evaluate(()=>({uid:G.Social.room.members.find(m=>m.bot).uid,count:G.Social.room.members.length,human:JSON.stringify(G.Social.room.members.find(m=>!m.bot))}));
   const pick=p.locator('[data-coop-ai-pick="'+state.uid+'"]');await pick.waitFor();assert.equal(await p.locator('#pkmsvv-lan-ai-species').isVisible(),false);
   if(lang==='en'){
    assert.match(await p.locator('#pkmsvv-lan-ai-add').innerText(),/Add AI/);
    assert.match(await pick.locator('..').locator('.pkmsvv-kick').innerText(),/Remove AI/);
    assert.match(await p.locator('#pkmsvv-lan-copy-invite').innerText(),/Copy invitation|Invite over Wi-Fi/);
    assert.doesNotMatch(await pick.locator('..').innerText(),/Bỏ AI|Máy/);
   }
   const height=await pick.evaluate(el=>el.getBoundingClientRect().height);assert.ok(height>=26&&height<=30,'compact species select height '+height);
   // Native keyboard-select, real bus request and live room redraw.
   await pick.focus();await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await pick.selectOption('133');
   await p.waitForFunction(uid=>G.Social.room.members.find(m=>m.uid===uid)?.dex===133,state.uid);
   const changed=await p.evaluate(uid=>({uid:G.Social.room.members.find(m=>m.bot).uid,count:G.Social.room.members.length,human:JSON.stringify(G.Social.room.members.find(m=>!m.bot)),dex:G.Social.room.members.find(m=>m.uid===uid).dex}),state.uid);
   assert.deepEqual({...changed,dex:undefined},{...state,dex:undefined});assert.equal(changed.dex,133);assert.equal(await p.locator('[data-coop-ai-pick]').count(),1,'room updates must not duplicate species pickers');
   assert.equal(await pick.inputValue(),'133');assert.match(await pick.locator('..').innerText(),/Eevee/);
   if(mode==='fossil_lab')assert.match(await p.locator('#lobby-sub').innerText(),lang==='vi'?/Khai quật hóa thạch/:/Fossil Expedition/);
   await p.screenshot({path:path.join(out,(touch?'touch':'desktop')+'-'+lang+'-'+mode+'.png')});
   await pick.locator('..').locator('.pkmsvv-kick').click();await p.waitForFunction(()=>G.Social.room.members.length===1);await p.locator('#pkmsvv-lan-ai-add').click();await p.waitForFunction(()=>G.Social.room.members.length===2);assert.equal(await p.locator('[data-coop-ai-pick]').count(),1);
   checks.push({touch,lang,mode,height,identityPreserved:true,removeAdd:true});await p.evaluate(async()=>{await G.Social.leaveRoom();G.Flow.goMenu();});
  }
  // The selected species must become the actual native gameplay actor.
  await p.evaluate(async()=>{await G.Social.createRoom('coop','private');await G.LanBus.request('addBot',{dex:1});G.LobbyUI.open();});await p.locator('[data-coop-ai-pick]').selectOption('133');await p.waitForFunction(()=>G.Social.room.members.some(m=>m.bot&&m.dex===133));await p.locator('#lobby-start').click();await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:30000});
  assert.ok(await p.evaluate(()=>G.Coop.players().some(p=>p.lanBot&&p.dex===133)),'selected Eevee must enter gameplay');
  await ctx.close();
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({checks,errors},null,2));console.log('COOP_AI_SHARED_LOBBY_PASS cases='+checks.length+' all six modes, desktop/touch, vi/en, actual selected combat actor');
 }finally{await browser.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
