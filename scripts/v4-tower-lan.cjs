'use strict';
// Operator-started QA server. Bind only to the selected local interface.
const path=require('node:path'),fs=require('node:fs');
const {startServer,lanAddresses}=require('../lan-server/server.cjs');
function automatic(){
 const ips=lanAddresses();
 for(const [name,rows] of Object.entries(require('node:os').networkInterfaces())){
  if(!/wi-?fi|wireless|wlan/i.test(name))continue;
  const ip=rows.find(r=>ips.includes(r.address));if(ip)return ip.address;
 }
 return ips.length===1?ips[0]:'127.0.0.1';
}
const host=process.argv[2]==='auto'?automatic():process.argv[2]||'127.0.0.1',root=path.resolve(process.env.ALPHA||'dist/lan');
if(host!=='127.0.0.1'&&!lanAddresses().includes(host))throw Error('Choose a local LAN address');
const js=fs.readFileSync(path.join(root,'game/js/app.min.js'),'utf8');
if(!js.includes('V4TowerParty')||!js.includes('towerReceive'))throw Error('Requires V4 Tower LAN Alpha');
startServer({root,host,towerPilot:true,port:45409}).then(server=>{
 console.log('V4 Tower LAN Alpha · http://'+host+':'+server.port+'/game/');
 console.log('Ctrl+C to stop');
 if(process.platform==='win32'&&process.argv[2]==='auto'){
  const url='http://'+host+':'+server.port+'/game/';
  require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true});
 }
 process.once('SIGINT',()=>server.close());
}).catch(e=>{console.error(e.message);process.exitCode=1;});
