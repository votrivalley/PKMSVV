'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const {createManager,shaFile}=require('./update-core.cjs');
function installDesktopUpdater({app,ipcMain,win,ownOrigin,disabled=false}){
 const dir=path.join(app.getPath('userData'),'updates');let armed=false,restartAfterApply=false;
 const manager=createManager({directory:dir,prepareInstall:async ready=>{
  const target=process.env.PORTABLE_EXECUTABLE_FILE;if(disabled||!app.isPackaged||process.platform!=='win32'||!target||!path.isAbsolute(target)||path.extname(target).toLowerCase()!=='.exe')throw Error('Use the installed portable Windows build to apply updates');
  if((await fs.promises.lstat(target)).isSymbolicLink())throw Error('Portable EXE cannot be a link');await fs.promises.access(path.dirname(target),fs.constants.W_OK);
  const script=path.join(dir,'apply-update.ps1'),config=path.join(dir,'apply-update.json');await fs.promises.writeFile(script,await fs.promises.readFile(path.join(__dirname,'portable-update.ps1')));await fs.promises.writeFile(config,JSON.stringify({target,candidate:ready.file,sha256:ready.sha256,oldSha256:await shaFile(target),pid:process.pid,build:ready.manifest.build,launch:restartAfterApply}));
  if(!armed){const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script,'-Config',config],{detached:true,windowsHide:true,stdio:'ignore'});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});armed=true;child.unref();}
 }});
 const permitted=e=>!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&new URL(e.senderFrame.url).origin===ownOrigin;
 for(const action of ['status','check','download','setAuto','install'])ipcMain.handle('pkmsvv:update:'+action,async(e,value)=>{if(!permitted(e))throw Error('Update request rejected');if(disabled&&['check','download'].includes(action))return {...await manager.status(),auto:false,phase:'current'};if(action==='install'){const safe=await win.webContents.mainFrame.executeJavaScript("!!window.G?.UI?.isOpen('scr-menu') && !['play','run'].includes(window.G?.Game?.state)");if(!safe)throw Error('Return to the main menu before updating');restartAfterApply=true;try{await manager.install();}catch(error){restartAfterApply=false;throw error;}app.quit();return manager.status();}return manager[action](value);});
 let quitting=false;
 app.on('before-quit',event=>{if(armed||disabled||quitting)return;event.preventDefault();quitting=true;(async()=>{const state=await manager.status();if(state.auto&&state.ready)await manager.install();})().catch(error=>{try{fs.appendFileSync(path.join(dir,'apply-error.log'),new Date().toISOString()+' '+error.message+'\n');}catch(_){}}).finally(()=>app.quit());});
 return manager;
}
module.exports={installDesktopUpdater};
