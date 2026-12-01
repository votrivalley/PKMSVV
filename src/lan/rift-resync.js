/* Big Update QA: bounded Rift view recovery on an intact LAN/Wi-Fi link.
 * Not host migration, save restoration or settlement. Only real host frames
 * from the pinned room/seed/serial may re-create a missing remote fight view.
 */
G.PKMSVVCoopRiftResync=(()=>{
 'use strict';
 const VERSION=1,MAX_SEEN=64,MAX_CLOCK_LEAD=.5;
 let session=null;
 const room=()=>G.Social?.room;
 const integer=Number.isSafeInteger,finite=Number.isFinite;
 const between=(n,a,b)=>finite(n)&&n>=a&&n<=b;
 const same=(s,r=room())=>!!(s&&r&&r.id===s.room&&r.host===s.host&&r.mode==='coop'&&r.matchSerial===s.serial&&r.open===false);
 const matches=(s,d)=>!!(d&&d.v===VERSION&&d.room===s.room&&d.host===s.host&&d.serial===s.serial&&d.seed===s.seed);
 const types=new Set(['normal','fire','water','electric','grass','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy']);
 function config(a){
  if(!a||!integer(a.tx)||a.tx<5000||a.tx>=8000||!integer(a.ty)||a.ty<5000||a.ty>=8000||a.r!==11||
     !integer(a.dex)||!G.DEX_BY?.[a.dex]?.leg||!G.SPRITE_META?.[a.dex]?.a?.Idle||!types.has(a.type)||typeof a.shiny!=='boolean')return null;
  return {tx:a.tx,ty:a.ty,r:a.r,dex:a.dex,type:a.type,shiny:a.shiny};
 }
 const key=a=>JSON.stringify([a.tx,a.ty,a.r,a.dex,a.type,a.shiny]);
 function begin(cfg,me,host){
  session=null;
  const r=room();
  if(!G.LanBus||!r||r.open!==false||r.mode!=='coop'||cfg?.mode!=='coop'||cfg.host!==r.host||!integer(r.matchSerial)||r.matchSerial<1||
     !integer(cfg.seed)||cfg.seed<0||!me||!r.members?.some(m=>m.uid===me&&!m.bot)||!!host!==(me===r.host))return false;
  session={room:r.id,host:r.host,serial:r.matchSerial,seed:cfg.seed,local:me,isHost:!!host,seq:0,lastSeq:0,
   seen:new Set(),rejected:0,entries:0,bosses:0,updates:0,clock:null};
  return true;
 }
 function end(){session=null;}
 function capture(){
  const a=G.Rift?.arena,c=config(a),e=a&&G.EnemyMgr?.get?.(a.bossId);
  if(!c||a.phase!=='fight'||!e||e.remote||e.dead||e.legend!==true||e.dex!==a.dex||e.id!==a.bossId||
     !integer(e.id)||e.id<1||!between(e.hp,0.000001,1e8)||!between(e.maxHp,e.hp,1e8)||
     !between(e.x,-1e8,1e8)||!between(e.y,-1e8,1e8)||!between(e.dmg,0,1e6)||!between(a.t,0,121)||
     typeof e.behavior!=='string'||e.behavior.length>32)return null;
  // Real native boss identity and remaining HP, not a second authoritative actor.
  return {arena:c,t:a.t,boss:{id:e.id,dex:e.dex,x:e.x,y:e.y,boss:true,shiny:!!e.shiny,hp:Math.ceil(e.hp),maxHp:Math.ceil(e.maxHp),dmg:e.dmg,beh:e.behavior}};
 }
 function stamp(frame){
  const s=session;if(!s?.isHost||!same(s)||!G.Coop?.isHost)return frame;
  frame.pkmsvvRiftSync={v:VERSION,room:s.room,host:s.host,serial:s.serial,seed:s.seed,seq:++s.seq,fight:capture()};
  return frame;
 }
 // Called before native frame events. Reject stale frames as a whole,
 // including old level-up, damage, win and pickup notifications.
 function accept(frame){
  const s=session;if(!s||s.isHost)return true;
  const d=frame?.pkmsvvRiftSync;
  if(!same(s)||!matches(s,d)||!integer(d.seq)||d.seq<=s.lastSeq){s.rejected++;return false;}
  s.lastSeq=d.seq;return true;
 }
 function allowArenaEvent(raw){
  const s=session;if(!s||s.isHost)return true;
  const c=config(raw);
  if(!same(s)||!c||G.Rift?.arena||s.seen.size>=MAX_SEEN||s.seen.has(key(c)))return false;
  s.seen.add(key(c));return true;
 }
 function validFight(d){
  const c=config(d?.arena),b=d?.boss;
  if(!c||!between(d.t,0,121)||!b||b.dex!==c.dex||b.boss!==true||b.shiny!==c.shiny||!integer(b.id)||b.id<1||
     !between(b.hp,1,1e8)||!between(b.maxHp,b.hp,1e8)||!between(b.x,-1e8,1e8)||!between(b.y,-1e8,1e8)||
     !between(b.dmg,0,1e6)||typeof b.beh!=='string'||b.beh.length>32)return null;
  // Require the actor's position to belong to this actual arena.
  const ts=G.Tiles?.T*G.Sprites?.PX,ax=c.tx*ts+ts/2,ay=c.ty*ts+ts/2;
  if(!finite(ts)||ts<=0||Math.hypot(b.x-ax,b.y-ay)>(c.r+2)*ts)return null;
  return {c,b,t:d.t};
 }
 function apply(frame){
  const s=session,d=frame?.pkmsvvRiftSync;
  if(!s||s.isHost||!same(s)||!matches(s,d)||d.seq!==s.lastSeq||!G.Coop?.active||G.Coop.isHost)return false;
  const f=validFight(d.fight);if(!f)return false;
  const {c,b,t}=f;
  let a=G.Rift?.arena;
  if(!a){
   // Native entry runs only once; do not resurrect a completed/seen arena,
   // award a missing result, or enter from a choice/end screen.
   if(s.seen.has(key(c))||G.Game?.state!=='playing')return false;
   G.Rift.onEvent(['arena',c]);a=G.Rift.arena;
   if(!a)return false;s.entries++;
  }
  if(a.phase!=='fight'||key(a)!==key(c)||(a.bossId&&a.bossId!==b.id))return false;
  let e=G.EnemyMgr.get(b.id);
  if(e&&(e.remote!==true||e.dex!==b.dex||e.dead||!!e.shiny!==b.shiny))return false;
  if(!e){
   e=G.EnemyMgr.addRemote({...b,hp:b.maxHp});
   if(!e||e.remote!==true||e.id!==b.id||e.dex!==b.dex)return false;
   s.bosses++;
  }
  a.bossId=b.id;a.t=t;s.clock={key:key(c),t};
  e.legend=true;e.flying=false;e.hp=b.hp;e.maxHp=b.maxHp;
  if(e.net){e.net.x=b.x;e.net.y=b.y;e.net.age=0;}
  s.updates++;
  return true;
 }
 // Called only by the opt-in P0 native arena tick. The guest may animate
 // between frames, but must not count down seconds while host time is absent.
 // Never infer win/loss or affect host, post-fight, solo or legacy sessions.
 function advanceClock(a,dt){
  const next=a.t+dt,s=session;
  if(!s||s.isHost||!same(s)||!G.Coop?.active||G.Coop.isHost||a.phase!=='fight'||
     !finite(a.t)||!finite(dt)||dt<0)return next;
  const c=config(a);
  if(!c)return next;
  if(s.clock?.key!==key(c))return Math.min(next,.5);
  return Math.max(s.clock.t,Math.min(next,s.clock.t+MAX_CLOCK_LEAD));
 }
 function status(){
  const s=session;return s?{room:s.room,host:s.host,serial:s.serial,seed:s.seed,isHost:s.isHost,seq:s.seq,lastSeq:s.lastSeq,rejected:s.rejected,entries:s.entries,bosses:s.bosses,updates:s.updates,hostElapsed:s.clock?.t??null}:null;
 }
 return Object.freeze({begin,end,stamp,accept,allowArenaEvent,apply,advanceClock,status});
})();
