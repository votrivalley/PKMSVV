/* QA accessibility layer for all custom choice overlays.
 * Keyboard: arrows/WASD, Enter/Space, Escape/Backspace and Tab.
 * Controller: D-pad/left stick, A confirm, B back (item B = skip new drop).
 * This module never writes to saves, rewards or multiplayer state.
 */
(function(){
 'use strict';
 if(typeof document==='undefined'||typeof G==='undefined')return;
 const SELECTORS=[
  '#pkmsvv-update-overlay','#pkmsvv-update-gift-overlay','#scr-gacha','#pull-fx','#scr-global-powerups','#scr-upgrades','#scr-upgrade-select','#scr-settings','#scr-pause','#scr-lobby','#scr-multiplayer','#scr-nick',
  '#pkmsvv-forget-skill','#pkmsvv-fusion-guide','#pkmsvv-quick-region','#pkmsvv-pokebox-overlay','#pkmsvv-wiki-overlay','#pkmbx-rank-overlay',
  '#pkmsvv-champion-screen','#pkmsvv-arena-solo-screen','#pkmsvv-champion-entry-pick','#pkmsvv-arena-pvp-pick','#pkmsvv-support-catalog',
  '#pkmsvv-mega-phase1','#pkmsvv-special-power-overlay','.pkmsvv-memory-chooser','.pkmsvv-berry-overlay',
  '#pkmsvv-native-choice','#scr-item','#scr-levelup','#scr-bond','.pkmsvv-evo','#pkmsvv-berry-team-result',
  '#pkmsvv-pippi-guide','#scr-pkmsvv-story','#pkmsvv-unified-coop','.pkmsvv-wifi-overlay',
  '#scr-pkmsvv-save-quick','#scr-pkmsvv-giftcode','#pkmsvv-save-restore-preview','#pkmsvv-egg-hatch-reveal','#pkmsvv-mega-spin-fx',
  '.pkmbx-action-backdrop','#pkmsvv-pad-keyboard','#pkmsvv-winter-calendar','#pkmsvv-lab-background-picker','#pkmsvv-legendary-raid-hub'
 ];
 const NAV='button:not([disabled]),[role="button"]:not([aria-disabled="true"]),a[href],select:not([disabled]),input:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
 const isEditable=el=>!!el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName||'')||el.isContentEditable);
 const OVERLAYS=SELECTORS.join(',');
 let cachedRoot=null,dirty=true,scanCount=0,cacheEnabled=true;
 let levelCursor=-1,levelSession=null;
 let previousLevelButtons=[false,false,false,false],padSelect=null,forgetPadRoot=null;
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 function installLevelPages(){
  const ui=G.RunUI;
  if(!ui||typeof ui.showLevelUp!=='function')return false;
  if(ui.showLevelUp._pkmsvvThreePage)return true;
  const original=ui.showLevelUp;
  const wrapped=function(level,offers,complete,...rest){
   if(!Array.isArray(offers)||offers.length<=3){
    levelSession=null;return original.call(this,level,offers,complete,...rest);
   }
   const session={ui:this,level,offers:offers.slice(),rest,page:0};
   session.finish=(choice,...args)=>{
    if(levelSession===session)levelSession=null;
    return complete?.(choice,...args);
   };
   levelSession=session;
   return original.call(this,level,session.offers.slice(0,3),session.finish,...rest);
  };
  wrapped._pkmsvvThreePage=true;
  wrapped._pkmsvvRenderPage=(session)=>original.call(session.ui,session.level,
   session.offers.slice(session.page*3,session.page*3+3),session.finish,...session.rest);
  ui.showLevelUp=wrapped;return true;
 }
 function levelPage(root){
  const session=levelSession;
  if(root?.id!=='scr-levelup'||!session||session.offers.length<=3)return false;
  const pages=Math.ceil(session.offers.length/3);
  session.page=(session.page+1)%pages;
  G.RunUI.showLevelUp._pkmsvvRenderPage(session);
  root.querySelector?.('#cards')?.setAttribute('data-pkmsvv-page-label',(session.page+1)+' / '+pages);
  return true;
 }
 function visible(el){
  if(!el||!el.isConnected)return false;
  for(let n=el;n&&n.nodeType===1;n=n.parentElement){
   if(n.hidden||n.getAttribute?.('aria-hidden')==='true'||n.classList?.contains('hidden'))return false;
   const style=typeof getComputedStyle==='function'?getComputedStyle(n):null;
   if(style&&(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'))return false;
  }
  return !el.getClientRects||el.getClientRects().length>0;
 }
 // Native level-up cards must not be mutated or focused by the DOM nav.
 // Legacy PadDialogs observers can enter an infinite microtask cycle after
 // class, role, tabindex or browser-focus changes inside #scr-levelup.
 function levelCards(root){return [...(root?.querySelectorAll('#cards .card')||[])].filter(visible);}
 function levelSelect(root,index){
  const cards=levelCards(root);if(!cards.length)return false;
  levelCursor=((index%cards.length)+cards.length)%cards.length;
  root.setAttribute('data-pkmsvv-nav-index',String(levelCursor));
  return true;
 }
 function scanActive(){
  scanCount++;
  const all=[...document.querySelectorAll(OVERLAYS)].filter(visible);
  if(!all.length)return null;
  // Resolve z-order only when a modal opens/closes, not in every game tick.
  return all.sort((a,b)=>{
   const az=parseInt(getComputedStyle(a).zIndex,10)||0,bz=parseInt(getComputedStyle(b).zIndex,10)||0;
   // The deepest active dialog owns input even if its local z-index is auto.
   if(a.contains(b))return -1;
   if(b.contains(a))return 1;
   if(a.id==='scr-pause'&&b.id!=='scr-pause')return -1;
   if(b.id==='scr-pause'&&a.id!=='scr-pause')return 1;
   if(az!==bz)return az-bz;
   return a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1;
  }).at(-1)||null;
 }
 function active(cached=false){
  // Reversible A/B for regression after the v31 gamepad DOM cache patch.
  if(!cacheEnabled)return scanActive();
  // Gamepad polling runs every native battle frame; query/layout inspection
  // must be cached there. Explicit UI lookups still rescan synchronously:
  // an item/Region dialog can be opened just before a key event, before a
  // MutationObserver microtask has run. Never steal input from a fresh modal.
  if(cached&&!dirty){
   if(!cachedRoot)return null;
   if(cachedRoot.isConnected&&!cachedRoot.hidden&&
      cachedRoot.getAttribute?.('aria-hidden')!=='true'&&
      !cachedRoot.classList?.contains('hidden'))return cachedRoot;
  }
  dirty=false;
  cachedRoot=scanActive();
  return cachedRoot;
 }
 function invalidate(){dirty=true;queue();}
 function controls(root){
  if(!root)return [];
  if(root.id==='scr-levelup'){
   const candidates=[...levelCards(root),...root.querySelectorAll(NAV)];
   return [...new Set(candidates)].filter(el=>!el.disabled&&visible(el));
  }
  return [...root.querySelectorAll(NAV)].filter(el=>!el.disabled&&visible(el));
 }
 // Preserve repeatable actions by semantic identity, not DOM position.
 const repeatRoots='#scr-gacha,#scr-upgrades,#scr-global-powerups,#pkmsvv-pokebox-overlay,#pkmbx-rank-overlay';
 const repeatSelector='[data-pkmsvv-repeat-key],#pull-1,#pull-10,#pull-10b,#pull-100,#pull-100b,#pkmsvv-mega-gacha-pull,#scr-upgrades [data-buy]';
 const repeatMemory=new WeakMap();
 function repeatKey(el){
  if(!el)return null;
  if(el.dataset?.pkmsvvRepeatKey)return el.dataset.pkmsvvRepeatKey;
  const root=el.closest?.('#scr-gacha');
  if(root&&/^pull-(1|10|10b|100|100b)$/.test(el.id))
   return 'pull:'+el.id+':'+(root.querySelector('#gacha-gens .gen-tab.on')?.dataset.gen??'');
  if(root&&el.id==='pkmsvv-mega-gacha-pull')
   return 'power:'+String(root.querySelector('#pkmsvv-mega-gacha-panel')?.dataset.powerMachine||'mega');
  if(el.matches?.('[data-buy]')){
   const row=el.closest('[data-pkmsvv-upgrade-key]');
   if(row)return 'individual:'+row.dataset.pkmsvvUpgradeKey;
  }
  return null;
 }
 function rememberRepeat(e){
  const el=e.target?.closest?.('button,[role="button"]');
  // Result dismissal may call legacy focusFirst before refreshing affordability.
  // Defer the underlying restoration until the close callback finishes.
  if(el?.matches?.('#pull-close,.pkmsvv-mega-spin-close')){
   const gacha=document.getElementById('scr-gacha'),memo=gacha&&repeatMemory.get(gacha);
   if(memo){memo.ready=false;Promise.resolve().then(()=>{memo.ready=true;queue();});}
   return;
  }
  const root=el?.closest?.(repeatRoots);
  if(!root)return;
  const key=repeatKey(el);
  if(!key){repeatMemory.delete(root);return;}
  if(el.disabled||!visible(el)||active()!==root)return;
  const scroll=[];
  for(let p=el.parentElement;p&&root.contains(p);p=p.parentElement){
   if(p.scrollHeight>p.clientHeight+2)scroll.push({el:p,top:p.scrollTop,left:p.scrollLeft});
  }
  const memo={key,scroll,ready:false};repeatMemory.set(root,memo);
  // Wait until synchronous click handlers finish replacing their controls.
  Promise.resolve().then(()=>{memo.ready=true;queue();});
 }
 function restoreRepeat(root){
  const memo=root&&repeatMemory.get(root);if(!memo)return false;
  if(!memo.ready)return true;
  const match=[...root.querySelectorAll(repeatSelector)].find(el=>repeatKey(el)===memo.key);
  if(match?.dataset.pkmsvvRepeatBusy==='1')return true;
  repeatMemory.delete(root);
  const details=match?.closest('details[data-regional-upgrades]');if(details)details.open=true;
  for(const p of memo.scroll)if(p.el.isConnected){p.el.scrollTop=p.top;p.el.scrollLeft=p.left;}
  if(match&&!match.disabled&&visible(match))return setFocus(match,true);
  // Exhausted/maxed: no accidental purchase of a different action.
  for(const selector of ['[data-box-tab="rank"]','[data-box-tab="info"]','#upg-mon','#pkmsvv-gacha-tab-pokemon','#pkmbx-rank-close','#pkmbx-close','#pkmg-back','[data-back]']){
   const safe=root.querySelector(selector);if(safe&&!safe.disabled&&visible(safe))return setFocus(safe,false);
  }
  return true;
 }
 function setFocus(el,reveal=false){
  if(!el||!visible(el))return false;
  const root=active();
  if(!root||!root.contains(el))return false;
  if(root.id==='scr-levelup'){
   const index=levelCards(root).indexOf(el);
   return index>=0?levelSelect(root,index):false;
  }
  for(const old of root.querySelectorAll('.pkmsvv-nav-focus'))if(old!==el)old.classList.remove('pkmsvv-nav-focus');
  if(root.matches?.(repeatRoots)||root.id==='pull-fx')for(const old of root.querySelectorAll('.pad-focus'))old.classList.remove('pad-focus');
  el.classList.add('pkmsvv-nav-focus');
  if(typeof el.focus==='function')el.focus({preventScroll:true});
  // Initial focus and background DOM refresh must NEVER scroll a user-opened
   // window/menu back to the top. Scroll only for an actual D-pad/key move.
   if(reveal&&typeof el.scrollIntoView==='function')
    el.scrollIntoView({block:'nearest',inline:'nearest'});
  return true;
 }
 function first(root){
  if(restoreRepeat(root))return true;
  if(root?.id==='scr-levelup')return levelSelect(root,0);
  if(root?.id==='scr-pkmsvv-story'){
   const next=root.querySelector('#pkmsvv-story-next');if(visible(next))return setFocus(next);
  }
  if(root?.id==='pkmsvv-save-restore-preview'){
   const cancel=root.querySelector('[data-back]');if(visible(cancel))return setFocus(cancel);
  }
  const opts=controls(root);
  const selected=opts.find(x=>x.matches?.('.pkmbx-team-slot.active,.pkmsvv-forget-choice:first-child,.pkmsvv-quick-region-card:not([disabled]),[aria-selected="true"]'));
  const preferred=root.id==='scr-levelup'?
   opts.find(x=>x.matches?.('#cards .card')):root.classList?.contains('pkmsvv-evo')?
   opts.find(x=>x.classList?.contains('pkmsvv-evo-option')&&!x.disabled):null;
 return setFocus(preferred||selected||opts[0]);
 }
 function center(el){
  const r=el.getBoundingClientRect();
  return {x:r.left+r.width/2,y:r.top+r.height/2};
 }
 function move(direction,fromPad=false){
  const root=active();if(!root)return false;
  if(root.id==='scr-levelup'){
   const step=direction==='down'||direction==='right'?1:-1;
   return levelSelect(root,levelCursor<0?0:levelCursor+step);
  }
  if(repeatMemory.has(root)){restoreRepeat(root);repeatMemory.delete(root);}
  const opts=controls(root);if(!opts.length)return false;
  let selected=document.activeElement;
  if(!opts.includes(selected))return first(root);
  if(isEditable(selected)&&!fromPad)return false;
  const at=center(selected),vertical=direction==='up'||direction==='down',sign=direction==='right'||direction==='down'?1:-1;
  let next=null,best=Infinity;
  for(const item of opts){
   if(item===selected)continue;
   const pt=center(item),primary=(vertical?pt.y-at.y:pt.x-at.x)*sign;
   if(primary<3)continue;
   const cross=Math.abs(vertical?pt.x-at.x:pt.y-at.y);
   // Prefer aligned controls, but allow moving into the next row/column.
   const score=primary+cross*2.4;
   if(score<best){best=score;next=item;}
  }
  return next?setFocus(next,true):false;
 }
 // B on an item chooser keeps the equipped item; it no longer targets
 // an invisible third button. Exactly two cards are keyboard/pad-selectable.
 function itemSkip(){
  const scr=document.querySelector('#scr-item');
  const keep=scr?.querySelector('#item-cards.pkmsvv-held-choices .pkmsvv-held-columns .pkmsvv-held-action.is-old');
  if(!visible(scr)||!keep||!visible(keep))return false;
  keep.click();return true;
 }
 function close(root){
  if(root?.id==='scr-settings'){G.SettingsUI?.close?.();return true;}
  if(root?.id==='scr-lobby'){document.getElementById('lobby-menu')?.click();return true;}
  if(!root)return false;
  if(root.id==='scr-pause'){
   const resume=root.querySelector('#btn-resume:not([disabled])');
   if(resume&&visible(resume)){resume.click();return true;}
   return false; // never use a generic data-back/quit button for Pause
  }
  if(root.id==='scr-item')return itemSkip();
  if(root.id==='pull-fx'){const button=root.querySelector('#pull-close');if(!button?.disabled&&visible(button))button.click();return true;}
  if(root.id==='scr-nick'){document.getElementById('nick-later')?.click();return true;}
  if(root.id==='pkmsvv-forget-skill'){
   const back=root.querySelector('.pkmsvv-forget-close');
   if(back&&visible(back)){back.click();return true;}
  }
 if(root.classList?.contains('pkmsvv-evo')){
  const keep=root.querySelector('.pkmsvv-evo-skip');
  if(keep&&visible(keep)){keep.click();return true;}
 }
  // The full Pokémon detail is a separate page, not a second modal.
  if(root.id==='pkmsvv-pokebox-overlay'&&G.PKMSVVBoxHubUI?.backToList?.())return true;
  // Prefer a visible explicit back action, never a hidden close underneath another tab.
  const explicit=[...root.querySelectorAll('[data-back]:not([disabled]),#pkmsvv-upgrade-back,#pkmsvv-mp-back,#pkmbx-close,#pkmbx-dex-close,#pkmbx-upgrade-close,#pkmbx-rank-close,#pkmsvv-quick-region-close,.pkmsvv-pc-close,[data-mega-close],#pkmsvv-champion-close,#pkmsvv-arena-solo-close,#pkmsvv-champion-entry-cancel,#pkmsvv-arena-pvp-pick-exit,#pkmsvv-coop-close,#pkmsvv-quick-close,#pkmsvv-story-skip,.pkmsvv-memory-close,[data-confirm-cancel],.pkmsvv-mega-spin-close')].find(visible);
  if(explicit){explicit.click();return true;}
  if(root.id==='pkmsvv-pokebox-overlay'){G.PKMSVVBoxHubUI?.closeBox?.();return true;}
  if(root.id==='pkmsvv-quick-region'){G.PKMSVVQuickRegion?.close?.();return true;}
  if(root.id==='pkmsvv-wiki-overlay'){G.PKMSVVWiki?.close?.();return true;}
  return false;
 }
 // Standard Gamepad API cannot operate a browser's native dropdown popup.
 // A enters a local selection session; arrows cycle enabled options; A
 // commits one change, B restores the prior index without firing callbacks.
 function endPadSelect(commit){
  const edit=padSelect;if(!edit)return false;padSelect=null;
  const el=edit.el;el.removeAttribute?.('data-pkmsvv-pad-edit');
  if(!el.isConnected)return true;
  if(!commit)el.selectedIndex=edit.index;
  else if(el.selectedIndex!==edit.index){
   el.dispatchEvent(new Event('input',{bubbles:true}));
   el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  return true;
 }
 function stepPadSelect(direction){
  if(!padSelect)return false;
  const el=padSelect.el,opts=Array.from(el.options||[]);
  if(!el.isConnected||!visible(el)){endPadSelect(false);return false;}
  const sign=direction==='down'||direction==='right'?1:-1;
  for(let n=1;n<=opts.length;n++){
   const i=(el.selectedIndex+sign*n+opts.length*2)%opts.length;
   if(!opts[i].disabled&&!opts[i].parentElement?.disabled){el.selectedIndex=i;break;}
  }
  return true;
 }
 // Text search, nicknames, invitation codes and IP can be entered with a
 // gamepad. Keep the edit in memory until Done; do not change a save or
 // submit a form. Clipboard and OS file selection remain native.
 function openPadKeyboard(input){
  if(!input||input.readOnly||input.disabled||document.getElementById('pkmsvv-pad-keyboard'))return false;
  if(input.tagName!=='TEXTAREA'&&!['text','search','url','email','tel'].includes(input.type||'text'))return false;
  const box=document.createElement('div');box.id='pkmsvv-pad-keyboard';box.setAttribute('translate','no');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
  const panel=document.createElement('section'),title=document.createElement('h3'),display=document.createElement('div'),keys=document.createElement('div'),actions=document.createElement('div');
  panel.className='pkmsvv-pad-keyboard-panel';keys.className='pkmsvv-pad-keyboard-keys';actions.className='pkmsvv-pad-keyboard-actions';display.className='pkmsvv-pad-keyboard-value';
  title.textContent=input.getAttribute('aria-label')||input.placeholder||tr('Nhập văn bản','Enter text');
  let value=input.value,upper=false;
  const limit=input.maxLength>0?input.maxLength:8192;
  const paint=()=>{display.textContent=value||'…';for(const k of keys.querySelectorAll('[data-char]'))k.textContent=upper?k.dataset.char.toUpperCase():k.dataset.char;};
  const button=(label,fn,parent)=>{const b=document.createElement('button');b.type='button';b.className='btn small';b.textContent=label;b.onclick=fn;parent.append(b);return b;};
  const finish=commit=>{box.remove();if(!input.isConnected)return;if(commit){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));if(input.isConnected)input.dispatchEvent(new Event('change',{bubbles:true}));}if(input.isConnected)input.focus({preventScroll:true});};
  for(const char of '1234567890qwertyuiopasdfghjkl_zxcvbnm-./:@?&=+%#'){
   const b=button(char,()=>{if(value.length<limit)value+=upper?char.toUpperCase():char;paint();},keys);b.dataset.char=char;
  }
  button('⇧ Aa',()=>{upper=!upper;paint();},actions);
  button(tr('Dấu cách','Space'),()=>{if(value.length<limit)value+=' ';paint();},actions);
  button('⌫',()=>{value=Array.from(value).slice(0,-1).join('');paint();},actions);
  button(tr('Xóa hết','Clear'),()=>{value='';paint();},actions);
  const cancel=button(tr('Hủy','Cancel'),()=>finish(false),actions);cancel.dataset.back='1';
  button(tr('✓ Xong','✓ Done'),()=>finish(true),actions);
  panel.append(title,display,keys,actions);box.append(panel);document.body.append(box);paint();invalidate();first(box);return true;
 }
 function activate(root,fromPad=false){
  if(root?.id==='scr-levelup'){
   const cards=levelCards(root);if(!cards.length)return false;
   const index=levelCursor>=0&&levelCursor<cards.length?levelCursor:0;
   if(typeof G.RunUI?.pick==='function')G.RunUI.pick(index);
   else cards[index].click();
   return true;
  }
  if(repeatMemory.has(root)){restoreRepeat(root);if(repeatMemory.has(root))return true;}
  const current=document.activeElement,opts=controls(root);
  const selected=opts.includes(current)?current:(opts[0]||null);
  if(!selected)return false;
  if(selected.tagName==='INPUT'&&selected.type==='range')return setFocus(selected);
  if(selected.tagName==='SELECT'&&fromPad){
   if(padSelect?.el===selected)return endPadSelect(true);
   endPadSelect(false);padSelect={el:selected,index:selected.selectedIndex};
   selected.setAttribute('data-pkmsvv-pad-edit','1');
   G.UI?.toast?.(tr('D-pad chọn · A xác nhận · B hủy','D-pad choose · A confirm · B cancel'),2200);
   return setFocus(selected);
  }
  if(selected.tagName==='INPUT'&&['checkbox','radio','button','submit','file'].includes(selected.type)){selected.click();return true;}
  if(isEditable(selected)){
   if(fromPad&&openPadKeyboard(selected))return true;
   return setFocus(selected);
  }
  if(root.id==='scr-levelup'&&selected.matches?.('#cards .card')){
   // Use the exact native selection callback, preserving level-up queue and
   // 3-card anti-double-pick logic in Solo, Arena and Co-op.
   const options=[...root.querySelectorAll('#cards .card')];
   const index=options.indexOf(selected);
   if(index<0)return false;
   if(typeof G.RunUI?.pick==='function')G.RunUI.pick(index);
   else selected.click();
   return true;
  }
  selected.click();return true;
 }
 function onKey(e){
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const root=G.PKMSVVForgetSkill?.current?.()?.shade||active();if(!root)return;
  if(root.id==='scr-settings'){
   const capture=root.querySelector('[data-pkmsvv-key-capture]');
   if(capture){if(e.key==='Escape'&&capture.pkmsvvCancelKeyCapture?.()){e.preventDefault();e.stopImmediatePropagation?.();}return;}
  }
  const key=String(e.key||'').toLowerCase(),code=e.code||'';
  if(root.id==='scr-pause'&&['escape','backspace'].includes(key)){
   e.preventDefault();e.stopImmediatePropagation?.();
   if(!e.repeat)close(root);
   return;
  }
  if(root.id==='pkmsvv-egg-hatch-reveal'&&['escape','backspace','enter',' '].includes(key)){
   e.preventDefault();e.stopImmediatePropagation?.();
   if(!e.repeat)root.querySelector('[data-back]:not([disabled])')?.click();
   return;
  }
  // Native level-up keeps combat movement. Forget owns directional menu input.
  if(root.id==='scr-levelup'&&
   ['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(key))return;
  if(root.id==='pkmsvv-forget-skill'){
   if(!G.PKMSVVForgetSkill?.blocksSolo?.()&&['w','a','s','d'].includes(key))return;
   const dirs={arrowleft:'left',arrowright:'right',arrowup:'up',arrowdown:'down',a:'left',d:'right',w:'up',s:'down'};
   if(dirs[key]){e.preventDefault();e.stopImmediatePropagation?.();move(dirs[key]);return;}
   if(['enter',' ','escape','backspace'].includes(key)){
    e.preventDefault();e.stopImmediatePropagation?.();
    if(!e.repeat){if(key==='escape'||key==='backspace')close(root);else activate(root);}
    return;
   }
   if(e.repeat&&['1','2','3','4','pageup','pagedown'].includes(key)){e.preventDefault();e.stopImmediatePropagation?.();return;}
  }
  if(root.id==='pkmsvv-forget-skill'&&['1','2','3'].includes(key)){
   if(G.PKMSVVForgetSkill?.selectSlot?.(Number(key)-1)){
    e.preventDefault();e.stopImmediatePropagation?.();
   }
   return;
  }
  if(root.id==='pkmsvv-forget-skill'&&(key==='4'||key==='pagedown'||key==='pageup')){
   const forget=G.PKMSVVForgetSkill;
   if(key==='pageup'?forget?.previousPage?.():forget?.nextPage?.()){
    e.preventDefault();e.stopImmediatePropagation?.();
   }
   return;
  }
  // Live evolution: arrows/D-pad select; WASD/left stick still move the fighter.
  if(root.classList?.contains('pkmsvv-evo-live')&&
    ['w','a','s','d'].includes(key))return;
  const critical=key==='escape'||key==='backspace'||key==='tab'||key==='1'||key==='2'||
    (root.id==='scr-levelup'&&key==='tab')||
    (root.classList?.contains('pkmsvv-evo')&&(key==='enter'||key===' '));
  if(e.defaultPrevented&&!critical)return;
  if(root.id==='scr-item'&&!(root.contains(document.activeElement)&&isEditable(document.activeElement))){
   const index=key==='1'||code==='Digit1'||code==='Numpad1'?0:
    key==='2'||code==='Digit2'||code==='Numpad2'?1:-1;
   if(index>=0){
    const buttons=root.querySelectorAll('#item-cards.pkmsvv-held-choices .pkmsvv-held-columns .pkmsvv-held-action');
    const button=buttons[index];
    if(button&&visible(button)){e.preventDefault();e.stopImmediatePropagation?.();button.click();}
    return;
   }
  }
  if(root.classList?.contains('pkmsvv-evo-live')&&
     ['1','2','3'].includes(key)&&
     root.querySelector('.pkmsvv-evo-live-cards')?.dataset?.stage==='replacement'){
    const option=root.querySelector('[data-evo-choice="'+key+'"]');
    if(option&&visible(option)){e.preventDefault();e.stopImmediatePropagation?.();option.click();}
    return;
  }
  if(root.id==='scr-levelup'&&key==='tab'){
   if(move(e.shiftKey?'up':'down')){
    e.preventDefault();e.stopImmediatePropagation?.();
   }
   return;
  }
  if(key==='tab'){
   const opts=controls(root);if(!opts.length)return;
   const at=opts.indexOf(document.activeElement);
   // Own the whole traversal. The legacy PadDialogs Tab listener otherwise
   // competes with browser defaults and can swallow reverse traversal.
   if(at<0)first(root);
   else setFocus(opts[(at+(e.shiftKey?-1:1)+opts.length)%opts.length],true);
   e.preventDefault();e.stopImmediatePropagation?.();
   return;
  }
  const editing=root.contains(document.activeElement)&&isEditable(document.activeElement);
  if(key==='escape'||key==='backspace'){
   if((key==='escape'||!editing)&&close(root)){e.preventDefault();e.stopImmediatePropagation?.();}return;
  }
  if(editing)return;
  // Some legacy story/menu code can steal focus underneath a newer modal.
  // Route input to the highest overlay anyway, never to that hidden field.
  if(root.id!=='scr-levelup'&&!root.contains(document.activeElement))first(root);
  const dirs={arrowleft:'left',arrowright:'right',arrowup:'up',arrowdown:'down',
   a:'left',d:'right',w:'up',s:'down'};
  if(dirs[key]&&move(dirs[key])){e.preventDefault();e.stopImmediatePropagation?.();return;}
  if(key==='enter'||key===' '){
   if(activate(root)){e.preventDefault();e.stopImmediatePropagation?.();}
  }
 }
 let pending=false,lastRoot=null;
 function sync(){
  pending=false;const root=active();
  if(!root){lastRoot=null;levelCursor=-1;return;}
  // Native RunUI already renders the three level-up choices and handles 1/2/3.
  // Auto-focusing a newly mounted .card inside the RAF sync causes recursive
  // focus/MutationObserver callbacks and can lock the entire renderer.
  // Leave focus untouched until an ACTUAL keyboard/gamepad navigation input.
  if(root.id==='scr-levelup'){
   if(lastRoot!==root){
    levelCursor=-1;
    root.removeAttribute('data-pkmsvv-nav-index');
   }
   lastRoot=root;return;
  }
  if(root.id==='pkmsvv-special-power-overlay'){lastRoot=root;return;}
  if(restoreRepeat(root)){lastRoot=root;return;}
  const current=document.activeElement;
  // Opening Giftcode from the update notice explicitly focuses its prefilled
  // field. A queued modal-transition RAF must not replace that valid focus
  // with the first control (often Close) before the player presses Enter.
  if(root.id==='scr-pkmsvv-giftcode'&&root.contains(current)&&current?.matches?.('[data-giftcode-input]')&&visible(current)){
   lastRoot=root;return;
  }
  if(root!==lastRoot||!root.contains(current)||!visible(current))first(root);
  lastRoot=root;
 }
 function queue(){if(pending)return;pending=true;requestAnimationFrame(sync);}
 let prevReroll=false,prevBoxUse=false,rerollHint=null;
 function shortcutEdges(pressed,map){
  const reroll=pressed(map.reroll??6),boxUse=pressed(map.boxUse??7);
  const edges={reroll:reroll&&!prevReroll,boxUse:boxUse&&!prevBoxUse};
  prevReroll=reroll;prevBoxUse=boxUse;
  return edges;
 }
 let lastDirection=null,lastMove=0,prevConfirm=false,prevBack=false,releaseGate=false;
 let prevL1=false,prevR1=false;
 // Right stick reads long descriptions without requiring a mouse wheel.
 function scrollModal(root,axis){
  if(!root||Math.abs(axis)<.3)return;
  const canScroll=el=>el&&/(auto|scroll)/.test(getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight+2;
  let panel=document.activeElement;
  while(panel&&root.contains(panel)&&!canScroll(panel))panel=panel.parentElement;
  if(!panel||!root.contains(panel))panel=canScroll(root)?root:[...root.querySelectorAll('*')].find(canScroll);
  if(panel)panel.scrollTop+=axis*15;
 }
 function pollModal(){
  if(G.Settings?.get?.('gamepad')===false)return false;
  const pads=typeof navigator!=='undefined'&&navigator.getGamepads?.();
  const pad=pads&&[...pads].find(p=>p?.connected);
  if(!pad){prevL1=false;prevR1=false;return false;}
  const pressed=index=>!!pad.buttons?.[index]&&(pad.buttons[index].pressed||pad.buttons[index].value>.5);
  const map=G.PKMSVVPadOrb?.bindings?.()||{};
  const shortcuts=shortcutEdges(pressed,map);
  // L1/R1 = standard Gamepad API buttons 4/5. Consume only while the
  // Pokémon hub owns the modal; outside it, native gameplay controls and
  // remapped buttons remain unchanged. Trigger on the DOWN edge only.
  const shoulderL=pressed(4),shoulderR=pressed(5);
  const pressedL=shoulderL&&!prevL1,pressedR=shoulderR&&!prevR1;
  prevL1=shoulderL;prevR1=shoulderR;
  const pokemon=document.querySelector('#pkmsvv-pokebox-overlay');
  // On a NEW shoulder press, resolve the newly opened PokéBox
  // synchronously; its DOM MutationObserver may not have fired yet.
  // Held/idle frames keep the cached zero-layout path.
  const owns=active(!(pressedL||pressedR||shortcuts.boxUse||shortcuts.reroll)),inside=!!pokemon?.isConnected&&
   !!owns&&(owns===pokemon||pokemon.contains(owns));
  if(inside&&!padSelect&&!owns?.classList?.contains('pkmbx-action-backdrop')&&typeof G.PKMSVVBoxHubUI?.cycleTab==='function'&&
     (pressedL||pressedR)){
    G.PKMSVVBoxHubUI.cycleTab(pressedR?1:-1);
    lastDirection=null;
    return true;
  }
  const level=G.PKMSVVForgetSkill?.current?.()?.shade||active(true);
  if(level?.id==='pkmsvv-forget-skill'){
   // D-pad navigates; live combat keeps left stick movement.
   // R shortcuts remain separate from mapped confirm/back.
   const buttons=[pressed(2),pressed(3),pressed(1),pressed(0)];
   const confirm=Number.isInteger(map.confirm)?map.confirm:0,back=Number.isInteger(map.back)?map.back:1;
   const a=pressed(confirm),b=pressed(back),solo=G.PKMSVVForgetSkill?.blocksSolo?.()===true;
   if(forgetPadRoot!==level){
    forgetPadRoot=level;previousLevelButtons=buttons;prevConfirm=a;prevBack=b;lastDirection=null;
    return true;
   }
   const edges=buttons.map((on,i)=>on&&!previousLevelButtons[i]);previousLevelButtons=buttons;
   const left=pressed(14)||(solo&&Number(pad.axes?.[0])<-.55),right=pressed(15)||(solo&&Number(pad.axes?.[0])>.55);
   const up=pressed(12)||(solo&&Number(pad.axes?.[1])<-.55),down=pressed(13)||(solo&&Number(pad.axes?.[1])>.55);
   const dir=left?'left':right?'right':up?'up':down?'down':null;
   const now=typeof performance!=='undefined'?performance.now():Date.now();
   if(dir&&(dir!==lastDirection||now-lastMove>=210)){move(dir,true);lastMove=now;}
   lastDirection=dir;
   if(shoulderR){
    if(edges[3])G.PKMSVVForgetSkill?.nextPage?.();
    else{const index=edges.findIndex((on,i)=>i<3&&on);if(index>=0)G.PKMSVVForgetSkill?.selectSlot?.(index);}
   }else if(a&&!prevConfirm)activate(level,true);
   else if(b&&!prevBack)close(level);
   prevConfirm=a;prevBack=b;
   return true;
  }
  forgetPadRoot=null;
  if(level?.id==='scr-levelup'){
   // Standard Gamepad API: R=5, X=2, Y=3, B=1, A=0.
   // R+X/Y/B select three visible cards; A pages; no stick/D-pad capture.
   const buttons=[pressed(2),pressed(3),pressed(1),pressed(0)];
   const edges=buttons.map((on,i)=>on&&!previousLevelButtons[i]);
   previousLevelButtons=buttons;
   if(level.getAttribute?.('data-pkmsvv-pad-mode')!=='true')
    level.setAttribute('data-pkmsvv-pad-mode','true');
   if(levelSession?.offers.length>3)
    level.querySelector?.('#cards')?.setAttribute('data-pkmsvv-page-label',
     (levelSession.page+1)+' / '+Math.ceil(levelSession.offers.length/3));
   if(rerollHint!==map.reroll){
    const hint=level.querySelector?.('#lvl-reroll kbd');
    if(hint){
     hint.dataset.keyboard??=hint.textContent;
     hint.textContent=hint.dataset.keyboard+' · '+(G.PKMSVVPadOrb?.describe?.('reroll')||'LT / L2');
     rerollHint=map.reroll;
    }
   }
   const reroll=shortcuts.reroll&&!shoulderR&&level.querySelector?.('#lvl-reroll');
   if(visible(reroll)&&!reroll.disabled){
    levelSession=null;levelCursor=-1;
    level.querySelector?.('#cards')?.removeAttribute?.('data-pkmsvv-page-label');
    level.removeAttribute?.('data-pkmsvv-nav-index');
    reroll.click();
    prevConfirm=buttons[3];prevBack=buttons[2];return true;
   }
   if(edges[3])levelPage(level);
   if(shoulderR){
    const index=edges.findIndex((on,i)=>i<3&&on);
    if(index>=0){
     const cards=levelCards(level);
     if(index<cards.length){
      if(typeof G.RunUI?.pick==='function')G.RunUI.pick(index);
      else cards[index].click();
     }
    }
   }
   prevConfirm=buttons[3];prevBack=buttons[2];return true;
  }
  previousLevelButtons=[false,false,false,false];
  const confirm=Number.isInteger(map.confirm)?map.confirm:0;
  const back=Number.isInteger(map.back)?map.back:1;
  const left=pressed(14)||Number(pad.axes?.[0])<-.55;
  const right=pressed(15)||Number(pad.axes?.[0])>.55;
  const up=pressed(12)||Number(pad.axes?.[1])<-.55;
  const down=pressed(13)||Number(pad.axes?.[1])>.55;
  const evo=active(true)?.classList?.contains('pkmsvv-evo-live');
  // D-pad navigates the live evolution overlay; left stick stays movement.
  const dir=evo?(pressed(14)?'left':pressed(15)?'right':pressed(12)?'up':pressed(13)?'down':null):
   left?'left':right?'right':up?'up':down?'down':null;
  const now=typeof performance!=='undefined'?performance.now():Date.now();
  const root=active(true),a=pressed(confirm),b=pressed(back);
  if(shortcuts.boxUse&&pokemon&&root===pokemon&&!padSelect&&!a&&!b&&!G.DB?.guest&&
     !document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]')){
   const use=pokemon.querySelector('#pkmbx-profile #pkmbx-use');
   if(visible(use)&&!use.disabled){use.click();return true;}
  }
  if(padSelect&&(!root?.contains(padSelect.el)||document.activeElement!==padSelect.el))endPadSelect(false);
  if(dir&&(dir!==lastDirection||now-lastMove>=210)){
   const range=document.activeElement;
   if(!padSelect&&root?.contains(range)&&range?.tagName==='INPUT'&&range.type==='range'&&['left','right'].includes(dir)){
    const min=Number(range.min)||0,max=range.max===''?100:Number(range.max),unit=Number(range.step)||1,step=unit*Math.max(1,Math.round((max-min)/20/unit));
    const value=Math.max(min,Math.min(max,Number(range.value)+(dir==='right'?step:-step)));
    if(value!==Number(range.value)){range.value=String(value);range.dispatchEvent(new Event('input',{bubbles:true}));range.dispatchEvent(new Event('change',{bubbles:true}));}
   }else if(!stepPadSelect(dir))move(dir,true);
   lastMove=now;
  }
  lastDirection=dir;
  scrollModal(root,Number(pad.axes?.[3])||0);
  if(root){
   if(a&&!prevConfirm)activate(root,true);
   else if(b&&!prevBack){
    if(root.id==='scr-settings'&&root.querySelector('[data-pkmsvv-key-capture]'))root.querySelector('[data-pkmsvv-key-capture]').pkmsvvCancelKeyCapture?.();
    else if(!endPadSelect(false))close(root);
   }
  }
  prevConfirm=a;prevBack=b;return true;
 }
 // A legacy PadDialogs MutationObserver also calls Pad.focusFirst and
 // Pad.focusElement whenever Arena's bracket DOM redraws. Those native
 // methods scrollIntoView, fighting the user's mouse wheel in windowed mode.
 // Route automatic focus through our preventScroll-first controller layer.
 function installFocusGuard(){
  const pad=G.Pad;
  if(!pad)return false;
  const firstOld=pad.focusFirst;
  if(typeof firstOld==='function'&&!firstOld._pkmsvvNoAutoScroll){
   const wrapped=function(...args){
    const root=active();
    if(root){
     if(root.id==='pkmsvv-special-power-overlay')return true;
     if(restoreRepeat(root))return true;
     const current=document.activeElement;
     if(current&&root.contains(current)&&visible(current))return true;
     return first(root);
    }
    return firstOld.apply(this,args);
   };
   wrapped._pkmsvvNoAutoScroll=true;pad.focusFirst=wrapped;
  }
  const focusOld=pad.focusElement;
  if(typeof focusOld==='function'&&!focusOld._pkmsvvNoAutoScroll){
   const wrapped=function(el,...args){
    const root=active();
    if(root&&el&&root.contains(el)){
     if(restoreRepeat(root))return true;
     if(root.contains(document.activeElement)&&visible(document.activeElement))
      return true; // preserve user's current wheel position
     return setFocus(el,false);
    }
    return focusOld.call(this,el,...args);
   };
   wrapped._pkmsvvNoAutoScroll=true;pad.focusElement=wrapped;
  }
  return true;
 }
 function installPad(){
  const pad=G.Pad;
  if(!pad||typeof pad.poll!=='function'||pad.poll._pkmsvvModalQA)return false;
  installFocusGuard();
  const original=pad.poll;
  const wrapped=function(...args){
   const root=G.PKMSVVForgetSkill?.current?.()?.shade||active(true);
   if(root){
    if(root.classList?.contains('pkmsvv-evo-live')||
       (root.id==='pkmsvv-forget-skill'&&root.classList?.contains('pkmsvv-forget-competitive'))){
     const result=original.apply(this,args);releaseGate=true;pollModal();return result;
    }
    releaseGate=true;pollModal();return;
   }
   if(releaseGate){
    const pads=typeof navigator!=='undefined'&&navigator.getGamepads?.();
    const busy=pads&&[...pads].some(p=>p?.connected&&p.buttons?.some(b=>b.pressed||b.value>.5));
    if(busy)return;
    releaseGate=false;lastDirection=null;prevBack=false;prevConfirm=false;endPadSelect(false);
   }
   rerollHint=null;
   const result=original.apply(this,args);
   // Carry the actual button edge into a modal opened by this native poll.
   // Holding A to open Settings must not immediately activate its first control.
   const pads=typeof navigator!=='undefined'&&navigator.getGamepads?.();
   const current=pads&&[...pads].find(p=>p?.connected),map=G.PKMSVVPadOrb?.bindings?.()||{};
   const down=i=>!!current?.buttons?.[i]&&(current.buttons[i].pressed||current.buttons[i].value>.5);
   shortcutEdges(down,map);
   prevConfirm=down(Number.isInteger(map.confirm)?map.confirm:0);
   prevBack=down(Number.isInteger(map.back)?map.back:1);
   return result;
  };
  wrapped._pkmsvvModalQA=true;
  pad.poll=wrapped;return true;
 }
 // Window capture runs before legacy document handlers that otherwise steal
 // Escape and focus the hidden story-name input behind the Region overlay.
 (typeof window!=='undefined'?window:document).addEventListener('keydown',onKey,true);
 document.addEventListener('click',rememberRepeat,true);
 document.addEventListener('focusin',e=>{
  const root=active();
  if(root&&!root.contains(e.target))queue();
 },true);
 // Watch relevant modal mutations only. Native battle HUD/particles may
 // mutate the DOM thousands of times without showing any modal. Those
 // changes must NOT trigger a full query/layout scan in the next RAF.
 // Only modal OPEN/CLOSE/visibility changes invalidate the cache.
 // Native level-up cards continuously update their internal DOM during
 // selection. Treating *every descendant mutation* as a new modal caused
 // per-frame full CSS/layout scans and could lock the game at level-up.
 const modalChange=r=>{
  const target=r.target;
  if(r.type==='attributes'){
   // Changes to controls INSIDE an already-open popup are not visibility
   // changes. The controller reads its controls live on each real input.
   return !!target?.matches?.(OVERLAYS);
  }
  for(const node of [...(r.addedNodes||[]),...(r.removedNodes||[])]){
   if(node.nodeType!==1)continue;
   if(node.matches?.(OVERLAYS)||node.querySelector?.(OVERLAYS))return true;
  }
  return false;
 };
 if(typeof MutationObserver==='function')new MutationObserver(records=>{
  for(const r of records)if(r.type==='attributes'){
   const el=r.target;
   if(el?.matches?.(repeatRoots)&&!visible(el))repeatMemory.delete(el);
   if((el?.id==='pull-close'||el?.id==='pkmsvv-mega-gacha-pull'||el?.classList?.contains('pkmsvv-mega-spin-close'))&&['hidden','class','disabled','data-pkmsvv-repeat-busy'].includes(r.attributeName))queue();
  }
  if(records.some(modalChange))invalidate();
 }).observe(document.body,{childList:true,subtree:true,attributes:true,
  attributeFilter:['hidden','class','style','aria-hidden','disabled','data-pkmsvv-repeat-busy']});
 // Also install when the base gamepad initializes later than the QA scripts.
 installLevelPages();
 if(!installPad()){
  let tries=0;
  const retry=()=>{if(installPad()||++tries>120)return;requestAnimationFrame(retry);};
  requestAnimationFrame(retry);
 }
 document.addEventListener('DOMContentLoaded',()=>{installLevelPages();queue();},{once:true});queue();
 G.PKMSVVModalNavQA={active,controls,setFocus,first,move,close,itemSkip,
  installPad,installFocusGuard,installLevelPages,levelPage,onKey,pollModal,invalidate,
  setCacheEnabled(on){cacheEnabled=on!==false;dirty=true;return cacheEnabled;},
  get scanCount(){return scanCount;}};
})();
