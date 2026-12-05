"use strict";
// Install pinned, byte-for-byte game item sprites; never synthesize Berry art.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),source=path.join(root,'assets/berry-items');
const manifest=require('../assets/berry-items/provenance.json');
const out=path.join(root,'vendor/pokesurvivor/assets/berry');fs.mkdirSync(out,{recursive:true});
if(manifest.records.length!==10)throw Error('Expected all ten Berry items');
for(const item of manifest.records){
 const bytes=fs.readFileSync(path.join(source,item.file));
 if(crypto.createHash('sha256').update(bytes).digest('hex')!==item.sha256)throw Error('Changed original Berry sprite: '+item.id);
 fs.copyFileSync(path.join(source,item.file),path.join(out,item.file));
}
fs.copyFileSync(path.join(source,'provenance.json'),path.join(out,'provenance.json'));
console.log('Berry: installed ten pinned original game item sprites, offline and unchanged.');
