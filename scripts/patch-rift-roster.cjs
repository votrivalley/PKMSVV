'use strict';
const fs=require('node:fs'),path=require('node:path');
function replace(s,a,b){if(s.split(a).length!==2)throw Error('Rift source anchor drift: '+a.slice(0,100));return s.replace(a,b);}
function patchRift(s){
 s=s.replace(/\r\n/g,'\n');
 const first='    let pool = G.DEX.filter(p => p.leg && G.SPRITE_META[p.dex]);';
 const last='    const mon = pool[mi];';
 const i=s.indexOf(first),j=s.indexOf(last);
 if(i<0||j<i||s.indexOf(first,i+1)>=0||s.indexOf(last,j+1)>=0)throw Error('Rift legacy selector anchor drift');
 s=s.slice(0,i)+[
  '    // Select the authoritative Rare/Epic species BEFORE creating cfg.',
  '    if (!authority()) return;',
  '    const mon = G.PKMSVVRiftRoster.pick(forceType);',
  "    if (!mon) { rift = null; asked = false; if (G.Coop.isHost) G.Coop.broadcast(['riftx']); return; }"
 ].join('\n')+s.slice(j+last.length);
 s=replace(s,'      dex: mon.dex, name: mon.name,','      dex: mon.dex, name: mon.name, pkmsvvRiftBoss: true,');
 s=replace(s,'    e.legend = true;','    e.legend = true; // legacy Rift actor role; not Legendary species rarity\n    e.pkmsvvRiftBoss = true;');
 return s;
}
function patchProgress(s){
 return replace(s.replace(/\r\n/g,'\n'),
 '    const legend = e.legend || (G.Rift.inArena && e.boss) ? e.dex : 0;',
 '    const legend = (e.legend || (G.Rift.inArena && e.boss)) && G.DEX_BY?.[e.dex]?.leg ? e.dex : 0;');
}
function install(game,project){
 const r=path.join(game,'js/systems/rift.js'),p=path.join(game,'js/systems/progress.js'),html=path.join(game,'dev.html');
 fs.writeFileSync(r,patchRift(fs.readFileSync(r,'utf8')));
 fs.writeFileSync(p,patchProgress(fs.readFileSync(p,'utf8')));
 fs.copyFileSync(path.join(project,'src/pkmsvv-rift-roster.js'),path.join(game,'js/systems/pkmsvv-rift-roster.js'));
 fs.writeFileSync(html,replace(fs.readFileSync(html,'utf8').replace(/\r\n/g,'\n'),
 '<script defer src="js/systems/rift.js"></script>',
 '<script defer src="js/systems/pkmsvv-rift-roster.js"></script>\n<script defer src="js/systems/rift.js"></script>'));
}
module.exports={install,patchRift,patchProgress};
