/* Isolated native Mewtwo and Rayquaza combat pilot. Uses actual Game/Enemy/Combat/Hazards.
 * Separate practice/reward routes and optional three native local AI allies.
 * Source-level endRun guard is installed only in QA build. */
(function(){
 'use strict';
 const LIMIT=480,LOCK=1.25,FLOORS=Object.freeze([.65,.30,0]),HP_MULTIPLIER=2;
 const PROFILES=Object.freeze({
  normal:Object.freeze({hp:4800*HP_MULTIPLIER,dmg:26,spd:92}),
  shiny:Object.freeze({hp:7200*HP_MULTIPLIER,dmg:34,spd:101})
 });
 // Distinct species profiles, immutable across the encounter. All values
 // are PKMSVV Raid balance candidates, not canonical main-series stats.
 function profile(dex,name,type,behavior,hp,dmg,spd,phase1,signatures,color){
  const normal=Object.freeze({hp:hp*HP_MULTIPLIER,dmg,spd}),shiny=Object.freeze({hp:Math.round(hp*1.5)*HP_MULTIPLIER,dmg:Math.round(dmg*1.3),spd:Math.round(spd*1.1)});
  return Object.freeze({dex,name,type,behavior,profiles:Object.freeze({normal,shiny}),phase1:Object.freeze(phase1),signatures:Object.freeze(signatures),color});
 }
 // Native phase floors and eight-minute cap remain identical for every boss.
 const BOSSES=Object.freeze({
  150:Object.freeze({dex:150,name:'Mewtwo',type:'psychic',behavior:'ranged',profiles:PROFILES}),
  384:Object.freeze({dex:384,name:'Rayquaza',type:'dragon',behavior:'charger',profiles:Object.freeze({
   normal:Object.freeze({hp:6000*HP_MULTIPLIER,dmg:30,spd:104}),
   shiny:Object.freeze({hp:9000*HP_MULTIPLIER,dmg:39,spd:115})
  })}),
  144:profile(144,'Articuno','ice','ranged',5000,26,96,['beam','volley'],['Blizzard','Sheer Cold'],'#a6e8ff'),
  145:profile(145,'Zapdos','electric','charger',4900,28,112,['dash','volley'],['Thunder','Discharge'],'#f6d94f'),
  146:profile(146,'Moltres','fire','ranged',5100,29,102,['nova','leap'],['Heat Wave','Fire Blast'],'#ff9460'),
  249:profile(249,'Lugia','flying','ranged',6500,27,92,['beam','nova'],['Aeroblast','Hurricane'],'#b4dbea'),
  250:profile(250,'Ho-Oh','fire','charger',6300,31,98,['dash','rain'],['Sacred Fire','Brave Bird'],'#ffb44e'),
  382:profile(382,'Kyogre','water','ranged',6600,30,86,['beam','rain'],['Origin Pulse','Water Spout'],'#71b4ff'),
  383:profile(383,'Groudon','ground','charger',7000,32,80,['slam','dash'],['Precipice Blades','Earthquake'],'#db9863'),
  483:profile(483,'Dialga','steel','ranged',6900,32,86,['volley','slam'],['Roar of Time','Flash Cannon'],'#95bbff'),
  484:profile(484,'Palkia','water','charger',6400,33,100,['dash','beam'],['Spacial Rend','Hydro Pump'],'#e4acf5'),
  487:profile(487,'Giratina','ghost','charger',7200,30,93,['leap','nova'],['Shadow Force','Dragon Pulse'],'#c3a0f6'),
  643:profile(643,'Reshiram','fire','ranged',6800,31,94,['beam','rain'],['Blue Flare','Fusion Flare'],'#71cfff'),
  644:profile(644,'Zekrom','electric','charger',6900,32,108,['dash','volley'],['Bolt Strike','Fusion Bolt'],'#6bb8ff'),
  646:profile(646,'Kyurem','ice','ranged',7200,32,88,['beam','nova'],['Glaciate','Ice Beam'],'#b9eaff'),
  716:profile(716,'Xerneas','fairy','ranged',6500,29,100,['nova','beam'],['Geomancy','Moonblast'],'#f5b6ff'),
  717:profile(717,'Yveltal','dark','ranged',6800,31,103,['beam','leap'],['Oblivion Wing','Dark Pulse'],'#e36b83'),
  718:profile(718,'Zygarde','ground','charger',7400,31,88,['slam','dash'],['Thousand Arrows','Lands Wrath'],'#75ed83'),
  791:profile(791,'Solgaleo','steel','charger',7100,32,105,['dash','nova'],['Sunsteel Strike','Psychic Fangs'],'#ffcd6e'),
  792:profile(792,'Lunala','ghost','ranged',6800,31,94,['beam','volley'],['Moongeist Beam','Moonblast'],'#b1a2ff'),
  800:profile(800,'Necrozma','psychic','ranged',7100,33,91,['volley','beam'],['Prismatic Laser','Photon Geyser'],'#f5ceff'),
  888:profile(888,'Zacian','fairy','charger',6800,32,117,['dash','leap'],['Behemoth Blade','Sacred Sword'],'#86dfff'),
  889:profile(889,'Zamazenta','fighting','charger',7300,30,104,['slam','dash'],['Behemoth Bash','Close Combat'],'#f99791'),
  890:profile(890,'Eternatus','poison','ranged',7400,33,88,['beam','rain'],['Dynamax Cannon','Eternabeam'],'#c077f5'),
  1024:profile(1024,'Terapagos','normal','ranged',6700,31,92,['volley','nova'],['Tera Starstorm','Ancient Power'],'#92f2e5'),
  1007:profile(1007,'Koraidon','fighting','charger',7200,32,110,['dash','slam'],['Collision Course','Dragon Claw'],'#f28c6b'),
  1008:profile(1008,'Miraidon','electric','charger',7000,33,110,['dash','beam'],['Electro Drift','Dragon Pulse'],'#8fb9ff')
 });
 function bossProfile(dex,variant){
  if(!Number.isSafeInteger(dex)||!Object.hasOwn(BOSSES,dex)||!Object.hasOwn(PROFILES,variant))return null;
  const b=BOSSES[dex];return {...b,...b.profiles[variant]};
 }
 // Real hazard geometry for Rayquaza's distinctive phase 2/3 signature.
 // All positions are frozen at cast start; no homing instant damage. Gaps
 // between zones/beams and >=1.15s warning leave a dodge route.
 function dragonPattern(phase,shiny,boss,target,damage){
  if(![2,3].includes(phase)||!Number.isFinite(damage)||damage<=0||
     ![boss?.x,boss?.y,target?.x,target?.y].every(Number.isFinite))return [];
  const angle=Math.atan2(target.y-boss.y,target.x-boss.x);
  const color='#bfa3ff',common={type:'dragon',color,pkmsvvRaidSignature:phase===2?'draco-meteor':'dragon-ascent'};
  if(phase===2){
   // A line of three/five fixed impact points, staggered warning times.
   const offsets=shiny?[-144,-72,0,72,144]:[-95,0,95];
   return offsets.map((d,i)=>({...common,kind:'zone',x:target.x-Math.sin(angle)*d,y:target.y+Math.cos(angle)*d,r:shiny?38:42,delay:1.2+Math.abs(i-(offsets.length-1)/2)*.18,dmg:damage*1.05,vis:'pillar'}));
  }
  const count=shiny?5:3;
  return Array.from({length:count},(_,i)=>({...common,kind:'beam',x:boss.x,y:boss.y,angle:angle+(i-(count-1)/2)*.46,len:440,w:shiny?33:30,delay:1.15,dmg:damage*1.17}));
 }
 // Freeze target/boss positions once per cast. New bosses use distinct
 // staggered geometry; no instantaneous damage, invisible hits, or OHKO.
 // All shapes use native Hazards and the existing LAN visual allowlist.
 function signaturePattern(dex,phase,shiny,boss,target,damage){
  if(dex===384)return dragonPattern(phase,shiny,boss,target,damage);
  const b=BOSSES[dex];
  if(!b?.signatures||![2,3].includes(phase)||!Number.isFinite(damage)||damage<=0||
    ![boss?.x,boss?.y,target?.x,target?.y].every(Number.isFinite))return [];
  const angle=Math.atan2(target.y-boss.y,target.x-boss.x),cx=Math.cos(angle),cy=Math.sin(angle);
  const x=target.x,y=target.y,n=shiny?5:3,rows=[];
  const signature=b.signatures[phase-2].toLowerCase().replaceAll(' ','-');
  const signatureTypes={
   483:['dragon','steel'],484:['dragon','water'],487:['ghost','dragon'],
   717:['flying','dark'],791:['steel','psychic'],792:['ghost','fairy'],
   888:['steel','fighting'],889:['steel','fighting'],890:['dragon','dragon'],1024:['normal','rock'],1007:['fighting','dragon'],1008:['electric','dragon']
  };
  const type=signatureTypes[dex]?.[phase-2]||b.type;
  const common={type,color:b.color,pkmsvvRaidSignature:signature};
  const pos=(ox,oy)=>({x:x+cx*ox-cy*oy,y:y+cy*ox+cx*oy});
  const zone=(px,py,r,delay,m=1)=>rows.push({...common,kind:'zone',x:px,y:py,r,delay,dmg:damage*m,vis:'pillar'});
  const beam=(px,py,a,len,w,delay,m=1)=>rows.push({...common,kind:'beam',x:px,y:py,angle:Math.atan2(Math.sin(a),Math.cos(a)),len,w,delay,dmg:damage*m});
  const ring=(px,py,count,radius,size,delay,step=.12,turn=0)=>{
   for(let i=0;i<count;i++){const a=angle+turn+i*Math.PI*2/count;zone(px+Math.cos(a)*radius,py+Math.sin(a)*radius,size,delay+i*step,1.06);}
  };
  const lane=(ox,oy,len,w,delay,m=1,a=angle)=>{const p=pos(ox,oy);beam(p.x,p.y,a,len,w,delay,m);};
  switch(dex){
   case 144:
    if(phase===2){zone(x,y,40,1.2);ring(x,y,n+2,116,34,1.45,.13);}
    else{for(let i=0;i<n;i++)lane(-180,(i-(n-1)/2)*83,390,32,1.45+(i%2)*.28,1.15);}
    break;
   case 145:
    if(phase===2){for(let i=0;i<n+2;i++){const p=pos((i-(n+1)/2)*48,i%2?65:-65);zone(p.x,p.y,35,1.2+i*.16,1.12);}}
    else{for(let i=0;i<n+3;i++)beam(boss.x,boss.y,angle+i*Math.PI*2/(n+3),385,26,1.3+(i%2)*.24,1.12);}
    break;
   case 146:
    if(phase===2){for(let i=0;i<n;i++){const p=pos((i-(n-1)/2)*65,i%2?78:-78);zone(p.x,p.y,43,1.3+i*.18,1.12);}}
    else{zone(x,y,47,1.35,1.18);for(let i=0;i<n;i++){const a=angle+i*Math.PI*2/n;zone(x+Math.cos(a)*100,y+Math.sin(a)*100,36,1.8,1.14);}}
    break;
   case 249:
    if(phase===2){for(let i=0;i<n;i++)beam(boss.x,boss.y,angle+(i-(n-1)/2)*.25,520,23,1.32+Math.abs(i-(n-1)/2)*.13,1.17);}
    else{ring(x,y,n+4,125,32,1.2,.2,.55);zone(x,y,48,2.45,1.12);}
    break;
   case 250:
    if(phase===2){ring(boss.x,boss.y,n+3,130,42,1.3,.1);zone(x,y,42,1.75,1.16);}
    else{for(let i=0;i<n;i++)lane(-210,(i-(n-1)/2)*102,420,38,1.2+i*.22,1.2);}
    break;
   case 382:
    if(phase===2){for(let i=0;i<n;i++)lane(-245,(i-(n-1)/2)*94,490,36,1.38,1.15);}
    else{ring(x,y,n+1,84,32,1.25,.06);ring(x,y,n+3,166,40,2,.06,.6);}
    break;
   case 383:
    if(phase===2){for(let i=0;i<n+4;i++){const p=pos(-144+i*48,i%2?34:-34);zone(p.x,p.y,34,1.2+i*.14,1.12);}}
    else{zone(boss.x,boss.y,72,1.3,1.18);ring(boss.x,boss.y,n+3,162,47,1.9,.05);ring(boss.x,boss.y,n+5,270,45,2.55,.03,.3);}
    break;
   case 483:
    if(phase===2){zone(x,y,60,2.05,1.3);ring(x,y,n+1,135,36,1.25,.09);}
    else{for(let i=0;i<n;i++)beam(boss.x,boss.y,angle+(i-(n-1)/2)*.38,500,29,1.4+i*.22,1.2);}
    break;
   case 484:
    if(phase===2){for(let i=0;i<n;i++)lane(-145,(i-(n-1)/2)*96,360,26,1.4+(i%2)*.35,1.17,angle+Math.PI/3);}
    else{beam(boss.x,boss.y,angle,555,48,1.55,1.23);for(let i=0;i<n;i++){const p=pos(70+i*36,i%2?82:-82);zone(p.x,p.y,35,1.85+i*.12,1.08);}}
    break;
   case 487:
    if(phase===2){ring(x,y,n,105,39,1.2,.2,.4);zone(x,y,58,2.35,1.22);}
    else{for(let i=0;i<n+2;i++)beam(boss.x,boss.y,angle+(i-(n+1)/2)*.39,470,27,1.3+i*.17,1.15);zone(x,y,36,2.6,1.15);}
    break;
   case 643:
    // Blue fire sweeps across fixed targets; a second wave expands outward.
    if(phase===2){for(let i=0;i<n+2;i++){const p=pos(-105+i*52,i%2?52:-52);zone(p.x,p.y,39,1.24+i*.15,1.12);}}
    else{ring(x,y,n+2,106,39,1.36,.11,.22);ring(x,y,n+4,208,43,2.12,.05,.48);}
    break;
   case 644:
    if(phase===2){beam(boss.x,boss.y,angle,490,39,1.4,1.2);for(let i=0;i<n;i++){const p=pos(-85+i*78,i%2?66:-66);zone(p.x,p.y,33,1.62+i*.11,1.09);}}
    else{for(let i=0;i<n+2;i++)lane(-200,(i-(n+1)/2)*72,410,24,1.26+i*.16,1.13);}
    break;
   case 646:
    if(phase===2){for(let j=0;j<2;j++)ring(x,y,n+2,90+j*100,34+j*5,1.28+j*.8,.08,j*.5);}
    else{for(let i=0;i<n;i++)beam(boss.x,boss.y,angle+(i-(n-1)/2)*.31,540,35,1.55+i*.15,1.14);}
    break;
   case 716:
    if(phase===2){ring(boss.x,boss.y,n+3,145,34,1.32,.13,.12);ring(x,y,n,79,26,2.32,.09,.8);}
    else{zone(x,y,52,1.86,1.19);ring(x,y,n+2,148,29,1.25,.08,.32);}
    break;
   case 717:
    if(phase===2){for(let i=0;i<n;i++)lane(-190,(i-(n-1)/2)*112,460,31,1.3+Math.abs(i-(n-1)/2)*.21,1.16,angle-.3);}
    else{ring(boss.x,boss.y,n+1,155,41,1.21,.14,.7);ring(x,y,n+1,72,29,2.25,.06,.11);}
    break;
   case 718:
    if(phase===2){for(let i=0;i<n+2;i++){const p=pos((i-(n+1)/2)*54,(i%3-1)*95);zone(p.x,p.y,32,1.22+i*.13,1.14);}}
    else{for(let i=0;i<n;i++)lane(-180,(i-(n-1)/2)*105,380,28,1.48+i*.12,1.16,angle+Math.PI/2);}
    break;
   case 791:
    if(phase===2){beam(boss.x,boss.y,angle,510,38,1.36,1.17);ring(x,y,n+2,118,37,1.84,.09,.63);}
    else{for(let i=0;i<n+1;i++){const p=pos(100*Math.cos(i*Math.PI/3),100*Math.sin(i*Math.PI/3));beam(p.x,p.y,angle+Math.PI+i*.62,225,27,1.29+i*.15,1.12);}}
    break;
   case 792:
    if(phase===2){for(let i=0;i<n+2;i++)beam(boss.x,boss.y,angle+(i-(n+1)/2)*.29,565,22,1.37+Math.abs(i-(n+1)/2)*.16,1.16);}
    else{ring(x,y,n+3,103,28,1.31,.12,.9);zone(x,y,50,2.55,1.2);}
    break;
   case 800:
    if(phase===2){for(let i=0;i<n+4;i++)beam(boss.x,boss.y,angle+i*2*Math.PI/(n+4),510,23,1.35+(i%3)*.32,1.16);}
    else{for(let i=0;i<n;i++){const p=pos((i-(n-1)/2)*92,0);zone(p.x,p.y,46,1.5+Math.abs(i-(n-1)/2)*.22,1.15);}ring(x,y,n+1,185,33,2.28,.07);}
    break;
   case 888:
    if(phase===2){for(let i=0;i<n;i++)lane(-220,(i-(n-1)/2)*89,480,30,1.22+i*.18,1.18,angle+.18);}
    else{for(let i=0;i<n+2;i++)beam(boss.x,boss.y,angle+(i-(n+1)/2)*.52,315,37,1.32+i*.15,1.16);}
    break;
   case 889:
    if(phase===2){zone(boss.x,boss.y,65,1.5,1.18);ring(boss.x,boss.y,n+4,194,38,2.02,.07,.2);}
    else{for(let i=0;i<n+2;i++){const p=pos(-95+i*46,(i%2?1:-1)*48);zone(p.x,p.y,40,1.18+i*.24,1.13);}}
    break;
   case 890:
    if(phase===2){beam(boss.x,boss.y,angle,680,56,1.85,1.23);for(let i=0;i<n;i++)lane(-180,(i-(n-1)/2)*130+65,470,24,2.3+(i%2)*.25,1.06);}
    else{ring(x,y,n+2,126,42,1.4,.09,.45);for(let i=0;i<n;i++)beam(boss.x,boss.y,angle+(i-(n-1)/2)*.43,610,31,2.12+i*.12,1.18);}
    break;
   case 1024:
    if(phase===2){ring(x,y,n+3,119,34,1.3,.17,.35);ring(boss.x,boss.y,n+1,195,31,2.35,.08,.65);}
    else{for(let i=0;i<n+2;i++){const p=pos((i%3-1)*105,(Math.floor(i/3)-.5)*116);zone(p.x,p.y,36,1.42+i*.17,1.15);}}
    break;
   case 1007:
    // Collision Course: fixed charge lane followed by staggered impacts.
    if(phase===2){beam(boss.x,boss.y,angle,545,43,1.38,1.19);for(let i=0;i<n;i++){const p=pos(-132+i*65,(i%2?1:-1)*69);zone(p.x,p.y,44,1.55+i*.19,1.12);}}
    else{for(let i=0;i<n+2;i++)beam(boss.x,boss.y,angle+(i-(n+1)/2)*.42,365,33,1.26+i*.18,1.18);ring(x,y,n,134,31,2.45,.06,.31);}
    break;
   case 1008:
    // Electro Drift: angled lanes and delayed electric impact points.
    if(phase===2){for(let i=0;i<n;i++)lane(-220,(i-(n-1)/2)*108,550,29,1.31+i*.16,1.16,angle+(i%2?.32:-.32));ring(x,y,n+1,116,30,2.18,.07,.42);}
    else{for(let i=0;i<n+2;i++)beam(boss.x,boss.y,angle+(i-(n+1)/2)*.34,590,27,1.54+(i%3)*.25,1.17);zone(x,y,44,2.65,1.14);}
    break;
  }
  // Network validation caps 32 hazards, beam length <=1200 and radius <=500.
  return rows;
 }
 const phaseHp=(max,phase)=>Math.round(max*(FLOORS[phase-1]??0));
 function boundedDamage(amount,hp,max,phase,shield=0){
  if(!Number.isFinite(amount)||amount<=0)return 0;
  return phase<3?Math.min(amount,Math.max(1,hp-phaseHp(max,phase)+Math.max(0,shield||0))):amount;
 }
 // Per-Raid ledger, keyed by actor identity instead of species.
 function createDamageBook(actors){
  const rows=new Map(actors.map((actor,index)=>[actor,{dex:actor.dex,name:String(actor.mon?.name||actor.dex),ally:index!==0,peer:actor.pkmsvvRaidPeer===true,uid:actor.pkmsvvRaidPeer?actor.uid:null,moves:new Map()}]));
  function record(actor,move,before,after){
   const row=rows.get(actor),id=move?.id;
   if(!row||typeof id!=='string'||!id||id.length>96||!Number.isFinite(before)||!Number.isFinite(after)||before<=0)return false;
   const damage=Math.max(0,before-Math.max(0,after));
   if(!damage)return false;
   let entry=row.moves.get(id);
   if(!entry){if(row.moves.size>=256)return false;entry={id,name:String(move.name||id),damage:0,hits:0};row.moves.set(id,entry);}
   entry.damage+=damage;entry.hits++;return true;
  }
  function snapshot(){
   return Array.from(rows.values(),row=>{
    const moves=Array.from(row.moves.values(),m=>({...m})).sort((a,b)=>b.damage-a.damage||a.id.localeCompare(b.id));
    return {dex:row.dex,name:row.name,ally:row.ally,...(row.peer?{peer:true,uid:row.uid}: {}),total:moves.reduce((sum,m)=>sum+m.damage,0),moves};
   });
  }
  return {record,snapshot};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={LIMIT,LOCK,FLOORS,HP_MULTIPLIER,PROFILES,BOSSES,bossProfile,dragonPattern,signaturePattern,phaseHp,boundedDamage,createDamageBook};
 if(typeof G==='undefined'||typeof document==='undefined'||!G.PKMSVVLegendaryRaidQA)return;
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 let run=null,last=null,pending=null,awaitingAward=false,lastLanSnapshot=null;
 const idleMenu=()=>G.Game?.state==='ui'&&G.UI?.isOpen?.('scr-menu')===true;
 const otherMode=()=>!!(G.Coop?.active||G.Coop?.isHost||G.Social?.room||G.Royale?.active||G.EggRush?.active||G.PKMSVVQuickRegion?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVArenaPvp?.active||G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session);
 function canStart(dex,variant,reward=false,party=false,encounter=false){
  if(typeof party!=='boolean'||party&&!G.PKMSVVRaidPartyQA?.available())return false;
  if(run||pending||awaitingAward||!idleMenu()||otherMode()||G.DB?.mode!=='local'||G.DB?.guest||!G.PKMSVVStory?.endgameUnlocked?.()||!bossProfile(dex,variant))return false;
  const s=G.DB.save,c=G.PKMSVVLegendaryRaidQA.catalog().find(x=>x.dex===dex);
  if(!(s?.owned?.[s.partner]&&G.DEX_BY?.[s.partner]&&c?.normal&&(variant==='normal'||(encounter===true?c.shiny:c.hunt))))return false;
  if(reward===true){
   if(pending||!globalThis.crypto?.getRandomValues||!G.Shop?.transaction||!G.PKMSVVLegendaryRaidRewardsQA)return false;
   try{G.PKMSVVLegendaryRaidRewardsQA.validateProfile(s);}catch(_){return false;}
   return encounter===true||(variant==='normal'?c.progress==='normal':c.progress==='hunt');
  }
  return reward===false;
 }
 function clearCombat(){
  G.EnemyMgr?.clear?.();G.Pickups?.clear?.();G.Projectiles?.clear?.();G.Combat?.clearFields?.();G.Hazards?.clear?.();
 }
 function valid(s){return !!s&&s===run&&s.profile===G.DB?.save&&s.player===G.Game?.player;}
 // Called just after native Enemy.hurt, before other on-hit effects.
 function recordSkillHit(actor,enemy,move,before){
  const s=run;
  if(!valid(s)||s.boss!==enemy||s.ending||!s.damageBook)return false;
  const credited=s.damageBook.record(actor,move,before,enemy.hp);
  if(credited&&s.lan&&!s.mirror&&!String(move?.id||'').startsWith('z-power-')&&G.PKMSVVRaidPartyQA.authority(actor))G.PKMSVVMegaPhase3?.addEnergy(actor,G.PKMSVVMegaPhase3.HIT_ENERGY);
  return credited;
 }
 // Read-only, detached live ledger for native QA; never grants rewards.
 function liveSkillStats(){return valid(run)&&run.damageBook?run.damageBook.snapshot():[];}
 // Pure visual snapshot of native Host hazards/projectiles. No damage,
 // reward, owner object, arbitrary VFX config or executable event travels.
 const visualAnims=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'];
 const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 const colorOf=c=>typeof c==='string'&&/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)?c:'#bfa3ff';
 const typeOf=(t,fallback='normal')=>typeof t==='string'&&/^[a-z-]{1,24}$/.test(t)?t:fallback;
 function captureVisuals(s){
  const e=s.boss;
  if(!s.hazardIds){s.hazardIds=new WeakMap();s.nextHazardId=0;}
  const hazards=[];
  for(const h of G.Hazards.all){
   if(hazards.length>=32)break;
   if(!['zone','beam'].includes(h.kind)||!bounded(h.x,-3000,3000)||!bounded(h.y,-3000,3000)||!bounded(h.delay,.01,10)||!bounded(h.t,0,h.delay+2)||
      (h.kind==='zone'?!bounded(h.r,1,500):!bounded(h.angle,-10,10)||!bounded(h.len,1,1200)||!bounded(h.w,1,300)))continue;
   if(!s.hazardIds.has(h))s.hazardIds.set(h,++s.nextHazardId);
   hazards.push({id:s.hazardIds.get(h),kind:h.kind,x:h.x,y:h.y,t:h.t,delay:h.delay,hit:!!h.hit,
    color:colorOf(h.color),type:typeOf(h.type,s.stats.type),vis:h.vis==='pillar'?'pillar':null,
    ...(h.kind==='zone'?{r:h.r}:{angle:h.angle,len:h.len,w:h.w})});
  }
  const projectiles=[];
  for(const p of G.Projectiles.all()){
   if(projectiles.length>=128)break;
   if(!Number.isSafeInteger(p.id)||p.id<1||p.id>1e9||!bounded(p.x,-3000,3000)||!bounded(p.y,-3000,3000)||
      !bounded(p.vx,-10000,10000)||!bounded(p.vy,-10000,10000)||!bounded(p.r,1,128)||
      !bounded(p.t,0,480)||(!p.orb&&(!bounded(p.life,.001,120)||p.t>p.life)))continue;
   const move=typeof p.src?.id==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(p.src.id)?p.src.id:null;
   projectiles.push({id:p.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,r:p.r,t:p.t,life:p.orb?0:p.life,orb:!!p.orb,
    oa:bounded(p.oa,-10000,10000)?p.oa:0,friendly:!!p.friendly,color:colorOf(p.color),
    type:typeOf(p.mtype||p.src?.type,p.friendly?'normal':s.stats.type),move,...(p.pkmsvvZRoll===true&&p.friendly&&!p.orb?{zRoll:true}: {})});
  }
  return {anim:visualAnims.includes(e.anim.cur)?e.anim.cur:'Idle',dir:bounded(e.anim.dir,0,7)?Math.floor(e.anim.dir):0,hazards,projectiles};
 }
 function applyVisuals(s,v){
  if(!v||!Array.isArray(v.hazards)||v.hazards.length>32||!Array.isArray(v.projectiles)||v.projectiles.length>128)return;
  const e=s.boss,anim=G.Coop.ANIMS.indexOf(v.anim);
  if(anim>=0)e.net.anim=anim;
  if(Number.isInteger(v.dir)&&v.dir>=0&&v.dir<=7)e.net.dir=v.dir;
  if(!s.visualHits)s.visualHits=new Set();
  G.Hazards.clear();
  for(const h of v.hazards){
   // The LAN relay has already rebuilt the allowlisted descriptor.
   // No native hazard update runs in the mirror. Impacts invoke FX only.
   const visual={...h,dmg:0,pct:0,pure:false,pkmsvvRaidVisual:true};
   if(h.hit){
    if(!s.visualHits.has(h.id)&&s.visualHits.size<4096){
     s.visualHits.add(h.id);G.Hazards.raidVisualImpact?.(visual);
    }
   }else G.Hazards.add(visual,true);
  }
  G.Projectiles.clear();
  for(const p of v.projectiles){
   const move=p.move&&G.Moves.BY_ID[p.move],vis=move?G.VFX.forMove(move):G.VFX.forType(p.type);
   G.Projectiles.spawn({...p,life:p.orb?Infinity:p.life,dmg:0,ghost:true,vis,pkmsvvRaidVisual:true,...(p.zRoll===true?{pkmsvvZRoll:true}: {})});
  }
 }
 // Read-only host state of the actual native actor; never settlement proof.
 function nativeSnapshot(s,terminal=null){
  const e=s?.boss;
  if(!valid(s)||s.mirror||!e||e.remote||(!terminal&&(e.dead||e.hp<=0||s.elapsed>=LIMIT)))return null;
  return {dex:s.dex,variant:s.variant,bossId:e.id,hp:Math.max(0,e.hp),maxHp:e.maxHp,
   phase:s.phase,x:e.x,y:e.y,lock:s.lock,elapsed:Math.min(LIMIT,s.elapsed),terminal,...(s.lan?{team:G.PKMSVVRaidPartyQA.team()}: {}),...(G.PKMSVVRaidSocketQA?{visuals:terminal?{anim:'Idle',dir:0,hazards:[],projectiles:[]}:captureVisuals(s)}: {})};
 }
 function lanSnapshot(){return run?nativeSnapshot(run):lastLanSnapshot&&{...lastLanSnapshot};}
 // Guest view uses a genuine remote Enemy actor, not another autonomous
 // boss. Incoming snapshots own HP, status and the terminal outcome.
 function applyLanView(frame){
  const s=run,e=s?.boss;
  if(!valid(s)||!s.mirror||!e?.remote||s.ending||!frame||frame.dex!==s.dex||frame.variant!==s.variant||
     frame.bossId!==e.id||frame.maxHp!==e.maxHp||frame.seq<=s.mirrorSeq||frame.phase<s.phase||
     frame.hp>e.hp||frame.elapsed<s.elapsed)return false;
  if(s.lan&&!G.PKMSVVRaidPartyQA.applyTeam(frame.team))return false;
  s.mirrorSeq=frame.seq;s.phase=frame.phase;s.lock=frame.lock;s.elapsed=frame.elapsed;
  e.hp=frame.hp;e.x=frame.x;e.y=frame.y;
  Object.assign(e.net,{x:frame.x,y:frame.y,vx:0,vy:0,age:0});
  applyVisuals(s,frame.visuals);
  paint(s);
  if(frame.terminal)finish(s,frame.terminal);
  return true;
 }
 function startLanView(frame,lan=null){
  if(!frame||frame.terminal||!start(frame.dex,frame.variant,false,false,lan,true))return false;
  const s=run;
  try{
   s.mirror=true;s.mirrorSeq=0;
   G.EnemyMgr.clear();
   const e=G.EnemyMgr.addRemote({id:frame.bossId,dex:frame.dex,hp:frame.maxHp,x:frame.x,y:frame.y,
    boss:true,shiny:frame.variant==='shiny',dmg:0,beh:s.stats.behavior});
   if(!e||!e.remote||e.id!==frame.bossId||e.dex!==frame.dex)throw Error('Native Raid remote actor failed');
   s.boss=e;e.pkmsvvRaidPractice=true;e.pkmsvvRaidMirror=true;e.atkType=s.stats.type;
   for(const key of ['hurt','die','applyBurn','applyPoison','applySlow','applyStun','applySleep'])e[key]=()=>{};
   s.player.moves=[];s.player.slots=[];G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();
   if(lan){
    if(!G.PKMSVVRaidPartyQA.startPeers(s.player,e,lan.members,lan.uid,true))throw Error('Native guest roster failed');
    // Guest renders Host coordinates and HP, never runs local movement or damage.
    s.player.update=function(dt){
     if(G.PKMSVVRaidPartyQA.mirrorPower(this)?.ready&&(G.Input?.tap?.('digit5')||G.Input?.tap?.('numpad5')||G.Input?.tap?.('pkmsvv-mega')))G.PKMSVVSpecialPowerQA.activate(this);
     this.anim.update(dt);
    };
    // Host snapshots own HP and revival; local passive or native callbacks
    // cannot change the replica between authoritative frames.
    for(const p of [s.player,...G.PKMSVVRaidPartyQA.actors()])for(const key of ['hurt','heal','revive'])p[key]=()=>{};
    document.getElementById('pkmsvv-raid-practice-hud')?.remove();makeHUD(s);
   }
   if(!applyLanView(frame))throw Error('Initial Raid view rejected');
   return true;
  }catch(err){console.warn('[Raid LAN view]',err);cleanup(s);G.Game.toUI();G.Flow.goMenu();return false;}
 }
 function cleanup(s){
  if(s!==run)return;
  G.PKMSVVRaidPartyQA?.stop();run=null;document.getElementById('pkmsvv-raid-practice-hud')?.remove();
  clearCombat();G.World?.setArena?.(null);
  if(Number.isFinite(s.biome))G.World?.setBiome?.(s.biome,true);
 }
 function secureDraw(encounter=false){
  const bytes=globalThis.crypto.getRandomValues(new Uint8Array(16));
  const receipt=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  return encounter?{receipt}:{receipt,roll:globalThis.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296};
 }
 function saveAward(s,request){
  if(G.DB?.save!==s||G.DB.guest||G.DB.mode!=='local')return null;
  return G.PKMSVVLegendaryRaidRewardsQA?.settle(s,request,G.DB,G.Shop)||null;
 }
 // Retry the SAME pre-rolled receipt after a local save error. No reroll,
 // no duplicate award, no new rewarded battle while a receipt is pending.
 function retryAward(){
  if(run||!pending||!idleMenu()||G.DB.save!==pending.profile)return false;
  const result=saveAward(pending.profile,pending.request);
  if(!result)return false;
  last=Object.freeze({...pending.result,reward:result,rewardPending:false});pending=null;return true;
 }
 function discardAward(){
  if(run||!pending||!idleMenu())return false;
  last=Object.freeze({...pending.result,rewardPending:false,rewardDiscarded:true});
  pending=null;return true;
 }
 function applyAward(outcome,profile,draw,eggSlots,stagePrestige){
  if(!draw||G.DB.save!==profile)return;
  const request=Object.freeze({dex:outcome.dex,variant:outcome.variant,reason:'win',encounter:outcome.random===true,coinReward:true,...draw,eggSlots,stagePrestige});
  const reward=saveAward(profile,request);
  if(reward)outcome.reward=reward;
  else{outcome.rewardPending=true;pending={profile,request,result:{...outcome}};}
 }
 function finish(s,reason){
  if(!valid(s)||s.ending)return false;
  s.ending=true;
  // Finish outside the native simulation stack. Keep active guard true
  // until cleanup, so native death/quit callbacks never pay survival loot.
  queueMicrotask(()=>{
   if(s!==run)return;
   const earned=s.reward===true&&reason==='win'&&valid(s)&&s.phase===3&&s.boss?.dead===true&&s.boss.hp<=0&&!s.player.dead&&s.elapsed<LIMIT;
   const outcome={dex:s.dex,variant:s.variant,reason,random:s.random===true,seconds:s.elapsed,phase:s.phase,party:s.party,allies:G.PKMSVVRaidPartyQA?.info()||[],skillStats:s.damageBook?.snapshot()||[],rewardedMode:s.reward===true,reward:null,rewardPending:false};
   const lanVictory=reason==='win'&&s.lan?.award;
   if(lanVictory){outcome.rewardedMode=true;outcome.awaitingAward=true;awaitingAward=true;}
   lastLanSnapshot=nativeSnapshot(s,reason);
   const stagePrestige=G.PKMSVVV4PrestigeStore?.takeRaid(s.player,earned&&!s.lan&&!s.mirror);
   cleanup(s);G.Game?.toUI?.();
   if(earned)applyAward(outcome,s.profile,s.draw,s.eggSlots,stagePrestige);
   last=Object.freeze(outcome);
   G.Flow?.goMenu?.();
   void (s.random?G.PKMSVVLegendaryRaidQA.openResult():G.PKMSVVLegendaryRaidQA.open());
   if(lanVictory)void lanVictory.then(draw=>{
    awaitingAward=false;
    const settled={...outcome,awaitingAward:false};
    applyAward(settled,s.profile,draw,s.eggSlots);last=Object.freeze(settled);
    G.PKMSVVLegendaryRaidQA.refreshResult();
   });
  });
  return true;
 }
 function interceptEnd(dead){
  if(!run)return false;
  if(run.lan&&dead)return true; // Host team-wipe check, never single-player death.
  if(!run.ending)finish(run,dead?'lost':'quit');
  return true;
 }
 function paint(s){
  const bar=document.getElementById('pkmsvv-raid-practice-hud');
  if(!bar)return;
  const remaining=Math.max(0,Math.ceil(LIMIT-s.elapsed)),p=s.phase;
  const hp=Math.max(0,Math.ceil(s.boss?.hp||0)),max=s.boss?.maxHp||1;
  bar.querySelector('strong').textContent=s.stats.name+(s.variant==='shiny'?' Shiny':'')+' · '+tr('Giai đoạn ','Phase ')+p+'/3';
  bar.querySelector('small').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')+' · '+(s.lock>0?tr('Chuyển phase','Transition'):hp.toLocaleString()+' / '+max.toLocaleString()+' HP');
  bar.querySelector('progress').value=hp/max;
 }
 function hudMates(){
  if(!run)return [];
  return (G.PKMSVVRaidPartyQA?.actors()||[]).filter(p=>p!==run.player).map((p,i)=>({
   uid:p.uid,name:p.mon?.name||'Pokémon',color:G.Coop?.COLORS?.[i+1]||'#5fc8ff',pl:p,connected:true
  }));
 }
 function makeHUD(s){
  const bar=document.createElement('div');bar.id='pkmsvv-raid-practice-hud';bar.setAttribute('translate','no');
  bar.innerHTML='<strong></strong><progress max="1" value="1"></progress><small></small>';
  document.body.append(bar);
 }
 function shift(s,e){
  if(!valid(s)||e!==s.boss||s.phase>=3||s.lock>0)return false;
  s.phase++;s.lock=LOCK;e.hp=phaseHp(e.maxHp,s.phase-1);e.dead=false;
  e.stunT=e.sleepT=e.slowT=e.slow=0;e.burn=e.burnT=e.poison=e.poisonT=0;e.jump=null;e.kx=e.ky=0;e.shield=e.shieldT=0;
  G.Hazards.clear();G.Projectiles.clear();
  e.bossInit?.();
  if(e.ai){e.ai.cast=null;e.ai.cd=1.6;e.ai.fury=s.phase===3;}
  if(s.phase===2){
   e.dmg=s.stats.dmg*1.08;
   G.Spawner?.say?.(s.stats.signatures?tr('Giai đoạn 2 · ','Phase 2 · ')+s.stats.signatures[0]+'!':s.dex===384?tr('Giai đoạn 2 · Draco Meteor! Né những điểm thiên thạch rơi!','Phase 2 · Draco Meteor! Dodge the impact zones!'):tr('Giai đoạn 2 · Vực Tâm Linh! Né các vùng Psychic!','Phase 2 · Psychic Domain! Dodge the psychic zones!'),3,true);
  }else{
   e.spd=s.stats.spd*1.12;e.dmg=s.stats.dmg*1.22;
   G.Spawner?.say?.(s.stats.signatures?tr('Giai đoạn 3 · ','Phase 3 · ')+s.stats.signatures[1]+'!':s.dex===384?tr('Giai đoạn 3 · Dragon Ascent! Cẩn thận chùm tia Rồng!','Phase 3 · Dragon Ascent! Watch the dragon beams!'):tr('Giai đoạn 3 · Cuồng Nộ! Cẩn thận chùm tia!','Phase 3 · Fury! Watch the beam fan!'),3,true);
  }
  G.FX?.ring?.(e.x,e.y,12,150,'#c9a4ff',.8,5);
  paint(s);return true;
 }
 function installActor(s,e){
  const originalHurt=e.hurt,originalUpdate=e.update,originalStart=e.bossStart,originalEnd=e.bossEnd;
  e.pkmsvvRaidPractice=true;e.atkType=s.stats.type;e.name=s.stats.name+(s.variant==='shiny'?' Shiny':'');
  // Keep true Shiny identity and actual native sprite animator, but NEVER
  // call the ordinary shiny death grant. Practice is not a capture route.
  if(s.variant==='shiny'){e.shiny=true;e.anim=new G.Sprites.Animator(e.dex,e.scale,true);}
  e.hurt=function(amount,...rest){
   if(!valid(s)||s.ending||this.dead||s.lock>0)return;
   const hit=boundedDamage(amount,this.hp,this.maxHp,s.phase,this.shield);
   if(!hit)return;
   const out=originalHurt.call(this,hit,...rest);
   if(!this.dead&&s.phase<3&&this.hp<=phaseHp(this.maxHp,s.phase))shift(s,this);
   return out;
  };
  e.die=function(){
   if(!valid(s)||s.ending||this.dead||this.hp>0)return;
   if(s.lock>0){this.hp=Math.max(1,phaseHp(this.maxHp,s.phase-1));return;}
   if(s.phase<3){shift(s,this);return;}
   // The actual damage path has reached zero HP. Native Faint animation,
   // no call to Enemy.die() which would auto-capture a Shiny and drop loot.
   this.hp=0;this.dead=true;this.fade=.9;this.anim.play('Faint',{hold:true});
   G.FX?.burst?.(this.x,this.y-this.bodyH*.5,'#ffe69b',34,180);
   G.Audio?.sfx?.('bossDown');paint(s);
  };
  e.update=function(dt,...args){
   if(!valid(s)||s.ending)return;
   if(s.lock>0){s.lock=Math.max(0,s.lock-dt);this.anim.update(dt);return;}
   const out=originalUpdate.call(this,dt,...args);
   if(!this.dead&&s.phase<3&&this.hp<=phaseHp(this.maxHp,s.phase))shift(s,this);
   return out;
  };
  let casts=0,lastCastPhase=0;
  e.bossStart=function(id,pl){
   if(!valid(s)||s.ending||s.lock>0)return;
   // Every new phase starts with its signature, then alternates with
   // the native boss moves. No carry-over parity from the previous phase.
   if(lastCastPhase!==s.phase){lastCastPhase=s.phase;casts=0;}
   casts++;
   if(s.dex===384){
    if(s.phase===1)return originalStart.call(this,casts%2===1?'dash':'beam',pl);
    if(casts%2===1){
     const hazards=dragonPattern(s.phase,s.variant==='shiny',this,pl,this.shotDmg());
     if(hazards.length&&this.ai){
      const wind=Math.max(...hazards.map(h=>h.delay));
      this.ai.cast={id:'pkmsvv-raid-dragon',t:0,wind,after:.35,ang:Math.atan2(pl.y-this.y,pl.x-this.x)};
      for(const hazard of hazards)this.hazard(hazard);
      this.anim.play('Charge',{speed:1.1});return;
     }
    }
    return originalStart.call(this,s.phase===2?'leap':'dash',pl);
   }
   if(s.stats.signatures){
    if(s.phase===1)return originalStart.call(this,s.stats.phase1[(casts-1)%s.stats.phase1.length],pl);
    if(casts%2===1){
     const hazards=signaturePattern(s.dex,s.phase,s.variant==='shiny',this,pl,this.shotDmg());
     if(hazards.length&&this.ai){
      this.ai.cast={id:'pkmsvv-raid-signature',t:0,wind:Math.max(...hazards.map(h=>h.delay)),after:.35,ang:Math.atan2(pl.y-this.y,pl.x-this.x)};
      for(const h of hazards)this.hazard(h);
      this.anim.play('Charge',{speed:1.1});return;
     }
    }
    return originalStart.call(this,s.stats.phase1[(casts/2-1)%s.stats.phase1.length],pl);
   }
   // Real native telegraphs and hit/collision resolution; phase 2 alternates
   // zone rain, phase 3 alternates enraged native beam fan.
   if(s.phase===2&&casts%2===1)id='rain';
   if(s.phase===3&&casts%2===1)id='beam';
   return originalStart.call(this,id,pl);
  };
  e.bossEnd=function(...args){
   const out=originalEnd.apply(this,args);
   if(s.phase===3&&this.ai&&Number.isFinite(this.ai.cd))this.ai.cd=Math.max(.85,this.ai.cd*.85);
   return out;
  };
  for(const [key,cap] of [['applyStun',.6],['applySleep',.6]]){
   const old=e[key];if(typeof old==='function')e[key]=function(t,...args){return old.call(this,Math.min(cap,t),...args);};
  }
 }
 function lobbyLoadout(){
  if(!run?.starting||!run.lan)return null;
  return run.lan.members.find(m=>m.uid===run.lan.uid)||null;
 }
 function regionalLoadout(){
  if(!run?.starting)return null;
  if(!run.lan)return run.random?G.PKMSVVRegionalSelectionQA?.current()||null:null;
  const member=run.lan.members.find(m=>m.uid===run.lan.uid);
  if(!member?.formId)return null;
  if(run.lan.lobby)return {baseDex:member.dex,formId:member.formId,shiny:member.shiny};
  const form=G.PKMSVVRegionalSelectionQA?.current();
  if(!form||form.baseDex!==member.dex||form.formId!==member.formId||form.shiny!==member.shiny)
   throw Error('Selected Raid form is no longer available');
  return form;
 }
 function start(dex,variant,reward=false,party=false,lan=null,mirror=false,encounter=false){
  const random=encounter===true||lan?.random===true;
  if(lan&&(reward!==false||party!==false||!G.PKMSVVRaidSocketQA||!Array.isArray(lan.members)||lan.members.length<2||lan.members.length>4))return false;
  if(!canStart(dex,variant,reward,party,random))return false;
  let draw=null;
  if(reward===true)try{draw=secureDraw(random);}catch(_){return false;}
  const s={dex,variant,reward,party,lan,draw,random,profile:G.DB.save,stats:bossProfile(dex,variant),phase:1,lock:0,elapsed:0,player:null,boss:null,ending:false,starting:true,biome:G.World.biome,lastPaint:-1};
  s.eggSlots=(reward===true||lan)?Object.freeze(G.PKMSVVBigUpdateQA?.snapshotEggSlots?.(s.profile)||[]):Object.freeze([]);
  run=s;last=null;lastLanSnapshot=null;G.PKMSVVLegendaryRaidQA.close();
  try{
   G.Game.startRun(null);s.player=G.Game.player;s.starting=false;
   if(!s.player||G.Game.state!=='playing')throw Error('Native Raid start was deferred');
   G.World?.setArena?.({tx:0,ty:0,r:22,type:s.stats.type});
   if(G.Tiles?.arenaBiome)G.World.setBiome?.(G.Tiles.arenaBiome(s.stats.type),true);
   s.player.x=0;s.player.y=100;s.player.invuln=Math.max(3,s.player.invuln||0);
   clearCombat();
   const hp=lan?Math.round(s.stats.hp*(1+.2*(lan.members.length-1))):(G.PKMSVVRaidPartyQA?.scaledHp(s.stats.hp,s.party)||s.stats.hp);
   const e=new G.Enemy({dex,name:s.stats.name,hp,spd:s.stats.spd,dmg:s.stats.dmg,xp:0,behavior:s.stats.behavior,shotDmg:s.stats.dmg},s.player.x+195,s.player.y-100,{hp:1,spd:1,dmg:1},true);
   if(e.dex!==dex||e.remote)throw Error('Wrong native Raid actor');
   s.boss=e;installActor(s,e);G.EnemyMgr.add(e);
   if(G.EnemyMgr.get(e.id)!==e)throw Error('Native Raid actor not registered');
   G.Sprites?.preload?.([dex],8000,variant==='shiny');
   if(s.party&&!G.PKMSVVRaidPartyQA.start(s.player,e))throw Error('Native Raid party failed to spawn');
   if(lan&&!mirror&&!G.PKMSVVRaidPartyQA.startPeers(s.player,e,lan.members,lan.uid,false))throw Error('Native Raid peer party failed to spawn');
   s.damageBook=createDamageBook([s.player,...(G.PKMSVVRaidPartyQA?.actors()||[])]);
   if(s.reward===true&&!s.lan&&!s.mirror)G.PKMSVVV4PrestigeStore?.beginRaid(s.player,s.profile);
   makeHUD(s);paint(s);return true;
  }catch(err){
   console.warn('[Raid practice] startup failed',err);cleanup(s);
   G.Game?.toUI?.();G.Flow?.goMenu?.();return false;
  }
 }
 function status(){const s=run;return s?{dex:s.dex,variant:s.variant,random:s.random===true,bossId:s.boss?.id,phase:s.phase,lock:s.lock,seconds:s.elapsed,limit:LIMIT,ending:s.ending,party:s.party,partySize:1+(G.PKMSVVRaidPartyQA?.actors().length||0),rewardedMode:s.reward===true}:null;}
 function wrap(obj,key,fn){const old=obj?.[key];if(typeof old==='function')obj[key]=function(...args){return fn.call(this,old,args);};}
 // Native upgradesOf lazily writes an empty species upgrade bag. Raid must
 // only read the existing bag, so return a detached snapshot while active.
 wrap(G.DB,'upgradesOf',function(old,args){
  if(!run)return old.apply(this,args);
  const prior=G.DB.save?.pupg?.[args[0]];
  return prior&&typeof prior==='object'?JSON.parse(JSON.stringify(prior)):{};
 });
 // Native kill accounting calls refresh() even for a practice boss.
 // Never unlock permanent skill marks or commit an account upgrade from a
 // Raid; a 49/50-kill profile is covered by the new native regression.
 wrap(G.PKMSVVSkillTrack,'refresh',function(old,args){
  if(!run)return old.apply(this,args);
  return G.PKMSVVSkillTrack.progress(args[0],0);
 });
 // Disable only ambient Survival systems during this isolated arena.
 for(const obj of [G.Spawner,G.Events,G.Rift,G.Judgment,G.Interact,G.PKMSVV14,G.Orbs])
  wrap(obj,'update',function(old,args){return run?undefined:old.apply(this,args);});
 // Block every native pickup source and collection tick in reward-free
 // practice, including loot from destructible terrain. This is deliberately
 // limited to the active Raid, not an account-level toggle.
 for(const key of ['drop','dropXp','dropFirstOrb','update'])
  wrap(G.Pickups,key,function(old,args){return run?(key==='dropFirstOrb'?false:undefined):old.apply(this,args);});
 for(const key of ['kill','event','checkAch'])
  wrap(G.Progress,key,function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G.Ranking,'runStarted',function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G,'onShinyCaught',function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G.PKMSVVEvo,'tick',function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G.World,'setBiome',function(old,args){return run?.boss?undefined:old.apply(this,args);});
 for(const key of ['tick','resolve'])wrap(G.Combat,key,function(old,args){return run?.mirror?undefined:old.apply(this,args);});
 // Existing native keyboard, controller and touch activation. A mirror
 // may only request execution of the Host actor's legal native move.
 wrap(G.PKMSVVDash,'preview',function(old,args){
  if(run?.mirror&&args[0]===run.player)return run.lan?G.PKMSVVRaidPartyQA.mirrorManual(run.player):null;
  return old.apply(this,args);
 });
 wrap(G.Combat,'manualDash',function(old,args){
  if(!run?.mirror)return old.apply(this,args);
  if(!run.lan||args[0]!==run.player||run.player.dead||G.Game.state!=='playing'||
     !G.PKMSVVRaidPartyQA.mirrorManual(run.player)?.ready)return false;
  return G.PKMSVVRaidLanQA?.queueManual()===true;
 });
 // Replicas are drawn by the original renderer, but NEVER advance or collide.
 for(const obj of [G.Hazards,G.Projectiles])wrap(obj,'update',function(old,args){return run?.mirror?undefined:old.apply(this,args);});
 wrap(G.EnemyMgr,'update',function(old,args){
  const out=old.apply(this,args),s=run,dt=Number(args[0]);
  if(!valid(s)||s.ending||!s.boss||G.Game.state!=='playing'||s.mirror)return out;
  if(s.lan){
   if(G.PKMSVVRaidPartyQA.rescue(dt)){finish(s,'lost');return out;}
  }else if(s.player.dead){finish(s,'lost');return out;}
  if(s.boss.dead&&s.boss.hp<=0&&s.phase===3){finish(s,'win');return out;}
  if(Number.isFinite(dt)&&dt>0)s.elapsed+=dt;
  if(s.elapsed>=LIMIT){finish(s,'timeout');return out;}
  const second=Math.floor(s.elapsed);if(second!==s.lastPaint){s.lastPaint=second;paint(s);}
  return out;
 });
 // External mode/scene transitions abandon practice without rewards. Own
 // synchronous start and our deferred result cleanup do not re-enter here.
 wrap(G.Game,'startRun',function(old,args){if(run&&!run.starting)cleanup(run);return old.apply(this,args);});
 wrap(G.Game,'toUI',function(old,args){if(run)cleanup(run);return old.apply(this,args);});
 wrap(G.Flow,'goMenu',function(old,args){if(run&&!run.starting)cleanup(run);return old.apply(this,args);});
 G.PKMSVVLegendaryRaidCombatQA=Object.freeze({LIMIT,HP_MULTIPLIER,PROFILES,BOSSES,hudMates,bossProfile,signaturePattern,canStart,start,interceptEnd,status,recordSkillHit,liveSkillStats,lanSnapshot,startLanView,applyLanView,regionalLoadout,lobbyLoadout,lanActive:()=>!!run?.lan,result:()=>last,retryAward,discardAward,get pendingAward(){return !!pending;},get active(){return !!run;}});
})();
