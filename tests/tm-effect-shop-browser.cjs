'use strict';
// Exercise real compiled Kecleon UI, not recreated markup. All inventory
// setup is local to a disposable QA profile; no production save is touched.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const reports=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const lang of ['vi','en','fr','it','pt-BR','zh-Hans','zh-Hant']){
   const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   await ctx.addInitScript(l=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',l);localStorage.setItem('ps.accounts',JSON.stringify({pkmsvv_offline:{name:'QA Trainer',created:1,localOnly:true}}));},lang);
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(l=>!!G.DB?.save&&!!G.KecleonUI&&!!G.Shop&&G.I18n.lang===l,lang,{timeout:60000});
   const fixture=await page.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,coins:100000,bag:{},tms:{},ptm:{}});
    s.owned={...s.owned,25:{at:1}};
    const daily=G.Shop.dailyTms().filter(id=>G.Moves.BY_ID[id]),ids=Object.keys(G.TM_MOVES).filter(id=>G.Moves.BY_ID[id]);
    // Test every available catalog TM in the Bag, not only today's rotation.
    for(const id of ids)s.tms[id]=1;
    for(const key of G.Shop.ORDER)s.bag[key]=1;
    G.DB.commit(true);G.Flow.goMenu();G.KecleonUI.open('shop');
    return {daily,ids,coins:s.coins};
   });
   assert.equal(fixture.daily.length,8);assert.ok(fixture.ids.length>=30);
   async function verifyProductLayout(tab){
    const items=await page.evaluate(()=>{
     const R=e=>e.getBoundingClientRect();
     return [...document.querySelectorAll('#pkmk-list .pkmk-card')].map(card=>{
      const head=card.querySelector('.pkmk-product-copy'),desc=card.querySelector('.pkmk-product-desc'),tail=card.querySelector('.pkmk-product-tail'),art=card.querySelector('.pkmk-product-art');
      if(!head||!desc||!tail||!art)return {missing:true,text:card.innerText};
      const a=R(card),b=R(head),d=R(desc),t=R(tail),i=R(art);
      return {title:head.textContent,description:desc.textContent,cardWidth:a.width,descWidth:d.width,tailWidth:t.width,headBottom:Math.max(b.bottom,i.bottom),descTop:d.top,descBottom:d.bottom,tailTop:t.top,tailBottom:t.bottom,cardBottom:a.bottom,cardScroll:card.scrollWidth,cardClient:card.clientWidth,tailScroll:tail.scrollWidth,tailClient:tail.clientWidth};
     });
    });
    assert.ok(items.length,'no '+tab+' cards');
    for(const x of items){
     assert.ok(!x.missing,tab+' missing shared product structure '+JSON.stringify(x));
     assert.ok(x.descWidth>=x.cardWidth*.78&&x.tailWidth>=x.cardWidth*.78,tab+' narrow content '+JSON.stringify(x));
     assert.ok(x.descTop>=x.headBottom-1&&x.tailTop>=x.descBottom-1&&x.tailBottom<=x.cardBottom+1,tab+' action overlaps description '+JSON.stringify(x));
     assert.ok(x.cardScroll<=x.cardClient+2&&x.tailScroll<=x.tailClient+2,tab+' horizontal overflow '+JSON.stringify(x));
     if(lang!=='vi')assert.doesNotMatch(x.description,/[đĐăĂơƠưƯ\u1ea0-\u1ef9]/u,tab+' Vietnamese description leaked');
    }
    return items.length;
   }
   async function verifyBanner(){
    await page.waitForFunction(()=>document.getElementById('pkmk-scene')?.height>=294&&document.getElementById('pkmk-stall')?.clientHeight>0);
    const result=await page.evaluate(async()=>{
     const scroll=document.getElementById('pkmk-scroll');
     scroll.scrollTop=0;
     G.PKMSVVKecleonScene.skip();
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const stage=document.getElementById('pkmk-stall'),cv=document.getElementById('pkmk-scene'),sign=document.getElementById('pkmk-sign');
     const a=stage.getBoundingClientRect(),b=cv.getBoundingClientRect(),s=scroll.getBoundingClientRect(),t=sign.getBoundingClientRect();
     const P=3,LH=cv.height/P,roofY=LH>=90?16:4,counterTop=LH-9-17;
     return {virtualWidth:cv.width,virtualHeight:cv.height,stageWidth:a.width,stageHeight:a.height,fullStage:a.top>=s.top-2&&a.bottom<=s.bottom+2,fullCanvas:Math.abs(a.width-b.width)<2&&Math.abs(a.height-b.height)<2,aspectDelta:Math.abs(cv.width/cv.height-b.width/b.height)/(b.width/b.height),openingRows:counterTop-(roofY+15+3),spriteTop:(counterTop+1)*P-168+12,signInside:t.top>=a.top-1&&t.bottom<=a.bottom+1&&t.left>=a.left-1&&t.right<=a.right+1};
    });
    assert.ok(result.virtualHeight>=294&&result.openingRows>=30&&result.spriteTop>=0&&result.aspectDelta<.025&&result.fullCanvas&&result.signInside,'scene clipped '+JSON.stringify(result));
    assert.ok(result.fullStage,'banner not initially visible '+JSON.stringify(result));
    return result;
   }
   const banner=await verifyBanner();
   const itemCards=await verifyProductLayout('shop');
   const mint=await page.evaluate(()=>({coins:G.DB.save.coins,count:G.Shop.count('mint'),price:G.Shop.ITEMS.mint.price}));
   await page.locator('[data-pkmk-buy="mint"]').click();
   assert.deepEqual(await page.evaluate(()=>({coins:G.DB.save.coins,count:G.Shop.count('mint')})),{coins:mint.coins-mint.price,count:mint.count+1});
   await page.locator('#pkmk-tab-berry').click();
   const berryCards=await verifyProductLayout('berry');await verifyBanner();
   await page.locator('#pkmk-tab-shop').click();
   async function cards(which,ids){
    const observed=await page.evaluate(({which,ids})=>{
     // Independently verify the established PokéBox terminology rather
     // than relying on the old native type dictionary (Psychic -> English).
     const expectedVi={normal:'Thường',fire:'Lửa',water:'Nước',electric:'Điện',grass:'Cỏ',ice:'Băng',fighting:'Giác đấu',poison:'Độc',ground:'Đất',flying:'Bay',psychic:'Siêu linh',bug:'Bọ',rock:'Đá',ghost:'Ma',dragon:'Rồng',dark:'Bóng tối',steel:'Thép',fairy:'Tiên'};
     return ids.map(id=>{
      const m=G.Moves.BY_ID[id],button=[...document.querySelectorAll(which==='shop'?'[data-pkmk-buy]':'[data-pkmk-tm]')].find(b=>(which==='shop'?b.dataset.pkmkBuy==='tm:'+id:b.dataset.pkmkTm===id));
      const card=button?.closest('.pkmk-card'),effect=card?.querySelector('.pkmk-tm-effect'),tag=card?.querySelector('.pkmk-tag');
      const style=effect&&getComputedStyle(effect),rect=card?.getBoundingClientRect(),er=effect?.getBoundingClientRect();
      const lang=G.I18n.lang,rawType=m.type.charAt(0).toUpperCase()+m.type.slice(1);
      return {id,expected:G.T(m.desc.trim()),source:m.desc.trim(),actual:effect?.textContent,expectedType:expectedVi[m.type]?(lang==='vi'?expectedVi[m.type]:lang==='en'?rawType:G.T(rawType)):G.T(G.U.TYPE_NAME[m.type]||m.type),type:tag?.textContent,
       price:G.Shop.tmPrice(id),stock:G.Shop.tmCount(id),stockText:card?.querySelector('.pkmk-stock')?.textContent,canTeach:button?.disabled===false,
       width:effect?.clientWidth,scrollWidth:effect?.scrollWidth,wrap:style?.whiteSpace,cardWidth:rect?.width,effectWidth:er?.width,hasExactLocale:G.I18n.has(m.desc.trim()),
       name:card?.querySelector('.pkmk-product-copy>b')?.textContent,expectedName:G.T(m.name,'move'),
       learnTag:!!card?.querySelector('.pkmk-tag-learn')};
     });
    },{which,ids});
    for(const x of observed){
     assert.ok(x.source.length>4&&x.expected.length>4,'native effect missing: '+x.id);
     assert.equal(x.actual,x.expected,'render actual localized effect: '+x.id);
     assert.equal(x.type,x.expectedType,'render localized type: '+x.id);
     assert.equal(x.name,x.expectedName,'keep existing move name: '+x.id);
     assert.equal(x.stockText,'×'+x.stock,'preserve stock: '+x.id);
     assert.doesNotMatch(x.actual,/Dạy chiêu cho Pokémon tương thích|Pokémon đang chọn có thể học|Teach compatible Pokémon from your Bag|Selected Pokémon can learn this move|Số lượng trong túi|In Bag:/);
     if(which==='bag')assert.equal(x.learnTag,x.canTeach,'badge agrees with actual teach button');
     assert.equal(x.wrap,'normal');assert.ok(x.width>0&&x.scrollWidth<=x.width+2,'effect missing or clipped '+JSON.stringify(x));
     assert.ok(x.effectWidth>=x.cardWidth*.78,'TM effect must span the card instead of a narrow column '+JSON.stringify(x));
     if(!['vi','en'].includes(lang)){
      assert.equal(x.hasExactLocale,true,'Missing native move description locale '+lang+': '+x.id);
      assert.doesNotMatch(x.actual,/[đĐăĂơƠưƯ\u1ea0-\u1ef9]/u,'Vietnamese description leaked '+lang+': '+x.id);
      if(lang.startsWith('zh-'))assert.match(x.actual,/\p{Script=Han}/u,'Chinese description fell back '+x.id);
     }
    }
    return observed;
   }
   const shop=await cards('shop',fixture.daily),buy=fixture.daily[0];
   const before=await page.evaluate(id=>({coins:G.DB.save.coins,stock:G.Shop.tmCount(id),price:G.Shop.tmPrice(id)}),buy);
   await page.locator('[data-pkmk-buy="tm:'+buy+'"]').click();
   assert.deepEqual(await page.evaluate(id=>({coins:G.DB.save.coins,stock:G.Shop.tmCount(id)}),buy),{coins:before.coins-before.price,stock:before.stock+1});
   const shopLayout=await page.evaluate(()=>{
    const tabs=document.querySelector('.pkmk-tabs'),scroll=document.querySelector('#pkmk-scroll');
    const a=tabs.getBoundingClientRect(),b=scroll.getBoundingClientRect();
    scroll.scrollTop=scroll.scrollHeight;
    return {tabsBottom:a.bottom,scrollTop:b.top,scrollHeight:scroll.scrollHeight,client:scroll.clientHeight,scrolled:scroll.scrollTop,tabFixed:Math.abs(tabs.getBoundingClientRect().bottom-a.bottom)<1,columns:getComputedStyle(document.querySelector('.pkmk-tm-cards')).gridTemplateColumns.split(' ').length};
   });
   assert.ok(shopLayout.tabsBottom<=shopLayout.scrollTop+1&&shopLayout.tabFixed&&shopLayout.scrolled>0,'shop tab overlaps scrollport '+JSON.stringify(shopLayout));
   assert.ok(shopLayout.columns<=2,'TM cards too many columns');
   await page.locator('#pkmk-tab-bag').click();
   const bag=await cards('bag',fixture.ids);
   const bagCards=await verifyProductLayout('bag');
   if(lang==='vi'){
    for(const [id,expected] of Object.entries({'spikes':'Rải gai phát nổ khi kẻ địch giẫm phải.','psycho-cut':'Những lưỡi dao tâm linh bay đi rồi trở lại.','substitute':'Tạo hình nhân thế thân ở lại tự động bắn địch.','mud-shot':'Bắn tung bùn đất, khiến kẻ địch chậm lại.'})){
     const x=bag.find(m=>m.id===id);assert.ok(x,'expected sample TM '+id);
     assert.equal(x.actual,expected,'sample must not leak untranslated Spanish: '+id);
    }
    assert.equal(bag.find(x=>x.id==='spikes').type,'Đất');
    assert.equal(bag.find(x=>x.id==='psycho-cut').type,'Siêu linh');
   }
   await page.setViewportSize({width:390,height:844});
   // Same policy as support-dex-mobile-browser.cjs: the shipping mobile
   // game deliberately requests landscape. Assert that policy first, then
   // inspect the actual underlying portrait layout using a temporary QA-only
   // stylesheet. Never change the shipping orientation policy.
   await page.locator('#rotate').waitFor({state:'visible',timeout:10000});
   const layoutOnly=await page.addStyleTag({content:'#rotate{display:none!important}'});
   await cards('bag',fixture.ids);await verifyProductLayout('bag portrait');
   await page.locator('#pkmk-tab-shop').click();await cards('shop',fixture.daily);await verifyProductLayout('shop portrait');await verifyBanner();
   await page.setViewportSize({width:844,height:390});
   await layoutOnly.evaluate(el=>el.remove());
   await page.locator('#rotate').waitFor({state:'hidden',timeout:10000});
   // Native controls must still work on landscape after restoring the gate.
   await page.locator('#pkmk-tab-bag').click();await cards('bag',fixture.ids);
   assert.deepEqual(errors,[]);
   reports.push({lang,shopCount:shop.length,bagCount:bag.length,itemCards,berryCards,bagCards,banner,actualNativePurchase:true,landscapeInteraction:true,portraitLayoutOnly:true,shippingRotateGateVerified:true,samples:bag.filter(m=>['spikes','psycho-cut','substitute','mud-shot','disarming-voice'].includes(m.id)).map(m=>({id:m.id,effect:m.actual,type:m.type}))});
   await ctx.close();
  }
  fs.mkdirSync('dist/tm-effect-qa',{recursive:true});fs.writeFileSync('dist/tm-effect-qa/report.json',JSON.stringify(reports,null,2));
  console.log('TM_EFFECT_SHOP_NATIVE_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
