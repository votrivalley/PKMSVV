'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const regional=process.env.PKMSVV_REGIONAL_FORMS_QA==='1';
 const out=path.resolve(regional?'dist/roster59-qa':'dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const pages=[];
  for(const dex of [25,9]){
   const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();pages.push(page);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{
    window.__pkmsvvPippiGuideQABypass=true;
    window.__raidActivePad={connected:true,id:'Raid QA controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__raidActivePadEnabled?[window.__raidActivePad]:[]});
    const Native=window.WebSocket;
    window.WebSocket=class extends Native{
     constructor(...args){
      if(window.__raidOffline)throw Error('QA network unavailable');
      super(...args);if(String(args[0]).includes('/lan/ws'))window.__raidSocket=this;
     }
    };
   });
   await page.goto('http://127.0.0.1:'+server.port+'/game/?pkmsvvRaidLanQA=1',{waitUntil:'domcontentloaded',timeout:40000});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:40000});
   await page.evaluate(({dex,regional})=>{
    const s=G.DB.save;Object.assign(s,{partner:dex,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1},[dex]:{at:1}};
    if(!regional){s.pkmsvvChapter7Seen=true;s.pkmsvvPowerItems={...s.pkmsvvPowerItems,dynamax:true};s.pkmsvvPowerLoadout={...s.pkmsvvPowerLoadout,[dex]:'dynamax'};}
    if(!regional&&dex===9){
     s.pupg={...s.pupg,9:{start:1}};s.pstart={...s.pstart,9:'ice-beam'};
     s.ptm={...s.ptm,9:['ice-beam']};s.pnat={...s.pnat,9:['modest',1]};s.pabil={...s.pabil,9:[2,1]};
     if(G.startMoveOf(9)!=='ice-beam')throw Error('Selected starter TM unavailable');
    }
    G.DB.commit(true);G.Flow.goMenu();
    if(regional){
     const f=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(x=>x.slug===(dex===25?'raichu-alola':'vulpix-alola'));
     const pick={baseDex:f.baseDex,formId:f.id,shiny:dex===25};
     G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:raid-qa:'+dex,...pick});
     G.PKMSVVRegionalSelectionQA.select(pick);
    }
   },{dex,regional});
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:10000});
  }
  const [host,guest]=pages,pre=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const id=await host.evaluate(regional=>G.PKMSVVRaidLanQA.create(150,'normal',true,regional),regional);
  assert.equal(await guest.evaluate(q=>G.PKMSVVRaidLanQA.join(q.id,q.regional),{id,regional}),true);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.lock());
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  const initial=await host.evaluate(()=>{
   const peer=G.PKMSVVRaidPartyQA.actors()[0],hero=G.Game.player,boss=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);
   // Temporary health buffers for this disposable QA scene only.
   hero.maxHp=100000;hero.hp=hero.maxHp;hero.moves=[];hero.slots=[];
   peer.maxHp=100000;peer.hp=peer.maxHp;
   return {uid:peer.uid,dex:peer.dex,regional:peer.regionalIdentity,hero:hero.regionalIdentity,anim:peer.anim.dex,native:peer instanceof G.Player,x:peer.x,y:peer.y,bossId:boss.id,maxHp:boss.maxHp,
    move:peer.moves[0]?.id,nature:peer.mon.nature,ability:peer.abilId,
    saMultiplier:peer.mon.sa/(peer.regionalIdentity?G.PKMSVVRegionalActorsQA.resolve(peer.regionalIdentity).mon.sa:G.DEX_BY[9].sa)};
  });
  assert.equal(initial.native,true);assert.equal(initial.maxHp,11520);assert.equal(initial.move,'ice-beam');
  if(regional){
   assert.deepEqual(initial.regional,{baseDex:37,formId:500037,shiny:false});
   assert.deepEqual(initial.hero,{baseDex:26,formId:500026,shiny:true});
   assert.equal(initial.dex,initial.regional.formId);assert.equal(initial.anim,initial.regional.formId);
   assert.equal(initial.saMultiplier,1);
  }else{
   assert.equal(initial.dex,9);assert.equal(initial.nature,'modest');assert.equal(initial.ability,'rain-dish');
   assert.ok(Math.abs(initial.saMultiplier-1.1)<1e-9);
  }
  await guest.waitForFunction(dex=>G.PKMSVVRaidLanQA.status().seq>0&&G.Game.player?.dex===dex&&G.PKMSVVRaidPartyQA.actors().length===1,initial.dex,{timeout:15000});
  if(regional){
   const view=await guest.evaluate(()=>{
    const p=G.PKMSVVRaidPartyQA.actors()[0],s=G.PKMSVVRaidLanQA.status();
    return {form:p.regionalIdentity,anim:p.anim.dex,shiny:p.anim.shiny,frame:s.frame.team.map(({dex,formId,shiny})=>({dex,formId,shiny}))};
   });
   assert.deepEqual(view.form,initial.hero);assert.equal(view.anim,initial.hero.formId);assert.equal(view.shiny,true);
   assert.deepEqual(view.frame,[{dex:26,formId:500026,shiny:true},{dex:37,formId:500037,shiny:false}]);
  }
  await guest.bringToFront();
  await guest.keyboard.down('d');
  try{
   await host.waitForFunction(q=>{
    const p=G.PKMSVVRaidPartyQA.actors().find(p=>p.uid===q.uid);
    return p&&Math.hypot(p.x-q.x,p.y-q.y)>5&&G.PKMSVVRaidPartyQA.info()[0]?.inputSeq>0;
   },initial,{timeout:12000});
  }finally{await guest.keyboard.up('d');}
  await host.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.liveSkillStats().some(r=>r.peer&&r.total>0&&r.moves.some(m=>m.id==='ice-beam'&&m.hits>0)),null,{timeout:25000});
  const hit=await host.evaluate(()=>({skills:G.PKMSVVLegendaryRaidCombatQA.liveSkillStats(),peer:G.PKMSVVRaidPartyQA.info()[0],state:G.PKMSVVLegendaryRaidCombatQA.lanSnapshot()}));
  assert.ok(hit.state.hp<initial.maxHp);
  const attributed=hit.skills.find(r=>r.peer);assert.equal(attributed.uid,initial.uid);assert.ok(attributed.total>0);
  if(!regional){
   const charge=await host.evaluate(()=>G.PKMSVVMegaPhase3.energy(G.PKMSVVRaidPartyQA.actors()[0]));
   assert.ok(charge>0,'effective guest hit credited its own meter');
  }
  // Local replica must follow authoritative roster, not advance its own HP.
  await guest.waitForFunction(uid=>{
   const s=G.PKMSVVRaidLanQA.status(),p=G.Game.player,a=s.frame?.team?.find(x=>x.uid===uid);
   return a&&p.uid===uid&&Math.hypot(p.x-a.x,p.y-a.y)<1&&p.hp===a.hp;
  },initial.uid,{timeout:10000});
  // A native Host hazard remains visible for a real warning interval.
  // Pause only this disposable fixture's native hazard countdown while
  // checking exact geometry and non-colliding guest replicas.
  const warning=await host.evaluate(()=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0];p.invuln=0;G.Hazards.clear();
   const prior=G.Hazards.update;window.__raidHazardTick=prior;G.Hazards.update=()=>{};
   const h=G.Hazards.add({kind:'zone',x:p.x,y:p.y,r:36,delay:1.4,dmg:20,type:'dragon',color:'#bfa3ff'});
   window.__raidWarning=h;
   const shot=G.Projectiles.spawn({x:p.x,y:p.y,vx:0,vy:0,r:6,life:30,friendly:true,color:'#fff',mtype:'water',dmg:0});
   window.__raidWarningShot=shot;
   return {x:h.x,y:h.y,r:h.r,delay:h.delay,shotId:shot.id};
  });
  await guest.waitForFunction(q=>G.Hazards.all.some(h=>h.pkmsvvRaidVisual&&h.kind==='zone'&&h.x===q.x&&h.y===q.y&&h.r===q.r&&h.delay===q.delay&&!h.hit)&&G.Projectiles.all().some(p=>p.pkmsvvRaidVisual&&p.id===q.shotId&&p.dmg===0),warning,{timeout:10000});
  const visual=await guest.evaluate(q=>{
   const p=G.Game.player,h=G.Hazards.all.find(h=>h.pkmsvvRaidVisual&&h.x===q.x&&h.y===q.y),shot=G.Projectiles.all().find(p=>p.id===q.shotId);
   const before=p.hp,ht=h.t,st=shot.t;
   G.Hazards.update(5);G.Projectiles.update(5,p,G.EnemyMgr.all());G.Combat.resolve(5,p,0);
   return {hp:before,after:p.hp,hazardFrozen:h.t===ht,shotFrozen:shot.t===st};
  },warning);
  assert.equal(visual.after,visual.hp);assert.equal(visual.hazardFrozen,true);assert.equal(visual.shotFrozen,true);
  const impact=await host.evaluate(()=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0],h=window.__raidWarning;
   const before=p.hp;p.invuln=0;
   // Hit is resolved by the actual Host native hazard function.
   h.x=p.x;h.y=p.y;
   G.Hazards.update=window.__raidHazardTick;G.Hazards.update(1.41);
   G.Projectiles.remove(window.__raidWarningShot);
   return {before,hp:p.hp};
  });
  assert.ok(impact.hp<impact.before);
  await guest.waitForFunction(hp=>G.Game.player.hp<=hp,impact.hp,{timeout:10000});
  await guest.waitForFunction(q=>!G.Hazards.all.some(h=>h.pkmsvvRaidVisual&&h.x===q.x&&h.y===q.y)&&!G.Projectiles.all().some(p=>p.id===q.shotId),warning,{timeout:10000});
  await guest.screenshot({path:path.join(out,'raid-lan-play-guest.png')});
  // Actual socket replacement while Host continues the same native scene.
  const beforeDrop=await guest.evaluate(()=>{
   const r=G.PKMSVVLegendaryRaidCombatQA.status(),s=G.PKMSVVRaidLanQA.status();
   window.__raidPriorBoss=G.EnemyMgr.get(r.bossId);window.__raidPriorPlayer=G.Game.player;
   window.__raidOffline=true;window.__raidSocket.close(1000,'QA link loss');
   return {uid:G.Game.player.uid,seq:s.seq,phase:r.phase,inputSeq:s.inputSeq,connected:G.PKMSVVRaidSocketQA.connected};
  });
  assert.equal(beforeDrop.connected,false,'a closing socket must enter recovery before the close event');
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.status().recovering,null,{timeout:5000});
  await host.waitForFunction(uid=>G.PKMSVVRaidLanQA.status().away.includes(uid),beforeDrop.uid,{timeout:5000});
  const during=await host.evaluate(()=>{
   const r=G.PKMSVVLegendaryRaidCombatQA.status(),boss=G.EnemyMgr.get(r.bossId),p=G.PKMSVVRaidPartyQA.actors()[0];
   window.__raidPriorHostBoss=boss;window.__raidPriorHostPeer=p;
   const before=p.hp;G.Hazards.clear();p.invuln=0;
   G.Hazards.add({kind:'zone',x:p.x,y:p.y,r:30,delay:.1,dmg:20,type:'dragon',color:'#bfa3ff'});G.Hazards.update(.11);
   const after=p.hp;
   // Use genuine hurt to compress the phase transition in this QA scene.
   if(r.phase!==1)throw Error('Reconnect fixture needs phase one');boss.hurt(999999);
   return {hp:after,before,phase:G.PKMSVVLegendaryRaidCombatQA.status().phase,bossId:boss.id,bossHp:boss.hp,inputSeq:G.PKMSVVRaidPartyQA.info()[0].inputSeq};
  });
  assert.ok(during.hp<during.before);assert.equal(during.phase,2);
  await host.waitForFunction(q=>G.PKMSVVRaidLanQA.status().frame?.phase===q.phase&&G.PKMSVVRaidLanQA.status().frame?.hp===q.bossHp,during,{timeout:5000});
  await guest.evaluate(()=>{window.__raidOffline=false;});
  await guest.waitForFunction(q=>{
   const s=G.PKMSVVRaidLanQA.status(),r=G.PKMSVVLegendaryRaidCombatQA.status(),p=G.Game.player,e=G.EnemyMgr.get(q.bossId);
   return !s.recovering&&s.recoverCount===1&&r?.phase===q.phase&&e===window.__raidPriorBoss&&p===window.__raidPriorPlayer&&p.hp<=q.hp&&e.hp<=q.bossHp;
  },during,{timeout:15000});
  const restored=await guest.evaluate(()=>({uid:G.Game.player.uid,busUid:G.PKMSVVRaidSocketQA.uid,seq:G.PKMSVVRaidLanQA.status().seq,recoverCount:G.PKMSVVRaidLanQA.status().recoverCount}));
  assert.equal(restored.uid,beforeDrop.uid);assert.equal(restored.busUid,beforeDrop.uid);assert.ok(restored.seq>beforeDrop.seq);
  await host.waitForFunction(q=>{
   const s=G.PKMSVVRaidLanQA.status(),p=G.PKMSVVRaidPartyQA.actors()[0],e=G.EnemyMgr.get(q.bossId);
   return !s.away.length&&p===window.__raidPriorHostPeer&&e===window.__raidPriorHostBoss&&G.PKMSVVRaidPartyQA.info()[0].inputSeq>q.inputSeq;
  },during,{timeout:12000});
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);
  // Exercise a learned native movement move in this disposable scene.
  // Earlier assertions already verified the actual frozen starter TM/form.
  const dash=await host.evaluate(()=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0],boss=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);
   window.__raidBossUpdate=boss.update;boss.update=()=>{};G.Hazards.clear();G.Projectiles.clear();
   // Match the pinned native dash collision path (8px samples and the
   // actor's actual radius). A free 140px circle is unnecessary and can
   // be absent in a legal randomly generated psychic arena.
   const move=G.Moves.instance('quick-attack',1);if(!G.PKMSVVDash.isActive(move))throw Error('Native Quick Attack unavailable');
   const radius=p.r*.8,maxLength=Math.floor(move.radius*G.PKMSVVDash.profile(move).range/8)*8;
   let spot;
   const trySpot=(x,y)=>{
    if(!G.World.isFree(x,y,p.r,false))return null;
    for(let k=0;k<16;k++){
     const angle=k*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
     let length=0;
     for(let d=0;d<=maxLength;d+=8){
      const sx=x+dx*d,sy=y+dy*d;
      if(!G.World.isFree(sx,sy,radius,true)||Math.hypot(sx-boss.x,sy-boss.y)<boss.r+p.r+move.width+20)break;
      length=d;
     }
     if(length>=80)return {x,y,angle,length};
    }
    return null;
   };
   for(let bound=120;bound<=680&&!spot;bound+=140)
    for(let y=-bound;y<=bound&&!spot;y+=20)for(let x=-bound;x<=bound&&!spot;x+=20)spot=trySpot(x,y);
   if(!spot)throw Error('No native 80px Raid dash lane: '+JSON.stringify({radius,maxLength,boss:[boss.x,boss.y,boss.r],peer:[p.x,p.y,p.r]}));
   p.moves=[move];p.slots=[[move]];p.moveAngle=spot.angle;p.x=spot.x;p.y=spot.y;p.invuln=100;
   window.__raidDashSpot=spot;
   return {x:p.x,y:p.y,angle:spot.angle,length:spot.length,castAt:move.castAt||0};
  });
  await guest.bringToFront();
  await guest.waitForFunction(()=>{const p=G.PKMSVVDash.preview(G.Game.player);return p?.move.id==='quick-attack'&&p.ready;},null,{timeout:10000});
  await guest.keyboard.press('f');
  await host.waitForFunction(q=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0],m=p.moves[0];
   return m.castAt>q.castAt&&Math.hypot(p.x-q.x,p.y-q.y)>40;
  },dash,{timeout:8000});
  await guest.waitForFunction(q=>Math.hypot(G.Game.player.x-q.x,G.Game.player.y-q.y)>40,dash,{timeout:8000});
  assert.equal(await guest.evaluate(()=>G.Game.player.moves.length),0);
  await guest.waitForFunction(()=>G.PKMSVVDash.preview(G.Game.player)?.ready===true,null,{timeout:10000});
  const second=await host.evaluate(()=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0],spot=window.__raidDashSpot;
   p.x=spot.x;p.y=spot.y;p.moveAngle=spot.angle;
   return {x:p.x,y:p.y,angle:spot.angle,castAt:p.moves[0].castAt};
  });
  await guest.evaluate(()=>{G.Settings.set('gamepad',true);window.__raidActivePadEnabled=true;});
  await guest.waitForTimeout(100);
  await guest.evaluate(()=>{window.__raidActivePad.buttons[2]={pressed:true,value:1};});
  try{
   await host.waitForFunction(q=>{
    const p=G.PKMSVVRaidPartyQA.actors()[0];return p.moves[0].castAt>q.castAt&&Math.hypot(p.x-q.x,p.y-q.y)>40;
   },second,{timeout:8000});
  }finally{
   await guest.evaluate(()=>{window.__raidActivePad.buttons[2]={pressed:false,value:0};window.__raidActivePadEnabled=false;});
  }
  await host.evaluate(()=>{const boss=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);boss.update=window.__raidBossUpdate;});
  console.log('RAID_NATIVE_ACTIVE_F_X_PASS='+JSON.stringify({keyboard:true,controller:true,hostCast:true,mirrorNoLocalMoves:true}));
  if(!regional){
   // Both profiles own and equip the actual Dynamax item. Fill only the
   // disposable native energy meter to shorten the activation fixture.
   const baseline=await host.evaluate(()=>{
    const hero=G.Game.player,peer=G.PKMSVVRaidPartyQA.actors()[0];
    const boss=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);
    window.__powerBossUpdate=boss.update;boss.update=()=>{};G.Hazards.clear();G.Projectiles.clear();
    for(const p of [hero,peer]){p.invuln=100;p.moves=[];p.slots=[];p._megaEnergy=100;p.hp=p.maxHp*.6;}
    return [hero,peer].map(p=>({uid:p.uid,maxHp:p.maxHp,atk:p.atkMul,scale:p.anim.scale,dex:p.dex,r:p.r}));
   });
   await host.bringToFront();
   await host.waitForFunction(()=>G.PKMSVVSpecialPowerQA.canActivate(G.Game.player));
   await host.keyboard.press('5');
   await host.waitForFunction(()=>G.Game.player._pkmsvvSpecialPowerActive==='dynamax',null,{timeout:8000});
   await guest.bringToFront();
   await guest.waitForFunction(()=>G.PKMSVVRaidPartyQA.mirrorPower(G.Game.player)?.ready===true,null,{timeout:8000});
   await guest.keyboard.press('5');
   await host.waitForFunction(()=>G.PKMSVVRaidPartyQA.actors()[0]._pkmsvvSpecialPowerActive==='dynamax',null,{timeout:8000});
   const active=await host.evaluate(()=>[G.Game.player,...G.PKMSVVRaidPartyQA.actors()].map(p=>({uid:p.uid,maxHp:p.maxHp,hp:p.hp,atk:p.atkMul,scale:p.anim.scale,dex:p.dex,r:p.r,remaining:G.PKMSVVSpecialPowerQA.state(p).remaining,charge:G.PKMSVVMegaPhase3.energy(p)})));
   for(let i=0;i<2;i++){
    const a=active[i],b=baseline[i];assert.equal(a.uid,b.uid);assert.equal(a.maxHp,b.maxHp*2);assert.ok(Math.abs(a.atk-b.atk*1.4)<1e-8);
    assert.ok(Math.abs(a.scale-b.scale*1.8)<1e-8);assert.equal(a.dex,b.dex);assert.equal(a.r,b.r);assert.ok(a.remaining>0&&a.remaining<=12);assert.equal(a.charge,0);
   }
   await guest.waitForFunction(q=>{
    const all=[G.Game.player,...G.PKMSVVRaidPartyQA.actors()];
    return q.every(b=>{const p=all.find(x=>x.uid===b.uid);return p?.maxHp===b.maxHp*2&&!!p._pkmsvvRaidDmaxVisual&&Math.abs(p.anim.scale-p._pkmsvvRaidDmaxVisual.scale*1.8)<1e-8&&!p._pkmsvvSpecialPowerActive;});
   },baseline,{timeout:8000});
   // Native expiry with controlled fixture time; no local HP mutation.
   const expired=await host.evaluate(()=>{
    const all=[G.Game.player,...G.PKMSVVRaidPartyQA.actors()];
    return all.map(p=>{const before=p.hp/p.maxHp;G.PKMSVVSpecialPowerQA.tick(p,12);return {maxHp:p.maxHp,ratio:p.hp/p.maxHp,before,atk:p.atkMul,scale:p.anim.scale,cooldown:G.PKMSVVSpecialPowerQA.state(p).cooldown,active:!!p._pkmsvvSpecialPowerActive};});
   });
   for(let i=0;i<2;i++){
    const a=expired[i],b=baseline[i];assert.equal(a.maxHp,b.maxHp);assert.ok(Math.abs(a.atk-b.atk)<1e-8);assert.ok(Math.abs(a.scale-b.scale)<1e-8);
    assert.ok(Math.abs(a.ratio-a.before)<1e-8);assert.equal(a.cooldown,80);assert.equal(a.active,false);
   }
   await guest.waitForFunction(q=>[G.Game.player,...G.PKMSVVRaidPartyQA.actors()].every(p=>!p._pkmsvvRaidDmaxVisual&&p.maxHp===q.find(b=>b.uid===p.uid).maxHp)&&G.PKMSVVRaidPartyQA.mirrorPower(G.Game.player)?.cooldown>0,baseline,{timeout:8000});
   await host.evaluate(()=>{G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId).update=window.__powerBossUpdate;});
   console.log('RAID_NATIVE_DYNAMAX_PASS='+JSON.stringify({baseline,active,expired}));
  }
  // Also recover a terminal frame if Host ends while the guest is away.
  await guest.evaluate(()=>{window.__raidOffline=true;window.__raidSocket.close(1000,'QA terminal link loss');});
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.status().recovering,null,{timeout:5000});
  await host.waitForFunction(uid=>G.PKMSVVRaidLanQA.status().away.includes(uid),beforeDrop.uid,{timeout:5000});
  await host.evaluate(()=>G.Game.quit());
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='quit',null,{timeout:10000});
  await guest.evaluate(()=>{window.__raidOffline=false;});
  for(const p of pages)await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='quit'&&!G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:15000});
  for(const p of pages){
   const result=await p.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),actors:G.PKMSVVRaidPartyQA.actors().length,enemies:G.EnemyMgr.all().length}));
   assert.equal(result.result.reward,null);assert.equal(result.actors,0);assert.equal(result.enemies,0);
  }
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'raid-lan-play-report.json'),JSON.stringify({initial,hit,warning,visual,impact,beforeDrop,during,restored},null,2));
  console.log('RAID_LAN_PLAY_NATIVE_PASS='+JSON.stringify({initial,hit,warning,visual,impact,beforeDrop,during,restored}));
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
  if(!regional)await typedRaid(browser,server,out,errors);
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

