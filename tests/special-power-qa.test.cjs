'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-special-power-qa.js'),'utf8');
function fixture(){
 const s={partner:25,owned:{25:1,6:1},megaStones:{charizarditex:1},arenaPoints:240,arenaGacha:{points:240,pity:9,pulls:3},pkmsvvPowerItems:{dynamax:true,'zmove:electric':true,'terastal:fire':true,'terastal:flying':true},pkmsvvChapter7Seen:true};
 const p={dex:25,hp:75,maxHp:100,atkMul:2,_megaEnergy:100,dead:false};
 const G={DEX_BY:{25:{types:['electric']},6:{types:['fire','flying']}},DB:{save:s,commit:()=>true},Game:{player:p,state:'ui'},Coop:{active:false},PKMSVVQuickRegion:{active:true},PKMSVVMegaPhase3:{energy:p=>p._megaEnergy}};
 G.PKMSVV_MEGA_CATALOG=[{dex:6,key:'charizardmegax',stoneKey:'charizarditex'}];
 G.PKMSVVMegaPhase3.publicCombatSupported=(f,shiny)=>f.dex===6&&!shiny;
 G.PKMSVVMegaPhase3.isUnlocked=(f,save)=>!!save.megaStones?.[f.stoneKey];
 vm.runInNewContext(src,{G,console});return {G,p,s,api:G.PKMSVVSpecialPowerQA};
}
test('old save defaults only to usable Mega; select per species without altering stones or Arena points',async()=>{
 const {G,p,s,api}=fixture(),before=JSON.stringify(s.megaStones);
 assert.equal(api.selected(s,25),null);
 assert.equal(await api.equip('dynamax',25),true);
 assert.equal(api.selected(s,25),'dynamax');assert.equal(api.selected(s,6),'mega');
 assert.equal(await api.equip('terastal',25),true);assert.equal(api.selected(s,25),'terastal');assert.equal(await api.equip('zmove',25),true);assert.equal(api.selected(s,25),'zmove');assert.equal(await api.equip('dynamax',25),true);
 assert.equal(await api.equip('dynamax',999),false);
 assert.equal(JSON.stringify(s.megaStones),before);assert.equal(s.arenaPoints,240);
 G.DB.commit=()=>false;assert.equal(await api.equip('mega',6),false);assert.equal(api.selected(s,25),'dynamax');
 G.Game.state='playing';assert.equal(await api.equip('mega',25),false);assert.equal(api.allowsMega(p),false);
 G.Coop.active=true;assert.equal(api.allowsMega(p),true);assert.equal(api.activate(p),false);
});
test('Dynamax real HP and attack multipliers, cooldown, pause, no healing exploit, preserves other buffs',async()=>{
 const {G,p,api}=fixture();await api.equip('dynamax');G.Game.state='playing';
 assert.equal(api.activate(p),true);assert.equal(p.maxHp,200);assert.equal(p.hp,150);assert.equal(p.atkMul,2.8);
 assert.equal(api.activate(p),false);assert.equal(p._megaEnergy,0);
 p.hp=80;p.atkMul*=1.25;p.maxHp+=20;
 G.Game.state='levelup';api.tick(p,20);assert.equal(api.state(p).remaining,12);
 G.Game.state='playing';api.tick(p,12);
 assert.equal(p.maxHp,120);assert.ok(Math.abs(p.hp-120*80/220)<1e-8);assert.ok(Math.abs(p.atkMul-2.5)<1e-8);
 assert.equal(api.state(p).cooldown,80);p._megaEnergy=100;assert.equal(api.canActivate(p),false);
 api.tick(p,80);assert.equal(api.activate(p),true);
 p.dead=true;p.hp=0;api.tick(p,1);assert.equal(p.hp,0);assert.equal(p.maxHp,120);assert.equal(p._pkmsvvSpecialPowerActive,undefined);
});
test('Chapter 7 gate and Mega remain compatible, save data not mutated by run state',async()=>{
 const {G,p,s,api}=fixture();s.pkmsvvChapter7Seen=false;assert.equal(await api.equip('dynamax'),false);
 G.Game.state='playing';assert.equal(api.allowsMega(p),true);assert.equal(api.activate(p),false);
 assert.equal(s.pkmsvvPowerLoadout,undefined);
});

