'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVPippi?.cousinStoryReady&&!!G.PKMSVVStory&&!!G.PKMSVVWiki,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter5Seen:false,pkmsvvChapter10Done:false});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvPippi={...s.pkmsvvPippi,xp:14,refundReviveV1:true,training:{cousin:0}};
   G.DB.commit(true);G.Flow.goMenu();G.PKMSVVWiki.pippiCorner();
  });
  const button=page.locator('[data-pippi-train="cousin"]');
  assert.equal(await button.isDisabled(),true);
  assert.match(await button.textContent(),/Chương 5|Chapter 5/);
  assert.equal(await page.evaluate(()=>G.PKMSVVPippi.train(G.DB.save,'cousin',()=>G.DB.commit(true)).reason),'locked-story');
  const result=await page.evaluate(()=>{
   G.PKMSVVWiki.close();
   const lines=[],read=()=>{const label=document.getElementById('pkmsvv-story-line'),speaker=document.getElementById('pkmsvv-story-speaker').textContent,content=label.getAttribute('aria-label');
    if(!lines.some(x=>x.content===content))lines.push({speaker,content,cousin:document.getElementById('pkmsvv-story-mon').dataset.storyCousin==='1'});
   };
   if(!G.PKMSVVStory.chapter5(()=>G.Flow.goMenu()))throw Error('Chapter 5 refused');
   for(let i=0;i<64&&G.UI.isOpen('scr-pkmsvv-story');i++){read();document.getElementById('pkmsvv-story-next').click();}
   if(G.UI.isOpen('scr-pkmsvv-story'))throw Error('Chapter 5 did not finish');
   return {lines,seen:G.DB.save.pkmsvvChapter5Seen,ready:G.PKMSVVPippi.cousinStoryReady(G.DB.save)};
  });
  assert.equal(result.seen,true);assert.equal(result.ready,true);
  assert.ok(result.lines.some(l=>l.cousin&&/Pikachu/.test(l.speaker)),'real cousin actor scene');
  const reveal=result.lines.findIndex(l=>l.cousin),recognition=result.lines.findIndex(l=>/nhận lộn người rồi|mistook you/.test(l.content));
  assert.ok(reveal>=0&&recognition>reveal);
  await page.evaluate(()=>G.PKMSVVWiki.pippiCorner());
  assert.equal(await button.isEnabled(),true);
  await button.tap();await button.tap();
  assert.equal(await page.evaluate(()=>G.PKMSVVPippi.data(G.DB.save).training.cousin),1);
  await page.evaluate(()=>G.PKMSVVWiki.close());
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVPippi?.cousinStoryReady,null,{timeout:40000});
  assert.equal(await page.evaluate(()=>G.PKMSVVPippi.cousinStoryReady(G.DB.save)&&G.PKMSVVPippi.data(G.DB.save).training.cousin===1),true);
  assert.deepEqual(errors,[]);
  console.log('PIPPI_STORY_ARC_PASS='+JSON.stringify({reveal,recognition,lines:result.lines.length,lockedBefore:true,trainedAfter:true,reload:true}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
