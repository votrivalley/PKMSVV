'use strict';
// Single source for the real LAN research adapter and isolated browser QA.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function render(){
 const config=require('../data/pkmsvv-coop-lab-catalog.json');
 const core=fs.readFileSync(path.join(root,'src/pkmsvv-coop-lab-core.cjs'),'utf8');
 const anchor="require('../data/pkmsvv-coop-lab-catalog.json')";
 if(core.split(anchor).length!==2)throw Error('Station skin economy config anchor drift');
 const browserCore=core.replace(anchor,()=>JSON.stringify(config));
 const bundle='(function(){const module={exports:{}};\n'+browserCore+
 '\nconst E=module.exports;window.PKMSVVStationSkinEconomy=Object.freeze({...E.stationSkinEconomy,registry:E.config.stationSkins});if(window.PKMSVV_RESEARCH_MACHINE_QA===true&&window.G?.GlobalPower)window.PKMSVVResearchMachines=Object.freeze(E.createMachineUpgradeEconomy(G.GlobalPower));if(window.PKMSVV_FOSSIL_REWARDS_QA===true){window.PKMSVVCreateFossilRewardGate=E.createFossilRewardGate;window.PKMSVVCoopLabMissionAward=E.settleMixedFossil;}if(window.PKMSVV_BERRY_COINS_QA===true)window.PKMSVVCreateBerryRewardGate=E.createBerryRewardGate;const id="gold_pippi_statue";G.PKMSVVGoldenPippiEconomy=Object.freeze({item:Object.freeze({...E.config.items.find(x=>x.id===id)}),normal:E.normal,buy:(save,commit)=>E.buy(save,id,commit),equip:(save,display,commit)=>E.equip(save,"trophy",display?id:null,commit)});})();\n';
 new vm.Script(bundle,{filename:'pkmsvv-research-skin-economy-qa.js'});
 return bundle;
}
module.exports={render};