test('source-derived Dynamax size, crush cadence, prop destruction and splash exclusions',async()=>{
 const {G,p,api}=fixture(),hits=[];
 Object.assign(p,{x:0,y:0,r:18,bodyH:36,anim:{dex:25,scale:1},atk:2,level:10,dmgDealt:0});
 G.Sprites={bodyHeight:(dex,scale)=>36*scale};
 const enemy=(id,extra={})=>({id,x:15,y:0,hurt(d,col,dx,dy,knock){hits.push({id,d,knock});},...extra});
 const mob=enemy(1),boss=enemy(2,{boss:true}),legend=enemy(3,{legend:true}),friend=enemy(4,{friendly:true}),remote=enemy(5,{remote:true}),arceus=enemy(6,{arceus:true});
 G.EnemyMgr={queryCircle:()=>[mob,boss,legend,friend,remote,arceus]};
 const prop={destructible:true,hp:15},protectedProp={destructible:true,hp:15,pkmsvvMission:true},props=[];
 G.World={propsInCircle:()=>[prop,protectedProp],damageProp:(p,d)=>{props.push(d);p.hp=0;}};
 await api.equip('dynamax');G.Game.state='playing';
 assert.equal(api.activate(p),true);assert.equal(p.anim.scale,1.8);assert.equal(p.r,18);assert.ok(Math.abs(p.bodyH-64.8)<1e-9);
 api.tick(p,.1);assert.equal(hits.length,1);assert.equal(hits[0].id,1);assert.ok(Math.abs(hits[0].d-134.4)<1e-8);assert.equal(hits[0].knock,300);
 assert.deepEqual(props,[9999]);assert.equal(protectedProp.hp,15);
 api.tick(p,.2);assert.equal(hits.length,1);
 api.tick(p,.4);assert.equal(hits.length,2);
 hits.length=0;
 assert.equal(api.afterHit(p,mob,100),2);assert.deepEqual(hits.map(x=>[x.id,x.d]),[[2,40],[3,40]]);
 api.stop(p);assert.equal(p.anim.scale,1);assert.equal(p.bodyH,36);assert.equal(api.afterHit(p,mob,100),0);
});

test('source-based Z-Power uses native wave/projectile, typed damage, natural expiry only',async()=>{
 const {G,p,api}=fixture(),hits=[],shots=[],rings=[];
 Object.assign(p,{x:0,y:0,aim:0,atk:2,level:10,mon:{types:['electric']},dmgDealt:0});
 const mob={x:30,y:0,types:['water'],hurt:(d,c,x,y,k)=>hits.push({d,k})};
 const far={x:300,y:0,types:['water'],hurt:(d,c,x,y,k)=>hits.push({d,k})};
 const friend={x:10,y:0,friendly:true,hurt:()=>{throw Error('friendly hit');}};
 G.EnemyMgr={queryCircle:(x,y,r)=>r<300?[mob,friend]:[mob,far,friend]};
 G.Types={mult:()=>2,label:()=> 'super'};
 G.FX={ring:(x,y,a,r)=>rings.push(r)};
 G.Projectiles={spawn:o=>{shots.push(o);return o;},all:()=>shots,remove:o=>shots.splice(shots.indexOf(o),1)};
 await api.equip('zmove');G.Game.state='playing';
 assert.equal(api.allowsMega(p),false);assert.equal(api.activate(p),true);
 assert.equal(p.maxHp,100);assert.equal(p.atkMul,2);assert.equal(hits.length,1);assert.ok(Math.abs(hits[0].d-336)<1e-8);
 api.tick(p,.2);assert.equal(shots.length,0);
 api.tick(p,.11);assert.equal(shots.length,1);assert.equal(shots[0].owner,p);assert.equal(shots[0].mtype,'electric');assert.equal(shots[0].pierce,999);assert.equal(shots[0].life,2.4);assert.equal(shots[0].vx,260);
 G.Game.state='choice';api.tick(p,2);assert.equal(shots.length,1);
 G.Game.state='playing';api.tick(p,1.2);assert.equal(shots.length,2);
 api.tick(p,14);assert.equal(p._pkmsvvSpecialPowerActive,undefined);assert.equal(api.state(p).cooldown,60);
 assert.deepEqual(rings,[220,420]);assert.equal(hits.length,3);assert.ok(Math.abs(hits[1].d-1075.2)<1e-8);
 assert.equal(api.stop(p),false);p._megaEnergy=100;api.tick(p,60);
 assert.equal(api.activate(p),true);api.tick(p,.4);p.dead=true;api.tick(p,.1);
 assert.equal(hits.length,4,'no terminal wave on death');assert.equal(shots.length,0);
 assert.equal(Object.keys(api.Z_NAMES).length,18);
});


