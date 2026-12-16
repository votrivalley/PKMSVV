'use strict';
// Explicit local-only V4 preview. Never included by an ordinary 3.x build.
const fs=require('node:fs'),path=require('node:path');
function install(game,env=process.env){
 if(env.PKMSVV_V4_PREVIEW!=='1')return false;
 if(env.PKMSVV_LAN_BUILD!=='1'||env.PKMSVV_WEB_TEST_APPROVED==='1'||env.PKMSVV_PUBLIC_WEB_APPROVED==='1'||
   (env.GITHUB_REF&&env.GITHUB_REF!=='refs/heads/feature/v4-endgame-20261215'))throw Error('V4 preview requires isolated LAN development build');
 const root=path.resolve(__dirname,'..'),ui=path.join(game,'js/ui'),dev=path.join(game,'dev.html');
 const cjs=fs.readFileSync(path.join(root,'src/v4/prestige-core.cjs'),'utf8'),end='module.exports=createPrestigeCore();';
 if(cjs.split(end).length!==2)throw Error('Unexpected Prestige module export');
 fs.writeFileSync(path.join(ui,'pkmsvv-v4-prestige-core.js'),'(function(){\n'+cjs.replace(end,'G.PKMSVVPrestigeV4=createPrestigeCore();')+'\n})();\n');
 fs.copyFileSync(path.join(root,'src/v4/prestige-store.js'),path.join(ui,'pkmsvv-v4-prestige-store.js'));
 fs.copyFileSync(path.join(root,'src/v4/box-preview.js'),path.join(ui,'pkmsvv-v4-box-preview.js'));
 const html=fs.readFileSync(dev,'utf8'),anchor='<script defer src="js/ui/pkmsvv-dynamax-visual.js"></script>';
 if(html.split(anchor).length!==2||html.includes('pkmsvv-v4-box-preview.js'))throw Error('Unexpected V4 preview script anchor');
 fs.writeFileSync(dev,html.replace(anchor,anchor+'\n<script defer src="js/ui/pkmsvv-v4-prestige-core.js"></script>\n<script defer src="js/ui/pkmsvv-v4-prestige-store.js"></script>\n<script defer src="js/ui/pkmsvv-v4-box-preview.js"></script>'));
 return true;
}
module.exports={install};
