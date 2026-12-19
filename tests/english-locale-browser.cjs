'use strict';
// Actual UI, fresh saves, desktop/touch and real Settings language reloads.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_LOCALE_REMOTE_URL||process.env.PKMSVV_QA_URL||'';
 if(remote&&!['https://beta.pkmsvv-web.pages.dev','http://127.0.0.1:17869'].includes(remote))throw Error('Unexpected locale QA origin');
 const server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true,raidAuto:true});
 const origin=remote||'http://127.0.0.1:'+server.port,out=path.resolve('dist/english-locale-qa');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'}),report=[],errors=[],saveReloads=[];let appSha256;
 try{
  for(const touch of [false,true]){
   const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:800},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
   await ctx.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;if(!localStorage.getItem('ps.lang'))localStorage.setItem('ps.lang','en');if(!localStorage.getItem('ps.accounts'))localStorage.setItem('ps.accounts',JSON.stringify({pkmsvv_offline:{name:'QA Trainer',created:1,localOnly:true}}));});
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',async d=>{if(d.type()==='beforeunload')await d.accept();else{errors.push('Unexpected dialog: '+d.type());await d.dismiss();}});await p.goto(origin+'/game/',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVRegionalProgressionQA&&G.SettingsUI,null,{timeout:90000});
   const engine=await p.request.get(origin+'/game/js/app.min.js');assert.ok(engine.ok());const digest=crypto.createHash('sha256').update(await engine.body()).digest('hex');if(appSha256)assert.equal(digest,appSha256);else appSha256=digest;
   await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true,coins:1000000});s.owned={...s.owned,25:{at:1},37:{at:1}};G.PKMSVVBox.persistMigration();for(let i=1;i<=7;i++)G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:locale-copy:'+i,baseDex:37,formId:500037,shiny:false});for(let i=0;i<3;i++)G.PKMSVVRegionalProgressionQA.rankUp(500037);G.PKMSVVRegionalProgressionQA.chooseRankBranch(500037,'offense');G.PKMSVVRegionalProgressionQA.buyUpgrade(500037,'start');G.PKMSVVRegionalProgressionQA.buyUpgrade(500037,'ban');G.DB.commit(true);G.Flow.goMenu();});
   const original=await p.evaluate(()=>({name:G.DB.save.name,rank:G.PKMSVVRegionalProgressionQA.rankState(G.DB.save,500037).rank,coins:G.DB.save.coins}));
   const snapshot=()=>p.evaluate(()=>({name:G.DB.save.name,rank:G.PKMSVVRegionalProgressionQA.rankState(G.DB.save,500037).rank,coins:G.DB.save.coins}));
   async function close(){await p.evaluate(()=>{G.NewsUI.close();G.SettingsUI.close();G.PKMSVVBoxHubUI.closeBox();G.PKMSVVQuickRegion.close();G.PKMSVVWiki.close();G.PKMSVVLegendaryRaidQA.close();G.PKMSVVWinterCalendar?.close();G.SupportUI.close();G.PKMSVVSaveUI.closeQuick();document.getElementById('pkmsvv-coop-close')?.click();G.Flow.goMenu();});}
   async function inspect(name,lang){await p.waitForTimeout(100);const attributes=await p.locator('[placeholder],[aria-label],[title]').evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden').flatMap(n=>['placeholder','aria-label','title'].map(k=>n.getAttribute(k)||'')));const text=await p.locator('body').innerText()+'\n'+attributes.join('\n');
    if(lang==='en'){
     const normalized=text.replaceAll('Pokémon Chuyển Sinh','').replaceAll('POKÉMON CHUYỂN SINH','').replaceAll(original.name,'').replaceAll('Tiếng Việt','');
     // Native language names (endonyms) in the language picker are intentional.
     const languageNames=await p.evaluate(()=>G.I18n.choices.map(x=>x[1]));
     const bad=normalized.split('\n').filter(t=>!languageNames.includes(t.trim())&&(/[ăâđêôơưĂÂĐÊÔƠƯ\u1ea0-\u1ef9]/u.test(t)||/\b(?:Habilidad|Ataque|Defensa|Configuración|Fermer|Attaque|Défense|Ramassage)\b/iu.test(t)));
     assert.deepEqual(bad,[],name+' mixed-language UI');
    }
    report.push({touch,lang,screen:name,pass:true});
   }
   for(const lang of ['en','vi','en']){
    if(await p.evaluate(()=>G.I18n.lang)!==lang){
     await close();await p.evaluate(()=>G.SettingsUI.open('gfx'));const before=await snapshot();console.log('LANGUAGE_SWITCH '+lang+' touch='+touch);
     try{await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded'}),p.locator('[data-lang="'+lang+'"]:visible').click()]);}catch(e){console.log('LANGUAGE_SWITCH_STATE '+JSON.stringify(await p.evaluate(()=>({lang:G.I18n.lang,stored:localStorage.getItem('ps.lang'),choices:G.I18n.choices}))));throw e;}
     await p.waitForFunction(l=>G.DB?.save&&G.PKMSVVRegionalProgressionQA&&G.I18n.lang===l,lang,{timeout:60000});await p.evaluate(()=>G.Flow.goMenu());
     const after=await snapshot();assert.deepEqual(after,before,'language reload changed trainer, Rank or coins');saveReloads.push({touch,lang,before,after});
    }
    assert.equal(await p.evaluate(()=>localStorage.getItem('ps.lang')),lang);
    const screens=[['menu',()=>G.Flow.goMenu()],['settings-graphics-language',()=>G.SettingsUI.open('gfx')],['settings-sound',()=>G.SettingsUI.open('sound')],['settings-controls',()=>G.SettingsUI.open('ctl')],['settings-accessibility',()=>G.SettingsUI.open('a11y')],['settings-offline-legacy-redirect',()=>G.SettingsUI.open('acc')],['settings-about',()=>G.SettingsUI.open('about')],['news',()=>G.NewsUI.open()],['regions',()=>G.PKMSVVQuickRegion.open()],['recruitment',()=>G.GachaUI.open()],['shop',()=>G.KecleonUI.open()],['missions',()=>G.GoalsUI.open()],['upgrades',()=>G.PKMSVVBoxHubUI.openUpgrades()],['research',()=>G.PKMSVVWiki.open()],['fusion-guide',()=>G.PKMSVVWiki.construction()],['pippi',()=>G.PKMSVVWiki.pippiCorner()],['legacy-donation-redirect',()=>G.SettingsUI.open('donate')],['save',()=>G.PKMSVVSaveUI.openQuick()],['coop',()=>window.PKMSVVCoop.open('coop')]];
    for(const [name,action] of screens){await close();await p.evaluate(action);await inspect(name,lang);}
    await close();await p.evaluate(()=>G.PKMSVVBoxHubUI.openBox());if(!await p.locator('#pkmbx-box-gen').isVisible())await p.locator('#pkmbx-box-filter-toggle').click();await p.locator('#pkmbx-box-gen').selectOption('7');if(touch)await p.locator('#pkmbx-box-filter-toggle').click();await p.locator('[data-regional-form-id="500037"]').click();
    const profile=p.locator('[data-regional-profile="500037"]');
    const layout=()=>p.locator('#pkmbx-profile').evaluate(el=>({
     sections:[...el.children].filter(x=>!x.hidden&&!x.matches('#pkmbx-regional-collection,.pkmbx-power-action')).map(x=>x.className),
     actions:[...el.querySelector('.pkmbx-hub-buttons').children].map(x=>x.id),
     stats:[...el.querySelectorAll('.pkmbx-stat-meter')].map(x=>({key:x.dataset.stat,label:x.querySelector('.pkmbx-meter-label').textContent})),
     tabs:[...el.querySelectorAll('[data-box-tab]')].map(x=>({key:x.dataset.boxTab,text:x.textContent})),
     rankClass:el.querySelector('.pkmbx-rank-heading').className,
     stars:el.querySelector('.pkmbx-rank-heading .pkmbx-rank-stars').className
    }));
    const regionalLayout=await layout();
    assert.deepEqual(regionalLayout.actions,['pkmbx-use','pkmbx-star','pkmbx-team']);
    assert.deepEqual(regionalLayout.stats.map(x=>x.key),['hp','damage','speed','cooldown']);
    if(process.env.PKMSVV_V4_RELEASE==='1'){
     assert.equal(await profile.locator('[data-box-tab="rank"]').count(),0);
     assert.equal(await profile.locator('.pkmbx-rank-heading strong').innerText(),'3/5');
     assert.ok(await profile.locator('#pkmbx-rank-shortcut').isVisible());
    }else{
    await p.locator('[data-box-tab="rank"]').click();assert.match(await p.locator('#pkmbx-tab-content').innerText(),/Rank 3\/5/);
    }
    await p.locator('[data-box-tab="mastery"]').click();assert.ok(await p.locator('[data-regional-mastery]').isVisible());
    await p.locator('[data-box-tab="info"]').click();
    // Compare to the existing normal Pokémon format, including actual DOM order.
    await p.evaluate(()=>G.PKMSVVBoxHubUI.closeBox());await p.evaluate(()=>G.PKMSVVBoxHubUI.openBox());
    if(!await p.locator('#pkmbx-box-gen').isVisible())await p.locator('#pkmbx-box-filter-toggle').click();
    await p.locator('#pkmbx-box-gen').selectOption('1');if(touch)await p.locator('#pkmbx-box-filter-toggle').click();
    await p.locator('#pkmbx-grid [data-dex="37"]').first().click();
    assert.deepEqual(await layout(),regionalLayout,'normal and regional profiles must share one format');
    await p.screenshot({path:path.join(out,(touch?'touch':'desktop')+'-'+lang+'-normal-profile.png')});
    await p.locator('[data-pokemon-detail-back="box"]').click();
    if(!await p.locator('#pkmbx-box-gen').isVisible())await p.locator('#pkmbx-box-filter-toggle').click();
    await p.locator('#pkmbx-box-gen').selectOption('7');if(touch)await p.locator('#pkmbx-box-filter-toggle').click();
    await p.locator('[data-regional-form-id="500037"]').click();

    if(lang==='en'){assert.match(await profile.innerText(),/Alolan Vulpix/);assert.match(await profile.innerText(),/Rank branch: Offense/);assert.doesNotMatch(await profile.innerText(),/Rank are not supported/);}
    else {assert.match(await profile.innerText(),/Vulpix Alola/);assert.match(await profile.innerText(),/Hướng Rank: Tấn công/);}
    await p.locator('[data-regional-upgrades] summary').click();assert.match(await p.locator('[data-regional-upgrade="forget"]').locator('..').innerText(),lang==='en'?/Forget a Move/:/Quên Kỹ Năng/);await inspect('regional-rank-upgrades-moves-abilities',lang);await p.screenshot({path:path.join(out,(touch?'touch':'desktop')+'-'+lang+'-regional.png')});
    await close();assert.equal(await p.evaluate(()=>{const actor=new G.Player(G.DEX_BY[133],G.Upgrades.perks({}),false);actor.level=100;G.PKMSVVEvo.reset(actor);actor.pkmEvoShards=1;return G.PKMSVVEvo.tryOpen(actor,30,()=>{});}),true);
    await inspect('actual-evolution-picker',lang);await p.locator('.pkmsvv-evo-skip').click();
    await close();await p.evaluate(()=>{G.DB.save.pupg[25]={...G.DB.save.pupg[25],forget:1};window.__localeBerry=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(b=>/Không dùng Berry|No Berry/.test(b.textContent))?.click();},100);if(!G.PKMSVVQuickRegion.choose(0))throw Error('Could not start locale battle');});
    await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:30000});assert.equal(await p.evaluate(()=>{clearInterval(window.__localeBerry);const actor=G.Game.player;actor.moves=Object.keys(G.Moves.BY_ID).slice(0,8).map(id=>G.Moves.instance(id,1));actor.slots=actor.moves.map(m=>[m]);actor.maxMoves=8;return G.PKMSVVForgetSkill.open(actor);}),true);
    await inspect('actual-forget-move-picker',lang);
     const pageLabel=p.locator('.pkmsvv-forget-page'),prev=p.locator('[data-pkmsvv-forget-page-action="prev"]'),next=p.locator('[data-pkmsvv-forget-page-action="next"]'),cards=p.locator('.pkmsvv-forget-choice:visible');
     const press=async b=>touch?b.tap():b.click();
     const check=async(page,count)=>{assert.equal(await pageLabel.innerText(),page+' / 3');assert.equal(await cards.count(),count);assert.equal(await p.evaluate(()=>G.Game.player.moves.length),8);};
     assert.ok(await prev.isVisible()&&await next.isVisible());await check(1,3);await press(next);await check(2,3);await press(next);await check(3,2);await press(prev);await check(2,3);await press(prev);await check(1,3);await press(prev);await check(3,2);
     const lastId=await p.evaluate(()=>G.Game.player.moves[7].id);await press(cards.last());assert.equal(await p.evaluate(id=>G.Game.player.moves.length===7&&!G.Game.player.moves.some(m=>m.id===id),lastId),true);await inspect('actual-forget-move-toast',lang);await p.evaluate(()=>G.Game.quit());await p.waitForFunction(()=>G.Game.state==='over');await p.evaluate(()=>G.Flow.goMenu());
    await close();await p.evaluate(()=>window.PKMSVVCoop.open('raid'));await p.locator('[data-role="ai"]').click();await p.waitForFunction(()=>document.querySelector('[data-raid-ai-start]')?.disabled===false,null,{timeout:90000});await inspect('raid-ai-lobby',lang);assert.equal(await p.locator('[data-raid-ai-members] .lob-card').count(),4);assert.equal(await p.locator('[data-raid-ai-members] canvas').count(),4);assert.equal(await p.locator('#pkmsvv-legendary-raid-hub .box.wide').count(),1);
    assert.equal(await p.locator('[data-raid-ai-start]').innerText(),lang==='en'?'Start Raid (4/4)':'Bắt đầu Raid (4/4)');await p.screenshot({path:path.join(out,(touch?'touch':'desktop')+'-'+lang+'-raid.png')});
   }
   const after=await snapshot();assert.deepEqual({name:after.name,rank:after.rank},{name:original.name,rank:original.rank},'language QA changed trainer or Rank');
   // The actual battle UI tests can legitimately earn native completion rewards.
   // Currency equality is asserted around EACH language reload above, not across battles.
   assert.ok(after.coins>=original.coins,'unexpected loss of coins during non-purchasing UI checks');
   await ctx.close();
  }
  assert.deepEqual(errors,[]);assert.equal(saveReloads.length,4);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({appSha256,languageSequence:['en','vi','en'],screens:report,saveReloads,errors},null,2));console.log('ENGLISH_LOCALE_REAL_UI_PASS screens='+report.length+' desktop+touch en→vi→en save-preserved');
 }finally{await browser.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

