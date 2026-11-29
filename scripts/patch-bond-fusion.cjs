'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),base=path.join(root,'vendor/pokesurvivor');
const mod='js/ui/pkmsvv-bond-fusion.js';
fs.copyFileSync(path.join(root,'src/pkmsvv-bond-fusion.js'),path.join(base,mod));
function patch(file,from,to){
 const p=path.join(base,file),s=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
 if(s.split(from).length!==2)throw Error('Fusion pilot patch drift: '+file+': '+from.slice(0,100));
 fs.writeFileSync(p,s.replace(from,to));
}
const script='<script defer src="js/ui/pkmsvv-held-item-ui.js"></script>';
patch('dev.html',script,script+'\n<script defer src="'+mod+'"></script>');
// Install cleanup in the real engine lifecycle. UI modules can load
// before G.Game exists, and internal start/end calls bypass exported wrappers.
patch('js/game.js','  function startRun(coop = null) {',
 '  function startRun(coop = null) {\n    G.PKMSVVFusionPilot?.reset(pl);');
patch('js/game.js','  function endRun(dead = true) {',
 '  function endRun(dead = true) {\n    G.PKMSVVFusionPilot?.reset(pl);');
patch('js/game.js',"    toUI() { state = 'ui';",
 "    toUI() { G.PKMSVVFusionPilot?.reset(pl); state = 'ui';");
// Original Rift Bonds retain unrestricted pl.bondOptions()/pl.fuse() paths.
// Free Fusion is a separate UI action, not a replacement for earned Bonds.
const css="#scr-bond .pkmsvv-fusion-pilot-hint{\n margin:7px 0 10px;padding:9px 12px;border-radius:10px;\n background:#183e49;border:2px solid #d6b75d;color:#fff0ad;\n font:800 clamp(12px,1.8vw,15px)/1.5 \"Segoe UI\",sans-serif;\n text-align:center;overflow-wrap:anywhere\n}\n#scr-bond .pkmsvv-fusion-pilot-hint[hidden]{display:none!important}\n@media(orientation:landscape) and (max-height:430px){\n #scr-bond .pkmsvv-fusion-pilot-hint{padding:5px 8px;font-size:11px}\n}";
fs.appendFileSync(path.join(base,'css/style.css'),'\n'+css+'\n');
console.log('PKMSVV: all pairings enabled; one free Fusion per match, original Rift Bonds preserved.');
fs.appendFileSync(path.join(base,'css/style.css'),`\n.pkmsvv-fusion-recipes{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:5px;padding:6px 0}\n.pkmsvv-fusion-recipe{display:flex;align-items:center;flex-wrap:wrap;gap:5px;background:#163e50;border:1px solid #83c4c8;border-radius:8px;padding:7px;color:#fff}\n.pkmsvv-fusion-move{display:inline-flex;align-items:center;gap:5px;font-size:12px}.pkmsvv-fusion-move svg{width:20px;height:20px}.pkmsvv-fusion-recipe strong{color:#ffe47a}\n`);

fs.appendFileSync(path.join(base,'css/style.css'),String.raw`
/* Fusion is a real pause-menu action, never a fixed combat HUD overlay. */
#scr-pause .pause-box .row{flex-wrap:wrap;gap:8px}
#pkmsvv-pause-fusion{
 display:inline-flex;align-items:center;justify-content:center;min-height:40px;
 border:2px solid #a5d7d1;border-radius:10px;
 background:linear-gradient(160deg,#215666,#153846);color:#fff4b0;
 font-weight:900;letter-spacing:.3px;white-space:nowrap
}
#pkmsvv-pause-fusion[hidden]{display:none!important}
#pkmsvv-pause-fusion:disabled{opacity:.45;cursor:default}
@media(max-height:450px){#pkmsvv-pause-fusion{min-height:34px;padding:5px 9px}}
`+'\n');

