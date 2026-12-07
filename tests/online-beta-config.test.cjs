'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateOnlineBeta}=require('../scripts/online-beta-config.cjs');
const config={
  "projectId": "pkmsvv-online-beta-test",
  "authDomain": "pkmsvv-online-beta-test.firebaseapp.com",
  "apiKey": "AIzaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "appId": "1:123456:web:abc123",
  "databaseURL": "https://pkmsvv-online-beta-test-default-rtdb.asia-southeast1.firebasedatabase.app"
};
const env={PKMSVV_ONLINE_BETA:'1',PKMSVV_ONLINE_BETA_PROJECT_ID:config.projectId,PKMSVV_ONLINE_BETA_CONFIG_JSON:JSON.stringify(config)};
test('only the dedicated project and its own hosting origins are allowed',()=>{
 const out=validateOnlineBeta({...env,PKMSVV_ALLOWED_HOSTS:'pkmsvv-b84d2.web.app,pkmsvv-web.pages.dev'});
 assert.equal(out.firebase.projectId,config.projectId);
 assert.deepEqual(out.hosts,[config.projectId+'.web.app',config.projectId+'.firebaseapp.com']);
});
test('no legacy configuration fallback',()=>{
 assert.throws(()=>validateOnlineBeta({...env,PKMSVV_ONLINE_BETA_CONFIG_JSON:'',PKMSVV_FIREBASE_CONFIG_JSON:JSON.stringify(config)}));
 assert.throws(()=>validateOnlineBeta({...env,PKMSVV_ONLINE_BETA_PROJECT_ID:'pkmsvv-b84d2'}));
});
test('reject mixed project, Auth, Realtime Database and storage',()=>{
 for(const patch of [{projectId:'pkmsvv-b84d2'},{authDomain:'pkmsvv-b84d2.firebaseapp.com'},{databaseURL:'https://pkmsvv-b84d2-default-rtdb.firebaseio.com'},{storageBucket:'pkmsvv-b84d2.appspot.com'}]){
  assert.throws(()=>validateOnlineBeta({...env,PKMSVV_ONLINE_BETA_CONFIG_JSON:JSON.stringify({...config,...patch})}));
 }
});
test('offline flags fail closed',()=>{
 for(const key of ['PKMSVV_LOCAL_PWA','PKMSVV_LAN_BUILD','PKMSVV_WEB_PREVIEW','PKMSVV_STANDALONE_AI']){
  assert.throws(()=>validateOnlineBeta({...env,[key]:'1'}));
 }
 assert.throws(()=>validateOnlineBeta({...env,PKMSVV_ONLINE_BETA:'0'}));
});
