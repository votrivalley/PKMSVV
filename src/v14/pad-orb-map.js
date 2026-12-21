/* PKMSVV v1.5 unified controls: independent keyboard/controller tabs.
   Only mappings implemented by G.Input and G.Pad are editable. */
G.PKMSVVPadOrb=(()=>{
 const KEY='pkmsvvPadMap';
 const DEFAULT=Object.freeze({dash:2,use:3,mega:4,pause:9,confirm:0,back:1,speed:5,leaderboard:11,reroll:6,boxUse:7});
 // 8 (View/Share) is reserved as emergency back; D-pad/sticks remain navigation.
 const BUTTONS=[0,1,2,3,4,5,6,7,9,10,11];
 const NAMES={0:'A / ×',1:'B / ○',2:'X / □',3:'Y / △',4:'LB / L1',5:'RB / R1',6:'LT / L2',7:'RT / R2',9:'Start / Options',10:'L3',11:'R3'};
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n&&G.I18n.lang==='en'?en:vi));
 const KB_IDS=['up','down','left','right','dash','orb','mega','pause','card1','card2','card3','speed','leaderboard'];
 const PAD_IDS=['dash','use','mega','pause','confirm','back','speed','leaderboard','reroll','boxUse'];
 // Modal actions can share gameplay buttons, but never a command in the same popup.
 const rerollButtons=BUTTONS.filter(i=>![0,1,2,3,5].includes(i));
 const boxButtons=BUTTONS.filter(i=>i!==4&&i!==5);
 const choices=k=>k==='reroll'?rerollButtons:k==='boxUse'?boxButtons:BUTTONS;
 const keyboardDefaults=()=>Object.assign({},G.Input.DEFAULT_KEYS,{orb:'digit4',mega:'digit5',reroll:'keyr',speed:'keyg',leaderboard:'keyl'});
 const keyboardBindings=()=>{
  const b=Object.assign({},keyboardDefaults(),G.Settings.get('keys')||{});
  // Migrate only the former default pair, preserving unrelated custom keys.
  const saved=G.Settings.get('keys')||{};
  if(saved.orb==='digit5'&&(saved.mega===undefined||saved.mega==='digit4')){b.orb='digit4';b.mega='digit5';}
  return b;
 };
 const merged=o=>Object.assign({},DEFAULT,o||{});
 // Only show actionable gameplay/menu controls; Orb uses Y and never cycles.
 function valid(o){
  if(!o||typeof o!=='object')return false;
  const b=merged(o);
  if(['speed','leaderboard','boxUse'].some(k=>!(k in o))){
   const migrated=migrate(o);
   for(const id of PAD_IDS)if(!(id in o))b[id]=migrated[id];
  }
  if(!PAD_IDS.every(k=>Number.isInteger(b[k])&&choices(k).includes(b[k])))return false;
  return [
   ['dash','use','mega','pause','speed','leaderboard'],
   ['confirm','back','pause','speed','leaderboard'],
   ['confirm','back','boxUse']
  ].every(group=>new Set(group.map(k=>b[k])).size===group.length);
 }
 function migrate(stored){
  // Preserve gameplay bindings when adding modal shortcuts.
  const migrated=merged(stored);
  const occupied=new Set(['dash','use','mega','pause','confirm','back'].map(k=>migrated[k]));
  for(const id of ['speed','leaderboard']){
   const previous=stored[id],preferred=Number.isInteger(previous)?previous:DEFAULT[id];
   migrated[id]=BUTTONS.includes(preferred)&&!occupied.has(preferred)?
    preferred:(BUTTONS.find(button=>!occupied.has(button))??DEFAULT[id]);
   occupied.add(migrated[id]);
  }
  if(!choices('reroll').includes(migrated.reroll))migrated.reroll=DEFAULT.reroll;
  const available=choices('boxUse').filter(i=>i!==migrated.confirm&&i!==migrated.back);
  if(!available.includes(migrated.boxUse))migrated.boxUse=available.includes(DEFAULT.boxUse)?DEFAULT.boxUse:available[0];
  return migrated;
 }
 function bindings(){
  const stored=G.Settings.get(KEY);
  if(!stored||typeof stored!=='object')return {...DEFAULT};
  const migrated=migrate(stored);
  return valid(migrated)?migrated:{...DEFAULT};
 }
 function describe(key){return NAMES[bindings()[key]]||'?';}
 const actionName=(k,keyboard)=>({
  up:tr('Đi lên','Move up'),down:tr('Đi xuống','Move down'),
  left:tr('Sang trái','Move left'),right:tr('Sang phải','Move right'),
  dash:tr('Kỹ năng chủ động','Active skill'),
  orb:tr('Dùng Orb','Use Orb'),use:tr('Dùng Orb','Use Orb'),
  mega:tr('Tiến hóa Mega','Mega Evolution'),
  pause:tr('Tạm dừng','Pause'),speed:tr('Tốc độ ×1/×1,5 (Solo/AI)','Toggle ×1/×1.5 speed (Solo/AI)'),leaderboard:tr('Bật/tắt bảng hạng Co-op','Show/hide Co-op ranking'),card1:tr('Thẻ skill 1','Skill card 1'),
  card2:tr('Thẻ skill 2','Skill card 2'),card3:tr('Thẻ skill 3','Skill card 3'),
  reroll:tr('Đổi lựa chọn khi lên cấp','Reroll level-up choices'),
  boxUse:tr('Chọn nhanh Pokémon (Thông tin)','Use Pokémon (Details)'),
  confirm:tr('Chọn / xác nhận','Select / confirm'),back:tr('Quay lại','Back')
 })[k]||k;
 const printable=k=>({space:'Space',escape:'Esc',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→'}[k]||k.replace(/^key/,'').replace(/^digit/,'').replace(/^numpad/,'Num '));
 const rootId='pkmsvv-control-map';
 let selected='keyboard';
 function mount(box){
  const old=box.querySelector('#'+rootId);if(old)old.remove();
  // Remove older split panels if a future build still inserts them.
  box.querySelector('#pkmsvv-bindings')?.remove();
  box.querySelector('#pkmsvv-pad-orb-map')?.remove();
  // Remove upstream's obsolete controller/keyboard help tables, which
  // describe switching skills that SVV now auto-casts. Retain live settings
  // rows and their listeners (rumble, controller enable, touch layout).
  const shared=[...box.children].filter(el=>el.classList?.contains('set-row')||el.classList?.contains('chips'));
  const root=document.createElement('section');
  root.id=rootId;root.setAttribute('translate','no');
  box.replaceChildren(root,...shared);
  let keyDraft=keyboardBindings(),padDraft=bindings(),waiting=null;
  let listener=null;
  const removeListener=()=>{if(listener){document.removeEventListener('keydown',listener,true);listener=null;}};
  const keyValid=draft=>{
   const keys=KB_IDS.map(k=>draft[k]);
   return keys.every(v=>typeof v==='string'&&!!v)&&new Set(keys).size===keys.length;
  };
  function render(){
   waiting=null;root.removeAttribute('data-pkmsvv-key-capture');removeListener();
   const active=selected;
   root.innerHTML='<h3 class="set-h">'+tr('Gán nút','Button mapping')+'</h3>'+
    '<div class="row pkmsvv-control-tabs" role="tablist">'+
    '<button class="btn small '+(active==='keyboard'?'gold':'')+'" role="tab" aria-selected="'+(active==='keyboard')+'" data-control-tab="keyboard">'+tr('Bàn phím','Keyboard')+'</button>'+
    '<button class="btn small '+(active==='pad'?'gold':'')+'" role="tab" aria-selected="'+(active==='pad')+'" data-control-tab="pad">'+tr('Tay cầm','Controller')+'</button></div>'+
    (active==='keyboard'?
      '<p class="sub">'+tr('Chọn dòng để gán phím. Mặc định G = tốc độ ×1/×1,5 (khi cho phép), L = bật/tắt TOP Co-op. Nhấn Lưu sau khi gán.','Choose an action to remap. Default G = speed ×1/×1.5 (where allowed), L = Co-op TOP on/off. Press Save afterward.')+'</p>'+
      KB_IDS.map(k=>'<div class="set-row pkmsvv-control-row"><span>'+actionName(k,true)+'</span><button type="button" class="btn small" data-key-action="'+k+'">'+printable(keyDraft[k])+'</button></div>').join(''):
      '<p class="sub">'+tr('Chọn nút cho từng thao tác rồi nhấn Lưu. Các màn hình khác nhau có thể dùng chung nút. Mặc định RB/R1 = tốc độ, R3 = bảng hạng Co-op. Analog trái/D-pad di chuyển, analog phải ngắm/cuộn.','Choose buttons and press Save. Different screens can share a button. Defaults: RB/R1 for speed; R3 for Co-op TOP. Left stick/D-pad moves, right stick aims/scrolls.')+'</p>'+
      PAD_IDS.map(k=>'<label class="set-row pkmsvv-control-row"><span>'+actionName(k,false)+'</span><select class="btn small" data-padorb="'+k+'">'+
       choices(k).map(i=>'<option value="'+i+'"'+(padDraft[k]===i?' selected':'')+'>'+NAMES[i]+'</option>').join('')+'</select></label>').join(''))+
    '<p id="pkmsvv-control-message" class="note" role="status"></p>'+
    '<div class="row wrap pkmsvv-control-actions">'+
    '<button type="button" class="btn gold small" id="pkmsvv-control-save">'+tr('Lưu','Save')+'</button>'+
    '<button type="button" class="btn small" id="pkmsvv-control-cancel">'+tr('Hủy','Cancel')+'</button>'+
    '<button type="button" class="btn ghost small" id="pkmsvv-control-reset">'+tr('Mặc định','Defaults')+'</button></div>';
   root.querySelectorAll('[data-control-tab]').forEach(el=>el.onclick=()=>{selected=el.dataset.controlTab;render();});
   const message=msg=>{root.querySelector('#pkmsvv-control-message').textContent=msg;};
   if(active==='keyboard'){
    root.querySelectorAll('[data-key-action]').forEach(el=>el.onclick=()=>{
     waiting=el.dataset.keyAction;root.setAttribute('data-pkmsvv-key-capture','1');
     root.querySelectorAll('[data-key-action]').forEach(b=>{b.classList.toggle('gold',b.dataset.keyAction===waiting);b.textContent=b.dataset.keyAction===waiting?tr('Nhấn phím…','Press a key…'):printable(keyDraft[b.dataset.keyAction]);});
    });
    listener=e=>{
     if(!waiting||!root.isConnected||!G.SettingsUI.isOpen)return;
     e.preventDefault();e.stopImmediatePropagation();
     const code=(e.code||'').toLowerCase();
     if(code==='escape'){waiting=null;render();return;}
     if(e.ctrlKey||e.altKey||e.metaKey||/^(shift|control|alt|meta|os|f[1-9]|f1[0-9]|f2[0-4])/.test(code)||!code)return;
     const conflict=KB_IDS.find(k=>k!==waiting&&keyDraft[k]===code);
     if(conflict){const target=waiting;waiting=null;render();root.querySelector('#pkmsvv-control-message').textContent=tr('Phím này đang dùng cho ','Key already used for ')+actionName(conflict,true)+'.';return;}
     keyDraft[waiting]=code;waiting=null;render();
    };
    document.addEventListener('keydown',listener,true);
   }else{
    root.querySelectorAll('[data-padorb]').forEach(el=>el.onchange=()=>{padDraft[el.dataset.padorb]=Number(el.value);});
   }
   root.querySelector('#pkmsvv-control-save').onclick=()=>{
    if(active==='keyboard'){
     if(!keyValid(keyDraft)){message(tr('Mỗi hành động cần một phím riêng.','Each action needs its own key.'));return;}
     G.Settings.set('keys',{...keyDraft});
    }else{
     if(!valid(padDraft)){message(tr('Các nút trùng nhau trong cùng chế độ. Hãy chọn lại.','Buttons conflict within a mode. Choose different buttons.'));return;}
     G.Settings.set(KEY,{...padDraft});
    }
    G.UI.toast(tr('Đã lưu nút điều khiển','Controls saved'));render();
   };
   root.querySelector('#pkmsvv-control-cancel').onclick=()=>{
    if(active==='keyboard')keyDraft=keyboardBindings();else padDraft=bindings();
    render();
   };
   root.querySelector('#pkmsvv-control-reset').onclick=()=>{
    if(active==='keyboard')keyDraft=keyboardDefaults();else padDraft={...DEFAULT};
    render();
   };
  }
  root.pkmsvvCancelKeyCapture=()=>{if(!waiting)return false;render();return true;};
  // Observe only removal, to avoid accumulating listeners after Settings redraw.
  const parent=box;
  const observer=new MutationObserver(()=>{
   if(!root.isConnected){removeListener();observer.disconnect();}
  });
  observer.observe(parent,{childList:true});
  render();
 }
 return {KEY,DEFAULT,BUTTONS,KB_IDS,PAD_IDS,valid,bindings,describe,keyboardDefaults,keyboardBindings,mount};
})();
