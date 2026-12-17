(function(){
 'use strict';
 const rules=G.PKMSVVTowerRules,store=G.PKMSVVV4PrestigeStore;
 const L=(vi,en)=>G.I18n?.lang==='vi'?vi:en;
 const name=()=>L('Tháp Thiên Không','Sky Tower');
 const unlocked=s=>s?.pkmsvvChapter10Done===true&&!G.DB.guest;
 const record=s=>s.pkmsvvV4Tower===undefined?rules.create():s.pkmsvvV4Tower;
 const failed=()=>L('Không lưu được tiến độ Tháp.','Could not save Tower progress.');
 let run=null;
 // Only replace immutable fields. Restore original references if persistence fails.
 function save(s,next,extra={},stage=()=>{}){
  if(!unlocked(s)||G.DB.save!==s||!rules.valid(next))return false;
  const keys=['pkmsvvV4Tower','pkmsvvV4Prestige',...Object.keys(extra)];
  const old=Object.fromEntries(keys.filter(k=>Object.hasOwn(s,k)).map(k=>[k,s[k]]));
  try{
   Object.assign(s,extra,{pkmsvvV4Tower:next});stage();
   if(G.DB.commit(true)!==true)throw Error('commit');
   return true;
  }catch(_){
   for(const k of keys)if(Object.hasOwn(old,k))s[k]=old[k];else delete s[k];
   return false;
  }
 }
 function purchase(s){
  const r=record(s),w=s.pkmsvvCoopLab;
  if(!rules.valid(r)||!r.met||r.legendary||!Number.isSafeInteger(w?.coopCoins)||w.coopCoins<9999)return false;
  return save(s,{...r,legendary:true},{pkmsvvCoopLab:{...w,coopCoins:w.coopCoins-9999}});
 }
 function lobby(){
  const s=G.DB.save;
  if(!unlocked(s)||run||G.Coop.active||G.Social?.room||G.Game.state!=='ui')return;
  const r=record(s);if(!rules.valid(r))return G.UI.toast(failed());
  const dialog=document.createElement('dialog');
  dialog.id='v4-tower-lobby';
  dialog.style.cssText='color:white;background:#123944;border:3px solid #89e2d6;border-radius:14px;width:min(92vw,480px);max-height:88vh;overflow:auto;padding:18px';
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();
  const add=(tag,text,fn)=>{
   const el=document.createElement(tag);el.textContent=text;
   if(fn){el.className='btn';el.onclick=fn;}
   if(fn||tag==='select')el.style.cssText='display:block;width:100%;margin:9px 0;padding:8px;min-height:42px;white-space:normal;color:#112d36;background:#ffe084;border-radius:9px';
   dialog.append(el);return el;
  };
  add('small','4.0 Alpha · '+G.V4TowerBuild);
  add('h2',name()+' · '+r.highest+'/50');
  if(!r.met){
   add('p',L('Lulu · Mình là Eevee canh cửa Tháp. Chọn mình hoặc Pippi đi cùng nhé!','Lulu · I’m the Eevee guarding this tower. Choose me or Pippi to join you!'));
   add('button',L('Gặp Lulu','Meet Lulu'),()=>{
    dialog.close();if(save(s,{...r,met:true}))lobby();else G.UI.toast(failed());
   });
  }else{
   add('p',L('Chọn một bạn đồng hành. Lưu mốc mỗi 10 tầng.','Choose one companion. Checkpoint every 10 floors.'));
   const pick=add('select','');pick.setAttribute('aria-label',L('Đồng hành','Companion'));
   pick.add(new Option('Pippi','0'));
   for(const [dex,label,vi,en] of G.V4Lulu.forms)pick.add(new Option('Lulu · '+label+' — '+L(vi,en),dex));
   if(r.legendary)pick.add(new Option(L('Lulu huyền thoại · Tự biến hình','Legendary Lulu · Auto form'),'auto'));
   const start=n=>{dialog.close();begin(s,n,pick.value);};
   const cp=rules.checkpoint(r);
   if(cp)add('button',L('Tiếp tục tầng ','Resume floor ')+(cp+1),()=>start(cp+1));
   add('button',L('Bắt đầu tầng 1','Start floor 1'),()=>start(1)).id='tower-start';
   if(!r.legendary){
    const label=L('Tượng vàng Eevee · 9.999 Xu Đồng Đội','Golden Eevee · 9,999 Co-op Coins');
    const buy=add('button',label,()=>{
     if(!confirm(label+'?'))return;
     if(!purchase(s))return G.UI.toast(failed());
     dialog.close();lobby();
    });
    buy.disabled=!(s.pkmsvvCoopLab?.coopCoins>=9999);
   }
  }
  add('button',L('Quay lại','Back'),()=>dialog.close());
  dialog.showModal();
 }
 function begin(s,n,choice){
  if(run||G.Game.state!=='ui'||G.DB.save!==s||!unlocked(s)||G.Coop.active||G.Social?.room)return;
  const r=record(s);
  if(!rules.valid(r)||!r.met||![1,rules.checkpoint(r)+1].includes(n))return;
  if(choice==='auto'?!r.legendary:choice!=='0'&&!G.V4Lulu.forms.some(f=>String(f[0])===choice))return;
  run={s,lulu:choice==='0'?null:G.V4Lulu.companion(choice==='auto'?134:Number(choice),choice==='auto'),scaled:new WeakSet()};
  run.first=n;
  // The pre-battle Berry picker defers native start. Bind only on the
  // first simulation tick, after the actual player has been created.
  try{G.Game.startRun();}catch(e){run=null;throw e;}
 }
 function bind(p){
  try{
   run.p=p;store.beginTower(p,run.s);
   const hud=document.createElement('div');hud.id='tower-hud';
   hud.style.cssText='position:fixed;top:16%;left:50%;transform:translateX(-50%);color:white;background:#102c3add;border-radius:8px;padding:4px 10px;pointer-events:none;font-size:14px;text-align:center';
   document.body.append(hud);run.hud=hud;
   floor(run.first);
  }catch(e){finish(failed());throw e;}
 }
 function floor(n){
  G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();G.Spawner.reset();
  Object.assign(run,{f:rules.floor(n),time:0,start:run.p.kills,target:null,count:0});
 }
 function finish(msg){
  if(!run)return;
  const old=run;run=null;old.hud?.remove();store.cancelTower(old.p);
  G.UI.hideAll();G.Flow.goMenu();G.UI.toast(msg||L('Đã rời Tháp','Left Sky Tower'));
 }
 function update(dt,p){
  if(!run.p)bind(p);
  const a=run,{s,f}=a;
  if(s!==G.DB.save||!unlocked(s)||a.p!==p){finish(failed());return true;}
  if(p.dead||p.hp<=0)return false;
  a.time+=dt;
  G.Spawner.update(dt,[p],Math.min(45,a.time));
  if(f.kind==='elite'||f.kind==='boss'){
   if(a.target?.dead&&a.target.hp<=0){a.count++;a.target=null;}
   if(!a.target&&a.count<f.goal){
    const pool=G.Enemies.BOSSES;
    a.target=G.Spawner.towerBoss(p,f.number*8,pool[(f.number+a.count-1)%pool.length]);
    if(a.target&&f.kind==='elite')a.target.hp=a.target.maxHp=Math.ceil(a.target.maxHp*.35);
   }
  }
  for(const e of G.EnemyMgr.all())if(!a.scaled.has(e)&&!e.dead){
   a.scaled.add(e);const scale=f.enemyBasisPoints/10000;
   e.maxHp=Math.ceil(e.maxHp*scale);e.hp=Math.ceil(e.hp*scale);e.dmg*=scale;
  }
  a.lulu?.tick(dt,p);
  const progress=f.kind==='kills'?p.kills-a.start:f.kind==='survival'?Math.floor(a.time):a.count;
  const label={kills:L('Hạ','Defeat'),survival:L('Sống (giây)','Survive (s)'),boss:'Boss',elite:L('Tinh anh','Elite')}[f.kind];
  const text=name()+' '+f.number+'/50 · '+label+' '+progress+'/'+f.goal+' · '+(a.lulu?.name||'Pippi');
  if(a.hud.textContent!==text)a.hud.textContent=text;
  if(progress<f.goal)return false;
  const next=rules.complete(record(s),f.number),reward=rules.claim(next,f.number);
  if(!next||!Number.isSafeInteger(s.coins)||!save(s,reward||next,reward?{coins:s.coins+100}:{},()=>store.stageTowerFloor(p,s,f.number))){
   finish(failed());return true;
  }
  if(f.final){finish(name()+' 50/50'+(reward?' · +100 PokéCoins':''));return true;}
  if(reward)G.UI.toast('+100 PokéCoins');
  floor(f.number+1);return false;
 }
 function sync(){
  const list=document.querySelector('.menu-right .menu-list');
  if(!list)return;
  let btn=document.getElementById('v4-tower');
  if(!unlocked(G.DB?.save)){btn?.remove();return;}
  if(!btn){
   btn=document.createElement('button');btn.id='v4-tower';btn.className='menu-item';btn.onclick=lobby;
   list.insertBefore(btn,list.children[5]||null);
  }
  if(btn.textContent!==name())btn.textContent=name();
 }
 function labCard(parent,statue,refresh){
  const s=G.DB.save;
  if(!unlocked(s))return;
  const r=record(s);if(!rules.valid(r)||!r.met)return;
  const card=document.createElement('section');
  card.dataset.towerLab=statue?'statue':'companion';
  card.style.cssText='border:1px solid #70b4b4;border-radius:12px;padding:12px;margin:10px 0;background:#143e46;color:white;grid-column:1/-1';
  const title=document.createElement('strong'),desc=document.createElement('p');
  title.textContent=statue?L('Tượng vàng Lulu · Eevee','Golden Lulu · Eevee'):L('Lulu · Bạn đồng hành trong Tháp','Lulu · Tower companion');
  title.style.color='#ffe297';
  desc.textContent=statue?L('Tự chọn dạng tiến hóa theo tình huống trong Tháp.','Adapts to battle conditions in the Tower.'):L('Chọn Lulu hoặc Pippi khi vào Tháp. Lulu có 8 dạng tiến hóa.','Choose Lulu or Pippi at Tower entry. Lulu has 8 evolutions.');
  card.append(title,desc);
  if(statue&&!r.legendary){
   const btn=document.createElement('button');btn.className='btn gold';btn.textContent=L('Mua · 9.999 Xu Đồng Đội','Buy · 9,999 Co-op Coins');
   btn.disabled=!(s.pkmsvvCoopLab?.coopCoins>=9999);
   btn.onclick=()=>{
    if(!btn.isConnected||!confirm(title.textContent+' · '+btn.textContent+'?'))return;
    if(!purchase(s))return G.UI.toast(failed());
    refresh();G.UI.refreshCoins?.();
   };
   card.append(btn);
  }else if(r.legendary)card.append(L('Đã sở hữu · Lulu huyền thoại','Owned · Legendary Lulu'));
  parent.append(card);
 }
 G.V4Tower={labCard,get active(){return !!run;},get lulu(){return run?.lulu;},sync,update,finish};
 setInterval(sync,800);
})();
