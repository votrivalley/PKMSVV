/* Offline app only: tell the player when the bundled UI is older than the live Web version.
 * Read-only: one GET of the public index.html. Never touches saves, rewards or settings.
 * Silent unless both builds expose a comparable build token (no false alarms). */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(typeof window!=='undefined'&&typeof document!=='undefined')api.start(window);
})(this,function(){
 'use strict';
 const LIVE='https://pkmsvv-web.pages.dev/game/index.html';
 const TOKEN=/pkmsvv-[a-z0-9-]+\.(?:css|js)\?v=([0-9a-f]{8,40})/i;
 const buildToken=html=>{const m=TOKEN.exec(String(html||''));return m?m[1].toLowerCase():null;};
 // true only when both tokens exist and differ.
 const isStale=(bundledHtml,liveHtml)=>{const a=buildToken(bundledHtml),b=buildToken(liveHtml);return !!(a&&b&&a!==b);};
 const text={
  vi:['Đã có giao diện mới','Bản app này dùng giao diện cũ. Hãy cập nhật app (CH Play hoặc APK mới) để có giao diện như Web.','Để sau'],
  en:['New interface available','This app bundles an older interface. Update the app (Google Play or the new APK) to match the Web version.','Later']
 };
 function start(win){
  try{
   const cap=win.Capacitor;
   if(!(cap&&(cap.isNativePlatform?.()||cap.getPlatform?.()==='android')))return; // Web/PC update themselves
   if(win.PKMSVVUpdater||cap.Plugins?.PKMSVVUpdater)return; // Full LAN app already has its own updater
   const doc=win.document;
   win.setTimeout(async()=>{
    try{
     const [mine,live]=await Promise.all([
      fetch('./index.html',{cache:'no-store'}).then(r=>r.text()),
      fetch(LIVE+'?t='+Date.now(),{cache:'no-store',credentials:'omit'}).then(r=>{if(!r.ok)throw 0;return r.text();})]);
     if(!isStale(mine,live))return;
     const key='pkmsvv.bundleStale.'+buildToken(live);
     if(win.localStorage?.getItem(key))return; // ask once per live build
     const t=(win.document.documentElement.lang||'vi').startsWith('vi')?text.vi:text.en;
     const box=doc.createElement('div');
     box.setAttribute('role','status');
     box.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99999;max-width:min(92vw,520px);'+
      'padding:12px 14px;border-radius:14px;border:2px solid #9be9d9;color:#fff;font:600 14px/1.35 system-ui,sans-serif;'+
      'background:linear-gradient(160deg,#235f67,#173f4b);box-shadow:0 6px 24px rgba(0,0,0,.4)';
     box.innerHTML='<b style="display:block;margin-bottom:4px"></b><span></span>'+
      '<button type="button" style="display:block;margin:10px 0 0 auto;min-height:44px;padding:0 18px;border-radius:12px;border:2px solid #ffd966;background:#173f4b;color:#fff;font:700 14px system-ui,sans-serif"></button>';
     box.querySelector('b').textContent=t[0];box.querySelector('span').textContent=t[1];
     const btn=box.querySelector('button');btn.textContent=t[2];
     btn.onclick=()=>{try{win.localStorage.setItem(key,'1');}catch(_){}box.remove();};
     doc.body.appendChild(box);
    }catch(_){/* offline or blocked: stay silent */}
   },6000);
  }catch(_){}
 }
 return{buildToken,isStale,start,LIVE};
});
