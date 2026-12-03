'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const lock=require('../config/release-30-frozen.json');
const {verify}=require('../scripts/verify-release-30-frozen.cjs');
const fixture=()=>({files:lock.site.files,bytes:lock.site.bytes,hashes:{...lock.site.hashes},artwork:lock.artwork.map(g=>({scope:g.scope,files:g.after}))});
test('accept the frozen QA inventory, not distribution authority',()=>{assert.equal(verify(lock,fixture()),true);assert.throws(()=>verify({...lock,approvedForDistribution:true},fixture()));});
test('reject missing files and differing byte totals',()=>{const a=fixture();a.files--;assert.throws(()=>verify(lock,a));const b=fixture();b.bytes++;assert.throws(()=>verify(lock,b));});
test('reject changed engine or other pinned file',()=>{for(const rel of Object.keys(lock.site.hashes)){const a=fixture();a.hashes[rel]='0'.repeat(64);assert.throws(()=>verify(lock,a));}});
test('reject missing or reduced artwork inventories',()=>{const a=fixture();a.artwork.pop();assert.throws(()=>verify(lock,a));const b=fixture();b.artwork[0].files--;assert.throws(()=>verify(lock,b));});