test('Terastal matches only chosen crystal type, no global attack buff, pause, cooldown and cleanup',async()=>{
 const {G,p,api}=fixture();p.mon={types:['fire','flying']};
 assert.equal(await api.equip('terastal',25,'fire'),true);G.Game.state='playing';
 assert.equal(api.activate(p),true);assert.equal(api.allowsMega(p),false);assert.equal(p.atkMul,2);assert.equal(p.maxHp,100);assert.equal(p._megaEnergy,0);
 assert.equal(api.damageMultiplier(p,'fire'),1.8);assert.equal(api.damageMultiplier(p,'flying'),1);assert.equal(api.damageMultiplier(p,'water'),1);assert.equal(api.damageMultiplier(p,'fire',{}),1);
 G.Game.state='choice';api.tick(p,30);assert.equal(api.state(p).remaining,30);assert.equal(api.damageMultiplier(p,'fire'),1);
 G.Game.state='playing';api.tick(p,30);assert.equal(api.damageMultiplier(p,'fire'),1);assert.equal(api.state(p).cooldown,75);
 p._megaEnergy=100;assert.equal(api.activate(p),false);api.tick(p,75);assert.equal(api.activate(p),true);
 p.dead=true;api.tick(p,.1);assert.equal(api.damageMultiplier(p,'fire'),1);assert.equal(p._pkmsvvSpecialPowerActive,undefined);
});

 test('shared Arena wallet: paid permanent unlocks, no duplicates, no Mega pity mutation, save rollback',async()=>{
 const {G,s,api}=fixture();delete s.pkmsvvPowerItems;s.pkmsvvPowerLoadout={25:'dynamax'};const before=JSON.stringify(s.megaStones);
 assert.equal(api.selected(s,25),null);assert.equal(await api.equip('dynamax'),false);assert.equal(await api.buy('unknown'),null);
 assert.equal((await api.buy('dynamax')).key,'dynamax');assert.equal(s.arenaGacha.points,140);assert.equal(await api.buy('dynamax'),null);
 assert.equal(await api.equip('dynamax'),true);assert.equal(api.selected(s,25),'dynamax');
 const z=await api.buy('zmove',()=>0);assert.equal(z.type,'normal');assert.equal(s.arenaGacha.points,40);assert.equal(api.pool(s,'zmove').includes('zmove:normal'),false);assert.equal(await api.equip('zmove',25),false);
 assert.equal(await api.buy('terastal'),null);assert.equal(s.arenaGacha.pity,9);assert.equal(s.arenaGacha.pulls,3);assert.equal(JSON.stringify(s.megaStones),before);
 s.arenaGacha.points=200;G.DB.commit=()=>false;const original=JSON.stringify(s);assert.equal(await api.buy('terastal',()=>0),null);assert.equal(JSON.stringify(s),original);
 G.DB.commit=()=>true;assert.equal((await api.buy('terastal',()=>0)).type,'normal');assert.equal(await api.equip('terastal',6,'normal'),true);assert.equal(api.chosenType(s,'terastal',6),'normal');assert.equal(api.selected(s,25),'dynamax');
 G.Game.state='playing';assert.equal(await api.buy('zmove'),null);
 });

test('G-Max locked without verified distinct art, no Arena spending',async()=>{const {G,s,api}=fixture();s.pkmsvvPowerItems['gigantamax:25']=true;assert.equal(api.gmaxArt(25),null);assert.equal(await api.equip('gigantamax'),false);assert.equal(api.canBuy('gigantamax'),false);assert.equal(s.arenaGacha.points,240);G.PKMSVV_GMAX_ART={25:{dex:25,spriteId:25,verified:true}};assert.equal(api.gmaxArt(25),null);});
test('G-Max synthetic art fixture: animator swap, typed Volt Crash and restore',async()=>{const {G,p,s,api}=fixture();s.pkmsvvPowerItems['gigantamax:25']=true;G.PKMSVV_GMAX_ART={25:{dex:25,spriteId:5025,verified:true}};G.SPRITE_META={5025:{a:{Idle:1,Walk:1,Attack:1,Hurt:1}}};G.Sprites={Animator:class{constructor(dex,scale){this.dex=dex;this.scale=scale;}},bodyHeight:(d,scale)=>30*scale};Object.assign(p,{anim:{dex:25,scale:1,dir:2},bodyH:30,x:0,y:0,r:18,atk:2,level:10});const original=p.anim;const mob={x:5,y:0,hp:1000,hurt(d){this.hp-=d;},applyStun(t){this.stun=t;}},other={x:10,y:0,hp:1000,hurt(d){this.hp-=d;},applyStun(t){this.stun=t;}};G.EnemyMgr={queryCircle:()=>[mob,other]};assert.equal(await api.equip('gigantamax'),true);G.Game.state='playing';assert.equal(api.activate(p),true);assert.equal(p.anim.dex,5025);assert.equal(p.r,18);assert.equal(p.maxHp,200);api.afterHit(p,mob,100,'fire');assert.equal(mob.stun,undefined);api.afterHit(p,mob,100,'electric');assert.equal(mob.stun,.4);const hp=mob.hp;api.afterHit(p,mob,100,'electric');assert.equal(mob.hp,hp,'signature cooldown');api.stop(p);assert.equal(p.anim,original);assert.equal(p.maxHp,100);assert.equal(p.atkMul,2);});

