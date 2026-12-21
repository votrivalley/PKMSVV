'use strict';
// Explicit local-only V4 preview. Never included by an ordinary 3.x build.
const fs=require('node:fs'),path=require('node:path');
function install(game,env=process.env){
 const release=require('./v4-release.cjs')(env);
 if(!release&&env.PKMSVV_V4_PREVIEW!=='1')return false;
 if(!release&&(env.PKMSVV_LAN_BUILD!=='1'||env.PKMSVV_WEB_TEST_APPROVED==='1'||env.PKMSVV_PUBLIC_WEB_APPROVED==='1'||
   (env.GITHUB_REF&&env.GITHUB_REF!=='refs/heads/feature/v4-endgame-20261215')))throw Error('V4 preview requires isolated LAN development build');
 const root=path.resolve(__dirname,'..'),ui=path.join(game,'js/ui'),dev=path.join(game,'dev.html');
 const cjs=fs.readFileSync(path.join(root,'src/v4/prestige-core.cjs'),'utf8'),end='module.exports=createPrestigeCore();';
 if(cjs.split(end).length!==2)throw Error('Unexpected Prestige module export');
 fs.writeFileSync(path.join(ui,'pkmsvv-v4-prestige-core.js'),'(function(){\n'+cjs.replace(end,'G.PKMSVVPrestigeV4=createPrestigeCore();')+'\n})();\n');
 fs.copyFileSync(path.join(root,'src/v4/prestige-store.js'),path.join(ui,'pkmsvv-v4-prestige-store.js'));
 fs.copyFileSync(path.join(root,'src/v4/box-preview.js'),path.join(ui,'pkmsvv-v4-box-preview.js'));
 const read=file=>fs.readFileSync(path.join(root,'src/v4',file),'utf8');
 const rules=read('tower-core.cjs').replace('module.exports=','G.PKMSVVTowerRules=');
 fs.writeFileSync(path.join(ui,'v4-tower.js'),['(function(){','G.V4TowerBuild='+JSON.stringify((env.GITHUB_SHA||'local').slice(0,8))+';',rules,'})();',read('lulu.js'),read('tower-map.js'),read('tower-guardians.js'),
  read('../lan/lan-bus.js').replace('G.LanBus=', 'G.V4TowerBus=').replace("p.action==='raidResume'","p.action==='towerResume'").replace('return {connect,request,send,','return {disconnect(){socket?.close();},connect,request,send,'),
  read('tower-party.js'),read('tower.js'),
  "if(document.head){const sheet=document.createElement('style');sheet.id='v4-desktop-collection';sheet.textContent="+JSON.stringify(read('collection.css')+'\n'+read('desktop.css'))+";document.head.append(sheet);const label='Pokémon Chuyển Sinh · "+(release?'4.2':'4.0 Alpha')+" · '+G.V4TowerBuild+(location.port==='45409'?' · LAN':'');const refresh=()=>{if(document.title!==label)document.title=label;};refresh();new MutationObserver(refresh).observe(document.querySelector('title'),{childList:true,characterData:true,subtree:true});}",
  "if(document.head){const base=document.createElement('style');base.id='v4-layout';base.textContent="+JSON.stringify(read('portrait.css')+'\n'+read('theme.css'))+";document.head.append(base);}",
  read('theme.js')].join('\n'));
 function patch(file,changes){
  const dest=path.join(game,'js',file);
  let src=fs.readFileSync(dest,'utf8');
  for(const [before,after] of changes){
   if(src.split(before).length!==2)throw Error('Missing or ambiguous V4 hook: '+before);
   src=src.replace(before,()=>after);
  }
  fs.writeFileSync(dest,src);
 }
 patch('ui/settings-ui.js',[
  ['    wire(box);',"    wire(box);\n    if(tab==='gfx')G.PKMSVVTheme.mount(box);"]
 ]);
 // Zoom the world only. Keep HUD pixels, DPR and Vision Orb modifiers independent.
 patch('core/camera.js',[
  ['this.scale = Math.min(cssW / this.VIEW_W, cssH / this.MIN_VIEW_H);',
   'const portraitZoom = 1 + Math.min(.4, Math.max(0, .8 - cssW / cssH) * 1.2);\n    this.scale = Math.min(cssW / this.VIEW_W, cssH / this.MIN_VIEW_H) * portraitZoom;']
 ]);
 if(!release)patch('core/db.js',[
  ["K_SAVE = 'ps.save.'","K_SAVE = 'v4-alpha.ps.save.'"],
  ["K_ACC = 'ps.accounts'","K_ACC = 'v4-alpha.ps.accounts'"],
  ["K_SES = 'ps.session'","K_SES = 'v4-alpha.ps.session'"]
 ]);
 patch('world/world.js',[
  ['function collide(e) {\n    const r = e.r;\n    let hit = false;', 'function collide(e) {\n    const r = e.r;\n    let hit = G.V4Tower?.map?.entrance ? G.V4TowerMap.collide(e) : false;'],
  ['function isFree(x, y, r = 12, allowLiquid = false) {','function isFree(x, y, r = 12, allowLiquid = false) { if(G.V4Tower?.map?.entrance&&G.V4TowerMap.blocked(x,y,r))return false;'],
  ['function terrainRaw(tx, ty) {','function terrainRaw(tx, ty) { if(G.V4Tower?.map)return G.V4Tower.map.wall(tx,ty)?WALL:FLOOR;'],
  ['function placeProps(c) {','function placeProps(c) { if(G.V4Tower?.map)return;']
 ]);
 patch('ui/hud.js',[
  // Leave the upper right free for pause and fullscreen on narrow phones.
  ["ctx.fillStyle='#84445044';ctx.fillRect(px+48,py+17,168,11);",
   "const narrow=w<h&&w<520,hpWidth=narrow?Math.max(60,Math.min(168,w-px-sa.right-226)):168;ctx.fillStyle='#84445044';ctx.fillRect(px+48,py+17,hpWidth,11);"],
  ['168*G.U.clamp(pl.hp/pl.maxHp','hpWidth*G.U.clamp(pl.hp/pl.maxHp'],
  ['px + 48 + 84, py + 26);','px + 48 + hpWidth/2, py + 26,hpWidth);'],
  ['ctx.fillText(G.U.mmss(st.time), w / 2, 42);',
   "if(narrow)ctx.font=F(800,18);ctx.fillText(G.U.mmss(st.time),narrow?w-sa.right-132:w/2,narrow?py+23:42);"],
  ['y0 = 14 + sa.top;', 'y0 = (narrow?68:14) + sa.top;'],
  ["G.T(m.name, 'move'), x + S / 2, y - 7);","G.T(m.name, 'move'), x + S / 2, y - 7,narrow?S+3:500);"],
  ["ctx.fillText('AUTO', x + 3, y + 10);","ctx.fillText('AUTO', x + 3, y + 10,S-6);"],
  ['ctx.strokeText(ban.text, w / 2, h * 0.3);',
   'if(w<h)G.PKMSVVSquareHUD.drawBanner(ctx,ban.text,w,h,sa,F);else ctx.strokeText(ban.text, w / 2, h * 0.3);'],
  ['ctx.fillText(ban.text, w / 2, h * 0.3);','if(w>=h)ctx.fillText(ban.text, w / 2, h * 0.3);'],
  ['ctx.fillText(G.World.biomeName().toUpperCase()', 'if(!G.V4Tower?.active)ctx.fillText(G.World.biomeName().toUpperCase()'],
  ['const ban = G.Spawner.banner();','const ban = G.V4Tower?.active?null:G.Spawner.banner();']
 ]);
 patch('systems/pkmsvv-boss-support.js',[
  ['function spawn(boss){','function spawn(boss){ if(G.V4Tower?.active)return [];']
 ]);
 patch('systems/spawner.js',[
  ['function spawnOne(pl, t, angle) {','function spawnOne(pl, t, angle) { if(G.V4Tower?.active&&!G.V4Tower.acceptEnemy(false))return null;'],
  ['    opening(t);','    if(G.V4Tower?.active&&G.V4Tower.populate(spawnOne,players[0],t))return;\n    opening(t);'],
  ['function ringPoint(pl, angle) {','function ringPoint(pl, angle) { if(G.V4Tower?.map)return G.V4TowerMap.spawn(G.V4Tower.map,pl,angle);'],
  ['return { reset, update, ahead,','return { towerBoss:spawnBoss, reset, update, ahead,'],
  ['if (b && !G.PKMSVVBerryRescue','if (b && !G.V4Tower?.active && !G.PKMSVVBerryRescue']
 ]);
 patch('ui/ui.js',[
  ['let k = s.opts.scale || 2;',`let k = s.opts.scale || 2;
      const portrait=s.opts.hero&&cv.matches('#pkmbx-hero,#pkmbx-dex-hero,[data-regional-hero]')&&getComputedStyle(cv).getPropertyValue('--portrait-large')==='1';
      if(portrait&&m)k=Math.max(1,Math.floor(Math.min(cv.width/m.w,cv.height*.78/ay,6)));`],
  [' : cv.height * 0.88;', ' : cv.height * (portrait ? .80 : .88);']
 ]);
 const spriteLine=fs.readFileSync(path.join(game,'js/entities/player.js'),'utf8').split(/\r?\n/).find(line=>line.includes('if(!G.PKMSVVWinterCostumeQA?.draw(this,ctx,')&&line.includes('this.anim.draw('));
 if(!spriteLine)throw Error('Missing V4 player sprite draw');
 patch('entities/player.js',[
  [spriteLine,`    const halo=G.PKMSVVV4PrestigeStore.beginHalo(ctx,this);
    try {
${spriteLine}
    } finally {if(halo)ctx.restore();}`],
  ['hurt(amount, type = null, pure = false, cat = null) {','hurt(amount, type = null, pure = false, cat = null) { amount*=G.PKMSVVV4PrestigeStore.incoming(this);'],
  ['this.hp = 0; this.dead = true;', 'if(G.PKMSVVV4PrestigeStore.revive(this))return; this.hp = 0; this.dead = true;'],
  ['  update(dt) {','  update(dt) { G.PKMSVVV4PrestigeStore.tick(this,dt);']
 ]);
 patch('entities/enemy.js',[
  // XOR hashes alias opposite cells, causing a second melee hit on one target.
  ['function key(cx, cy) { return cx * 73856093 ^ cy * 19349663; }',"function key(cx, cy) { return cx + ',' + cy; }"],
  ['function add(e) {','function add(e) { if(G.V4Tower?.active&&!G.V4Tower.acceptEnemy(!!e.boss))return null;'],
  ["if (e.behavior === 'thief' && (e.life -= dt) <= 0)", "if (!G.V4Tower?.active && e.behavior === 'thief' && (e.life -= dt) <= 0)"],
  ['if (!G.Spawner.ahead(e, near))','if (!G.Spawner.ahead(e, near) && !G.V4Tower?.active)'],
  ["knock = 0, eff = null) {","knock = 0, eff = null) { amount*=G.PKMSVVV4PrestigeStore.outgoing(G.Game?.player,this); if(G.V4Tower?.lulu)amount*=G.V4Tower.lulu.multiplier(this);"]
 ]);
 patch('game.js',[
  ['function update(dt) {','function update(dt) { if(G.V4Tower?.reading)return;'],
  ['G.World.drawLiquid(ctx, cam, t);','G.World.drawLiquid(ctx, cam, t); G.V4Tower?.drawExit(ctx);'],
  ['function endRun(dead = true) {','function endRun(dead = true) { G.V4Tower?.leaveExplore();if(G.V4Tower?.active){openItem=null;laterItems.length=0;++pkmsvvItemEpoch;G.V4Tower.finish();return;}'],
  ['G.Spawner.update(dt, all, time);','if(G.V4Tower?.active){if(G.V4Tower.update(dt,pl))return;}else {G.Spawner.update(dt, all, time);G.V4Tower?.lulu?.tick(dt,pl);}'],
  ...['G.Rift.update(dt, pl, time);','G.Judgment.update(dt, pl, time);','G.Events.update(dt, all, time);','G.PKMSVV14.update(time,all);','G.Path.update(dt, all);',"G.Ranking.runStarted(coop ? 'g' : 's');"].map(x=>[x,'if(!G.V4Tower?.active)'+x]),
  ['G.Projectiles.draw(ctx);','G.V4Tower?.lulu?.draw(ctx); G.Projectiles.draw(ctx);']
 ]);
 const html=fs.readFileSync(dev,'utf8'),anchor='<script defer src="js/ui/pkmsvv-dynamax-visual.js"></script>';
 if(html.split(anchor).length!==2||html.includes('pkmsvv-v4-box-preview.js'))throw Error('Unexpected V4 preview script anchor');
 fs.writeFileSync(dev,html.replace(anchor,anchor+'\n<script defer src="js/ui/pkmsvv-v4-prestige-core.js"></script>\n<script defer src="js/ui/pkmsvv-v4-prestige-store.js"></script>\n<script defer src="js/ui/pkmsvv-v4-box-preview.js"></script>\n<script defer src="js/ui/v4-tower.js"></script>'));
 return true;
}
module.exports={install};
