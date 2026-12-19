'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({towerPilot:true,root:path.resolve(process.env.ALPHA||'dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const errors=[],size=Number(process.env.TEAM||4);
  const pages=await Promise.all(Array.from({length:size},async(_,index)=>{
   const p=await browser.newPage({viewport:{width:900,height:800},serviceWorkers:'block'});
   p.setDefaultTimeout(15000);
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
   p.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('resource'))console.error(msg.text().slice(0,250));});
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
   await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'load',timeout:90000});
   await p.waitForFunction(()=>G.DB?.save&&G.V4Tower);
   await p.waitForTimeout(1200);
   await p.evaluate(i=>{
    const s=G.DB.save;
    Object.assign(s,{starter:25,partner:25,partnerShiny:false,owned:{25:{at:1}},pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,name:'Test'+i});
    G.UI.hideAll();G.Flow.goMenu();G.V4Tower.sync();
   },index);
   await p.evaluate(()=>window.PKMSVVCoop.open());
   assert.equal(await p.locator('#pkmsvv-coop-modes [data-mode=tower]').count(),0);
   await p.click('#pkmsvv-coop-close');
   await p.evaluate(()=>{const clear=()=>({schema:1,highest:50,claimed:[10,20,30,40,50]});G.DB.save.pkmsvvV4Tower={...clear(),hard:clear(),met:true};});
   for(const id of ['v4-tower','tower-mode-2','tower-team'])await p.click('#'+id);
   assert.deepEqual(await p.locator('#pkmsvv-coop-modes [data-mode]').evaluateAll(nodes=>nodes.map(n=>n.dataset.mode)),['tower']);
   const span=await p.locator('#pkmsvv-coop-modes .tower').evaluate(b=>b.getBoundingClientRect().width/b.parentElement.getBoundingClientRect().width);
   assert.ok(span>0.98&&span<=1.01,'Tower must fill the selector width');
   await p.click('#pkmsvv-coop-close');
   await p.evaluate(()=>window.PKMSVVCoop.open());
   assert.equal(await p.locator('#pkmsvv-coop-modes [data-mode=tower]').count(),0);
   await p.click('#pkmsvv-coop-close');
   await p.evaluate(()=>window.PKMSVVCoop.open('tower'));
   return p;
  }));
  const [host,...guests]=pages;
  await host.click('#pkmsvv-coop-actions [data-role=host]');
  const code=await host.innerText('#tower-id');
  assert.match(code,/^\d{6}$/);
  for(const g of guests){
   await g.click('#pkmsvv-coop-actions [data-role=join]');await g.fill('#tower-code',code);await g.click('#tower-join');await g.waitForSelector('#tower-ready');
   assert.ok(await host.isDisabled('#tower-launch'));
   await g.click('#tower-ready');
  }
  await host.click('#tower-launch');
  console.log('room locked',size);
  await Promise.all(pages.map(p=>p.waitForFunction(()=>G.Coop.active&&G.V4Tower.map&&G.EnemyMgr.all().length===35)));
  if(process.env.SPEED41==='1'){
   const rates=()=>Promise.all(pages.map(p=>p.evaluate(()=>G.Game.battleSpeedMultiplier)));
   const change=p=>p.click('#pkmsvv-speed-button');
   const accept=async p=>p.click('.pkm41-dialog button:first-of-type');
   const waitRate=k=>Promise.all(pages.map(p=>p.waitForFunction(k=>G.Game.battleSpeedMultiplier===k,k)));
   await change(host);
   await guests[0].waitForSelector('.pkm41-dialog');
   assert.ok((await rates()).every(k=>k===1));
   for(const guest of guests)await accept(guest);
   await waitRate(1.5);
   await change(guests[0]);await accept(host);
   for(const guest of guests.slice(1))await accept(guest);
   await waitRate(2);await change(host);await waitRate(1);
   for(let i=0;i<3;i++){
    await change(host);await guests[0].click('.pkm41-dialog button:last-child');
    await host.waitForTimeout(200);
   }
   await change(host);await guests[0].waitForTimeout(350);
   assert.equal(await guests[0].locator('.pkm41-dialog').count(),0);
   assert.ok((await rates()).every(k=>k===1));assert.deepEqual(errors,[]);
   console.log('Speed consensus and refusal limit OK');return;
  }
  const snapshots=()=>Promise.all(pages.map(p=>p.evaluate(()=>[G.Coop.players().length,G.V4Tower.map.x,G.V4Tower.map.y,G.EnemyMgr.all()[0]?.maxHp,!!G.DB.save.pkmsvvV4Tower.nextEntry])));
  const states=await snapshots();console.log(states);
  for(const st of states){assert.equal(st[0],size);assert.deepEqual(st,states[0]);assert.equal(st[4],true);}
  await host.evaluate(()=>{G.Game.player.kills+=35;G.EnemyMgr.clear();});
  await guests[0].waitForFunction(()=>G.V4Tower.exitOpen);
  await guests[0].evaluate(()=>{const m=G.V4Tower.map;Object.assign(G.Game.player,{x:m.x,y:m.y});});
  await Promise.all(pages.map(p=>p.waitForFunction(()=>G.DB.save.pkmsvvV4Tower.adversity?.highest===1)));
  if(process.env.SUMMIT==='1'){
   const initial=await Promise.all(pages.map(p=>p.evaluate(()=>[G.DB.save.tickets?.t1||0,G.DB.save.tickets?.t10||0])));
   for(let n=2;n<=50;n++){
    await host.evaluate(n=>{
     const t=G.V4Tower,p=G.Game.player,f=G.PKMSVVTowerRules.floor(n);
     t.update(.01,p);
     if(f.kind==='kills'){p.kills+=f.goal;G.EnemyMgr.clear();t.update(.01,p);}
     else if(f.kind==='survival')t.update(f.goal,p);
     else for(let j=0;j<f.goal;j++){
      const e=G.EnemyMgr.all().find(e=>e.boss&&!e.dead);
      if(!e?.towerShadow||n===50&&!e.name.includes('Rayquaza'))throw Error('Missing Shadow '+n);
      e.hp=0;e.dead=true;t.update(.01,p);
     }
     if(!t.exitOpen)throw Error('Locked floor '+n);
     p.x=t.map.x;p.y=t.map.y;t.update(.01,p);
    },n);
    await Promise.all(pages.map(p=>p.waitForFunction(n=>G.DB.save.pkmsvvV4Tower.adversity?.highest===n,n)));
    if(n%10===0)console.log('reached',n);
   }
   for(const [i,p] of pages.entries()){
    await p.reload();await p.waitForFunction(()=>G.DB?.save);
    const result=await p.evaluate(()=>{const s=G.DB.save,r=s.pkmsvvV4Tower;return [r.adversity.highest,r.adversity.claimed,r.points,s.tickets.t1,s.tickets.t10];});
    assert.deepEqual(result,[50,[10,20,30,40,50],245,initial[i][0]+16,initial[i][1]+2]);
   }
   assert.deepEqual(errors,[]);console.log('Scripted 50 floors, rewards and reload OK');return;
  }
  const guest=guests[0];
  const before=await guest.evaluate(()=>[G.Net.uid,G.DB.save.pkmsvvV4Tower.nextEntry]);
  await guest.evaluate(()=>G.V4TowerBus.disconnect());
  await guest.waitForFunction(()=>!G.V4TowerParty.waiting&&G.V4TowerBus.connected&&G.Coop.active);
  await host.waitForFunction(n=>G.Coop.players().length===n,size);
  assert.deepEqual(await guest.evaluate(()=>[G.Net.uid,G.DB.save.pkmsvvV4Tower.nextEntry]),before);
  await host.evaluate(()=>G.V4TowerBus.disconnect());
  await guest.waitForFunction(()=>G.Coop.isHost);
  await host.waitForFunction(()=>G.Coop.active&&!G.Coop.isHost&&!G.V4TowerParty.waiting);
  await guest.waitForFunction(n=>G.Coop.players().length===n,size);
  const kit=await guest.evaluate(()=>{
   const p=G.Game.player;p.addMove('thunderbolt');
   return p.moves.map(m=>[m.id,m.lvl]);
  });
  await guest.reload();
  await host.waitForFunction(n=>G.Coop.players().length===n-1&&G.V4Tower.active,size);
  await guest.waitForFunction(()=>G.DB?.save&&G.V4Tower);
  await guest.evaluate(()=>{G.UI.hideAll();G.Flow.goMenu();G.V4Tower.sync();});
  await guest.click('#v4-tower');await guest.click('#tower-rejoin');
  await guest.waitForFunction(()=>G.Coop.active&&G.V4Tower.number===2&&!G.V4TowerParty.waiting);
  assert.deepEqual(await guest.evaluate(()=>[G.Net.uid,G.DB.save.pkmsvvV4Tower.nextEntry]),before);
  await host.waitForFunction(n=>G.Coop.players().length===n,size);
  assert.deepEqual(await guest.evaluate(()=>G.Game.player.moves.map(m=>[m.id,m.lvl])),kit);
  await guest.close();
  await host.waitForFunction(n=>G.Coop.players().length===n-1&&G.V4Tower.active,size);
  await host.reload();await host.waitForFunction(()=>G.DB?.save);
  assert.equal(await host.evaluate(()=>G.DB.save.pkmsvvV4Tower.adversity?.highest),1);
  assert.deepEqual(errors,[]);console.log('Tower LAN, scripted exit, disconnect, reload OK');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
