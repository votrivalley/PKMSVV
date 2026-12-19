'use strict';
/* Gift codes are free local rewards. No payment or account link. */
const PKMSVVGiftcodePolicy=(function giftPolicy(){
 const KEY='pkmsvvGiftClaimsV1',PROFILE='pkmsvvGiftProfileV1';
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const obj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
 const int=n=>Number.isSafeInteger(n)&&n>=0;
 const hex32=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
 const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const group=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,47}$/.test(s)&&!['constructor','prototype','__proto__'].includes(s);
 const normalize=s=>typeof s==='string'&&/^[A-Z0-9-]{4,64}$/.test(s.trim().toUpperCase())?s.trim().toUpperCase():null;
 const caps={coins:1000000,t10:100,arena:10000,coop:10000};
 const bundled={schema:1,revision:0,expiresAt:null,entries:[{
  digest:'4da1620009dd3766af7b37e80188ef7d9250e7dbda01bb60fda039adcbec602c',
  group:'community-thanks-2026',from:Date.parse('2026-12-08T00:00:00Z'),until:null,profile:null,
  rewards:{coins:50000,t10:10,arena:1000,coop:500}
 },{
  digest:'c8df75f093faa14cfa0d50d5b529e49d7b5e67cbe62dbd7207fe593b3b47d684',
  group:'community-thanks-2026',from:Date.parse('2026-12-08T00:00:00Z'),until:null,profile:null,
  rewards:{coins:50000,t10:10,arena:1000,coop:500}
 },
  {"digest":"b230cb01d7141457b1f5166738b150469f960b860a73f37ba0320b37d02a0527","group":"community-2026-01","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":2000,"t10":1,"arena":0,"coop":100}},
  {"digest":"fbfa0edf08d07798a59dd076469037ad58b6675e7ed997df812f4c779de1abf6","group":"community-2026-02","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":5000,"t10":1,"arena":100,"coop":120}},
  {"digest":"7a335b9830b7a371df44a8546eab1d5c2dc6896ee58d227f21e80e80105ce18d","group":"community-2026-03","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":5000,"t10":2,"arena":100,"coop":150}},
  {"digest":"5e71ade3ef189d17c5084f98a79df8ff33bbbd5b3a8899e839396a86ab1cc8bc","group":"community-2026-04","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":10000,"t10":0,"arena":0,"coop":200}},
  {"digest":"e12387f711215150239360b35a403ff906982a7af41af193a37a2589a38839e1","group":"community-2026-05","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":8000,"t10":1,"arena":150,"coop":200}},
  {"digest":"b4bbd68fec67fe57994c999e1e91de29c7bb73547c2c779f3aba7a97e2d361c0","group":"community-2026-06","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":10000,"t10":2,"arena":200,"coop":250}},
  {"digest":"3ef95725df17f1756777de3f3dca2ddbbe39c3fd0d34dd95801b8169ad0036b0","group":"community-2026-07","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":10000,"t10":1,"arena":200,"coop":250}},
  {"digest":"8ee6c74377512bc5206f714ac967aab7bcc5dd66247194c5dfc027e793018dea","group":"community-2026-08","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":15000,"t10":3,"arena":300,"coop":300}},
  {"digest":"751db4f1d8c24e8d4997eaa39d1ce4ede44877207512ce8fcfc3efc532a764c5","group":"community-2026-09","from":1796688000000,"until":null,"profile":null,"rewards":{"coins":20000,"t10":3,"arena":500,"coop":350}},
  {"digest": "c9dcfad606b6ba7c8b2a4a7109048ae70a850a53451f4ef3268fc8dd956ba555", "group": "community-v40", "from": 0, "until": null, "profile": null, "rewards": {"coins": 40000, "t10": 4, "arena": 400, "coop": 400}}
 ]};
 function receipts(raw){
  if(raw===undefined)return {};
  if(!obj(raw)||Object.keys(raw).length>2048)return null;
  const seen=new Set(),nonces=new Set(),out={};
  for(const [k,v] of Object.entries(raw)){
   if(!group(k)||typeof v!=='string'||!(/^[a-f0-9]{64}:[a-f0-9]{32}$/).test(v))return null;
   const [h,n]=v.split(':');if(seen.has(h)||nonces.has(n))return null;
   seen.add(h);nonces.add(n);out[k]=v;
  }
  return out;
 }
 function retains(next,old){
  const a=receipts(next?.[KEY]),b=receipts(old?.[KEY]);
  return !!a&&!!b&&Object.entries(b).every(([k,v])=>a[k]===v)&&
   (next?.[PROFILE]===undefined||hex32(next[PROFILE]))&&
   (old?.[PROFILE]===undefined||hex32(old[PROFILE])&&next?.[PROFILE]===old[PROFILE]);
 }
 function same(next,old){return retains(next,old)&&retains(old,next);}
 // Explicit file restoration only. The normal merge/transaction/claim
 // rules remain strict. A legacy export may predate the creation of the
 // profile ID (or later claims). Preserve the actual existing receipts,
 // never regrant money/tickets and never fabricate a new identity.
 function prepareRestore(next,old){
  if(!obj(next)||!obj(old))return null;
  if(retains(next,old))return next;
  const a=receipts(next[KEY]),b=receipts(old[KEY]);
  if(!a||!b||(next[PROFILE]!==undefined&&!hex32(next[PROFILE]))||
     (old[PROFILE]!==undefined&&!hex32(old[PROFILE])))return null;
  if(next[PROFILE]!==undefined&&old[PROFILE]!==undefined&&next[PROFILE]!==old[PROFILE])return null;
  const sameLineage=Number.isSafeInteger(next.created)&&next.created>0&&next.created===old.created;
  // Do not mix claimed gifts from different saves. A destination with
  // only a generated ID, but no claims, can accept a legacy backup.
  if(!sameLineage&&Object.keys(b).length)return null;
  if(Object.entries(b).some(([k,v])=>own(a,k)&&a[k]!==v))return null;
  const draft={...next};
  if(old[PROFILE]!==undefined&&draft[PROFILE]===undefined)draft[PROFILE]=old[PROFILE];
  if(Object.keys(b).length)draft[KEY]={...a,...b};
  return retains(draft,old)?draft:null;
 }
 function catalog(raw){
  if(!obj(raw)||raw.schema!==1||!int(raw.revision)||!(raw.expiresAt===null||int(raw.expiresAt))||
   (raw.revision>0&&raw.expiresAt===null)||!Array.isArray(raw.entries)||raw.entries.length>512)return null;
  const seen=new Set(),entries=[];
  for(const e of raw.entries){
   if(!obj(e)||!hash(e.digest)||seen.has(e.digest)||!group(e.group)||!int(e.from)||
    !(e.until===null||int(e.until)&&e.until>e.from)||!(e.profile===null||hex32(e.profile))||!obj(e.rewards)||
    Object.keys(e.rewards).some(k=>!own(caps,k)))return null;
   const rewards={};
   for(const [k,cap] of Object.entries(caps)){
    const v=own(e.rewards,k)?e.rewards[k]:0;if(!int(v)||v>cap)return null;rewards[k]=v;
   }
   if(!Object.values(rewards).some(Boolean))return null;
   seen.add(e.digest);entries.push({digest:e.digest,group:e.group,from:e.from,until:e.until,profile:e.profile,rewards});
  }
  return {schema:1,revision:raw.revision,expiresAt:raw.expiresAt,entries};
 }
 function award(s,raw,digest,now,nonce){
  const c=catalog(raw);if(!s||!c||!int(now)||!hex32(nonce))return {ok:false,reason:'save'};
  if(c.expiresAt!==null&&now>=c.expiresAt)return {ok:false,reason:'expired'};
  const e=c.entries.find(x=>x.digest===digest);
  if(!e)return {ok:false,reason:'unknown'};
  if(now<e.from||e.until!==null&&now>=e.until)return {ok:false,reason:'expired'};
  if(e.profile!==null&&s[PROFILE]!==e.profile)return {ok:false,reason:'profile'};
  const old=receipts(s[KEY]);
  if(!old||Object.keys(old).length>=2048)return {ok:false,reason:'save'};
  if(own(old,e.group)||Object.values(old).some(v=>v.startsWith(digest+':')))return {ok:false,reason:'claimed'};
  if(Object.values(old).some(v=>v.endsWith(':'+nonce)))return {ok:false,reason:'save'};
  const r=e.rewards;
  // Read existing canonical wallets. Never normalize or replace corrupt data.
  const fields=[['coins',null,r.coins],['tickets','t10',r.t10],['arenaGacha','points',r.arena],['pkmsvvCoopLab','coopCoins',r.coop]];
  const edits=[];
  for(const [key,sub,delta] of fields){
   if(!delta)continue;
   if(sub&&s[key]!==undefined&&!obj(s[key]))return {ok:false,reason:'save'};
   const value=sub?s[key]?.[sub]:s[key];
   const prior=value===undefined&&sub?0:value;
   if(!int(prior)||!int(prior+delta))return {ok:false,reason:'save'};
   edits.push([key,sub,prior+delta]);
  }
  for(const [key,sub,v] of edits){
   if(sub)s[key]={...(s[key]||{}),[sub]:v};else s[key]=v;
  }
  s[KEY]={...old,[e.group]:digest+':'+nonce};
  return {ok:true,rewards:{...r}};
 }
 return {KEY,PROFILE,normalize,receipts,retains,same,prepareRestore,catalog,award,bundled,hex32};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PKMSVVGiftcodePolicy;
