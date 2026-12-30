'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-3ds-projectile-stage6-fx.js'),'utf8');
function fixture(){
 let hp=100,slow=0,poison=0;const owner={},srcMove={},e={x:0,y:0,types:['normal'],hurt(d){hp-=d;},applySlow(n){slow=n;},applyPoison(n){poison+=n;}};
 const G={Types:{mult:()=>1},Weather:{mult:()=>1},EnemyMgr:{queryCircle:()=>[e]},PKMSVVDecemberMovesQA:{allowsEffect:(p,m)=>p===owner&&m===srcMove}};
 vm.runInNewContext(src,{G});return {G,api:G.PKMSVV3DSStage6ProjectileFX,e,owner,srcMove,read:()=>({hp,slow,poison})};
}
test('Smack Down homing status uses own metadata and preserves legacy homing payload',()=>{
 const {api,e,owner,srcMove}=fixture(),m={id:'smack-down',kind:'homing',pkmsvv3dsNative:true,pkmsvvDecemberQA:true,stun:.5,shred:3};
 assert.equal(Object.keys(api.payload({...m,pkmsvvDecemberQA:false})).length,0);
 const shot={...api.payload(m),owner,src:srcMove};api.onHit({...shot,ghost:true},e);assert.equal(e.pkmsvv3dsShredT,undefined);
 api.onHit(shot,e);assert.equal(e._pkmsvv3dsStunT,.5);assert.equal(e.pkmsvv3dsShredT,3);
 delete e._pkmsvv3dsStunT;e.boss=true;e.pkmsvv3dsShredT=4;api.onHit(shot,e);assert.ok(Math.abs(e._pkmsvv3dsStunT-.175)<1e-9);assert.equal(e.pkmsvv3dsShredT,4);
 const other={x:0,y:0};api.onHit({...shot,owner:{}},other);assert.equal(other.pkmsvv3dsShredT,undefined);
});
test('Acid droplets lower defense for the promised time, only for the owner of the real move',()=>{
 const {api,e,owner,srcMove}=fixture(),m={id:'acid',kind:'cone',pkmsvv3dsNative:true,pkmsvvDecemberQA:true,shred:2.5};
 const shot={...api.payload(m),owner,src:srcMove,mtype:'poison'};
 api.onHit({...shot,ghost:true},e);assert.equal(e.pkmsvv3dsShredT,undefined);
 api.onHit(shot,e);assert.equal(e.pkmsvv3dsShredT,2.5);
 const other={x:0,y:0};api.onHit({...shot,owner:{}},other);assert.equal(other.pkmsvv3dsShredT,undefined);
 assert.equal(Object.keys(api.payload({...m,id:'frost-breath'})).length,0);
});
test('Salt Cure rock field slows instead of poisoning; one field, finite lifetime, cleanup and legacy poison',()=>{
 const {G,api,e,owner,srcMove,read}=fixture(),m={id:'salt-cure',kind:'projectile',pkmsvv3dsNative:true,pkmsvvDecemberQA:true,puddle:3,pr:30,slow:.3};
 const shot={...api.payload(m),x:0,y:0,dmg:20,slow:.3,mtype:'rock',owner,src:srcMove};
 api.onHit(shot,e);api.onEnd(shot);assert.equal(api.zones.length,1);api.update(.16);assert.deepEqual(read(),{hp:94,slow:.3,poison:0});
 for(let i=0;i<20;i++)api.update(.2);assert.equal(api.zones.length,0);assert.equal(read().poison,0);
 const gunk={...shot,...api.payload({...m,id:'gunk-shot',pr:36}),mtype:'poison',_pkmsvv3dsPuddlePlaced:false};
 G.Types.mult=()=>0;api.onHit(gunk,e);const prior=read();api.update(.16);assert.deepEqual(read(),prior);
 G.PKMSVVDecemberMovesQA.allowsEffect=()=>false;api.update(.16);assert.equal(api.zones.length,0);
 const old={...api.payload({...m,id:'sludge-bomb',pkmsvvDecemberQA:false}),owner,x:0,y:0,mtype:'poison',dmg:20};G.Types.mult=()=>1;
 api.onHit(old,e);api.update(.16);assert.equal(read().poison,1);api.clear(owner);assert.equal(api.zones.length,0);
});
