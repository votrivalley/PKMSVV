'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
test('Fifteen fossil item sprites are unchanged pinned source PNGs, with all four distinct Galar fragments',()=>{
 const p=require('../assets/fossil-items/provenance.json');assert.equal(p.records.length,15);const hashes=new Set();
 for(const r of p.records){const b=fs.readFileSync(require('node:path').join(__dirname,'../assets/fossil-items',r.file));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),r.sha256);assert.equal(b.readUInt32BE(16),r.width);assert.equal(b.readUInt32BE(20),r.height);assert.match(r.source,new RegExp(p.commit));hashes.add(r.sha256);}
 assert.equal(hashes.size,15);assert.equal(p.records.filter(x=>x.id.startsWith('fossilized_')).length,4);
});
