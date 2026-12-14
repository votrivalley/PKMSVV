'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {canonical,readPin,bundle,extendPolicy,extendHtml}=require('../scripts/coop2-production-config.cjs');
const pin='wss://pkmsvv-coop2-directory.fixture-account.workers.dev/pair';
function runtime(origin,pathname,search){
 const G={},ctx=vm.createContext({G,location:{origin,pathname,search},URLSearchParams});
 vm.runInContext(bundle(pin),ctx);return JSON.parse(JSON.stringify(G.PKMSVVCoop2Internet));
}
test('build config is disabled by default, partial and noncanonical config fails closed',()=>{
 assert.equal(readPin({}),'');assert.equal(bundle(''),'');
 assert.throws(()=>readPin({PKMSVV_COOP2_DIRECTORY_URL:pin}));
 assert.throws(()=>readPin({PKMSVV_COOP2_FREE_PLAN_CONFIRMED:'1'}));
 assert.equal(readPin({PKMSVV_COOP2_FREE_PLAN_CONFIRMED:'1',PKMSVV_COOP2_DIRECTORY_URL:pin}),pin);
 for(const bad of [pin+'?q=1',pin+'#x',pin+'/',pin.replace('wss:','ws:'),pin.replace('workers.dev','workers.dev.evil.test'),pin.replace('fixture-account','bad.test')])assert.throws(()=>canonical(bad));
});
test('only exact trusted platform routes and explicit Internet selection use the pin',()=>{
 const pair='?pkmsvvInternet=1&pkmsvvWifi=1&pkmsvvPair=3&pkmsvvMode=coop';
 const raid='?pkmsvvInternet=1&pkmsvvMode=raid';
 for(const [o,p] of [['https://pkmsvv-web.pages.dev','/ai/game/'],['https://beta.pkmsvv-web.pages.dev','/ai/game/'],['https://localhost','/index.html'],['http://127.0.0.1:37816','/game/']]){
  assert.equal(runtime(o,p,pair).selected,'pair');assert.equal(runtime(o,p,raid).selected,'raid');assert.equal(runtime(o,p,'').selected,'');
  assert.equal(runtime(o,p,pair+'&endpoint=wss://evil.test/pair').endpoint,pin);
  assert.equal(runtime(o,p,pair+'&pkmsvvInternet=0').selected,'');
  assert.equal(runtime(o,p,pair.replace('pkmsvvPair=3','pkmsvvPair=2')).selected,'');
 }
 for(const [o,p] of [['https://evil.test','/game/'],['http://127.0.0.1:39000','/game/'],['http://192.168.1.1:37816','/game/'],['https://pkmsvv-web.pages.dev','/other/']]){
  const r=runtime(o,p,pair);assert.equal(r.available,false);assert.equal(r.selected,'');assert.equal(r.endpoint,'');
 }
});
test('extend existing CSP only for the exact WSS origin; preserve other directives',()=>{
 const original="default-src 'self'; connect-src 'self' ws:; script-src 'self'";
 const changed=extendPolicy(original,pin);
 assert.equal(changed,"default-src 'self'; connect-src 'self' ws: wss://pkmsvv-coop2-directory.fixture-account.workers.dev; script-src 'self'");
 assert.equal(extendPolicy(changed,pin),changed);
 assert.throws(()=>extendPolicy("connect-src 'none'",pin));
 const html='<meta http-equiv="Content-Security-Policy" content="'+original+'">';
 assert.ok(extendHtml(html,pin).includes(changed));assert.equal(extendHtml(html,''),html);
 assert.equal(extendHtml('<head></head>',pin),'<head></head>');
});
test('ordinary and Raid clients accept the same explicit pin and manual LAN remains STUN-free',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../src/lan/wifi-bus.js'),'utf8').split('\n(()=>{\n const wifiEnabled=')[0];
 for(const selected of ['pair','raid','']){
  const G={PKMSVVCoop2Internet:{selected}},ctx=vm.createContext({G,location:{hostname:'localhost',protocol:'https:'},document:{querySelector:()=>null}});
  vm.runInContext(source,ctx);
  assert.equal(G.PKMSVVWifiPairing.iceConfiguration('directory').iceServers.length,selected?1:0);
  assert.equal(G.PKMSVVWifiPairing.iceConfiguration('lan').iceServers.length,0);
 }
});

test('explicit local fallback wins over a stale Internet invitation marker',()=>{
 const r=runtime('https://pkmsvv-web.pages.dev','/ai/game/','?pkmsvvInternet=1&pkmsvvWifi=1&pkmsvvPair=3&pkmsvvMode=coop&pkmsvvOffline=1');
 assert.equal(r.selected,'');
});
