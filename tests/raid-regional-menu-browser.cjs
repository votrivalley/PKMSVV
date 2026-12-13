'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {startServer}=require('../lan-server/server.cjs');
(async()=>{
const server=process.env.PKMSVV_QA_URL?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true,raidAuto:true});
const origin=process.env.PKMSVV_QA_URL||'http://127.0.0.1:'+server.port;
const out=path.resolve('dist/raid-regional-menu-qa');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});const errors=[];
async function page(){const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});const p=await context.newPage();p.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR '+e.message)});await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});await p.goto(origin+'/game/',{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVRegionalProgressionQA&&G.PKMSVVLegendaryRaidQA,null,{timeout:120000});await p.evaluate(()=>{Object.assign(G.DB.save,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});G.DB.save.owned={...G.DB.save.owned,25:{at:1},37:{at:2}};G.DB.commit(true);G.Flow.goMenu();});return p;}
try{
 const p=await page();console.log('QA_BOOT_READY');
 await p.evaluate(()=>window.PKMSVVCoop.open('raid'));await p.locator('[data-role="ai"]').click();await p.locator('[data-raid-ai-pick="0"]').waitFor({timeout:90000});
 assert.equal(await p.evaluate(()=>G.Game.state),'ui');assert.equal(await p.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.active),false);
 await p.waitForFunction(()=>document.querySelector('[data-raid-ai-start]')?.disabled===false);
 await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement?.dataset.raidAiRemove),'0');
 await p.keyboard.press('Shift+Tab');console.log('SHIFT_TAB_FOCUS '+await p.evaluate(()=>document.activeElement?.outerHTML.slice(0,250)));assert.equal(await p.evaluate(()=>document.activeElement?.dataset.raidAiPick),'0');
 await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement?.dataset.raidAiPick),'0');
 await p.locator('[data-raid-ai-pick="0"]').selectOption('25');await p.locator('[data-raid-ai-pick="1"]').selectOption('133');await p.locator('[data-raid-ai-remove="2"]').click();
 const expected=await p.evaluate(()=>G.PKMSVVRaidPartyQA.roster().map(x=>x.dex));assert.deepEqual(expected,[25,133]);await p.screenshot({path:path.join(out,'raid-ai-lobby.png')});
 await p.locator('[data-raid-ai-start]').click();await p.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:90000});
 const actual=await p.evaluate(()=>G.PKMSVVRaidPartyQA.actors().map(p=>p.dex));assert.deepEqual(actual,expected);
 assert.equal(await p.locator('#pkmsvv-raid-practice-hud [data-raid-ally-hud]').count(),0,'boss HUD must contain only boss data');
 const sidebar=await p.evaluate(async()=>{
  const seen=[],old=G.I18n.rawCanvas;G.I18n.rawCanvas=function(ctx,method,...args){if(method==='fillText'&&args[1]<100&&args[2]<160)seen.push(String(args[0]));return old.call(this,ctx,method,...args);};
  try{await new Promise(r=>setTimeout(r,350));return {seen,mates:G.PKMSVVLegendaryRaidCombatQA.hudMates().map(m=>({dex:m.pl.dex,name:m.name,hp:m.pl.hp,maxHp:m.pl.maxHp,connected:m.connected}))};}finally{G.I18n.rawCanvas=old;}
 });
 assert.deepEqual(sidebar.mates.map(x=>x.dex),expected);for(const m of sidebar.mates){assert.ok(sidebar.seen.includes(m.name),'native Co-op sidebar did not draw '+m.name);assert.ok(m.connected&&m.hp>0&&m.maxHp>=m.hp);}
 await p.screenshot({path:path.join(out,'raid-shared-coop-hud.png')});
