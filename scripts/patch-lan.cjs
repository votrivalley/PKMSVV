'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),game=path.join(root,'vendor','pokesurvivor');
const read=p=>fs.readFileSync(path.join(game,p),'utf8').replace(/\r\n/g,'\n');
const write=(p,s)=>fs.writeFileSync(path.join(game,p),s,'utf8');
function once(p,a,b){const s=read(p),n=s.split(a).length-1;if(n!==1)throw Error('LAN anchor drift: '+p+' ('+n+')');write(p,s.replace(a,b));}
const readLan=p=>fs.readFileSync(path.join(root,'src','lan',p),'utf8');
// Branch-only preview bundle. No endpoint or enablement is embedded.
const internetPin=require('./coop2-production-config.cjs').readPin();
const internetPrelude=require('./coop2-production-config.cjs').bundle(internetPin);
const raidDirectPreview=process.env.PKMSVV_COOP2_RAID_PREVIEW==='1'||!!internetPin;
if(raidDirectPreview&&(process.env.PKMSVV_RAID_LAN_QA!=='1'||process.env.PKMSVV_BIG_UPDATE_QA!=='1'||process.env.PKMSVV_STANDALONE_AI!=='1'))
 throw Error('Direct Raid preview needs the complete standalone engine');
const directPrelude=raidDirectPreview?
 'window.PKMSVV_COOP2_RAID_PREVIEW_BUILD=true;\n'+
 ['raid-authority-lab.cjs','raid-p2p-session-lab.cjs'].map(f=>fs.readFileSync(path.join(root,'lan-server',f),'utf8')).join('\n;\n')+'\n;\n':'';
const directBinding=raidDirectPreview?'\n;\n'+readLan('raid-direct-pair-qa.js')+
 '\n;if(G.PKMSVVRaidDirectQA&&!window.PKMSVV_WIFI)G.PKMSVVRaidSocketQA=G.PKMSVVRaidDirectQA;\n':'';
once('dev.html','<script defer src="js/net/social.js"></script>',
 '<script defer src="js/net/lan-bus.js"></script>\n<script defer src="js/net/social.js"></script>');
// build.js bundles external scripts only and discards inline scripts between
// scripts:begin/end. Put the target marker INSIDE a compiled source file.
write('js/net/lan-bus.js',"window.PKMSVV_LOCAL_UI_MODE='lan';\n"+
 (process.env.PKMSVV_STANDALONE_AI==='1'?"window.PKMSVV_STANDALONE_AI=true;\n"+readLan('solo-ai-bus.js'):readLan('lan-bus.js'))+'\n'+(process.env.PKMSVV_BIG_UPDATE_QA==='1'?readLan('wifi-resume.js')+'\n':'') +internetPrelude+directPrelude+readLan('wifi-bus.js')+'\n'+require('./bundle-wifi-qr.cjs')()+'\n'+readLan('simple-pair.js')+'\n'+readLan('wifi-ui.js')+directBinding);
// Use the existing real WebSocket transport as an isolated QA sidecar.
 // Ordinary standalone AI and direct Wi-Fi continue using their own bus.
 if(process.env.PKMSVV_RAID_LAN_QA==='1'){
  const source=readLan('lan-bus.js'),anchor='G.LanBus=(()=>{';
  if(source.split(anchor).length!==2)throw Error('Raid QA socket factory anchor drift');
  fs.appendFileSync(path.join(game,'js/net/lan-bus.js'),
   "\nif(!G.PKMSVVRaidSocketQA?.direct&&window.PKMSVVRaidHostCapability?.protocol===1&&(new URLSearchParams(location.search).get('pkmsvvRaidLanQA')==='1'||window.PKMSVVRaidHostCapability.auto===true&&!new URLSearchParams(location.search).has('pkmsvvWifi'))){\n"+
   source.replace(anchor,'G.PKMSVVRaidSocketQA=(()=>{')+"\n}\n");
 }
 // Avoid redrawing the animated menu at 120/144/240 Hz on gaming displays.
