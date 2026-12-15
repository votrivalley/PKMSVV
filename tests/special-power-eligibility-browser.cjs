'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{localStorage.setItem('ps.lang','vi');window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save&&G.PKMSVVSpecialPowerQA?.powerStatus&&G.PKMSVVMegaPhase3,null,{timeout:45000});
  const audit=await page.evaluate(()=>{
   const api=G.PKMSVVSpecialPowerQA,mega=G.PKMSVVMegaPhase3,s=G.DB.save;
   Object.assign(s,{partner:12,partnerShiny:false,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvPowerItems:{dynamax:true,'zmove:bug':true,'terastal:fire':true},pkmsvvPowerLoadout:{12:'mega',25:'mega'}});
   s.owned={...s.owned,12:{at:1},25:{at:1},6:{at:1},1:{at:1}};
   s.megaStones={...s.megaStones,charizarditex:1};s.megaForms={...s.megaForms,charizardmegax:true};s.pkmsvvPowerItems['gigantamax:12']=true;
   if(G.PKMSVVBox?.validBox?.(s)){
    for(const it of G.PKMSVVBox.listLegacy(s))if(!s.pkmsvvBox.some(x=>x.dex===it.dex&&x.shiny===it.shiny))s.pkmsvvBox.push(it);
    s.pkmsvvSelectedInstanceId=s.pkmsvvBox.find(x=>x.dex===12&&!x.shiny)?.id;
   }
   if(G.DB.commit(true)!==true)throw Error('Fixture save');
   G.Flow.goMenu();
   const catalog=G.PKMSVV_MEGA_CATALOG,all=Object.keys(G.DEX_BY).map(Number).filter(d=>d>=1&&d<=1025);
   let violations=[],checks=0;
   for(const dex of all)for(const shiny of [false,true]){
    checks++;const ms=api.powerStatus(s,'mega',dex,shiny),gs=api.powerStatus(s,'gigantamax',dex,shiny),forms=catalog.filter(f=>f.dex===dex);
    if(!forms.length&&ms!=='incompatible'||ms==='ready'&&!forms.some(f=>mega.publicCombatSupported(f,shiny)&&mega.isUnlocked(f,s))||!Object.hasOwn(api.GMAX,dex)&&gs!=='incompatible'||gs==='ready'&&!api.gmaxArt(dex,shiny))violations.push({dex,shiny,ms,gs});
   }
   if(!api.open({fromBox:true,dex:12,shiny:false}))throw Error('Butterfree loadout absent');
   const button=document.querySelector('[data-power-equip="mega"]');
   return {species:all.length,checks,violations,butterfree:{status:button.dataset.powerStatus,disabled:button.disabled,text:button.textContent,selected:api.selected(s,12)},pikachu:api.selected(s,25),charizard:api.powerStatus(s,'mega',6,false),gmaxButterfree:api.powerStatus(s,'gigantamax',12,false)};
  });
  assert.equal(audit.species,1025);assert.equal(audit.checks,2050);assert.deepEqual(audit.violations,[]);
  assert.equal(audit.butterfree.status,'incompatible');assert.equal(audit.butterfree.disabled,true);assert.match(audit.butterfree.text,/Không có dạng Mega/);assert.equal(audit.butterfree.selected,null);assert.equal(audit.pikachu,null);assert.equal(audit.charizard,'ready');
  await page.locator('[data-power-equip="dynamax"]').click();await page.waitForFunction(()=>G.PKMSVVSpecialPowerQA.selected(G.DB.save,12)==='dynamax');
  const result=await page.evaluate(()=>({selected:G.PKMSVVSpecialPowerQA.selected(G.DB.save,12),megaDisabled:document.querySelector('[data-power-equip="mega"]').disabled,megaText:document.querySelector('[data-power-equip="mega"]').textContent}));
  assert.equal(result.selected,'dynamax');assert.equal(result.megaDisabled,true);assert.deepEqual(errors,[]);
  const out=path.resolve('dist/dynamax-hud-qa');fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'butterfree-power-eligibility.png')});fs.writeFileSync(path.join(out,'power-eligibility.json'),JSON.stringify({audit,result},null,2));
  console.log('POWER_ELIGIBILITY_CATALOG_PASS='+JSON.stringify({audit,result}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
