/* One per-Pokemon skill reset offered through that Pokémon's own level-up cards.
 * Nothing is stored account-wide: a fresh battle actor has a fresh opportunity.
 */
G.PKMSVVForgetSkill=(()=>{
 'use strict';
 const L=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 function full(p){return !!(p&&!p.dead&&!p.remote&&!p.lanBot&&p===G.Game?.player&&
   G.DB?.upgradesOf?.(p.dex)?.forget>0&&p.maxMoves>=8&&p.slots?.length>=8&&p.moves?.length>=8&&!p._pkmsvvForgetUsed);}
 function options(p){return (p?.moves||[]).slice(0,8);}
 let picker=null;
 function current(){return picker?.shade?.isConnected?picker:null;}
 function closePicker(){const p=current();if(!p)return false;p.shade.remove();picker=null;return true;}
 function renderPage(){
  const p=current();if(!p)return false;
  const offset=p.page*3;
  const focused=document.activeElement;
  for(let i=0;i<p.buttons.length;i++){
   p.buttons[i].hidden=i<offset||i>=offset+3;
   p.buttons[i].setAttribute?.('data-pkmsvv-forget-slot',String(i-offset));
  }
  p.shade.setAttribute('data-pkmsvv-forget-page',String(p.page+1));
  p.pageLabel.textContent=(p.page+1)+' / '+Math.ceil(p.buttons.length/3);
  // A keyboard/controller page change must not leave focus on a hidden card.
  if(p.buttons.includes(focused)&&focused.hidden&&!competitive())p.buttons[offset]?.focus?.({preventScroll:true});
  G.PKMSVVModalNavQA?.invalidate?.();
  return true;
 }
 function stepPage(delta){
  const p=current();if(!p||p.buttons.length<=3)return false;
  const pages=Math.ceil(p.buttons.length/3);
  p.page=(p.page+delta+pages)%pages;
  return renderPage();
 }
 function nextPage(){return stepPage(1);}
 function previousPage(){return stepPage(-1);}
 function selectSlot(slot){
  const p=current();if(!p||!Number.isInteger(slot)||slot<0||slot>2)return false;
  const absolute=p.page*3+slot;
  if(absolute>=p.buttons.length||p.buttons[absolute].hidden)return false;
  p.buttons[absolute].click();return true;
 }
 const competitive=()=>!!((G.Coop?.active&&(G.Royale?.active||G.EggRush?.active))||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active);
 // Local Explore stops the entire simulation while this picker is open.
 function blocksSolo(){return !!current()&&!G.Coop?.active&&!competitive();}
 function remove(p,m){
  if(!p||!m||!p.moves?.includes(m))return false;
  p.moves.splice(p.moves.indexOf(m),1);
  const current=p.slots?.[p.active];
  for(let i=p.slots.length-1;i>=0;i--){
   const group=p.slots[i],idx=group.indexOf(m);
   if(idx>=0){group.splice(idx,1);if(!group.length)p.slots.splice(i,1);}
  }
  // A max-level passive buff can be infinite: forgetting it must remove
  // that effect, but never erase another learned move's shared buff stat.
  if(m.kind==='buff'&&m.stat&&p.buffs&&!p.moves.some(other=>other.kind==='buff'&&other.stat===m.stat))
   delete p.buffs[m.stat];
  if(p.slots.length){const keep=p.slots.indexOf(current);p.active=keep>=0?keep:Math.min(p.active,p.slots.length-1);}
  else p.active=0;
  G.UI?.toast?.(L('🧠 Đã quên ','🧠 Forgot ')+(G.T?.(m.name,'move')||m.name||m.id)+L(' · Có thể học chiêu mới!',' · You can now learn another move!'),2900);
  return true;
 }
 function open(p){
  if(!full(p))return false;
  const choices=options(p);if(choices.length<8)return false;
  p._pkmsvvForgetUsed=true;
  const old=document.getElementById('pkmsvv-forget-skill');old?.remove?.();
  const shade=document.createElement('div');shade.id='pkmsvv-forget-skill';
  shade.setAttribute('role','dialog');shade.setAttribute('aria-modal',String(!competitive()));
  shade.setAttribute('aria-label',L('Quên một kỹ năng','Forget a move'));
  shade.className='pkmsvv-forget-skill'+(competitive()?' pkmsvv-forget-competitive':'');
  const panel=document.createElement('section');panel.className='pkmsvv-forget-panel';
  const title=document.createElement('h2');title.textContent=L('🧠 QUÊN KỸ NĂNG','🧠 FORGET A MOVE');
  const hint=document.createElement('p');hint.textContent=L('Chọn 1 trong 8 kỹ năng để quên. Chỉ xuất hiện một lần sau khi đủ 8 kỹ năng.','Choose one of your 8 moves to forget. This choice appears once per run after you have learned 8 moves.');
  const grid=document.createElement('div');grid.className='pkmsvv-forget-grid';
  hint.textContent+=competitive()?L(' Phím 1/2/3 để chọn, 4 sang trang. Tay cầm: giữ R + X/Y/B để chọn, A sang trang.',' Keys 1/2/3: choose; 4: next page. Controller: hold R + X/Y/B to choose; A for next page.'):L(' Phím 1/2/3 để chọn, 4 sang trang. Tay cầm: X/Y/B để chọn, A sang trang.',' Keys 1/2/3: choose; 4: next page. Controller: X/Y/B to choose; A for next page.');
  const pageLabel=document.createElement('p');
  pageLabel.className='pkmsvv-forget-page';
  pageLabel.setAttribute('aria-live','polite');
  const nav=document.createElement('nav');nav.className='pkmsvv-forget-pagination';
  const pageButton=(direction,label,fn)=>{
   const b=document.createElement('button');b.type='button';b.className='pkmsvv-forget-page-button';
   b.setAttribute('data-pkmsvv-forget-page-action',direction);
   b.textContent=direction==='prev'?'‹ '+label:label+' ›';
   b.setAttribute('aria-label',label);b.onclick=()=>fn();
   return b;
  };
  const prevButton=pageButton('prev',L('Trang trước','Previous'),previousPage);
  const nextButton=pageButton('next',L('Trang sau','next'),nextPage);
  nav.append(prevButton,pageLabel,nextButton);
  panel.append(title,hint,grid,nav);
  const buttons=[];
  for(const m of choices){
   const button=document.createElement('button');button.type='button';button.className='pkmsvv-forget-choice';
   const icon=document.createElement('span');icon.className='pkmsvv-forget-icon';
   icon.innerHTML=G.Icons?.html?.('move:'+m.id,24)||'✦';
   const label=document.createElement('span');label.className='pkmsvv-forget-name';
   label.textContent=(G.T?.(m.name,'move')||m.name||m.id)+' · Lv.'+(m.lvl||1);
   button.append(icon,label);
   const choose=()=>{if(remove(p,m))shade.remove();};
   button.onclick=choose;
   button.addEventListener?.('pointerdown',e=>{
    if((e.pointerType==='touch'||e.pointerType==='pen')&&competitive()){
     e.preventDefault();e.stopPropagation();choose();
    }
   });
   grid.append(button);buttons.push(button);
  }
  const close=document.createElement('button');close.type='button';close.className='pkmsvv-forget-close';
  close.textContent=L('Đóng','Close');close.onclick=()=>closePicker();panel.append(close);
  picker={shade,buttons,pageLabel,prevButton,nextButton,page:0};
  shade.append(panel);document.body.append(shade);
  renderPage();
  if(!competitive())panel.querySelector?.('button')?.focus?.();
  return true;
 }
 const prior=G.LevelUp?.offer;
 if(typeof prior==='function'){
  G.LevelUp.offer=function(p,n=3){
   const out=prior.call(this,p,n);
   if(!full(p)||p._pkmsvvForgetOffered||!Array.isArray(out)||!out.length)return out;
   p._pkmsvvForgetOffered=true; // only one appearance per battle, even after reroll
   const card={type:'forget',key:'pkmsvv:forget',w:1000,icon:'book',color:'#d7a6ff',
    tag:L('1 LẦN KHI ĐỦ 8 SKILL','ONCE AT 8 MOVES'),title:L('Quên Kỹ Năng','Forget a Move'),
    desc:L('Chọn 1 trong 8 kỹ năng đang có (icon + tên) để quên. Chỉ xuất hiện đúng một lần sau khi đủ 8 kỹ năng.','Choose one of your 8 current moves (icon and name) to forget. Offered once per run after learning 8 moves.'),
    apply:target=>open(target||p)};
   out[Math.min(out.length-1,Math.max(0,n-1))]=card;
   return out;
  };
 }
 return {full,options,remove,open,current,nextPage,previousPage,selectSlot,closePicker,blocksSolo};
})();
