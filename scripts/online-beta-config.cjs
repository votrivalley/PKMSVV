'use strict';
// New project and origin only. Never reuse the old Firebase project or offline Web credentials.
function validateOnlineBeta(env){
  if(env.PKMSVV_ONLINE_BETA!=='1')throw new Error('Online Beta must be explicitly enabled');
  for(const key of ['PKMSVV_LAN_BUILD','PKMSVV_LOCAL_PWA','PKMSVV_STANDALONE_AI','PKMSVV_WEB_PREVIEW'])if(env[key]==='1')throw new Error('Online Beta cannot use offline/LAN or unconfigured preview mode: '+key);
  const projectId=String(env.PKMSVV_ONLINE_BETA_PROJECT_ID||'').trim();
  if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)||/pkmsvv-b84d2|pokesurvivor|jpter78/i.test(projectId))throw new Error('Use a dedicated, non-legacy Firebase project for Online Beta');
  let cfg;try{cfg=JSON.parse(env.PKMSVV_ONLINE_BETA_CONFIG_JSON||'');}catch{throw new Error('Dedicated Online Beta Firebase configuration required; legacy credentials will not be read');}
  if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||cfg.projectId!==projectId||cfg.authDomain!==projectId+'.firebaseapp.com')throw new Error('Online Beta Firebase project/auth domain mismatch');
  if(!/^AIza[A-Za-z0-9_-]{35}$/.test(String(cfg.apiKey||''))||!/^1:\d+:web:[a-f0-9]+$/i.test(String(cfg.appId||'')))throw new Error('Invalid Online Beta Web App configuration');
  const db=String(cfg.databaseURL||'');
  const esc=projectId.replace(/[-]/g,'\\-');
  const url=new RegExp('^https://'+esc+'(?:-default-rtdb)?(?:\\.[a-z0-9-]+)?\\.(?:firebaseio\\.com|firebasedatabase\\.app)/?$');
  if(!url.test(db))throw new Error('Realtime Database must belong to the dedicated Online Beta project');
  if(cfg.storageBucket&&![projectId+'.appspot.com',projectId+'.firebasestorage.app'].includes(cfg.storageBucket))throw new Error('Unexpected Online Beta storage bucket');
  const firebase={};
  for(const key of ['apiKey','authDomain','projectId','appId','databaseURL','messagingSenderId','storageBucket'])if(typeof cfg[key]==='string')firebase[key]=cfg[key];
  return {firebase,hosts:[projectId+'.web.app',projectId+'.firebaseapp.com']};
}
module.exports={validateOnlineBeta};
