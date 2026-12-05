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
// Verify a committed, trusted game document instead of waiting for every image
// to finish. A slow asset must not freeze a usable game or make Join roll back.
async function loadGameWindow(win,url,{allowed,timeout=10000,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(typeof allowed!=='function')throw Error('Missing game navigation policy');
 const expected=new URL(url),contents=win.webContents,deadline=now()+timeout;
 let cancelled=false,settled=false,resolved=false,loadError=null,navigated=false;
 const mark=()=>{navigated=true;};
 contents.on?.('did-navigate',mark);contents.on?.('dom-ready',mark);
 try{
  // Always consume late navigation rejection, including after readiness succeeds.
  Promise.resolve().then(()=>win.loadURL(url)).then(()=>{settled=resolved=true;},error=>{
   settled=true;if(error?.errno===-3||error?.code==='ERR_ABORTED')cancelled=true;else loadError=error;
  });
  while(now()<deadline){
   if(win.isDestroyed())throw Error('Game window closed during startup');
   if(loadError)throw loadError;
   const current=contents.getURL();let target;
   try{target=new URL(current);}catch(_){target=null;}
   if(current&&current!=='about:blank'&&!allowed(current))throw Error('Unexpected game navigation during startup');
   const correct=target?.origin===expected.origin&&allowed(current);
   if(correct&&(navigated||resolved||(cancelled&&target.href===expected.href))){
    let timer;
    try{
     // webContents.executeJavaScript waits for the full load, including images.
     // The committed main frame can evaluate readiness immediately at DOM-ready.
     const ready=await Promise.race([
      (contents.mainFrame||contents).executeJavaScript("document.readyState!=='loading' && !!document.querySelector('#scr-menu') && !!window.G?.DB?.save",true),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(false),Math.max(1,deadline-now()));})
     ]);
     if(loadError)throw loadError;
     if(ready)return{cancelled,url:current};
    }catch(error){if(win.isDestroyed()||loadError)throw error;/* Reload can replace the JS context. */}
    finally{clearTimeout(timer);}
   }else if(settled&&current==='about:blank')throw Error('Game navigation did not open a document');
   if(now()<deadline)await sleep(Math.min(100,deadline-now()));
  }
  const error=Error('Game UI did not become ready within '+timeout+'ms.');error.code='GAME_UI_TIMEOUT';throw error;
 }finally{contents.removeListener?.('did-navigate',mark);contents.removeListener?.('dom-ready',mark);}
}
module.exports={startOnAvailablePort,launchUrl,loadGameWindow};
