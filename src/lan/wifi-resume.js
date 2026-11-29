'use strict';
// Stage 17b: bounded, in-memory, authenticated replacement-link transport.
// This does NOT join a room, replace native actors, settle a match, or alter
// the save. Callers must retain both original live runtimes, freeze unsafe
// simulation, and coordinate binding before replay. Not enabled in live play.
G.PKMSVVWifiResume=(()=>{
 const VERSION=1,MAX_BYTES=2097152,MAX_FRAMES=512,MAX_PACKET=262144;
 const text=new TextEncoder(),bytes=s=>text.encode(s).length;
 const integer=Number.isSafeInteger;
 const hex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('');
 const unhex=s=>Uint8Array.from(s.match(/../g)||[],v=>parseInt(v,16));
 function scopeOf(s){
  if(!s||!/^wifi-[0-9a-f]{24}$/.test(s.room)||!/^lan-[0-9a-f]{20}$/.test(s.host)||!/^lan-[0-9a-f]{20}$/.test(s.guest)||
     s.host===s.guest||!integer(s.serial)||s.serial<1||s.mode!=='coop')throw Error('Invalid Wi-Fi resume scope');
  return JSON.stringify([s.room,s.host,s.guest,s.serial,s.mode]);
 }
 function session(scope,local,secret,deliver,limits={}){
  const key=scopeOf(scope),role=local===scope.host?'host':local===scope.guest?'guest':null,remote=role==='host'?scope.guest:scope.host;
  if(!role||typeof deliver!=='function'||!/^([0-9a-f]{32})$/.test(secret))throw Error('Invalid resume peer');
  const maxBytes=limits.bytes??MAX_BYTES,maxFrames=limits.frames??MAX_FRAMES;
  if(!integer(maxBytes)||maxBytes<1||maxBytes>MAX_BYTES||!integer(maxFrames)||maxFrames<1||maxFrames>MAX_FRAMES)throw Error('Invalid replay limits');
  const pending=new Map();
  let generation=0,tx=0,rx=0,acked=0,used=0,writer=null,paused=false,started=false,failed=null,offer=null,busy=false,signingKey=null;
  const state=()=>Object.freeze({generation,tx,rx,acked,pending:pending.size,bytes:used,bound:!!writer,failed});
  function fail(reason){if(!failed)failed=reason;writer=null;offer=null;throw Error(failed);}
  function live(){if(failed)throw Error(failed);}
  function detach(){writer=null;paused=false;return state();}
  function bindInitial(write){
   live();if(started||typeof write!=='function')throw Error('Initial link already bound');
   started=true;writer=write;
  }
  function emit(packet){
   if(!writer)return false;
   const send=writer;
   try{send(packet);return true;}catch(_){writer=null;return false;}
  }
  const base=t=>({v:VERSION,t,scope:key,gen:generation,from:local,ack:rx});
  function frame(seq,entry){return {...base('resume-data'),seq,data:JSON.parse(entry.json)};}
  function enqueue(data){
   live();if(!started)throw Error('Initial link not bound');
   let json;try{json=JSON.stringify(data);}catch(_){return fail('Invalid replay payload');}
   if(typeof json!=='string')return fail('Invalid replay payload');
   const size=bytes(json)+512;
   if(size>MAX_PACKET||pending.size>=maxFrames||used+size>maxBytes||tx>=Number.MAX_SAFE_INTEGER-1)return fail('Replay journal capacity exceeded');
   const seq=++tx,entry={json,size};
   pending.set(seq,entry);used+=size;
   if(writer&&!paused)emit(frame(seq,entry));
   return seq;
  }
  function ack(n){
   if(!integer(n)||n<0||n>tx)return fail('Impossible replay acknowledgement');
   if(n<=acked)return;
   for(let i=acked+1;i<=n;i++){
    const entry=pending.get(i);
    if(!entry)return fail('Replay history gap');
    used-=entry.size;pending.delete(i);
   }
   acked=n;
  }
  function receive(packet){
   live();
   // Foreign/stale generations are ignored before touching either watermark.
   if(!writer||!packet||packet.v!==VERSION||packet.scope!==key||packet.gen!==generation||packet.from!==remote||
      !['resume-data','resume-ack'].includes(packet.t))return false;
   if(packet.t==='resume-data'&&(!integer(packet.seq)||packet.seq<1||packet.seq>rx+1))return fail('Replay receive sequence gap');
   ack(packet.ack);
   if(packet.t==='resume-ack')return true;
   if(packet.seq<=rx){emit(base('resume-ack'));return true;}
   let json;try{json=JSON.stringify(packet.data);}catch(_){return fail('Invalid replay payload');}
   if(typeof json!=='string'||bytes(json)+512>MAX_PACKET)return fail('Invalid replay payload');
   // Synchronous delivery is a contract. If the handler throws after partial
   // mutation, the session becomes unusable, never retry that event.
   rx=packet.seq;
   try{const result=deliver(JSON.parse(json),rx);if(result&&typeof result.then==='function')return fail('Async replay handler is unsupported');}
   catch(_){return fail('Replay handler failed');}
   emit(base('resume-ack'));return true;
  }
  function flush(){
   live();if(!writer)throw Error('No replay link');
   // Replacement bind is deliberately muted until both peers are ready.
   // Keep newly generated frames behind all earlier journal entries.
   paused=true;
   for(const [seq,entry] of pending){
    if(!emit(frame(seq,entry)))return false;
   }
   paused=false;return true;
  }
  function description(d,type){
   if(!d||d.type!==type||typeof d.sdp!=='string'||!d.sdp||bytes(d.sdp)>16000)throw Error('Invalid resume SDP');
   return {type,sdp:d.sdp};
  }
  async function hmac(){
   if(!crypto?.subtle||!crypto?.getRandomValues)throw Error('Secure Web Crypto is required to resume');
   if(!signingKey)signingKey=await crypto.subtle.importKey('raw',unhex(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
   return signingKey;
  }
  const canonical=p=>JSON.stringify([VERSION,p.kind,p.scope,p.gen,p.nonce,p.ack,p.offerProof||'',p.description.type,p.description.sdp]);
  async function sign(p){return hex(await crypto.subtle.sign('HMAC',await hmac(),text.encode(canonical(p))));}
  async function verify(p){return /^[0-9a-f]{64}$/.test(p.proof||'')&&await crypto.subtle.verify('HMAC',await hmac(),unhex(p.proof),text.encode(canonical(p)));}
  function packet(raw,kind,type){
   if(!raw||raw.v!==VERSION||raw.kind!==kind||raw.scope!==key||raw.gen!==generation+1||!integer(raw.gen)||
      !/^[0-9a-f]{32}$/.test(raw.nonce)||!integer(raw.ack)||raw.ack<acked||raw.ack>tx||
      !/^[0-9a-f]{64}$/.test(raw.proof||''))throw Error('Invalid or stale resume ticket');
   if(kind==='offer'&&raw.offerProof!==undefined||kind==='answer'&&!/^[0-9a-f]{64}$/.test(raw.offerProof||''))throw Error('Invalid resume proof binding');
   const p={v:VERSION,kind,scope:key,gen:raw.gen,nonce:raw.nonce,ack:raw.ack,description:description(raw.description,type),proof:raw.proof};
   if(kind==='answer')p.offerProof=raw.offerProof;
   return p;
  }
  function detached(who){
   live();if(!started||writer||busy||role!==who)throw Error('Resume requires the original detached peer');
  }
  const publicTicket=p=>JSON.parse(JSON.stringify(p));
  async function makeOffer(d){
   detached('host');if(offer)throw Error('Resume already pending');
   const desc=description(d,'offer');busy=true;
   try{
    const p={v:VERSION,kind:'offer',scope:key,gen:generation+1,nonce:hex(crypto.getRandomValues(new Uint8Array(16))),ack:rx,description:desc};
    p.proof=await sign(p);live();offer={ticket:p,ready:false};return publicTicket(p);
   }finally{busy=false;}
  }
  async function readOffer(raw){
   detached('guest');if(offer)throw Error('Resume already pending');
   const p=packet(raw,'offer','offer');busy=true;
   try{if(!await verify(p))throw Error('Resume offer authentication failed');live();offer={ticket:p,ready:false};return {...p.description};}
   finally{busy=false;}
  }
  async function makeAnswer(d){
   detached('guest');if(!offer||offer.ready)throw Error('No unconsumed resume offer');
   const q=offer.ticket,desc=description(d,'answer');busy=true;
   try{
    const p={v:VERSION,kind:'answer',scope:key,gen:q.gen,nonce:q.nonce,ack:rx,offerProof:q.proof,description:desc};
    p.proof=await sign(p);live();offer.ready=true;offer.remoteAck=q.ack;return publicTicket(p);
   }finally{busy=false;}
  }
  async function readAnswer(raw){
   detached('host');if(!offer||offer.ready)throw Error('No unconsumed resume offer');
   const p=packet(raw,'answer','answer'),q=offer.ticket;
   if(p.nonce!==q.nonce||p.offerProof!==q.proof)throw Error('Resume answer does not match offer');
   busy=true;
   try{if(!await verify(p))throw Error('Resume answer authentication failed');live();offer.ready=true;offer.remoteAck=p.ack;return {...p.description};}
   finally{busy=false;}
  }
  function bindReplacement(write){
   live();if(writer||busy||!offer?.ready||typeof write!=='function')throw Error('Replacement link is not authenticated');
   // Never trust a peer to roll back a previously confirmed delivery. Packet
   // validation already checked the other bound; recheck before mutation.
   if(offer.remoteAck<acked||offer.remoteAck>tx)return fail('Resume watermark outside retained history');
   ack(offer.remoteAck);generation=offer.ticket.gen;offer=null;writer=write;paused=true;
   // Callers bind both ends before flush(). No automatic replay on DC open.
   return state();
  }
  return Object.freeze({state,bindInitial,detach,enqueue,receive,flush,makeOffer,readOffer,makeAnswer,readAnswer,bindReplacement});
 }
 return Object.freeze({session,scopeOf,VERSION,MAX_BYTES,MAX_FRAMES,MAX_PACKET});
})();
