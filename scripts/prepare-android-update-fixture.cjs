'use strict';
// Creates an OLD debug-visible client fixture in CI only. Never distribute it.
const fs=require('node:fs'),path=require('node:path');
if(process.env.CI!=='true')throw Error('Android update fixture is CI-only');
const config=require('../config/android-release-build.json'),gradle='android/app/build.gradle',cap='android/app/src/main/assets/capacitor.config.json',manifest='android/app/src/main/AndroidManifest.xml';
let g=fs.readFileSync(gradle,'utf8');g=g.replace(/versionCode\s+\d+/,'versionCode '+config.previousVersionCode);fs.writeFileSync(gradle,g);
const c=JSON.parse(fs.readFileSync(cap,'utf8'));c.android={...(c.android||{}),webContentsDebuggingEnabled:true};fs.writeFileSync(cap,JSON.stringify(c));
let xml=fs.readFileSync(manifest,'utf8');xml=xml.replace(/<application\b/,'<application android:debuggable="true"');fs.writeFileSync(manifest,xml);
console.log('Prepared OLD Android QA fixture only; player update APK was already verified and copied separately.');
