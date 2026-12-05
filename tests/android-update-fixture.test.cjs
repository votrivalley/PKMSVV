'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('Old native updater fixture changes only build code and WebView inspection, preserving release safety',()=>{
 const source=fs.readFileSync(require('node:path').resolve('scripts/prepare-android-update-fixture.cjs'),'utf8'),files=new Map([['android/app/build.gradle','defaultConfig { versionCode 3000002; versionName "3.0.0" }'],['android/app/src/main/assets/capacitor.config.json',JSON.stringify({appId:'com.votrivalley.pkmsvv.fulllan',android:{}})]]);
 const writes=[];vm.runInNewContext(source,{process:{env:{CI:'true'}},require:name=>name==='node:fs'?{readFileSync:f=>{assert.ok(files.has(f),'Unexpected fixture file read '+f);return files.get(f);},writeFileSync:(f,b)=>{writes.push(f);files.set(f,b);}}:name==='node:path'?require(name):require('../config/android-release-build.json'),console:{log(){}}});
 assert.equal(writes.length,2);assert.match(files.get('android/app/build.gradle'),new RegExp('versionCode '+require('../config/android-release-build.json').previousVersionCode));assert.equal(JSON.parse(files.get('android/app/src/main/assets/capacitor.config.json')).android.webContentsDebuggingEnabled,true);assert.doesNotMatch(source,/debuggable|lintOptions|abortOnError|checkReleaseBuilds/);
});
