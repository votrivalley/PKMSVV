'use strict';
// Windows main-process scheduler; it does not depend on the renderer, screen,
// language, input device or timer throttling. No unattended forced restart.
async function runAutoCycle(manager){
 let state=await manager.status();
 if(state.auto===false||['checking','downloading'].includes(state.phase))return state;
 state=await manager.check();
 if(state.auto!==false&&state.phase==='available')state=await manager.download();
 return state;
}
function startDesktopAutoUpdate(manager,{onError=()=>{},initialMs=3000,retryMs=60000,intervalMs=600000,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let timer=null,stopped=false,running=false,pending=false;
 function schedule(ms){if(stopped)return;if(timer!==null)clearTimer(timer);timer=setTimer(()=>{timer=null;void tick();},ms);timer?.unref?.();}
 async function tick(){
  if(stopped||running)return;
  running=true;let delay=intervalMs;
  try{const state=await runAutoCycle(manager);
   if(state.error)onError(state.error);
   if(state.phase==='error'||state.phase==='idle'||state.phase==='checking'||state.phase==='downloading')delay=retryMs;
  }catch(e){delay=retryMs;onError(e);}
  finally{running=false;if(pending){pending=false;schedule(0);}else schedule(delay);}
 }
 schedule(initialMs);
 return {kick(){if(stopped)return;if(running){pending=true;return;}schedule(0);},stop(){stopped=true;pending=false;if(timer!==null){clearTimer(timer);timer=null;}}};
}
module.exports={runAutoCycle,startDesktopAutoUpdate};