// Keep gameplay/network ticking at up to 60 Hz; this changes no game rules.
once('js/game.js',
 '  function loop(ts) {\n    requestAnimationFrame(loop);',
 `  let lanFrameAt=0;
  function loop(ts) {
    requestAnimationFrame(loop);
    const interval=1000/(state==='ui'?30:60);
    if(ts-lanFrameAt<interval-0.5)return;
    lanFrameAt=ts-((ts-lanFrameAt)%interval);
    if(document.hidden&&state==='ui'){last=ts;return;}${process.env.PKMSVV_BIG_UPDATE_QA==='1'?
     '\n    if(G.LanBus?.resumeFrozen){last=ts;G.Input.endFrame();return;}':''}`);
write('js/net/social.js',readLan('social-lan.js'));
// A link can open a clean origin with no starter. Use the local roster slot
// for this match only, without writing an unlock, starter or shiny to the save.
const rosterAnchor=read('js/game.js').includes('raidPick&&!raidPick.formId?raidPick.dex:save.partner')
 ?'raidPick&&!raidPick.formId?raidPick.dex:save.partner':'save.partner';
once('js/game.js','    const mon = G.Mons.monFor('+rosterAnchor,
 `    const simpleRoom=coop&&G.Social?.room;
    const localPick=simpleRoom?.simple&&!['arena','champion','raid'].includes(simpleRoom.mode)
      ?coop.members?.find(m=>m.uid===G.LanBus.uid):null;
    const localDex=localPick&&G.DEX_BY[localPick.dex]&&G.DB.owns(localPick.dex)
      ?localPick.dex:(localPick&&!G.DEX_BY[save.partner]?25:save.partner);
    const mon = G.Mons.monFor(`+rosterAnchor.replace('save.partner','localDex'));
once('js/game.js','!!save.partnerShiny && G.DB.ownsShiny(mon.dex)',
 '(!localPick || localPick.shiny && Number(save.partner)===mon.dex) && !!save.partnerShiny && G.DB.ownsShiny(mon.dex)');
const nativeNet=readLan('net-lan.js');
write('js/net/net.js',(process.env.PKMSVV_V4_PREVIEW==='1'||process.env.PKMSVV_V4_RELEASE==='1')?nativeNet.replace('return {open,close,syncMembers','return {towerReceive:receive,open,close,syncMembers'):nativeNet);
write('js/net/lan-ai.js',readLan('lan-ai.js'));
write('js/ui/lan-compact-ui.js',readLan('lan-compact-ui.js'));
write('js/ui/pkmsvv-local-shell.js',fs.readFileSync(path.join(root,'src/shared/local-shell.js'),'utf8'));
write('js/ui/pkmsvv-coop-unified.js',fs.readFileSync(path.join(root,'src/shared/coop-unified.js'),'utf8'));
once('dev.html','<script defer src="js/net/lan-bus.js"></script>', '<script defer src="js/net/lan-bus.js"></script>\n<script defer src="js/net/lan-ai.js"></script>');

// LOCAL mode already creates/restores the saved player in prepare-game.
// Never reintroduce the Google/username start screen in LAN builds.
once('js/ui/login.js',
 "setTimeout(() => $('pkmsvv-login-google').focus(), 50);",
 "setTimeout(() => $('f-user').focus(), 50);");
let ui=read('js/ui/social-ui.js');
const start=ui.indexOf('  function needOnline() {'),end=ui.indexOf('  // ======================= APODO =======================',start);
if(start<0||end<0)throw Error('LAN social online gate drift');
ui=ui.slice(0,start)+'  function needOnline() { return !!G.DB.save; }\n\n'+ui.slice(end);
once('dev.html',
 'Ghép trận với người lạ, tìm phòng công khai hoặc tạo phòng riêng để mời bạn bè.',
 'Chọn chế độ, tạo phòng hoặc nhập mã bạn bè chia sẻ. Cùng Wi-Fi với PC Host.');
