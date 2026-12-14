'use strict';
// Real deployed Pages origin; no local TLS proxy or injected game modules.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const base=process.env.PKMSVV_WIFI_REMOTE_URL;
 assert.ok(['https://beta.pkmsvv-web.pages.dev','https://pkmsvv-web.pages.dev'].includes(base));
 if(base==='https://pkmsvv-web.pages.dev')assert.equal(process.env.PKMSVV_PUBLIC_WEB_APPROVED,'1');
 const pin='wss://pkmsvv-coop2-directory.ronbuff08-0a9.workers.dev/pair';
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const clients=[];
 try{
  for(const role of ['host','join']){
   const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await context.newPage(),sockets=[],errors=[];
   clients.push({p,context,sockets,errors,role});
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('websocket',ws=>sockets.push(ws));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
   await p.goto(base+'/game/',{waitUntil:'domcontentloaded',timeout:45000});
   await p.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVCoop2Internet?.available&&window.PKMSVVCoop,null,{timeout:45000});
   assert.equal(await p.evaluate(()=>G.PKMSVVCoop2Internet.endpoint),pin);
   await p.evaluate(async()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true});s.owned={...s.owned,25:{at:1},4:{at:1}};await G.DB.commit(true);G.MenuUI.open();window.PKMSVVCoop.open('coop');});
  }
  const [h,g]=clients.map(x=>x.p);
  await h.locator('#pkmsvv-coop-actions [data-role="host"]').click();
  await h.waitForFunction(()=>window.G?.SimplePair?.protocol===3&&G.SimplePair.code,null,{timeout:45000});
  const code=await h.evaluate(()=>G.SimplePair.code);assert.match(code,/^[1-9]\d{5}$/);
  await g.locator('#pkmsvv-coop-actions [data-role="join"]').click();
  await g.waitForFunction(()=>window.G?.SimplePair?.protocol===3,null,{timeout:45000});
  const field=g.locator('.pkmsvv-wifi-panel textarea');await field.fill(code);await field.press('Enter');
  const approve=h.locator('#coop2-approval-list button[id^="coop2-approve-"]');await approve.waitFor({timeout:20000});await approve.click();
  await g.waitForSelector('#coop2-ready',{timeout:30000});await h.waitForFunction(()=>G.Social.room?.members.length===2);
  await h.selectOption('#coop2-pick','4');await h.waitForFunction(()=>G.Social.room.members.find(m=>m.uid===G.LanBus.uid)?.dex===4);
  await g.click('#coop2-ready');await h.evaluate(async()=>{for(let i=0;i<2;i++)await G.LanBus.request('addBot');});
  await h.click('#lobby-start');
  for(const p of [h,g]){await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:30000});assert.equal(await p.evaluate(()=>G.PKMSVVWifiPairing.iceConfiguration('directory').iceServers.length),0);}
  for(let i=0;i<100&&clients.some(c=>c.sockets.some(ws=>!ws.isClosed()));i++)await new Promise(r=>setTimeout(r,100));
  for(const c of clients){assert.deepEqual(c.errors,[]);assert.ok(c.sockets.length>=1&&c.sockets.every(ws=>ws.url()===pin&&ws.isClosed()));}
  console.log('COOP2_ACTUAL_PAGES_WIFI_CODE_PASS='+base);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
