'use strict';
// Actual detached native actors, actual type/defense and melee hit pipeline.
// No rewards, no ownership, no live form spawn, no screenshot or source art export.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const out=path.resolve('dist/roster59-qa');fs.mkdirSync(out,{recursive:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalActorsQA,null,{timeout:45000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
   window.__regionalKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game.player)G.Game.player.invuln=2000;
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
  const report=await page.evaluate(()=>{
   clearInterval(window.__regionalKeep);
   // The constructor is tested inside Kanto's real active Gen filter first.
   // The full 112-variant detached combat matrix is NOT a Kanto spawn pool.
   const api=G.PKMSVVRegionalActorsQA,forms=G.PKMSVV_REGIONAL_FORMS_QA.forms;
   const raticate=forms.find(f=>f.baseDex===20);
   const probe=api.createEnemy({baseDex:raticate.baseDex,formId:raticate.id,shiny:false},{hp:100,spd:0,dmg:1,xp:0,behavior:'chase'},0,0,{hp:1,spd:1,dmg:1});
   if(probe.dex!==raticate.id||G.PKMSVVQuickRegion.selectedRegion!==0)throw Error('Native constructor intercepted by Gen filter');
   G.PKMSVVQuickRegion.endRun();
   const before=JSON.stringify(G.DB.save),live=G.Game.player,rows=[];
   const originalRandom=Math.random;Math.random=()=>0.99;
   const ok=(x,msg)=>{if(!x)throw Error(msg);};
   const clear=()=>{G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();};
   try{
    let spot;
    for(let y=-600;y<600&&!spot;y+=48)for(let x=-600;x<600&&!spot;x+=48)
     if(G.World.isFree(x,y,120)&&G.World.isFree(x+24,y,24)&&G.World.propsInCircle(x,y,100).length===0){spot={x,y};break;}
    ok(spot,'No free native combat fixture');
    for(const f of forms)for(const shiny of f.shiny?[false,true]:[false]){
     clear();
     const identity={baseDex:f.baseDex,formId:f.id,shiny},p=api.createPlayer(identity);
     const e=api.createEnemy(identity,{hp:10000,spd:0,dmg:1,xp:0,behavior:'chase'},spot.x+24,spot.y,{hp:1,spd:1,dmg:1});
     for(const actor of [p,e]){
      ok(actor.dex===f.id&&actor.anim.dex===f.id&&actor.shiny===shiny&&actor.anim.shiny===shiny&&JSON.stringify(actor.regionalIdentity)===JSON.stringify(identity),'Native identity '+f.id+'/'+shiny);
      ok(actor.mon!==f.mon&&JSON.stringify(actor.mon)===JSON.stringify(f.mon),'Native form stats '+f.id);
      ok(Number.isFinite(actor.maxHp)&&actor.maxHp>0&&Number.isFinite(actor.r)&&actor.r>0,'Native geometry '+f.id);
     }
     ok(JSON.stringify(e.types)===JSON.stringify(f.mon.types)&&e.atkType===f.mon.types[0]&&e.cat===G.Stats.sideOf(f.mon),'Enemy form type '+f.id);
     ok(e.def.dex===f.id&&e.r===G.Sprites.bodyRadius(f.id,e.scale)&&e.bodyH===G.Sprites.bodyHeight(f.id,e.scale)&&e.flying===G.Sprites.hovers(f.id),'Enemy form geometry '+f.id);
     ok(e.maxHp===10000*(shiny?2:1),'Native shiny HP applied exactly once '+f.id+'/'+shiny);
     ok(p.baseAtk===f.mon.atk&&p.baseSpd===f.mon.spd,'Player form stat '+f.id);
     const ability=api.defaultAbility(f);
     ok((p.abilId||'')===ability,'Wrong form-specific native ability '+f.id);
     // Keep base-defense and ability tests distinct. A second fresh native
     // actor isolates the exact same mon without AbilityFX; no save mutation.
     const neutral=new G.Player({...f.mon,types:f.mon.types.slice()}, {}, shiny);
     neutral.invuln=0;
     const baseHp=neutral.hp;
     const hitType='fire',expected=Math.max(1,8*G.Stats.taken(f.mon,'special')*G.Types.mult(hitType,f.mon.types)*G.Weather.mult(hitType)*(1-neutral.reduction));
     neutral.hurt(8,hitType,false,'special');
     ok(Math.abs((baseHp-neutral.hp)-expected)<1e-6&&!neutral.dead,'Native base type/defense damage '+f.id+' actual='+(baseHp-neutral.hp)+' expected='+expected);
     p.x=spot.x;p.y=spot.y;p.aim=0;p.critChance=0;p.invuln=0;
     const playerHp=p.hp;p.hurt(8,hitType,false,'special');
     ok(Number.isFinite(p.hp)&&p.hp<=playerHp&&!p.dead,'Invalid ability-adjusted damage '+f.id);
     if(!ability)ok(Math.abs(playerHp-p.hp-expected)<1e-6,'Unexpected ability-less damage '+f.id);
     if(f.slug==='voltorb-hisui'&&ability==='soundproof')ok(Math.abs((playerHp-p.hp)-expected*.9)<1e-6,'Soundproof damage regression');
     // Controlled QA move, not an approved learnset. Do not demand positive
     // damage from a Normal attack against a potentially immune Ghost form.
     const id=['tackle','vine-whip','shadow-claw'].find(id=>{
      const d=G.Moves.BY_ID[id];return d?.kind==='melee'&&G.Types.mult(d.type,e.types)>0;
     });
     ok(id,'No legal nonimmune native QA melee '+f.id);
     const m=G.Moves.instance(id,1);m.t=0;p.moves=[m];p.slots=[[m]];p.active=0;p.target=e;
     G.EnemyMgr.add(e);G.EnemyMgr.rebuildGrid();
     const enemyHp=e.hp;G.Combat.tick(0.05,p,G.Game.st.time);
     ok(e.hp<enemyHp&&!e.dead&&p.dmgDealt>0&&m.dealt>0,'Native nonlethal cast '+f.id);
     ok(!G.DEX_BY[f.id]&&!G.getPokemon(f.id),'Regional visual key leaked into national Dex');
     rows.push({...identity,ability,move:id,received:playerHp-p.hp,baseReceived:baseHp-neutral.hp,inflicted:enemyHp-e.hp});
    }
    ok(G.Game.player===live&&G.DEX.length===1025&&JSON.stringify(G.DB.save)===before,'Detached QA changed live actor or save');
    return {forms:forms.length,variants:rows.length,players:rows.length,enemies:rows.length,receivedHits:rows.length,nativeCasts:rows.length,national:1025,constructorWithGenFilter:true,saveUnchanged:true,rows};
   }finally{clear();Math.random=originalRandom;}
  });
  assert.equal(report.forms,57);assert.equal(report.variants,112);assert.equal(report.nativeCasts,112);assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'regional-native-actors-report.json'),JSON.stringify(report,null,2));
  console.log('REGIONAL_NATIVE_ACTORS_PASS='+JSON.stringify({...report,rows:undefined}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
