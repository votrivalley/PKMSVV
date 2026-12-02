'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startServer}=require('../lan-server/server.cjs');
const rel='game/js/ui/pkmsvv-raid-local-capability.js';
const fallback='window.PKMSVVRaidHostCapability=null;\n';
test('local Raid capability is explicit, no-cache and requires a compatible build',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-raid-capability-'));
 try{
  const open=options=>startServer({root,host:'127.0.0.1',port:0,...options});
  assert.throws(()=>open({raidPilot:true,raidAuto:true}),/compatible compiled/);
  const marker=path.join(root,rel);fs.mkdirSync(path.dirname(marker),{recursive:true});fs.writeFileSync(marker,fallback);
  assert.throws(()=>open({raidAuto:true}),/explicit Raid/);
  for(const [options,expected] of [[{},null],[{raidPilot:true},{protocol:1,auto:false}],[{raidPilot:true,raidAuto:true},{protocol:1,auto:true}]]){
   const server=await open(options);
   try{
    const url='http://127.0.0.1:'+server.port+'/'+rel+'?v=qa';
    const r=await fetch(url);
    assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/application\/javascript/);
    assert.equal(r.headers.get('cache-control'),'no-store');
    assert.equal(await r.text(),'window.PKMSVVRaidHostCapability='+JSON.stringify(expected)+';\n');
    assert.equal(await (await fetch(url,{method:'HEAD'})).text(),'');
    assert.equal((await fetch(url,{method:'POST'})).status,405);
   }finally{await server.close();}
  }
  assert.equal(fs.readFileSync(marker,'utf8'),fallback,'static marker must remain disabled');
  fs.writeFileSync(marker,'invalid');
  assert.throws(()=>open({raidPilot:true,raidAuto:true}),/compatible compiled/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
