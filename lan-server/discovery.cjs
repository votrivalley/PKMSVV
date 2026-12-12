'use strict';
/* Simple UDP advertisement to nearby Android APKs on the SAME local Wi-Fi.
 * Host still uses the WS LAN server; this only finds its address automatically.
 */
const dgram=require('node:dgram');
const os=require('node:os');
const DISCOVERY_PORT=37820,QUERY='PKMSVV_DISCOVER_V1',PROTOCOL='pkmsvv-lan-v1';
function startDiscovery({port,name=os.hostname(),listenPort=DISCOVERY_PORT,logger=()=>{}}={}){
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid LAN host port');
 const socket=dgram.createSocket({type:'udp4',reuseAddr:false});
 let closed=false;
 socket.on('message',(raw,remote)=>{
  if(raw.toString('utf8')!==QUERY||remote.size>256)return;
  const p=remote.address.split('.').map(Number);
  const local=p.length===4&&(p[0]===10||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168));
  if(!local)return;
  const message=Buffer.from(JSON.stringify({service:PROTOCOL,name:String(name).slice(0,42),port}));
  socket.send(message,remote.port,remote.address,error=>{if(error)logger('UDP reply: '+error.message);});
 });
 socket.on('error',error=>logger('UDP discovery: '+error.message));
 socket.bind(listenPort,'0.0.0.0',()=>logger('Discovery UDP listening '+listenPort));
 return {close:()=>{if(!closed){closed=true;try{socket.close();}catch(_){}}},port:listenPort};
}
// One bounded broadcast, never a subnet scan. Use the reply source, not an advertised URL.
function nearby({timeout=1500}={}){
 return new Promise(resolve=>{
  const socket=dgram.createSocket('udp4'),found=new Map();
  let done=false;
  const finish=()=>{if(done)return;done=true;clearTimeout(timer);try{socket.close();}catch{}resolve([...found.values()]);};
  const timer=setTimeout(finish,timeout);
  socket.on('error',finish);
  socket.on('message',(bytes,r)=>{
   if(bytes.length>512||found.size>=12||!(/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/).test(r.address))return;
   try{
    const m=JSON.parse(bytes.toString('utf8'));
    if(m.service!==PROTOCOL||!Number.isInteger(m.port)||m.port<1024||m.port>65535)return;
    const address=r.address+':'+m.port;
    found.set(address,{address,name:String(m.name||'LAN').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,42)});
   }catch{}
  });
  socket.bind(0,'0.0.0.0',()=>{
   if(done)return;
   try{socket.setBroadcast(true);socket.send(Buffer.from(QUERY),DISCOVERY_PORT,'255.255.255.255',e=>{if(e)finish();});}catch{finish();}
  });
 });
}
module.exports={nearby,startDiscovery,DISCOVERY_PORT,QUERY,PROTOCOL};