test('G-Max synthetic Charizard Wildfire: three typed ticks, boss half damage, no pause ticks or late damage',async()=>{const {G,p,s,api}=fixture();p.dex=6;s.partner=6;s.pkmsvvPowerItems['gigantamax:6']=true;G.PKMSVV_GMAX_ART={6:{dex:6,spriteId:5006,verified:true}};G.SPRITE_META={5006:{a:{Idle:1,Walk:1,Attack:1,Hurt:1}}};G.Sprites={Animator:class{constructor(dex,scale){this.dex=dex;this.scale=scale;}},bodyHeight:(d,scale)=>30*scale};Object.assign(p,{anim:{dex:6,scale:1,dir:2},bodyH:30,x:0,y:0,r:18,atk:2,level:10});const make=(x,boss=false)=>({x,y:0,boss,hp:1000,hurt(d){this.hp-=d;}});const mob=make(200),boss=make(220,true);G.EnemyMgr={queryCircle:(x,y,r)=>[mob,boss].filter(e=>Math.hypot(e.x-x,e.y-y)<=r)};assert.equal(await api.equip('gigantamax',6),true);G.Game.state='playing';assert.equal(api.activate(p),true);api.afterHit(p,mob,100,'water');assert.equal(api.state(p).wildfire,null);api.afterHit(p,mob,100,'fire');const h=mob.hp,b=boss.hp;G.Game.state='levelup';api.tick(p,5);assert.equal(mob.hp,h);G.Game.state='playing';api.tick(p,.1);api.tick(p,1);api.tick(p,1);assert.ok(Math.abs(mob.hp-(h-105))<1e-8);assert.ok(Math.abs(boss.hp-(b-52.5))<1e-8);assert.equal(api.state(p).wildfire,null);api.stop(p);api.tick(p,5);assert.ok(Math.abs(mob.hp-(h-105))<1e-8);assert.equal(p.anim.dex,6);});

test('in-flight Dynamax normalization uses current/launch factor exactly once',async()=>{
 const {G,p,api}=fixture();await api.equip('dynamax');G.Game.state='playing';
 const shot=(stamp=api.projectileLaunchFactor(p),props={})=>({owner:p,friendly:true,mtype:'electric',dmg:100,pkmsvvPowerLaunchFactor:stamp,...props});
 const before=shot();assert.equal(before.pkmsvvPowerLaunchFactor,1);assert.equal(api.projectileMultiplier(p,before),1);
 assert.equal(api.activate(p),true);
 const during=shot();during.dmg=140;
 assert.equal(during.pkmsvvPowerLaunchFactor,1.4);assert.equal(api.projectileMultiplier(p,before),1.4);
 assert.equal(api.projectileMultiplier(p,during),1);assert.equal(during.dmg*api.projectileMultiplier(p,during),140);
 // A turret's shot retains the stamp of its placement (before activation).
 const delayed=shot(before.pkmsvvPowerLaunchFactor);assert.equal(api.projectileMultiplier(p,delayed),1.4);
 for(const extra of [{ghost:true},{orb:true},{pkmsvvZRoll:true},{friendly:false},{owner:{}}])
  assert.equal(api.projectileMultiplier(p,shot(1,extra)),1);
 assert.equal(api.projectileLaunchFactor(p,true),undefined);
 G.Game.state='choice';api.tick(p,12);assert.equal(api.state(p).remaining,12);
 G.Game.state='playing';api.tick(p,12);
 assert.equal(api.projectileMultiplier(p,before),1);
 assert.ok(Math.abs(during.dmg*api.projectileMultiplier(p,during)-100)<1e-9);
 assert.equal(during.dmg,140,'never mutate launch snapshot');
 G.Coop.active=true;assert.equal(api.projectileLaunchFactor(p),undefined);assert.equal(api.projectileMultiplier(p,during),1);
});
test('Terastal retains typed hit-time multiplier and never acquires a Max factor',async()=>{
 const {G,p,api}=fixture();await api.equip('terastal',25,'fire');G.Game.state='playing';
 const shot=type=>({owner:p,friendly:true,mtype:type,pkmsvvPowerLaunchFactor:api.projectileLaunchFactor(p),dmg:100});
 const fire=shot('fire'),water=shot('water');
 assert.equal(api.activate(p),true);
 assert.equal(api.projectileLaunchFactor(p),1);assert.equal(api.projectileMultiplier(p,fire),1.8);
 assert.equal(api.projectileMultiplier(p,water),1);
 const active=shot('fire');assert.equal(api.projectileMultiplier(p,active),1.8);
 api.tick(p,30);assert.equal(api.projectileMultiplier(p,fire),1);assert.equal(api.projectileMultiplier(p,active),1);
});

