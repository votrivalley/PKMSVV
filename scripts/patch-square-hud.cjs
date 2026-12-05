'use strict';
const fs=require('node:fs'),path=require('node:path');
function apply(base){
 const file=path.join(base,'js/ui/hud.js');let s=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
 const patch=(a,b)=>{if(s.split(a).length!==2)throw Error('Square HUD anchor changed: '+a.slice(0,80));s=s.replace(a,b);};
 patch('    const S = 54, GAP = 9;\n    const n = Math.max(1, pl.slots.length);',
 '    const squareHUD = G.PKMSVVSquareHUD.layout(w,h,sa);\n    G.PKMSVVSquareHUD.sync(ctx,w,h,squareHUD);\n    const S = squareHUD ? squareHUD.size : 54, GAP = squareHUD ? squareHUD.gap : 9;\n    const n = squareHUD ? 8 : Math.max(1, pl.slots.length);');
 patch("    const pb = touch && G.Touch.spot('bar');","    const pb = !squareHUD && touch && G.Touch.spot('bar');");
 patch("    const BOND = '#ff8ad8';","    if(squareHUD){sx=squareHUD.x;sy=squareHUD.y;}\n    const BOND = '#ff8ad8';");
 patch('const C = 22, P = (S - C * 2) / 3;','const C = squareHUD ? Math.min(22,Math.floor((S-6)/2)) : 22, P = (S - C * 2) / 3;');
 patch('      const x=dp?', '      const x=squareHUD?squareHUD.manual.x:dp?');
 patch('      const y=dp?', '      const y=squareHUD?squareHUD.manual.y:dp?');
 patch('if(touch){\n        const sa=G.Touch.safeArea()', 'if(touch||squareHUD){\n        const sa=G.Touch.safeArea()');
 patch('const bs=49,bx=dx+ds+9+bs<=w-5?', 'const bs=49,bx=squareHUD?squareHUD.orb.x:dx+ds+9+bs<=w-5?');
 patch('const by=G.U.clamp(dy+(ds-bs)/2,5,h-bs-5);','const by=squareHUD?squareHUD.orb.y:G.U.clamp(dy+(ds-bs)/2,5,h-bs-5);');
 patch('const bx = sx + totalW + 12, by = sy + S / 2 - 12;','const bx = squareHUD ? squareHUD.item.x+S+8 : sx + totalW + 12, by = squareHUD ? squareHUD.item.y-30 : sy + S / 2 - 12;');
 patch('const ix = sx - S - 18, iy = sy;','const ix = squareHUD ? squareHUD.item.x : sx - S - 18, iy = squareHUD ? squareHUD.item.y : sy;');
 fs.writeFileSync(file,fs.readFileSync(path.join(__dirname,'../src/pkmsvv-square-hud.js'),'utf8')+'\n'+s);
 const run=path.join(base,'js/ui/run-ui.js');s=fs.readFileSync(run,'utf8');
 patch('    if (!G.Funding || !G.Funding.url) return false;','    return false; // Owner: voluntary support lives only in Settings > Donate.');
 fs.writeFileSync(run,s);
}
if(require.main===module)apply(path.join(__dirname,'../vendor/pokesurvivor'));
module.exports={apply};
