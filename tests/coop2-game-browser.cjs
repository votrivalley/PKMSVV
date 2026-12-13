'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {startServer}=require('../lan-server/server.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||undefined});
 const server=await startServer({root:require('node:path').resolve('dist/lan'),host:'127.0.0.1',port:0}),url='http://127.0.0.1:'+server.port+'/game/?pkmsvvWifi=1&pkmsvvPair=2';
 try{
  for(const [mode,size] of [['coop',4],['royale',10],['eggrush',4],['berry',4],['berryeasy',4],['fossil_lab',4],['arena',2],['champion',2]]){
   const pages=[],errors=[];
   try{
    for(const viewport of [{width:720,height:720},{width:844,height:390}]){
     const p=await browser.newPage({viewport});pages.push(p);
     p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
     await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
     if(mode==='coop'&&pages.length===2)continue; // clean profile follows the invitation
     await p.goto(url,{waitUntil:'domcontentloaded'});
     await p.waitForFunction(()=>window.G?.DB?.save&&G.SimplePair);
     await p.evaluate(()=>{
      Object.assign(G.DB.save,{partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true});
      G.DB.save.owned={...G.DB.save.owned,25:{at:1},4:{at:1}};
      G.MenuUI.open();
     });
    }
    const [host,guest]=pages;
    const duel=mode==='arena'||mode==='champion';
    if(duel)for(const p of pages)await p.evaluate(()=>{
     Object.assign(G.DB.save,{pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true});
     G.Flow.goMenu();
     setInterval(()=>document.querySelector('.pkmsvv-berry-overlay button[data-back]')?.click(),150);
    });
    await host.evaluate(async mode=>{await G.Social.createRoom(mode);G.LobbyUI.open();},mode);
    await host.waitForFunction(()=>G.SimplePair.code);
    const code=await host.evaluate(()=>G.SimplePair.code);
    assert.equal(await host.isVisible('#invite-qr'),false);
    assert.equal(await host.isVisible('#pkmsvv-lan-copy-invite'),false);
    if(mode==='coop'){
     await guest.goto(url+'&pkmsvvMode=coop&pkmsvvRole=join#c2='+code,{waitUntil:'domcontentloaded'});
    }else{
     await guest.evaluate(mode=>PKMSVVWifiUI.join(mode),mode);
     await guest.fill('.pkmsvv-wifi-panel textarea',code);
     await guest.press('.pkmsvv-wifi-panel textarea','Enter');
    }
    await guest.waitForSelector('#coop2-ready',{timeout:10000});
    if(mode==='coop'){
     await host.selectOption('#coop2-pick','4');
     await host.waitForFunction(()=>G.Social.room.members.find(m=>m.uid===G.LanBus.uid).dex===4);
    }
    await host.evaluate(async size=>{for(let i=2;i<size;i++)await G.LanBus.request('addBot');},size);
    assert(await host.isDisabled('#lobby-start'));
    await guest.click('#coop2-ready');
    await host.click('#lobby-start',{timeout:8000});
    if(duel){
     await Promise.all(pages.map(p=>p.click('#pkmsvv-arena-pvp-pick-confirm',{timeout:9500})));
     await Promise.all(pages.map(p=>p.waitForFunction(()=>G.PKMSVVArenaPvp.stage==='fight',null,{timeout:17000})));
     for(const p of pages)assert.deepEqual(await p.evaluate(()=>[G.PKMSVVArenaPvp.matchType,Object.keys(G.PKMSVVArenaPvp.health).length]),[mode,2]);
     assert.deepEqual(errors,[]);console.log('PASS PvP pick and combat',mode);continue;
    }
    for(const p of pages)await p.waitForFunction(()=>G.Game.state==='playing',null,{timeout:12000});
    for(const p of pages)await p.evaluate(()=>document.querySelector('.pkmsvv-berry-overlay button[data-back]')?.click());
    for(const p of pages)await p.waitForFunction(()=>G.Game.st.time>0);
    if(mode==='coop'){
     assert.deepEqual(await host.evaluate(()=>[G.Game.player.mon.dex,G.DB.save.partner]),[4,25]);
     assert.deepEqual(await guest.evaluate(()=>[G.Game.player.mon.dex,G.DB.save.partner]),[25,null]);
    }
    for(let i=0;i<20;i++){
     for(const p of pages)await p.evaluate(()=>{if(G.Game.state==='levelup')G.RunUI.pick(0);if(G.Game.player)G.Game.player.invuln=1000;});
     await host.waitForTimeout(250);
    }
    const h=await host.evaluate(()=>({uid:G.Game.player.uid,x:G.Game.player.x,y:G.Game.player.y}));
    await guest.waitForFunction(h=>{const m=G.Coop.mate(h.uid);return m&&Math.hypot(m.pl.x-h.x,m.pl.y-h.y)<10;},h);
    assert.equal(await host.evaluate(()=>G.Coop.players().length),size);
    for(const p of pages)assert(await p.evaluate(()=>G.Game.st.time>0));
    assert.deepEqual(errors,[]);
    console.log('PASS game',mode,size,'including AI',size-2);
   }catch(e){
    for(const p of pages)console.error(await p.evaluate(()=>[window.G?.Game?.state,window.G?.Social?.room?.members.length,document.querySelector('#lobby-start')?.disabled,document.querySelector('.pkmsvv-wifi-panel [role=status]')?.textContent,document.body.innerText.slice(-230)]));
    throw e;
   }finally{for(const p of pages)await p.close();}
  }
 }finally{await server.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