// Show host-only AI controls in the existing lobby, not a second lobby screen.
const conn='    function connText(m, room) {';
if(!ui.includes(conn))throw Error('LAN AI connText marker drift');
ui=ui.replace(conn,conn+" if(m.bot)return G.I18n.lang==='en'?'AI · Bot':'AI · Máy'; if(window.PKMSVV_WIFI&&G.Net.mode(m.uid)==='recovering')return G.I18n.lang==='vi'?'Đang nối lại Wi-Fi…':'Reconnecting Wi-Fi…';");
const connecting="G.Net.mode(m.uid) === 'connecting'";
if(ui.split(connecting).length!==2)throw Error('LAN lobby connecting marker drift');
ui=ui.replace(connecting,"['connecting','recovering'].includes(G.Net.mode(m.uid))");
const marker='      // Las tarjetas sólo se rehacen si cambian los miembros';
if(!ui.includes(marker))throw Error('LAN lobby room marker drift');
ui=ui.replace(marker,
 `      let aiBar=document.getElementById('pkmsvv-lan-ai-bar');
      if(!aiBar){
       aiBar=document.createElement('div');aiBar.id='pkmsvv-lan-ai-bar';
       aiBar.className='row wrap';aiBar.style.cssText='gap:8px;margin:8px 0';
       $('lobby-note').insertAdjacentElement('afterend',aiBar);
       const add=document.createElement('button');add.id='pkmsvv-lan-ai-add';add.type='button';add.className='btn small gold';add.textContent=G.I18n.lang==='en'?'➕ Add AI':'➕ Thêm AI';
       const remove=document.createElement('button');remove.id='pkmsvv-lan-ai-remove';remove.type='button';remove.className='btn small ghost';remove.textContent=G.I18n.lang==='en'?'➖ Remove AI':'➖ Bớt AI';
       const species=document.createElement('input');species.id='pkmsvv-lan-ai-species';species.className='field';
       species.placeholder='Ngẫu nhiên hoặc tìm tên Pokémon';species.setAttribute('aria-label','Chọn Pokémon AI');
       species.setAttribute('list','pkmsvv-lan-ai-options');
       const choices=document.createElement('datalist');choices.id='pkmsvv-lan-ai-options';
       for(const mon of G.DEX){const option=document.createElement('option');option.value=mon.name+' #'+mon.dex;choices.append(option);}
       aiBar.append(species,choices,add,remove);
       add.onclick=()=>{
        const value=species.value.trim();
        const mon=value?G.DEX.find(p=>(p.name+' #'+p.dex).toLowerCase()===value.toLowerCase()||p.name.toLowerCase()===value.toLowerCase()||String(p.dex)===value):null;
        if(value&&!mon){G.UI.toast('Chọn Pokémon trong danh sách hoặc để trống để random.');return;}
        G.LanBus.request('addBot',mon?{dex:mon.dex}:{}).catch(e=>G.UI.toast(e.message,3500));
       };
       remove.onclick=()=>{
        const bot=G.Social.room?.members?.findLast?.(m=>m.bot);
        if(bot)G.LanBus.request('removeBot',{uid:bot.uid}).catch(e=>G.UI.toast(e.message,3500));
       };
      }
      aiBar.classList.toggle('hidden',!room.isHost||!room.open||room.mode==='arena');
      aiBar.classList.add('pkmsvv-ai-room-controls');
      const speciesInput=$('pkmsvv-lan-ai-species');speciesInput.hidden=true;speciesInput.value='';
      const botCount=room.members.filter(m=>m.bot).length;
      $('pkmsvv-lan-ai-add').disabled=room.mode==='arena'||room.members.length>=(room.mode==='royale'?10:4);
      $('pkmsvv-lan-ai-remove').disabled=!botCount;
      `+
 "      if(!room.simple&&!window.PKMSVV_STANDALONE_AI)$('lobby-sub').textContent += '  ·  Mã phòng: '+room.id;\n"+
 `      let invite=document.getElementById('pkmsvv-lan-invite');
      if(!invite){
       invite=document.createElement('div');invite.id='pkmsvv-lan-invite';invite.className='row wrap';
       invite.style.cssText='margin:8px 0;gap:8px;align-items:center';
       const btn=document.createElement('button');btn.type='button';btn.className='btn small gold';
       btn.textContent=G.I18n.lang==='en'?(window.PKMSVV_WIFI?'📡 Invite over Wi-Fi':'📋 Copy invitation'):(window.PKMSVV_WIFI?'📡 Mời bạn cùng Wi-Fi':'📋 Sao chép lời mời');btn.id='pkmsvv-lan-copy-invite';invite.append(btn);
       $('lobby-sub').insertAdjacentElement('afterend',invite);
       btn.onclick=async()=>{
        const r=G.Social.room;if(!r?.isHost)return;
        if(window.PKMSVV_WIFI){window.PKMSVVWifiUI.invite();return;}
        try{
         let t;
         const response=await fetch('/lan/info',{cache:'no-store'});
         if(!response.ok)throw Error('Không xem được địa chỉ LAN');
         const data=await response.json();
         const ip=(data.addresses||[]).find(x=>/^192\\.168\\.|^10\\.|^172\\.(1[6-9]|2[0-9]|3[01])\\./.test(x));
         if(!ip)throw Error('Host không có IPv4 Wi-Fi/LAN để mời bạn');
         const u=new URL('http://'+ip+':'+data.port+'/game/');
         u.searchParams.set('pkmsvvRole','join');
         u.searchParams.set('pkmsvvMode',r.mode);
         u.searchParams.set('pkmsvvCode',r.id);
         t=u.href;
         if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(t);
         else{const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();if(!document.execCommand('copy'))throw Error('Trình duyệt không cho sao chép');ta.remove();}
         G.UI.toast('Đã sao chép lời mời. Gửi link cho bạn cùng Wi-Fi!',3200);
        }catch(e){G.UI.toast(e.message||'Không sao chép được lời mời',3800);}
       };
      }
      invite.classList.toggle('hidden',!!window.PKMSVV_STANDALONE_AI||!room.isHost||!room.open);
      `+
 "      $('lobby-inv-title').classList.add('hidden');\n"+
 "      $('lobby-invite').classList.add('hidden');\n"+marker);
