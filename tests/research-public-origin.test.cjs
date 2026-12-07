'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-wiki.js'),'utf8');
const from=source.indexOf(' function approvedLabV3Preview(){'),to=source.indexOf(' // Only relative files',from);
assert.ok(from>=0&&to>from);
const run=(hostname,flag,search='')=>vm.runInNewContext(source.slice(from,to)+'\napprovedLabV3Preview()', {window:{location:{hostname,search},PKMSVV_RESEARCH_V3_QA:flag},URLSearchParams});
test('Production exact origin must show V3 when the reviewed asset bundle is enabled',()=>{
 assert.equal(run('pkmsvv-web.pages.dev',true),true);
 assert.equal(run('pkmsvv-web.pages.dev',true,'?pkmsvvLabV3=0&pkmsvvLabLayers=0'),true);
 assert.equal(run('pkmsvv-web.pages.dev',false,'?pkmsvvLabV3=1'),false);
 assert.equal(run('pkmsvv-web.pages.dev.evil.example',true,'?pkmsvvLabV3=1'),false);
 assert.equal(run('unknown.example',true),false);
 for(const host of ['localhost','127.0.0.1','beta.pkmsvv-web.pages.dev','research-ui-qa.pkmsvv-web.pages.dev']){
  assert.equal(run(host,true),true);assert.equal(run(host,true,'?pkmsvvLabV3=0'),false);assert.equal(run(host,false,'?pkmsvvLabV3=1'),true);
 }
});
