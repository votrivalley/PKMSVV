// Lab room themes for the 3DS, step 1: draws the Web's rooms (assets/coop-lab, winter-2026 plates and parts) as 400x240 PNG.
// usage: node build_lab_themes.cjs <assets dir> <winter skins dir, from scripts/build-winter-machine-skins.cjs> <out dir>   (needs sharp)
const sharp=require('sharp'),fs=require('fs'),p=require('path');
const [A,WS,O]=process.argv.slice(2),R=p.join(A,'coop-lab/research-v3');
const L=Object.fromEntries(JSON.parse(fs.readFileSync(p.join(R,'manifest.json'))).layers.map(l=>[l.id,l]));
const ids=['support','fossil','mega','berry','companion'];
const parts=[['string-lights',50,15,1400,64],['wreath',392,112,104,88],['wreath',1004,112,104,88],['tree',548,711,110,164],['gifts',843,865,108,68],['bow',79,284,84,48],['star-ribbon',899,218,66,64],['bow',1350,278,84,48],['holly',53,690,90,42],['holly',1370,690,90,42]];
(async()=>{fs.mkdirSync(O,{recursive:true});
 const svg=(n,w,h)=>sharp(p.join(A,n+'.svg'),{density:144}).resize(w,h,{fit:n.includes('plate')?'fill':'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
 const royal=i=>p.join(R,'skins',i+'-royal.png'),snow=i=>p.join(WS,i+'-winter-2026.png');
 for(const [out,plate,skin] of [['classic_snow',null,snow],['full','full-room-plate',royal],['full_snow','full-room-plate',snow],['winter','winter-room-plate',snow]]){
  const c=[...(plate?[{input:await svg(plate,1500,1049),left:0,top:0}]:[]),{input:p.join(R,'crest.png'),left:L.crest.x,top:L.crest.y}];
  for(const i of ids)c.push({input:skin(i),left:L[i].x,top:L[i].y});
  if(out==='winter')for(const [n,x,y,w,h] of parts)c.push({input:await svg(n,w,h),left:x,top:y});
  const big=await sharp(p.join(R,'backdrop.png')).composite(c).png().toBuffer();
  await sharp(big).extract({left:0,top:40,width:1500,height:900}).resize(400,240,{kernel:'lanczos3'}).removeAlpha().png().toFile(p.join(O,'room_'+out+'.png'));
 }})().catch(e=>{console.error(e);process.exit(1)});
