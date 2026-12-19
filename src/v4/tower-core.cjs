'use strict';
// Isolated V4 Tower rules. Native combat must authenticate completion.
const MAX=50,COOLDOWN=12*60*60*1000;
const modes=Object.freeze([
 Object.freeze({seconds:240,hp:115,percent:100,boss:2,chest:0,ten:1}),
 Object.freeze({seconds:180,hp:130,percent:120,boss:3,chest:5,ten:1}),
 Object.freeze({seconds:180,hp:150,percent:140,boss:4,chest:0,ten:2,adversity:true})
]);
// Round cumulative points per ten-floor section, not each small reward.
function points(n,mode){
 const base=1+Math.floor((n-1)/10),before=((n-1)%10)*base;
 const scaled=x=>Math.round(x*mode.percent/100);
 return scaled(before+base+(n%10===0?5:0))-scaled(before);
}
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function floor(n){
 if(!integer(n,1,MAX))return null;
 const boss=n%10===0,kind=boss?'boss':['kills','survival','elite'][(n-1)%3];
 return Object.freeze({number:n,kind,enemyBasisPoints:10000+300*(n-1),checkpoint:boss&&n<MAX,final:n===MAX,
 goal:boss?1:kind==='kills'?30+5*n:kind==='survival'?45+2*n:1+Math.floor(n/10)});
}
function create(){return {schema:1,highest:0,claimed:[]};}
// Original schema-1 saves describe Normal. Each additional route owns its checkpoints.
function lane(s,i){return i===0?s:s?.[i===1?'hard':'adversity']??create();}
function won(s){return s.highest===MAX&&s.claimed.includes(MAX);}
function canEnter(s,i){return valid(s)&&integer(i,0,2)&&(i===0||won(s)&&(i===1||won(lane(s,1))));}
function mergeLane(s,i,progress){return i===0?progress:{...s,[i===1?'hard':'adversity']:progress};}
function valid(s){
 if(!validLane(s))return false;
 if(s.hard!==undefined&&(!won(s)||!validLane(s.hard)))return false;
 return s.adversity===undefined||(s.hard!==undefined&&won(s.hard)&&validLane(s.adversity));
}
function validLane(s){
 return !!s&&(s.nextEntry===undefined||integer(s.nextEntry,0,8640000000000000))&&(s.points===undefined||integer(s.points,0,Number.MAX_SAFE_INTEGER))&&s.schema===1&&integer(s.highest,0,MAX)&&Array.isArray(s.claimed)&&s.claimed.length<=5&&
 s.claimed.every((n,i)=>integer(n,10,s.highest)&&n%10===0&&(i===0||n>s.claimed[i-1]));
}
function checkpoint(s){return valid(s)?Math.min(40,Math.floor(s.highest/10)*10):null;}
function complete(s,n){
 if(!valid(s)||!integer(n,1,MAX)||n>s.highest+1)return null;
 return {...s,highest:Math.max(s.highest,n),claimed:s.claimed.slice()};
}
// Caller must settle native reward and returned record in one transaction.
function claim(s,n){
 if(!valid(s)||!integer(n,10,s.highest)||n%10!==0||s.claimed.includes(n))return null;
 return {...s,claimed:[...s.claimed,n].sort((a,b)=>a-b)};
}
// All rewards are staged on the same commit as stairs/chest progress.
function loot(s,n,first,bell,mode=modes[0]){
 const extra={},boss=n%10===0;
 const coins=(first?mode.percent:0)+(bell?mode.percent*1.5:0);
 if(coins)extra.coins=s.coins+coins;
 if(boss){
  const t=s.tickets??{},single=n===50?mode.chest:mode.boss,ten=n===50?mode.ten:0;
  if(!integer(t.t1??0,0,Number.MAX_SAFE_INTEGER-single)||!integer(t.t10??0,0,Number.MAX_SAFE_INTEGER-ten))return null;
  extra.tickets={...t,t1:(t.t1??0)+single,t10:(t.t10??0)+ten};
 }
 return integer(s.coins,0,Number.MAX_SAFE_INTEGER-coins)?extra:null;
}
module.exports=Object.freeze({MAX,COOLDOWN,modes,lane,canEnter,mergeLane,points,loot,floor,create,valid,checkpoint,complete,claim});