async function typedRaid(browser,server,out,errors){
 const contexts=[],pages=[];
 try{
  for(const [dex,id,type] of [[25,'zmove','electric'],[9,'terastal','ice']]){
   const ctx=await browser.newContext({viewport:{width:1280,height:800}});contexts.push(ctx);
   const page=await ctx.newPage();pages.push(page);page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await page.goto('http://127.0.0.1:'+server.port+'/game/?pkmsvvRaidLanQA=1',{waitUntil:'domcontentloaded',timeout:40000});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:40000});
   await page.evaluate(({dex,id,type})=>{
    const s=G.DB.save;Object.assign(s,{partner:dex,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true,
     pkmsvvPowerItems:{[id+':'+type]:true},pkmsvvPowerLoadout:{[dex]:id},pkmsvvPowerTypes:{[dex]:{[id]:type}}});
    s.owned={...s.owned,25:{at:1},[dex]:{at:1}};
    G.DB.commit(true);G.Flow.goMenu();
   },{dex,id,type});
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:10000});
  }
  const [host,guest]=pages,pre=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const room=await host.evaluate(()=>G.PKMSVVRaidLanQA.create(150,'normal',true,false));
  assert.equal(await guest.evaluate(id=>G.PKMSVVRaidLanQA.join(id,false),room),true);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.lock());
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  const base=await host.evaluate(()=>{
   const hero=G.Game.player,peer=G.PKMSVVRaidPartyQA.actors()[0],api=G.PKMSVVSpecialPowerQA,e=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);
   e.update=()=>{};G.Hazards.clear();G.Projectiles.clear();G.Combat.clearFields();
   let spot;
   for(let y=-360;y<=360&&!spot;y+=20)for(let x=-360;x<=360&&!spot;x+=20)
    if(G.World.isFree(x,y,e.r+4,true)&&!G.World.projectileBlock(x,y,8)&&!G.World.isLiquid(x,y))spot={x,y};
   if(!spot)throw Error('No native typed-power test spot');
   e.x=spot.x;e.y=spot.y;G.EnemyMgr.rebuildGrid();
   for(const p of [hero,peer]){p.x=e.x;p.y=e.y;p.moves=[];p.slots=[];p.invuln=100;p._megaEnergy=100;p.critChance=0;}
   hero.baseAtk=.5;hero.atkMul=1;
   const sample=type=>{
    const hp=e.hp,random=Math.random;Math.random=()=>.99;
    try{
     G.Projectiles.clear();G.Projectiles.spawn({x:e.x,y:e.y,vx:0,vy:0,r:6,life:1,dmg:20,friendly:true,color:'#fff',mtype:type,mcat:'special',owner:peer,hits:new Set(),pkmsvvPowerLaunchFactor:1,src:G.Moves.instance(type==='ice'?'ice-beam':'water-gun',1)});
     G.Combat.resolve(1/60,hero,0);return hp-e.hp;
    }finally{Math.random=random;G.Projectiles.clear();}
   };
   window.__typedSample=sample;
   return {host:api.state(hero).id,guest:api.state(peer).id,type:api.state(peer).powerType,ice:sample('ice'),water:sample('water'),hp:peer.maxHp,atk:peer.atkMul};
  });
  assert.equal(base.host,'zmove');assert.equal(base.guest,'terastal');assert.equal(base.type,'ice');assert.ok(base.ice>0&&base.water>0,JSON.stringify(base));
  await guest.bringToFront();
  await guest.waitForFunction(()=>G.PKMSVVRaidPartyQA.mirrorPower(G.Game.player)?.ready===true,null,{timeout:8000});
  await guest.locator('#pkmsvv-special-power-button').click();
  await host.waitForFunction(()=>G.PKMSVVRaidPartyQA.actors()[0]._pkmsvvSpecialPowerActive==='terastal',null,{timeout:8000});
  const tera=await host.evaluate(()=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0],api=G.PKMSVVSpecialPowerQA;
   return {ice:window.__typedSample('ice'),water:window.__typedSample('water'),hp:p.maxHp,atk:p.atkMul,charge:G.PKMSVVMegaPhase3.energy(p),remaining:api.state(p).remaining};
  });
  assert.ok(Math.abs(tera.ice-base.ice*1.8)<=Math.max(2,base.ice*.08),JSON.stringify({base,tera}));
  assert.ok(Math.abs(tera.water-base.water)<=1);assert.equal(tera.hp,base.hp);assert.equal(tera.atk,base.atk);assert.equal(tera.charge,0);
  await guest.waitForFunction(()=>G.Game.player._pkmsvvRaidPowerVisual?.id==='terastal'&&!G.Game.player._pkmsvvSpecialPowerActive,null,{timeout:8000});
  await host.bringToFront();
  await host.keyboard.press('5');
  await host.waitForFunction(()=>G.Game.player._pkmsvvSpecialPowerActive==='zmove',null,{timeout:8000});
  const z=await host.evaluate(()=>{
   const hero=G.Game.player,api=G.PKMSVVSpecialPowerQA;
   api.tick(hero,.31);
   const shot=G.Projectiles.all().find(p=>p.pkmsvvZRoll&&p.owner===hero);
   const skill=G.PKMSVVLegendaryRaidCombatQA.liveSkillStats().find(r=>!r.ally)?.moves.find(m=>m.id==='z-power-electric');
   return {type:api.state(hero).zType,shot:!!shot,damage:skill?.damage||0,charge:G.PKMSVVMegaPhase3.energy(hero)};
  });
  assert.equal(z.type,'electric');assert.equal(z.shot,true);assert.ok(z.damage>0);assert.equal(z.charge,0);
  await guest.waitForFunction(()=>G.PKMSVVRaidPartyQA.actors()[0]._pkmsvvRaidPowerVisual?.id==='zmove'&&G.Projectiles.all().some(p=>p.pkmsvvZRoll&&p.pkmsvvRaidVisual&&p.dmg===0),null,{timeout:10000});
  const end=await host.evaluate(()=>{
   const hero=G.Game.player,peer=G.PKMSVVRaidPartyQA.actors()[0],api=G.PKMSVVSpecialPowerQA;
   const e=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId),before=e.hp;
   api.tick(hero,15);api.tick(peer,30);
   return {zCooldown:api.state(hero).cooldown,teraCooldown:api.state(peer).cooldown,finalDamage:before-e.hp,matchFactor:api.damageMultiplier(peer,'ice'),charge:G.PKMSVVMegaPhase3.energy(hero)};
  });
  assert.equal(end.zCooldown,60);assert.equal(end.teraCooldown,75);assert.ok(end.finalDamage>0);assert.equal(end.matchFactor,1);assert.equal(end.charge,0);
  await guest.waitForFunction(()=>!G.Game.player._pkmsvvRaidPowerVisual&&!G.PKMSVVRaidPartyQA.actors()[0]._pkmsvvRaidPowerVisual&&G.PKMSVVRaidPartyQA.mirrorPower(G.Game.player)?.cooldown>0,null,{timeout:8000});
  await host.evaluate(()=>G.Game.quit());
  for(const p of pages)await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='quit'&&!G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:15000});
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);assert.deepEqual(errors,[]);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
  fs.writeFileSync(path.join(out,'raid-lan-typed-power-report.json'),JSON.stringify({base,tera,z,end},null,2));
  console.log('RAID_NATIVE_TYPED_POWER_PASS='+JSON.stringify({base,tera,z,end}));
 }finally{for(const ctx of contexts)await ctx.close();}
}
