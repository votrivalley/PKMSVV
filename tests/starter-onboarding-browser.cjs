'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
async function main(){
 const platform=process.env.PKMSVV_PLATFORM||'lan',root=path.resolve(platform==='android'?'mobile/www':platform==='cloudflare'?'dist/cloudflare':'dist/lan');
 const server=await startServer({root,host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,...(process.env.PKMSVV_BROWSER?{executablePath:process.env.PKMSVV_BROWSER}:{})});
 try{
 for(const kind of ['skip-after-name','resume-no-starter','full-reveal','legacy-starter']){
  const context=await browser.newContext({viewport:{width:844,height:390}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  try{
   await page.goto('http://127.0.0.1:'+server.port+(platform==='android'?'/':'/game/'));
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVStory?.prologue&&!!G.TestUI?.startFixed,null,{timeout:40000});
   await page.evaluate(kind=>{
    const s=G.DB.save;s.partner=null;s.starter=null;s.owned={};s.shiny={};
    s.pkmsvvStorySeen=kind!=='skip-after-name';s.pkmsvvNameChosen=kind!=='skip-after-name';
    if(kind==='legacy-starter'){s.partner=1;s.starter=1;s.owned[1]={at:1};}
    G.DB.commit(true);G.Flow.afterLogin();
   },kind);
   if(kind==='skip-after-name'){
    await page.locator('#pkmsvv-story-skip').click();
    await page.locator('#pkmsvv-story-name-form').waitFor({state:'visible'});
    await page.locator('#pkmsvv-story-name-input').fill('Trainer_24');
    await page.locator('#pkmsvv-story-name-save').click();
    await page.waitForFunction(()=>G.DB.save.pkmsvvNameChosen===true);
    await page.locator('#pkmsvv-story-skip').click();
   }
   const expected=kind==='legacy-starter'?1:25;
   await page.waitForFunction(id=>G.DB.save.partner===id&&G.DB.save.starter===id,expected);
   assert.equal(await page.evaluate(()=>G.DB.owns(G.DB.save.partner)),true);
   for(const id of ['scr-test','scr-result','scr-starters'])assert.equal(await page.evaluate(id=>G.UI.isOpen(id),id),false);
   if(kind!=='legacy-starter'){
    await page.locator('#scr-pkmsvv-story').waitFor({state:'visible'});
    if(kind==='full-reveal'){
     const lines=[];for(let i=0;i<32&&await page.locator('#scr-pkmsvv-story').isVisible();i++){
      const line=await page.locator('#pkmsvv-story-line').getAttribute('aria-label');if(!lines.includes(line))lines.push(line);
      await page.locator('#pkmsvv-story-next').click();
     }
     assert.ok(lines.some(s=>/em họ cưng|little cousin/iu.test(s)),JSON.stringify(lines));
    }else await page.locator('#pkmsvv-story-skip').click();
   }
   await page.locator('#scr-menu').waitFor({state:'visible'});
   const before=await page.evaluate(()=>({starter:G.DB.save.starter,partner:G.DB.save.partner,owned:JSON.stringify(G.DB.save.owned),tickets:JSON.stringify(G.DB.save.tickets)}));
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(id=>G.DB?.save?.partner===id&&G.UI.isOpen('scr-menu'),expected,{timeout:40000});
   assert.deepEqual(await page.evaluate(()=>({starter:G.DB.save.starter,partner:G.DB.save.partner,owned:JSON.stringify(G.DB.save.owned),tickets:JSON.stringify(G.DB.save.tickets)})),before);
   const portrait=await page.evaluate(()=>{const a=document.querySelector('#scr-menu .pkmsvv-v15-art'),c=a?.querySelector('#menu-partner');return c?{w:c.width,h:c.height}:null;});
   assert.deepEqual(portrait,{w:220,h:220});assert.deepEqual(errors,[]);
   console.log('FIXED_STARTER_PASS '+kind+' #'+expected);
  }finally{await context.close();}
 }
 }finally{await browser.close();await server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
