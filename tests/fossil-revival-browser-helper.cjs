'use strict';
const assert=require('node:assert/strict');

// Each client owns its player. Only the host advances bots.
async function wipe(pages,withBot){
 await Promise.all(pages.map(async page=>{
  await page.evaluate(()=>[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(b=>/Không dùng Berry|No Berry/.test(b.textContent))?.click());
  await page.waitForFunction(()=>!G.PKMSVVBerry?.choosing&&G.Game.st.time>.5&&G.Coop.players().length===2,null,{timeout:18000});
 }));
 await Promise.all(pages.map(page=>page.evaluate(bot=>{
  const party=[G.Game.player,...(bot?G.Coop.puppets().filter(p=>p.lanBot):[])];
  if(party.length!==(bot?2:1))throw Error('Unexpected party');
  window.__revivals=[];
  for(const p of party){
   const original=p.revive,start=G.Game.st.time;
   p.revive=function(frac){
    const timer=this.reviveT,elapsed=G.Game.st.time-start;
    const result=original.call(this,frac);
    window.__revivals.push({timer,elapsed,frac,hp:this.hp,max:this.maxHp,bot:!!p.lanBot});
    this.revive=original;
    return result;
   };
   p.invuln=0;p.hp=1;p.hurt(1e6,null,true);
   if(!p.dead)throw Error('Native knockout failed');
  }
 },withBot)));
 await Promise.all(pages.map(page=>page.waitForFunction(()=>G.Coop.players().every(p=>p.dead),null,{timeout:6000})));
 for(const page of pages){
  await page.waitForFunction(n=>window.__revivals.length===n&&G.Coop.players().every(p=>!p.dead),withBot?2:1,{timeout:13000});
  const result=await page.evaluate(()=>({state:G.Game.state,active:G.PKMSVVFossilExpedition.active,events:window.__revivals}));
  console.log('FOSSIL_REVIVAL',result);
  assert.equal(result.state,'playing');assert.equal(result.active,true);
  assert.equal(result.events.some(e=>e.bot),withBot);
  for(const e of result.events){
   assert.ok(e.timer>=3-1e-8&&e.timer<3.12);
   assert.ok(Math.abs(e.elapsed-3)<.15,'single game timer');
   assert.equal(e.frac,.5);assert.equal(e.hp,Math.max(1,e.max*.5));
  }
 }
}
async function guide(page){
 const button=page.locator('#fossil-guide button'),body=page.locator('#fossil-instructions');
 await button.waitFor({state:'visible'});
 assert.equal(await body.isVisible(),false);
 await page.keyboard.press('h');await body.waitFor({state:'visible'});
 await button.tap();await body.waitFor({state:'hidden'});
 await page.evaluate(()=>{
  const pad={index:0,id:'QA',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  window.__pad=pad;
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
  pad.buttons[10].pressed=true;
 });
 await body.waitFor({state:'visible'});
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(250);assert.equal(await body.isVisible(),true);
 await page.evaluate(()=>{window.__pad.buttons[10].pressed=false;});
 await page.setViewportSize({width:844,height:390});
 await page.evaluate(()=>{
  window.__bindings=G.PKMSVVPadOrb.bindings;
  G.PKMSVVPadOrb.bindings=()=>({...window.__bindings(),dash:10});
 });
 await page.waitForFunction(()=>document.querySelector('#fossil-guide button')?.textContent.includes('H/LT'));
 await page.evaluate(()=>{window.__pad.buttons[6].pressed=true;});
 await body.waitFor({state:'hidden'});
 await page.evaluate(()=>{
  G.PKMSVVPadOrb.bindings=window.__bindings;
  delete window.__bindings;delete navigator.getGamepads;delete window.__pad;
 });
}
module.exports={wipe,guide};
