'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {approvedEndpoint,prepare,ORIGINS}=require('../production-preflight.cjs');
test('only exact canonical owner-provided Worker endpoint is allowed',()=>{
 const good='wss://pkmsvv-coop2-directory.example-account.workers.dev/pair';
 assert.equal(approvedEndpoint(good),good);
 for(const bad of ['',undefined,'http://pkmsvv-coop2-directory.example-account.workers.dev/pair',good+'?x=1',good+'#x',good+'/',good.replace('/pair',':443/pair'),good.replace('example-account','evil.invalid'),good.replace('workers.dev','workers.dev.evil.invalid'),good.replace('pkmsvv-coop2-directory','other'),good.replace('wss://','wss://user@'),good.replace('example-account','-bad')])assert.throws(()=>approvedEndpoint(bad));
 assert.equal(ORIGINS.length,7);
});
test('staging copies exact service modules and leaves routing and activation disabled',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'coop2-disabled-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 prepare(dir);
 for(const name of ['worker.mjs','directory.mjs','edge.mjs'])assert.equal(fs.readFileSync(path.join(dir,name),'utf8'),fs.readFileSync(path.join(__dirname,'..',name),'utf8'));
 const cfg=fs.readFileSync(path.join(dir,'wrangler.toml'),'utf8');
 assert.match(cfg,/name = "pkmsvv-coop2-directory"/);
 assert.match(cfg,/workers_dev = false/);
 assert.match(cfg,/preview_urls = false/);
 assert.match(cfg,/PAIR_ENABLED = "0"/);
 assert.match(cfg,/new_sqlite_classes = \["PairDirectory"\]/);
 assert.doesNotMatch(cfg,/^routes\s*=|^account_id\s*=|^PAIR_IP_HMAC\s*=/m);
});
