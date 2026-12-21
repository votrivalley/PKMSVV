'use strict';
/* QA-only engine integration. Run AFTER patch-berry-coop.cjs and BEFORE
 * tools/build.js. Never enable on public production without browser/LAN
 * gameplay QA, genuine reward settlement and guest action replication.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),game=path.join(root,'vendor','pokesurvivor');
function patch(rel,old,next){
 const file=path.join(game,rel),src=fs.readFileSync(file,'utf8');
 if(src.split(old).length!==2)throw Error('Fossil native QA anchor drift '+rel+': '+old.slice(0,100));
 fs.writeFileSync(file,src.replace(old,next));
}
const mode="'fossil_lab'";
patch('js/game.js','  function reviveTick(dt) {',
 '  function reviveTick(dt) {\n    if(G.PKMSVVFossilExpedition?.active){G.PKMSVVFossilExpedition.autoRevive(pl,dt);return;}');
patch('js/game.js','  function checkAllDown(dt) {',
 '  function checkAllDown(dt) {\n    if(G.PKMSVVFossilExpedition?.active){deathT=0;return;}');
// Keep the original Survival/Berry strings and the later LAN patch anchors.
patch('js/ui/hud.js','const msg = G.Coop.players().every(p => p.dead)',
 'const msg = G.PKMSVVFossilExpedition?.active ? G.PKMSVVFossilExpedition.reviveLabel(pl) : G.Coop.players().every(p => p.dead)');
patch('js/ui/hud.js','const label = o.dead ?',
 'const label = o.dead && G.PKMSVVFossilExpedition?.active ? m.name+" · "+G.PKMSVVFossilExpedition.reviveLabel(o) : o.dead ?');
patch('js/net/coop.js',"p.revLabel = 'Quédate a su lado';",
 "p.revLabel = G.Social.room?.mode==='fossil_lab' ? '' : 'Quédate a su lado';");
// Reduce normal native spawns and surge/event sizes through the existing
// team rate, not global difficulty. Boss HP/damage and reward logic stay intact.
patch('js/net/coop.js',
 'const scaleRate = n => G.Royale.active ? 1 + 0.2 * Math.max(0,n-1) : 1 + 0.75 * Math.max(0, n - 1);',
 'const scaleRate = n => G.Royale.active ? 1 + 0.2 * Math.max(0,n-1) : (1 + 0.75 * Math.max(0, n - 1)) * (G.PKMSVVFossilExpeditionCore?.spawnMultiplier?.(G.Social?.room?.mode, active && G.PKMSVVFossilExpedition?.active === true,G.PKMSVVFossilExpedition?.balanceLevel?.()) || 1);');
// Apply to ordinary spawnOne enemies after normal/elite scaling but before
// shiny/golden bonuses and host broadcast. Never touch spawnBoss or Golurk.
patch('js/systems/spawner.js',
 '    if (shiny) e.makeShiny();',
 '    G.PKMSVVFossilExpeditionCore?.tuneNormalMob?.(e, G.Social?.room?.mode, G.Coop?.active === true && G.PKMSVVFossilExpedition?.active === true,G.PKMSVVFossilExpedition?.balanceLevel?.());\n    if (shiny) e.makeShiny();');
// Native host is the only XP-awarding actor in Co-op; guest levels are
// synchronized by the existing team frame. Apply once after the existing
// party split and nature/perk average, also covering level-up chest pricing.
patch('js/net/coop.js',
 'return (s / n) / local.xpMul / (1 + 0.6 * (n - 1));',
 'return (s / n) / local.xpMul / (1 + 0.6 * (n - 1)) * (G.PKMSVVFossilExpeditionCore?.xpMultiplier?.(G.Social?.room?.mode, active && G.PKMSVVFossilExpedition?.active === true) || 1);');
for(const [old,nw] of [
 ["['coop','royale','eggrush','berry','berryeasy'].includes(mode)?mode:'coop'",
  "['coop','royale','eggrush','berry','berryeasy','fossil_lab'].includes(mode)?mode:'coop'"],
 ["['royale','eggrush','berry','berryeasy'].includes(requested)?requested:'coop'",
  "['royale','eggrush','berry','berryeasy','fossil_lab'].includes(requested)?requested:'coop'"],
 ["['coop','royale','eggrush','berry','berryeasy'].includes(r.mode)",
  "['coop','royale','eggrush','berry','berryeasy','fossil_lab'].includes(r.mode)"]])
 patch('js/net/social.js',old,nw);
patch('js/net/coop.js',
 "      case 'br': G.PKMSVVBerryRescue?.onEvent?.(ev); break;",
 "      case 'fx': G.PKMSVVFossilExpedition?.onEvent?.(ev); break;\n"+
 "      case 'br': G.PKMSVVBerryRescue?.onEvent?.(ev); break;");

// Keep the existing native item queue, including guest-directed delivery.
// No new guest reward command, no fake pickups, no wallet or inventory write.
patch('js/net/coop.js',
 '    propBroken, collected, shinyCaught, orbUsed, levelStart, localPicked, over, holdStart, holdEnd,',
 [
 '    fossilSupply(stage){',
 '      const f=G.PKMSVVFossilExpedition,s=f?.session;',
 '      if(!active||!host||!f?.active||!s||s.roomId!==G.Social?.room?.id||G.Social?.room?.mode!=="fossil_lab"||![1,3].includes(stage))return false;',
 '      const targets=[{pl:local,local:true},...Array.from(mates.values()).filter(m=>m.connected).map(m=>({pl:m.pl,m}))];',
 '      const grants=targets.filter(t=>t.pl&&(!t.pl.lanBot||!t.pl.item)).map(t=>{',
 '        const exclude=t.pl.item||t.pl._pkmsvvFossilLastSupply;',
 '        return {...t,id:G.Items.roll(exclude)};',
 '      });',
 '      if(!grants.length||grants.some(t=>!G.Items.BY[t.id])||!G.PKMSVVFossilExpeditionCore.claimSupply(s,stage))return false;',
 '      for(const t of grants){',
 '        t.pl._pkmsvvFossilLastSupply=t.id;',
 '        if(t.local)api.item(t.id);',
 '        else if(t.pl.lanBot)t.pl.equip(t.id);',
 '        else t.m.q.push(["item",t.id]);',
 '      }',
 '      return true;',
 '    },',
 '    propBroken, collected, shinyCaught, orbUsed, levelStart, localPicked, over, holdStart, holdEnd,'
 ].join('\n'));
// Evolution is a real native choice on a solo+AI host; do not change remote
// species without a verified LAN identity protocol. Keep old solo hook.
patch('js/game.js',
 '    if (!coop) G.PKMSVVEvo.tick(pl, time);',
 '    if (!coop || G.PKMSVVFossilExpedition?.allowsEvolution?.()) G.PKMSVVEvo.tick(pl, time);');
patch('js/game.js',
 '    if (!coop || G.Coop.isHost) maybeLevelUp();',
 [
 '    if (!coop || G.Coop.isHost) maybeLevelUp();',
 '    if(coop&&state==="playing"&&pendingLevels===0&&!openItem&&!laterItems.length&&!pkmsvvChoiceBusy()){',
 '      G.PKMSVVFossilExpedition?.flushSupport?.();',
 '      if(state==="playing"&&!openItem&&!pkmsvvChoiceBusy()&&G.PKMSVVFossilExpedition?.tryEvolution?.(pl,time,()=>{',
 '        if(state==="choice"){state=holdBy.length?"held":"playing";afterLevelUp();}',
 '      }))state="choice";',
 '    }'
 ].join('\n'));

// Guest requests use existing peer events; use Host's actor, not guest supplied coordinates.
patch('js/net/coop.js',
 "        case 'pb':",
 "        case 'fa': G.PKMSVVFossilExpedition?.remoteAction?.(from,m.pl,ev); break;\n"+
 "        case 'pb':");

/* Berry already redirects enemies toward its living trees. Fossil defense
 * adds the same native Enemy.update() target after Rotom activates the machine.
 * 80% prefer the machine, 20% still pressure the trainers. No polling loops. */