fs.appendFileSync(path.join(base,'css/style.css'),String.raw`
.pkmsvv-fusion-guide{position:fixed;inset:0;z-index:13050;background:rgba(1,14,25,.76);
 display:flex;align-items:center;justify-content:center;padding:12px}
.pkmsvv-fusion-guide-panel{box-sizing:border-box;width:min(560px,96vw);
 max-height:88dvh;overflow:auto;background:#153c49;color:#fff;
 border:2px solid #95d8cb;border-radius:14px;padding:16px;box-shadow:0 12px 28px #0009}
.pkmsvv-fusion-guide-panel h2{color:#ffe8a4;font-size:clamp(18px,3vw,23px);margin:0 0 7px}
.pkmsvv-fusion-guide-panel p{font-size:12px;line-height:1.5;color:#fff;margin:6px 0 12px}
.pkmsvv-fusion-guide-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;
 border:1px solid #72bbb8;background:#0a2f3b;border-radius:9px;padding:7px 9px;margin:6px 0}
.pkmsvv-fusion-guide-pair{display:flex;align-items:center;flex-wrap:wrap;gap:7px;min-width:0;flex:1}
.pkmsvv-fusion-guide-move{display:inline-flex;align-items:center;gap:4px;font-size:12px}
.pkmsvv-fusion-guide-move svg{width:24px;height:24px;flex:none}
.pkmsvv-fusion-guide-row>b{font-size:12px;color:#ffe77c}
.pkmsvv-fusion-guide-row>small{font-size:11px;color:#b9e4d9;width:100%}
.pkmsvv-fusion-guide-panel>.btn{margin-top:10px}
@media (max-height:430px){.pkmsvv-fusion-guide-panel{padding:8px;max-height:90dvh}
 .pkmsvv-fusion-guide-row{padding:3px 6px;margin:3px 0}}
`+'\n');

fs.appendFileSync(path.join(base,'css/style.css'),String.raw`
.pkmsvv-fusion-guide-panel>h3{color:#ffe9ad;font-size:14px;margin:13px 0 8px}
.pkmsvv-fusion-all-pairs{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));
 gap:5px;max-height:25vh;overflow-y:auto;overscroll-behavior:contain;
 border-top:1px solid #3d7f86;border-bottom:1px solid #3d7f86;padding:7px 2px}
.pkmsvv-fusion-all-pairs>.pkmsvv-fusion-guide-pair{padding:6px 7px;border:1px solid #598d94;
 background:#113744;border-radius:7px;min-width:0}`+'\n');

fs.appendFileSync(path.join(base,'css/style.css'),String.raw`
/* Fusion suggestions on genuine skill cards, with no overlay on the arena. */
#cards .pkmsvv-fusion-card-hint{
 display:block;clear:both;width:fit-content;max-width:100%;box-sizing:border-box;
 margin-top:5px;padding:4px 7px;border-radius:6px;border:1px solid #63bbb4;
 background:#133d46;color:#edfff8;font:800 11px/1.4 "Segoe UI",sans-serif;
 overflow-wrap:anywhere;white-space:normal;text-shadow:none;
}
/* Make complementary skill offers noticeable before the player chooses. */
#cards .card:has(.pkmsvv-fusion-card-hint.is-ready){
 border-color:#ffe185!important;
 box-shadow:inset 0 0 0 1px #f6d36b66,0 0 12px #ffe17840!important;
}
#cards .card:has(.pkmsvv-fusion-card-hint.is-offered){
 border-color:#b999ec!important;
}
#cards .pkmsvv-fusion-card-hint.is-ready{
 background:#4f3b18;color:#fff0a7;border-color:#e9c76c;
 box-shadow:0 0 0 1px #f9d78733;
}
#cards .pkmsvv-fusion-card-hint.is-offered{
 border-color:#bba5de;background:#332b51;color:#f4e5ff;
}
#pkmsvv-pause-fusion.has-new-match:not(:disabled){
 border-color:#ffe87c;color:#fff8b6;
 box-shadow:0 0 0 3px #e2ca5a55,0 0 18px #ffe27db8;
 animation:pkmsvv-fusion-reminder 1.5s ease-in-out infinite;
}
@keyframes pkmsvv-fusion-reminder{
 0%,100%{filter:brightness(1)}
 50%{filter:brightness(1.22)}
}
@media (prefers-reduced-motion:reduce){
 #pkmsvv-pause-fusion.has-new-match{animation:none!important}
}
@media(orientation:landscape) and (max-height:460px){
 #cards .pkmsvv-fusion-card-hint{font-size:10px;margin-top:3px;padding:2px 5px}
}`+'\n');
