// Optional high-memory QA. Ten independent renderer profiles on one computer.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER});
 const server=await startServer({root:require('node:path').resolve('dist/lan'),host:'127.0.0.1',port:0}),url='http://127.0.0.1:'+server.port+'/game/?pkmsvvWifi=1&pkmsvvPair=2';
 const pages=[],errors=[];
 try{
 let code;
 for(let i=0;i<10;i++){
 const p=await browser.newPage({viewport:{width:540,height:540}});pages.push(p);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.G?.DB?.save&&G.SimplePair);
 await p.evaluate(i=>{Object.assign(G.DB.save,{name:'Test '+i,partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});G.DB.save.owned={...G.DB.save.owned,25:{at:1}};G.MenuUI.open();},i);
 if(i===0){await p.evaluate(async()=>{await G.Social.createRoom('royale');G.LobbyUI.open()});await p.waitForFunction(()=>G.SimplePair.code);code=await p.evaluate(()=>G.SimplePair.code);}
 else{
 await p.evaluate(()=>PKMSVVWifiUI.join('royale'));
 await p.fill('.pkmsvv-wifi-panel textarea',code);await p.press('.pkmsvv-wifi-panel textarea','Enter');
 await p.click('#coop2-ready',{timeout:16000});
 await pages[0].waitForFunction(i=>G.Social.room.members.filter(m=>m.ready).length===i,i);
 }
 console.log('joined',i+1);
 }
 const h=pages[0];assert.equal(new Set(await Promise.all(pages.map(p=>p.evaluate(()=>G.LanBus.uid)))).size,10);
 await h.click('#lobby-start',{timeout:12000});
 await Promise.all(pages.map(p=>p.waitForFunction(()=>G.Game.state==='playing'&&G.Coop.players().length===10&&G.Game.st.time>0,null,{timeout:35000})));
 const start=Date.now();
 for(let i=0;i<20;i++){
 await Promise.all(pages.map(p=>p.evaluate(()=>{if(G.Game.state==='levelup')G.RunUI.pick(0);if(G.Game.player)G.Game.player.invuln=1000;})));
 await h.waitForTimeout(400);
 }
 const ref=await h.evaluate(()=>({uid:G.Game.player.uid,x:G.Game.player.x,y:G.Game.player.y}));
 const stats=await Promise.all(pages.map(p=>p.evaluate(r=>{const m=G.Coop.mate(r.uid);return [G.Game.st.time,G.Coop.players().length,G.Social.room.members.filter(m=>m.bot).length,G.Social.room.matchSerial,m?Math.hypot(m.pl.x-r.x,m.pl.y-r.y):null]},ref)));
 console.log('wall',Date.now()-start,JSON.stringify(stats));for(const [i,[t,n,b,s,d]] of stats.entries()){assert(t>0&&n===10&&b===0&&s===1);if(i)assert(d!==null&&d<10);}
 assert.deepEqual(errors,[]);console.log('PASS game royale 10 profiles');
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
