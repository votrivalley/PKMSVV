/* Voluntary creator support. Display only: no payment integration, network
 * requests, in-game unlock, inventory change, or save write. */
(function(){
 'use strict';
 const ACCOUNT=Object.freeze({bank:'Vietcombank',holder:'Le Ngoc Hung',number:'0161000887445'});
 const VI=Object.freeze({
  tab:'Ủng hộ',intro:'Đây là dự án của Votri Valley, mình làm vẫn sẽ miễn phí.',
  message:'Nhưng nếu bạn thích những gì mình đang làm và muốn giúp mình có thêm thời gian để phát triển, sửa lỗi và làm thêm nhiều dự án mới, bạn có thể ủng hộ tại:',
  bank:'Ngân hàng',holder:'Chủ tài khoản',number:'Số tài khoản',copy:'Sao chép số tài khoản',
  copied:'Đã sao chép số tài khoản!',manual:'Không thể sao chép tự động. Hãy sao chép số tài khoản đã được chọn.',
  unavailable:'Không thể sao chép tự động. Hãy chọn và sao chép số tài khoản.',
  voluntary:'Ủng hộ hoàn toàn tự nguyện, không mở khóa quyền lợi trong game.'
 });
 const EN=Object.freeze({
  tab:'Support',intro:'This is a Votri Valley project, and it will always be free.',
  message:'If you enjoy what I am making and would like to help me spend more time developing, fixing bugs and working on new projects, you can support me here:',
  bank:'Bank',holder:'Account holder',number:'Account number',copy:'Copy account number',
  copied:'Account number copied!',manual:'Automatic copying is unavailable. Please copy the selected account number.',
  unavailable:'Automatic copying is unavailable. Please select and copy the account number.',
  voluntary:'Support is entirely voluntary and grants no in-game benefits.'
 });
 const PAYPAL='https://www.paypal.com/paypalme/ronvotri';
 const INTERNATIONAL=Object.freeze({
  en:{tab:'Support',intro:EN.intro,message:EN.message,open:'Support via PayPal',qr:'QR code for Votri Valley’s PayPal page',voluntary:EN.voluntary},
  fr:{tab:'Soutenir',intro:'Ce projet de Votri Valley restera toujours gratuit.',message:'Si vous appréciez mon travail et souhaitez me permettre de consacrer plus de temps au développement, aux corrections et à de nouveaux projets, vous pouvez me soutenir ici :',open:'Soutenir via PayPal',qr:'Code QR vers la page PayPal de Votri Valley',voluntary:'Le soutien est entièrement facultatif et ne donne aucun avantage dans le jeu.'},
  it:{tab:'Sostieni',intro:'Questo progetto di Votri Valley resterà sempre gratuito.',message:'Se apprezzi il mio lavoro e vuoi aiutarmi a dedicare più tempo allo sviluppo, alle correzioni e a nuovi progetti, puoi sostenermi qui:',open:'Sostieni tramite PayPal',qr:'Codice QR della pagina PayPal di Votri Valley',voluntary:'Il sostegno è del tutto facoltativo e non offre vantaggi nel gioco.'},
  'pt-BR':{tab:'Apoiar',intro:'Este projeto do Votri Valley será sempre gratuito.',message:'Se você gosta do meu trabalho e quer me ajudar a dedicar mais tempo ao desenvolvimento, à correção de erros e a novos projetos, pode me apoiar aqui:',open:'Apoiar pelo PayPal',qr:'Código QR da página do Votri Valley no PayPal',voluntary:'O apoio é totalmente voluntário e não oferece vantagens no jogo.'},
  'zh-Hans':{tab:'支持创作',intro:'这是 Votri Valley 的项目，将永久免费。',message:'如果你喜欢我的作品，并愿意支持我投入更多时间进行开发、修复问题及制作新项目，可以通过以下方式支持我：',open:'通过 PayPal 支持',qr:'Votri Valley 的 PayPal 页面二维码',voluntary:'支持完全自愿，不会解锁任何游戏内权益。'},
  'zh-Hant':{tab:'支持創作',intro:'這是 Votri Valley 的專案，將永久免費。',message:'如果你喜歡我的作品，並願意支持我投入更多時間進行開發、修正問題及製作新專案，可以透過以下方式支持我：',open:'透過 PayPal 支持',qr:'Votri Valley 的 PayPal 頁面 QR 碼',voluntary:'支持完全自願，不會解鎖任何遊戲內權益。'}
 });
 const locale=lang=>lang==='vi'?VI:(INTERNATIONAL[lang]||INTERNATIONAL.en);
 // Use the exact string, never a parsed number (leading zero matters).
 // Secure clipboard first, then legacy clipboard for local LAN/webviews.
 // Never report success unless a copy method actually succeeded.
 async function copyAccountNumber({clipboard,field,doc}={}){
  if(typeof clipboard?.writeText==='function'){
   try{await clipboard.writeText(ACCOUNT.number);return 'copied';}catch(_){}
  }
  let selected=false;
  try{
   if(!field||field.value!==ACCOUNT.number)return 'unavailable';
   field.focus({preventScroll:true});field.select();
   field.setSelectionRange(0,ACCOUNT.number.length);
   selected=field.selectionStart===0&&field.selectionEnd===ACCOUNT.number.length;
   if(selected&&typeof doc?.execCommand==='function'&&doc.execCommand('copy')===true)return 'copied';
  }catch(_){}
  return selected?'manual':'unavailable';
 }
 function render(box,lang){
  if(!box||typeof document==='undefined')return;
  const t=locale(lang),root=document.createElement('section');
  root.id='pkmsvv-support-settings';root.setAttribute('translate','no');
  function add(parent,tag,cls,value){
   const el=document.createElement(tag);if(cls)el.className=cls;if(value!==undefined)el.textContent=value;parent.append(el);return el;
  }
  add(root,'h3','set-h',t.tab);
  add(root,'p','pkmsvv-support-intro',t.intro);
  add(root,'p','pkmsvv-support-message',t.message);
  if(lang!=='vi'){
   const panel=add(root,'div','pkmsvv-support-paypal');
   if(G.PKMSVVSupportPaypalQR){const image=add(panel,'img','pkmsvv-support-qr');image.src=G.PKMSVVSupportPaypalQR;image.alt=t.qr;image.width=192;image.height=192;}
   const link=add(panel,'a','btn gold pkmsvv-support-paypal-link',t.open);link.href=PAYPAL;link.target='_blank';link.rel='noopener noreferrer';link.dataset.supportPaypal='1';
   add(panel,'p','pkmsvv-support-url',PAYPAL);
   add(root,'p','pkmsvv-support-voluntary',t.voluntary);
   box.replaceChildren(root);G.PKMSVVModalNavQA?.invalidate?.();return;
  }
  const bank=add(root,'div','pkmsvv-support-bank');
  function row(label,value){
   const item=add(bank,'div','pkmsvv-support-row');
   add(item,'span','pkmsvv-support-label',label);
   add(item,'strong','pkmsvv-support-value',value);
  }
  row(t.bank,ACCOUNT.bank);row(t.holder,ACCOUNT.holder);
  const accountRow=add(bank,'div','pkmsvv-support-row');
  const label=add(accountRow,'label','pkmsvv-support-label',t.number);label.htmlFor='pkmsvv-support-account';
  const field=add(accountRow,'input','pkmsvv-support-account');
  field.id='pkmsvv-support-account';field.type='text';field.readOnly=true;field.value=ACCOUNT.number;
  field.inputMode='none';field.spellcheck=false;field.autocomplete='off';field.setAttribute('aria-label',t.number);
  const button=add(bank,'button','btn gold pkmsvv-support-copy',t.copy);button.type='button';button.id='pkmsvv-support-copy';
  const status=add(bank,'p','pkmsvv-support-status','');status.id='pkmsvv-support-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  add(root,'p','pkmsvv-support-voluntary',t.voluntary);
  let copying=false;
  button.addEventListener('click',async()=>{
   if(copying)return;copying=true;
   try{
    let clipboard;try{clipboard=globalThis.navigator?.clipboard;}catch(_){}
    const result=await copyAccountNumber({clipboard,field,doc:document});
    if(!root.isConnected)return;
    status.dataset.state=result;status.textContent=t[result];
    if(result==='copied'&&document.activeElement===field)button.focus({preventScroll:true});
   }finally{copying=false;}
  });
  box.replaceChildren(root);
  G.PKMSVVModalNavQA?.invalidate?.();
 }
 const api=Object.freeze({ACCOUNT,PAYPAL,INTERNATIONAL,locale,copyAccountNumber,render});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof G!=='undefined')G.PKMSVVSupportSettings=api;
})();