// Host can remove a specific AI or human while the lobby is open.
const kickMarker='      // Invitar (sólo el anfitrión y si queda sitio).';
if(!ui.includes(kickMarker))throw Error('LAN kick lobby anchor drift');
ui=ui.replace(kickMarker,`
      box.dataset.coopLobbyMode=room.mode;
      for(const card of box.querySelectorAll('.lob-card')){
       const uid=card.querySelector('.conn[data-u]')?.dataset.u;
       const member=ms.find(m=>m.uid===uid);
       if(member?.bot&&room.isHost&&room.open){
        let pick=card.querySelector('[data-coop-ai-pick]');
        if(!pick){
         pick=document.createElement('select');pick.className='field pkmsvv-ai-species';pick.dataset.coopAiPick=uid;
         for(const mon of G.DEX.filter(m=>m.dex>=1&&m.dex<=1025))pick.add(new Option('#'+mon.dex+' '+mon.name,String(mon.dex)));
         pick.value=String(member.dex);card.append(pick);
        }
        pick.setAttribute('aria-label',(G.I18n.lang==='en'?'Pokémon for ':'Pokémon của ')+member.name);
        if(document.activeElement!==pick&&!pick.hasAttribute('data-pkmsvv-pad-edit'))pick.value=String(member.dex);
        pick.disabled=false;
        pick.onchange=async()=>{pick.disabled=true;try{await G.LanBus.request('setBot',{uid,dex:Number(pick.value)});}
         catch(e){G.UI.toast(e.message);pick.value=String(member.dex);}
         finally{pick.disabled=false;requestAnimationFrame(()=>document.querySelector('[data-coop-ai-pick="'+uid+'"]')?.focus({preventScroll:true}));}};
       }else card.querySelector('[data-coop-ai-pick]')?.remove();
       let kick=card.querySelector('.pkmsvv-kick');
       if(room.isHost&&room.open&&member&&uid!==room.host){
        if(!kick){kick=document.createElement('button');kick.type='button';kick.className='btn small ghost pkmsvv-kick';card.append(kick);}
        kick.textContent=member.bot?(G.I18n.lang==='en'?'✕ Remove AI':'✕ Bỏ AI'):'✕ Kick';
        kick.setAttribute('aria-label','Kick '+member.name);
        kick.onclick=()=>G.LanBus.request('kick',{uid}).catch(e=>G.UI.toast(e.message));
       }else kick?.remove();
      }
`+kickMarker);
const endRender=ui.indexOf('\n    }',ui.indexOf("const btn = $('lobby-start');"));
if(endRender<0||!ui.includes("$('lobby-start').onclick = start;"))throw Error('Simple lobby anchor drift');
ui=ui.slice(0,endRender)+"\n      G.SimplePair?.lobby(room);"+ui.slice(endRender);
ui=ui.replace("$('lobby-start').onclick = start;","$('lobby-start').onclick = () => {if(!G.SimplePair||G.SimplePair.canStart(G.Social.room))return start();};");
write('js/ui/social-ui.js',ui);
once('dev.html','<script defer src="js/ui/pkmsvv-multiplayer-ui.js"></script>',
 '<script defer src="js/ui/pkmsvv-multiplayer-ui.js"></script>\n<script defer src="js/ui/lan-compact-ui.js"></script>');
