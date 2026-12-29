'use strict';
// Anonymous disposable saves only. Every form that carries battle art must
// load its own sheets in the built game, be selectable and really transform.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const shots=process.env.PKMSVV_SHOTS||'';
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const origin='http://127.0.0.1:'+server.port+'/game/';
  const open=async()=>{const p=await browser.newPage({viewport:{width:1100,height:680}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await p.goto(origin,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVMegaPhase3&&!!G.PKMSVVQuickRegion&&!!G.PKMSVVMegaGacha,null,{timeout:45000});return {p,errors};};
  const shot=async(p,name)=>{if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:path.join(shots,name+'.png')});}};
  const {p:index,errors}=await open();
  const sheets=await index.evaluate(async()=>{
   const api=G.PKMSVVMegaPhase3,forms=G.PKMSVV_MEGA_CATALOG.filter(f=>api.publicCombatSupported(f)),out=[];
   const load=src=>new Promise(done=>{const i=new Image();i.onload=()=>done([i.naturalWidth,i.naturalHeight]);i.onerror=()=>done(null);i.src=src;});
   for(const f of forms)for(const shiny of [false,...(api.publicCombatSupported(f,true)?[true]:[])]){
    const bad=[];
    await Promise.all(['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].map(async a=>{
     const m=G.Sprites.animMeta(f.spriteId,a,shiny),src=G.Sprites.sheet(f.spriteId,a,shiny)?.src,size=src&&await load(src);
     if(!m||!size||size[1]<m.h*8||size[0]<m.w*m.n)bad.push(a+':'+src+':'+size);
    }));
    out.push({key:f.key,shiny,bad});
   }
   return out;
  });
  assert.equal(sheets.filter(x=>!x.shiny).length,88);
  assert.deepEqual(sheets.filter(x=>x.bad.length),[],'every sheet decodes at its declared size');
  // Catalog: two-form species choice, by keyboard focus as well as by click.
  const pick=await index.evaluate(()=>{
   const s=G.DB.save,cat=G.PKMSVV_MEGA_CATALOG,x=cat.find(f=>f.key==='charizardmegax'),y=cat.find(f=>f.key==='charizardmegay');
   Object.assign(s,{partner:6,starter:6,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,megaStones:{[x.stoneKey]:1,[y.stoneKey]:1},megaPick:{}});
   s.owned={...s.owned,6:{at:1}};G.Flow.goMenu();G.PKMSVVMegaEntry.open();
   for(let i=0;i<8;i++){const card=[...document.querySelectorAll('#pkmsvv-mega-grid button')].find(b=>/Charizard Y/.test(b.textContent));if(card){card.click();break;}document.querySelector('#pkmsvv-mega-next').click();}
   const b=document.querySelector('[data-mega-pick="charizardmegay"]');if(!b)return null;
   const box=b.getBoundingClientRect();return {disabled:b.disabled,w:box.width,h:box.height};
  });
  assert.ok(pick,'choice button is shown');assert.equal(pick.disabled,false);assert.ok(pick.w>40&&pick.h>20);
  await shot(index,'catalog-before');
  // The dialog focuses its Close button first; reach the choice with Tab only.
  await index.waitForTimeout(400);
  let steps=0;while(steps++<60&&!await index.evaluate(()=>document.activeElement?.dataset?.megaPick==='charizardmegay'))await index.keyboard.press('Tab');
  assert.ok(steps<60,'the choice is reachable by keyboard');
  await index.keyboard.press('Enter');
  await shot(index,'catalog-pick');
  assert.equal(await index.evaluate(()=>G.DB.save.megaPick?.[6]),'charizardmegay','Enter on the focused button chooses the form');
  assert.deepEqual(errors,[]);await index.close();
  const done=await Promise.all(['charizardmegay','venusaurmega','mewtwomegax','rayquazamega','lucariomegaz','greninjamega'].map(async key=>{
   const {p,errors}=await open();
   await p.evaluate(key=>{
    const s=G.DB.save,f=G.PKMSVV_MEGA_CATALOG.find(x=>x.key===key);
    Object.assign(s,{partner:f.dex,partnerShiny:false,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,
     pkmsvvPowerLoadout:{[f.dex]:'mega'},megaStones:f.stoneKey?{[f.stoneKey]:1}:{},megaForms:{},megaStoryCleared:{},megaPick:{[f.dex]:key}});
    if(!f.stoneKey)s.pkmsvvRayquazaDefeated=true;
    s.owned={...s.owned,25:{at:1},[f.dex]:{at:1}};
    G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
    window.__keep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
   },key);
   await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:30000});
   const before=await p.evaluate(()=>{const a=G.Game.player;a._megaEnergy=100;a._megaCooldownRemaining=0;G.PKMSVVMegaPhase3.sync();return {dex:a.dex,types:[...a.mon.types],pa:a.mon.pa};});
   await p.evaluate(()=>{const b=document.querySelector('#pkmsvv-mega-champion-btn');if(b.disabled)throw Error('Mega button disabled '+b.title+' '+JSON.stringify([G.Game.state,G.Game.player._megaEnergy,G.Game.player._megaCooldownRemaining]));});
   // A real pointer press, as a player does it.
   await p.locator('#pkmsvv-mega-champion-btn').click({timeout:6000});
   await p.waitForFunction(()=>G.Game.player._megaActive,null,{timeout:10000});
   const r=await p.evaluate(key=>{const a=G.Game.player,f=G.PKMSVV_MEGA_CATALOG.find(x=>x.key===key);return {active:a._megaActive,sprite:a.anim.dex===f.spriteId,types:[...a.mon.types],want:[...f.types],pa:a.mon.pa,ratio:f.stats.atk/f.base.atk};},key);
   assert.equal(r.active,true,key);assert.equal(r.sprite,true,key);assert.deepEqual(r.types,r.want,key);assert.ok(Math.abs(r.pa/before.pa-r.ratio)<1e-6,key+' stat ratio');
   await p.waitForTimeout(500);await shot(p,'battle-'+key);
   const back=await p.evaluate(()=>{const a=G.Game.player;G.PKMSVVMegaPhase3.tick(a,30);return {dex:a.anim.dex,types:[...a.mon.types]};});
   assert.equal(back.dex,before.dex);assert.deepEqual(back.types,before.types);assert.deepEqual(errors,[]);await p.close();return key;
  }));
  console.log('MEGA_ALL_FORMS_NATIVE_PASS='+JSON.stringify({normal:88,shiny:sheets.filter(x=>x.shiny).length,battles:done}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
