'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{LIMIT,LOCK,PROFILES,phaseHp,boundedDamage}=require('../src/pkmsvv-legendary-raid-combat-qa.js');
test('isolated Mewtwo phase floor and shield overflow, finite timer, harder Shiny',()=>{
 assert.equal(LIMIT,480);assert.equal(LOCK,1.25);
 const hp=PROFILES.normal.hp;
 assert.equal(phaseHp(hp,1),3120);assert.equal(phaseHp(hp,2),1440);assert.equal(phaseHp(hp,3),0);
 assert.equal(boundedDamage(999999,hp,hp,1,0),1680);
 assert.equal(boundedDamage(999999,3120,hp,2,100),1780);
 assert.equal(boundedDamage(999999,1440,hp,3,0),999999);
 assert.equal(boundedDamage(NaN,hp,hp,1),0);
 assert.ok(PROFILES.shiny.hp>hp&&PROFILES.shiny.dmg>PROFILES.normal.dmg);
});

test('Rayquaza has its own Dragon arena profile, separate stats and telegraphed signatures',()=>{
 const {bossProfile,dragonPattern}=require('../src/pkmsvv-legendary-raid-combat-qa.js');
 assert.equal(bossProfile(150,'normal').type,'psychic');
 assert.equal(bossProfile(384,'normal').type,'dragon');
 assert.equal(bossProfile(384,'normal').hp,6000);
 assert.equal(bossProfile(384,'shiny').hp,9000);
 assert.equal(bossProfile(384,'normal').behavior,'charger');
 assert.equal(bossProfile('384','normal'),null);assert.equal(bossProfile(384,'fake'),null);assert.equal(bossProfile(25,'normal'),null);
 const e={x:0,y:0},p={x:100,y:0};
 for(const [phase,shiny,count,kind,signature] of [[2,false,3,'zone','draco-meteor'],[2,true,5,'zone','draco-meteor'],[3,false,3,'beam','dragon-ascent'],[3,true,5,'beam','dragon-ascent']]){
  const a=dragonPattern(phase,shiny,e,p,30);assert.equal(a.length,count);
  assert.ok(a.every(h=>h.kind===kind&&h.type==='dragon'&&h.pkmsvvRaidSignature===signature&&h.delay>=1.15&&h.dmg>0));
  assert.equal(new Set(a.map(h=>kind==='zone'?h.x+':'+h.y:h.angle)).size,count);
 }
 assert.deepEqual(dragonPattern(1,false,e,p,30),[]);
 assert.deepEqual(dragonPattern(3,false,e,{x:NaN,y:0},30),[]);
});

test('Raid damage ledger uses actual HP loss, isolates actors and returns detached sorted results',()=>{
 const {createDamageBook}=require('../src/pkmsvv-legendary-raid-combat-qa.js');
 const hero={dex:3,mon:{name:'Venusaur'}},ally={dex:3,mon:{name:'Venusaur'}},foreign={dex:3},a={id:'a',name:'Vine Whip'},b={id:'b',name:'Tackle'};
 const book=createDamageBook([hero,ally]);
 assert.equal(book.record(hero,a,100,60),true);assert.equal(book.record(hero,a,60,50),true);
 assert.equal(book.record(hero,b,50,40),true);assert.equal(book.record(ally,a,15,-200),true);
 assert.equal(book.record(ally,a,15,15),false);assert.equal(book.record(ally,a,15,30),false);
 assert.equal(book.record(foreign,a,100,0),false);assert.equal(book.record(hero,a,NaN,0),false);assert.equal(book.record(hero,null,30,0),false);
 const snap=book.snapshot();assert.deepEqual(snap.map(r=>[r.ally,r.total]),[[false,60],[true,15]]);
 assert.deepEqual(snap[0].moves.map(m=>[m.id,m.damage,m.hits]),[['a',50,2],['b',10,1]]);
 snap[0].moves[0].damage=0;assert.equal(book.snapshot()[0].moves[0].damage,50);
 assert.equal(createDamageBook([hero]).snapshot()[0].total,0);
});

test('twenty-five expanded bosses have distinct telegraphs, valid network geometry and harder Shiny',()=>{
 const {BOSSES,bossProfile,signaturePattern}=require('../src/pkmsvv-legendary-raid-combat-qa.js');
 const e={x:-30,y:0},p={x:110,y:50},patterns=new Set();
 assert.equal(Object.keys(BOSSES).length,27);
 for(const dex of [150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008].filter(d=>d!==150&&d!==384)){
  const a=bossProfile(dex,'normal'),s=bossProfile(dex,'shiny');
  assert.ok(s.hp>a.hp&&s.dmg>a.dmg&&s.spd>a.spd);
  assert.equal(a.signatures.length,2);assert.equal(a.phase1.length,2);
  for(const phase of [2,3]){
   const n=signaturePattern(dex,phase,false,e,p,a.dmg),q=signaturePattern(dex,phase,true,e,p,s.dmg);
   assert.ok(n.length>=3&&q.length>n.length&&q.length<=32);
   for(const h of [...n,...q]){
    assert.ok(h.delay>=1.15&&h.delay<=10&&Number.isFinite(h.dmg)&&h.dmg>0);
    assert.ok(Number.isFinite(h.x)&&Number.isFinite(h.y)&&h.color&&h.type);
    assert.equal(h.pkmsvvRaidSignature,a.signatures[phase-2].toLowerCase().replaceAll(' ','-'));
    if(h.kind==='zone')assert.ok(h.r>0&&h.r<=500);
    else assert.ok(h.kind==='beam'&&h.len>0&&h.len<=1200&&h.w>0&&h.w<=300&&Math.abs(h.angle)<=Math.PI);
   }
   const key=JSON.stringify(n.map(({kind,x,y,r,angle,len,w,delay})=>({kind,x,y,r,angle,len,w,delay})));
   assert.ok(!patterns.has(key),'reused pattern '+dex+'/'+phase);patterns.add(key);
  }
 }
 assert.equal(patterns.size,50);assert.deepEqual(signaturePattern(25,2,false,e,p,10),[]);
});
