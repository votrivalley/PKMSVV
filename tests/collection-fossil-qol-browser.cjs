'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const out=path.resolve('dist/collection-fossil-qol-qa');fs.mkdirSync(out,{recursive:true});
 const reports=[];
 try{
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:720,height:720}]){
  const context=await browser.newContext({viewport,hasTouch:viewport.width<1000,serviceWorkers:'block'});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVBoxHubUI&&G.PKMSVVWiki&&G.PKMSVVFossils,null,{timeout:45000});
  const report=await p.evaluate(()=>{
   const ok=(x,m)=>{if(!x)throw Error(m);};
   const s=G.DB.save,ui=G.PKMSVVBoxHubUI;
   const set=(id,value)=>{const el=document.getElementById(id);el.value=String(value);el.dispatchEvent(new Event('change',{bubbles:true}));};
   const click=id=>document.getElementById(id).click();
   const firstDex=()=>Number(document.querySelector('#pkmbx-grid .pkmbx-hub-slot')?.dataset.dex);
   const snapshot=()=>JSON.stringify([s.owned,s.shiny,s.pkmsvvBox,s.pkmsvvTeam6,s.pkmsvvSelectedInstanceId,s.partner,s.coins,s.tickets,s.pkmsvvFossils]);
   Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   s.owned=Object.fromEntries([...Array.from({length:40},(_,i)=>i+1),133].map(d=>[d,{at:1000+d}]));
   s.shiny={};s.pkmsvvLegacyFavoriteOverrides=Object.fromEntries(Object.keys(s.owned).map(id=>[id,Number(id)===25]));
   for(const k of ['pkmsvvBoxSchema','pkmsvvBox','pkmsvvSelectedInstanceId','pkmsvvTeam6','pkmsvvLegacyReady6'])delete s[k];
   G.PKMSVVBox.persistMigration();ok(G.PKMSVVBoxHub.valid(s),'Disposable collection migration');
   s.pkmsvvFossils={schemaVersion:1,inventory:{dome_fossil:1,fossilized_bird:1,fossilized_drake:1},discovered:{dome_fossil:true,fossilized_bird:true,fossilized_drake:true},restored:{}};
   s.pkmsvvCoopLab={...s.pkmsvvCoopLab,machineUnlocked:false};G.DB.commit(true);G.Flow.goMenu();
   ui.openBox();const before=snapshot();
   set('pkmbx-sort','favorite');ok(firstDex()===25,'Existing favorite must sort first');
   set('pkmbx-sort','new');ok(firstDex()===133,'Actual acquisition date ordering');
   set('pkmbx-box-gen',1);click('pkmbx-next');ok(document.getElementById('pkmbx-pagenum').textContent.trim()==='2 / 2','Expected second page');
   const grid=document.getElementById('pkmbx-grid');grid.scrollTop=grid.scrollHeight;const scroll=grid.scrollTop;
   const tile=document.querySelector('#pkmbx-grid .pkmbx-hub-slot');tile.click();const focus=ui.focusedId();
   ok(ui.screen()==='detail','Card must open full detail');
   ok(ui.backToList()&&Math.abs(grid.scrollTop-scroll)<=1,'Back lost list scroll');
   tile.click();ui.closeBox();ui.openBox();
   ok(document.getElementById('pkmbx-sort').value==='new'&&document.getElementById('pkmbx-box-gen').value==='1','Reopen lost filters');
   ok(document.getElementById('pkmbx-pagenum').textContent.trim()==='2 / 2'&&ui.focusedId()===focus,'Reopen lost page/focus');
   ok(Math.abs(document.getElementById('pkmbx-grid').scrollTop-scroll)<=1,'Reopen lost scroll');
   ui.cycleTab(1);ui.cycleTab(-1);
   ok(ui.focusedId()===focus&&document.getElementById('pkmbx-pagenum').textContent.trim()==='2 / 2','Tab switch lost page/focus');
   ok(snapshot()===before,'Read-only sort/filters changed ownership, team, selected fighter, wallet or fossils');
   click('pkmbx-reset-filters');ok(document.getElementById('pkmbx-sort').value==='dex'&&document.getElementById('pkmbx-box-gen').value==='0','Reset failed');
   set('pkmbx-sort','new');set('pkmbx-box-gen',1);ui.closeBox();
   const session=JSON.parse(localStorage.getItem('ps.session')||'null');
   if(typeof session==='string'&&session.length<=96){
    const prefs=JSON.parse(localStorage.getItem('pkmsvv.box-view.v1.'+encodeURIComponent(session))||'null');
    ok(prefs?.boxSort==='new'&&prefs.boxGen===1,'Profile preferences not persisted');
   }
   G.PKMSVVWiki.fossilRestoration();
   const rows=()=>[...document.querySelectorAll('.pkmsvv-fossil-row')];
   const dex=r=>Number(r.querySelector('[data-fossil-dex]').dataset.fossilDex);
   const locked=rows().filter(r=>r.dataset.fossilReady==='true');
   ok(rows().length===15&&locked.length===2&&locked.every(r=>r.querySelector('button').disabled),'Material-ready must never bypass machine lock');
   ok(rows().slice(0,2).map(dex).join(',')==='140,880','Material-ready recipes not sorted first');
   const fossilBefore=snapshot();
   set('pkmsvv-fossil-gen',8);ok(rows().length===4&&rows().every(r=>r.dataset.fossilGen==='8'),'Galar filter');
   set('pkmsvv-fossil-filter','ready');ok(rows().length===1&&dex(rows()[0])===880,'Ready filter');
   set('pkmsvv-fossil-filter','missing');
   ok(rows().length===3&&rows().every(r=>r.querySelector('.pkmsvv-fossil-source')?.textContent.includes('Galar')),'Missing materials location hint');
   const hidden=rows().find(r=>dex(r)===881);
   ok(hidden&&hidden.querySelector('[data-fossil-ingredients]').textContent.includes('???')&&!hidden.textContent.includes('Arctozolt'),'Unknown fossil must remain a mystery');
   ok(document.querySelector('.pkmsvv-fossil-list progress').max===25,'Global collection progress');
   ok(snapshot()===fossilBefore,'Fossil filters mutated save');
   G.PKMSVVWiki.close();s.pkmsvvCoopLab.machineUnlocked=true;G.PKMSVVWiki.fossilRestoration();
   set('pkmsvv-fossil-gen',8);set('pkmsvv-fossil-filter','ready');
   const button=document.querySelector('[data-fossil-dex="880"]');ok(button&&!button.disabled,'Unlocked recipe not available');
   button.click();
   ok(s.owned[880]&&s.pkmsvvFossils.restored[880]===true&&s.pkmsvvFossils.inventory.fossilized_bird===0&&s.pkmsvvFossils.inventory.fossilized_drake===0&&s.pkmsvvFossils.inventory.dome_fossil===1,'Existing native two-fragment recipe changed');
   ok(rows().length===0,'Ready filter failed to refresh after restoration');
   set('pkmsvv-fossil-filter','owned');ok(rows().length===1&&dex(rows()[0])===880&&rows()[0].dataset.fossilState==='restored','Owned filter failed');
   return {boxSort:true,filterMemory:true,focus,scroll,teamUnchanged:true,lockedReady:true,sourceHint:true,unknownPreserved:true,realRestoration:true,profileKey:typeof session==='string'};
  });
  await p.screenshot({path:path.join(out,'fossil-'+viewport.width+'.png')});
  assert.deepEqual(errors,[]);reports.push({...viewport,...report});await context.close();
 }
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(reports,null,2)+'\n');console.log('COLLECTION_FOSSIL_QOL_PASS='+JSON.stringify(reports));
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
