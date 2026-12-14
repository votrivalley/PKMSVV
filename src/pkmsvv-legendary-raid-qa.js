/* Postgame Raid/Hunter hub, QA only. Verified species/variant eligibility.
 * Mewtwo/Rayquaza solo have practice and isolated rewarded QA routes. */
(function(){
 'use strict';
 const PILOT=Object.freeze([150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008]),ACTIONS=Object.freeze(['Idle','Walk','Attack','Charge','Shoot','Hurt','Faint']);
 function sheets(meta,shiny=false){
  return !!meta&&(!shiny||meta.sh===1||meta.sh===true)&&ACTIONS.every(a=>!!meta.a?.[a]&&(!shiny||!meta.sm?.includes(a)));
 }
 function plan(dex,progress,meta,assets){
  if(!PILOT.includes(dex)||progress==='locked-story'||progress==='unavailable')return null;
  const normal=sheets(meta)&&assets?.normal===true,shiny=sheets(meta,true)&&assets?.shiny===true;
  return {dex,progress,normal,shiny,hunt:normal&&shiny&&(progress==='hunt'||progress==='collected'),collected:progress==='collected'};
 }
 // Stage one: pure encounter resolver. Caller must invoke it exactly once
 // at authoritative match start; not during lobby render or reward retry.
 // Both variants are verified independently; never roll an unavailable Shiny.
 const ENCOUNTER_SHINY_RATE=.05;
 function pickEncounter(catalog,random,rate=ENCOUNTER_SHINY_RATE,pity=[]){
  if(!Array.isArray(catalog)||typeof random!=='function'||!Number.isFinite(rate)||rate<0||rate>1)throw Error('Invalid Raid encounter configuration');
  if(!Array.isArray(pity)||new Set(pity).size!==pity.length||pity.some(d=>!PILOT.includes(d)))throw Error('Invalid Raid pity configuration');
  const seen=new Set(),pool=[];
  for(const c of catalog){
   if(!c||!PILOT.includes(c.dex)||seen.has(c.dex)||typeof c.normal!=='boolean'||typeof c.shiny!=='boolean')throw Error('Invalid Raid encounter catalog');
   seen.add(c.dex);if(c.normal)pool.push(c);
  }
  if(!pool.length)return null;
  const roll=()=>{const v=random();if(!Number.isFinite(v)||v<0||v>=1)throw Error('Invalid Raid encounter roll');return v;};
  const c=pool[Math.floor(roll()*pool.length)],chance=roll(),shiny=c.shiny&&(chance<rate||pity.includes(c.dex));
  return Object.freeze({dex:c.dex,variant:shiny?'shiny':'normal'});
 }
 // Decode through a shared bounded queue. Electron can reject image
 // decoding under the burst of all boss sheets plus AI/menu requests.
 // A transient failure must not invalidate a whole species; a permanent
 // failure must NEVER enable a missing variant or bypass metadata checks.
 function createSpriteVerifier(decode,report=()=>{},limit=4,attempts=3){
  const pending=new Map(),queue=[];let active=0;
  function drain(){
   while(active<limit&&queue.length){
    const {url,resolve}=queue.shift();active++;
    (async()=>{
     let failure;
     for(let attempt=0;attempt<attempts;attempt++){
      try{if(await decode(url,attempt)===true)return true;throw Error('Image has no decoded pixels');}
      catch(err){failure=err;}
     }
     try{report(url,failure);}catch(_){}
     return false;
    })().then(ok=>{pending.delete(url);active--;resolve(ok);drain();});
   }
  }
  return url=>{
   if(pending.has(url))return pending.get(url);
   let done;const task=new Promise(resolve=>{done=resolve;});
   pending.set(url,task);queue.push({url,resolve:done});drain();return task;
  };
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={PILOT,ACTIONS,sheets,plan,pickEncounter,ENCOUNTER_SHINY_RATE,createSpriteVerifier};
 if(typeof document==='undefined'||typeof G==='undefined'||!G.PKMSVVStory?.legendaryRaidProgress)return;
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 const rootId='pkmsvv-legendary-raid-hub',entryId='pkmsvv-legendary-raid-entry';
 const verified=new Map();
 const verifySprite=createSpriteVerifier(async(url,attempt)=>{
  const image=new Image();
  // Retry on a new request rather than reusing a failed decode entry.
  if(attempt)await new Promise(resolve=>setTimeout(resolve,80*attempt));
  image.src=url+(attempt?'?pkmsvvRaidRetry='+attempt:'');
  await image.decode();
  return image.naturalWidth>0&&image.naturalHeight>0;
 },(url,err)=>console.warn('[Raid sprite verification failed]',url,String(err?.message||err)));
 let root=null,selected=150,variant='normal',serial=0,party=false,verifying=false;
 let lobbyView=false,lobbyBusy=false,lobbyCode='',lobbyError='',lobbyFocus='',viewKind='qa',lobbyRole='join';
 const menu=()=>G.Game?.state==='ui'&&G.UI?.isOpen?.('scr-menu')===true;
 const unlocked=()=>!G.DB?.guest&&G.PKMSVVStory.endgameUnlocked();
 function catalog(){
  if(!unlocked())return [];
  return PILOT.map(d=>plan(d,G.PKMSVVStory.legendaryRaidProgress(d),G.SPRITE_META?.[d],verified.get(d))).filter(Boolean);
 }
 async function verify(dex){
  if(!PILOT.includes(dex))return null;
  const meta=G.SPRITE_META?.[dex];
  const check=async shiny=>{
   if(!sheets(meta,shiny))return false;
   const results=await Promise.all(ACTIONS.map(a=>verifySprite('assets/pokemon/'+dex+'/'+(shiny?'s/':'')+a+'.png')));
   return results.every(Boolean);
  };
  const [normal,shiny]=await Promise.all([check(false),check(true)]);
  const result=Object.freeze({normal,shiny});verified.set(dex,result);return result;
 }
 function button(label,fn,cls='btn small'){
  const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.setAttribute('translate','no');b.onclick=fn;return b;
 }
 function close(){
  serial++;verifying=false;
  lobbyView=false;lobbyError='';lobbyFocus='';viewKind='qa';
  if(root){root.remove();root=null;G.PKMSVVModalNavQA?.invalidate?.();}
  document.getElementById(entryId)?.focus?.({preventScroll:true});
 }
 const directRaid=()=>G.PKMSVVRaidSocketQA?.direct===true?G.PKMSVVRaidSocketQA:null;
 const validLobbyCode=(value,direct)=> (direct?/^[1-9]\d{5}$/:/^[A-Za-z0-9_-]{16}$/).test(String(value).trim());
 function refreshDirectCode(section,room){
  const bus=directRaid(),share=section.querySelector('[data-raid-lobby-control="share"]');
  if(!bus||!share)return;
  const code=bus.code||'';
  share.value=code;
  share.placeholder=tr('Mã hết hạn hoặc đang cấp mã…','Code expired or being issued…');
  const copy=section.querySelector('[data-raid-direct-copy]'),renew=section.querySelector('[data-raid-direct-renew]'),qr=section.querySelector('[data-raid-direct-qr]');
  if(copy)copy.disabled=lobbyBusy||!code;
  if(renew){renew.hidden=!!code||!room.open;renew.disabled=lobbyBusy;}
  if(qr&&qr.dataset.code!==code){
   qr.replaceChildren();qr.dataset.code=code;
   if(code&&window.PKMSVVQR?.create){
    const modules=window.PKMSVVQR.create(code,{errorCorrectionLevel:'M'}).modules,n=modules.size;
    const c=document.createElement('canvas');c.width=c.height=(n+8)*4;c.style.maxWidth='100%';c.setAttribute('aria-label',tr('QR mã phòng Raid','Raid room code QR'));
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#000';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(modules.get(y,x))ctx.fillRect((x+4)*4,(y+4)*4,4,4);
    qr.append(c);
   }
  }
 }
 function refreshRaidApprovals(section,room){
  const bus=directRaid(),prior=section.querySelector('[data-raid-approval-list]');
  if(bus?.protocol!==3||room.host!==room.uid||!room.open||!bus.pendingRequests.length){prior?.remove();return;}
  const ids=bus.pendingRequests,signature=ids.join(',');
  if(prior?.dataset.requests===signature){for(const b of prior.querySelectorAll('button'))b.disabled=lobbyBusy;return;}
  const group=document.createElement('section');group.dataset.raidApprovalList='1';group.dataset.requests=signature;
  group.setAttribute('aria-label',tr('Yêu cầu tham gia Raid','Raid join requests'));group.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:100%';
  const note=document.createElement('strong');note.textContent=tr('Có người muốn tham gia. Chỉ chấp nhận người bạn đang mời.','Someone wants to join. Accept only the person you invited.');group.append(note);
  for(const [i,id] of ids.entries()){
   const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:4px';
   const label=document.createElement('span');label.textContent=tr('Yêu cầu ','Request ')+(i+1);row.append(label);
   const accept=button(tr('Chấp nhận','Accept'),()=>{accept.disabled=true;deny.disabled=true;void Promise.resolve(bus.approve(id)).catch(()=>{});});
   const deny=button(tr('Từ chối','Reject'),()=>{accept.disabled=true;deny.disabled=true;bus.reject(id);});
   accept.dataset.raidApprove=id;deny.dataset.raidReject=id;
   accept.setAttribute('aria-label',tr('Chấp nhận yêu cầu ','Accept request ')+(i+1));deny.setAttribute('aria-label',tr('Từ chối yêu cầu ','Reject request ')+(i+1));
   accept.disabled=deny.disabled=lobbyBusy;row.append(accept,deny);group.append(row);
  }
  if(prior)prior.replaceWith(group);else section.insertBefore(group,section.querySelector('.pkmsvv-raid-tabs'));
 }
 function refreshRaidJoinStatus(section){
  const bus=directRaid(),status=section?.querySelector('[data-raid-join-phase]'),cancel=section?.querySelector('[data-raid-join-cancel]');
  if(!status||!cancel||bus?.protocol!==3)return;
  const phase=bus.joinPhase;
  status.textContent=phase==='approval'?tr('Chờ chủ phòng chấp nhận…','Waiting for host approval…'):phase==='direct'?tr('Đang ghép nối trực tiếp…','Establishing direct connection…'):phase==='connecting'?tr('Đang kết nối…','Connecting…'):'';
  cancel.hidden=!phase;
 }
 const pickKey=m=>[m.dex,m.formId||0,Number(!!m.shiny)].join(':');
 const pickName=m=>(m.formId?G.PKMSVV_REGIONAL_FORMS_QA?.forms.find(f=>f.id===m.formId)?.mon.name:G.DEX_BY[m.dex]?.name)||'#'+m.dex;
 async function lobbyAction(action){
  if(lobbyBusy)return;
  lobbyBusy=true;lobbyError='';render();
  try{await action();}
  catch(err){lobbyError=err.message;}
  finally{lobbyBusy=false;if(lobbyView)render();}
 }
 // Remote ready/join/leave updates must not replace a focused native
 // select or interrupt its in-progress gamepad selection.
 function syncLobbyRoom(section,room){
  if(room.random){refreshDirectCode(section,room);refreshRaidApprovals(section,room);}
  const title=section.querySelector('[data-raid-lobby-title]');
  const list=section.querySelector('[data-raid-lobby-members]');
  if(title)title.textContent=(room.random?tr('Boss ngẫu nhiên','Random boss'):G.DEX_BY[room.raid.dex].name+(room.raid.variant==='shiny'?' · Shiny':''))+' · '+room.members.length+'/4';
  const signature=JSON.stringify(room.members.map(m=>[m.uid,m.name,m.formId,m.dex,m.shiny,m.ready]));
  if(list&&list.dataset.roster!==signature){
   const rows=room.members.map((m,i)=>{
    const row=document.createElement('div');row.className='lob-card';row.dataset.raidMember=m.uid;row.style.setProperty('--pc',G.Coop?.COLORS?.[i]||'#5fc8ff');
    row.append(G.UI.spriteCanvas(m.formId||m.dex,120,96,{scale:2,lively:true,shiny:!!m.shiny}));
    const name=document.createElement('b');name.textContent=m.name||(m.uid===room.host?tr('Chủ phòng','Host'):tr('Người chơi ','Player ')+(i+1));
    const mon=document.createElement('small');mon.textContent=pickName(m)+(m.shiny?' ✨':'');
    const state=document.createElement('span');state.className='conn'+(m.ready?'':' wait');state.textContent=(m.uid===room.uid?tr('Bạn · ','You · '):'')+(m.ready?tr('Sẵn sàng','Ready'):tr('Đang chọn','Choosing'));
    row.append(name,mon,state);return row;
   });
   while(rows.length<4){const empty=document.createElement('div');empty.className='lob-card empty';empty.textContent=tr('Trống','Empty');rows.push(empty);}
   list.replaceChildren(...rows);list.dataset.roster=signature;
  }
  const self=room.members.find(m=>m.uid===room.uid);
  const picker=section.querySelector('[data-raid-lobby-control="pick"]');
  if(picker&&self&&!picker.hasAttribute('data-pkmsvv-pad-edit')){
   const key=pickKey(self);
   if(picker.value!==key&&Array.from(picker.options).some(o=>o.value===key))picker.value=key;
  }
  const ready=section.querySelector('[data-raid-lobby-control="ready"]');
  if(ready){
   ready.textContent=self?.ready?tr('Hủy sẵn sàng','Cancel ready'):tr('Sẵn sàng','Ready');
   ready.disabled=lobbyBusy||!self||!picker?.value;
  }
  const start=section.querySelector('[data-raid-lobby-control="start"]');
  if(start)start.disabled=lobbyBusy||room.host!==room.uid||room.members.length<2||room.members.some(p=>!p.ready);
 }
 function renderLobby(panel,lan,combat,back,heading){
  const room=lan.lobby();
  const random=viewKind==='lobby',direct=random&&!!directRaid();
  heading.textContent=random?tr('Phòng nhiều người chơi','Multiplayer lobby'):tr('Sảnh Raid LAN · QA','Raid LAN lobby · QA');
  back.textContent=tr('Quay lại','Back');back.disabled=lobbyBusy;
  back.onclick=random?()=>void returnToCoop():()=>{lobbyView=false;lobbyError='';render();};
  const section=document.createElement('div');section.className='pkmsvv-raid-lobby';panel.append(section);
  const actions=document.createElement('div');actions.className='pkmsvv-raid-tabs';section.append(actions);
  function action(key,label,fn,disabled=false){
   const b=button(label,()=>void lobbyAction(fn));b.dataset.raidLobbyControl=key;b.disabled=verifying||lobbyBusy||disabled;actions.append(b);return b;
  }
  function field(el,label,key){
   const wrap=document.createElement('label');el.dataset.raidLobbyControl=key;el.disabled=verifying||lobbyBusy;el.setAttribute('aria-label',label);
   wrap.append(label,el);section.insertBefore(wrap,actions);
  }
  if(!room){
   const label=document.createElement('p');
   label.textContent=random?tr('Boss sẽ xuất hiện ngẫu nhiên khi bắt đầu trận.','The boss is revealed when the match begins.'):G.DEX_BY[selected].name+' · '+(variant==='shiny'?'Shiny':tr('Raid thường','Normal Raid'));
   section.prepend(label);
   const code=document.createElement('input');code.type='text';code.maxLength=direct?6:16;code.autocomplete='off';code.spellcheck=false;code.value=lobbyCode;
   if(direct){code.inputMode='numeric';code.pattern='[0-9]{6}';code.placeholder='123456';}
   const submit=()=>lan.join(lobbyCode.trim(),random&&!!G.PKMSVVRegionalSelectionQA?.current(),true,random);
   code.oninput=()=>{lobbyCode=code.value;join.disabled=verifying||lobbyBusy||!validLobbyCode(lobbyCode,direct);};
   code.onkeydown=e=>{if(e.key==='Enter'&&!join.disabled){e.preventDefault();join.click();}};
   field(code,direct?tr('Nhập mã phòng 6 số','Enter 6-digit room code'):tr('Mã phòng','Room code'),'code');
   if(!random||lobbyRole==='host')action('create',tr('Tạo phòng','Create room'),()=>random?lan.createRandom():lan.create(selected,variant,true,false,true),random?false:!combat?.canStart(selected,variant,false,false));
   const join=action('join',tr('Vào phòng','Join room'),submit,!validLobbyCode(lobbyCode,direct));
   if(direct&&directRaid().protocol===3){
    const status=document.createElement('p');status.dataset.raidJoinPhase='1';status.setAttribute('role','status');section.append(status);
    const cancel=button(tr('Hủy yêu cầu','Cancel request'),()=>directRaid()?.cancelJoin());cancel.dataset.raidJoinCancel='1';section.append(cancel);
    refreshRaidJoinStatus(section);
   }
   // Normal PC has its own Host. A guest can still reach a friend's Host,
   // rather than trying that room code on its own empty local server.
   if(random&&!direct&&lobbyRole==='join'&&!verifying&&!lobbyBusy&&window.PKMSVVCoop?.mountRaidHostJoin){
    const other=document.createElement('details');other.className='pkmsvv-coop-advanced';other.dataset.raidOtherHost='1';
    const summary=document.createElement('summary');summary.textContent=tr('Kết nối Host khác','Connect to another Host');other.append(summary);
    window.PKMSVVCoop.mountRaidHostJoin(other);section.append(other);
   }
  }else{
   section.dataset.raidRoom=room.id;
   section.dataset.raidOpen=room.open?'1':'0';
   const title=document.createElement('p');title.dataset.raidLobbyTitle='1';section.prepend(title);
   if(!direct||room.host===room.uid){
    const code=document.createElement('input');code.type='text';code.value=direct?(directRaid().code||''):room.id;code.readOnly=true;
    field(code,direct?tr('Mã phòng 6 số','6-digit room code'):tr('Mã phòng để chia sẻ','Room code to share'),'share');
    if(direct){
     code.style.cssText='font-size:24px;text-align:center;font-weight:bold;letter-spacing:.18em';
     const copy=button(tr('Sao chép mã','Copy code'),async()=>{
      const value=directRaid().code;if(!value)return;
      try{await navigator.clipboard.writeText(value);}
      catch(_){code.focus();code.select();try{document.execCommand('copy');}catch(_e){}}
     });copy.dataset.raidDirectCopy='1';actions.append(copy);
     const renew=action('renew',tr('Tạo mã mới','Get new code'),()=>directRaid().renew());renew.dataset.raidDirectRenew='1';renew.hidden=!!directRaid().code;
     const more=document.createElement('details'),summary=document.createElement('summary'),qr=document.createElement('div');
     summary.textContent=tr('Nâng cao · QR mã phòng','Advanced · Room code QR');qr.dataset.raidDirectQr='1';
     more.append(summary,qr);section.insertBefore(more,actions);
    }
   }else{
    const connected=document.createElement('p');connected.textContent=tr('Đã vào phòng Raid','Joined Raid room');section.insertBefore(connected,actions);
   }
   if(random&&!direct){
    const invite=new URL('/game/',location.origin);invite.search=new URLSearchParams({pkmsvvRole:'join',pkmsvvMode:'raid',pkmsvvCode:room.id}).toString();
    const link=document.createElement('input');link.type='text';link.readOnly=true;
    const local=['127.0.0.1','localhost'].includes(location.hostname);
    link.value=local?'':invite.href;field(link,tr('Link mời cùng Wi-Fi','Wi-Fi invitation link'),'invite');
    // A loopback invite opens the guest's own server, not the host's.
    if(local){
     link.placeholder=tr('Đang lấy địa chỉ LAN…','Getting LAN address…');link.disabled=true;
     fetch('/lan/info',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(info=>{
      const ip=(Array.isArray(info.addresses)?info.addresses:[]).find(s=>typeof s==='string'&&/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(s)&&s.split('.').length===4&&s.split('.').every(n=>/^\d{1,3}$/.test(n)&&+n<=255));
      if(!ip||!Number.isInteger(info.port)||info.port<1024||info.port>65535)throw Error();
      if(!link.isConnected)return;invite.hostname=ip;invite.port=String(info.port);link.value=invite.href;link.disabled=verifying||lobbyBusy;
     }).catch(()=>{if(link.isConnected)link.placeholder=tr('Chưa có IP LAN; kiểm tra Wi-Fi','No LAN IP; check Wi-Fi');});
    }
   }
   const list=document.createElement('div');list.className='lobby-members';list.dataset.raidLobbyMembers='1';section.insertBefore(list,actions);
   const self=room.members.find(m=>m.uid===room.uid);
   if(room.open&&self){
    const picks=lan.choices(),picker=document.createElement('select');
    for(const pick of picks)picker.add(new Option(pick.name+(pick.shiny?' ✨ Shiny':''),pickKey(pick)));
    const choice=()=>picks.find(p=>pickKey(p)===picker.value);
    picker.value=pickKey(self);
    if(picker.selectedIndex<0)picker.selectedIndex=0;
    field(picker,tr('Pokémon ra trận','Pokémon to bring'),'pick');
    picker.onchange=()=>{
     const picked=choice();
     if(picked)void lobbyAction(()=>lan.setReady(picked,false));
    };
    action('ready',self.ready?tr('Hủy sẵn sàng','Cancel ready'):tr('Sẵn sàng','Ready'),()=>{
     const latest=lan.lobby(),member=latest?.members.find(m=>m.uid===latest.uid);
     if(!member||!choice())throw Error(tr('Lựa chọn Raid không còn hợp lệ.','Raid selection is no longer valid.'));
     return lan.setReady(choice(),!member.ready);
    },!choice());
    if(room.host===room.uid)action('start',tr('Bắt đầu Raid','Start Raid'),()=>lan.lock(),room.members.length<2||room.members.some(p=>!p.ready));
   }
   if(random){const b=button(tr('Rời phòng','Leave room'),()=>void returnToCoop());b.dataset.raidLobbyControl='leave';b.disabled=lobbyBusy;actions.append(b);}else action('leave',tr('Rời phòng','Leave room'),()=>lan.leave());
   syncLobbyRoom(section,room);
  }
  const status=document.createElement('p');status.setAttribute('role','status');status.dataset.raidLobbyStatus='1';
  status.textContent=lobbyError||(lobbyBusy?tr('Đang kết nối…','Connecting…'):lan.status().error||'');section.append(status);
 }
 function render(loading=verifying){
  if(!root)return;
  if(!menu()||!unlocked()){close();return;}
  const choices=catalog(),chosen=choices.find(c=>c.dex===selected)||choices[0];
  if(chosen){selected=chosen.dex;if(!chosen.hunt)variant='normal';}
  const focus=document.activeElement?.dataset.raidLobbyControl,focusedRetry=document.activeElement?.hasAttribute('data-raid-retry');
  const scroll=root.querySelector('.pkmsvv-raid-panel')?.scrollTop||0;
  const rosterScroll=root.querySelector('.pkmsvv-raid-roster')?.scrollTop||0;
  const variantFocus=document.activeElement?.dataset.raidVariant;
  if(focus)lobbyFocus=focus;
  root.dataset.raidVerifying=loading?'1':'0';root.dataset.raidView=viewKind;
  root.replaceChildren();
  const panel=document.createElement('section');panel.className='pkmsvv-raid-panel'+(['ai','lobby'].includes(viewKind)?' box wide':'');root.append(panel);
  const head=document.createElement('header'),h=document.createElement('h2'),back=button(tr('Đóng','Close'),close,'btn small ghost');
  h.textContent=viewKind==='result'?tr('Kết quả Raid','Raid results'):tr('Đấu Boss Huyền thoại','Legendary Raid');back.dataset.back='1';
  if(viewKind==='result'){back.textContent=tr('Về Co-op','Back to Co-op');back.onclick=()=>void returnToCoop();const result=G.PKMSVVLegendaryRaidCombatQA?.result?.();back.disabled=!!(result?.awaitingAward||result?.rewardPending);}head.append(h,back);panel.append(head);
  const lan=G.PKMSVVRaidLanQA,combat=G.PKMSVVLegendaryRaidCombatQA;
  if(viewKind==='ai'){
   h.textContent=tr('Phòng nhiều người chơi','Multiplayer lobby');
   back.textContent=tr('Rời phòng','Leave room');back.onclick=()=>void returnToCoop();
   const actions=document.createElement('div');actions.className='row';const menuButton=button('Menu',close,'btn small ghost');actions.append(menuButton,back);head.append(actions);
   renderAiLobby(panel);G.PKMSVVModalNavQA?.invalidate?.();
   (root.querySelector('[data-raid-ai-pick]')||back).focus({preventScroll:true});return;
  }
  if(lobbyView&&lan){
   renderLobby(panel,lan,combat,back,h);
   G.PKMSVVModalNavQA?.invalidate?.();
   (root.querySelector('[data-raid-lobby-control="'+(lobbyFocus||'code')+'"]:not([disabled])')||
    root.querySelector('[data-raid-lobby-control="pick"]:not([disabled])')||back).focus({preventScroll:true});
   return;
  }
  if(viewKind==='qa'){
  const intro=document.createElement('p');intro.textContent=tr('Endgame sau Chương 10 · Thắng Boss thường để mở Chiêu mộ; săn Boss Shiny để nhận trực tiếp Pokémon Shiny.','Postgame after Chapter 10 · Normal victories unlock Recruitment; Shiny victories award the Shiny Pokémon.');panel.append(intro);
  const cards=document.createElement('div');cards.className='pkmsvv-raid-roster';panel.append(cards);
  for(const c of choices){
   const b=button('',()=>{selected=c.dex;variant='normal';render();},'pkmsvv-raid-species');
   b.dataset.raidDex=String(c.dex);b.setAttribute('aria-pressed',String(c.dex===selected));
   const cv=document.createElement('canvas');cv.width=128;cv.height=104;
   if(c.normal)G.UI.sprite(cv,c.dex,{scale:2,lively:true,shiny:false});
   const name=document.createElement('strong');name.textContent=G.DEX_BY[c.dex].name;
   const status=document.createElement('small');status.textContent=c.progress==='normal'?tr('Chưa sở hữu','Not owned'):c.progress==='collected'?tr('Đã có Shiny','Shiny collected'):tr('Đã mở săn Shiny','Shiny hunt unlocked');
   b.append(cv,name,status);cards.append(b);
  }
  if(chosen){
   const detail=document.createElement('div');detail.className='pkmsvv-raid-detail';panel.append(detail);
   const view=document.createElement('canvas');view.width=180;view.height=144;view.dataset.raidPreview=variant;
   if(chosen.normal&&(variant==='normal'||chosen.hunt))G.UI.sprite(view,selected,{scale:2.5,lively:true,shiny:variant==='shiny'});
   const desc=document.createElement('div'),label=document.createElement('strong');label.textContent=G.DEX_BY[selected].name+(variant==='shiny'?' · Shiny':'');
   const tabs=document.createElement('div');tabs.className='pkmsvv-raid-tabs';
   const normal=button(tr('Raid thường','Normal Raid'),()=>{variant='normal';render();revealPreview();});
   normal.dataset.raidVariant='normal';normal.setAttribute('aria-pressed',String(variant==='normal'));normal.disabled=!chosen.normal;
   const shiny=button(tr('Săn Shiny','Shiny Hunter'),()=>{if(chosen.hunt){variant='shiny';render();revealPreview();}});
   shiny.dataset.raidVariant='shiny';shiny.setAttribute('aria-pressed',String(variant==='shiny'));shiny.disabled=!chosen.hunt;
   tabs.append(normal,shiny);const note=document.createElement('p');
   note.textContent=loading?tr('Đang xác minh tài nguyên...','Verifying sprites...'):!chosen.normal?tr('Thiếu tài nguyên chiến đấu.','Combat assets unavailable.'):chosen.progress==='normal'?tr('Thắng Raid thường để mở Pokédex và Chiêu mộ.','Win a Normal Raid to unlock the Pokédex and Recruitment.'):!chosen.shiny?tr('Chưa đủ sprite Shiny.','Shiny assets incomplete.'):chosen.collected?tr('Đã hoàn tất bộ sưu tập loài này.','This species collection is complete.'):tr('Đủ điều kiện săn Shiny.','Eligible for Shiny Hunter.');
   desc.append(label,tabs,note);
   let policy=null;
   try{policy=G.PKMSVVLegendaryRaidRewardsQA?.progress(G.DB.save,selected);}catch(_){
    note.textContent=tr('Dữ liệu Raid bị lỗi. Hãy dùng Save Guardian để khôi phục.','Invalid Raid history. Use Save Guardian to recover.');
   }
   if(policy&&chosen.hunt&&!policy.collected){
    const info=document.createElement('small');
    info.dataset.raidPityPreview='1';
    info.textContent=tr('Dự kiến: '+Math.round(policy.rate*100)+'% Shiny mỗi lần thắng, bảo đảm ở lần '+policy.guarantee+' · '+policy.clears+'/'+policy.guarantee+' (thông số QA).','Proposed: '+Math.round(policy.rate*100)+'% Shiny per win, guaranteed by clear '+policy.guarantee+' · '+policy.clears+'/'+policy.guarantee+' (QA balance).');
    desc.append(info);
   }
   const team=G.PKMSVVRaidPartyQA;
   if(!team?.available())party=false;
   const partyTabs=document.createElement('div');partyTabs.className='pkmsvv-raid-tabs';
   for(const [value,label] of [[false,tr('Solo','Solo')],[true,tr('Đội 4 · 3 AI','Team of 4 · 3 AI')]]){
    const b=button(label,()=>{party=value;render();});b.dataset.raidParty=value?'team':'solo';
    b.setAttribute('aria-pressed',String(party===value));b.disabled=value&&!team?.available();partyTabs.append(b);
   }
   desc.append(partyTabs);
   if(party){const line=document.createElement('small');line.textContent=tr('Venusaur · Charizard · Blastoise. Boss +60% HP. Bạn gục là thua.','Venusaur · Charizard · Blastoise. Boss +60% HP. Your defeat ends the run.');desc.append(line);}
   const practice=button(tr('Thử chiến đấu','Combat practice'),()=>{
    if(combat?.canStart(selected,variant,false,party))combat.start(selected,variant,false,party);
   },'btn gold');
   practice.dataset.raidPractice='1';practice.disabled=!!lan?.lobby()||!combat?.canStart(selected,variant,false,party);
   const reward=button(tr('Raid nhận thưởng · QA','Rewarded Raid · QA'),()=>{
    if(combat?.canStart(selected,variant,true,party))combat.start(selected,variant,true,party);
   },'btn gold');
   reward.dataset.raidRewarded='1';reward.disabled=!!lan?.lobby()||!combat?.canStart(selected,variant,true,party);
   desc.append(practice,reward);detail.append(view,desc);
  }
  if(lan){
   const entry=button(tr('Sảnh Raid LAN · QA','Raid LAN lobby · QA'),()=>{lobbyView=true;lobbyError='';render();});
   entry.dataset.raidLobbyEntry='1';entry.disabled=loading;panel.append(entry);
  }
  const preview=document.createElement('p');preview.className='pkmsvv-raid-qa-note';preview.textContent=tr('BẢN QA · '+PILOT.length+' boss, 3 phase, 8 phút. Thưởng lưu trong hồ sơ QA.','QA · '+PILOT.length+' bosses, three phases, 8 minutes. Rewards persist in the QA profile.');panel.append(preview);
  }
  const result=G.PKMSVVLegendaryRaidCombatQA?.result?.();
  if(result){const p=document.createElement('p');p.dataset.raidResult=result.reason;
   const reward=result.reward;
   const label=result.awaitingAward?tr('Đang xác nhận thưởng LAN…','Confirming LAN reward…'):result.rewardPending?tr('Lưu thưởng thất bại. Thử lưu lại, không quay lại tỷ lệ.','Reward save failed. Retry the same roll.'):result.rewardDiscarded?tr('Đã bỏ thưởng chưa lưu','Unsaved reward discarded'):reward?.award?tr('Đã nhận ','Received ')+G.DEX_BY[reward.award.dex].name+(reward.award.shiny?' Shiny':''):reward?.unlocked?tr('Đã mở khóa Chiêu mộ ','Recruitment unlocked: ')+G.DEX_BY[result.dex].name:reward&&!reward.unchanged?tr('Tiến độ Shiny: ','Shiny progress: ')+reward.clears+'/15':tr('Không nhận thưởng','No reward');
   p.textContent=(G.DEX_BY[result.dex]?.name||'Raid')+(result.variant==='shiny'?' Shiny':'')+' · '+(result.reason==='win'?tr('Chiến thắng','Victory'):result.reason==='timeout'?tr('Hết thời gian','Time expired'):result.reason==='lost'?tr('Thất bại','Defeat'):tr('Đã rời trận','Abandoned'))+' · '+Math.floor(result.seconds)+'s · '+label+(reward?.coopCoins?' · +'+reward.coopCoins+' '+tr('Xu Đồng Đội','Co-op Coins'):'');panel.append(p);
   if(reward?.award||reward?.unlocked){
    const note=document.createElement('p');note.className='note';note.dataset.raidAwardLocation='1';
    note.textContent=reward.award?tr('Pokémon Shiny đã được trao trực tiếp vào PokéBox. Pokédex và Chiêu mộ cũng đã mở khóa loài này.','The Shiny Pokémon was awarded directly to PokéBox. Its Pokédex entry and Recruitment are unlocked.'):tr('Đã mở Pokédex và Chiêu mộ loài này; không nhận trực tiếp Pokémon thường.','Pokédex and Recruitment unlocked; no Normal Pokémon awarded.');
    panel.append(note);
   }
   if(Array.isArray(result.skillStats)&&result.skillStats.length){
    const stats=document.createElement('section');stats.className='pkmsvv-raid-skill-stats';stats.dataset.raidSkillStats='1';
    const title=document.createElement('h3');title.textContent=tr('Thống kê kỹ năng','Skill damage');stats.append(title);
    const note=document.createElement('small');note.textContent=tr('HP boss mất do đòn kỹ năng ghi nhận. Không tính lá chắn, sát thương dư, độc/thiêu đốt theo thời gian hoặc nguồn chưa xác định.','Boss HP lost to recorded skill hits. Excludes shields, overkill, poison/burn ticks and unattributed sources.');stats.append(note);
    const fmt=new Intl.NumberFormat(G.I18n?.lang==='en'?'en':'vi',{maximumFractionDigits:1});
    for(const [i,actor] of result.skillStats.entries()){
     const group=document.createElement('div');group.dataset.raidSkillActor=String(i);
     const header=document.createElement('strong');header.textContent=actor.name+' · '+(actor.peer?tr('Đồng đội','Teammate'):actor.ally?'AI':tr('Bạn','You'))+' · '+fmt.format(actor.total);group.append(header);
     if(!actor.moves.length){const empty=document.createElement('small');empty.textContent=tr('Chưa gây sát thương bằng kỹ năng','No recorded skill damage');group.append(empty);}
     for(const move of actor.moves){
      const row=document.createElement('div');row.className='pkmsvv-raid-skill-row';row.dataset.raidSkillMove=move.id;
      const name=document.createElement('span');name.textContent=G.T?.(move.name,'move')||move.name;
      const damage=document.createElement('span');damage.textContent=fmt.format(move.damage)+' · '+move.hits+' '+tr('lượt trúng','hits');
      const bar=document.createElement('progress');bar.max=Math.max(1,actor.total);bar.value=move.damage;
      row.append(name,damage,bar);group.append(row);
     }
     stats.append(group);
    }
    panel.append(stats);
   }
   if(result.rewardPending){
    const retry=button(tr('Lưu thưởng lại','Retry reward save'),()=>{G.PKMSVVLegendaryRaidCombatQA.retryAward();render();},'btn gold');retry.dataset.raidRetry='1';
    const discard=button(tr('Bỏ thưởng chưa lưu','Discard unsaved reward'),()=>{if(globalThis.confirm(tr('Bỏ thưởng của trận này?','Discard the reward for this battle?'))){G.PKMSVVLegendaryRaidCombatQA.discardAward();render();}},'btn ghost');
    panel.append(retry,discard);
   }
  }
  // Opening decodes sprite sheets asynchronously. Do not allow a touch or
  // key activation on a node that will be replaced when decoding finishes.
  // The close button remains usable; no change to an already-open lobby.
  if(loading)for(const b of panel.querySelectorAll('button'))if(b!==back&&!b.hasAttribute('data-raid-retry'))b.disabled=true;
  G.PKMSVVModalNavQA?.invalidate?.();
    panel.scrollTop=scroll;
  const roster=panel.querySelector('.pkmsvv-raid-roster');if(roster)roster.scrollTop=rosterScroll;
  (panel.querySelector('[data-raid-retry]:not([disabled])')||(focusedRetry&&panel.querySelector('[data-back]:not([disabled])'))||(variantFocus&&panel.querySelector('[data-raid-variant="'+variant+'"]:not([disabled])'))||panel.querySelector('[data-raid-dex][aria-pressed="true"]:not([disabled])')||back).focus({preventScroll:true});
 }
 // The native UI animator deliberately skips offscreen canvases. After a
 // variant switch, the new DOM must keep its actual preview in view.
 function revealPreview(){
  if(viewKind!=='qa'||!root)return;
  const preview=root.querySelector('[data-raid-preview]'),button=root.querySelector('[data-raid-variant="'+variant+'"]:not([disabled])');
  preview?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  button?.focus({preventScroll:true});
 }
 async function open(kind='qa',role='join'){
  if(!menu()||!unlocked())return false;
  if(root)return viewKind===kind;
  viewKind=kind;lobbyView=kind==='lobby';lobbyRole=role;
  root=document.createElement('div');root.id=rootId;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('translate','no');document.body.append(root);
  const last=G.PKMSVVLegendaryRaidCombatQA?.result?.();
  selected=PILOT.includes(last?.dex)?last.dex:150;variant='normal';party=last?.party===true;const turn=++serial;
  // Result/receipt settlement has no dependency on sprite decoding. Never
  // redraw the Retry button from a delayed asset-verification completion.
  verifying=kind!=='result'&&!last?.awaitingAward&&!last?.rewardPending;render();
  if(!verifying)return true;
  try{await Promise.all([...PILOT.map(verify),G.PKMSVVRaidPartyQA?.verify()]);}
  finally{if(root&&turn===serial){verifying=false;render();}}
  return !!root&&turn===serial;
 }
 function renderAiLobby(panel){
  const api=G.PKMSVVRaidPartyQA,roster=api.roster(),options=api.choices();
  const hint=document.createElement('p');hint.className='sub';hint.textContent=tr('Đấu Boss Huyền thoại · 2–4 người · Phòng AI trên thiết bị này','Legendary Raid · 2–4 players · AI room on this device');panel.append(hint);
  const error=document.createElement('p');error.setAttribute('role','status');panel.append(error);
  function change(dexes){try{api.configure(dexes);render();}catch(e){error.textContent=e.message;}}
  const members=document.createElement('div');members.className='lobby-members';members.dataset.raidAiMembers='1';panel.append(members);
  const human=document.createElement('div');human.className='lob-card';human.style.setProperty('--pc',G.Coop?.COLORS?.[0]||'#ffcb3d');
  const selected=G.PKMSVVRegionalSelectionQA?.current?.(),dex=selected?.formId||G.DB.save.partner;
  human.append(G.UI.spriteCanvas(dex,120,96,{scale:2,lively:true,shiny:selected?.shiny||!!G.DB.save.partnerShiny}));
  const name=document.createElement('b');name.textContent=G.DB.save.name||tr('Người chơi','Player');
  const mon=document.createElement('small');mon.textContent=G.DEX_BY[dex]?.name||G.PKMSVVRegionalActorsQA?.name?.(G.PKMSVV_REGIONAL_FORMS_QA?.forms?.find(f=>f.id===dex))||'Pokémon';
  const host=document.createElement('span');host.className='conn';host.textContent=tr('Chủ phòng','Host');human.append(name,mon,host);members.append(human);
  for(const [i,member] of roster.entries()){
   const row=document.createElement('div');row.className='lob-card pkmsvv-raid-ai-row';row.style.setProperty('--pc',G.Coop?.COLORS?.[i+1]||'#5fc8ff');
   row.append(G.UI.spriteCanvas(member.dex,120,96,{scale:2,lively:true,shiny:false}));
   const label=document.createElement('b');label.textContent='AI · '+member.name;
   const select=document.createElement('select');select.className='field pkmsvv-ai-species';select.dataset.raidAiPick=String(i);select.setAttribute('aria-label','Pokémon AI '+(i+1));
   for(const mon of options){const name=Array.isArray(mon.name)?mon.name[0]:mon.name;const option=new Option('#'+mon.dex+' '+name,String(mon.dex));option.disabled=roster.some((r,j)=>j!==i&&r.dex===mon.dex);select.add(option);}
   select.value=String(member.dex);select.onchange=()=>{change(roster.map((m,j)=>j===i?Number(select.value):m.dex));root?.querySelector('[data-raid-ai-pick="'+i+'"]')?.focus({preventScroll:true});};
   const remove=button(tr('✕ Bỏ AI','✕ Remove AI'),()=>change(roster.filter((_,j)=>j!==i).map(x=>x.dex)));remove.dataset.raidAiRemove=String(i);remove.disabled=roster.length<=1;
   row.append(label,select,remove);members.append(row);
  }
  for(let i=roster.length+1;i<4;i++){const empty=document.createElement('div');empty.className='lob-card empty';empty.textContent=tr('Trống','Empty');members.append(empty);}
  const start=button(tr('Bắt đầu Raid','Start Raid'),async()=>{
   const turn=serial;start.disabled=true;error.textContent=tr('Đang chuẩn bị…','Preparing…');
   try{if(!await prepareRandom(true))throw Error(tr('Đội hình chưa sẵn sàng.','Party is not ready.'));if(!root||turn!==serial||viewKind!=='ai')return;
    if(!startRandom(true))throw Error(tr('Không thể bắt đầu Raid.','Could not start Raid.'));
   }catch(e){if(root&&turn===serial){start.disabled=false;error.textContent=e.message;}}
  },'btn gold');start.dataset.raidAiStart='1';start.disabled=verifying;start.textContent=tr('Bắt đầu Raid','Start Raid')+' ('+(roster.length+1)+'/4)';panel.append(start);
  const note=document.createElement('p');note.className='note';note.textContent=tr('Chọn Pokémon cho từng AI trước khi bắt đầu. Boss được chọn ngẫu nhiên khi vào trận.','Choose each AI Pokémon before starting. The boss is rolled when the match starts.');panel.append(note);
  const add=button(tr('➕ Thêm AI','➕ Add AI'),()=>{const next=options.find(m=>!roster.some(r=>r.dex===m.dex));if(next)change([...roster.map(m=>m.dex),next.dex]);});add.dataset.raidAiAdd='1';add.disabled=roster.length>=3;panel.append(add);
 }
 async function openAiLobby(){
  if(!menu()||!unlocked()||G.PKMSVVRaidLanQA?.lobby()||!G.PKMSVVRaidPartyQA?.configure)return false;
  return open('ai');
 }
 async function prepareRandom(team=true){
  const save=G.DB?.save;
  if(!menu()||!unlocked()||!save||G.PKMSVVRaidLanQA?.lobby())return false;
  await Promise.all([...PILOT.map(verify),G.PKMSVVRaidPartyQA?.verify()]);
  const c=G.PKMSVVLegendaryRaidCombatQA;
  return G.DB.save===save&&catalog().length===PILOT.length&&catalog().every(x=>x.normal&&x.shiny&&c?.canStart(x.dex,'normal',true,team,true)&&c?.canStart(x.dex,'shiny',true,team,true));
 }
 function startRandom(team=true){
  const save=G.DB?.save,api=G.PKMSVVLegendaryRaidRewardsQA,c=G.PKMSVVLegendaryRaidCombatQA,rows=catalog();
  if(!menu()||!unlocked()||G.PKMSVVRaidLanQA?.lobby()||rows.length!==PILOT.length||!rows.every(x=>x.normal&&x.shiny&&c?.canStart(x.dex,'normal',true,team,true)&&c?.canStart(x.dex,'shiny',true,team,true)))return false;
  const encounter=pickEncounter(rows,()=>globalThis.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296,ENCOUNTER_SHINY_RATE,api.pityDexes(save));
  return !!encounter&&c.start(encounter.dex,encounter.variant,true,team,null,false,true);
 }
 async function openLobby(role='join',code=''){
  const lan=G.PKMSVVRaidLanQA;if(!lan||!['host','join'].includes(role))return false;
  lobbyCode=code;
  if(!await open('lobby',role))return false;
  if(!root||viewKind!=='lobby')return false;
  if(!lan.lobby()){
   if(role==='host')await lobbyAction(()=>lan.createRandom());
   else if(validLobbyCode(code,!!directRaid()))await lobbyAction(()=>lan.join(code,!!G.PKMSVVRegionalSelectionQA?.current(),true,true));
  }
  return true;
 }
 function openResult(){return open('result');}
 async function returnToCoop(){
  if(lobbyBusy)return;
  const result=G.PKMSVVLegendaryRaidCombatQA?.result?.();
  if(viewKind==='result'&&(result?.awaitingAward||result?.rewardPending))return;
  lobbyBusy=true;
  try{if(G.PKMSVVRaidLanQA?.lobby())await G.PKMSVVRaidLanQA.leave();close();window.PKMSVVCoop?.open('raid');}
  finally{lobbyBusy=false;}
 }
 function mount(){
  // Raid belongs to Co-op only, even after Chapter 10. Clean up stale
  // buttons from older menu mounts without touching the other entries.
  document.getElementById(entryId)?.remove();
 }
 const old=G.MenuUI?.open;
 if(typeof old==='function')G.MenuUI.open=function(...args){G.PKMSVVLegendaryRaidRewardsQA?.repairLocalBox?.();const r=old.apply(this,args);mount();return r;};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
 G.PKMSVVLegendaryRaidQA=Object.freeze({PILOT,ACTIONS,catalog,verify,verifySprite,pickEncounter,ENCOUNTER_SHINY_RATE,prepareRandom,startRandom,openAiLobby,openLobby,openResult,open,close,mount,refreshResult(){if(root)render();},
  refreshLobby(){
   if(!root||!lobbyView)return;
   const room=G.PKMSVVRaidLanQA?.lobby(),section=root.querySelector('.pkmsvv-raid-lobby');
   if(lobbyBusy){refreshRaidJoinStatus(section);return;}
   if(room?.open&&section?.dataset.raidRoom===room.id&&section.dataset.raidOpen==='1'){
    syncLobbyRoom(section,room);return;
   }
   render();
  }});
})();
