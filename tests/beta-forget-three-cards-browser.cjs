'use strict';
// Regression for the actual native Beta build: 3 choices at every milestone,
// Solo Forget pauses world/time, keyboard and Gamepad API selection resume.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const remote=process.env.PKMSVV_FORGET_REMOTE_URL||'';
 if(remote&&remote!=='https://beta.pkmsvv-web.pages.dev'&&!(remote==='https://pkmsvv-web.pages.dev'&&process.env.PKMSVV_PUBLIC_WEB_APPROVED==='1'))throw Error('Unexpected remote Forget test origin');
 const server=remote?null:await startServer({root:path.resolve(__dirname,'../dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,...(process.env.PKMSVV_BROWSER?{executablePath:process.env.PKMSVV_BROWSER}:{})});
 const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.addInitScript(()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   window.__qaPad={id:'QA standard controller',index:0,connected:true,mapping:'standard',timestamp:0,
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0,touched:false}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__qaPad]});
  });
  await page.goto((remote||'http://127.0.0.1:'+server.port)+'/game/',{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>!!window.G?.DB?.save&&!!G.PKMSVVQuickRegion?.choose&&!!G.PKMSVVModalNavQA?.pollModal,null,{timeout:40000});
  await page.evaluate(()=>{
   Object.assign(G.DB.save,{starter:25,partner:150,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});G.DB.save.owned={...G.DB.save.owned,25:{at:1},150:{at:1}};G.DB.commit(true);
   G.MenuUI.open();G.PKMSVVQuickRegion.choose(0);
   window.__qaKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    const p=G.Game?.player;if(p&&!p.dead){p.hp=p.maxHp;p.invuln=Math.max(p.invuln||0,2000);}
   },100);
  });
  await page.waitForFunction(()=>G.Game?.state==='playing',null,{timeout:23000});
  const setup=await page.evaluate(()=>{
   const p=G.Game.player;
   const old=G.DB.upgradesOf.bind(G.DB);G.DB.upgradesOf=(...a)=>({...old(...a),forget:1});
   p.maxMoves=8;
   const ids=['confusion','psybeam','psychic','extrasensory','agility','rest','light-screen','double-team'];
   p.moves=ids.map(id=>G.Moves.instance(id));p.slots=p.moves.map(m=>[m]);p.active=0;
   const offered=[];
   for(const level of [16,25,40]){p.level=level;for(let i=0;i<12;i++)offered.push(G.LevelUp.offer(p,4).length);}
   p._pkmsvvForgetUsed=false;
   const opened=G.PKMSVVForgetSkill.open(p);
   return {opened,offered,time:G.Game.st.time,x:p.x,y:p.y};
  });
  assert.ok(setup.opened,'Solo Forget popup must open');
  assert.ok(setup.offered.every(n=>n<=3&&n>0),'Never offer a fourth card');
  await page.keyboard.down('d');await page.waitForTimeout(650);await page.keyboard.up('d');
  const frozen=await page.evaluate(()=>({time:G.Game.st.time,x:G.Game.player.x,y:G.Game.player.y,blocking:G.PKMSVVForgetSkill.blocksSolo()}));
  assert.equal(frozen.blocking,true);assert.equal(frozen.time,setup.time,'world clock frozen');assert.equal(frozen.x,setup.x);assert.equal(frozen.y,setup.y);
  const label=page.locator('.pkmsvv-forget-page'),prev=page.locator('[data-pkmsvv-forget-page-action="prev"]'),next=page.locator('[data-pkmsvv-forget-page-action="next"]'),cards=page.locator('.pkmsvv-forget-choice:visible');
  const check=async(n,count)=>{assert.equal(await label.innerText(),n+' / 3');assert.equal(await cards.count(),count);assert.equal(await page.evaluate(()=>G.Game.player.moves.length),8);};
  await check(1,3);await next.click();await check(2,3);await next.click();await check(3,2);
  await prev.click();await check(2,3);await prev.click();await check(1,3);
  await page.keyboard.press('4');await check(2,3);await page.keyboard.press('PageDown');await check(3,2);await page.keyboard.press('PageUp');await check(2,3);await page.keyboard.press('PageUp');await check(1,3);
  await cards.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(()=>G.PKMSVVForgetSkill.current().buttons.indexOf(document.activeElement)),1,'arrow moves to second visible skill');
  assert.equal(await page.evaluate(()=>G.Game.player.moves.length),8,'moving focus never forgets a move');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>!G.PKMSVVForgetSkill.current(),null,{timeout:5000});
  const key=await page.evaluate(()=>({length:G.Game.player.moves.length,has:G.Game.player.moves.some(m=>m.id==='psybeam')}));
  assert.deepEqual(key,{length:7,has:false});
  await page.evaluate(()=>{const p=G.Game.player;const m=G.Moves.instance('psybeam');p.moves.push(m);p.slots.push([m]);p._pkmsvvForgetUsed=false;G.PKMSVVForgetSkill.open(p);});
  await page.waitForTimeout(150);
  const pad=async(index,on)=>page.evaluate(({index,on})=>{window.__qaPad.buttons[index]={pressed:on,value:on?1:0,touched:on};},{index,on});
  await pad(5,true);await pad(0,true);
  await page.waitForFunction(()=>G.PKMSVVForgetSkill.current()?.page===1,null,{timeout:5000});
  await pad(0,false);await pad(5,false);await page.waitForTimeout(120);
  await cards.nth(0).focus();
  const forgotten=await page.evaluate(()=>G.Game.player.moves[4].id);
  await pad(15,true);
  await page.waitForFunction(()=>G.PKMSVVForgetSkill.current().buttons.indexOf(document.activeElement)===4,null,{timeout:5000});
  await pad(15,false);await page.waitForTimeout(120);
  assert.equal(await page.evaluate(()=>G.Game.player.moves.length),8);
  await pad(0,true);
  await page.waitForFunction(()=>!G.PKMSVVForgetSkill.current(),null,{timeout:5000});
  await pad(0,false);
  assert.ok(!(await page.evaluate(()=>G.Game.player.moves.map(m=>m.id))).includes(forgotten));
  await page.waitForFunction(t=>G.Game.st.time>t,setup.time,{timeout:5000});
  assert.equal(await page.evaluate(()=>G.Game.player.moves.length),7);
  // Native pause root must use the same navigation and actual Resume handler.
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:10000});
  await page.evaluate(()=>G.Game.togglePause());
  await page.locator('#scr-pause').waitFor({state:'visible',timeout:5000});
  assert.equal(await page.evaluate(()=>G.Game.state),'paused');
  await page.locator('#btn-resume').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'btn-pause-settings');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'btn-resume');
  await page.keyboard.press('Enter');
  await page.locator('#scr-pause').waitFor({state:'hidden',timeout:5000});
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:10000});
  await page.evaluate(()=>G.Game.togglePause());
  await page.locator('#scr-pause').waitFor({state:'visible',timeout:5000});
  assert.equal(await page.evaluate(()=>G.Game.state),'paused');
  await page.waitForTimeout(150);
  await page.locator('#btn-resume').focus();await pad(15,true);
  await page.waitForFunction(()=>document.activeElement.id==='btn-pause-settings',null,{timeout:5000});
  await pad(15,false);await page.waitForTimeout(150);await pad(1,true);
  await page.locator('#scr-pause').waitFor({state:'hidden',timeout:5000});await pad(1,false);
  assert.equal(await page.evaluate(()=>G.Game.state),'playing');
  await page.evaluate(()=>G.Game.togglePause());
  await page.locator('#scr-pause').waitFor({state:'visible',timeout:5000});
  // The native modal's queued animation-frame sync establishes its initial
  // focus on opening. Wait for that lifecycle before explicitly focusing Quit,
  // so the Escape assertion is about the real settled pause menu.
  const settlePauseFocus=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await settlePauseFocus();
  assert.equal(await page.evaluate(()=>G.PKMSVVModalNavQA.active()?.id),'scr-pause');
  await page.locator('#btn-quit').focus();
  await settlePauseFocus();
  const pre=await page.evaluate(()=>{
   const quit=document.getElementById('btn-quit'),resume=document.getElementById('btn-resume');
   window.__qaPauseClicks={quit:0,resume:0};
   quit.addEventListener('click',()=>window.__qaPauseClicks.quit++);
   resume.addEventListener('click',()=>window.__qaPauseClicks.resume++);
   return {root:G.PKMSVVModalNavQA.active()?.id,state:G.Game.state,focus:document.activeElement.id};
  });
  assert.deepEqual(pre,{root:'scr-pause',state:'paused',focus:'btn-quit'});
  await page.keyboard.down('Escape');
  await page.locator('#scr-pause').waitFor({state:'hidden',timeout:5000});
  await page.keyboard.down('Escape');await page.waitForTimeout(150);await page.keyboard.up('Escape');
  const after=await page.evaluate(()=>({state:G.Game.state,clicks:window.__qaPauseClicks}));
  assert.deepEqual(after,{state:'playing',clicks:{quit:0,resume:1}},'Escape must resume once, even when Quit is focused or the key repeats');
  assert.deepEqual(errors,[]);
  console.log('FORGET_PUBLIC_MOUSE_KEY_PAD_PAUSE_PASS');
 }finally{await page.evaluate(()=>clearInterval(window.__qaKeep)).catch(()=>{});await browser.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