test('Max Soup requires Band, art and valid integer wallet; no duplicates or implicit Pokemon grant',async()=>{
 const {G,s,api}=fixture();G.PKMSVV_GMAX_ART={6:{dex:6,spriteId:5006,verified:true},25:{dex:25,spriteId:5025,verified:true}};
 G.SPRITE_META={5006:{a:{Idle:1,Walk:1,Attack:1,Hurt:1}},5025:{a:{Idle:1,Walk:1,Attack:1,Hurt:1}}};G.Sprites={Animator:class{}};
 delete s.pkmsvvPowerItems.dynamax;assert.equal(api.gmaxProgress(s).owned,0);assert.equal(api.gmaxProgress(s).total,2);
 assert.equal(await api.buy('gigantamax'),null);s.pkmsvvPowerItems.dynamax=true;s.arenaGacha.points=200;
 const before=JSON.stringify({owned:s.owned,pity:s.arenaGacha.pity,pulls:s.arenaGacha.pulls,stones:s.megaStones});
 const a=await api.buy('gigantamax',()=>0),b=await api.buy('gigantamax',()=>0);
 assert.equal(a.dex,6);assert.equal(b.dex,25);assert.equal(api.gmaxProgress(s).owned,2);assert.equal(s.arenaGacha.points,0);
 assert.equal(await api.buy('gigantamax',()=>0),null);
 assert.equal(JSON.stringify({owned:s.owned,pity:s.arenaGacha.pity,pulls:s.arenaGacha.pulls,stones:s.megaStones}),before);
 assert.equal(await api.equip('gigantamax',25),true);assert.equal(api.selected(s,25),'gigantamax');assert.equal(api.selected(s,6),'mega');
});
test('power transaction rejects malformed wallet, failed save and profile change during draw',async()=>{
 const {G,s,api}=fixture();s.arenaGacha.points=100.5;assert.equal(await api.buy('zmove'),null);
 s.arenaGacha.points=300;const before=JSON.stringify(s);G.DB.commit=()=>false;
 assert.equal(await api.buy('zmove',()=>0),null);assert.equal(JSON.stringify(s),before);
 G.DB.commit=()=>true;assert.equal(await api.buy('zmove',()=>{G.DB.save={...s};return 0;}),null);
 assert.equal(JSON.stringify(s),before);
});

