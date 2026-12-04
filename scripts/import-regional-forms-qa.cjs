'use strict';
// Regional-form preview only. Canonical Web IDs are visual keys, not national
// species, ownership keys, gacha entries, player partners or legal combat IDs.
// No distribution of source art or compiled preview builds in this QA.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const {blobHash,validateSheet}=require('./import-roster-59-qa.cjs');
const speciesIds=require('../data/regional-species-identities.json');
const m=require('../data/qa/regional-forms-3ds-manifest.json'),national=require('../data/qa/roster-59-3ds-manifest.json');
const root=path.resolve(__dirname,'..'),WANT=['Idle','Walk','Attack','Hurt','Faint'];
const ensure=(ok,msg)=>{if(!ok)throw Error('Regional forms: '+msg);};
function validateManifest(manifest=m){
 ensure(manifest.schema===1&&manifest.pin===national.pin&&manifest.tree===national.tree&&manifest.packs.length===57,'pinned source/count');
 ensure(speciesIds.schema===1&&speciesIds.namespace==='pkmsvv-regional-v1'&&speciesIds.species.length===57,'independent species map');
 const publicIds=new Set();for(const f of manifest.packs){const row=speciesIds.species.find(x=>x.formId===f.id);ensure(row&&row.baseNationalDex===f.baseDex&&row.region===f.region&&row.slug===f.slug&&Number.isInteger(row.pkmsvvDex)&&row.pkmsvvDex>=1026&&row.pkmsvvDex<=1082&&!publicIds.has(row.pkmsvvDex),'public identity '+f.id);publicIds.add(row.pkmsvvDex);}
 const ids=new Set(),src=new Set(),map=new Map(national.regionalMapping.map(f=>[f.id,f]));
 for(const f of manifest.packs){
  const expected=map.get(f.id),p=f.mon;
  ensure(expected&&expected.dex===f.sourceDex&&expected.num===f.baseDex&&expected.slug===f.slug&&expected.reg===f.region&&!ids.has(f.id)&&!src.has(f.sourceDex),'stable mapping '+f.id);
  ids.add(f.id);src.add(f.sourceDex);
  ensure(p.dex===f.id&&p.baseDex===f.baseDex&&p.name===expected.name&&p.types.length>=1&&p.types.length<=2&&p.types.every(t=>/^[a-z]+$/.test(t)),'mon identity/type '+f.id);
  ensure([p.hp,p.spd,p.atk,p.pa,p.sa,p.df,p.sd,p.bst].every(x=>Number.isFinite(x)&&x>0),'stat '+f.id);
  ensure(WANT.every(a=>!!f.sprite.a[a])&&[0,1,2].includes(f.sprite.s),'mandatory animations '+f.id);
  const variants=f.sprite.sh?[false,true]:[false],actions=Object.keys(f.sprite.a);
  ensure(Object.keys(f.assets).length===variants.length*actions.length,'sheet count '+f.id);
  for(const shiny of variants)for(const a of actions){
   const g=(shiny?f.sprite.sa?.[a]:null)||f.sprite.a[a],file=(shiny?'s/':'')+a+'.png',asset=f.assets[file];
   ensure(/^(Idle|Walk|Attack|Shoot|Charge|Hurt|Faint)$/.test(a)&&g.r===8&&[g.w,g.h,g.n].every(x=>Number.isInteger(x)&&x>0&&x<=255)&&g.d.length===g.n&&g.d.every(x=>Number.isInteger(x)&&x>0&&x<=255)&&Number.isFinite(g.ax)&&Number.isFinite(g.ay),'geometry '+f.id+'/'+file);
   ensure(asset&&/^[a-f0-9]{40}$/.test(asset.sha)&&Number.isInteger(asset.size)&&asset.size>0,'asset hash '+f.id+'/'+file);
  }
 }
 return ids;
}
function verified(file,sha,size){
 const b=fs.readFileSync(file);ensure((size===undefined||b.length===size)&&blobHash(b)===sha,'source digest '+file);return b;
}
// Read only the ability table from the exact hash-verified 3DS source.
function sourceAbilities(text,packs=m.packs){
 const lines=text.split(/\r?\n/);
 const defs=lines.find(s=>s.startsWith('const AbilDef kAbils[] = ')),slots=lines.find(s=>s.startsWith('const int16_t kDexAbil['));
 ensure(defs&&slots,'ability table missing');
 const names=[...defs.matchAll(/\{"([a-z0-9-]+)",/g)].map(x=>x[1]);
 const rows=[...slots.matchAll(/\{(-?\d+),\s*(-?\d+),\s*(-?\d+)\}/g)].map(x=>x.slice(1).map(Number));
 ensure(names.length===302&&new Set(names).size===302&&rows.length===1200,'ability table layout');
 return Object.fromEntries(packs.map(f=>{
  const row=rows[f.sourceDex];
  ensure(row&&row[0]>=0&&row.every(n=>n===-1||n>=0&&n<names.length),'form ability '+f.id);
  return [f.id,row.map(n=>n<0?null:names[n])];
 }));
}
function sourceCheck(source,game){
 const ids=validateManifest();
 const git=args=>execFileSync('git',['-C',source,...args],{encoding:'utf8'}).trim();
 ensure(git(['rev-parse','HEAD'])===m.pin&&git(['rev-parse','HEAD^{tree}'])===m.tree,'source pin');
 const abilities=sourceAbilities(verified(path.join(source,'src/gen/gamedata.cpp'),m.gamedataBlob).toString('utf8'));
 const mapping=JSON.parse(verified(path.join(source,'assets-src/formas/formas.json'),m.formsBlob).toString('utf8')).formas;
 ensure(mapping.length===57&&mapping.every(f=>ids.has(f.id)),'source mapping');
 const credits=verified(path.join(source,'CREDITS.md'),m.creditsBlob).toString('utf8'),license=verified(path.join(source,'LICENSE-NONCOMMERCIAL.md'),m.licenseBlob).toString('utf8');
 ensure(credits.includes('SpriteCollab')&&credits.includes('CC BY-NC 4.0')&&license.includes('Required Notice:'),'credits');
 const metaPath=path.join(game,'js/data/sprites-meta.js'),metaText=fs.readFileSync(metaPath,'utf8'),G={};
 vm.runInNewContext(fs.readFileSync(path.join(game,'js/data/pokedex.js'),'utf8'),{G});vm.runInNewContext(metaText,{G});
 ensure(G.DEX.length===1025&&G.PKMSVV_ROSTER_59_QA&&G.DEX.every(p=>p.dex<=1025),'full national QA required');
 for(const f of m.packs)ensure(G.DEX_BY[f.baseDex]&&!G.DEX_BY[f.id]&&!G.SPRITE_META[f.id],'national/visual collision '+f.id);
 return {metaPath,metaText,credits,license,abilities};
}
async function install(source,game){
 const plan=sourceCheck(source,game),assetsRoot=path.join(game,'assets/pokemon'),stage=fs.mkdtempSync(path.join(assetsRoot,'.regional-'));
 const installed=[],report=[];
 const notice=path.join(assetsRoot,'REGIONAL-PREVIEW-QA-CREDITS.txt'),noticeText='Regional preview QA only. '+m.source+' '+m.pin+'\nSpriteCollab CC BY-NC 4.0: noncommercial, artist attribution required. No artwork redistribution implied.\n\n'+plan.credits+'\n\n'+plan.license;
 try{
  for(const f of m.packs){
   const folder=path.join(stage,String(f.id)),dest=path.join(assetsRoot,String(f.id));fs.mkdirSync(folder,{recursive:true});
   if(f.sprite.sh)fs.mkdirSync(path.join(folder,'s'));
   for(const [file,asset] of Object.entries(f.assets)){
    const bytes=verified(path.join(source,'assets-src/pokemon',String(f.sourceDex),file),asset.sha,asset.size);
    const shiny=file.startsWith('s/'),action=path.basename(file,'.png'),g=(shiny?f.sprite.sa?.[action]:null)||f.sprite.a[action];
    const dim=await validateSheet(bytes,g,f.id+'/'+file);fs.writeFileSync(path.join(folder,file),bytes,{flag:'wx'});
    report.push({id:f.id,sourceDex:f.sourceDex,action,shiny,sha:asset.sha,...dim});
   }
   if(fs.existsSync(dest)){
    const actual=fs.readdirSync(dest,{recursive:true,withFileTypes:true});
    const actualFiles=actual.filter(x=>x.isFile()).map(x=>path.relative(dest,path.join(x.parentPath||x.path,x.name))).sort();
    ensure(actual.every(x=>x.isFile()||x.isDirectory())&&JSON.stringify(actualFiles)===JSON.stringify(Object.keys(f.assets).sort()),'existing asset collision '+f.id);
    for(const [file,asset] of Object.entries(f.assets))verified(path.join(dest,file),asset.sha,asset.size);
   }
  }
  if(fs.existsSync(notice))ensure(fs.readFileSync(notice,'utf8')===noticeText,'credit collision');
  for(const f of m.packs){const dest=path.join(assetsRoot,String(f.id));if(!fs.existsSync(dest)){fs.renameSync(path.join(stage,String(f.id)),dest);installed.push(dest);}}
  if(!fs.existsSync(notice)){fs.writeFileSync(notice,noticeText,{flag:'wx'});installed.push(notice);}
  const catalog={pin:m.pin,previewOnly:true,forms:m.packs.map(({id,sourceDex,baseDex,slug,region,mon,sprite})=>({id,sourceDex,baseDex,slug,region,pkmsvvDex:speciesIds.species.find(f=>f.formId===id)?.pkmsvvDex,mon:{...mon,gen:({alola:7,galar:8,hisui:8,paldea:9})[region]},shiny:!!sprite.sh,abilities:plan.abilities[id]}))};
  const sprites=Object.fromEntries(m.packs.map(f=>[f.id,f.sprite]));
  const snippet='\n// Isolated regional preview visual IDs only. Never modify national DEX.\nfor(const [id,meta] of Object.entries('+JSON.stringify(sprites)+')){if(G.SPRITE_META[id])throw Error("Regional visual collision");G.SPRITE_META[id]=meta;}\nG.PKMSVV_REGIONAL_FORMS_QA='+JSON.stringify(catalog)+';\n';
  try{fs.writeFileSync(plan.metaPath,plan.metaText+snippet);}catch(e){fs.writeFileSync(plan.metaPath,plan.metaText);throw e;}
  return {normal:m.packs.length,shiny:m.packs.filter(f=>f.sprite.sh).length,sheets:report.length,directionRows:report.reduce((n,r)=>n+r.directions,0),previewOnly:true,report};
 }catch(e){for(const p of installed.reverse())fs.rmSync(p,{recursive:true,force:true});throw e;}
 finally{fs.rmSync(stage,{recursive:true,force:true});}
}
async function main(){
 ensure(process.env.PKMSVV_BIG_UPDATE_QA==='1'&&process.env.PKMSVV_ROSTER_59_QA==='1'&&process.env.PKMSVV_REGIONAL_FORMS_QA==='1'&&process.env.PKMSVV_ROSTER_SOURCE,'explicit isolated flags and source');
 const result=await install(path.resolve(process.env.PKMSVV_ROSTER_SOURCE),path.join(root,'vendor/pokesurvivor'));
 const out=path.join(root,'dist/roster59-qa');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'regional-source-report.json'),JSON.stringify(result,null,2));
 console.log('REGIONAL_FORMS_SOURCE_PASS='+JSON.stringify({...result,report:undefined}));
}
module.exports={validateManifest,sourceAbilities,install};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
