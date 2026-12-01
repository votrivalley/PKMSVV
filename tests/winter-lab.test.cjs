'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const api=require('../src/pkmsvv-winter-lab.js'),manifest=require('../assets/coop-lab/research-v3/manifest.json');
test('Winter lab uses actual room dimensions, independent bounded layers and leaves labels free',()=>{
 assert.equal(api.validate(manifest),true);assert.equal(api.parts.length,10);
 assert.equal(api.validate({...manifest,canvas:{width:1920,height:1080}}),false);
 for(const p of api.parts){
  const file=path.join(__dirname,'../assets/coop-lab/winter-2026',p.asset+'.svg');
  const raw=fs.readFileSync(file,'utf8');
  assert.match(raw,/<svg /);assert.doesNotMatch(raw,/<script|<foreignObject|<text|href=/i);
  assert.ok(raw.includes('width="'+p.w+'" height="'+p.h+'"'));
 }
 const bad=structuredClone(manifest);Object.assign(bad.labels[0],api.parts[0]);assert.equal(api.validate(bad),false);
});

test('Live-label placement moves Berry holly and refuses overlap rather than covering UI',()=>{
 const p=api.parts.find(p=>p.id==='berry-holly');
 const occupied=[{x:20,y:655,w:250,h:110}];
 const chosen=api.selectPlacement(p,occupied,12);
 assert.ok(chosen);assert.notDeepEqual(chosen,p);
 assert.ok(chosen.x>=12&&chosen.y>=12&&chosen.x+chosen.w<=1488&&chosen.y+chosen.h<=1037);
 assert.ok(chosen.x+chosen.w<=occupied[0].x-12||chosen.x>=occupied[0].x+occupied[0].w+12||chosen.y+chosen.h<=occupied[0].y-12||chosen.y>=occupied[0].y+occupied[0].h+12);
 assert.equal(api.selectPlacement(p,[{x:0,y:0,w:1500,h:1049}],12),null);
 assert.deepEqual(api.selectPlacement(p,[],12),p);
});

test('Seasonal scene plate is the exact V3 room size and uses local static artwork',()=>{
 assert.deepEqual(api.backdrop,{asset:'winter-room-plate',w:1500,h:1049});
 const raw=fs.readFileSync(path.join(__dirname,'../assets/coop-lab/winter-2026',api.backdrop.asset+'.svg'),'utf8');
 assert.match(raw,/<svg [^>]*width="1500" height="1049" viewBox="0 0 1500 1049"/);
 assert.doesNotMatch(raw,/<script|<foreignObject|<text|href=|<animate/i);
 assert.match(raw,/rugWeave/);
});

test('five dedicated event skins are independent from the original crest and purchased skin IDs',()=>{
 assert.deepEqual(api.skins,['support','fossil','mega','berry','companion']);
 for(const id of api.skins)assert.ok(manifest.layers.some(x=>x.id===id));
 const source=fs.readFileSync(path.join(__dirname,'../scripts/build-winter-machine-skins.cjs'),'utf8');
 assert.match(source,/id\+'-winter-2026\.png'/);
 assert.match(source,/changed\/opaque/);
});

test('background is independent of seasonal machine skins and requires five genuinely maxed machines',()=>{
 assert.deepEqual(api.themes,['classic','full','winter']);
 const save={},machine={status:(_,id)=>({unlocked:true,stats:[{level:id==='mega'?4:5,max:5}]})};
 assert.equal(api.maxedCount(save,machine),4);
 assert.equal(api.resolveTheme('full',4,true),'classic');
 assert.equal(api.resolveTheme('full',5,false),'full');
 assert.equal(api.resolveTheme('winter',0,true),'winter');
 assert.equal(api.resolveTheme('winter',5,false),'classic');
 assert.equal(api.resolveTheme('classic',5,true),'classic');
 assert.equal(api.resolveTheme(null,0,true),'winter');
 assert.equal(api.resolveTheme(null,5,false),'classic');
 assert.equal(api.maxedCount(save,{status:()=>({unlocked:true,stats:[]})}),0);
 assert.equal(api.maxedCount(save,{status:()=>({unlocked:false,stats:[{level:5,max:5}]})}),0);
 const raw=fs.readFileSync(path.join(__dirname,'../assets/coop-lab/winter-2026/full-room-plate.svg'),'utf8');
 assert.match(raw,/width="1500" height="1049" viewBox="0 0 1500 1049"/);
 assert.doesNotMatch(raw,/<script|<foreignObject|<text|href=|<animate/i);
});

test('background preview shares only actual room ambiance and verified legacy furniture patches',()=>{
 const {ambientIds,repairs}=require('../scripts/build-research-background-previews.cjs');
 assert.deepEqual(ambientIds,['wall-lights','wall-left-wreath','wall-right-wreath','floor-tree','floor-gifts']);
 assert.ok(ambientIds.every(id=>api.parts.some(p=>p.id===id)));
 assert.deepEqual(repairs.map(p=>[p.file,p.left,p.top,p.width,p.height]),[['companion-basic-floor.png',925,670,146,102],['support-basic-wall.png',64,350,465,12]]);
});
