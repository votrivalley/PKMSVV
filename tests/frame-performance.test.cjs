'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const changes=[];
require('../scripts/patch-frame-performance.cjs')((file,from,to)=>changes.push({file,from,to}));
const change=key=>changes.find(c=>c.from.includes(key)).to;
function frame(options={}){
 const calls=[];
 const context={state:'playing',real:.1,speedK:1,battleSpeedK:1,authorizedExtraTime:0,
  document:{hidden:false},G:{PKMSVVForgetSkill:{blocksSolo:()=>options.block}},
  update(dt){calls.push(dt);if(options.pause)context.state='levelup';},...options};
 vm.runInNewContext(change('const baseDt')+'\nconst dt=baseDt*speedK*battleSpeedK;\n'+change('blocksSolo'),context);
 return {elapsed:calls.reduce((a,b)=>a+b,0),calls,extra:context.authorizedExtraTime};
}
test('10–120 Hz clocks, capped stalls, pause and speed accounting',()=>{
 for(const fps of [10,12,15,20,25,30,45,60,90,120]){
  const f=frame({real:1/fps});
  assert.ok(Math.abs(f.elapsed*fps-1)<1e-9);
  assert.ok(f.calls.length<=3&&f.calls.every(dt=>dt<=1/30+1e-9));
 }
 assert.equal(frame({real:30}).calls.length,3);
 assert.equal(frame({real:-1}).elapsed,0);
 assert.equal(frame({state:'paused'}).elapsed,0);
 assert.equal(frame({block:true,battleSpeedK:1.5}).extra,0);
 const interrupted=frame({battleSpeedK:1.5,pause:true});
 assert.equal(interrupted.calls.length,1);
 assert.ok(Math.abs(interrupted.extra-1/60)<1e-9);
 assert.ok(Math.abs(frame({battleSpeedK:1.5}).elapsed-.15)<1e-9);
 assert.ok(frame({document:{hidden:true}}).elapsed<=1/30);
});
// Run with a prepared native checkout (or the unmodified upstream modules).
function source(file){
 let s=fs.readFileSync(path.join(process.env.PKMSVV_FRAME_ROOT||path.resolve(__dirname,'../vendor/pokesurvivor'),file),'utf8').replaceAll('\r\n','\n');
 for(const c of changes.filter(c=>c.file===file))if(!s.includes(c.to)&&s.includes(c.from))s=s.replace(c.from,c.to);
 return s;
}
test('30 minutes of simulated particle churn stays bounded and expires completely',()=>{
 const G={Settings:{fx:2},Sprites:{PX:2},PKMSVVEngineP0:{}};
 const code=source('js/entities/fx.js');
 assert.match(code,/partsKept/);
 vm.runInNewContext(code,{G});
 let peak=0;
 for(let i=0;i<30*60*30;i++){
  for(let n=0;n<12;n++)G.FX.px(20,30,'white',{life:n%2?.25:.5});
  G.FX.update(1/30);
  peak=Math.max(peak,G.FX.count);
 }
 assert.ok(peak>0&&peak<=192);
 G.FX.update(1);assert.equal(G.FX.count,0);
});
test('allocation failure keeps base sprites and a visible projectile and backs off flash creation',()=>{
 let attempts=0,draws=0;
 const G={Settings:{touch:true}},document={createElement(){attempts++;return {getContext:()=>null}}};
 const ctx={G,document};
 vm.runInNewContext(source('js/core/sprites.js'),ctx);
 const img={width:128,height:128};
 assert.equal(G.Sprites.white(img),img);
 assert.equal(G.Sprites.graphicsPressure,true);
 assert.equal(G.Sprites.white(img),img);
 assert.equal(attempts,1);
 vm.runInNewContext(source('js/entities/vfx.js'),ctx);
 G.VFX.draw({save(){},translate(){},restore(){},fillRect(){draws++}},'ball','normal',0,0);
 assert.equal(draws,1);
});
test('Solo Judgment uses local authority and only remote teammates interpolate',()=>{
 const logic=source('js/systems/judgment.js');
 assert.match(logic,/if \(authority\(\)\) \{\s*arceusTick\(dt\)/);
 const authority=logic.match(/const authority = (.*?);/)[1];
 for(const [active,isHost,expected] of [[false,false,true],[true,true,true],[true,false,false]])
  assert.equal(vm.runInNewContext(authority,{G:{Coop:{active,isHost}}})(),expected);
});
