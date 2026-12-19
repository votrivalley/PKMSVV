'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-dex-defeats-qa.js'),'utf8');
test('a refused Recruitment pull keeps its real reason instead of "not enough tickets"',()=>{
 assert.match(src,/function refuse\(text,ms\)/);
 assert.match(src,/_pkmsvvRefusal/);
 assert.match(src,/installTicketToastGuard\(\)/);
 assert.match(src,/Guest mode cannot recruit/);
 const body=src.slice(src.indexOf('function installGacha'),src.indexOf('function install()'));
 assert.doesNotMatch(body,/G\.UI\?\.toast\?\./,'every refusal inside the Gacha wrapper must go through refuse()');
});
