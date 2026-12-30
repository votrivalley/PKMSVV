'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const portrait=process.env.PKMSVV_PORTRAIT_QA==='1';
  const page=await browser.newPage({hasTouch:portrait,isMobile:portrait,viewport:portrait?{width:390,height:844}:{width:900,height:800},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>{errors.push(String(e));console.error(e);});
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save&&G.V4Tower&&G.PKMSVVBoxHub,null,{timeout:60000});
  await page.waitForLoadState('load');
  await page.waitForTimeout(1200);
  const backup=await page.evaluate(()=>{
   G.PKMSVVSaveUI.openQuick();
   const s=JSON.parse(JSON.stringify(G.DB.save));
   s.coins=125678;
   return JSON.stringify({format:'PKMSVV_SAVE',version:1,save:s});
  });
  await page.locator('#scr-pkmsvv-save-quick input[type=file]').first().setInputFiles({name:'alpha.json',mimeType:'application/json',buffer:Buffer.from(backup)});
  await Promise.all([page.waitForEvent('domcontentloaded'),page.locator('#pkmsvv-save-restore-preview button.gold').click()]);
  await page.waitForFunction(()=>G.DB?.save&&G.V4Tower);
  assert.deepEqual(await page.evaluate(()=>[G.DB.save.coins,!!localStorage.getItem('ps.save.pkmsvv_offline'),!!localStorage.getItem('v4-alpha.ps.save.pkmsvv_offline')]),process.env.PKMSVV_V4_RELEASE==='1'?[125678,true,false]:[125678,false,true]);
  await page.evaluate(()=>{
   const s=G.DB.save;
   Object.assign(s,{starter:25,partner:25,partnerShiny:false,owned:{25:{at:1},6:{at:1}},pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:false});
   s.pupg[25]={start:1};
   G.Flow.goMenu();G.V4Tower.sync();
   if(document.querySelector('#v4-tower')||s.pkmsvvV4Tower)throw Error('early Tower');
   G.MenuUI.openUpgrades();
  });
  const input=page.locator('#pkmsvv-upgrade-filters input'),select=page.locator('#upg-mon');
  await input.fill('chariz');await select.selectOption('6');
  await input.fill('#25');assert.equal(await select.inputValue(),'');
  assert.equal(await page.locator('#upg-list').evaluate(el=>el.inert),true);
  await select.selectOption('25');await input.fill('');
  assert.doesNotMatch(await select.textContent(),/niveles/);
  const key=await page.evaluate(()=>G.DEX_BY[6].types.find(t=>!G.DEX_BY[25].types.includes(t)));
  await page.locator('#pkmsvv-upgrade-filters select').selectOption(key);
  assert.deepEqual(await select.locator('option:not(:disabled)').evaluateAll(els=>els.map(e=>e.value)),['6']);
  await page.locator('#pkmsvv-upgrade-filters select').selectOption('');
  await page.locator('#upg-list [data-start]').click();
  await page.locator('.ban-moves .pkmsvv-upgrade-move-desc').first().waitFor();
  await page.evaluate(()=>{
   G.UI.hideAll();G.Flow.goMenu();G.DB.save.pkmsvvChapter10Done=true;G.V4Tower.sync();
   if(!G.DB.commit(true))throw Error('No local save');
  });
  if(!portrait)await page.setViewportSize({width:700,height:700});
  await page.locator('#v4-tower svg').waitFor();
  const menu=await page.locator('#scr-menu .menu-right .box').first().boundingBox();
  // The year-end event is over: its tile must be gone, not empty. Any running event must still fit.
  const eventOver=await page.evaluate(()=>G.PKMSVV_WINTER_RETIRED===true&&!G.PKMSVVSeason?.currentSeason?.());
  if(eventOver)assert.equal(await page.locator('#scr-menu .menu-left .pkmsvv-v15-event').first().isVisible(),false,'finished event tile stays hidden');
  for(const selector of ['.partner-card',...(eventOver?[]:['.pkmsvv-v15-event']),'#btn-news']){
   const box=await page.locator('#scr-menu .menu-left '+selector).first().boundingBox();
   if(portrait)assert.ok(box&&box.x>=0&&box.x+box.width<=391,selector+' fits phone width');
   else assert.ok(box&&box.x+box.width<=menu.x+1&&box.y+box.height<=700,selector+' must fit on left');
  }
  if(portrait)assert.ok(menu.x>=0&&menu.x+menu.width<=391&&menu.y<844,'phone menu accessible');
  else assert.ok(menu.x+menu.width<=701&&menu.y<160,'menu must stay on right');
  await page.locator('#v4-tower').click();
  for(let i=0;i<5;i++){
   if(i===3)await page.waitForFunction(()=>document.querySelector('#v4-tower-lobby img[alt=Lulu]')?.naturalWidth>0);
   await page.locator('#tower-next').click();
  }
  assert.equal(await page.locator('#v4-tower-lobby button:visible').count(),5);
  assert.equal(await page.locator('#tower-resume').isHidden(),true);
  assert.equal(await page.locator('#tower-team').count(),0);
  assert.match(await page.locator('#tower-points').innerText(),/0 +\/ +10/);
  await page.locator('#v4-tower-lobby button').last().click();
  await page.evaluate(()=>G.PKMSVVWiki.pippiCorner());
  await page.locator('#tower-pick-lulu').click();
  await page.locator('#tower-pick-135').click();
  await page.evaluate(()=>G.PKMSVVWiki.close());
  await page.locator('#v4-tower').click();
  assert.equal(await page.locator('#tower-mode-0').getAttribute('aria-pressed'),'true');
  for(const i of [1,2])assert.equal(await page.locator('#tower-mode-'+i).isDisabled(),true);
  assert.equal(await page.evaluate(()=>G.V4Tower.partyUnlocked),false);
  await page.evaluate(()=>{
   const r=G.DB.save.pkmsvvV4Tower,clear=()=>({schema:1,highest:50,claimed:[10,20,30,40,50]});
   Object.assign(r,clear(),{hard:clear()});document.querySelector('#v4-tower-lobby').close();
  });
  await page.click('#v4-tower');
  await page.locator('#tower-mode-2').click();
  assert.equal(await page.locator('#tower-resume').isVisible(),false);
  await page.locator('#tower-start').click();
  await page.locator('.pkmsvv-berry-clock').locator('..').locator('[data-back]').click();
  await page.locator('#tower-floor-title').waitFor();
  assert.equal(await page.locator('#tower-hud canvas').count(),1);
  assert.equal(await page.evaluate(()=>G.V4Tower.lulu.name),'Eevee');
  await page.waitForFunction(()=>G.V4Tower.active&&G.EnemyMgr.all().length>0&&G.V4Tower.lulu?.name==='Jolteon'&&!document.querySelector('#tower-floor-title'));
  const hud=page.locator('#tower-hud');
  assert.match(await page.locator('#tower-timer').innerText(),/^2:5[0-9]$/);
  assert.deepEqual(await page.locator('#scr-pause .pause-box .row').first().locator('button').evaluateAll(bs=>bs.map(b=>b.id)),['btn-resume','btn-pause-settings','pkmsvv-pause-fusion','btn-quit']);
  assert.match(await page.locator('#tower-counter').innerText(),/^[^·]+ \d+\/35$/);
  assert.ok((await hud.boundingBox()).x<50);
  assert.equal(await page.evaluate(()=>G.V4Tower.lulu.name),'Jolteon');
  await page.locator('#tower-lulu-talk img').waitFor();
  if(portrait){
   const talk=await page.locator('#tower-lulu-talk').boundingBox();
   const map=await page.locator('#tower-hud canvas').boundingBox();
   assert.ok(talk.height<=84&&talk.x>map.x+map.width&&talk.y+talk.height<844*.35);
  }
  assert.equal(await page.locator('#tower-lulu-talk strong').innerText(),'Lulu');
  const speed=page.locator('#pkmsvv-speed-button');
  assert.equal(await page.evaluate(()=>G.PKMSVVRuntimeControlsQA.speedScope()),'sky-tower');
  await speed.click();await page.waitForFunction(()=>G.Game.battleSpeedExtraTime>0);
  assert.equal(await page.evaluate(()=>G.Game.battleSpeedMultiplier),1.5);
  await speed.click();
  assert.equal(await page.evaluate(()=>G.Game.battleSpeedMultiplier),2);
  await speed.click();
  assert.equal(await page.evaluate(()=>G.Game.battleSpeedMultiplier),1);
  await speed.click();
  await page.evaluate(()=>{G.Game.quit();G.V4Tower.sync();});
  assert.equal(await page.evaluate(()=>G.Game.battleSpeedMultiplier),1);
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvV4Tower.adversity?.highest??0),0);
  await page.evaluate(()=>{const r=G.DB.save.pkmsvvV4Tower;delete r.hard;r.highest=0;r.claimed=[];G.PKMSVVWiki.pippiCorner();});
  await page.locator('#tower-pick-pippi').click();
  await page.evaluate(()=>G.PKMSVVWiki.close());
  await page.locator('#v4-tower').click();
  assert.equal(await page.locator('#tower-start').isDisabled(),true);
  await page.evaluate(()=>{const now=Date.now,delta=G.DB.save.pkmsvvV4Tower.nextEntry-now()+1;Date.now=()=>now()+delta;});
  await page.locator('#tower-start').click();
  await page.locator('.pkmsvv-berry-clock').locator('..').locator('[data-back]').click();
  await page.locator('#tower-hud').waitFor();
  assert.equal(await page.evaluate(()=>G.V4Tower.active&&G.DB.save.pkmsvvV4Tower.choice==='135'&&!!G.V4Tower.lulu&&!G.PKMSVVPippi.eligible()),true);
  // Accelerate kills using native enemy damage and the normal kill counter.
  await page.evaluate(()=>{
   const p=G.Game.player;
   for(let i=0;i<10&&p.kills<35;i++){
    G.Spawner.burst(40);
    for(const e of G.EnemyMgr.all())if(!e.dead)e.hurt(100000);
    G.EnemyMgr.update(.016,[p]);
   }
   if(p.kills!==35||G.EnemyMgr.all().length)throw Error('Floor one must end at exactly 35');
   G.Spawner.burst(80);
   if(G.EnemyMgr.all().length)throw Error('Surplus enemies after quota');
  });
  await page.waitForFunction(()=>document.querySelector('#tower-counter')?.textContent.includes('↑'));
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvV4Tower.highest),0);
  await page.evaluate(()=>{
   const m=G.V4Tower.map;
   if(!G.World.isWall((m.radius+2)*32,16)||!G.World.isFree(m.x,m.y,14))throw Error('Broken floor geometry');
   G.Game.player.x=m.x;G.Game.player.y=m.y;
  });
  await page.waitForFunction(()=>G.DB.save.pkmsvvV4Tower.highest===1);
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvV4Tower.points),1);
  assert.deepEqual(await page.evaluate(()=>{
   const pass=actor=>{
    const e={x:16,y:16,r:14,dex:25,...actor};G.World.collide(e);
    return e.x===16&&e.y===16;
   };
   return [pass({}),pass({dex:643}),pass({dex:81}),pass({mon:{types:['flying']}}),
    pass({abil:{levitate:true}}),pass({_pkmsvvMegaIgnoresWater:true}),pass({mon:{types:['water']}}),G.World.isFree(16,16,14)];
  }),[false,true,true,true,true,true,false,false]);
  await page.evaluate(()=>G.Game.quit());
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save&&G.V4Tower);
  await page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+43200000;});
  assert.deepEqual(await page.evaluate(()=>[G.DB.save.pkmsvvV4Tower?.met,G.DB.save.pkmsvvV4Tower?.highest]),[true,1]);
  await page.evaluate(()=>{
   const s=G.DB.save;
   s.pkmsvvCoopLab={...s.pkmsvvCoopLab,coopCoins:9999};
   G.Flow.goMenu();G.V4Tower.sync();
  });
  await page.evaluate(()=>G.PKMSVVWiki.pippiCorner());
  await page.locator('#tower-pick-lulu').click();
  assert.equal(await page.locator('[id^="tower-pick-"]').count(),9);
  await page.locator('#tower-pick-133').click();
  page.once('dialog',d=>d.accept());
  await page.evaluate(()=>G.PKMSVVWiki.construction('gold_rug'));
  await page.locator('[data-tower-lab=statue] canvas[data-ready=true]').waitFor();
  assert.equal(await page.locator('[data-build-slot=gold_rug] .v4-jewel').count(),1);
  const rows=page.locator('.v4-statue-row');
  assert.equal(await rows.count(),2);
  for(const row of await rows.all()){
   const [art,copy,buy]=await row.evaluate(el=>Array.from(el.children,c=>{const b=c.getBoundingClientRect();return [b.left,b.right,b.top+b.height/2];}));
   assert.ok(art[1]<=copy[0]&&copy[1]<=buy[0]&&Math.abs(art[2]-buy[2])<2);
   assert.equal(await row.locator('button.btn.gold').count(),1);
  }
  await page.locator('[data-tower-lab=statue] button').click();
  await page.locator('[data-gold-lulu-room] canvas[data-ready=true]').waitFor();
  assert.equal(await page.locator('[data-build-slot=gold_rug] .v4-jewel').isVisible(),false);
  const centered=await page.locator('[data-gold-lulu-room]').evaluate(el=>{
   const rect=el.getBoundingClientRect(),rug=document.querySelector('[data-build-slot=gold_rug]').getBoundingClientRect();
   return Math.abs(rect.x+rect.width/2-rug.x-rug.width/2)<4;
  });
  assert.ok(centered);
  await page.locator('[data-tower-lab=statue] button').click();
  assert.equal(await page.locator('[data-gold-lulu-room]').count(),0);
  await page.locator('[data-tower-lab=statue] button').click();
  await page.locator('[data-gold-lulu-room]').waitFor();
  await page.evaluate(()=>G.PKMSVVWiki.pippiCorner());
  await page.locator('#tower-pick-lulu').click();
  await page.locator('#tower-pick-auto').click();
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvCoopLab.coopCoins),0);
  await page.evaluate(()=>G.PKMSVVWiki.close());
  await page.locator('#v4-tower').click();
  assert.equal(await page.locator('#tower-start').isDisabled(),true);
  assert.match(await page.locator('#tower-clock').innerText(),/(12:00:00|11:5[89]:[0-5][0-9])$/);
  await page.evaluate(()=>{const now=Date.now,delta=G.DB.save.pkmsvvV4Tower.nextEntry-now()+1;Date.now=()=>now()+delta;});
  await page.locator('#tower-start').click();
  await page.locator('.pkmsvv-berry-clock').locator('..').locator('[data-back]').click();
  await page.waitForFunction(()=>G.V4Tower.lulu?.name==='Jolteon');
  assert.equal(await page.evaluate(()=>G.PKMSVVSkyTowerMapQA.active()),true);
  await page.evaluate(()=>{const p=G.Game.player;p.hp=.2*p.maxHp;G.V4Tower.lulu.tick(11,p);});
  assert.equal(await page.evaluate(()=>G.V4Tower.lulu.name),'Umbreon');
  await page.evaluate(()=>G.Game.quit());
  await page.evaluate(()=>G.PKMSVVWiki.pippiCorner());
  await page.locator('[data-tower-lab=companion]').waitFor();
  await page.locator('#tower-pick-pippi').click();
  await page.locator('.pkmsvv-pippi-training-hero').waitFor();
  await page.locator('.pkmsvv-pippi-corner [data-back]').first().click();
  await page.locator('#tower-pick-lulu').click();
  await page.locator('#tower-pick-133').click();
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvV4Tower.choice),'133');
  await page.evaluate(()=>G.PKMSVVWiki.construction('gold_rug'));
  await page.locator('[data-tower-lab=statue]').waitFor();
  assert.equal(await page.locator('#tower-replay').count(),0);
  await page.evaluate(()=>{G.PKMSVVWiki.close();G.PKMSVVStory.memories();});
  assert.equal(await page.locator('#tower-lulu-talk').count(),0);
  const fonts=await page.evaluate(()=>['.pkmsvv-memory-chapter .pkmsvv-memory-name','#tower-replay .pkmsvv-memory-name'].map(sel=>{
   const style=getComputedStyle(document.querySelector(sel));return [style.fontFamily,style.fontSize,style.fontWeight];
  }));
  assert.deepEqual(fonts[0],fonts[1]);
  assert.equal(await page.locator('#tower-ending-replay').count(),0);
  await page.locator('#tower-replay').click();
  await page.locator('#tower-skip').click();
  await page.locator('.pkmsvv-memory-close').click();
  await page.evaluate(()=>{
   Object.assign(G.DB.save,{pkmsvvChapter10Seen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true,pkmsvvRayquazaDefeated:true});
   Object.assign(G.DB.save.pkmsvvV4Tower,{highest:50,claimed:[10,20,30,40,50],choice:'135'});
   if(!G.DB.commit(true))throw Error('Clear fixture failed');
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save&&G.V4Tower);
  await page.evaluate(()=>{G.Flow.goMenu();G.PKMSVVStory.memories();});
  await page.locator('#tower-ending-replay').click();
  await page.locator('#tower-skip').click();
  await page.locator('.pkmsvv-memory-close').click();
  await page.evaluate(()=>{if(!G.PKMSVVQuickRegion.choose(0))throw Error('Explore start rejected');});
  await page.locator('.pkmsvv-berry-clock').locator('..').locator('[data-back]').click();
  await page.waitForFunction(()=>G.V4Tower.lulu?.name==='Jolteon');
  assert.equal(await page.evaluate(()=>G.PKMSVVPippi.eligible()),false);
  await page.evaluate(()=>G.Game.quit());
  await page.waitForFunction(()=>G.Game.state==='over'&&!G.V4Tower.lulu);
  await page.evaluate(()=>G.Flow.goMenu());
  await page.waitForFunction(()=>G.Game.state==='ui'&&!G.V4Tower.lulu);
  await page.evaluate(()=>G.PKMSVVWiki.pippiCorner());
  await page.locator('#tower-pick-pippi').click();
  await page.evaluate(()=>G.PKMSVVWiki.close());
  await page.locator('#v4-tower').click();
  assert.equal(await page.locator('#tower-start').isDisabled(),true);
  await page.evaluate(()=>{const now=Date.now,delta=G.DB.save.pkmsvvV4Tower.nextEntry-now()+1;Date.now=()=>now()+delta;});
  await page.locator('#tower-start').click();
  await page.locator('.pkmsvv-berry-clock').locator('..').locator('[data-back]').click();
  await page.locator('#tower-hud').waitFor();
  assert.equal(await page.evaluate(()=>G.V4Tower.active&&!G.V4Tower.lulu&&G.PKMSVVPippi.eligible()),true);
  assert.deepEqual(errors,[]);console.log('V4_TOWER_BROWSER_PASS');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
