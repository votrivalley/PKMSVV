'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0}),reports=[];let browser;
try{browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
for(const [width,height,touch] of [[720,720,true],[720,720,false],[480,480,true],[1280,800,false],[844,390,true]]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{localStorage.setItem('ps.lang','vi');window.__pkmsvvPippiGuideQABypass=true;});
 await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVSquareHUD,null,{timeout:90000});
 if(process.env.PKMSVV_LOCAL_HUD_SOURCE==='1'){
  await p.evaluate(fs.readFileSync('src/shared/coop-unified.js','utf8'));
  await p.evaluate(css=>{const s=document.createElement('style');s.textContent=css;document.head.append(s);},fs.readFileSync('src/shared/coop-unified.css','utf8')+fs.readFileSync('src/pkmsvv-runtime-controls-qa.css','utf8'));
 }
 await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();});
 await p.evaluate(()=>window.PKMSVVCoop.open());
 const actions=await p.locator('#pkmsvv-coop-actions').elementHandle();
 for(const mode of ['coop','royale','eggrush','berry','fossil_lab','raid']){
  const card=p.locator('#pkmsvv-coop-modes > [data-mode="'+mode+'"]');if(!await card.count()||await card.isDisabled())continue;
  await card.click();await p.waitForTimeout(60);
  const info=await p.evaluate(()=>{const a=document.querySelector('#pkmsvv-coop-actions'),block=a.closest('.pkmsvv-coop-action-block'),selected=document.querySelector('#pkmsvv-coop-modes > .selected'),r=block.getBoundingClientRect(),s=selected.getBoundingClientRect();return{count:a.querySelectorAll('[data-role]').length,below:r.top>=s.bottom-1,immediate:selected.nextElementSibling===block};});
  assert.equal(info.count,3);assert.equal(info.below,true);if(width===height)assert.equal(info.immediate,true);
  assert.equal(await actions.evaluate(e=>e===document.querySelector('#pkmsvv-coop-actions')),true,'Move original controls instead of rebuilding them');
 }
 await p.locator('#pkmsvv-coop-close').click();
 const result=await p.evaluate(()=>{localStorage.removeItem('ps.ask');const before=JSON.stringify(G.DB.save);G.RunUI.showOver({time:37,level:2,kills:43,bosses:0,coins:186,breakdown:'QA',t1:2,t10:1,moves:[],record:true,caught:[]},()=>{});const noAsk=!document.querySelector('#over-ask,.support-ask');G.UI.hide('scr-over');G.SettingsUI.open('donate');const donate=!!document.querySelector('.pkmsvv-support-settings, .pkmsvv-support-content')||document.querySelector('#set-content')?.textContent.includes('PayPal')||!!G.PKMSVVSupportSettings;G.SettingsUI.close();return{noAsk,donate,saveUnchanged:before===JSON.stringify(G.DB.save),askUnchanged:localStorage.getItem('ps.ask')===null};});
 assert.deepEqual(result,{noAsk:true,donate:true,saveUnchanged:true,askUnchanged:true});
 await p.evaluate(()=>{const draw=G.HUD.draw;G.HUD.draw=function(...args){window.__squareHUDArgs=args;return draw.apply(this,args);};if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot start Explore HUD test');});
 await p.waitForFunction(()=>G.Game.player,null,{timeout:45000});
 // Some profiles open the existing pre-match Berry prompt; use its normal skip.
 for(let n=0;n<40;n++){if(await p.evaluate(()=>!!window.__squareHUDArgs))break;await p.evaluate(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(b=>/Không dùng Berry|No Berry/.test(b.textContent))?.click();});await p.waitForTimeout(100);}
 await p.waitForFunction(()=>window.__squareHUDArgs,null,{timeout:30000});
 await p.waitForFunction(()=>{G.PKMSVVRuntimeControlsQA.ensureSpeed();return !document.getElementById('pkmsvv-speed-button')?.hidden;},null,{timeout:15000});
 const hud=await p.evaluate(()=>{const [ctx,w,h,pl,st]=window.__squareHUDArgs,box=G.PKMSVVSquareHUD.layout(w,h,G.Touch.safeArea());if(!box)return{square:false};const old=pl.slots;pl.slots=Array.from({length:8},()=>old[0]||[]);const icon=G.Icons.draw,draws=[];G.Icons.draw=function(c,id,x,y,size){if(String(id).startsWith('move:'))draws.push({x,y,size});return icon.apply(this,arguments);};try{G.HUD.draw(ctx,w,h,pl,st);}finally{G.Icons.draw=icon;pl.slots=old;}const slots=draws.filter(d=>d.y>box.y-8&&d.y<box.y+box.size);const speed=document.querySelector('#pkmsvv-speed-button')?.getBoundingClientRect(),canvas=ctx.canvas.getBoundingClientRect();return{square:true,count:slots.length,inside:box.x>=0&&box.x+box.width<=w,utilitiesAbove:box.item.y+box.size<box.y-6&&box.orb.y+49<box.y-6&&box.manual.y+64<box.y-6,speedClear:!speed||speed.bottom<canvas.top+box.y*canvas.height/h||speed.right+6<=canvas.left+box.x*canvas.width/w,speedCorner:box.x-(G.Touch.safeArea().left||0)>=100,bottomGap:h-box.y-box.size};});
 console.log('HUD_PROFILE='+JSON.stringify({width,height,touch,...hud}));
 if(width===height){assert.equal(hud.square,true);assert.equal(hud.count,8);assert.equal(hud.inside,true);assert.equal(hud.utilitiesAbove,true);assert.equal(hud.speedClear,true);assert.ok(hud.bottomGap>=12);}
 fs.mkdirSync('dist/square-hud-coop-qa',{recursive:true});await p.screenshot({path:'dist/square-hud-coop-qa/hud-'+width+'-'+touch+'.png'});assert.deepEqual(errors,[]);reports.push({width,height,touch,...hud,result});await context.close();
}
fs.writeFileSync('dist/square-hud-coop-qa/report.json',JSON.stringify(reports,null,2));console.log('SQUARE_HUD_COOP_PASS='+JSON.stringify(reports));
}finally{await browser?.close();await server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
