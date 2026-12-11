'use strict';
// Reproducible, pinned non-commercial SpriteCollab assets; no replacement of unrelated species.
// Koraidon: pixel-exact palette adaptation of existing native indexed sheets.
// Miraidon: authentic Low Power Normal + Shiny art, all seven native actions.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),vm=require('node:vm');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..'),manifest=require('../data/qa/raid-gen9-sprite-manifest.json');
const ACTIONS=['Idle','Walk','Attack','Charge','Shoot','Hurt','Faint'];
const need=(ok,label)=>{if(!ok)throw Error('Raid Gen9 sprites: '+label);};
const blobHash=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function verified(b,record,label){need(Buffer.isBuffer(b)&&b.length===record.size&&blobHash(b)===record.sha,'pinned file mismatch '+label);return b;}
async function download(pack,name){
 const rec=pack.files[name];need(rec&&/^[a-f0-9]{40}$/.test(rec.sha)&&Number.isSafeInteger(rec.size)&&rec.size>0&&rec.size<=1000000,'bad manifest '+name);
 const url='https://raw.githubusercontent.com/'+manifest.source+'/'+manifest.pin+'/'+pack.path+'/'+name;
 let last;
 for(let i=0;i<3;i++)try{
  const r=await fetch(url,{signal:AbortSignal.timeout(40000),redirect:'error',headers:{'User-Agent':'PKMSVV-pinned-sprite-build'}});
  need(r.ok,'HTTP '+r.status+' '+name);
  return verified(Buffer.from(await r.arrayBuffer()),rec,pack.path+'/'+name);
 }catch(e){last=e;console.warn('Gen9 asset retry',i+1,pack.path,name,e.message);}
 throw last;
}
async function mapLimit(items,fn,limit=6){
 let i=0;const out=Array(items.length);
 await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{while(i<items.length){const n=i++;out[n]=await fn(items[n]);}}));return out;
}
function parseXml(xml){
 const tags=(s,key)=>s.match(new RegExp('<'+key+'>([^<]+)</'+key+'>'))?.[1];
 const result={s:Number(tags(xml,'ShadowSize')),a:{}};
 need([0,1,2].includes(result.s),'bad shadow size');
 for(const m of xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)){
  const b=m[1],name=tags(b,'Name');if(!ACTIONS.includes(name))continue;
  const w=Number(tags(b,'FrameWidth')),h=Number(tags(b,'FrameHeight')),d=[...b.matchAll(/<Duration>(\d+)<\/Duration>/g)].map(x=>Number(x[1]));
  need(Number.isInteger(w)&&w>0&&w<=256&&Number.isInteger(h)&&h>0&&h<=256&&d.length>0&&d.length<=64&&d.every(x=>x>0&&x<=255),'invalid '+name+' XML');
  result.a[name]={w,h,n:d.length,r:8,d};
 }
 need(ACTIONS.every(a=>result.a[a]),'XML is missing action');return result;
}
async function decode(b,g,label){
 const im=sharp(b,{limitInputPixels:16000000}),meta=await im.metadata();
 need(meta.format==='png'&&meta.width===g.w*g.n&&meta.height===g.h*8&&g.r===8,'8-direction geometry '+label);
 const {data,info}=await im.ensureAlpha().raw().toBuffer({resolveWithObject:true});need(info.channels===4,'RGBA '+label);
 for(let r=0;r<8;r++){
  let nonempty=false;for(let y=r*g.h;y<(r+1)*g.h&&!nonempty;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]){nonempty=true;break;}
  need(nonempty,'empty direction '+r+' '+label);
 }
 return {data,info};
}
async function anchor(shadow,g,label){
 const {data,info}=await sharp(shadow,{limitInputPixels:16000000}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 need(info.width===g.w*g.n&&info.height===g.h*8&&info.channels===4,'shadow geometry '+label);
 let xsum=0,ysum=0,n=0;
 for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++)if(data[(y*info.width+x)*4+3]>40){xsum+=x;ysum+=y;n++;}
 need(n>0,'missing ground anchor '+label);
 return {ax:Math.round(xsum/n*10)/10,ay:Math.round(ysum/n*10)/10};
}
async function recolor(b,g,palette,label){
 const {data,info}=await decode(b,g,label+' Normal'),out=Buffer.from(data);let changed=0;
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const hex=data.subarray(i,i+3).toString('hex'),color=palette[hex];
  if(color){Buffer.from(color,'hex').copy(out,i);changed++;}
 }
 need(changed>0,'no changed body/feather pixels '+label);
 const png=await sharp(out,{raw:{width:info.width,height:info.height,channels:4}}).png({compressionLevel:9}).toBuffer();
 const decoded=await decode(png,g,label+' Shiny');
 need(decoded.data.equals(out),'lossy palette conversion '+label);
 for(let i=3;i<data.length;i+=4)need(data[i]===decoded.data[i],'changed alpha '+label);
 return {png,changed};
}
async function install(game){
 need(manifest.schema===1&&manifest.source==='PMDCollab/SpriteCollab'&&/^[a-f0-9]{40}$/.test(manifest.pin),'manifest');
 const dexPath=path.join(game,'js/data/pokedex.js'),metaPath=path.join(game,'js/data/sprites-meta.js'),creditsPath=path.join(game,'CREDITS.md');
 const originalMeta=fs.readFileSync(metaPath,'utf8'),credits=fs.readFileSync(creditsPath,'utf8');
 const G={};vm.runInNewContext(fs.readFileSync(dexPath,'utf8'),{G});vm.runInNewContext(originalMeta,{G});
 need(G.DEX_BY[1007]?.name==='Koraidon'&&G.DEX_BY[1008]?.name==='Miraidon','national identity missing');
 const k=G.SPRITE_META[1007],oldM=G.SPRITE_META[1008];
 need(k&&!k.sh&&ACTIONS.every(a=>k.a[a])&&oldM?.sh===1&&!oldM.a.Charge&&!oldM.a.Shoot,'unexpected pinned starting geometry');
 const assets=path.join(game,'assets/pokemon'),kDest=path.join(assets,'1007','s'),mDest=path.join(assets,'1008');
 need(!fs.existsSync(kDest)&&fs.existsSync(mDest),'existing sprite collision');
 const stage=fs.mkdtempSync(path.join(assets,'.raid-gen9-')),kStage=path.join(stage,'k'),mStage=path.join(stage,'m'),backup=path.join(stage,'old-m');
 fs.mkdirSync(kStage);fs.mkdirSync(path.join(mStage,'s'),{recursive:true});
 let kMoved=false,mMoved=false,mBacked=false,wroteMeta=false,wroteCredits=false;
 try{
  const report=[];
  for(const a of ACTIONS){
   const b=fs.readFileSync(path.join(assets,'1007',a+'.png'));need(blobHash(b)===manifest.koraidon.blobs[a],'Koraidon source drift '+a);
   const {png,changed}=await recolor(b,k.a[a],manifest.koraidon.palette,'1007/'+a);
   fs.writeFileSync(path.join(kStage,a+'.png'),png,{flag:'wx'});report.push({dex:1007,shiny:true,action:a,changed});
  }
  const all=[];
  for(const [key,pack] of Object.entries({normal:manifest.normal,shiny:manifest.shiny}))for(const name of Object.keys(pack.files))all.push({key,pack,name});
  const files={normal:{},shiny:{}};
  await mapLimit(all,async x=>{files[x.key][x.name]=await download(x.pack,x.name);});
  const normal=parseXml(files.normal['AnimData.xml'].toString('utf8')),shiny=parseXml(files.shiny['AnimData.xml'].toString('utf8'));
  for(const [key,geom] of Object.entries({normal,shiny})){
   for(const a of ACTIONS){
    const b=files[key][a+'-Anim.png'],g=geom.a[a];await decode(b,g,'1008/'+key+'/'+a);
    Object.assign(g,await anchor(files[key][a+'-Shadow.png'],g,'1008/'+key+'/'+a));
    fs.writeFileSync(path.join(mStage,key==='shiny'?'s':'',a+'.png'),b,{flag:'wx'});
    report.push({dex:1008,shiny:key==='shiny',action:a,sha:manifest[key].files[a+'-Anim.png'].sha});
   }
  }
  const diff=Object.fromEntries(ACTIONS.filter(a=>JSON.stringify(normal.a[a])!==JSON.stringify(shiny.a[a])).map(a=>[a,shiny.a[a]]));
  const newM={s:normal.s,a:normal.a,sh:1,hv:1,...(Object.keys(diff).length?{sa:diff}:{})};
  const newK={...k,sh:1};
  const marker={pin:manifest.pin,koraidon:'custom-palette',miraidon:'Low Power',metadata:{1007:newK,1008:newM}};
  const notice='\n\n## PKMSVV Gen 9 Raid sprite adaptations (noncommercial)\n'+
   'Koraidon: '+manifest.koraidon.credit+'\nOriginal source: https://github.com/'+manifest.koraidon.source+'/tree/'+manifest.koraidon.pin+'/assets/pokemon/1007\n'+
   'Shiny palette adaptation by Votri Valley, inspired by the SpriteCollab Shiny portrait; no claim that this is an official SpriteCollab battle sheet. Existing Faint uses the upstream Hurt sheet.\n'+
   'Miraidon Low Power Normal and Shiny: https://github.com/'+manifest.source+'/tree/'+manifest.pin+'/sprite/1008/0001\n'+
   'CC BY-NC 4.0: https://creativecommons.org/licenses/by-nc/4.0/\nSource contributor records:\nNormal:\n'+files.normal['credits.txt'].toString('utf8')+'\nShiny:\n'+files.shiny['credits.txt'].toString('utf8')+'\n';
  fs.renameSync(kStage,kDest);kMoved=true;
  fs.renameSync(mDest,backup);mBacked=true;fs.renameSync(mStage,mDest);mMoved=true;
  fs.writeFileSync(metaPath,originalMeta+'\n// Verified Gen 9 Raid upgrade; national IDs unchanged.\nG.SPRITE_META[1007]='+JSON.stringify(newK)+';\nG.SPRITE_META[1008]='+JSON.stringify(newM)+';\nG.PKMSVVRaidGen9Art='+JSON.stringify(marker)+';\n');wroteMeta=true;
  fs.writeFileSync(creditsPath,credits+notice);wroteCredits=true;
  const result={pin:manifest.pin,source:manifest.source,sheets:report.length,report,marker};console.log('RAID_GEN9_SPRITES_PASS='+JSON.stringify(result));return result;
 }catch(e){
  if(wroteMeta)fs.writeFileSync(metaPath,originalMeta);
  if(wroteCredits)fs.writeFileSync(creditsPath,credits);
  if(kMoved)fs.rmSync(kDest,{recursive:true,force:true});
  if(mMoved)fs.rmSync(mDest,{recursive:true,force:true});
  if(mBacked)fs.renameSync(backup,mDest);
  throw e;
 }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
module.exports={ACTIONS,blobHash,parseXml,recolor,decode,install};
if(require.main===module)install(path.join(root,'vendor/pokesurvivor')).catch(e=>{console.error(e);process.exitCode=1;});
