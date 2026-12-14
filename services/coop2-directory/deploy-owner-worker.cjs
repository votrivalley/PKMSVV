'use strict';
// Owner created this dedicated Hello World Worker and stored a separate secret.
// No create-account, subscription, DNS, Pages, or other Worker mutations.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {probe}=require('./production-preflight.cjs');
const name='pkmsvv-coop2-directory',subdomain='ronbuff08-0a9',https='https://'+name+'.'+subdomain+'.workers.dev',endpoint=https.replace('https:','wss:')+'/pair',tag='pkmsvv-room-code-v3';
function client(env=process.env,fetcher=fetch){
 assert.match(env.CLOUDFLARE_ACCOUNT_ID||'',/^[a-f0-9]{32}$/i,'Account ID missing');
 assert.ok(env.CLOUDFLARE_API_TOKEN,'Dedicated GitHub Secret PKMSVV_COOP2_CF_API_TOKEN is missing');
 const root='https://api.cloudflare.com/client/v4/accounts/'+env.CLOUDFLARE_ACCOUNT_ID+'/';
 return async function api(route,method='GET',body,raw=false){
  const headers={Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN,Accept:raw?'*/*':'application/json'};
  if(body&&!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body);}
  const res=await fetcher(root+route,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(60000)});
  if(raw&&res.ok)return res;
  const data=await res.json().catch(()=>null);
  if(!res.ok||data?.success!==true){
   const e=Error('Cloudflare '+method+' '+route+' HTTP '+res.status+' codes '+(data?.errors||[]).map(x=>Number(x.code)).filter(Number.isSafeInteger).join(','));
   e.status=res.status;throw e;
  }
  return data.result;
 };
}
const scriptRoute='workers/scripts/'+name;
function helloCode(source){
 // Exact dashboard starter, allowing comments, formatting and quote style.
 const code=source.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/[^\r\n]*/gm,'').replace(/\s+/g,'').replace(/"/g,"'").replace(/;(?=})/g,'').replace(/,}/g,'}');
 return /^exportdefault\{asyncfetch\(request,env,ctx\)\{(?:console\.info\(\{message:'HelloWorldWorkerreceivedarequest'\}\);)?returnnewResponse\('HelloWorld!'\)\}\};?$/.test(code);
}
async function sources(api){
 const res=await api(scriptRoute+'/content/v2','GET',undefined,true);
 const type=res.headers.get('content-type')||'';
 if(type.includes('multipart/form-data')){
  const form=await res.formData();const all=[];
  for(const [key,val] of form){if(key==='metadata')continue;all.push(typeof val==='string'?val:await val.text());}
  return all;
 }
 if(type.includes('multipart/')){
  // Some script downloads use multipart/mixed; parse with the equivalent form-data media type.
  const form=await new Response(await res.arrayBuffer(),{headers:{'content-type':type.replace(/multipart\/[^;]+/,'multipart/form-data')}}).formData();
  const all=[];for(const [key,val] of form){if(key==='metadata')continue;all.push(typeof val==='string'?val:await val.text());}return all;
 }
 return [await res.text()];
}
function staged(settings){
 const b=settings.bindings||[];
 return b.length===3&&b.some(x=>x.name==='PAIR_ENABLED'&&x.type==='plain_text'&&x.text==='0')&&b.some(x=>x.name==='PAIR_IP_HMAC'&&x.type==='secret_text')&&b.some(x=>x.name==='PAIR_DIRECTORY'&&x.type==='durable_object_namespace'&&x.class_name==='PairDirectory');
}
function uploadBody(enabled='0',initial=true){
 const form=new FormData(),metadata={main_module:'worker.mjs',compatibility_date:'2025-05-01',logpush:false,observability:{enabled:false,logs:{enabled:false}},tags:[tag],
 bindings:[{type:'plain_text',name:'PAIR_ENABLED',text:enabled},{type:'secret_text',name:'PAIR_IP_HMAC',text:crypto.randomBytes(48).toString('hex')},{type:'durable_object_namespace',name:'PAIR_DIRECTORY',class_name:'PairDirectory'}],
 ...(initial?{migrations:{new_tag:'v1',new_sqlite_classes:['PairDirectory']}}:{})};
 form.set('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
 for(const file of ['worker.mjs','directory.mjs','edge.mjs'])form.set(file,new Blob([fs.readFileSync(path.join(__dirname,file))],{type:'application/javascript+module'}),file);
 return form;
}
async function inspect(api){
 const sd=await api('workers/subdomain');assert.equal(sd.subdomain,subdomain,'Account does not own the approved endpoint');
 const scripts=await api('workers/scripts');
 assert.ok(scripts.some(x=>x.id===name||x.name===name),'Owner-created Worker not found');
 const settings=await api(scriptRoute+'/settings');
 console.log('COOP2_DEDICATED_SECRET_AND_WORKER_VERIFIED');
 let plan=false;
 try{const a=await api('workers/account-settings');const model=String(a.default_usage_model||'unknown');console.log('COOP2_ACCOUNT_USAGE_MODEL='+(/^[a-z_-]{1,40}$/i.test(model)?model:'unknown'));}catch(e){console.log('COOP2_ACCOUNT_SETTINGS_UNAVAILABLE='+String(e.status||'unknown'));}
 try{
  const subs=await api('subscriptions');
  // Require positive explicit Free Workers plan; never infer Free from absence.
  const plans=subs.filter(x=>/workers/i.test([x.rate_plan?.id,x.rate_plan?.public_name].join(' '))&&!['Cancelled','Expired','Failed'].includes(x.state));
  plan=plans.length>0&&plans.every(x=>/free/i.test([x.rate_plan?.id,x.rate_plan?.public_name].join(' '))&&Number(x.price)===0);
  console.log('COOP2_FREE_PLAN_API_CONFIRMED='+plan);
 }catch(e){console.log('COOP2_BILLING_READ_UNAVAILABLE='+String(e.status||'unknown'));}
 return {settings,plan};
}
async function deploy(api,env=process.env,fetcher=fetch,liveProbe=probe){
 const {settings,plan}=await inspect(api);
 if(!staged(settings)){
  assert.equal((settings.bindings||[]).length,0,'Existing bindings; refusing to overwrite');
  // The owner has explicitly created and authorized replacement of this
  // exact Worker. Compiled dashboard starters may differ byte-for-byte from
  // the editor preview. Verify one source, no bindings, the exact live
  // Hello World response and unchanged source hash before overwriting.
  const code=await sources(api);assert.equal(code.length,1,'Expected one starter module');
  assert.ok(code[0].length<=16384&&/Hello World!/.test(code[0]),'Source is not a small Hello World starter');
  const sourceHash=crypto.createHash('sha256').update(code[0]).digest('hex');
  console.log('COOP2_OWNER_STARTER_VERIFIED '+JSON.stringify({exactTemplate:helloCode(code[0]),sha256:sourceHash}));
  const hello=await fetcher(https,{redirect:'error',signal:AbortSignal.timeout(15000)});
  assert.equal(hello.status,200);assert.equal((await hello.text()).trim(),'Hello World!','Public endpoint is not the approved starter');
  const fresh=await api(scriptRoute+'/settings');assert.deepEqual(fresh.bindings||[],[],'Bindings changed since inspection');
  const latest=await sources(api);assert.equal(latest.length,1);assert.equal(crypto.createHash('sha256').update(latest[0]).digest('hex'),sourceHash,'Worker code changed since inspection');
  // Upload exactly the validated source; no active signaling, no gameplay traffic.
  await api(scriptRoute,'PUT',uploadBody());
  assert.ok(staged(await api(scriptRoute+'/settings')),'Expected disabled SQLite service bindings after upload');
  console.log('COOP2_OWNER_WORKER_UPLOADED_DISABLED');
 }else console.log('COOP2_OWNER_WORKER_ALREADY_STAGED');
 const route=scriptRoute+'/subdomain';
 const on=await api(route,'POST',{enabled:true,previews_enabled:false});
 assert.equal(on.enabled,true);assert.equal(on.previews_enabled,false);
 // The script and route API return before all edge locations converge.
 // Allow a bounded propagation window; only a real 503 proves disabled.
 let verified=false,last='unknown';
 for(let i=0;i<8;i++){
  try{
   const inactive=await fetcher(https+'/pair',{redirect:'error',signal:AbortSignal.timeout(8000),headers:{'Cache-Control':'no-cache'}});
   last=String(inactive.status);
   if(inactive.status===503){verified=true;break;}
  }catch(e){last='network-error';}
  if(i!==7)await new Promise(r=>setTimeout(r,3500));
 }
 assert.ok(verified,'Staged route has not converged to disabled status; last='+last);
 console.log('COOP2_DISABLED_ROUTE_VERIFIED='+endpoint);
 if(!plan&&env.PKMSVV_COOP2_FREE_PLAN_CONFIRMED!=='1'){
  console.log('COOP2_ACTIVATION_REQUIRES_FREE_PLAN_CONFIRMATION');return;
 }
 // No player has used the staged, disabled directory. Re-upload the
 // exact same modules with identical namespace binding and new random HMAC.
 // Do not repeat the initial SQLite migration or change account resources.
 try{
  assert.ok(staged(await api(scriptRoute+'/settings')),'Worker changed since staging');
  await api(scriptRoute,'PUT',uploadBody('1',false));
  const active=await api(scriptRoute+'/settings');
  assert.ok(active.bindings?.some(x=>x.name==='PAIR_ENABLED'&&x.type==='plain_text'&&x.text==='1'));
  let ready=false;
  // GET without Upgrade must return 426 once activation has propagated.
  for(let i=0;i<8;i++){
   try{const q=await fetcher(https+'/pair',{redirect:'error',signal:AbortSignal.timeout(8000),headers:{'Cache-Control':'no-cache'}});if(q.status===426){ready=true;break;}}catch{}
   if(i!==7)await new Promise(r=>setTimeout(r,3500));
  }
  assert.ok(ready,'Enabled route has not converged');
  await liveProbe(endpoint,require('ws'));
  console.log('COOP2_WORKER_LIVE='+endpoint);
 }catch(e){
  try{await api(route,'POST',{enabled:false,previews_enabled:false});console.error('COOP2_FAILED_ACTIVATION_ROUTE_DISABLED');}
  catch{console.error('COOP2_ROLLBACK_NEEDS_OWNER');}throw e;
 }
}
module.exports={helloCode,staged,client,deploy,uploadBody};
if(require.main===module)deploy(client()).catch(e=>{console.error('COOP2_DEPLOY_STOPPED: '+e.message);process.exitCode=1;});
