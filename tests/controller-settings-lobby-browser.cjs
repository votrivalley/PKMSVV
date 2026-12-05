'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_CONTROLLER_REMOTE_URL,server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const origin=remote||'http://127.0.0.1:'+server.port,out=path.resolve('dist/controller-audit-qa');fs.mkdirSync(out,{recursive:true});
 let browser;const reports=[],errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const touch of [false,true]){
   const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:800},hasTouch:touch});const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','en');window.__auditPad={connected:true,id:'QA standard controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__auditPad]});});
   await p.goto(origin+'/game/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVModalNavQA&&G.SettingsUI,null,{timeout:45000});
   const result=await p.evaluate(async()=>{
    const s=G.DB.save;Object.assign(s,{starter:25,partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.Settings.set('gamepad',true);G.Flow.goMenu();
    const nav=G.PKMSVVModalNavQA,pad=window.__auditPad,checks=[];const ensure=(v,m)=>{if(!v)throw Error(m)};
    const tick=()=>G.Pad.poll(.016),press=i=>{pad.buttons[i]={pressed:true,value:1};tick();pad.buttons[i]={pressed:false,value:0};tick();};
    // Route using D-pad only. No .click(), mouse, touch, or programmatic target focus.
    const walk=target=>{
     for(let attempt=0;attempt<160;attempt++){
      const root=nav.active(),list=nav.controls(root),dest=typeof target==='string'?root.querySelector(target):target;
      ensure(dest&&list.includes(dest),'unreachable/non-actionable '+(dest?.outerHTML||target)+' root='+root?.id);if(document.activeElement===dest)return;
      if(!list.includes(document.activeElement)){press(13);continue;}
      const point=e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}},edges=(a,d)=>{
       if(a.matches('input[type=range]')&&(d==='left'||d==='right'))return null;
       const p=point(a),v=d==='up'||d==='down',sign=d==='down'||d==='right'?1:-1;let best=Infinity,next=null;
       for(const b of list){if(a===b)continue;const q=point(b),primary=((v?q.y-p.y:q.x-p.x)*sign);if(primary<3)continue;const score=primary+Math.abs(v?q.x-p.x:q.y-p.y)*2.4;if(score<best){best=score;next=b;}}return next;
      };
      const queue=[[document.activeElement,[]]],seen=new Set();let route;
      while(queue.length){const [a,r]=queue.shift();if(a===dest){route=r;break;}if(seen.has(a))continue;seen.add(a);for(const [d,i] of [['up',12],['down',13],['left',14],['right',15]]){const b=edges(a,d);if(b&&!seen.has(b))queue.push([b,[...r,i]]);}}
      ensure(route?.length,'D-pad has no path to '+(dest.id||dest.outerHTML.slice(0,100)));press(route[0]);
     }throw Error('D-pad traversal loop '+target);
    };
    G.SettingsUI.open('sound');nav.invalidate();press(13);
    ensure(!document.querySelector('#scr-settings [data-t="acc"]'),'Account tab still visible');
    const volume=document.querySelector('#scr-settings input[type=range]');ensure(volume,'sound slider missing');walk(volume);
    const old=Number(volume.value);press(old>Number(volume.min||0)?14:15);ensure(Number(volume.value)!==old,'D-pad cannot adjust volume');
    const newValue=Number(volume.value);pad.buttons[0]={pressed:true,value:1};for(let i=0;i<20;i++)tick();ensure(Number(volume.value)===newValue,'held A changed slider');pad.buttons[0]={pressed:false,value:0};tick();
    for(const tab of nav.controls(nav.active()).filter(b=>b.hasAttribute('data-t'))){walk(tab);ensure(document.activeElement===tab,'settings tab unreachable');}
    checks.push('All Settings tabs via D-pad; slider changes; held A safe; Account absent');
    walk('#scr-settings [data-t="ctl"]');press(0);
    const padTab=document.querySelector('[data-control-tab="pad"]');ensure(padTab,'controller bindings missing');walk(padTab);press(0);
    const select=document.querySelector('#scr-settings select[data-pad-action]')||document.querySelector('#scr-settings select');ensure(select,'pad remap selector missing');walk(select);
    const original=select.selectedIndex;let changes=0;select.addEventListener('change',()=>changes++);
    press(0);press(13);ensure(select.selectedIndex!==original,'A/D-pad did not edit selector');press(1);ensure(select.selectedIndex===original&&changes===0,'B must restore dropdown without saving');ensure(G.SettingsUI.isOpen,'B canceled dropdown must keep Settings');
    press(0);press(13);press(0);ensure(changes===1,'A commits exactly one change');
    checks.push('Native select A/edit/B restore; A commits once');
    walk('[data-control-tab="keyboard"]');press(0);const binding=document.querySelector('[data-key-action]');walk(binding);press(0);ensure(document.querySelector('[data-pkmsvv-key-capture]'),'key capture absent');press(1);ensure(!document.querySelector('[data-pkmsvv-key-capture]')&&G.SettingsUI.isOpen,'controller B must cancel key capture only');
    walk(document.querySelector('[data-key-action]'));press(0);document.dispatchEvent(new KeyboardEvent('keydown',{key:'w',code:'KeyW',bubbles:true}));ensure(!document.querySelector('[data-pkmsvv-key-capture]'),'WASD key swallowed by modal');checks.push('Keyboard remap capture and B cancel');
    press(1);ensure(!G.SettingsUI.isOpen,'B Settings close');
    // Gamepad disabled applies equally to custom and native screens.
    G.SettingsUI.open('about');nav.invalidate();press(13);const current=document.activeElement;G.Settings.set('gamepad',false);press(13);ensure(document.activeElement===current,'disabled gamepad still navigates');G.Settings.set('gamepad',true);press(1);
    const before=JSON.stringify(G.DB.save);G.SettingsUI.open('acc');ensure(!document.querySelector('#scr-settings [data-t="acc"]'),'legacy Account redirect');press(1);ensure(JSON.stringify(G.DB.save)===before,'offline Settings changed save');checks.push('Disabled controller respected; legacy account redirect preserves save');
    await G.Social.createRoom('coop','private');await G.LanBus.request('addBot',{dex:1});G.LobbyUI.open();nav.invalidate();press(13);
    const pick=document.querySelector('[data-coop-ai-pick]');ensure(pick,'lobby AI picker');walk(pick);const species=pick.value,uid=G.Social.room.members.find(m=>m.bot).uid;
    press(0);press(13);press(1);ensure(pick.value===species,'B changed AI species');press(0);press(13);const chosen=pick.value;press(0);await new Promise(r=>setTimeout(r,200));ensure(G.Social.room.members.find(m=>m.uid===uid)?.dex===Number(chosen),'A failed actual AI species selection');
    press(1);ensure(G.Social.room?.members.some(m=>m.uid===uid),'B from lobby must not kick/leave room');checks.push('Actual Co-op AI species editable/cancelable by D-pad; UID and room retained');
    await G.Social.leaveRoom();G.Flow.goMenu();return {checks};
   });
   reports.push({touch,...result});await p.screenshot({path:path.join(out,touch?'controller-touch.png':'controller-desktop.png')});await ctx.close();
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({reports,errors,physicalHardware:false},null,2));console.log('CONTROLLER_AUDIT_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