// Construct the actual production modal against a small detached DOM fixture.
// This checks the translation opt-out at mount time, not after observers run.
test('Special Power dialog mounts all five bilingual cards with native translation opted out before attachment',()=>{
 const mounted=[];
 const element=tag=>({tagName:tag.toUpperCase(),style:{},dataset:{},attrs:{},children:[],
  setAttribute(k,v){this.attrs[k]=String(v);},append(...xs){this.children.push(...xs);},remove(){},
  set textContent(v){this.text=String(v);},get textContent(){return this.text||'';}});
 const body=element('body');body.append=(...xs)=>{for(const x of xs){if(x.id==='pkmsvv-special-power-overlay'){
  assert.equal(x.attrs.translate,'no');assert.equal(x.attrs.role,'dialog');mounted.push(x);
 }body.children.push(x);}};
 const doc={body,createElement:element,getElementById:()=>null};
 const s={partner:25,owned:{25:1},pkmsvvChapter7Seen:true,pkmsvvPowerItems:{}};
 const G={I18n:{lang:'vi'},DB:{save:s},DEX_BY:{25:{name:'Pikachu',types:['electric']}},Game:{state:'ui'}};
 vm.runInNewContext(src,{G,document:doc,setInterval(){},setTimeout(){},console});
 const api=G.PKMSVVSpecialPowerQA,walk=x=>[x,...x.children.flatMap(walk)];
 for(const lang of ['vi','en']){G.I18n.lang=lang;assert.equal(api.open(),true);const root=mounted.at(-1),nodes=walk(root);
  assert.equal(root.lang,lang);assert.equal(root.attrs['aria-label'],lang==='vi'?'Sức mạnh Đặc biệt':'Special Powers');
  assert.deepEqual(nodes.filter(x=>x.dataset.powerKind).map(x=>x.dataset.powerKind),['mega','dynamax','gigantamax','zmove','terastal']);
  assert.deepEqual(nodes.filter(x=>x.dataset.powerCatalog).map(x=>x.dataset.powerCatalog),['mega','dynamax','gigantamax','zmove','terastal']);
  assert.equal(root.dataset.powerMode,'research');
  assert.equal(nodes.filter(x=>Object.hasOwn(x.dataset,'powerEquip')||Object.hasOwn(x.dataset,'powerSpecies')).length,0,'Wiki is read-only and species-independent');
  assert.equal(nodes.filter(x=>Object.hasOwn(x.dataset,'gmaxStatus')).length,0,'no incompatible G-Max explanatory row');
  assert.equal(nodes.filter(x=>x.className==='pkmsvv-power-gmax-preview').length,0,'no preview for unavailable art');
  const texts=nodes.map(x=>x.textContent).join(' ');
  assert.match(texts,lang==='vi'?/Khám phá Solo/:/Solo Explore/);
  if(lang==='en')assert.doesNotMatch(texts,/Khám phá Solo|Hệ Mega hiện tại/);
  const snapshot=JSON.stringify(s),wikiText=texts;
  s.partner=6;const changedPartner=JSON.stringify(s);
  assert.equal(api.openResearch(),true);assert.equal(walk(mounted.at(-1)).map(x=>x.textContent).join(' '),wikiText,'Wiki is identical for any active Pokémon');
  assert.equal(JSON.stringify(s),changedPartner,'viewing Wiki never writes save');s.partner=25;
  assert.equal(JSON.stringify(s),snapshot);
  assert.equal(api.open({dex:25,fromBox:true}),true);
  const loadout=mounted.at(-1),controls=walk(loadout);
  assert.equal(loadout.dataset.powerMode,'loadout');assert.equal(loadout.dataset.powerDex,'25');
  assert.equal(controls.filter(x=>Object.hasOwn(x.dataset,'powerEquip')).length,5);
  assert.equal(controls.filter(x=>Object.hasOwn(x.dataset,'powerCatalog')||Object.hasOwn(x.dataset,'powerSpecies')||Object.hasOwn(x.dataset,'powerShop')).length,0);
  assert.equal(api.open({dex:999,fromBox:true}),false,'cannot open an unowned species loadout');
  assert.equal(JSON.stringify(s),snapshot);
 }
});

test('Power item catalogs show read-only ownership and all type crystals without changing saves',()=>{
 const {s,api}=fixture(),before=JSON.stringify(s);
 assert.equal(api.catalogEntries('dynamax',s).length,1);
 assert.equal(api.catalogEntries('zmove',s).length,18);
 assert.equal(api.catalogEntries('terastal',s).length,18);
 assert.equal(api.catalogEntries('zmove',s).filter(e=>e.owned).length,1);
 assert.equal(api.catalogEntries('terastal',s).filter(e=>e.owned).length,2);
 assert.equal(JSON.stringify(s),before);
});

