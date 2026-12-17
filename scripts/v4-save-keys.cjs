'use strict';
const fs=require('node:fs'),path=require('node:path');
// Run after the LAN packer copies late UI scripts and bundles the core.
// Only quoted storage keys, never save fields, profile IDs or export formats.
function isolate(game){
 const js=path.join(game,'js'),app=path.join(js,'app.min.js');
 if(!fs.readFileSync(app,'utf8').includes('v4-alpha.ps.save.'))throw Error('Not an isolated V4 build');
 const keys=/(["'\x60])(?=ps\.(?:session|accounts|save\.|cloud\.|migrated\.)|pkmsvv\.(?:safe\.|preimport\.|giftcodes\.|giftNotice\.))/g;
 for(const rel of fs.readdirSync(js,{recursive:true}).filter(f=>f.endsWith('.js'))){
  const file=path.join(js,rel),old=fs.readFileSync(file,'utf8'),updated=old.replace(keys,'$1v4-alpha.');
  if(old!==updated)fs.writeFileSync(file,updated);
 }
}
module.exports={isolate};