patch('js/entities/enemy.js',
 'e.update(dt,G.PKMSVVBerryRescue?.targetFor?.(e)||G.PKMSVVEggs?.enemyTarget?.(e,lead,dt)||lead);',
 'e.update(dt,G.PKMSVVFossilExpedition?.targetFor?.(e)||G.PKMSVVBerryRescue?.targetFor?.(e)||G.PKMSVVEggs?.enemyTarget?.(e,lead,dt)||lead);');
patch('js/entities/enemy.js',
 'const near = G.PKMSVVBerryRescue?.targetFor?.(e) || nearestPlayer(players, e.x, e.y) || pl;',
 'const near = G.PKMSVVFossilExpedition?.targetFor?.(e) || G.PKMSVVBerryRescue?.targetFor?.(e) || nearestPlayer(players, e.x, e.y) || pl;');

// Crucial: the existing Berry/Royale startup hook runs at the TOP of
// Game.startRun(), BEFORE G.World.reset(coop.seed). Fossil placement there
// was invalidated by the new seeded terrain immediately afterward.
// Begin Fossil only after native World.reset/setBiome and Coop.begin.
patch('js/game.js',
 "    G.Camera.x = pl.x; G.Camera.y = pl.y; G.Camera.shake = 0;",
 "    G.PKMSVVFossilExpedition?.begin?.({mode:G.Social?.room?.mode});\n"+
 "    G.Camera.x = pl.x; G.Camera.y = pl.y; G.Camera.shake = 0;");