test('Raid actor crystal comes from frozen roster, owner-based Tera and typed Z expiry',()=>{
 const {G,p,s,api}=fixture(),peer={dex:6,hp:100,maxHp:100,atk:2,atkMul:1,level:1,dead:false,remote:true,lanBot:true,_megaEnergy:100,mon:{types:['fire','flying']},x:0,y:0};
 G.PKMSVVQuickRegion.active=false;G.Game.state='playing';
 const loads=new Map([[p,['zmove','electric']],[peer,['terastal','fire']]]);
 G.PKMSVVRaidPartyQA={powerLoadout:q=>loads.get(q)?.[0],selectedPower:q=>loads.get(q)?.[0],powerType:q=>loads.get(q)?.[1],mirrorPower:()=>null};
 const original=JSON.stringify(s),e={x:0,y:0,hp:10000,types:['normal'],hurt(d){this.hp-=d;}},shots=[];
 Object.assign(p,{x:0,y:0,atk:1,level:1,mon:{types:['electric']}});
 G.EnemyMgr={queryCircle:()=>[e]};G.Types={mult:()=>1};G.Projectiles={spawn:q=>{shots.push(q);return q;},all:()=>shots,remove:q=>shots.splice(shots.indexOf(q),1)};
 assert(api.activate(peer));assert.equal(api.damageMultiplier(p,'fire',peer),1.8);assert.equal(api.damageMultiplier(p,'electric',peer),1);
 assert.equal(api.projectileMultiplier(p,{owner:peer,mtype:'fire',friendly:true,pkmsvvPowerLaunchFactor:1}),1.8);
 assert.equal(api.projectileMultiplier(p,{owner:peer,mtype:'ice',friendly:true,pkmsvvPowerLaunchFactor:1}),1);
 assert(api.activate(p));const after=e.hp;assert(after<10000);
 api.tick(p,.31);assert.equal(shots[0].owner,p);assert.equal(shots[0].mtype,'electric');assert.equal(shots[0].src.id,'z-power-electric');
 api.tick(p,15);assert(e.hp<after);assert.equal(api.state(p).cooldown,60);
 api.tick(peer,30);assert.equal(api.state(peer).cooldown,75);assert.equal(api.damageMultiplier(p,'fire',peer),1);
 assert.equal(JSON.stringify(s),original);
});

test('Actual activation of each alternative special power completes Chapter 9 exactly once',async()=>{
 for(const id of ['dynamax','gigantamax','zmove','terastal']){
  const {G,p,s,api}=fixture();
  s.pkmsvvChapter6Seen=true;s.tickets={t1:0,t10:0};s.pkmsvvChapterPurpleRewards={0:true,1:true,2:true,3:true,4:true,5:true,7:true,8:true,9:true};
  s.pkmsvvPowerItems['gigantamax:25']=true;
  G.PKMSVV_GMAX_ART={25:{dex:25,spriteId:5025,verified:true}};
  G.SPRITE_META={5025:{a:{Idle:1,Walk:1,Attack:1,Hurt:1}}};
  G.Sprites={Animator:class{constructor(dex,scale){this.dex=dex;this.scale=scale;}},bodyHeight:()=>36};
  Object.assign(p,{anim:{dex:25,scale:1,dir:0},bodyH:36,x:0,y:0,r:18,atk:2,level:10,mon:{types:['electric']}});
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-story.js'),'utf8'),{G,console});
  const story=G.PKMSVVStory;
  assert.equal(await api.equip(id,25),true,id);assert.equal(story.chapter9Completed(),false,'equipping is not use');
  G.Game.state='playing';p._megaEnergy=99;assert.equal(api.activate(p),false);assert.equal(story.chapter9Completed(),false);
  p._megaEnergy=100;assert.equal(api.activate(p),true,id);assert.equal(story.chapter9Completed(),true,id);
  assert.equal(s.tickets.t10,1);assert.equal(api.activate(p),false);assert.equal(s.tickets.t10,1);assert.equal(story.syncChapterPurpleRewards(),0);
 }
});

