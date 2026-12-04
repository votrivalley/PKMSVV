'use strict';
// Real onboarding and Memories routes, not fixtures that preselect Pikachu.
// Synthetic legacy ownership only; never load or upload a user's save.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_STORY_REMOTE_URL||'';
 if(remote&&remote!=='https://beta.pkmsvv-web.pages.dev')throw Error('Unexpected story origin');
 const server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[],results=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const base=remote||'http://127.0.0.1:'+server.port;
  const opened=p=>p.evaluate(()=>G.UI.isOpen('scr-pkmsvv-story'));
  const read=p=>p.evaluate(()=>({
   text:document.getElementById('pkmsvv-story-line').getAttribute('aria-label'),
   speaker:document.getElementById('pkmsvv-story-speaker').textContent,
   count:document.getElementById('pkmsvv-story-count').textContent,
   actor:window.__storySpriteTrace.at(-1)||null,
   cousin:document.getElementById('pkmsvv-story-mon').dataset.storyCousin==='1'
  }));
  const advance=p=>p.evaluate(()=>{
   const next=document.getElementById('pkmsvv-story-next'),label=document.getElementById('pkmsvv-story-line');
   if(label.textContent!==label.getAttribute('aria-label'))next.click();
   next.click();
  });
  const finishGuide=async p=>{
   const btn=p.locator('.pkmsvv-pippi-guide-next');
   await p.waitForFunction(()=>G.UI.isOpen('scr-menu')&&G.PKMSVVPippiGuide?.isOpen===true,null,{timeout:20000});
   assert.match(await p.locator('.pkmsvv-pippi-guide-line').innerText(),/Em họ/);
   for(let i=0;i<8&&await btn.isVisible();i++)await btn.click();
   assert.equal(await btn.count(),0);
  };
  const stable=p=>p.evaluate(()=>{
   const s=G.DB.save;return {starter:s.starter,partner:s.partner,partnerShiny:s.partnerShiny,owned:s.owned,shiny:s.shiny,tickets:s.tickets,chapter5:s.pkmsvvChapter5Seen,chapter10:s.pkmsvvChapter10Done,training:G.PKMSVVPippi.data(s).training};
  });
  async function boot(){
   const ctx=await browser.newContext({viewport:{width:1063,height:519},serviceWorkers:'block'});
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>localStorage.setItem('ps.lang','vi'));
   await p.goto(base+'/game/',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVPippi?.mistakenCousin&&!!G.PKMSVVStory&&G.UI.isOpen('scr-pkmsvv-story'),null,{timeout:40000});
   await p.evaluate(()=>{
    window.__storySpriteTrace=[];const original=G.UI.sprite;
    G.UI.sprite=function(cv,dex,opts){
     if(cv.id==='pkmsvv-story-mon')window.__storySpriteTrace.push({dex:Number(dex),shiny:!!opts?.shiny});
     return original.call(this,cv,dex,opts);
    };
   });
   assert.equal(await p.evaluate(()=>!!G.DB.save.starter||!!G.DB.save.partner),false,'fresh save must not be preseeded');
   return {p,ctx};
  }
  // Genuine fresh onboarding: complete the actual name prompt and dialogue.
  const {p,ctx}=await boot();let intro=[];
  for(let i=0;i<25&&await opened(p);i++){
   if(await p.locator('#pkmsvv-story-name-form').isVisible()){
    await p.locator('#pkmsvv-story-name-input').fill('PikaQA');
    await p.locator('#pkmsvv-story-name-save').click();continue;
   }
   const row=await read(p);
   if(row.text.includes('biến thành một Pokémon')){
    assert.equal(row.actor?.dex,25);assert.equal(row.actor.shiny,false);
    await p.waitForFunction(()=>{const c=document.getElementById('pkmsvv-story-mon');return c.offsetParent!==null&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0);});
   }
   intro.push(row);await advance(p);
  }
  assert.ok(intro.some(l=>l.text.includes('biến thành một Pokémon')&&l.actor?.dex===25),'actual fresh awakening');
  assert.ok(intro.some(l=>l.speaker==='Pippi'&&l.actor?.dex===35&&l.text.includes('Em họ cưng')));
  assert.equal(await opened(p),false);
  await finishGuide(p);
  const fresh=await stable(p);assert.equal(fresh.starter,25);assert.equal(fresh.partner,25);assert.ok(fresh.owned[25]);assert.equal(Object.keys(fresh.owned).length,1);
  assert.equal(await p.evaluate(()=>['scr-test','scr-result','scr-starters'].some(id=>document.getElementById(id)&&G.UI.isOpen(id))),false);
  // Save from the previous quiz era; keep Psyduck origin and selected Mewtwo.
  await p.evaluate(()=>{
   const s=G.DB.save;
   s.starter=54;s.partner=150;s.partnerShiny=false;G.DB.grant(54,'starter');G.DB.grant(150,'qa');
   Object.assign(s,{pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter5Seen:false,pkmsvvChapter10Done:false});
   s.pkmsvvPippi={...s.pkmsvvPippi,xp:14,refundReviveV1:true,training:{cousin:0}};
   G.DB.commit(true);G.Flow.goMenu();
  });
  const old=await stable(p);assert.equal(old.starter,54);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!G.DB?.save&&G.UI.isOpen('scr-menu')&&G.DB.save.starter===25,null,{timeout:40000});
  // Reload replaces the native UI instance; reattach the same observation
  // hook before reading actual replay sprites (no change to rendering).
  await p.evaluate(()=>{
   window.__storySpriteTrace=[];const original=G.UI.sprite;
   G.UI.sprite=function(cv,dex,opts){
    if(cv.id==='pkmsvv-story-mon')window.__storySpriteTrace.push({dex:Number(dex),shiny:!!opts?.shiny});
    return original.call(this,cv,dex,opts);
   };
  });
  const before=await stable(p);
  assert.deepEqual(before,{...old,starter:25},'normalizing an existing starter cannot overwrite the active partner or owned collection');
  assert.equal(await p.evaluate(()=>G.PKMSVVPippi.mistakenCousin(G.DB.save)),true);
  assert.equal(await p.evaluate(()=>G.PKMSVVPippi.train(G.DB.save,'cousin',()=>{throw Error('locked training wrote');}).reason),'locked-story');
  const chapter=async key=>{
   await p.locator('#scr-menu [data-go="memories"]:visible').click();
   await p.locator('.pkmsvv-memory-chooser [data-chapter="'+key+'"]').click();
   const lines=[];
   for(let i=0;i<45&&await opened(p);i++){lines.push(await read(p));await advance(p);}
   assert.equal(await opened(p),false,'chapter finished '+key);
   const close=p.locator('.pkmsvv-memory-chooser [data-close]');
   if(await close.count())await close.first().click();
   return lines;
  };
  const replay=await chapter('prologue');
  assert.ok(replay.some(l=>l.text.includes('biến thành một Pokémon')&&l.actor?.dex===25));
  assert.ok(replay.some(l=>l.speaker==='Pippi'&&l.text.includes('Em họ cưng')));
  assert.equal(replay.at(-1).count,'19 / 19');
  assert.deepEqual(await stable(p),before,'Chapter 1 replay changes no original ownership/selection/rewards');
  for(const key of ['chapter1','chapter2','chapter3']){
   const lines=await chapter(key);
   assert.ok(lines.some(l=>l.speaker==='Pippi'&&/em họ|anh còn ở đây/i.test(l.text)),key);
   assert.ok(!lines.some(l=>l.cousin||/nhận lộn người rồi/i.test(l.text)));
  }
  assert.deepEqual(await stable(p),before);
  const reunion=await chapter('chapter5'),first=reunion.findIndex(l=>l.cousin&&l.actor?.dex===25),recognition=reunion.findIndex(l=>l.text.includes('nhận lộn người rồi'));
  assert.ok(first>=0&&recognition>first&&reunion.some(l=>l.text.includes('Từ nay ní là bạn tui')));
  assert.equal(await p.evaluate(()=>G.PKMSVVPippi.mistakenCousin(G.DB.save)),false);
  assert.equal(await p.evaluate(()=>G.PKMSVVPippi.cousinStoryReady(G.DB.save)),true);
  assert.equal(await p.evaluate(()=>G.PKMSVVPippi.train(G.DB.save,'cousin',()=>G.DB.commit(true)).ok),true);
  const after=await stable(p);for(const k of ['starter','partner','partnerShiny','owned','shiny'])assert.deepEqual(after[k],before[k]);
  assert.equal(after.training.cousin,1);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!G.DB?.save&&G.UI.isOpen('scr-menu')&&!!G.PKMSVVPippi?.mistakenCousin);
  assert.deepEqual(await stable(p),after);
  // Open actual settings, toggle, reload, and verify the persisted device preference.
  const settings=async()=>{
   await p.evaluate(()=>G.SettingsUI.open('sound'));
   const cb=p.locator('#set-pippi-explore-mute');await cb.waitFor({state:'visible'});
   assert.match(await cb.getAttribute('aria-label'),/Tắt chat Pippi/);return cb;
  };
  let cb=await settings();assert.equal(await cb.isChecked(),false);await cb.check();
  assert.equal(await p.evaluate(()=>G.Settings.get('pkmsvvMutePippiExplore')),true);
  await p.locator('#set-close').click();
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!G.DB?.save&&G.UI.isOpen('scr-menu')&&!!G.PKMSVVPippi?.chatMuted);
  cb=await settings();assert.equal(await cb.isChecked(),true);await cb.uncheck();
  assert.equal(await p.evaluate(()=>G.Settings.get('pkmsvvMutePippiExplore')),false);await cb.check();
  await p.locator('#set-close').click();
  // One native Explore run; muting must suppress both forced and idle
  // dialogue while real healing still runs, and toggling off restores speech.
  await p.evaluate(()=>{
   window.__pkmsvvPippiGuideQABypass=true;G.Flow.goMenu();
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
   window.__muteExploreKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game.player)G.Game.player.invuln=2000;
   },100);
  });
  await p.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVPippi.run,null,{timeout:28000});
  const healed=await p.evaluate(()=>{
   const api=G.PKMSVVPippi,pl=G.Game.player;pl.hp=pl.maxHp*.3;const before=pl.hp;
   api.run.healAt=0;api.show('cheer',true);api.tick();
   return {hp:pl.hp,before,muted:api.chatMuted(),eligible:api.eligible()};
  });
  assert.equal(healed.muted,true);assert.equal(healed.eligible,true);assert.ok(healed.hp>healed.before);
  await p.waitForTimeout(1200);assert.equal(await p.locator('#pkmsvv-pippi:visible').count(),0);
  await p.evaluate(()=>{G.Settings.set('pkmsvvMutePippiExplore',false);G.PKMSVVPippi.show('cheer',true);});
  await p.locator('#pkmsvv-pippi:visible').waitFor({timeout:8000});
  await p.evaluate(()=>{G.PKMSVVPippi.show('boss',true);G.Settings.set('pkmsvvMutePippiExplore',true);});
  await p.waitForTimeout(1200);assert.equal(await p.locator('#pkmsvv-pippi:visible').count(),0);
  results.push({fresh:25,legacyStarter:old.starter,normalizedStarter:before.starter,legacyPartner:before.partner,canonicalReplay:25,recognition,trainedAfter:true,mutePersistent:true,healedWhileMuted:true,resumedSpeech:true});
  await ctx.close();
  // Separate untouched profile: skipping the intro still grants only Pikachu.
  const skip=await boot(),q=skip.p;
  await q.locator('#pkmsvv-story-skip').click();
  await q.locator('#pkmsvv-story-name-form').waitFor({state:'visible'});
  await q.locator('#pkmsvv-story-skip').click();
  await q.waitForFunction(()=>G.DB.save.starter===25&&G.DB.save.partner===25);
  await q.locator('#pkmsvv-story-skip').click();
  await finishGuide(q);
  assert.equal((await stable(q)).starter,25);
  assert.equal(Object.keys((await stable(q)).owned).length,1);
  await skip.ctx.close();
  // A genuinely old save that never caught Pikachu, with a valid individual
  // box. Seed it before any starter grant; preserve its original Shiny and team.
  const oldProfile=await boot(),v=oldProfile.p;
  const legacy=await v.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{starter:54,partner:54,partnerShiny:true,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   G.DB.grantShiny(54,'starter');G.DB.grant(150,'qa');
   G.PKMSVVBox.persistMigration();
   if(!G.DB.commit(true))throw Error('Legacy fixture write failed');
   return {owned:s.owned,shiny:s.shiny,partner:s.partner,partnerShiny:s.partnerShiny,selected:s.pkmsvvSelectedInstanceId,team:s.pkmsvvTeam6,box:s.pkmsvvBox};
  });
  assert.equal(legacy.owned[25],undefined);
  await v.reload({waitUntil:'domcontentloaded'});
  await v.waitForFunction(()=>!!G.DB?.save&&G.UI.isOpen('scr-menu')&&G.DB.save.starter===25,null,{timeout:40000});
  const readMigrated=()=>v.evaluate(()=>{
   const s=G.DB.save;return {starter:s.starter,owned:s.owned,shiny:s.shiny,partner:s.partner,partnerShiny:s.partnerShiny,selected:s.pkmsvvSelectedInstanceId,team:s.pkmsvvTeam6,box:s.pkmsvvBox};
  });
  const migrated=await readMigrated();
  assert.equal(migrated.owned[25].from,'starter');assert.equal(migrated.starter,25);
  assert.deepEqual(migrated.owned,{...legacy.owned,25:migrated.owned[25]});
  for(const key of ['shiny','partner','partnerShiny','selected','team'])assert.deepEqual(migrated[key],legacy[key],key);
  assert.deepEqual(migrated.box.slice(0,-1),legacy.box);assert.equal(migrated.box.at(-1).id,'b1-25-n');
  await v.reload({waitUntil:'domcontentloaded'});
  await v.waitForFunction(()=>!!G.DB?.save&&G.UI.isOpen('scr-menu'));
  assert.deepEqual(await readMigrated(),migrated,'idempotent across real reload');
  await oldProfile.ctx.close();assert.deepEqual(errors,[]);
  console.log('CANONICAL_PIKACHU_ONBOARDING_PASS='+JSON.stringify({results,skip:true,legacyUnchanged:true,missingPikachuGrantedOnce:true,oldBoxPreserved:true}));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
