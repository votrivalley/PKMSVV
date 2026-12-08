'use strict';
/* 5-star (Legend grade) 0.8% base odds, 150-pull hard pity.
 * Preserve 10-pull guaranteed >=4-star, ×100 batching and old save.pity.
 * Transfer the difference from pinned 1.5% to 1★; no other tier changes.
 */
const fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'..','vendor','pokesurvivor','js','systems','gacha.js');
const percent=require('../config/gameplay.json').shiny.gachaLegendPercent;
if(percent!==.8)throw Error('Expected approved 0.8% Legendary odds');
let s=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
function once(from,to){
 if(s.split(from).length!==2)throw Error('Gacha rarity balance source drift: '+from);
 s=s.replace(from,to);
}
once('const RATES = [[1, 45], [2, 30], [3, 17], [4, 6.5], [5, 1.5]];',
     'const RATES = [[1, 45.7], [2, 30], [3, 17], [4, 6.5], [5, 0.8]];');
once('const PITY_5 = 70;', 'const PITY_5 = 150;');
fs.writeFileSync(file,s,'utf8');
console.log('PKMSVV Gacha: 5★ base 0.8%, guaranteed by 150th roll without 5★; 10-pull and saved pity intact.');
