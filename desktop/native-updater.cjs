'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createManager,shaFile}=require('./update-core.cjs');
const {resolveFastInstallation,makeFastPlan,installLegacyLauncher}=require('./fast-update.cjs');
const {startDesktopAutoUpdate}=require('./update-auto.cjs');
const {launchInstaller,UpdateInstallError,CODES}=require('./installer-launch.cjs');
function installDesktopUpdater({app,ipcMain,win,ownOrigin,disabled=false}){
 const fast=app.isPackaged&&process.platform==='win32'&&!process.env.PORTABLE_EXECUTABLE_FILE?resolveFastInstallation(process.execPath):null;
 // A build 3000008 directory keeps its old update format; create the new
 // player-facing launcher after that signed app has booted. No save migration.
 if(fast&&!disabled)try{installLegacyLauncher(fast);}catch(error){
  try{fs.appendFileSync(path.join(app.getPath('userData'),'fast-launcher.log'),String(error.message)+'\n');}catch(_){}
 }
 // Owner decision 2026-12-20: Portable no longer auto-updates; only Fast Start does. A Portable EXE reports
 // 'unsupported' and the UI tells the player to switch to the Fast Start ZIP (saves are untouched).
 const supported=!!fast;
 const dir=path.join(app.getPath('userData'),fast?'updates-fast':'updates');let armed=false,restartAfterApply=false,applying=false;
 const attemptFile=path.join(dir,'install-attempt.json');
 async function attemptMatches(build){
  try{return JSON.parse(await fs.promises.readFile(attemptFile,'utf8')).build===build;}
  catch(_){return false;}
 }
 async function armInstaller(script,config,build){
  const note=entry=>{try{fs.appendFileSync(path.join(dir,'updater.log'),new Date().toISOString()+' installer '+JSON.stringify({...entry,build,os:require('node:os').release(),script})+'\n');}catch(_){}};
  const handshake=require('node:crypto').randomUUID();
  try{
   await fs.promises.writeFile(attemptFile,JSON.stringify({build}));
   const plan=JSON.parse((await fs.promises.readFile(config,'utf8')).replace(/^\uFEFF/,''));
   for(const suffix of ['.ready','.ack','.result','.ack.tmp'])await fs.promises.rm(config+suffix,{force:true});
   await fs.promises.writeFile(config,JSON.stringify({...plan,handshake}));
  }catch(error){throw new UpdateInstallError('UPD-W05',...CODES['UPD-W05'],{cause:String(error.code||error.message)});}
  // Never leave a stale attempt marker behind when the helper could not start:
  // the player must see the real error, not "Update did not finish".
  try{await launchInstaller({script,config,handshake,dir,log:note});}
  catch(error){await fs.promises.rm(attemptFile,{force:true}).catch(()=>{});note({event:'failed',code:error.code,detail:error.detail});throw error;}
  armed=true;
 }
 const manager=createManager({directory:dir,platform:fast?'windowsFast':'windows',prepareInstall:async ready=>{
  if(disabled||armed)throw Error('Update installer unavailable');
  if(fast){
   const plan=await makeFastPlan({installation:fast,ready,directory:dir,launch:restartAfterApply,pid:process.pid});
   await armInstaller(plan.script,plan.config,ready.manifest.build);
   return;
  }
  const target=process.env.PORTABLE_EXECUTABLE_FILE;if(disabled||!app.isPackaged||process.platform!=='win32'||!target||!path.isAbsolute(target)||path.extname(target).toLowerCase()!=='.exe')throw Error('Use the installed portable Windows build to apply updates');
  if((await fs.promises.lstat(target)).isSymbolicLink())throw Error('Portable EXE cannot be a link');await fs.promises.access(path.dirname(target),fs.constants.W_OK);
  const script=path.join(dir,'apply-update.ps1'),config=path.join(dir,'apply-update.json');await fs.promises.writeFile(script,await fs.promises.readFile(path.join(__dirname,'portable-update.ps1')));await fs.promises.writeFile(config,JSON.stringify({target,candidate:ready.file,sha256:ready.sha256,oldSha256:await shaFile(target),pid:process.pid,build:ready.manifest.build,launch:restartAfterApply}));
  await armInstaller(script,config,ready.manifest.build);
 }});
 const mode=fast?'fast-start':supported?'portable':'unsupported';
 const logError=error=>{try{fs.mkdirSync(dir,{recursive:true});fs.appendFileSync(path.join(dir,'updater.log'),new Date().toISOString()+' '+String(error?.message||error).slice(0,600)+'\n');}catch(_){}};
 const decorate=async state=>{
  let installError='';
  try{const result=JSON.parse((await fs.promises.readFile(path.join(dir,fast?'apply-fast-update.json.result':'apply-update.json.result'),'utf8')).replace(/^\uFEFF/,''));if(result.ok===false)installError=((result.code?result.code+': ':'')+String(result.error||'Previous installation failed')).slice(0,400);}catch(_){}
  if(!installError&&state.ready&&await attemptMatches(state.latestBuild))installError='Update did not finish. Check the installation or retry manually.';
  return {...state,autoManaged:!disabled,supported:disabled?true:supported,mode,installError,...(!supported&&!disabled?{phase:'error',ready:false,error:'Open Pokemon Chuyen Sinh.exe beside GameData in the fully extracted Fast Start folder.'}:{})};
 };
 const auto=!disabled&&supported?startDesktopAutoUpdate(manager,{onError:logError}):null;
 if(auto)app.on('will-quit',()=>auto.stop());
 const permitted=e=>!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&new URL(e.senderFrame.url).origin===ownOrigin;
 for(const action of ['status','check','download','setAuto','install'])ipcMain.handle('pkmsvv:update:'+action,async(e,value)=>{if(!permitted(e))throw Error('Update request rejected');if(disabled&&['check','download'].includes(action))return {...await manager.status(),auto:false,phase:'current'};if(!supported&&['check','download','install'].includes(action))return decorate(await manager.status());if(action==='install'){const safe=await win.webContents.mainFrame.executeJavaScript("!!window.G?.UI?.isOpen('scr-menu') && window.G?.Game?.state==='ui'");if(!safe)throw Error('Return to the main menu before updating');if(applying||armed)throw Error('Update is already being applied');applying=true;restartAfterApply=true;try{await manager.install();app.quit();return decorate(await manager.status());}catch(error){restartAfterApply=false;logError(error);throw error;}finally{applying=false;}}try{const state=await manager[action](value);if(state.error&&['check','download'].includes(action))logError(state.error);if(action==='setAuto'&&value===true)auto?.kick();return decorate(state);}catch(error){logError(error);throw error;}});
 let quitting=false;
 app.on('before-quit',event=>{if(applying&&!armed){event.preventDefault();return;}if(armed||disabled||!supported||quitting)return;event.preventDefault();quitting=true;(async()=>{auto?.stop();const state=await manager.status();if(state.auto&&state.ready&&!(await attemptMatches(state.latestBuild)))await manager.install();})().catch(error=>{try{fs.appendFileSync(path.join(dir,'apply-error.log'),new Date().toISOString()+' '+error.message+'\n');}catch(_){}}).finally(()=>app.quit());});
 return manager;
}
module.exports={installDesktopUpdater};
