'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   window.__dashPad={connected:true,id:'QA Xbox controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__dashPadActive?[window.__dashPad]:[]});
  });
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVArenaSolo&&!!G.PKMSVV3DSStage5Combat,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true});
   s.owned={...s.owned,25:{at:1}};s.arenas={...s.arenas,pkmChampion:{seals:{Kanto:true}}};
   G.Flow.goMenu();if(!G.PKMSVVArenaSolo.start(()=>0))throw Error('Native Arena start rejected');
   window.__arenaKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game?.state==='levelup'&&G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
    if(G.UI?.isOpen?.('scr-bond'))G.RunUI.pickBond(0);
    if(G.UI?.isOpen?.('scr-item'))(document.querySelector('#item-cards .pkmsvv-held-action.is-old')||document.querySelector('#item-cards .card'))?.click();
    document.querySelector('.pkmsvv-evo:not([hidden]) .pkmsvv-evo-skip')?.click();
   },60);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVArenaSolo.stage==='prep',null,{timeout:28000});
  await page.evaluate(()=>{
   clearInterval(window.__arenaKeep);
   const p=G.Game.player,m=G.Moves.instance('extreme-speed',1);p.moves=[m];p.slots=[[m]];p.active=0;p.invuln=2000;
   G.Projectiles.clear();G.Hazards.clear();G.Combat.clearFields();G.EnemyMgr.clear();
   // Disable only random spawn during the input fixture. Native Game loop,
   // key events, controller polling, movement, cooldown and combat stay real.
   G.Spawner.update=()=>{};G.Settings.set('gamepad',true);
   let spot;
   for(let y=-240;y<=240&&!spot;y+=40)for(let x=-240;x<=240;x+=40)if(G.World.isFree(x,y,140,false)){spot={x,y};break;}
   if(!spot)throw Error('No clear native dash lane');
   window.__dashSpot=spot;p.x=spot.x;p.y=spot.y;p.moveAngle=0;
   window.__dashStart={x:p.x,y:p.y};
   window.__dashReady=()=>{p.x=spot.x;p.y=spot.y;p.moveAngle=0;p.moves[0].t=0;G.EnemyMgr.clear();};
  });
  assert.equal(await page.evaluate(()=>G.PKMSVVDash.preview(G.Game.player,m=>G.PKMSVVDash.canTarget(G.Game.player,m)).ready),true);
  await page.keyboard.press('f');
  await page.waitForFunction(()=>G.Game.player.moves[0].t>0&&G.Game.player.x-window.__dashStart.x>65,null,{timeout:5000});
  const keyboard=await page.evaluate(()=>({dx:G.Game.player.x-window.__dashStart.x,remaining:G.Game.player.moves[0].t}));
  assert.ok(keyboard.dx>65&&keyboard.remaining>0);
  // Set an alternative binding and use the real Pad.poll X button path.
  await page.waitForFunction(()=>G.PKMSVVDash.readyIn(G.Game.player)===0);
  await page.evaluate(()=>{window.__dashReady();G.Settings.set('keys',{...G.Settings.get('keys'),dash:'keyj'});window.__dashPadActive=true;});
  await page.waitForTimeout(70);
  await page.evaluate(()=>{window.__dashPad.buttons[2]={pressed:true,value:1};});
  await page.waitForFunction(()=>G.Game.player.moves[0].t>0&&G.Game.player.x-window.__dashSpot.x>65,null,{timeout:5000});
  await page.evaluate(()=>{window.__dashPad.buttons[2]={pressed:false,value:0};window.__dashPadActive=false;});
  await page.waitForFunction(()=>G.PKMSVVDash.readyIn(G.Game.player)===0);
  await page.evaluate(()=>window.__dashReady());
  await page.keyboard.press('j');
  await page.waitForFunction(()=>G.Game.player.moves[0].t>0&&G.Game.player.x-window.__dashSpot.x>65,null,{timeout:5000});
  // An actual nearby hostile still produces native Blitz damage, not a
  // directional-only retreat. Use the same real F/X game loop.
  await page.waitForFunction(()=>G.PKMSVVDash.readyIn(G.Game.player)===0);
  await page.evaluate(()=>{
   window.__dashReady();const p=G.Game.player;
   const e=G.EnemyMgr.add(new G.Enemy({dex:19,hp:50000,spd:0,dmg:1,xp:0,behavior:'chase'},p.x+60,p.y,{hp:1,spd:1,dmg:1},false));
   if(!e)throw Error('Native enemy unavailable');e.spd=0;G.EnemyMgr.rebuildGrid?.();window.__dashVictim=e;window.__dashVictimHp=e.hp;
  });
  await page.waitForFunction(()=>G.PKMSVV3DSStage5Combat.hasMovementTarget(G.Game.player,G.Game.player.moves[0]),null,{timeout:5000});
  await page.keyboard.press('j');
  await page.waitForFunction(()=>window.__dashVictim.hp<window.__dashVictimHp,null,{timeout:5000}).catch(async err=>{throw Error('Targeted Blitz diagnostic '+JSON.stringify(await page.evaluate(()=>({state:G.Game.state,skill:G.Game.player.moves[0].id,kind:G.Game.player.moves[0].kind,cd:G.Game.player.moves[0].t,player:[G.Game.player.x,G.Game.player.y],victim:[window.__dashVictim.x,window.__dashVictim.y,window.__dashVictim.hp,window.__dashVictim.dead],native:G.PKMSVV3DSMoveFamilies.isNativeMove('extreme-speed'),target:G.PKMSVV3DSStage5Combat.hasMovementTarget(G.Game.player,G.Game.player.moves[0])})))+' page errors '+JSON.stringify(errors)+' '+err.message);});
  assert.deepEqual(errors,[]);console.log('ARENA_ACTIVE_SKILL_F_X_PASS='+JSON.stringify({keyboard,controller:true,remappedKeyboard:true,targetedBlitz:true,stage:await page.evaluate(()=>G.PKMSVVArenaSolo.stage)}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