patch('js/game.js',
 "      if(G.PKMSVVBerryRescue?.active)G.PKMSVVBerryRescue.tick(dt,time,all,result=>{",
 "      if(G.PKMSVVFossilExpedition?.active)G.PKMSVVFossilExpedition.tick(dt,time,all,result=>{\n"+
 "        G.PKMSVVFossilExpedition.reward(result);\n"+
 "        G.Coop.over(Object.assign(summary(),{fossilExpedition:result}));endRun(!result.success);\n"+
 "      });\n"+
 "      if(G.PKMSVVBerryRescue?.active)G.PKMSVVBerryRescue.tick(dt,time,all,result=>{");
patch('js/game.js',
 "if(d?.berryRescue)G.PKMSVVBerryRescue?.reward?.(d.berryRescue);",
 "if(d?.berryRescue)G.PKMSVVBerryRescue?.reward?.(d.berryRescue);"+
 "if(d?.fossilExpedition)G.PKMSVVFossilExpedition?.reward?.(d.fossilExpedition);");
patch('js/game.js',
 "G.PKMSVVBerryRescue?.beginFrame?.();",
 "G.PKMSVVBerryRescue?.beginFrame?.();G.PKMSVVFossilExpedition?.beginFrame?.();");
patch('js/game.js',
 "G.PKMSVVBerryRescue?.drawMissing?.(ctx);",
 "G.PKMSVVBerryRescue?.drawMissing?.(ctx);G.PKMSVVFossilExpedition?.drawMissing?.(ctx);");
patch('js/game.js',
 "if(G.PKMSVVBerryRescue?.active)for(const e of G.PKMSVVBerryRescue.drawables())items.push({y:e.y,ent:e});",
 "if(G.PKMSVVBerryRescue?.active)for(const e of G.PKMSVVBerryRescue.drawables())items.push({y:e.y,ent:e});\n"+
 "    if(G.PKMSVVFossilExpedition?.active)for(const e of G.PKMSVVFossilExpedition.drawables())items.push({y:e.y,ent:e});");
patch('js/game.js',
 "G.PKMSVVBerryRescue?.hud?.(ctx,w,h);",
 "G.PKMSVVBerryRescue?.hud?.(ctx,w,h);G.PKMSVVFossilExpedition?.hud?.(ctx,w,h);");
const core=fs.readFileSync(path.join(root,'src/pkmsvv-fossil-expedition-core.cjs'),'utf8');
const adapter=fs.readFileSync(path.join(root,'src/pkmsvv-fossil-expedition-native.js'),'utf8');
const bundle="G.PKMSVVFossilExpeditionCore=(()=>{const module={exports:{}};\n"+
 core+"\nreturn module.exports;})();\n"+adapter;
new vm.Script(bundle,{filename:'fossil-expedition-native-qa.js'});
const file=path.join(game,'js/ui/pkmsvv-fossil-expedition-native.js');
fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bundle);
patch('dev.html','<script defer src="js/ui/pkmsvv-fossil-system.js"></script>',
 '<script defer src="js/ui/pkmsvv-fossil-system.js"></script>\n'+
 '<script defer src="js/ui/pkmsvv-fossil-expedition-native.js"></script>');
console.log('Fossil Expedition native QA adapter added (2–4, three site mining, defense, 8m; local reward gate requires separate QA runtime flag).');
