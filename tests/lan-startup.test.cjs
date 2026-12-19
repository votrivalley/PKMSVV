'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {startOnAvailablePort,launchUrl}=require('../desktop/lan-startup.cjs');
test('Electron loads /game/ directly (avoids ERR_ABORTED by '/' page redirect)',()=>{
 assert.equal(launchUrl(37816),'http://127.0.0.1:37816/game/');
 assert.equal(launchUrl(37817),'http://127.0.0.1:37817/game/');
 assert.throws(()=>launchUrl(0),/invalid/);
});
test('Busy port fallback allows second Host without killing unrelated processes',async()=>{
 const attempts=[],fake=async({port})=>{
  attempts.push(port);
  if(port===37816){const e=new Error('busy');e.code='EADDRINUSE';throw e;}
  return {port,addresses:['192.168.1.168']};
 };
 const result=await startOnAvailablePort(fake,{root:'/tmp/game',ports:[37816,37817]});
 assert.deepEqual(attempts,[37816,37817]);assert.equal(result.server.port,37817);
 assert.equal(result.fallback,true);
});
test('Unexpected server errors are reported, not hidden by port retry',async()=>{
 const fake=async()=>{const e=new Error('bad resources');e.code='ENOENT';throw e;};
 await assert.rejects(()=>startOnAvailablePort(fake,{root:'bad'}),/bad resources/);
});
test('If all reserved ports busy user sees practical error',async()=>{
 const fake=async()=>{const e=new Error('in use');e.code='EADDRINUSE';throw e;};
 await assert.rejects(()=>startOnAvailablePort(fake,{root:'bad',ports:[37816,37817]}),/37816, 37817/);
});

test('Windows launcher stays in native EXE window and never opens browser',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'..','desktop/lan-main.cjs'),'utf8');
 assert.match(src,/autoHideMenuBar:true/);
 assert.match(src,/show:!smokeTest/,'Smoke test remains hidden; player EXE remains visible');
 assert.match(src,/fullscreen:!smokeTest/,'Player EXE must start fullscreen, hidden smoke remains windowed');
 assert.doesNotMatch(src,/explorer\.exe|Browser fallback/);
 assert.doesNotMatch(src,/paypalme|ko-fi\.com|shell\.openExternal/,'Removed donation links must not open externally');
 const handler=src.match(/win\.webContents\.setWindowOpenHandler\((\(\)=>\(\{action:'deny'\}\))\);/);
 assert.ok(handler,'Every external window must be denied');
 const deny=require('node:vm').runInNewContext(handler[1]);
 for(const url of ['https://www.paypal.com/','https://ko-fi.com/','https://example.invalid/','http://127.0.0.1:37816/game/','file:///tmp/example'])assert.equal(deny({url}).action,'deny',url);
 assert.match(src,/Game UI ready after/);
});

const {loadGameWindow}=require('../desktop/lan-startup.cjs');
function windowFixture({error,ready=[true],url='http://127.0.0.1:37816/game/'}={}){let calls=0;return{loadURL:async()=>{if(error)throw error;},isDestroyed:()=>false,webContents:{getURL:()=>url,executeJavaScript:async()=>ready[Math.min(calls++,ready.length-1)]},get calls(){return calls;}};}
const startupPolicy=url=>url==='http://127.0.0.1:37816/game/';
test('Expected startup reload cancellation requires an actual ready game at a trusted URL',async()=>{
 let clock=0;const w=windowFixture({error:Object.assign(Error('aborted'),{errno:-3,code:'ERR_ABORTED'}),ready:[false,true]});
 const result=await loadGameWindow(w,'http://127.0.0.1:37816/game/',{allowed:startupPolicy,now:()=>clock,sleep:async ms=>{clock+=ms;}});
 assert.equal(result.cancelled,true);assert.equal(w.calls,2);
});
test('Real startup failures and unexpected navigation remain errors',async()=>{
 await assert.rejects(()=>loadGameWindow(windowFixture({error:Object.assign(Error('missing'),{code:'ENOENT'})}),launchUrl(37816),{allowed:startupPolicy}),/missing/);
 await assert.rejects(()=>loadGameWindow(windowFixture({error:{errno:-3},url:'https://example.invalid/'}),launchUrl(37816),{allowed:startupPolicy}),/Unexpected game navigation/);
});
test('Cancelled startup with no game DOM fails within the bounded readiness window',async()=>{
 let clock=0;await assert.rejects(()=>loadGameWindow(windowFixture({error:{errno:-3},ready:[false]}),launchUrl(37816),{allowed:startupPolicy,timeout:200,now:()=>clock,sleep:async ms=>{clock+=ms;}}),/within 200ms/);assert.equal(clock,200);
});

test('Usable game with an unfinished image load can connect, but the old Host cannot count as ready',async()=>{
 const {EventEmitter}=require('node:events');let clock=0,url='http://127.0.0.1:37817/game/';const c=new EventEmitter();c.getURL=()=>url;c.executeJavaScript=async()=>true;
 const win={isDestroyed:()=>false,webContents:c,loadURL(){return new Promise(()=>{});}};
 const result=await loadGameWindow(win,launchUrl(37816),{allowed:u=>u.startsWith('http://127.0.0.1:'),timeout:500,now:()=>clock,sleep:async ms=>{clock+=ms;if(clock>=200){url=launchUrl(37816);c.emit('dom-ready');}}});
 assert.equal(clock,200);assert.equal(result.url,launchUrl(37816));assert.equal(c.listenerCount('dom-ready'),0);
});
test('Main-frame load that never resolves and never supplies a game still times out',async()=>{
 let clock=0;const w=windowFixture({ready:[false]});w.loadURL=()=>new Promise(()=>{});
 await assert.rejects(()=>loadGameWindow(w,launchUrl(37816),{allowed:startupPolicy,timeout:200,now:()=>clock,sleep:async ms=>{clock+=ms;}}),/within 200ms/);
});

test('Initial empty URL is allowed until trusted navigation commits, and main frame readiness bypasses pending images',async()=>{
 const {EventEmitter}=require('node:events');let clock=0,url='';const c=new EventEmitter();c.getURL=()=>url;
 c.executeJavaScript=()=>new Promise(()=>{});let checks=0;c.mainFrame={executeJavaScript:async()=>{checks++;return true;}};
 const win={isDestroyed:()=>false,webContents:c,loadURL(){return new Promise(()=>{});}};
 const result=await loadGameWindow(win,launchUrl(37816),{allowed:startupPolicy,timeout:500,now:()=>clock,sleep:async ms=>{clock+=ms;url=launchUrl(37816);c.emit('dom-ready');}});
 assert.equal(result.url,launchUrl(37816));assert.equal(checks,1);assert.equal(clock,100);
});

test('Normal PC enables verified Raid capability without a QA flag',()=>{
 const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../desktop/lan-main.cjs'),'utf8');
 assert.match(src,/raidPilot=fs\.readFileSync\(path\.join\(root,'game\/js\/ui\/pkmsvv-raid-local-capability\.js'\),'utf8'\)/);
 assert.match(src,/startServer\(\{\.\.\.options,towerPilot:true,raidPilot,raidAuto:raidPilot\}\)/);
 assert.doesNotMatch(src,/const raidPilot=process\.argv\.includes/);
});