once('dev.html','<script defer src="js/ui/lan-compact-ui.js"></script>',
 '<script defer src="js/ui/lan-compact-ui.js"></script>\n<script defer src="js/ui/pkmsvv-local-shell.js"></script>\n<script defer src="js/ui/pkmsvv-coop-unified.js"></script>');
// Change labels without assuming the exact Web markup after prior patches.
let html=read('dev.html');
const linkPattern=/(<button\b[^>]*\bdata-go="multiplayer"[^>]*>)([^<]*)/;
if(!linkPattern.test(html))throw Error('LAN: Co-op menu button missing');
// Local-shell owns the Co-op icon and label. Do not prepend a bare emoji,
// which becomes an anonymous CSS grid row beside the existing icon.
html=html.replace(linkPattern,(_match,opening,existingText)=>opening+(existingText?.trim()?'Co-op':''));
const headerPattern=/(<section\b[^>]*id="scr-multiplayer"[\s\S]*?<h2[^>]*>)[^<]*/;
if(!headerPattern.test(html))throw Error('LAN: Co-op room heading missing');
html=html.replace(headerPattern,'$1🤝 Co-op · LAN');
write('dev.html',html);
const css=[
'/* LAN: no Firebase friends/rank, Google login or unavailable HTTP voice */',
'#scr-menu [data-go="friends"],#scr-menu [data-go="rank"],',
'#scr-friends,#scr-rank,#pkmsvv-menu-google,#btn-google,#pkmsvv-login-google,',
'#pkmsvv-online-counter,#lobby-inv-title,#lobby-invite,#pkmsvv-v15-backup,',
'[id*="pkmsvv-voice"],#pkmsvv-voice-panel {display:none!important}',
'#scr-login #btn-guest,#scr-login .pkmsvv-entry-buttons{display:none!important}',
'#scr-multiplayer .pkmsvv-mp-box:before{',
'content:"";',
'display:block;color:#ffe3a4;margin:12px 0;line-height:1.5}'
].join('\n');
fs.appendFileSync(path.join(game,'css','style.css'),'\n'+css+'\n'+readLan('lan-compact-ui.css')+'\n'+fs.readFileSync(path.join(root,'src/shared/local-shell.css'),'utf8')+'\n'+fs.readFileSync(path.join(root,'src/shared/coop-unified.css'),'utf8')+'\n','utf8');
require('./patch-lan-ai.cjs');
if((process.env.PKMSVV_V4_PREVIEW==='1'||process.env.PKMSVV_V4_RELEASE==='1')){
 const anchor='    ANIMS, COLORS, begin, end, leave, tick, players, puppets, xpFactor, scaleRate, scaleHp,';
 once('js/net/coop.js',anchor,`    towerRoster(owner,away){
      if(!active||!G.V4Tower?.active)return;
      const changed=hostUid!==owner;
      hostUid=owner;host=me===owner;local.coopHost=host;
      if(changed){
       outEv=[];waiting.clear();holds.clear();levelSeq=Math.max(levelSeq,doneSeq,seenSeq);
       lastHo='';api.hold?.([]);if(api.inLevelUp?.())api.resume();
      }
      stalled=hostAway=false;lastHostAt=performance.now();updateAway();
      for(const [uid,m] of mates){
       if(away.includes(uid)){
        if(m.connected)mateGone(uid);
        m.q=[];m.state=null;
       }else if(!m.connected||changed){
        m.connected=true;m.q=[];m.flushT=0;
       }
      }
    },
`+anchor);
 once('js/entities/enemy.js','      e.id = o.id;', '      e.id = o.id; if(G.V4Tower?.active&&Number.isSafeInteger(o.id))nextId=Math.max(nextId,o.id+1);');
}
if(process.env.PKMSVV_BIG_UPDATE_QA==='1')
 once('js/net/coop.js','    ANIMS, COLORS, begin, end, leave, tick, players, puppets, xpFactor, scaleRate, scaleHp,',
  '    resumeFlush(){if(active){if(host)flushAll();else flushClient(true);}},\n    ANIMS, COLORS, begin, end, leave, tick, players, puppets, xpFactor, scaleRate, scaleHp,');
