'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const m=require('../src/pkmsvv-bundle-staleness.js');
const page=v=>'<link rel="stylesheet" href="css/pkmsvv-box-stage1.css?v='+v+'">';
test('stale only when both builds expose different tokens',()=>{
 assert.equal(m.isStale(page('aaaaaaaaaaaa'),page('bbbbbbbbbbbb')),true);
 assert.equal(m.isStale(page('aaaaaaaaaaaa'),page('AAAAAAAAAAAA')),false);
 assert.equal(m.isStale('<html></html>',page('bbbbbbbbbbbb')),false,'no token in bundle: stay silent');
 assert.equal(m.isStale(page('aaaaaaaaaaaa'),''),false);
});
test('web, Full LAN and offline are handled safely',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-bundle-staleness.js'),'utf8');
 assert.match(src,/PKMSVVUpdater/);
 assert.doesNotMatch(src,/DB\.save|localStorage\.setItem\('ps\./);
 const android=fs.readFileSync(path.join(__dirname,'../scripts/prepare-android.cjs'),'utf8');
 assert.match(android,/pkmsvv-bundle-staleness\.js/);
 assert.match(android,/connect-src \\?'self\\?' https:\/\/pkmsvv-web\.pages\.dev/);
});
test('mobile touch-target and footer-overlap CSS ships with the modal navigation stylesheet',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-modal-navigation-qa.css'),'utf8');
 assert.match(css,/min-height:44px/);
 assert.match(css,/pkmsvv-v15-nav>\.box\{padding-bottom:64px!important\}/);
});
test('landscape-only policy: manifest and portrait notice',()=>{
 assert.match(fs.readFileSync(path.join(__dirname,'../scripts/prepare-web.cjs'),'utf8'),/manifest\.orientation='landscape'/);
 assert.match(fs.readFileSync(path.join(__dirname,'../src/pkmsvv-modal-navigation-qa.css'),'utf8'),/orientation:portrait\) and \(pointer:coarse\)[\s\S]*xoay ngang/);
});
test('old-save PokéBox banner out-ranks the generic dark-text rule',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-box-hub.css'),'utf8');
 assert.match(css,/#pkmsvv-pokebox-overlay#pkmsvv-pokebox-overlay \.pkmbx-panel \.pkmbx-legacy-migration>strong\{color:#ffe6a2!important\}/);
 assert.match(css,/\.pkmbx-legacy-migration>span\{color:#f5faf8!important\}/);
});
test('phone rotation hint leaves touch targets accessible and fades out',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-modal-navigation-qa.css'),'utf8');
 assert.match(css,/html::after\{[^}]*Rotate your phone[^}]*pointer-events:none[^}]*animation:pkmsvv-rotate-hint/);
 assert.match(css,/@keyframes pkmsvv-rotate-hint[^@]*visibility:hidden/);
});
