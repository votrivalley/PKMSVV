'use strict';
/* Dependency-free port fallbacks to avoid EADDRINUSE crashing the desktop host. */
async function startOnAvailablePort(startServer,{root,host='0.0.0.0',ports=[37816,37817,37818,37819]}={}){
 if(!Array.isArray(ports)||!ports.length)throw Error('No LAN ports configured');
 let lastError;
 for(let index=0;index<ports.length;index++){
  const port=ports[index];
  try{
   const server=await startServer({root,host,port});
   return {server,fallback:index>0};
  }catch(e){
   lastError=e;
   if(e?.code!=='EADDRINUSE'&&e?.code!=='EACCES')throw e;
  }
 }
 const e=new Error('Các cổng LAN '+ports.join(', ')+' đều bận. Đóng Host cũ hoặc khởi động lại Windows.');
 e.code=lastError?.code||'EADDRINUSE';throw e;
}
function launchUrl(port){
 if(!Number.isInteger(port)||port<=0||port>65535)throw Error('LAN port invalid');
 return 'http://127.0.0.1:'+port+'/game/';
}
// A language change or an explicit Join may cancel the first navigation after
// the UI becomes interactive. Accept -3 only after verifying the new trusted
// page really contains the game; never turn a failed load into a blank window.
async function loadGameWindow(win,url,{allowed,timeout=10000,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(typeof allowed!=='function')throw Error('Missing game navigation policy');
 let cancelled=false;
 try{await win.loadURL(url);}catch(error){
  if(error?.errno!==-3&&error?.code!=='ERR_ABORTED')throw error;
  cancelled=true;
 }
 const deadline=now()+timeout;
 while(now()<deadline){
  if(win.isDestroyed())throw Error('Game window closed during startup');
  const current=win.webContents.getURL();
  if(!allowed(current))throw Error('Unexpected game navigation during startup');
  let timer;
  try{
   const ready=await Promise.race([
    win.webContents.executeJavaScript("document.readyState!=='loading' && !!document.querySelector('#scr-menu') && !!window.G?.DB?.save",true),
    new Promise(resolve=>{timer=setTimeout(()=>resolve(false),Math.max(1,deadline-now()));})
   ]);
   if(ready)return{cancelled,url:current};
  }catch(error){if(win.isDestroyed())throw error;/* New document can replace the execution context. */}
  finally{clearTimeout(timer);}
  if(now()<deadline)await sleep(Math.min(100,deadline-now()));
 }
 throw Error('Game UI did not become ready within '+timeout+'ms.');
}
module.exports={startOnAvailablePort,launchUrl,loadGameWindow};