// Only competitive Sống Còn and Tranh Trứng use personal tickets and last-hit Shiny.
require('./patch-competitive-rewards.cjs');
// Local Raid allies reuse the real LAN Player steering, ownership and
// collision paths. Do not enter a fake G.Coop room just to add three actors.
if(process.env.PKMSVV_LEGENDARY_RAID_QA==='1'){
 // Keep native frame simulation alive even when the Host's local player is
 // down. The isolated playable Raid resolves defeat only at team wipe.
 if(process.env.PKMSVV_RAID_LAN_QA==='1')
  once('js/game.js','if (pl.dead && !coop && !G.Rift.inArena) {',
   'if (pl.dead && !coop && !G.Rift.inArena && !G.PKMSVVRaidPartyQA?.groupActive()) {');
 once('js/game.js','function everyone() { return G.Coop.active ? G.Coop.players() : [pl]; }',
  'function everyone() { return G.Coop.active ? G.Coop.players() : [pl,...(G.PKMSVVRaidPartyQA?.actors()||[])]; }');
 once('js/game.js','    if(coop&&G.Coop.isHost)G.LanAI.update(dt,time);',
  '    if(coop&&G.Coop.isHost)G.LanAI.update(dt,time);\n    if(!coop)G.PKMSVVRaidPartyQA?.move(dt);');
 once('js/game.js','    G.Combat.tick(dt, pl, time);',
  '    G.Combat.tick(dt, pl, time);\n    if(!coop)G.PKMSVVRaidPartyQA?.tick(dt,time);');
 once('js/game.js','    drawScene(G.Camera, G.Coop.active ? [pl, ...G.Coop.puppets()] : [pl]);',
  '    drawScene(G.Camera, G.Coop.active ? [pl, ...G.Coop.puppets()] : [pl,...(G.PKMSVVRaidPartyQA?.actors()||[])]);');
 once('js/systems/combat.js','const victim=[pl,...(G.Coop.isHost?G.Coop.puppets().filter(o=>o.lanBot):[])]',
  'const victim=[pl,...(G.Coop.isHost?G.Coop.puppets().filter(o=>o.lanBot):[]),...(G.PKMSVVRaidPartyQA?.actors()||[])]');
 once('js/systems/combat.js','for(const actor of [pl,...(G.Coop.isHost?G.Coop.puppets().filter(o=>o.lanBot):[])]){',
  'for(const actor of [pl,...(G.Coop.isHost?G.Coop.puppets().filter(o=>o.lanBot):[]),...(G.PKMSVVRaidPartyQA?.actors()||[])]){');
 once('js/systems/hazards.js','const players=[G.Game.player,...(G.Coop.isHost?G.Coop.puppets().filter(p=>p.lanBot):[])];',
  'const players=[G.Game.player,...(G.Coop.isHost?G.Coop.puppets().filter(p=>p.lanBot):[]),...(G.PKMSVVRaidPartyQA?.actors()||[])];');
 // Effective native HP loss, separate from legacy damage counters.
 once('js/systems/combat.js',
  "    e.hurt(dmg, col, dx, dy, knock, crit ? 'crit' : G.Types.label(G.Types.mult(m.type, e.types)));",
  "    const raidDirectBefore=e.pkmsvvRaidPractice&&!ghost?e.hp:null;\n    e.hurt(dmg, col, dx, dy, knock, crit ? 'crit' : G.Types.label(G.Types.mult(m.type, e.types)));\n    if(raidDirectBefore!==null)G.PKMSVVLegendaryRaidCombatQA?.recordSkillHit(pl,e,m,raidDirectBefore);");
 // Competitive attribution is installed above and leaves four spaces
 // before the projectile hurt call. Anchor on the native call itself,
 // preserving the prior attribution and remaining insensitive to indent.
 {
  const hit="e.hurt(p.dmg * k, p.color, p.vx || (e.x - pl.x), p.vy || (e.y - pl.y), p.knock,\n               crit ? 'crit' : p.mtype ? G.Types.label(G.Types.mult(p.mtype, e.types)) : null);";
  once('js/systems/combat.js',hit,
   "const raidProjectileBefore=e.pkmsvvRaidPractice&&!p.ghost?e.hp:null;\n        "+hit+"\n        if(raidProjectileBefore!==null)G.PKMSVVLegendaryRaidCombatQA?.recordSkillHit(p.owner??pl,e,p.src,raidProjectileBefore);");
 }
 if(process.env.PKMSVV_RAID_LAN_QA==='1')
  once('js/systems/hazards.js','return { add, clear, update, draw, inside, get all() { return list; }',
   'return { add, clear, update, draw, inside, raidVisualImpact(h){if(h?.pkmsvvRaidVisual===true)detonate(h);}, get all() { return list; }');
 console.log('PKMSVV_RAID_PARTY_NATIVE_HOOKS_INSTALLED');
}
console.log('PKMSVV LAN: local signalling and frame relay installed.');

