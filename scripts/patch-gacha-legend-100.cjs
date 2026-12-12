'use strict';
/* Approved 5★ 0.8% base odds and 150-pull hard pity.
 * The Dex defeat gate scopes G.DEX before the synchronous paid pull.
 * Never force an unavailable 5★ result into the nearest 4★ pool.
 * Preserve pending pity credit on existing saves, including values >150.
 */
const fs=require('node:fs'),path=require('node:path');
const percent=require('../config/gameplay.json').shiny.gachaLegendPercent;
if(percent!==.8)throw Error('Expected approved 0.8% Legendary odds');
function replaceOnce(s,from,to){
 if(s.split(from).length!==2)throw Error('Gacha rarity balance source drift: '+from);
 return s.replace(from,()=>to);
}
function patchGachaSource(input){
 let s=input.replace(/\r\n/g,'\n');
 const once=(from,to)=>{s=replaceOnce(s,from,to);};
 once('const RATES = [[1, 45], [2, 30], [3, 17], [4, 6.5], [5, 1.5]];',
      'const RATES = [[1, 45.7], [2, 30], [3, 17], [4, 6.5], [5, 0.8]];');
 once('const PITY_5 = 70;', 'const PITY_5 = 150;');
 // No renderable eligible species: refuse before any ticket deduction,
 // including the native 100-pull path, which internally runs 10 batches.
 once("  function pull(save, n, gen = 1, use = 't1') {",
      "  function pull(save, n, gen = 1, use = 't1') {\n    if(!G.DEX.some(p=>inBanner(p,gen)))return null;");
 once('function rollRarity(min = 1) {\n    const rates = RATES.filter(([r]) => r >= min);',
      'function rollRarity(min = 1, max = 5) {\n    const rates = RATES.filter(([r]) => r >= min && r <= max);');
 once('    save.pity[gen] = save.pity[gen] || 0;',
      '    save.pity[gen] = save.pity[gen] || 0;\n    // Private pool sees the actual unlocked Dex scoped by the gate.\n    const canLegend = pool(5,gen).length > 0;\n    const maxRarity = canLegend ? 5 : 4;');
 once('      save.pity[gen]++;\n      let want;\n      if (save.pity[gen] >= PITY_5) want = 5;\n      else if (n === 10 && i === n - 1 && !out.some(r => r.rarity >= 4)) want = rollRarity(4);\n      else want = rollRarity();',
      '      // Keep existing overflow credit intact. While 5★ is locked,\n      // normal pulls continue but pending pity cannot force repeated 4★.\n      if(canLegend || save.pity[gen] < PITY_5)save.pity[gen]++;\n      let want;\n      if (canLegend && save.pity[gen] >= PITY_5) want = 5;\n      else if (n === 10 && i === n - 1 && !out.some(r => r.rarity >= 4)) want = rollRarity(4,maxRarity);\n      else want = rollRarity(1,maxRarity);');
 return s;
}
function patchGachaUI(input){
 let s=input.replace(/\r\n/g,'\n');
 const old="    $('gacha-pity').textContent = `Tiradas sin legendaria en ${banner.name}: ${pity} / ${G.Gacha.PITY_5}`;";
 const next=`    const pityNode=$('gacha-pity'),canLegend=G.Gacha.pool(5,gen).length>0;
    const pityTr=(vi,en)=>G.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi);
    const progress=Math.min(G.Gacha.PITY_5,Math.max(0,Number(pity)||0));
    pityNode.setAttribute('translate','no');
    pityNode.textContent='Pity '+banner.name+': '+progress+' / '+G.Gacha.PITY_5;
    if(!canLegend)pityNode.textContent+=' · '+(progress>=G.Gacha.PITY_5?
      pityTr('Đã giữ bảo hiểm Huyền thoại. Mở Pokémon 5★ trong Pokédex để nhận ở lượt kế tiếp.',
             'Legendary guarantee saved. Unlock a 5★ Pokémon in the Pokédex to receive it on the next pull.'):
      pityTr('Chưa mở Pokémon 5★. Lượt thường vẫn quay 1–4★ và tích Pity.',
             'No 5★ unlocked. Ordinary pulls still draw 1–4★ and build pity.'));`;
 s=replaceOnce(s,old,next);
 return s;
}
function install(){
 const game=path.join(__dirname,'..','vendor','pokesurvivor','js');
 const gacha=path.join(game,'systems','gacha.js'),ui=path.join(game,'ui','gacha-ui.js');
 const code=patchGachaSource(fs.readFileSync(gacha,'utf8')),layout=patchGachaUI(fs.readFileSync(ui,'utf8'));
 fs.writeFileSync(gacha,code,'utf8');fs.writeFileSync(ui,layout,'utf8');
 console.log('PKMSVV_GACHA_PENDING_PITY_READY: 0.8% / 150; locked 5-star guarantee banked, normal 1-4 draws; 10x and 100x preserved');
}
if(require.main===module)install();
module.exports={patchGachaSource,patchGachaUI,install};
