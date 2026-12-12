'use strict';
// Report-only release packaging checks. No game or binary publication.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),site=path.join(root,'dist/lan'),mode=process.argv[2];
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function file(root,rel){const p=path.join(root,rel);assert.ok(fs.statSync(p).isFile()&&fs.statSync(p).size>0,'Missing '+rel);return p;}
function walk(dir,base=dir){
 const files=[];
 for(const item of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,item.name);
  if(item.isDirectory())files.push(...walk(p,base));
  else{assert.ok(item.isFile(),'Unexpected non-file in package '+p);files.push({rel:path.relative(base,p).split(path.sep).join('/'),size:fs.statSync(p).size});}
 }
 return files;
}
function sameTree(from,to){
 const entries=walk(from);for(const {rel,size} of entries){
  const a=path.join(from,rel),b=path.join(to,rel);
  assert.equal(fs.statSync(b).size,size,'Size differs '+rel);
  assert.equal(digest(a),digest(b),'Bytes differ '+rel);
 }return entries.length;
}
const files=['game/index.html','game/js/app.min.js','ai/game/index.html','game/js/ui/pkmsvv-raid-local-capability.js','game/js/ui/pkmsvv-legendary-raid-qa.js','game/js/ui/pkmsvv-raid-lan-qa.js','game/js/ui/pkmsvv-raid-party-qa.js','game/assets/pokemon/150025/Idle.png','game/assets/pokemon/500037/Idle.png'];
const {raidInventory}=require('./raid-release-inventory.cjs');
const {bosses,variants,sheets:raidSheets}=raidInventory();
const hashes=Object.fromEntries([...files,...raidSheets].map(rel=>[rel,digest(file(site,rel))]));
const marker='window.PKMSVVRaidHostCapability=null;\n';
assert.equal(fs.readFileSync(path.join(site,files[3]),'utf8'),marker);
assert.match(fs.readFileSync(path.join(site,files[2]),'utf8'),/<base href="\/game\/">/);
const appSha=hashes[files[1]];
const passedSha=process.env.PKMSVV_FINAL_NATIVE_SHA;
assert.equal(process.env.PKMSVV_MEGA_SPRITE_PACK,'1','Full reviewed Mega pack is mandatory for final packaging');
assert.match(passedSha||'',/^[a-f0-9]{64}$/,'Expected digest from green same-run native QA is required');
assert.equal(appSha,passedSha,'Package differs from the same-run green integrated build');
const report={commit:process.env.GITHUB_SHA,baseline:process.env.GITHUB_SHA,integratedRun:Number(process.env.GITHUB_RUN_ID),sameRunIntegratedMatch:true,fullMegaPackRequired:true,mode,qaOnly:true,publicDeploy:false,raidBosses:bosses,raidVariants:variants,raidSheets:raidSheets.length,hashes};
if(mode==='web'){
 const all=walk(site),total=all.reduce((s,e)=>s+e.size,0),max=all.reduce((a,b)=>a.size>b.size?a:b);
 assert.ok(all.length<=20000,'Pages file limit: '+all.length);
 assert.ok(max.size<=25*1024*1024,'Pages single-file limit: '+max.rel);
 assert.ok(total>15*1024*1024&&all.length>1000,'Incomplete static site');
 assert.ok(!fs.existsSync(path.join(site,'sw.js')),'Unexpected old service worker');
 Object.assign(report,{files:all.length,bytes:total,largest:max,raidTransport:'disabled on static site; Solo/AI remain available',routes:['/game/','/ai/game/']});
}else if(mode==='windows'){
 const out=path.join(root,'dist/lan-windows'),resources=path.join(out,'win-unpacked/resources/lan-site');
 const executables=fs.readdirSync(out).filter(n=>n.endsWith('.exe'));
 assert.equal(executables.length,1,'Expected one portable executable');
 const exe=file(out,executables[0]);
 const count=sameTree(site,resources);
 Object.assign(report,{verifiedResourceFiles:count,exe:{name:executables[0],bytes:fs.statSync(exe).size,sha256:digest(exe)},nativeSmoke:'separate workflow step, required'});
}else if(mode==='android'||mode==='android-signed'){
 const web=path.join(root,'mobile/www'),cfg=JSON.parse(fs.readFileSync(path.join(root,'capacitor.config.json'),'utf8'));
 assert.equal(cfg.appId,'com.votrivalley.pkmsvv.fulllan');
 assert.equal(cfg.server.androidScheme,'https');
 const html=fs.readFileSync(file(web,'index.html'),'utf8');
 assert.match(html,/src="js\/ui\/pkmsvv-raid-local-capability\.js/);
 assert.doesNotMatch(html,/src="\/game\/js\/ui\/pkmsvv-raid-local-capability\.js/);
 assert.equal(fs.readFileSync(file(web,'js/ui/pkmsvv-raid-local-capability.js'),'utf8'),marker);
 assert.ok(!fs.existsSync(path.join(web,'ai/game/index.html')));
 const counts=Object.fromEntries(['js','css','assets','images'].map(dir=>[dir,sameTree(path.join(site,'game',dir),path.join(web,dir))]));
 if(mode==='android-signed'){
  // Existing permanent-signature verifier runs again against the exact APK.
  const apk=path.resolve(process.env.PKMSVV_QA_SIGNED_APK||''),extracted=path.resolve(process.env.PKMSVV_QA_APK_WEBROOT||'');
  assert.ok(process.env.CI==='true'&&process.env.PKMSVV_QA_SIGNED_APK&&process.env.PKMSVV_QA_APK_WEBROOT,'Signed package report is CI-only');
  assert.ok(fs.statSync(apk).isFile());assert.ok(fs.statSync(extracted).isDirectory());
  require('node:child_process').execFileSync(process.execPath,[path.join(root,'scripts/verify-android-signing.cjs'),'--apk',apk],{stdio:'inherit'});
  const packedFiles=sameTree(web,extracted);
  const identity=require('../config/android-signing-identity.json'),versionCode=require('../scripts/verify-android-signing.cjs').currentReleaseCode();
  assert.equal(versionCode,require('../config/update-channel.json').build);
  Object.assign(report,{appId:cfg.appId,scheme:cfg.server.androidScheme,verifiedResourceFiles:counts,verifiedApkFiles:packedFiles,
   apk:{bytes:fs.statSync(apk).size,sha256:digest(apk),certificateSha256:identity.certificateSha256,versionCode,debugOnly:false,permanentSignerVerified:true},
   nativeDeviceTest:false,upgradeInstallVerified:false,distributionApproved:false});
 }else{
  const apk=file(root,'android/app/build/outputs/apk/debug/app-debug.apk');
  Object.assign(report,{appId:cfg.appId,scheme:cfg.server.androidScheme,verifiedResourceFiles:counts,apk:{bytes:fs.statSync(apk).size,sha256:digest(apk),debugOnly:true,updateable:false},nativeDeviceTest:false});
 }
}else throw Error('Expected web, windows, android or android-signed report mode');
const out=path.join(root,'dist/release-30-package-qa');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(report,null,2)+'\n');
console.log('RELEASE_30_PACKAGE_QA='+JSON.stringify(report));
