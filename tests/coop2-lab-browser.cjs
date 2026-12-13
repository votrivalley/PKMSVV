'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const lab=require('../tools/coop2-lab.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||undefined});
 const server=await lab(),url=server.url+'/?pkmsvvWifi=1',errors=[];
 try{
  const pages=[];
  for(let i=0;i<10;i++){
   const viewport=[{width:360,height:740},{width:720,height:720},{width:800,height:600},{width:844,height:390}][i%4];
   const page=await browser.newPage({viewport,hasTouch:i%2===1});
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(url);pages.push(page);
  }
  const [host,guest]=pages;
  await host.selectOption('#mode','royale');await host.click('#create');
  await host.waitForFunction(()=>G.SimplePair.code);
  const code=await host.evaluate(()=>G.SimplePair.code);
  assert.match(code,/^[1-9]\d{5}$/);
  assert(server.rooms.has(code));
  await guest.click('#join');
  await guest.fill('textarea',code);await guest.click('.pkmsvv-wifi-panel button:not([data-back])');
  await guest.getByText('Thử lại',{exact:true}).waitFor({timeout:4000});
  await guest.click('[data-back]');
  await guest.selectOption('#mode','royale');
  await guest.click('#join');await guest.fill('textarea',code);await guest.press('textarea','Enter');
  await guest.waitForSelector('#coop2-ready');
  await guest.click('#coop2-ready');await host.waitForFunction(()=>G.Social.room.members[1].ready);
  await guest.selectOption('#coop2-pick','4');
  await host.waitForFunction(()=>G.Social.room.members[1].dex===4&&!G.Social.room.members[1].ready);
  assert.equal(await guest.evaluate(()=>G.DB.save.partner),25);
  await assert.rejects(host.evaluate(()=>G.LanBus.request('open',{open:false})),/sẵn sàng/);
  await assert.rejects(guest.evaluate(()=>G.LanBus.request('addBot')),/Host/);
  const link=await host.evaluate(()=>G.SimplePair.share('royale'));
  await pages[2].goto(link);await pages[2].waitForSelector('#coop2-ready');
  await host.click('#bot');
  await host.evaluate(async()=>{const uid=G.Social.room.members.find(m=>m.bot).uid;await G.LanBus.request('setBot',{uid,dex:7});});
  await guest.waitForFunction(()=>G.Social.room.members.some(m=>m.bot&&m.dex===7));
  await host.evaluate(()=>G.LanBus.request('removeBot',{uid:G.Social.room.members.find(m=>m.bot).uid}));
  for(const p of pages.slice(3))await p.evaluate(code=>G.SimplePair.join(code,'royale'),code);
  await host.waitForFunction(()=>G.Social.room.members.length===10);
  for(const p of pages.slice(1))await p.click('#coop2-ready');
  await host.waitForFunction(()=>G.Social.room.members.slice(1).every(m=>m.ready));
  for(const p of pages){
   assert.equal(await p.evaluate(()=>new Set(G.Social.room.members.map(m=>m.uid)).size),10);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await host.click('#lobby-start');
  await guest.waitForFunction(()=>!G.Social.room.open);
  await guest.evaluate(()=>{window.framesSeen=[];G.LanBus.on(m=>{if(m.t==='data')framesSeen.push(m.data.n);});});
  await host.evaluate(()=>{for(let n=0;n<40;n++)G.LanBus.send(G.Social.room.members[1].uid,{n});});
  await guest.waitForFunction(()=>framesSeen.length===40);
  assert.deepEqual(await guest.evaluate(()=>framesSeen),Array.from({length:40},(_,i)=>i));
  assert.equal(server.rooms.size,0);
  await host.evaluate(()=>Promise.all([G.Social.finishMatch(),G.Social.finishMatch()]));
  await guest.waitForFunction(()=>G.Social.room.open&&G.Social.room.finishedSerial===1);
  assert(await host.evaluate(()=>G.Social.room.members.every(m=>!m.ready)));
  await host.click('#leave');await guest.waitForFunction(()=>!G.Social.room);
  console.log('PASS 10 clients, wrong mode/retry, code/link, ready reset, AI, ordered P2P after directory closed, finish, leave');
  for(const mode of ['coop','berry','berryeasy','eggrush','fossil_lab','arena','champion']){
   await host.selectOption('#mode',mode);await host.click('#create');await host.waitForFunction(()=>G.SimplePair.code);
   await guest.evaluate(([mode,code])=>G.SimplePair.join(code,mode),[mode,await host.evaluate(()=>G.SimplePair.code)]);
   assert.equal(await guest.evaluate(()=>G.Social.room.mode),mode);
   await host.click('#leave');await guest.waitForFunction(()=>!G.Social.room);
   console.log('PASS lobby',mode);
  }
  // Native adapter contracts only. These spies do not establish a connection.
  await guest.evaluate(()=>{
   window.PKMSVVLANDesktop={
    nearby:()=>new Promise(resolve=>setTimeout(()=>resolve([{name:'PC',address:'192.168.1.20:37816'}]),450)),
    connect:async options=>{window.requested=options;return {ok:true};}
   };
   PKMSVVWifiUI.join('coop');
  });
  await guest.fill('.pkmsvv-wifi-panel textarea','123456');
  await guest.press('.pkmsvv-wifi-panel textarea','Enter');
  await guest.waitForFunction(()=>window.requested);
  assert.equal(await guest.evaluate(()=>requested.address),'http://192.168.1.20:37816/game/?pkmsvvPair=2&pkmsvvMode=coop#c2=123456');
  await guest.evaluate(()=>{
   delete window.PKMSVVLANDesktop;window.requested=null;
   G.SimplePair.enabled=false;
   window.Capacitor={Plugins:{PKMSVVLAN:{open:async options=>{window.requested=options;}}}};
   PKMSVVWifiUI.join('royale');
  });
  await guest.fill('.pkmsvv-wifi-panel textarea','12345');
  await guest.press('.pkmsvv-wifi-panel textarea','Enter');
  assert.equal(await guest.evaluate(()=>window.requested),null);
  await guest.fill('.pkmsvv-wifi-panel textarea','654321');
  await guest.press('.pkmsvv-wifi-panel textarea','Enter');
  await guest.waitForFunction(()=>window.requested);
  assert.deepEqual(await guest.evaluate(()=>window.requested),{role:'join',mode:'royale',code:'654321'});
  console.log('PASS keyboard code only, delayed desktop discovery and Android bridge contract (simulated)');
  assert.deepEqual(errors,[]);
 }finally{server.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
