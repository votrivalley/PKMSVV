'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/lan/wifi-bus.js'),'utf8').split('\n(()=>{\n const wifiEnabled=')[0];
function cfg({protocol='http:',hostname='127.0.0.1',metas={},scope='directory'}={}){
 const G={};const c=vm.createContext({G,location:{protocol,hostname},document:{querySelector(s){return metas[s.match(/name="([^"]+)"/)?.[1]]||null;}}});
 vm.runInContext(source,c);
 return JSON.parse(JSON.stringify(G.PKMSVVWifiPairing.iceConfiguration(scope)));
}
const normal={'coop2-directory-v3-lab':{content:'ws://127.0.0.1:12345/pair',dataset:{stun:'cloudflare'}}};
const raid={'coop2-raid-lab':{content:'ws://127.0.0.1:12345/pair',dataset:{protocol:'3',stun:'cloudflare'}}};
const no={iceServers:[],iceTransportPolicy:'all'},yes={iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],iceTransportPolicy:'all'};
test('only explicit directory-scope v3 lab opts into pinned STUN',()=>{
 assert.deepEqual(cfg({metas:normal}),yes);assert.deepEqual(cfg({metas:raid}),yes);
 for(const scope of ['lan','manual','repair','arbitrary',''])assert.deepEqual(cfg({metas:normal,scope}),no);
 assert.deepEqual(cfg(),no);assert.deepEqual(cfg({metas:normal,protocol:'https:'}),no);
 assert.deepEqual(cfg({metas:normal,hostname:'example.test'}),no);
 assert.deepEqual(cfg({metas:{...normal,'coop2-lab':{}}}),no);
 assert.deepEqual(cfg({metas:{'coop2-raid-lab':{...raid['coop2-raid-lab'],dataset:{protocol:'2',stun:'cloudflare'}}}}),no);
});
test('reject arbitrary STUN/TURN address and untrusted directory endpoint',()=>{
 for(const stun of ['turn:evil.invalid','stun:evil.invalid','true','1',''])assert.deepEqual(cfg({metas:{'coop2-directory-v3-lab':{...normal['coop2-directory-v3-lab'],dataset:{stun}}}}),no);
 for(const content of ['wss://evil.invalid/pair','ws://127.0.0.1:12345/pair?x=1','ws://localhost:12345/pair','ws://192.168.0.2:12345/pair'])assert.deepEqual(cfg({metas:{'coop2-directory-v3-lab':{...normal['coop2-directory-v3-lab'],content}}}),no);
});
