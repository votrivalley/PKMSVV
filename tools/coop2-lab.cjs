'use strict';
// Local test harness only. No arbitrary bind, upstream, account, logging or persistence.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {WebSocketServer}=require('ws');
async function lab({ttl=300000,timeout=40000,additionalOrigins=[],raidDirect=false}={}){
 if(!Array.isArray(additionalOrigins)||additionalOrigins.length>4||additionalOrigins.some(s=>typeof s!=='string'||!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(s)))throw Error('Loopback lab origins only');
 const wss=new WebSocketServer({noServer:true,maxPayload:18000,perMessageDeflate:false});
 const files=['wifi-bus.js','social-lan.js','simple-pair.js','wifi-ui.js',...(raidDirect?['raid-direct-pair-qa.js']:[])];
 const server=http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.headers.host!==address){res.writeHead(403);return res.end();}
  const file=req.url.split('?')[0].slice(1);
  const raidFiles={'raid-authority-lab.js':'raid-authority-lab.cjs','raid-session-lab.js':'raid-p2p-session-lab.cjs'};
  if(Object.hasOwn(raidFiles,file)){
   res.setHeader('Content-Type','text/javascript; charset=utf-8');
   return res.end(fs.readFileSync(path.join(__dirname,'../lan-server',raidFiles[file])));
  }
  if(files.includes(file)){
   res.setHeader('Content-Type','text/javascript; charset=utf-8');
   return res.end(fs.readFileSync(path.join(__dirname,'../src/lan',file)));
  }
  if(file.startsWith('game/')){
   const root=path.resolve(__dirname,'../dist/lan/game');
   const target=path.resolve(root,file.slice(5)||'index.html');
   if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){
    res.writeHead(404);return res.end();
   }
   const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
   res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');
   if(target===path.join(root,'index.html')){
    const html=fs.readFileSync(target,'utf8');
    return res.end(html.replace(/<head>/i,'<head><meta name="coop2-lab">'));
   }
   return fs.createReadStream(target).on('error',()=>res.destroy()).pipe(res);
  }
  if(file){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  let html=fs.readFileSync(path.join(__dirname,'coop2-lab.html'),'utf8');
  if(raidDirect){
   html=html.replace('<meta name="coop2-lab">','<meta name="coop2-lab"><meta name="coop2-raid-lab" content="'+url.replace('http:','ws:')+'/pair">');
   html=html.replace('</html>','<script src="raid-authority-lab.js"></script><script src="raid-session-lab.js"></script><script src="raid-direct-pair-qa.js"></script></html>');
  }
  res.end(html);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const address='127.0.0.1:'+server.address().port,url='http://'+address;
 const origins=new Set([url,...additionalOrigins]);
 // Counts only, no addresses, codes, headers or SDP retained.
 const admission={accepted:0,path:0,host:0,origin:0,capacity:0};
 server.on('upgrade',(req,socket,head)=>{
  const rejected=req.url!=='/pair'?'path':req.headers.host!==address?'host':!origins.has(req.headers.origin)?'origin':wss.clients.size>=64?'capacity':null;
  if(rejected){admission[rejected]++;return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');}
  wss.handleUpgrade(req,socket,head,ws=>{admission.accepted++;wss.emit('connection',ws,req);});
 });
 const rooms=require('../lan-server/pair.cjs')(wss,{ttl,timeout,allowRaid:raidDirect===true});
 return {url,rooms,admission:()=>({...admission}),
 // Test harness control only; not a network API. Register independent
 // compiled Web/Android-root servers after they acquire ephemeral ports.
 allowOrigin(origin){
  if(typeof origin!=='string'||!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)||origins.size>=5)throw Error('Loopback lab origins only');
  origins.add(origin);
 },
 close(){for(const ws of wss.clients)ws.terminate();wss.close();server.close();}};
}
module.exports=lab;
if(require.main===module)lab().then(x=>console.log(x.url+'/?pkmsvvWifi=1'));
