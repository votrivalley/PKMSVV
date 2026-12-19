'use strict';
// No screenshots or game/asset artifacts: this is an ephemeral local QA
// render using source artwork. Only numeric/data evidence may be uploaded.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const manifest=require('../data/qa/roster-59-3ds-manifest.json');
const OUT=path.resolve('dist/roster59-qa');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No network service in roster QA');};});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVV_ROSTER_59_QA&&!!G.PKMSVVSignaturePlusQA,null,{timeout:45000});
  const inventory=await page.evaluate(()=>{
   const dex=G.DEX.map(m=>m.dex),missing=Array.from({length:1025},(_,i)=>i+1).filter(id=>!G.DEX_BY[id]||!G.SPRITE_META[id]?.a?.Idle||!G.SPRITE_META[id]?.a?.Walk);
   return {defined:dex.length,unique:new Set(dex).size,missing,marker:G.PKMSVV_ROSTER_59_QA,moveCount:Object.keys(G.Moves.BY_ID).length};
  });
  assert.equal(inventory.defined,1025);assert.equal(inventory.unique,1025);assert.deepEqual(inventory.missing,[]);assert.equal(inventory.moveCount,process.env.PKMSVV_V4_RELEASE==='1'?365:process.env.PKMSVV_DECEMBER_MOVES_QA==='1'?281:176);
  assert.deepEqual(inventory.marker.ids,manifest.packs.map(p=>p.mon.dex));
  const report=[];
  for(const pack of manifest.packs){
   const row=await page.evaluate(async pack=>{
    const d=pack.mon.dex,mon=G.DEX_BY[d],m=G.SPRITE_META[d],a=G.Sprites;
    if(!mon||G.getPokemon(d)!==mon||G.DEX.filter(p=>p.dex===d).length!==1)throw Error('Incorrect national identity '+d);
    for(const [key,value] of Object.entries(pack.mon))if(JSON.stringify(mon[key])!==JSON.stringify(value))throw Error('Imported stat changed '+d+'/'+key);
    const upgrade=d===1008&&G.PKMSVVRaidGen9Art;
    const expectedMeta=upgrade?upgrade.metadata[d]:pack.sprite;
    if(upgrade&&(upgrade.miraidon!=='Low Power'||upgrade.pin!=='aea4a61e9e0ab43127f6fe158c55b04903efc2ec'))throw Error('Wrong Gen9 art pin');
    if(JSON.stringify(m)!==JSON.stringify(expectedMeta))throw Error('Imported metadata changed '+d);
    if(upgrade){
     const dims={Idle:[72,64,14],Walk:[72,56,4],Attack:[80,80,11],Charge:[64,56,10],Shoot:[72,64,13],Hurt:[56,64,2],Faint:[72,48,4]};
     for(const [action,[w,h,n]] of Object.entries(dims))if(m.a[action]?.w!==w||m.a[action]?.h!==h||m.a[action]?.n!==n||m.a[action]?.r!==8)throw Error('Wrong Low Power geometry '+action);
    }
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
    const ctx=canvas.getContext('2d'),draw=ctx.drawImage.bind(ctx);let paints=0;
    ctx.imageSmoothingEnabled=false;
    let activeSheet=null,geometry=null,direction=-1;
    ctx.drawImage=function(img,sx,sy,w,h,...args){
     if(img!==activeSheet.img||sy!==direction*geometry.h||w!==geometry.w||h!==geometry.h)throw Error('Wrong native sheet/frame '+d);
     paints++;return draw(img,sx,sy,w,h,...args);
    };
    let sheets=0,actors=0;
    for(const shiny of [false,true]){
     await a.preload([d],10000,shiny);
     const actor=new G.Player(mon,{},shiny);
     if(actor.dex!==d||actor.mon!==mon||actor.shiny!==shiny||!Number.isFinite(actor.maxHp)||actor.maxHp<=0||!Number.isFinite(actor.r))throw Error('Cannot construct native player '+d);
     actors++;
     for(const action of upgrade?['Idle','Walk','Attack','Charge','Shoot','Hurt','Faint']:['Idle','Walk','Attack','Hurt','Faint']){
      const g=a.animMeta(d,action,shiny),s=a.sheet(d,action,shiny);
      const expected=(shiny?expectedMeta.sa?.[action]:null)||expectedMeta.a[action];
      if(!s.ready||s.failed||s.img.naturalWidth!==g.w*g.n||s.img.naturalHeight!==g.h*g.r||JSON.stringify(g)!==JSON.stringify(expected))throw Error('Native sprite unavailable '+d+'/'+shiny+'/'+action);
      if(!s.src.endsWith('/'+d+'/'+(shiny?'s/':'')+action+'.png'))throw Error('Wrong sprite URL '+s.src);
      activeSheet=s;geometry=g;sheets++;
      // Every direction goes through the genuine Animator.draw, not a fake
      // thumbnail or direct drawImage substitute.
      actor.anim.cur=action;actor.anim.frame=0;
      for(let i=0;i<8;i++){direction=i;actor.anim.dir=i;ctx.clearRect(0,0,512,512);actor.anim.draw(ctx,256,300);}
     }
     if(!upgrade&&(a.sheet(d,'Shoot',shiny)!==a.sheet(d,'Idle',shiny)||a.sheet(d,'Charge',shiny)!==a.sheet(d,'Idle',shiny)))throw Error('Optional native fallback changed '+d);
    }
    return {dex:d,name:mon.name,actors,sheets,paints};
   },pack);
   assert.equal(row.actors,2);const count=pack.mon.dex===1008&&await page.evaluate(()=>!!G.PKMSVVRaidGen9Art)?14:10;assert.equal(row.sheets,count);assert.equal(row.paints,count*8);
   report.push(row);
  }
  assert.deepEqual(errors,[]);
  const summary={inventory,actors:report.reduce((n,r)=>n+r.actors,0),sheets:report.reduce((n,r)=>n+r.sheets,0),directionPaints:report.reduce((n,r)=>n+r.paints,0),species:report};
  fs.writeFileSync(path.join(OUT,'native-roster-report.json'),JSON.stringify(summary,null,2));
  console.log('NATIONAL_ROSTER_1025_NATIVE_PASS='+JSON.stringify({...summary,species:undefined}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
