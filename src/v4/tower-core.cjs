'use strict';
// Isolated V4 Tower rules. Native combat must authenticate completion.
const MAX=50,COOLDOWN=12*60*60*1000;
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function floor(n){
 if(!integer(n,1,MAX))return null;
 const boss=n%10===0,kind=boss?'boss':['kills','survival','elite'][(n-1)%3];
 return Object.freeze({number:n,kind,enemyBasisPoints:10000+300*(n-1),checkpoint:boss&&n<MAX,final:n===MAX,
 goal:boss?1:kind==='kills'?30+5*n:kind==='survival'?45+2*n:1+Math.floor(n/10)});
}
function create(){return {schema:1,highest:0,claimed:[]};}
function valid(s){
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
function loot(s,n,first,bell){
 const extra={},boss=n%10===0;
 const coins=(first?100:0)+(bell?150:0);
 if(coins)extra.coins=s.coins+coins;
 if(boss){
  const t=s.tickets??{};
  if(!integer(t.t1??0,0,Number.MAX_SAFE_INTEGER-2)||!integer(t.t10??0,0,Number.MAX_SAFE_INTEGER-1))return null;
  extra.tickets={...t,t1:(t.t1??0)+(n===50?0:2),t10:(t.t10??0)+(n===50?1:0)};
 }
 return integer(s.coins,0,Number.MAX_SAFE_INTEGER-coins)?extra:null;
}
module.exports=Object.freeze({MAX,COOLDOWN,loot,floor,create,valid,checkpoint,complete,claim});
