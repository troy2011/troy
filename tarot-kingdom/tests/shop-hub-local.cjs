const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const server=spawn(process.execPath,['scripts/playwright-static-server.cjs','--port','44354','--root','public'],{stdio:'ignore'});
 let browser;
 try{
  const {shipStock}=await import('../public/js/kingdomTable/roleShip.js');
  const catalog=shipStock().map(({id,price})=>({id,price:({ranger:0,'cutty-sark':550,'mary-celeste':1550})[id]??price}));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [width,height,signedIn,lang] of [[320,568,true,'ja'],[390,720,true,'ja'],[1280,900,true,'en'],[320,568,false,'ja']]){
   const page=await browser.newPage({viewport:{width,height},locale:lang==='ja'?'ja-JP':'en-US'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   let equippedShipId='ranger';
   await page.route('**/api/**',r=>{
    const p=new URL(r.request().url()).pathname;
    if(p==='/api/me')return r.fulfill({json:{user:signedIn?{name:'船長',rating:1000,games:1,avatarId:6}:null}});
    if(p==='/api/avatar-shop')return r.fulfill({json:{gold:1000,ownedAvatarIds:[6],equippedAvatarId:6,starterClaimed:true,catalog:[{id:6,price:100}]}});
    if(p==='/api/ship-shop'){
     if(!signedIn)return r.fulfill({status:401,json:{error:'ログイン'}});
     if(r.request().method()==='POST')equippedShipId=r.request().postDataJSON().shipId;
     return r.fulfill({json:{gold:1000,ownedShipIds:['nameless','ranger'],equippedShipId,firepowerMultiplier:110,catalog}});
    }
    return r.fulfill({json:{}});
   });
   await page.goto('http://127.0.0.1:44354/tarot-kingdom-table.html?lang='+lang);
   const entry=page.locator('#ktShopOpen'), online=page.locator('[data-tavern-mode=online]');
   await entry.waitFor();
   const e=await entry.boundingBox(),o=await online.boundingBox();
   assert(e.height>=44&&e.y+e.height<height&&e.y+e.height<o.y,[e,o,height].map(JSON.stringify).join());
   assert.equal(await page.locator('#ktSettingsDialog :is(#ktShipShopOpen,#ktAvatarShopOpen)').count(),0);
   if(process.env.SHIP_HUB_SHOT&&width===390)await page.screenshot({path:process.env.SHIP_HUB_SHOT+'/title.png'});
   await entry.click();
   const crewSign=page.locator('[data-shop-destination=ktCrewRoom]'), shipSign=page.locator('[data-shop-destination=ktShipyardRoom]');
   await crewSign.waitFor();await shipSign.waitFor();
   assert.match(await crewSign.textContent(),/アバター|Avatars/);
   assert.match(await shipSign.textContent(),/船|Ships/);
   const bg=await page.locator('#ktShopBoardPixels').evaluate(async node=>{
      const href=node.getAttribute('href');
      const img=new Image();img.src=href;await img.decode();return href;
   });
   assert.match(bg,/concept-a-source\.png/);
   if(process.env.SHIP_HUB_SHOT&&width===390)await page.screenshot({path:process.env.SHIP_HUB_SHOT+'/hub.png'});
   async function seeRoom(sign,roomId,name){
     await sign.click();
     const room=page.locator('#'+roomId);
     await room.waitFor();
     const src=await room.locator('.kt-shop-scene').evaluate(async img=>{await img.decode();return img.currentSrc;});
     assert.match(src,new RegExp(name+'-scene-'+(name==='crew'?'redhair':'anime')+(lang==='en'?'-en':'')+'\\.webp'));
     if(process.env.SHIP_HUB_SHOT&&width===390)await page.screenshot({path:process.env.SHIP_HUB_SHOT+'/'+name+'.png'});
     return room;
   }
   const crew=await seeRoom(crewSign,'ktCrewRoom','crew');
   assert.equal(await crew.locator('[data-shop-item]').count(),22);
   const crewList=crew.locator('[data-shop-stock]'), crewArt=crew.locator('.kt-shop-scene');
   const anchor=await crewArt.boundingBox();
   await crewList.evaluate(el=>el.scrollTop=el.scrollHeight);
   assert(await crewList.evaluate(el=>el.scrollTop>0));
   assert.equal((await crewArt.boundingBox()).y,anchor.y);
   await crewList.evaluate(el=>el.scrollTop=0);
   const portrait=crew.locator('[data-shop-item="6"]');
   await portrait.click();
   const detail=page.locator('#ktShopItem');
   await detail.locator('.kt-stock-detail-art').waitFor();
   const spoken=detail.locator('.kt-stock-item-lore');
   assert.equal(await spoken.textContent(),lang==='en'?'“We don’t have to want the same shore. I saved you a seat anyway.”':'「行き先は違ってもいいよ。隣の席、空けといたから。」');
   await page.locator('#ktShopItemClose').click();
   await page.waitForFunction(()=>document.activeElement?.dataset.shopItem==='6');
   await crew.locator('[data-shop-back]').click();
   const yard=await seeRoom(shipSign,'ktShipyardRoom','shipyard');
   const stock=yard.locator('[data-shop-stock]');
   assert.equal(await yard.locator('[data-shop-item]').count(),catalog.length);
   if(signedIn)await page.waitForFunction(()=>document.querySelector('#ktShipyardRoom .kt-stock-balance')?.textContent.includes('1,000'));
   else {
     await page.waitForFunction(()=>{const text=document.querySelector('#ktShipyardRoom .kt-stock-balance')?.textContent; return text&&!text.includes('読み込み中');});
     assert.match(await yard.locator('[data-shop-balance]').textContent(),/ログイン|ブラウザの保存設定/);
   }
   const firepower=yard.locator('[data-ship-firepower]');
   if(lang==='ja')assert.equal(await yard.locator('#ktShipyardRaidLine').textContent(),'船を集めるほど砲撃が強くなるぞ。');
   if(signedIn){
    await firepower.waitFor();
    const expected=(lang==='ja'?'現在の砲撃力':'Current firepower')+' ×1.10';
    assert.equal(await firepower.textContent(),expected);
    assert((await firepower.boundingBox()).y<(await stock.boundingBox()).y);
    await yard.locator('[data-shop-item=nameless]').click();
    await detail.getByRole('button',{name:lang==='ja'?'装備する':'Equip',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('#ktShipyardRoom [data-shop-item=nameless]')?.hasAttribute('data-equipped'));
    assert.equal(await firepower.textContent(),expected);
    await page.locator('#ktShopItemClose').click();
   }else assert.equal(await firepower.isVisible(),false);
   const ordered=await yard.locator('[data-shop-item]').evaluateAll(nodes=>nodes.map(n=>n.dataset.shopItem));
   assert.deepEqual(ordered.slice(0,3),['nameless','ranger',signedIn?'cutty-sark':'mary-celeste']);
   assert(ordered.indexOf('swallow')<ordered.indexOf('palatine'),'equal prices retain catalog order');
   assert.deepEqual(ordered.filter(id=>id!=='pirate-santa-ship').slice(-2),['dutchman','royal-fortune']);
   const hero=yard.locator('.kt-shop-scene'), start=await hero.boundingBox();
   await stock.evaluate(el=>el.scrollTop=el.scrollHeight);
   assert(await stock.evaluate(el=>el.scrollTop>0));
   const finish=await hero.boundingBox();
   assert.equal(finish.y,start.y,'scrolling stock must not move the shopkeeper');
   await stock.evaluate(el=>el.scrollTop=0);
   const hull=yard.locator('[data-shop-item=dutchman]');
   await hull.click();
   await detail.locator('.kt-stock-detail-art').evaluate(img=>img.decode());
   assert.match(await detail.textContent(),/5,000/);
   if(process.env.SHIP_HUB_SHOT&&width===390)await page.screenshot({path:process.env.SHIP_HUB_SHOT+'/detail.png'});
   await page.locator('#ktShopItemClose').click();
   await page.waitForFunction(()=>document.activeElement?.dataset.shopItem==='dutchman');
   await yard.locator('[data-shop-back]').click();
   assert(await page.locator('#ktShopHub').isVisible());
   await page.locator('#ktShopHubClose').click();
   await page.waitForFunction(()=>document.activeElement?.id==='ktShopOpen');
   assert.deepEqual(errors,[]);
   console.log(width,lang,signedIn?'account':'guest','hub OK');
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
