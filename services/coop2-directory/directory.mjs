// Standalone, dependency-free protocol state machine. No game traffic or
// opaque invitation bytes are written to persistent state or attachments.
const MODES=new Set(['coop','royale','eggrush','berry','berryeasy','fossil_lab','arena','champion','raid']);
const CODE=/^[1-9]\d{5}$/;
const TICKET=/^PKMWIFI1\.[JZ]\.[A-Za-z0-9_-]{20,16000}$/;
const TOKEN=/^[0-9a-f-]{36}$/;
export const LIMITS=Object.freeze({rooms:64,sockets:256,ttl:300000,initial:8000,handshake:40000,answerWindow:20000,frameBytes:18000,frames:120,ipPerMinute:20,globalPerMinute:120});
function defaultCode(){const a=new Uint32Array(1);do{crypto.getRandomValues(a);}while(a[0]>=4294800000);return String(100000+a[0]%900000);}
function exact(obj,keys){return Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));}
export function parseFrame(raw){
 if(typeof raw!=='string'||raw.length>LIMITS.frameBytes||new TextEncoder().encode(raw).length>LIMITS.frameBytes)return null;
 let m;try{m=JSON.parse(raw);}catch{return null;}
 if(!m||typeof m!=='object'||Array.isArray(m)||m.v!==3||typeof m.token!=='string'||!TOKEN.test(m.token))return null;
 const base=['v','t','token'];
 if(m.t==='host'&&exact(m,[...base,'mode'])&&MODES.has(m.mode))return m;
 if(m.t==='join'&&exact(m,[...base,'mode','code'])&&MODES.has(m.mode)&&typeof m.code==='string'&&CODE.test(m.code))return m;
 if(m.t==='offer'&&exact(m,[...base,'id','ticket'])&&typeof m.id==='string'&&TOKEN.test(m.id)&&typeof m.ticket==='string'&&TICKET.test(m.ticket))return m;
 if(m.t==='reject'&&exact(m,[...base,'id'])&&typeof m.id==='string'&&TOKEN.test(m.id))return m;
 if(m.t==='answer'&&exact(m,[...base,'ticket'])&&typeof m.ticket==='string'&&TICKET.test(m.ticket))return m;
 return null;
}
export class Directory{
 constructor({now=Date.now,uuid=()=>crypto.randomUUID(),code=defaultCode,limits=LIMITS}={}){
  Object.assign(this,{now,uuid,code,limits});this.sessions=new Map();
 }
 get size(){return this.sessions.size;}
 get hosts(){return [...this.sessions.values()].filter(s=>s.role==='host');}
 find(id){return [...this.sessions.values()].find(s=>s.id===id);}
 children(host){return [...this.sessions.values()].filter(s=>s.role==='guest'&&s.parent===host.id);}
 save(s){const {socket,...metadata}=s;socket.serializeAttachment(metadata);}
 emit(s,data){try{s.socket.send(JSON.stringify(data));return true;}catch{return false;}}
 close(s,reason='invalid',status=4000){
  if(!s||!this.sessions.delete(s.socket))return;
  try{s.socket.serializeAttachment(null);}catch{}
  if(s.role==='host')for(const guest of this.children(s))this.close(guest,'expired');
  if(s.role==='guest'&&s.stage!=='answered'){
   const host=this.find(s.parent);
   if(host?.role==='host')this.emit(host,{t:'cancel',id:s.id});
  }
  try{s.socket.close(status,reason);}catch{}
 }
 restore(socket,metadata){
  if(!metadata||!['new','host','guest'].includes(metadata.role)||typeof metadata.id!=='string'||typeof metadata.token!=='string'||!Number.isSafeInteger(metadata.expires))return false;
  if(socket.readyState!==1||this.sessions.has(socket)||this.find(metadata.id))return false;
  this.sessions.set(socket,{...metadata,socket});return true;
 }
 reap(){
  const t=this.now();
  for(const s of [...this.sessions.values()])if(s.expires<=t)this.close(s,'expired');
  for(const s of [...this.sessions.values()])if(s.role==='guest'&&this.find(s.parent)?.role!=='host')this.close(s,'expired');
 }
 nextExpiry(){return Math.min(Infinity,...[...this.sessions.values()].map(s=>s.expires));}
 open(socket){
  this.reap();if(this.size>=this.limits.sockets){try{socket.close(4000,'limit');}catch{}return false;}
  const s={socket,id:this.uuid(),token:this.uuid(),role:'new',stage:'new',expires:this.now()+this.limits.initial,frames:0};
  this.sessions.set(socket,s);this.save(s);
  if(!this.emit(s,{v:3,t:'hello',token:s.token,expiresIn:this.limits.initial})){this.close(s,'offline');return false;}
  return true;
 }
 message(socket,raw){
  this.reap();const s=this.sessions.get(socket);if(!s)return;
  if(++s.frames>this.limits.frames)return this.close(s,'limit');
  const m=parseFrame(raw);
  if(!m||m.token!==s.token)return this.close(s,'invalid');
  this.save(s);
  if(s.role==='new'){
   if(m.t==='host'){
    if(this.hosts.length>=this.limits.rooms)return this.close(s,'limit');
    let code='';
    for(let i=0;i<32;i++){const c=this.code();if(CODE.test(c)&&!this.hosts.some(h=>h.code===c)){code=c;break;}}
    if(!code)return this.close(s,'limit');
    Object.assign(s,{role:'host',stage:'open',code,mode:m.mode,expires:this.now()+this.limits.ttl});this.save(s);
    if(!this.emit(s,{t:'code',code,expiresIn:this.limits.ttl}))this.close(s,'offline');return;
   }
   if(m.t!=='join')return this.close(s,'invalid');
   const host=this.hosts.find(h=>h.code===m.code&&h.mode===m.mode);
   if(!host||this.children(host).length>=(host.mode==='raid'?3:9))return this.close(s,'missing');
   Object.assign(s,{role:'guest',stage:'waiting',parent:host.id,mode:host.mode,expires:Math.min(host.expires,this.now()+this.limits.handshake)});this.save(s);
   // A host must explicitly allow an invitation before an offer is sent.
   if(!this.emit(host,{t:'join',id:s.id}))this.close(host,'offline');return;
  }
  if(s.role==='host'){
   if(m.t!=='offer'&&m.t!=='reject')return this.close(s,'invalid');
   const guest=this.find(m.id);
   if(!guest||guest.role!=='guest'||guest.parent!==s.id)return; // stale or unrelated request, never relay
   if(m.t==='reject'){this.close(guest,'rejected');return;}
   if(guest.stage!=='waiting')return this.close(s,'invalid');
   // Only an accepted, first offer gets a separate bounded answer window.
   // Do not let an offer renew its host room, replay, or revive an expired guest.
   guest.stage='offered';guest.expires=Math.min(s.expires,this.now()+this.limits.answerWindow);this.save(guest);
   if(!this.emit(guest,{t:'offer',ticket:m.ticket}))this.close(guest,'offline');return;
  }
  if(s.role!=='guest'||s.stage!=='offered'||m.t!=='answer')return this.close(s,'invalid');
  const host=this.find(s.parent);
  if(!host||host.role!=='host')return this.close(s,'expired');
  s.stage='answered';this.save(s);
  if(!this.emit(host,{t:'answer',id:s.id,ticket:m.ticket})){this.close(host,'offline');return;}
  this.close(s,'paired',1000);
 }
 disconnected(socket){this.close(this.sessions.get(socket),'offline');}
}
// Persist only the bounded one-minute admission counter across hibernation.
// Hash the peer address at the trusted Worker edge; never store a raw IP.
export function admit(previous,key,now,limits=LIMITS){
 const window=Math.floor(now/60000),current=previous?.window===window?previous:{window,total:0,counts:{}};
 if(!/^[a-f0-9]{64}$/.test(key)||current.total>=limits.globalPerMinute)return {allowed:false,state:current};
 const n=current.counts[key]||0;
 if(n>=limits.ipPerMinute)return {allowed:false,state:current};
 return {allowed:true,state:{window,total:current.total+1,counts:{...current.counts,[key]:n+1}}};
}