if(typeof G!=='undefined')(function browserRuntime(P){
 // Giftcode owns its seven-language strings, like the native updater. No
 // missing dictionary entries, save mutations or changes to pinned font packs.
 const giftWords=new Map([["Enter a free gift code. Each code or reward group can be claimed once per save.","Saisissez un code cadeau gratuit. Chaque code ou groupe de récompenses ne peut être utilisé qu’une fois par sauvegarde.","Inserisci un codice regalo gratuito. Ogni codice o gruppo di premi è utilizzabile una sola volta per salvataggio.","Digite um código de presente gratuito. Cada código ou grupo de recompensas só pode ser usado uma vez por save.","输入免费兑换码。每个兑换码或奖励组在每个存档中只能领取一次。","輸入免費兌換碼。每個兌換碼或獎勵組在每個存檔中只能領取一次。"],["Enter Giftcode","Saisir le code cadeau","Inserisci codice regalo","Digite o código","输入兑换码","輸入兌換碼"],["Redeem","Récupérer","Riscatta","Resgatar","领取","領取"],["Checking code…","Vérification du code…","Verifica del codice…","Verificando código…","正在检查兑换码…","正在檢查兌換碼…"],["Invalid or unreleased code.","Code invalide ou non disponible.","Codice non valido o non disponibile.","Código inválido ou ainda indisponível.","兑换码无效或尚未开放。","兌換碼無效或尚未開放。"],["Code not yet active or expired.","Code non actif ou expiré.","Codice non ancora attivo o scaduto.","Código ainda não ativo ou expirado.","兑换码尚未生效或已过期。","兌換碼尚未生效或已過期。"],["This save already claimed this code or group.","Ce code ou groupe a déjà été utilisé sur cette sauvegarde.","Questo codice o gruppo è già stato riscattato nel salvataggio.","Este código ou grupo já foi resgatado neste save.","此存档已领取该兑换码或奖励组。","此存檔已領取該兌換碼或獎勵組。"],["This code belongs to a different profile.","Ce code appartient à un autre profil.","Questo codice appartiene a un altro profilo.","Este código pertence a outro perfil.","此兑换码属于其他个人资料。","此兌換碼屬於其他個人資料。"],["Cannot save. Return to the main menu, close other tabs or reload.","Impossible de sauvegarder. Revenez au menu principal, fermez les autres onglets ou rechargez.","Impossibile salvare. Torna al menu principale, chiudi le altre schede o ricarica.","Não foi possível salvar. Volte ao menu principal, feche outras abas ou recarregue.","无法保存。请返回主菜单，关闭其他页面或重新加载。","無法儲存。請返回主選單，關閉其他頁面或重新載入。"],["Received: ","Reçu : ","Ricevuto: ","Recebido: ","已领取：","已領取："],["purple x10 tickets","tickets violets x10","biglietti viola x10","bilhetes roxos x10","紫色十连券","紫色十連券"],["Arena Points","Points d’arène","Punti Arena","Pontos de Arena","竞技场积分","競技場積分"],["Co-op Coins","Pièces coopératives","Monete co-op","Moedas cooperativas","合作币","合作幣"],["Profile ID (personal gifts)","ID du profil (cadeaux personnels)","ID profilo (regali personali)","ID do perfil (presentes pessoais)","个人资料 ID（个人礼物）","個人資料 ID（個人禮物）"],["Unable to create profile ID.","Impossible de créer l’ID du profil.","Impossibile creare l’ID profilo.","Não foi possível criar o ID do perfil.","无法创建个人资料 ID。","無法建立個人資料 ID。"],["Update gift 3.0","Cadeau de mise à jour 3.0","Regalo aggiornamento 3.0","Presente da atualização 3.0","3.0 更新礼物","3.0 更新禮物"],["Thank you for playing Pokémon Chuyển Sinh!","Merci de jouer à Pokémon Chuyển Sinh !","Grazie per giocare a Pokémon Chuyển Sinh!","Obrigado por jogar Pokémon Chuyển Sinh!","感谢游玩 Pokémon Chuyển Sinh！","感謝遊玩 Pokémon Chuyển Sinh！"],["Main menu → Giftcode → enter the code → Redeem.","Menu principal → Giftcode → saisissez le code → Récupérer.","Menu principale → Giftcode → inserisci il codice → Riscatta.","Menu principal → Giftcode → digite o código → Resgatar.","主菜单 → Giftcode → 输入兑换码 → 领取。","主選單 → Giftcode → 輸入兌換碼 → 領取。"],["Copy","Copier","Copia","Copiar","复制","複製"],["Copied!","Copié !","Copiato!","Copiado!","已复制！","已複製！"],["Select and copy the code manually.","Sélectionnez et copiez le code manuellement.","Seleziona e copia il codice manualmente.","Selecione e copie o código manualmente.","请手动选择并复制兑换码。","請手動選擇並複製兌換碼。"],["Open Giftcode","Ouvrir Giftcode","Apri Giftcode","Abrir Giftcode","打开 Giftcode","打開 Giftcode"],["Close (do not show again)","Fermer (ne plus afficher)","Chiudi (non mostrare più)","Fechar (não mostrar novamente)","关闭（不再显示）","關閉（不再顯示）"],["View update gift","Voir le cadeau de mise à jour","Vedi il regalo di aggiornamento","Ver presente da atualização","查看更新礼物","查看更新禮物"]].map(([en,...variants])=>[en,variants]));
 const langs=['fr','it','pt-BR','zh-Hans','zh-Hant'];
 function tr(vi,en){const lang=G.I18n?.lang;if(lang==='vi'||!lang)return vi;if(lang==='en')return en;const variants=giftWords.get(en);return variants?.[langs.indexOf(lang)]??G.PKMSVVLocale?.text?.(vi,en)??en;}
 const endpoint='https://raw.githubusercontent.com/votrivalley/PKMSVV/updates/giftcodes.json';
 const keySpki='MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAECBAYnjmrNF2oh+2pblI+DKPc3z189aEHLPuJzoAGULj/5x6E7dHoSg3Ak51Rahm23sXMr8lpta07pVw+z6Czdg==';
 const cacheKey='pkmsvv.giftcodes.signed.v1',bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const text=s=>new TextEncoder().encode(s),hex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('');
 const nonce=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
 let busy=false;
 async function verify(envelope){
  try{
   if(!envelope||typeof envelope.payload!=='string'||envelope.payload.length>262144||typeof envelope.signature!=='string'||envelope.signature.length>120)return null;
   const sig=bytes(envelope.signature);if(sig.length!==64)return null;
   const key=await crypto.subtle.importKey('spki',bytes(keySpki),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
   if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,sig,text('PKMSVV-GIFTCODE-V1\n'+envelope.payload)))return null;
   const c=P.catalog(JSON.parse(envelope.payload));return c&&c.revision>0?c:null;
  }catch(_){return null;}
 }
 async function latest(){
  let best=null;
  try{best=await verify(JSON.parse(localStorage.getItem(cacheKey)||'null'));}catch(_){}
  if(navigator.onLine!==false){
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),3000);
   try{
    const res=await fetch(endpoint,{cache:'no-store',credentials:'omit',redirect:'error',signal:abort.signal});
    if(res.ok){
     const raw=await res.text();if(raw.length<=370000){
      const envelope=JSON.parse(raw),candidate=await verify(envelope);
      if(candidate&&(!best||candidate.revision>best.revision)){
       // Do not accept a new catalogue unless we can keep its revocation/version.
       localStorage.setItem(cacheKey,JSON.stringify(envelope));best=candidate;
      }
     }
    }
   }catch(_){}finally{clearTimeout(timer);}
  }
  return best||P.bundled;
 }
 const eligible=()=>G.Game?.state==='ui'&&G.UI?.isOpen?.('scr-menu')===true&&G.DB?.mode==='local'&&!G.DB.guest&&!!G.DB.save&&typeof G.Shop?.transaction==='function';
 function storageKey(){
  try{const k=JSON.parse(localStorage.getItem('ps.session'));return typeof k==='string'&&/^[a-z0-9_ñáéíóú-]{2,48}$/i.test(k)?'ps.save.'+k:null;}catch(_){return null;}
 }
 function fresh(s,key){
  try{const old=JSON.parse(localStorage.getItem(key));return !!old&&P.same(s,old);}catch(_){return false;}
 }
 async function locked(fn){
  const key=storageKey();if(!key)return {ok:false,reason:'save'};
  if(navigator.locks?.request)return navigator.locks.request('pkmsvv-giftcode:'+key,()=>fn(key));
  // Legacy WebViews may lack Web Locks; still fail stale receipt checks.
  return fn(key);
 }
 async function redeem(raw){
  const code=P.normalize(raw);
  if(!code)return {ok:false,reason:'unknown'};
  if(!eligible()||busy)return {ok:false,reason:'save'};
  busy=true;
  const original=G.DB.save;
  try{
   const digest=hex(await crypto.subtle.digest('SHA-256',text(code))),catalogue=await latest();
   return await locked(key=>{
    if(!eligible()||G.DB.save!==original||!fresh(original,key))return {ok:false,reason:'save'};
    let outcome;
    const result=G.Shop.transaction('giftcode-claim',s=>{
     outcome=P.award(s,catalogue,digest,Date.now(),nonce());return outcome.ok?outcome:false;
    });
    if(result?.ok){G.PKMSVVModalNavQA?.invalidate?.();return result;}
    return outcome&&!outcome.ok?outcome:{ok:false,reason:'save'};
   });
  }catch(_){return {ok:false,reason:'save'};}finally{busy=false;}
 }
 async function profile(){
  if(!eligible()||busy)return null;busy=true;
  try{
   return await locked(key=>{
    const s=G.DB.save;if(!eligible()||!fresh(s,key))return null;
    if(P.hex32(s[P.PROFILE]))return s[P.PROFILE];
    if(s[P.PROFILE]!==undefined)return null;
    const id=nonce(),r=G.Shop.transaction('giftcode-profile',draft=>{draft[P.PROFILE]=id;return {ok:true};});
    return r?.ok?id:null;
   });
  }catch(_){return null;}finally{busy=false;}
 }

 // Public announcement only; the other nine gift groups remain undisclosed.
 // A campaign id changes only when there is a different update announcement.
 const notice={id:'3000018',code:'CHUYENSINH716250',group:'community-2026-08',digest:'8ee6c74377512bc5206f714ac967aab7bcc5dd66247194c5dfc027e793018dea'};
 const noticeKey='pkmsvv.giftNotice.'+notice.id;
 let noticeRoot=null,noticeTimer=null,noticeDone=false,oldInstall=false;
 if(typeof document!=='undefined'){
  try{
   const key=storageKey();
   oldInstall=!!(key&&localStorage.getItem(key))||!!localStorage.getItem('ps.save.pkmsvv_offline');
   noticeDone=!!localStorage.getItem(noticeKey);
   // Fresh installs can view the same announcement from Giftcode. Never
   // misidentify their next ordinary reload as an upgrade.
   if(!oldInstall&&!noticeDone){localStorage.setItem(noticeKey,'fresh');noticeDone=true;}
  }catch(_){}
 }
 function dismissNotice(){
  if(!noticeRoot)return;
  const previous=noticeRoot._previousFocus;
  noticeRoot.remove();noticeRoot=null;noticeDone=true;
  if(noticeTimer!==null){clearTimeout(noticeTimer);noticeTimer=null;}
  try{localStorage.setItem(noticeKey,'dismissed');}catch(_){}
  G.PKMSVVModalNavQA?.invalidate?.();
  if(previous?.isConnected)previous.focus({preventScroll:true});
 }
 async function copyNotice(code,status){
  let copied=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(notice.code);copied=true;}}catch(_){}
  if(!copied){
   try{
    const range=document.createRange();range.selectNodeContents(code);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    copied=document.execCommand('copy')===true;
    if(copied)selection.removeAllRanges();
   }catch(_){}
  }
  if(status.isConnected)status.textContent=copied?tr('Đã sao chép!','Copied!'):tr('Hãy chọn và sao chép mã thủ công.','Select and copy the code manually.');
 }
 function openNotice(manual=false){
  if(typeof document==='undefined'||!eligible()||noticeRoot)return false;
  if(!manual&&(noticeDone||!oldInstall||G.DB.save?.[P.KEY]?.[notice.group]||G.PKMSVVModalNavQA?.active?.()))return false;
  const entry=P.bundled.entries.find(e=>e.digest===notice.digest&&e.group===notice.group);
  if(!entry||Date.now()<entry.from||entry.until!==null&&Date.now()>=entry.until)return false;
  const previous=document.activeElement,root=document.createElement('div');
  root.id='pkmsvv-update-gift-overlay';root.setAttribute('translate','no');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','pkmsvv-update-gift-title');
  root.style.cssText='position:fixed;inset:0;z-index:11001;box-sizing:border-box;background:#03131cdd;display:grid;place-items:center;padding:12px';
  const box=document.createElement('section');box.className='box';
  box.style.cssText='box-sizing:border-box;width:min(520px,100%);max-height:calc(100dvh - 24px);overflow:auto;background:#174650;color:#efffff;border:2px solid #ffe18b;padding:clamp(10px,2.5vw,20px);border-radius:14px;display:flex;flex-direction:column;gap:8px;text-align:center';
  const heading=document.createElement('h2');heading.id='pkmsvv-update-gift-title';heading.style.cssText='margin:0;color:#ffe18b';heading.textContent='🎁 '+tr('Quà cập nhật 3.0','Update gift 3.0');
  const intro=document.createElement('p');intro.style.margin='0';intro.textContent=tr('Cảm ơn bạn đã đồng hành cùng Pokémon Chuyển Sinh!','Thank you for playing Pokémon Chuyển Sinh!');
  const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px';
  const code=document.createElement('code');code.dataset.updateGiftCode='';code.textContent=notice.code;code.style.cssText='user-select:all;-webkit-user-select:all;font-size:clamp(14px,3vw,19px);font-weight:bold;overflow-wrap:anywhere;padding:8px;background:#082e38;border-radius:6px;color:#fff4b8';
  const button=(key,label,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn';b.dataset[key]='';b.textContent=label;b.onclick=fn;return b;};
  const status=document.createElement('div');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style.cssText='font-size:12px;min-height:1em';
  const copy=button('updateGiftCopy',tr('Sao chép','Copy'),()=>copyNotice(code,status));row.append(code,copy);
  const rewards=document.createElement('div');rewards.dataset.updateGiftRewards='';rewards.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px';
  const r=entry.rewards;
  for(const [n,label] of [[r.coins,'PokéCoins'],[r.t10,tr('vé tím x10','purple x10 tickets')],[r.arena,tr('Điểm Arena','Arena Points')],[r.coop,tr('Xu Đồng Đội','Co-op Coins')]]){
   if(!n)continue;const item=document.createElement('div');item.style.cssText='padding:6px;background:#082e38;border-radius:6px;overflow-wrap:anywhere';const num=document.createElement('b');num.textContent=n.toLocaleString(G.I18n?.lang||'vi');const small=document.createElement('div');small.textContent=label;small.style.fontSize='12px';item.append(num,small);rewards.append(item);
  }
  const help=document.createElement('p');help.style.cssText='font-size:13px;margin:0';help.textContent=tr('Menu chính → Giftcode → nhập mã → Nhận quà.','Main menu → Giftcode → enter the code → Redeem.');
  const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;gap:6px';
  const enter=button('updateGiftEnter',tr('Mở Giftcode','Open Giftcode'),()=>{dismissNotice();document.getElementById('btn-giftcode')?.click();const input=document.querySelector('#scr-pkmsvv-giftcode [data-giftcode-input]');if(input){input.value=notice.code;input.focus({preventScroll:true});}});enter.classList.add('gold');
  const close=button('updateGiftClose',tr('Đóng (không hiện lại)','Close (do not show again)'),dismissNotice);close.dataset.back='';
  actions.append(enter,close);box.append(heading,intro,row,status,rewards,help,actions);root.append(box);root._previousFocus=previous;noticeRoot=root;document.body.append(root);G.PKMSVVModalNavQA?.invalidate?.();close.focus({preventScroll:true});return true;
 }
 // A save-panel init can happen before the asynchronous profile/menu boot.
 // Keep exactly one lightweight pending check until a real idle menu exists.
 // Never open over gameplay, another modal, or the first-time story.
 function offerUpdate(){
  if(typeof document==='undefined'||noticeDone||!oldInstall||noticeRoot||noticeTimer!==null)return;
  const tryMenu=()=>{
   noticeTimer=null;
   if(noticeDone||noticeRoot)return;
   try{
    if(localStorage.getItem(noticeKey)){noticeDone=true;return;}
   }catch(_){}
   if(eligible()&&document.getElementById('btn-giftcode')&&!G.PKMSVVModalNavQA?.active?.()){
    if(G.DB.save?.[P.KEY]?.[notice.group]){
     noticeDone=true;try{localStorage.setItem(noticeKey,'claimed');}catch(_){}return;
    }
    if(openNotice(false))return;
   }
   noticeTimer=setTimeout(tryMenu,500);
  };
  noticeTimer=setTimeout(tryMenu,0);
 }
 function noticeState(){
  return {oldInstall,noticeDone,pending:noticeTimer!==null,open:!!noticeRoot,eligible:eligible(),active:G.PKMSVVModalNavQA?.active?.()?.id||null,hasButton:!!document.getElementById('btn-giftcode'),menu:G.UI?.isOpen?.('scr-menu'),state:G.Game?.state,mode:G.DB?.mode,now:Date.now()};
 }
 function mount(box){
  if(!box||box.querySelector('[data-giftcode-panel]'))return;
  const section=document.createElement('section');section.className='pkm-backup';section.dataset.giftcodePanel='1';section.setAttribute('translate','no');
  const title=document.createElement('h3');title.textContent='Giftcode';
  const p=document.createElement('p');p.textContent=tr('Nhập mã quà tặng miễn phí. Mỗi mã hoặc nhóm quà chỉ nhận một lần trên save.','Enter a free gift code. Each code or reward group can be claimed once per save.');
  const row=document.createElement('div');row.className='row wrap';row.style.gap='8px';
  const field=document.createElement('input');field.type='text';field.maxLength=64;field.autocomplete='off';field.autocapitalize='characters';field.spellcheck=false;field.placeholder=tr('Nhập Giftcode','Enter Giftcode');field.setAttribute('aria-label',field.placeholder);field.dataset.giftcodeInput='1';field.style.cssText='min-width:0;max-width:100%;flex:1 1 140px';
  const btn=document.createElement('button');btn.type='button';btn.className='btn gold';btn.textContent=tr('Nhận quà','Redeem');
  const status=document.createElement('p');status.className='note';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const msg={unknown:['Mã không hợp lệ hoặc chưa phát hành.','Invalid or unreleased code.'],expired:['Mã chưa đến hạn hoặc đã hết hạn.','Code not yet active or expired.'],claimed:['Save này đã nhận mã hoặc nhóm quà này.','This save already claimed this code or group.'],profile:['Mã không thuộc hồ sơ này.','This code belongs to a different profile.'],save:['Không thể ghi save. Hãy về menu chính, đóng tab khác hoặc tải lại game.','Cannot save. Return to the main menu, close other tabs or reload.']};
  const redeemClick=async()=>{
   if(btn.disabled)return;btn.disabled=true;status.textContent=tr('Đang kiểm tra mã…','Checking code…');
   try{
    const result=await redeem(field.value);
    if(result.ok){
     const r=result.rewards,parts=[[r.coins,'PokéCoins','PokéCoins'],[r.t10,'vé tím x10','purple x10 tickets'],[r.arena,'Điểm Arena','Arena Points'],[r.coop,'Xu Đồng Đội','Co-op Coins']];
     status.textContent=tr('Đã nhận: ','Received: ')+parts.filter(x=>x[0]).map(x=>x[0].toLocaleString()+' '+tr(x[1],x[2])).join(' · ');field.value='';
    }else status.textContent=tr(...(msg[result.reason]||msg.save));
   }finally{btn.disabled=false;G.PKMSVVModalNavQA?.invalidate?.();}
  };
  btn.onclick=redeemClick;field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();redeemClick();}});
  const personal=document.createElement('button');personal.type='button';personal.className='btn small';personal.textContent=tr('Mã hồ sơ (quà cá nhân)','Profile ID (personal gifts)');
  const personalOut=document.createElement('p');personalOut.style.cssText='overflow-wrap:anywhere;user-select:text';
  personal.onclick=async()=>{personal.disabled=true;try{personalOut.textContent=await profile()||tr('Chưa thể tạo mã hồ sơ.','Unable to create profile ID.');}finally{personal.disabled=false;}};
  const updateGift=document.createElement('button');updateGift.type='button';updateGift.className='btn small';updateGift.dataset.viewUpdateGift='';updateGift.textContent=tr('Xem quà cập nhật','View update gift');updateGift.onclick=()=>openNotice(true);
  row.append(field,btn);section.append(title,p,row,status,updateGift,personal,personalOut);box.prepend(section);
 }
 G.PKMSVVGiftcode=Object.freeze({mount,redeem,profile,offerUpdate,openNotice,noticeState,retains:P.retains,prepareRestore:P.prepareRestore});
 // Start independently of the legacy one-shot save panel initializer. The
 // check above waits for the menu; it does not create or change a save.
 if(typeof document!=='undefined')offerUpdate();
})(PKMSVVGiftcodePolicy);
