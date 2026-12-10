'use strict';
// Anonymous disposable inventory, never the customer's actual save.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const reports=[],keys=['steelixmega','houndoommega','sableyemega','medichammega','lopunnymega','dragalgemega'];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const origin='http://127.0.0.1:'+server.port+'/game/';
  const index=await browser.newPage();
  await index.goto(origin,{waitUntil:'domcontentloaded'});
  await index.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVMegaGacha&&!!G.PKMSVVMegaPhase3,null,{timeout:45000});
  const inventory=await index.evaluate(keys=>{
   const api=G.PKMSVVMegaPhase3,s=G.DB.save,cat=G.PKMSVV_MEGA_CATALOG;
   const pool=[...G.PKMSVVMegaGacha.pool(s,false),...G.PKMSVVMegaGacha.pool(s,true)];
   if(!pool.length||pool.some(f=>!api.publicCombatSupported(f)||!G.PKMSVVMegaEntry.hasSprite(f,'normal')))throw Error('Unready prize');
   if(cat.some(f=>!api.publicCombatSupported(f)&&pool.some(x=>x.key===f.key)))throw Error('Preview-only prize');
   return keys.map(key=>{const f=cat.find(x=>x.key===key);if(!f||!pool.some(x=>x.key===key))throw Error('Repaired form absent '+key);return {key,dex:f.dex,stone:f.stoneKey,sprite:f.spriteId,shiny:api.publicCombatSupported(f,true)};});
  },keys);
  // Actual native DB persistence, migration without repeat purchase,
  // automatic menu receipt and reload. Use disposable old inventory only.
  const compensation=await index.evaluate(()=>{
   const s=G.DB.save;s.megaStones={steelixite:1,venusaurite:1,lucarionite:1};
   s.arenaGacha={points:100,pity:17,pulls:3,championPaid:{},trophyPaid:{}};
   delete s.pkmsvvMegaCompensationV1;
   const before=JSON.stringify(s.megaStones),r=G.PKMSVVMegaGacha.syncMegaCompensation(s);
   return {amount:r?.amount,points:s.arenaGacha.points,pity:s.arenaGacha.pity,pulls:s.arenaGacha.pulls,stones:JSON.stringify(s.megaStones)===before,receipt:s.pkmsvvMegaCompensationV1,again:G.PKMSVVMegaGacha.syncMegaCompensation(s)};
  });
  assert.deepEqual(compensation,{amount:400,points:500,pity:17,pulls:3,stones:true,receipt:{schema:1,paid:{steelixite:200,venusaurite:200}},again:null});
  await index.reload({waitUntil:'domcontentloaded'});
  await index.waitForFunction(()=>G.DB?.save?.pkmsvvMegaCompensationV1?.paid?.steelixite===200,null,{timeout:45000});
  const persisted=await index.evaluate(()=>({points:G.DB.save.arenaGacha.points,again:G.PKMSVVMegaGacha.syncMegaCompensation()}));
  assert.deepEqual(persisted,{points:500,again:null});
  await index.close();
  assert.equal(inventory.length,6);assert.equal(inventory.find(x=>x.key==='medichammega').shiny,false);
  for(const f of inventory)for(const shiny of [false,...(f.shiny?[true]:[])]){
   const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true}),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   try{
    await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    await p.goto(origin,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVMegaPhase3&&!!G.PKMSVVQuickRegion,null,{timeout:45000});
    await p.evaluate(({f,shiny})=>{
     const s=G.DB.save;Object.assign(s,{partner:f.dex,partnerShiny:shiny,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,
      pkmsvvPowerLoadout:{[f.dex]:'mega'},megaStones:{[f.stone]:1},megaForms:{},megaStoryCleared:{}});
     s.owned={...s.owned,25:{at:1},[f.dex]:{at:1}};if(shiny)s.shiny={...s.shiny,[f.dex]:{at:1}};
     G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
     window.__megaKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
    },{f,shiny});
    await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:30000});
    const before=await p.evaluate(async({f,shiny})=>{
     const api=G.PKMSVVMegaPhase3,actor=G.Game.player,s=G.DB.save;
     if(actor.dex!==f.dex||actor.shiny!==shiny)throw Error('Wrong native species/variant');
     const form=api.formFor(actor);if(form?.key!==f.key||!api.isBattleReady(form,shiny))throw Error('Owned Mega not battle ready '+f.key);
     await G.Sprites.preload([f.sprite],10000,shiny);
     for(const action of ['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint']){
      const m=G.Sprites.animMeta(f.sprite,action,shiny),h=G.Sprites.sheet(f.sprite,action,shiny);
      if(!h?.ready||!m||m.r<8||!h.img?.naturalWidth||h.img.naturalHeight<m.h*8||!h.src.endsWith('/'+f.sprite+'/'+(shiny?'s/':'')+action+'.png'))throw Error('Invalid real sheet '+f.key+'/'+action);
     }
     actor._megaEnergy=100;actor._megaCooldownRemaining=0;api.sync();
     if(document.querySelector('#pkmsvv-mega-champion-btn').disabled)throw Error('Mega button disabled despite full charge');
     return {atk:actor.baseAtk,cd:actor.cdMul,stones:JSON.stringify(s.megaStones)};
    },{f,shiny});
    await p.locator('#pkmsvv-mega-champion-btn').click({timeout:6000});
    await p.waitForFunction(({sprite,shiny})=>G.Game.player._megaActive&&G.Game.player.anim.dex===sprite&&G.Game.player.anim.shiny===shiny,{sprite:f.sprite,shiny},{timeout:10000});
    const result=await p.evaluate(()=>{
     const a=G.Game.player,api=G.PKMSVVMegaPhase3;const active={dex:a.dex,sprite:a.anim.dex,cd:a.cdMul,duration:a._megaRemaining,energy:a._megaEnergy};
     api.tick(a,30);return {active,restored:a.anim.dex,atk:a.baseAtk,cd:a.cdMul,cooldown:a._megaCooldownRemaining,stones:JSON.stringify(G.DB.save.megaStones)};
    });
    assert.equal(result.active.dex,f.dex);assert.equal(result.active.sprite,f.sprite);
    assert.ok(result.active.duration>25&&result.active.duration<=30);assert.equal(result.active.energy,0);
    assert.ok(Math.abs(result.active.cd-before.cd*.7)<1e-8);assert.equal(result.restored,f.dex);
    assert.equal(result.atk,before.atk);assert.ok(Math.abs(result.cd-before.cd)<1e-8);assert.equal(result.cooldown,200);assert.equal(result.stones,before.stones);
    assert.deepEqual(errors,[]);reports.push({key:f.key,shiny,activated:true,restored:true});
   }finally{await p.close();}
  }
  console.log('MEGA_READY_GACHA_NATIVE_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