if(process.env.PKMSVV_LEGENDARY_RAID_QA==='1'){
 // The exact same native teammate rows/arrows draw Raid actors. This is a
 // view adapter only: never change G.Coop.active or network authority.
 once('js/ui/hud.js',
  '    if (G.Coop.active && !G.Royale.active && !G.EggRush.active) drawCoop(ctx, w, h, pl, px, py + (bx > px ? 56 : 40));',
  '    if (G.PKMSVVLegendaryRaidCombatQA?.active) drawCoop(ctx,w,h,pl,px,py+(bx>px?56:40),G.PKMSVVLegendaryRaidCombatQA.hudMates());\n    else if (G.Coop.active && !G.Royale.active && !G.EggRush.active) drawCoop(ctx, w, h, pl, px, py + (bx > px ? 56 : 40));');
 once('js/ui/hud.js','  function drawCoop(ctx, w, h, pl, px, top) {','  function drawCoop(ctx, w, h, pl, px, top, mates=G.Coop.mates) {');
 {const file=path.join(game,'js/ui/hud.js'),code=fs.readFileSync(file,'utf8');
  if(code.split('for (const m of G.Coop.mates)').length!==3)throw Error('Raid shared teammate HUD anchor drift');
  fs.writeFileSync(file,code.split('for (const m of G.Coop.mates)').join('for (const m of mates)'));}
 once('js/ui/hud.js',"G.Coop.players().every(p => p.dead) ? 'Habéis caído todos…'", "[pl,...mates.map(m=>m.pl)].every(p => p.dead) ? 'Habéis caído todos…'");
}
