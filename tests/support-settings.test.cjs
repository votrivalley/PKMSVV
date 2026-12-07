'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Creator donation modules are removed from the shared build',()=>{
 for(const p of ['src/pkmsvv-support-settings.js','src/pkmsvv-support-settings.css','src/pkmsvv-support-paypal-qr.js'])assert.equal(fs.existsSync(path.join(root,p)),false,p);
 const prepare=read('scripts/prepare-game.cjs');assert.match(prepare,/remove-client-donations\.cjs/);assert.doesNotMatch(prepare,/pkmsvv-support-paypal-qr\.js|PKMSVVSupportSettings/);
 const desktop=read('desktop/lan-main.cjs');assert.doesNotMatch(desktop,/paypalme|ko-fi\.com/);assert.match(desktop,/setWindowOpenHandler\(\(\)=>\(\{action:'deny'\}\)\)/);
});
test('Shared removal preserves original boot compatibility and eliminates result solicitation',()=>{
 const game=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-no-donation-'));
 try{
 const write=(p,v)=>{const f=path.join(game,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,v)};
 write('dev.html','<button id="btn-support" class="btn small gold hidden" title="Apoyar el proyecto"></button>\n<!-- ====== Apoyar el proyecto (donaciones) ====== -->\n<section id="scr-support">old</section>\n<!-- ====== Ajustes ====== -->\nNo tiene anuncios ni compras. Se puede apoyar con donaciones voluntarias, que se usan sólo para pagar los servidores y el dominio, y que no dan ninguna ventaja en el juego.\nAuthor credit');
 write('js/data/funding.js','G.Funding={url:"https://ko-fi.com/example"}');write('js/ui/support-ui.js','G.SupportUI={open(){throw Error("old")}}');
 const bt=String.fromCharCode(96);
 write('js/ui/run-ui.js',["  /** old request */","  function askSupport(r) { return true; }","  function showOver(r, onBack) {","    $('over-stats').innerHTML = "+bt+"result","      $"+ "{askSupport(r) ? "+bt+"old"+bt+" : ''}"+bt+";","    const ask = $('over-ask');","    $('btn-again').onclick = onBack;","  }"].join('\n'));
 require('../scripts/remove-client-donations.cjs').apply(game);
 const get=p=>fs.readFileSync(path.join(game,p),'utf8'),G={};
 for(const p of ['js/data/funding.js','js/ui/support-ui.js'])vm.runInNewContext(get(p),{G});
 assert.equal(G.Funding.url,'');G.SupportUI.init();G.SupportUI.open();G.SupportUI.close();
 assert.doesNotMatch(get('dev.html'),/btn-support|scr-support|donaciones/);assert.match(get('dev.html'),/Author credit/);
 assert.doesNotMatch(get('js/ui/run-ui.js'),/askSupport|over-ask/);assert.match(get('js/ui/run-ui.js'),/btn-again/);
 // Execute the real downstream patch on the already donation-free fixture.
 // This checks build ordering, exact anchor, ordinary results, Royale results,
 // and the retained retry callback without restoring any donation markup.
 const multiplayer=read('scripts/patch-web-multiplayer.cjs');
 const blocks=multiplayer.match(/patch\('js\/ui\/run-ui\.js',[\s\S]*?\);(?=\r?\n)/g)||[];
 const resultPatch=blocks.filter(b=>b.includes('G.Royale.html'));
 assert.equal(resultPatch.length,1);
 vm.runInNewContext(resultPatch[0],{patch(rel,from,to){
  assert.equal(rel,'js/ui/run-ui.js');const parts=get(rel).split(from);
  assert.equal(parts.length,2,'downstream result anchor must exist exactly once');write(rel,parts.join(to));
 }});
 const runSource=get('js/ui/run-ui.js');assert.doesNotMatch(runSource,/askSupport|over-ask/);
 const stats={innerHTML:'',insertAdjacentHTML(where,html){assert.equal(where,'afterbegin');this.innerHTML=html+this.innerHTML;}},again={};
 const context={G:{Royale:{html:r=>r.label}},$:id=>id==='over-stats'?stats:id==='btn-again'?again:assert.fail('Unexpected DOM ID '+id)};
 vm.runInNewContext(runSource,context);
 const retry=()=>{};context.showOver({},retry);assert.equal(stats.innerHTML,'result');assert.equal(again.onclick,retry);
 context.showOver({royale:{label:'<b>Winner</b>'}},retry);assert.equal(stats.innerHTML,'<b>Winner</b>result');assert.equal(again.onclick,retry);
 }finally{fs.rmSync(game,{recursive:true,force:true})}
});
