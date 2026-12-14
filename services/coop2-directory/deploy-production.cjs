'use strict';
// One-time dedicated Worker reservation and approved activation. Never upgrade
// a subscription, register a subdomain, modify Pages, or overwrite other Workers.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {approvedEndpoint,probe}=require('./production-preflight.cjs');
const name='pkmsvv-coop2-directory',tag='pkmsvv-room-code-v3';
function apiClient(env=process.env,fetcher=fetch){
 const account=env.CLOUDFLARE_ACCOUNT_ID,token=env.CLOUDFLARE_API_TOKEN;
 assert.match(account||'',/^[a-f0-9]{32}$/i,'Missing account configuration');
 assert.ok(token,'Missing Cloudflare deployment credential');
 const root='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/';
 return async function call(route,method='GET',body){
  const headers={Authorization:'Bearer '+token,Accept:'application/json'};
  let payload=body;
  if(body&&!(body instanceof FormData)){headers['Content-Type']='application/json';payload=JSON.stringify(body);}
  const res=await fetcher(root+route,{method,headers,body:payload,redirect:'error',signal:AbortSignal.timeout(60000)});
  const data=await res.json().catch(()=>null);
  if(!res.ok||data?.success!==true){
   const codes=(data?.errors||[]).map(e=>Number(e.code)).filter(Number.isSafeInteger);
   const err=Error('Cloudflare '+method+' '+route+' HTTP '+res.status+' codes '+codes.join(','));
   err.status=res.status;throw err;
  }
  return data.result;
 };
}
function owned(worker){
 assert.equal(worker?.name,name,'Worker name mismatch');
 assert.ok(worker.tags?.includes(tag),'Refusing to overwrite an unrecognized Worker');
 assert.equal(worker.subdomain?.enabled,false,'Worker must start disabled');
 assert.equal(worker.subdomain?.previews_enabled,false,'Preview URLs must be disabled');
 assert.equal(worker.deployed_on??null,null,'Worker already has a deployment; explicit recovery review required');
}
async function reserve(api){
 let worker;
 try{worker=await api('workers/'+name);}catch(e){if(e.status!==404&&e.status!==403)throw e;}
 if(!worker){
  // A denied metadata read is not absence: list the exact existing scripts
  // and rely on the create-only API, which must never overwrite a name.
  const scripts=await api('scripts');
  assert.ok(Array.isArray(scripts),'Cannot verify existing Worker inventory');
  assert.ok(!scripts.some(x=>x.id===name||x.name===name),'Existing Worker requires review');
  worker=await api('workers','POST',{name,logpush:false,observability:{enabled:false},subdomain:{enabled:false,previews_enabled:false},tags:[tag]});
 }
 owned(worker);
 console.log('COOP2_WORKER_RESERVED_DISABLED');
 // This public URL is safe to report, but is not evidence of active routing.
 if(worker.subdomain?.url){
  const endpoint=approvedEndpoint(worker.subdomain.url.replace(/^https:/,'wss:').replace(/\/$/,'')+'/pair');
  console.log('COOP2_RESERVED_ENDPOINT='+endpoint);
 }
 return worker;
}
function uploadBody(secret){
 const form=new FormData();
 const metadata={main_module:'worker.mjs',compatibility_date:'2025-05-01',logpush:false,observability:{enabled:false},tags:[tag],
  bindings:[{type:'plain_text',name:'PAIR_ENABLED',text:'1'},{type:'secret_text',name:'PAIR_IP_HMAC',text:secret},{type:'durable_object_namespace',name:'PAIR_DIRECTORY',class_name:'PairDirectory'}],
  migrations:{new_tag:'v1',new_sqlite_classes:['PairDirectory']}};
 form.set('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
 for(const file of ['worker.mjs','directory.mjs','edge.mjs'])form.set(file,new Blob([fs.readFileSync(path.join(__dirname,file))],{type:'application/javascript+module'}),file);
 return form;
}
async function activate(api,env,liveProbe=probe){
 assert.equal(env.PKMSVV_COOP2_FREE_PLAN_CONFIRMED,'1','Owner must verify Workers Free before activation');
 const endpoint=approvedEndpoint(env.PKMSVV_COOP2_DIRECTORY_URL);
 const worker=await reserve(api);
 assert.equal(worker.subdomain?.url?.replace(/\/$/,''),endpoint.replace(/^wss:/,'https:').replace(/\/pair$/,''),'Owner-approved endpoint differs from account endpoint');
 // The initial upload creates only SQLite DO storage and a random protected
 // HMAC key. No routes, external services, subscription APIs or paid upgrade.
 const route='scripts/'+name+'/subdomain';
 let uploadAttempted=false;
 try{
  uploadAttempted=true;
  await api('scripts/'+name,'PUT',uploadBody(crypto.randomBytes(48).toString('hex')));
  const off=await api(route,'POST',{enabled:false,previews_enabled:false});
  assert.equal(off?.enabled,false);
  const on=await api(route,'POST',{enabled:true,previews_enabled:false});
  assert.equal(on?.enabled,true);assert.equal(on?.previews_enabled,false);
  await liveProbe(endpoint,require('ws'));
  console.log('COOP2_WORKER_LIVE='+endpoint);
 }catch(e){
  if(uploadAttempted){
   try{const off=await api(route,'POST',{enabled:false,previews_enabled:false});assert.equal(off?.enabled,false);console.error('COOP2_FAILED_ACTIVATION_ROUTE_DISABLED');}
   catch{console.error('COOP2_ROLLBACK_NEEDS_OWNER: disable the dedicated Worker route in Cloudflare');}
  }
  throw e;
 }
}
module.exports={apiClient,reserve,activate,owned,uploadBody};
if(require.main===module){
 (async()=>{const api=apiClient();if(process.argv[2]==='reserve')await reserve(api);else if(process.argv[2]==='activate')await activate(api,process.env);else throw Error('Expected reserve or activate');})().catch(e=>{console.error('COOP2_DEPLOY_STOPPED: '+e.message);process.exitCode=1;});
}