console.log('RAID_AI_LOBBY_NATIVE_PASS '+JSON.stringify({expected,actual}));await p.context().close();
 const fossil=await page();await fossil.evaluate(async()=>{await G.Social.createRoom('fossil_lab','private');G.LobbyUI.open();});
 assert.match(await fossil.locator('#lobby-sub').innerText(),/Khai quật hóa thạch/);assert.doesNotMatch(await fossil.locator('#lobby-sub').innerText(),/Sống Sót/);await fossil.screenshot({path:path.join(out,'fossil-room-name.png')});await fossil.context().close();
 const q=await page();await q.evaluate(()=>{const s=G.DB.save;s.coins=1000000;G.PKMSVVBox.persistMigration();const forms=G.PKMSVV_REGIONAL_FORMS_QA.forms;const f=forms.find(x=>x.id===500037);for(let i=1;i<=16;i++)G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:rank-browser:'+i,baseDex:f.baseDex,formId:f.id,shiny:false});G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:rank-shiny:1',baseDex:f.baseDex,formId:f.id,shiny:true});G.PKMSVVBoxHubUI.openBox();});
 const gen=q.locator('#pkmbx-box-gen');
 const selectGen=async value=>{
  assert.equal(await gen.count(),1,'Regional generation filter exists exactly once');
  if(!await gen.isVisible())await q.locator('#pkmbx-box-filter-toggle').click();
  await gen.selectOption(value);
  assert.equal(await gen.inputValue(),value);
 };
 await selectGen('1');
 assert.equal(await q.locator('#pkmbx-grid [data-regional-form-id="500037"]').count(),0);
 await selectGen('7');
 await q.locator('#pkmbx-grid [data-regional-form-id="500037"]').click();await q.locator('[data-regional-rank-up="500037"]').click();
 const rank=await q.evaluate(()=>G.PKMSVVRegionalProgressionQA.rankState(G.DB.save,500037));assert.equal(rank.rank,1);assert.equal(rank.copies,15);assert.equal(rank.available.length,14);
 await q.locator('[data-regional-upgrades] summary').click();await q.locator('[data-regional-upgrade="hp"]').click();
 const upgrades=await q.evaluate(()=>G.PKMSVVRegionalProgressionQA.upgradeState(G.DB.save,500037));assert.equal(upgrades.levels.hp,1);
 await q.evaluate(async()=>{await G.Sprites.preload([25,500037],8000,false);});
 // The selected profile and the collection are now separate pages.
 // Check pixels on the active profile, then on the visible collection;
 // never wait for animation of a canvas under display:none.
 const hero='#pkmbx-profile[data-regional-profile="500037"] canvas[data-regional-hero="500037"]',tile='#pkmbx-grid [data-regional-form-id="500037"]';
 const painted=async selector=>{
  await q.locator(selector).waitFor({state:'visible',timeout:15000});
  await q.waitForFunction(selector=>{const c=document.querySelector(selector);if(!c||!c.getClientRects().length)return false;return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0);},selector,{timeout:15000});
 };
 assert.equal(await q.evaluate(()=>G.PKMSVVBoxHubUI.screen()),'detail');
 await painted(hero);
 await q.screenshot({path:path.join(out,'regional-rank-upgrades.png')});
 await q.locator('[data-pokemon-detail-back="box"]').click();
 assert.equal(await q.evaluate(()=>G.PKMSVVBoxHubUI.screen()),'list');
 assert.equal(await gen.inputValue(),'7');
 await painted(tile+' canvas');
 await q.screenshot({path:path.join(out,'regional-collection-after-upgrade.png')});
 await q.locator(tile).click();await painted(hero);
 console.log('REGIONAL_VISIBLE_PROFILE_AND_COLLECTION_SPRITES_PASS');
 const unchanged=await q.evaluate(()=>({ordinaryRank:G.PKMSVVBox2.speciesProgress(G.DB.save,37).rank,shiny:G.PKMSVVRegionalOwnershipQA.owned(G.DB.save.pkmsvvRegionalOwnershipQA).find(x=>x.formId===500037).shiny}));assert.equal(unchanged.ordinaryRank,0);assert.equal(unchanged.shiny,true);
 await q.reload({waitUntil:'domcontentloaded'});await q.waitForFunction(()=>G.PKMSVVRegionalProgressionQA&&G.DB?.save);assert.equal(await q.evaluate(()=>G.PKMSVVRegionalProgressionQA.rankState(G.DB.save,500037).rank),1);

 await q.evaluate(()=>G.Flow.goMenu());await q.evaluate(()=>G.PKMSVVBoxHubUI.openBox());
 await selectGen('7');await q.locator('#pkmbx-grid [data-regional-form-id="500037"]').click();
 assert.match(await q.locator('[data-regional-profile="500037"] .pkmbx-hero-title').innerText(),/PKMSVV #1031/);
 for(let level=2;level<=5;level++){await q.locator('[data-regional-rank-up="500037"]').click();if(level===3)await q.locator('[data-regional-branch="offense"]').click();}
 await q.locator('[data-regional-favorite="500037"]').click();
 await q.locator('[data-regional-play="normal"]').click();
 await q.evaluate(()=>{G.PKMSVVBoxHubUI.closeBox();const s=G.DB.save;s.pkmsvvExploreSeals={Kanto:true,Johto:true,Hoenn:true,Sinnoh:true,Unova:true,Kalos:true};G.DB.commit(true);if(!G.PKMSVVQuickRegion.choose(6))throw Error('Alola Explore unavailable');window.__skipBerry=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(b=>/Không dùng Berry|No Berry/.test(b.textContent))?.click();},100);});
 await q.waitForFunction(()=>G.Game.state==='playing',null,{timeout:30000});
 const combat=await q.evaluate(()=>{clearInterval(window.__skipBerry);const p=G.Game.player,f=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(f=>f.id===500037),expected=G.PKMSVVBox2.statBonus(f.mon,{rank:5});return {dex:p.dex,atk:p.baseAtk,expectedAtk:expected.atk,hp:p.maxHp,minHp:expected.hp+8,cd:p.cdMul,rank:p._pkmbxRankTraits?.rank,branch:p._pkmbxRankTraits?.branch};});
 assert.equal(combat.dex,500037);assert.equal(combat.atk,combat.expectedAtk);assert.ok(combat.hp>=Math.floor(combat.minHp));assert.equal(combat.rank,5);assert.equal(combat.branch,'offense');assert.ok(combat.cd<=.95);
 await q.evaluate(()=>G.Game.quit());await q.waitForFunction(()=>G.Game.state==='over');await q.evaluate(()=>G.Flow.goMenu());await q.waitForFunction(()=>G.Game.state==='ui');await q.evaluate(()=>G.PKMSVVBoxHubUI.openBox());await q.locator('[data-pc-tab="dex"]:visible').click();
 await q.screenshot({path:path.join(out,'regional-dex-before-filter.png')});
 await q.locator('#pkmbx-dex-sort-toggle').click();await q.locator('#pkmbx-dex-gen').selectOption('7');await q.locator('#pkmbx-dex-search').fill('1031');
 const dexCard=q.locator('[data-regional-dex-number="1031"]');await dexCard.waitFor();await dexCard.click();assert.match(await q.locator('#pkmbx-dex-details').innerText(),/PKMSVV #1031/);
 console.log('REGIONAL_RANK5_NATIVE_COMBAT_AND_DEX_PASS '+JSON.stringify(combat));
 assert.deepEqual(errors,[]);console.log('REGIONAL_RANK_UPGRADE_RELOAD_PASS '+JSON.stringify({rank,upgrades,unchanged}));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({raid:{expected,actual},regional:{rank,upgrades,unchanged,combat,pkmsvvDex:1031},errors},null,2));
}finally{await browser.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
