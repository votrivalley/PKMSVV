import {DurableObject} from 'cloudflare:workers';
import {Directory,admit,LIMITS} from './directory.mjs';
import {checkRequest,ipKey} from './edge.mjs';
function error(status){return new Response('Room directory unavailable',{status,headers:{'Cache-Control':'no-store'}});}
export default {async fetch(request,env){
 const status=checkRequest(request,env);if(status!==101)return error(status);
 // Only this Worker can address the DO. Drop all untrusted internal headers.
 const key=await ipKey(request.headers.get('cf-connecting-ip'),env.PAIR_IP_HMAC);
 const headers=new Headers(request.headers);headers.delete('x-pkmsvv-rate-key');headers.set('x-pkmsvv-rate-key',key);
 headers.delete('cf-connecting-ip');headers.delete('x-forwarded-for');headers.delete('x-real-ip');headers.delete('cookie');headers.delete('authorization');
 return env.PAIR_DIRECTORY.get(env.PAIR_DIRECTORY.idFromName('directory-v3')).fetch(new Request(request,{headers}));
}};
export class PairDirectory extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);this.directory=new Directory();this.tail=Promise.resolve();
  for(const ws of ctx.getWebSockets()){
   try{if(!this.directory.restore(ws,ws.deserializeAttachment()))ws.close(4000,'expired');}catch{try{ws.close(4000,'invalid');}catch{}}
  }
 }
 serial(fn){const p=this.tail.then(fn);this.tail=p.catch(()=>{});return p;}
 async schedule(){
  const rate=await this.ctx.storage.get('admission');
  const expiry=rate?(rate.window+1)*60000:Infinity;
  const next=Math.min(this.directory.nextExpiry(),expiry),old=await this.ctx.storage.getAlarm();
  if(next===Infinity){if(old!==null)await this.ctx.storage.deleteAlarm();}
  else if(next!==old)await this.ctx.storage.setAlarm(Math.max(Date.now()+1,next));
 }
 fetch(request){return this.serial(async()=>{
  if(this.env.PAIR_ENABLED!=='1'||request.headers.get('upgrade')?.toLowerCase()!=='websocket')return error(503);
  this.directory.reap();if(this.directory.size>=LIMITS.sockets)return error(429);
  const rate=admit(await this.ctx.storage.get('admission'),request.headers.get('x-pkmsvv-rate-key')||'',Date.now());
  if(!rate.allowed)return error(429);
  await this.ctx.storage.put('admission',rate.state);
  const [client,server]=Object.values(new WebSocketPair());
  this.ctx.acceptWebSocket(server);this.directory.open(server);await this.schedule();
  return new Response(null,{status:101,webSocket:client});
 });}
 webSocketMessage(ws,message){return this.serial(async()=>{this.directory.message(ws,message);await this.schedule();});}
 webSocketClose(ws){return this.serial(async()=>{this.directory.disconnected(ws);await this.schedule();});}
 webSocketError(ws){return this.serial(async()=>{this.directory.disconnected(ws);await this.schedule();});}
 alarm(){return this.serial(async()=>{
  this.directory.reap();const rate=await this.ctx.storage.get('admission');
  if(rate&&(rate.window+1)*60000<=Date.now())await this.ctx.storage.delete('admission');
  await this.schedule();
 });}
}
