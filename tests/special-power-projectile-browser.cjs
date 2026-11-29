'use strict';
// Actual compiled move casting + native projectile update and collision.
// All tests use disposable local saves and real fixed target species.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const report=[];
  for(const power of ['dynamax','terastal']){
   const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA?.projectileMultiplier,null,{timeout:40000});
    await page.evaluate(power=>{
     const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,
      pkmsvvPowerItems:{dynamax:true,'terastal:electric':true},pkmsvvPowerLoadout:{25:power},pkmsvvPowerTypes:{25:{terastal:'electric'}}});
     s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
     window.__powerKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
    },power);
    await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
    const rows=await page.evaluate(power=>{
     clearInterval(window.__powerKeep);
     const p=G.Game.player,api=G.PKMSVVSpecialPowerQA,random=Math.random;
     Math.random=()=>.5;const dt=1/60;
     function clear(){G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);}
     let spot;for(let y=-480;y<=480&&!spot;y+=40)for(let x=-480;x<=480;x+=40)
      if(G.World.isFree(x,y,120)&&G.World.isFree(x+90,y,20)&&!G.World.isLiquid(x,y)&&!G.World.isLiquid(x+90,y)){spot={x,y};break;}
     if(!spot)throw Error('No projectile lifecycle sample spot');
     if(api.state(p)?.id!==power)throw Error('Wrong actual equipped power '+api.state(p)?.id);
     function target(x,y){
      const d={dex:19,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
      const e=new G.Enemy(d,x,y,{hp:1,spd:1,dmg:1},false);
      e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;
      if(e.dex!==19||e.mon?.dex!==19)throw Error('Target remapped');
      return e;
     }
     function sample(id,castActive,hitActive){
      clear();api.stop(p);api.tick(p,100);
      p.x=spot.x;p.y=spot.y;p.dead=false;p.hp=p.maxHp;p.invuln=2000;p.baseAtk=1.3;p.atkMul=1;p.cdMul=1;p.critChance=0;
      p.item=null;p.power=null;p.manualAim=false;p.aim=0;p.moveAngle=0;p._megaEnergy=100;
      for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
      if(castActive&&!api.activate(p))throw Error('Native activation before cast failed');
      const m=G.Moves.instance(id,1);p.moves=[m];p.slots=[[m]];p.active=0;
      const primary=target(p.x+85,p.y),secondary=target(p.x+85,p.y+48);
      const start=primary.hp,other=secondary.hp;
      p.target=primary;G.Camera.follow(p.x,p.y,dt);G.EnemyMgr.rebuildGrid();
      G.Combat.tick(dt,p,0);
      const q=G.Projectiles.all().find(s=>s.owner===p&&s.src===m&&!s.orb);
      if(!q)throw Error('No native launched shot '+id);
      const launch=q.pkmsvvPowerLaunchFactor,raw=q.dmg,initial=[q.x,q.y];
      if(!castActive&&hitActive&&!api.activate(p))throw Error('Native activation while shot flying failed');
      if(castActive&&!hitActive)api.tick(p,power==='dynamax'?12:30);
      const factor=api.projectileMultiplier(p,q),atHit=p._pkmsvvSpecialPowerActive||null;
      for(let i=0;i<Math.ceil(q.life/dt)&&primary.hp===start;i++){
       G.Projectiles.update(dt,p,G.EnemyMgr.all());G.Combat.resolve(dt,p,(i+1)*dt);G.Combat.updateFields(dt);
      }
      return {power,id,castActive,hitActive,launch,raw,factor,atHit,initial,end:[q.x,q.y],damage:start-primary.hp,splash:other-secondary.hp};
     }
     try{
      const rows=[];for(const id of ['thunder-shock','ember'])for(const [cast,hit] of [[false,false],[false,true],[true,true],[true,false]])rows.push(sample(id,cast,hit));
      clear();api.stop(p);return rows;
     }finally{Math.random=random;}
    },power);
    report.push(...rows);fs.writeFileSync(path.join(out,'special-power-projectile-lifecycle.json'),JSON.stringify(report,null,2));
    console.log('POWER_PROJECTILE_NATIVE_ROWS='+JSON.stringify(rows));
    assert.deepEqual(errors,[]);
    for(const r of rows){
     const base=rows.find(b=>b.id===r.id&&!b.castActive&&!b.hitActive);
     const expected=power==='dynamax'?(r.hitActive?1.4:1):r.id==='thunder-shock'&&r.hitActive?1.8:1;
     const launch=power==='dynamax'&&r.castActive?1.4:1;
     assert.equal(r.launch,launch,'Missing exact native snapshot');
     assert.ok(Math.abs(r.raw/base.raw-launch)<1e-8,'Launch ATK applied incorrectly');
     assert.ok(Math.abs(r.factor*launch-expected)<1e-8,'Impact factor applied twice or lost');
     assert.equal(!!r.atHit,r.hitActive);
     assert.ok(r.damage>0&&Math.abs(r.damage-base.damage*expected)<=Math.max(2,base.damage*.07),'Actual HP loss mismatch '+JSON.stringify({r,base,expected}));
     if(power==='dynamax'&&r.hitActive)assert.ok(r.splash>0&&Math.abs(r.splash-r.damage*.4)<=Math.max(2,r.damage*.12),'Actual splash mismatch '+JSON.stringify(r));
     else assert.equal(r.splash,0,'Unexpected splash '+JSON.stringify(r));
    }
   }finally{await context.close();}
  }
  assert.equal(report.length,16);console.log('NATIVE_POWER_PROJECTILE_LIFECYCLE_PASS');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