test('Mewtwo existing save loadout displays DMAX from zero charge, activates and hides outside allowed mode',()=>{
 const {G,p,s}=fixture();
 Object.assign(s,{partner:150,pkmsvvSelectedInstanceId:'b1-150-n',pkmsvvChapter7Seen:true,pkmsvvPowerItems:{dynamax:true},pkmsvvPowerLoadout:{150:'dynamax'}});
 s.owned[150]={at:1};p.dex=150;p._megaEnergy=0;
 G.DEX_BY[150]={name:'Mewtwo',types:['psychic']};
 const before=JSON.stringify(s),labels={'.pkmsvv-power-hud-kind':{},'.pkmsvv-mega-btn__label':{}},attrs={};
 let hud,refresh;
 const doc={body:{append(b){hud=b;b.isConnected=true;}},createElement(){return {style:{},dataset:{},querySelector:k=>labels[k],setAttribute(k,v){attrs[k]=v;}};}};
 G.Game.state='playing';
 vm.runInNewContext(src,{G,document:doc,setInterval(fn){refresh=fn;},console});
 refresh();assert.equal(hud.style.display,'flex');assert.equal(hud.dataset.powerKind,'dynamax');
 assert.equal(labels['.pkmsvv-power-hud-kind'].textContent,'DMAX');assert.equal(labels['.pkmsvv-mega-btn__label'].textContent,'0%');assert.equal(hud.disabled,true);
 p._megaEnergy=100;refresh();assert.equal(hud.disabled,false);assert.equal(labels['.pkmsvv-mega-btn__label'].textContent,'100%');
 hud.onclick({preventDefault(){},stopPropagation(){}});assert.equal(p._pkmsvvSpecialPowerActive,'dynamax');assert.equal(labels['.pkmsvv-mega-btn__label'].textContent,'12s');assert.equal(p.maxHp,200);
 G.PKMSVVSpecialPowerQA.tick(p,12);refresh();assert.equal(labels['.pkmsvv-mega-btn__label'].textContent,'80s');assert.equal(p.maxHp,100);
 G.Game.state='paused';refresh();assert.equal(hud.style.display,'none');
 G.Game.state='playing';G.Coop.active=true;refresh();assert.equal(hud.style.display,'none');
 assert.equal(JSON.stringify(s),before,'HUD and activation must not modify saved loadout');
});
test('special power HUD shares positioned desktop and mobile Mega selectors',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-mega-lucario.css'),'utf8');
 assert.match(css,/#pkmsvv-special-power-button\.pkmsvv-mega-btn\s*\{[^}]*position:fixed/);
 assert.match(css,/body\.touch #pkmsvv-special-power-button\.pkmsvv-mega-btn/);
 assert.match(css,/@media\(max-width:600px\)\s*\{[^}]*#pkmsvv-special-power-button\.pkmsvv-mega-btn/);
});

test('All power types validate compatibility, actual variant art and unlock; invalid old saves remain untouched',async()=>{
 const {G,p,s,api}=fixture();s.owned[12]={at:1};G.DEX_BY[12]={name:'Butterfree',types:['bug','flying']};
 s.pkmsvvPowerLoadout={12:'mega',25:'mega'};
 const before=JSON.stringify(s);
 assert.equal(api.powerStatus(s,'mega',12),'incompatible');assert.equal(api.powerStatus(s,'mega',25),'incompatible');
 assert.equal(api.selected(s,12),null);assert.equal(api.selected(s,25),null);
 assert.equal(await api.equip('mega',12),false);assert.equal(await api.equip('mega',25),false);
 assert.equal(api.selected(s,6),'mega');assert.equal(api.powerStatus(s,'mega',6,true),'unavailable');
 assert.equal(await api.equip('mega',6,undefined,true),false);
 assert.equal(api.powerStatus(s,'gigantamax',12),Object.hasOwn(api.GMAX,12)?'unavailable':'incompatible');
 assert.equal(await api.equip('gigantamax',12),false);assert.equal(api.powerStatus(s,'zmove',12),'locked');
 assert.equal(await api.equip('zmove',12,'electric'),false);assert.equal(await api.equip('unknown',12),false);
 assert.equal(JSON.stringify(s),before);
 delete s.megaStones.charizarditex;assert.equal(api.powerStatus(s,'mega',6),'locked');assert.equal(api.selected(s,6),null);
 assert.equal(await api.equip('dynamax',12),true);assert.equal(api.selected(s,12),'dynamax');
 assert.equal(await api.equip('terastal',12,'fire'),true);assert.equal(api.selected(s,12),'terastal');
 s.pkmsvvPowerItems['zmove:bug']=true;assert.equal(await api.equip('zmove',12,'bug'),true);assert.equal(api.selected(s,12),'zmove');
 s.pkmsvvPowerItems['gigantamax:25']=true;G.PKMSVV_GMAX_ART={25:{dex:25,spriteId:5025,verified:true}};
 G.SPRITE_META={5025:{a:{Idle:1,Walk:1,Attack:1,Hurt:1}}};G.Sprites={Animator:class{},hasShiny:()=>false};
 assert.equal(await api.equip('gigantamax',25),true);assert.equal(api.selected(s,25,false),'gigantamax');
 assert.equal(api.powerStatus(s,'gigantamax',25,true),'unavailable');assert.equal(api.selected(s,25,true),null);
 assert.equal(await api.equip('gigantamax',25,undefined,true),false);p.shiny=true;G.Game.state='playing';
 assert.equal(api.state(p).id,null);assert.equal(api.canActivate(p),false);assert.equal(api.allowsMega(p),false);
 p.regionalIdentity={formId:'qa'};assert.equal(api.state(p),null);assert.equal(api.allowsMega(p),false);
});
