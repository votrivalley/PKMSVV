'use strict';
// Child of windows-real-upgrade-e2e.cjs: runs inside the real 4.0.0 Electron runtime
// (ELECTRON_RUN_AS_NODE) and plays the role of the game main process.
const fs=require('node:fs'),path=require('node:path'),{Readable}=require('node:stream');
const stage=process.env.PKMSVV_E2E_STAGE,mode=process.env.PKMSVV_E2E_MODE,artifacts=process.env.PKMSVV_E2E_ARTIFACTS;
const feed=fs.readFileSync(process.env.PKMSVV_E2E_FEED);
const real=globalThis.fetch;
const files={'Fast-Start-Update.zip':'fastupd41.zip','Windows-x64.exe':'port41.exe'};
globalThis.fetch=async(url,init)=>{
 const text=String(url);
 if(text.startsWith('https://raw.githubusercontent.com/votrivalley/PKMSVV/updates/beta.json'))return new Response(feed,{status:200});
 const hit=Object.keys(files).find(k=>text.endsWith(k));
 if(hit){const f=path.join(artifacts,files[hit]);return new Response(Readable.toWeb(fs.createReadStream(f)),{status:200,headers:{'content-length':String(fs.statSync(f).size)}});}
 return real(url,init);
};
const {installDesktopUpdater}=require(path.join(stage,'desktop','native-updater.cjs'));
const handlers=new Map(),quitHandlers=[];
const webContents={mainFrame:{url:'http://127.0.0.1:1/game/',executeJavaScript:async()=>true}};
const win={isDestroyed:()=>false,webContents};webContents.mainFrame.url='http://127.0.0.1:1/game/';
const app={isPackaged:true,getPath:()=>process.env.PKMSVV_E2E_USERDATA,on:(n,f)=>{quitHandlers.push([n,f]);},quit:()=>{console.log('app.quit() called — closing like the game does');setTimeout(()=>process.exit(0),200);}};
installDesktopUpdater({app,ipcMain:{handle:(n,f)=>handlers.set(n,f)},win,ownOrigin:'http://127.0.0.1:1'});
const call=(a,v)=>handlers.get('pkmsvv:update:'+a)({sender:webContents,senderFrame:webContents.mainFrame},v);
(async()=>{
 let s=await call('status');console.log('mode',s.mode,'supported',s.supported,'build',s.build);
 s=await call('check');console.log('check ->',s.phase,s.latestBuild,s.error||'');
 s=await call('download');console.log('download ->',s.phase,s.ready,s.error||'');
 if(!s.ready)process.exit(3);
 try{s=await call('install');console.log('install returned',s.phase);}
 catch(error){console.log('INSTALL_ERROR',error.message);process.exit(4);}
})().catch(e=>{console.log('CHILD_ERROR',e.stack||e);process.exit(5);});
