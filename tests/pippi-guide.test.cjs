'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'src/pkmsvv-pippi-guide.js'),'utf8');
function fixture(){
 const buttons=[],timers=[],listeners={},writes=[];
 let guideRoot=null;
 const elements={};
 for(const name of ['face','speaker','line','count','next'])
  elements[name]={style:{},textContent:'',onclick:null,focus(){},
   setAttribute(k,v){this[k]=v}};
 const dom={
  body:{append(n){guideRoot=n;}},
  addEventListener(k,fn){listeners[k]=fn;},
  createElement(tag){
   return {tagName:tag.toUpperCase(),style:{},innerHTML:'',setAttribute(){},id:'',
    querySelector(sel){
     if(sel.includes('-face'))return elements.face;
     if(sel.includes('-speaker'))return elements.speaker;
     if(sel.includes('-line'))return elements.line;
     if(sel.includes('-count'))return elements.count;
     if(sel.includes('-next'))return elements.next;
     return null;
    },remove(){this.removed=true;guideRoot=null;}};
  }
 };
 const player={hp:100,maxHp:100},save={partner:25,starter:25};
 const G={
  I18n:{lang:'vi'},DB:{save,commit(v){writes.push(v)}},
  PKMSVVQuickRegion:{active:false},Game:{
   state:'ui',player:null,
   startRun(){this.player=player;this.state='playing';return true;}
  },
  PKMSVVStory:{reveal(dex,done){done();return dex;}}
 };
 vm.runInNewContext(source,{G,document:dom,window:{},setTimeout(fn,ms){timers.push({fn,ms});return timers.length;},clearTimeout(){},
  console});
 return {G,save,player,writes,elements,listeners,timers,guide:G.PKMSVVPippiGuide,
  advanceTimer(){const t=timers.shift();assert.ok(t);t.fn();},
  get panel(){return guideRoot;}};
}
test('Pippi tutorial only advances on Next and stores completion, not an auto timer',()=>{
 const f=fixture();
 f.G.PKMSVVStory.reveal(25,()=>{});
 assert.equal(f.guide.isOpen,false);
 f.advanceTimer();
 assert.equal(f.guide.isOpen,true);
 assert.equal(f.guide.current.kind,'starter');
 assert.match(f.elements.line.textContent,/Pippi/);
 assert.equal(f.elements.count.textContent,'1 / 4');
 assert.equal(f.save.pkmsvvPippiGuide.starter,undefined,'save not marked until final Next');
 for(let step=1;step<4;step++){
  f.elements.next.onclick();assert.equal(f.guide.isOpen,true);
  assert.equal(f.elements.count.textContent,(step+1)+' / 4');
 }
 f.elements.next.onclick();assert.equal(f.guide.isOpen,false);
 assert.equal(f.save.pkmsvvPippiGuide.starter,true);
 assert.equal(f.writes.length,1);
 assert.equal(f.guide.open('starter'),false,'completed intro never opens again');
});
test('Pippi Research Lab tour has four deliberate pages and never autoplays',()=>{
 const f=fixture();
 assert.equal(f.guide.open('laboratory'),true);
 assert.equal(f.guide.current.kind,'laboratory');
 assert.equal(f.guide.current.total,4);
 assert.match(f.elements.line.textContent,/Phòng nghiên cứu/);
 for(let n=0;n<4;n++)f.guide.next();
 assert.equal(f.save.pkmsvvPippiGuide.laboratory,true);
 assert.equal(f.guide.open('laboratory'),false);
});
test('Explore dialogue freezes a writable native game state then resumes only after final Next',()=>{
 const f=fixture();
 f.G.PKMSVVQuickRegion.active=true;
 f.G.Game.startRun();
 f.advanceTimer();
 assert.equal(f.guide.isOpen,true);
 assert.equal(f.guide.current.kind,'explore');
 assert.equal(f.guide.current.total,5);
 assert.equal(f.G.Game.state,'pause');
 assert.match(f.elements.line.textContent,/Khám phá/);
 for(let step=0;step<4;step++){
  f.guide.next();assert.equal(f.G.Game.state,'pause');
 }
 assert.equal(f.save.pkmsvvPippiGuide.explore,undefined);
 assert.equal(f.guide.next(),true);
 assert.equal(f.G.Game.state,'playing');
 assert.equal(f.save.pkmsvvPippiGuide.explore,true);
 assert.equal(f.guide.isOpen,false);
});
test('First chest guidance queues behind item choice and needs two explicit Next clicks',()=>{
 const f=fixture();let rewardOpen=true;
 f.G.PKMSVVQuickRegion.active=true;f.G.Game.state='playing';
 f.G.UI={isOpen(id){return id==='scr-item'&&rewardOpen;}};
 assert.equal(f.guide.queue('chest'),true);
 assert.equal(f.guide.flush(),false,'never cover real item selection');
 assert.equal(f.guide.isOpen,false);
 rewardOpen=false;
 assert.equal(f.guide.flush(),true);
 assert.equal(f.guide.current.kind,'chest');
 assert.equal(f.guide.current.total,2);
 assert.equal(f.G.Game.state,'pause');
 f.guide.next();assert.equal(f.guide.isOpen,true);
 assert.equal(f.save.pkmsvvPippiGuide.chest,undefined);
 f.guide.next();assert.equal(f.guide.isOpen,false);
 assert.equal(f.save.pkmsvvPippiGuide.chest,true);
 assert.equal(f.G.Game.state,'playing');
 assert.equal(f.guide.queue('chest'),false,'repeat drops must not repeat first chest guide');
 assert.equal(f.guide.queue('pickup'),true);
 assert.equal(f.guide.flush(),true);
 assert.equal(f.guide.current.kind,'pickup');
});
test('Pippi guide excludes Co-op, Arena and nonplaying sessions and never consumes Escape to skip',()=>{
 const f=fixture();
 f.G.Game.state='ui';
 assert.equal(f.guide.open('explore'),false);
 f.G.Game.state='playing';f.G.Coop={active:true};
 f.G.PKMSVVQuickRegion.active=true;
 assert.equal(f.guide.open('explore'),false);
 f.G.Coop.active=false;
 assert.equal(f.guide.open('explore'),true);
 const key={key:'Escape',code:'Escape',preventDefault(){this.prevented=true},
  stopPropagation(){},stopImmediatePropagation(){}};
 f.listeners.keydown(key);
 assert.equal(key.prevented,true);
 assert.equal(f.guide.current.index,0);
 const enter={key:'Enter',code:'Enter',preventDefault(){},stopPropagation(){},stopImmediatePropagation(){}};
 f.listeners.keydown(enter);
 assert.equal(f.guide.current.index,1,'Enter advances same as Next button');
});
test('The guide portrait uses one original 16-face atlas and both game URLs stage the new files',()=>{
 const css=fs.readFileSync(path.join(root,'src/pkmsvv-pippi-guide.css'),'utf8');
 const prepare=fs.readFileSync(path.join(root,'scripts/prepare-pippi-web-preview.cjs'),'utf8');
 assert.match(css,/portrait\/atlas\.png/);
 assert.match(css,/background-size:400% 400%/);
 assert.match(css,/pkmsvv-pippi-guide-next/);
 assert.match(prepare,/pkmsvv-pippi-guide\.js/);
 assert.match(prepare,/pkmsvv-pippi-guide\.css/);
 assert.match(source,/pkmsvvPippiGuide/);
 assert.doesNotMatch(source,/setInterval\(/,'dialogue must never auto-progress');
});

test('Pippi explains each gameplay mode once BEFORE match starts, in Gen Z Vietnamese, never pausing native combat',()=>{
 const f=fixture();
 const finish=()=>{const total=f.guide.current?.total||0;for(let i=0;i<total;i++)f.guide.next();};
 assert.equal(f.G.Game.state,'ui');
 assert.equal(f.guide.openMode('fossil_lab'),true);
 assert.equal(f.guide.current.kind,'mode_fossil_lab');
 assert.equal(f.guide.current.paused,false);
 assert.equal(f.G.Game.state,'ui');
 assert.match(f.elements.line.textContent,/9 mảnh|bãi đá|khai quật/i);
 const pages=f.guide.current.total;
 assert.equal(pages,3);
 for(let i=0;i<pages;i++)f.guide.next();
 assert.equal(f.save.pkmsvvPippiGuide.mode_fossil_lab,true);
 assert.equal(f.guide.openMode('fossil_lab'),false,'one-time introduction must not spam each lobby entry');
 assert.equal(f.guide.openMode('coop'),true);
 assert.match(f.elements.line.textContent,/bestie|Sống Sót/i);
 finish();
 assert.equal(f.guide.openMode('royale'),true);
 finish();
 assert.equal(f.guide.openMode('eggrush'),true);
 finish();
 assert.equal(f.guide.openMode('berryeasy'),true);
 assert.equal(f.guide.current.kind,'mode_berry','both Berry difficulties share one intro');
 finish();
 assert.equal(f.guide.openMode('berry'),false);
 assert.equal(f.guide.openMode('arena'),true);
 finish();
 assert.equal(f.guide.openMode('champion'),true);
 finish();
 assert.equal(f.guide.openMode('explore'),true);
 finish();
 f.G.Game.state='playing';
 assert.equal(f.guide.openMode('coop'),false,'never open blocking mode intro during active combat');
 assert.equal(f.writes.length,8,'save one completion mark per unique mode');
});

test('Pippi feature tutorials are one-time and never block live gameplay',()=>{
 const f=fixture();const kinds=['box','dex','upgrade','rank','support','mega','mega_spin','berry','companion','fossil','construction','depot','knowledge','recruitment'];
 assert.equal(f.guide.openFeature('missing'),false);
 for(const k of kinds){
  assert.equal(f.guide.openFeature(k),true,'Missing new feature guide: '+k);
  assert.equal(f.guide.current.kind,'feature_'+k);
  assert.equal(f.save.pkmsvvPippiGuide['feature_'+k],undefined);
  while(f.guide.isOpen)f.guide.next();
  assert.equal(f.save.pkmsvvPippiGuide['feature_'+k],true);
  assert.equal(f.guide.openFeature(k),false,'Do not spam repeat '+k);
 }
 f.G.Game.state='playing';
 assert.equal(f.guide.openFeature('box'),false);
});
test('manual Lab tour replay is allowed and its flag remains completed',()=>{
 const f=fixture();
 assert.equal(f.guide.open('laboratory'),true);
 while(f.guide.isOpen)f.guide.next();
 assert.equal(f.guide.open('laboratory'),false);
 assert.equal(f.guide.open('laboratory',{replay:true}),true);
 while(f.guide.isOpen)f.guide.next();
 assert.equal(f.save.pkmsvvPippiGuide.laboratory,true);
});
test('Pippi tutorial z-index is higher than Research Lab overlay',()=>{
 const css=fs.readFileSync(path.join(root,'src/pkmsvv-pippi-guide.css'),'utf8');
 assert.match(css,/z-index:2147483400/);
 const coopCss=fs.readFileSync(path.join(root,'src/shared/coop-unified.css'),'utf8');
 assert.match(coopCss,/z-index:2147483000/);
 assert.ok(2147483400>2147483000,'Pippi must appear ABOVE Co-op mode selector');
});

test('Pippi guide is wired to the actual Pokémon and Lab feature entry points',()=>{
 const wiki=fs.readFileSync(path.join(root,'src/pkmsvv-wiki.js'),'utf8');
 const hub=fs.readFileSync(path.join(root,'src/pkmsvv-box-hub-ui.js'),'utf8');
 const recruit=fs.readFileSync(path.join(root,'src/pkmsvv-recruitment-qa.js'),'utf8');
 for(const key of ['support','mega','berry','companion','fossil','construction','depot','knowledge'])
  assert.ok(wiki.includes("openFeature?.('"+key+"')"),'missing Research Lab hook '+key);
 assert.match(hub,/openFeature\?\.\(target\)/);
 assert.match(hub,/openFeature\?\.\('rank'\)/);
 assert.match(recruit,/openFeature\?\.\('recruitment'\)/);
 assert.match(wiki,/open\?\.\('laboratory',\{replay:true\}\)/);
});

test('Co-op mode card opens Pippi immediately ABOVE the Co-op overlay without close',()=>{
 const src=fs.readFileSync(path.join(root,'src/shared/coop-unified.js'),'utf8');
 const ui=fs.readFileSync(path.join(root,'src/shared/coop-unified.css'),'utf8');
 const css=fs.readFileSync(path.join(root,'src/pkmsvv-pippi-guide.css'),'utf8');
 assert.match(src,/b\.onclick=\(\)=>\{mode=id;repaint\(\);G\.PKMSVVPippiGuide\?\.openMode\?\.\(id\);\}/,
  'mode click directly invokes guide, not deferred to Close/Host/Join');
 assert.match(ui,/z-index:2147483000/);
 assert.match(css,/z-index:2147483400/);
 const g=fixture();assert.equal(g.guide.openMode('fossil_lab'),true);
 assert.equal(g.guide.current.kind,'mode_fossil_lab');
 assert.equal(g.guide.isOpen,true);
});
test('Mega Stone machine teaches rates and cost before any spin',()=>{
 const mega=fs.readFileSync(path.join(root,'src/pkmsvv-mega-gacha.js'),'utf8');
 const f=fixture();
 assert.match(mega,/if\(isMega\)\{[\s\S]*?openFeature\?\.\('mega_spin'\)/);
 assert.match(mega,/if\(G\.PKMSVVPippiGuide\?\.openFeature\?\.\('mega_spin'\)\)return;/);
 assert.equal(f.guide.openFeature('mega_spin'),true);
 assert.match(f.elements.line.textContent,/100 Điểm Arena/);
 while(f.guide.isOpen)f.guide.next();
 assert.equal(f.guide.openFeature('mega_spin'),false);
});

test('legacy Psyduck save hears the canonical cousin guide until Chapter 5, never rewrites starter',()=>{
 const f=fixture();f.save.starter=54;f.save.partner=150;
 assert.equal(f.guide.open('starter'),true);assert.match(f.elements.line.textContent,/Em họ/);
 while(f.guide.isOpen)f.guide.next();f.save.pkmsvvChapter5Seen=true;
 assert.equal(f.guide.open('starter',{replay:true}),true);assert.doesNotMatch(f.elements.line.textContent,/Em họ/);
 assert.equal(f.save.starter,54);assert.equal(f.save.partner,150);
});
