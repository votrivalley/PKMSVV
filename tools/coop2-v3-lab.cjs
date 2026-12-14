'use strict';
// Disposable loopback test bridge for the exact v3 Directory core.
// Real workerd/Hibernation is covered by the independent adapter gate.
const http=require('node:http'),{WebSocketServer}=require('ws'),{once}=require('node:events');
module.exports=async function lab({additionalOrigins=[]}={}){
 const {Directory}=await import('../services/coop2-directory/directory.mjs'),dir=new Directory();
 const origins=new Set(),wss=new WebSocketServer({noServer:true,maxPayload:18000,perMessageDeflate:false});
 function allowOrigin(o){if(!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(o)||origins.size>=6&&!origins.has(o))throw Error('Loopback origins only');origins.add(o);}
 for(const o of additionalOrigins)allowOrigin(o);
 const server=http.createServer((req,res)=>{res.writeHead(404);res.end();});
 server.listen(0,'127.0.0.1');await once(server,'listening');const address='127.0.0.1:'+server.address().port;
 const stats={accepted:0,rejected:0,offers:0,answers:0};
 server.on('upgrade',(req,socket,head)=>{
  if(req.url!=='/pair'||req.headers.host!==address||!origins.has(req.headers.origin)||wss.clients.size>=64){stats.rejected++;return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');}
  wss.handleUpgrade(req,socket,head,ws=>{
   stats.accepted++;
   const adapter={get readyState(){return ws.readyState;},serializeAttachment(){},send(s){ws.send(s);},close(code,reason){ws.close(code,reason);}};
   ws.on('message',(buf,binary)=>{
    const raw=binary?buf:buf.toString();try{const t=JSON.parse(raw).t;if(t==='offer')stats.offers++;if(t==='answer')stats.answers++;}catch{}
    dir.message(adapter,raw);
   });
   ws.on('error',()=>dir.disconnected(adapter));ws.on('close',()=>dir.disconnected(adapter));dir.open(adapter);
  });
 });
 const timer=setInterval(()=>dir.reap(),100);
 return {url:'http://'+address,get rooms(){return new Map(dir.hosts.map(h=>[h.code,{mode:h.mode}]));},get sessions(){return dir.size;},admission:()=>({...stats}),allowOrigin,
  close(){clearInterval(timer);for(const ws of wss.clients)ws.terminate();wss.close();server.close();}};
};
