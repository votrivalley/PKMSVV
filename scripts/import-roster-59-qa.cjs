'use strict';
// Local/ephemeral noncommercial QA only. Source artwork is NOT vendored,
// redistributed, uploaded to Actions artifacts or enabled in player builds.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const manifest=require('../data/qa/roster-59-3ds-manifest.json');
const WANT=['Idle','Walk','Attack','Hurt','Faint'],root=path.resolve(__dirname,'..');
const ensure=(ok,msg)=>{if(!ok)throw Error('Roster 59: '+msg);};
function blobHash(data){return crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');}
function checkManifest(m=manifest){
 ensure(m.schema===1&&m.packs.length===59,'manifest count');
 const seen=new Set(),regionalIds=new Set(),webIds=new Set();
 for(const p of m.packs){
  const d=p.mon.dex;
  ensure(Number.isInteger(d)&&d>0&&d<=1025&&!seen.has(d),'duplicate/invalid national '+d);seen.add(d);
  ensure(p.mon.name&&p.mon.types?.length>=1&&p.mon.types.length<=2&&p.mon.types.every(t=>/^[a-z]+$/.test(t)),'species name/type '+d);
  ensure([p.mon.hp,p.mon.spd,p.mon.atk,p.mon.pa,p.mon.sa,p.mon.df,p.mon.sd,p.mon.bst].every(x=>Number.isFinite(x)&&x>0),'stats '+d);
  ensure(p.sprite.sh===1&&[0,1,2].includes(p.sprite.s)&&Object.keys(p.sprite.a).length===5,'sprite flags '+d);
  ensure(Object.keys(p.assets).length===10,'ten actual sheets '+d);
  for(const a of WANT)for(const shiny of [false,true]){
   const g=(shiny?p.sprite.sa?.[a]:null)||p.sprite.a[a],name=(shiny?'s/':'')+a+'.png',asset=p.assets[name];
   ensure(g&&g.r===8&&[g.w,g.h,g.n].every(x=>Number.isInteger(x)&&x>0&&x<=255)&&g.d.length===g.n&&g.d.every(x=>Number.isInteger(x)&&x>0&&x<=255)&&Number.isFinite(g.ax)&&Number.isFinite(g.ay),'frame geometry '+d+'/'+name);
   ensure(asset&&/^[a-f0-9]{40}$/.test(asset.sha)&&Number.isInteger(asset.size)&&asset.size>0,'pinned blob '+d+'/'+name);
  }
 }
 for(const r of m.regionalMapping){
  ensure(Number.isInteger(r.dex)&&r.dex>1025&&!regionalIds.has(r.dex)&&Number.isInteger(r.id)&&r.id>1025&&!webIds.has(r.id)&&r.num>=1&&r.num<=1025,'regional map collision');
  regionalIds.add(r.dex);webIds.add(r.id);
 }
 return seen;
}
function readVerified(file,hash,size){
 const bytes=fs.readFileSync(file);
 ensure((size===undefined||bytes.length===size)&&blobHash(bytes)===hash,'source digest mismatch: '+file);
 return bytes;
}
async function validateSheet(bytes,g,label,sharp=require('sharp')){
 const image=sharp(bytes,{limitInputPixels:20000000});
 const info=await image.metadata();
 ensure(info.format==='png'&&info.width===g.w*g.n&&info.height===g.h*g.r,'frame grid '+label+' '+info.width+'x'+info.height+' expected '+g.w*g.n+'x'+g.h*g.r);
 const {data,info:raw}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true});
 ensure(raw.channels===4,'RGBA decode '+label);
 for(let row=0;row<g.r;row++){
  let visible=false;
  for(let y=row*g.h;y<(row+1)*g.h&&!visible;y++)for(let x=0;x<raw.width;x++)if(data[(y*raw.width+x)*4+3]){visible=true;break;}
  ensure(visible,'empty direction '+row+' '+label);
 }
 return {width:info.width,height:info.height,directions:g.r};
}
function stageSource(source,game){
 const ids=checkManifest();
 const git=args=>execFileSync('git',['-C',source,...args],{encoding:'utf8'}).trim();
 ensure(git(['rev-parse','HEAD'])===manifest.pin&&git(['rev-parse','HEAD^{tree}'])===manifest.tree,'unexpected source commit/tree');
 readVerified(path.join(source,'src/gen/gamedata.cpp'),manifest.gamedataBlob);
 const credits=readVerified(path.join(source,'CREDITS.md'),manifest.creditsBlob).toString('utf8');
 const license=readVerified(path.join(source,'LICENSE-NONCOMMERCIAL.md'),manifest.licenseBlob).toString('utf8');
 ensure(credits.includes('Los 59 Pokémon')&&credits.includes('Pokémon Edición Reloaded')&&license.includes('Required Notice:'),'missing attribution');
 const dexPath=path.join(game,'js/data/pokedex.js'),metaPath=path.join(game,'js/data/sprites-meta.js');
 const dexText=fs.readFileSync(dexPath,'utf8'),metaText=fs.readFileSync(metaPath,'utf8');
 const G={};vm.runInNewContext(dexText,{G});vm.runInNewContext(metaText,{G});
 const missing=Array.from({length:1025},(_,i)=>i+1).filter(d=>!G.DEX_BY[d]);
 ensure(missing.length===59&&missing.every(d=>ids.has(d))&&G.DEX.length===966,'base roster changed; no ID overwrite');
 for(const d of ids)ensure(!G.SPRITE_META[d]&&!G.DEX_BY[d],'metadata/identity collision '+d);
 return {credits,license,dexPath,metaPath,dexText,metaText};
}
async function install(source,game){
 const plan=stageSource(source,game),assetsRoot=path.join(game,'assets/pokemon'),stage=fs.mkdtempSync(path.join(assetsRoot,'.roster59-'));
 const installed=[],report=[];
 const expectedNotice=manifest.notice+'\n\n'+plan.credits+'\n\n'+plan.license+'\n';
 const notice=path.join(assetsRoot,'ROSTER-59-QA-CREDITS.txt');
 try{
  // Verify ALL 590 sheets before adding any new species or modifying files.
  for(const p of manifest.packs){
   const d=p.mon.dex,folder=path.join(stage,String(d));fs.mkdirSync(path.join(folder,'s'),{recursive:true});
   for(const [name,asset] of Object.entries(p.assets)){
    const bytes=readVerified(path.join(source,'assets-src/pokemon',String(d),name),asset.sha,asset.size);
    const shiny=name.startsWith('s/'),a=path.basename(name,'.png'),g=(shiny?p.sprite.sa?.[a]:null)||p.sprite.a[a];
    const dimensions=await validateSheet(bytes,g,d+'/'+name);
    fs.writeFileSync(path.join(folder,name),bytes,{flag:'wx'});
    report.push({dex:d,shiny,action:a,...dimensions,sha:asset.sha});
   }
   const dest=path.join(assetsRoot,String(d));
   if(fs.existsSync(dest)){
    // Repeat after upstream git restore is safe only for exact previous bytes.
    ensure(fs.lstatSync(dest).isDirectory()&&fs.readdirSync(dest).length===6&&fs.readdirSync(path.join(dest,'s')).length===5,'existing pack collision '+d);
    for(const [name,asset] of Object.entries(p.assets))readVerified(path.join(dest,name),asset.sha,asset.size);
   }
  }
  if(fs.existsSync(notice))ensure(fs.readFileSync(notice,'utf8')===expectedNotice,'credit collision');
  for(const p of manifest.packs){
   const dest=path.join(assetsRoot,String(p.mon.dex));if(!fs.existsSync(dest)){fs.renameSync(path.join(stage,String(p.mon.dex)),dest);installed.push(dest);}
  }
  if(!fs.existsSync(notice)){fs.writeFileSync(notice,expectedNotice,{flag:'wx'});installed.push(notice);}
  const mons=manifest.packs.map(p=>p.mon),sprites=Object.fromEntries(manifest.packs.map(p=>[p.mon.dex,p.sprite]));
  const dexSnippet='\n// PKMSVV isolated roster 59 QA: exact national IDs only.\nfor(const p of '+JSON.stringify(mons)+'){if(G.DEX_BY[p.dex])throw Error("Roster national collision");G.DEX.push(p);G.DEX_BY[p.dex]=p;}G.DEX.sort((a,b)=>a.dex-b.dex);\n';
  const metaSnippet='\n// Verified 3DS source sheets; missing Shoot/Charge use native fallback.\nfor(const [id,m] of Object.entries('+JSON.stringify(sprites)+')){if(G.SPRITE_META[id])throw Error("Roster sprite collision");G.SPRITE_META[id]=m;}\nG.PKMSVV_ROSTER_59_QA='+JSON.stringify({pin:manifest.pin,ids:mons.map(p=>p.dex),source:manifest.source})+';\n';
  try{fs.writeFileSync(plan.dexPath,plan.dexText+dexSnippet);fs.writeFileSync(plan.metaPath,plan.metaText+metaSnippet);}
  catch(e){fs.writeFileSync(plan.dexPath,plan.dexText);fs.writeFileSync(plan.metaPath,plan.metaText);throw e;}
  return {pin:manifest.pin,added:59,sheets:report.length,directionRows:report.reduce((n,r)=>n+r.directions,0),regionalMapping:manifest.regionalMapping.length,report};
 }catch(e){for(const p of installed.reverse())fs.rmSync(p,{recursive:true,force:true});throw e;}
 finally{fs.rmSync(stage,{recursive:true,force:true});}
}
async function main(){
 ensure(process.env.PKMSVV_BIG_UPDATE_QA==='1'&&process.env.PKMSVV_ROSTER_59_QA==='1','explicit isolated QA flags required');
 ensure(process.env.PKMSVV_ROSTER_SOURCE,'source checkout required');
 const result=await install(path.resolve(process.env.PKMSVV_ROSTER_SOURCE),path.join(root,'vendor/pokesurvivor'));
 const out=path.join(root,'dist/roster59-qa');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'source-report.json'),JSON.stringify(result,null,2));
 console.log('ROSTER_59_SOURCE_INSTALL_PASS='+JSON.stringify({...result,report:undefined}));
}
module.exports={checkManifest,blobHash,validateSheet,stageSource,install};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
