const assert=require('node:assert/strict');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {DatabaseSync}=require('node:sqlite');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const port=44356,base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/playwright-static-server.cjs','--port',String(port),'--root','public'],{stdio:'ignore'});
(async()=>{let browser;
try{
 const {handleApi}=await import('../server/api.mjs');
 const db=new DatabaseSync(':memory:');
 for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
 const storage={prepare(query){return {values:[],bind(...v){this.values=v;return this},first(){return db.prepare(query).get(...this.values)??null},all(){return {results:db.prepare(query).all(...this.values)}},run(){return {meta:{changes:Number(db.prepare(query).run(...this.values).changes)}}}}},batch(statements){db.exec('BEGIN');try{const result=statements.map(s=>s.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
 const call=(user,url,method='GET',body)=>handleApi(new Request(base+url,{method,headers:{Origin:base},body}),storage,{identity:user?{id:user}:null});
 db.prepare('INSERT INTO avatar_wallets(user_id,gold,starter_avatar_id,equipped_avatar_id) VALUES(?,?,0,0)').run('owner',450);
 for(const id of ['viewer','buyer'])db.prepare('INSERT INTO avatar_wallets(user_id,gold,starter_avatar_id,equipped_avatar_id) VALUES(?,?,0,0)').run(id, id==='buyer'?450:0);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 for(const [width,height,lang,user] of [[320,568,'ja','owner'],[390,720,'ja','owner'],[412,915,'ja','owner'],[1280,900,'en',null]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<600,deviceScaleFactor:width===390?2:1,locale:lang==='ja'?'ja-JP':'en-US'});
  const errors=[];
  page.on('request',req=>assert.doesNotMatch(req.url(),/stripe|card-back-checkout/));page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',async r=>{const req=r.request();const url=new URL(req.url());const response=await call(user,url.pathname,req.method(),req.postData()??undefined);await r.fulfill({status:response.status,contentType:'application/json',body:await response.text()})});
  await page.goto(base+'/tarot-kingdom-table.html?lang='+lang);
  await page.locator('#ktShopOpen').click();
  await page.evaluate(()=>document.fonts.ready);
  const hub=page.locator('#ktShopHub');
  const visible=lang==='ja'?['アバター','船','カード裏面','海賊旗','戻る']:['Avatars','Ships','Card Backs','Pirate Flags','Back'];
  for(const label of visible)assert.equal(await hub.getByRole('button',{name:label,exact:true}).count(),1);
  await page.evaluate(async()=>{const img=new Image();img.src=document.querySelector('#ktShopBoardPixels').getAttribute('href');await img.decode();});
  if(lang==='en'&&process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/shop-a-en.png'});
  for (const id of ['ktCrewRoom','ktShipyardRoom']){
   await hub.locator('[data-shop-destination='+id+']').click();
   const destination=page.locator('#'+id);
   assert.ok(await destination.isVisible());
   await destination.locator('[data-shop-back]').click();
   assert.ok(await hub.isVisible());
  }
  const buttons=hub.locator('.kt-shop-hub-categories button, #ktShopHubClose');
  const sizes=await buttons.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom}}));
  assert.equal(sizes.length,5);
  for(const r of sizes)assert.ok(r.x>=0&&r.x+r.w<=width&&r.y>=0&&r.b<=height&&r.h>=44,JSON.stringify(r));
  for(let i=0;i<sizes.length;i++)for(let j=i+1;j<sizes.length;j++){
   const a=sizes[i],b=sizes[j];assert.ok(a.b<=b.y||a.x+a.w<=b.x||b.x+b.w<=a.x,JSON.stringify(sizes));
  }
  // Use the source illustration's coordinates, not the buttons' DOM boxes, to detect drift.
  const frame=await hub.locator('.kt-shop-a-art').boundingBox();
  const pos=(x,y)=>[frame.x+(x-95)*frame.width/612,frame.y+(y-18)*frame.height/994];
  const hit=async(x,y)=>{
   const [px,py]=pos(x,y);
   return page.evaluate(([px,py])=>{
    const button=document.elementFromPoint(px,py)?.closest('button');
    return (button?.dataset.shopDestination??button?.id) || (button?button.outerHTML.slice(0,180):null);
   },[px,py]);
  };
  const tap=async(x,y)=>{
   const [px,py]=pos(x,y);
   if(width<600)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
  };
  for(const [id,x1,y1,x2,y2] of [
   ['ktCrewRoom',150,496,661,612],['ktShipyardRoom',150,633,661,749],
   ['ktCardBackRoom',150,761,398,847],['ktFlagRoom',413,761,661,847],['ktShopHubClose',298,857,516,916],
  ]){
   const cx=(x1+x2)/2,cy=(y1+y2)/2;
   for(const [x,y] of [[cx,cy],[x1+9,cy],[x2-9,cy],[cx,y1+5],[cx,y2-5]])
    assert.equal(await hit(x,y),id,width+': '+id+' illustrated target at '+x+','+y);
   await tap(x1+12,cy);
   if(id==='ktShopHubClose'){assert.ok(!await hub.isVisible());await page.locator('#ktShopOpen').click();}
   else{
    const destination=page.locator('#'+id);await destination.waitFor({state:'visible'});
    await destination.locator('[data-shop-back]').click();
   }
  }
  for(const [x,y] of [[400,480],[400,622],[400,755],[405,805],[400,852],[400,945],[126,550],[687,685]]){
   assert.equal(await hit(x,y),null,width+': non-button gap at '+x+','+y);
   await tap(x,y);
   assert.ok(await hub.isVisible());
   assert.equal(await page.locator('.kt-shop-destination[open]').count(),0,width+': gap opened a room at '+x+','+y);
  }

  if(user&&width===390&&process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/ショップ入口.png'});
  await page.locator('[data-shop-destination=ktCardBackRoom]').click();
  const room=page.locator('#ktCardBackRoom'), art=room.locator('.kt-shop-scene'), stock=room.locator('.kt-shop-stock');
  const asset=await art.evaluate(async img=>{await img.decode();return img.currentSrc});
  assert.ok(asset.endsWith(lang==='ja'?'/workshop.webp':'/workshop-en.webp'),asset);
  await page.waitForFunction(() => !document.querySelector('#ktCardBackRoom .kt-stock-balance')?.textContent.includes('…'));
  const tiles=room.locator('[data-shop-item]');
  assert.equal(await tiles.count(),6);
  if(user&&width===390&&process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/カード裏面ショップ.png'});
  const start=await art.boundingBox();await stock.evaluate(el=>el.scrollTop=el.scrollHeight);assert.equal((await art.boundingBox()).y,start.y);
  await room.locator('[data-shop-item=moon]').click();
  const body=page.locator('#ktShopItemBody'), action=body.locator('button');
  await body.locator('img').evaluate(img=>img.decode());
  if(!user){
   // Browser-save mode must not bring back the old mandatory sign-in prompt.
   const guestMode=await page.locator('html').getAttribute('data-kt-guest-mode');
   if(guestMode)assert.equal(await body.locator('a').count(),0);
   else assert.match(await body.locator('a').textContent(),/Sign in/);
  }
  if(user&&width===320){
   assert.match(await action.textContent(),/300ポイントで交換/);
   await action.click();await action.click();
   await page.waitForFunction(()=>document.querySelector('#ktShopItemStatus').textContent.includes('入手しました'));
   assert.match(await action.textContent(),/装備する/);await action.click();
   await page.waitForFunction(()=>document.querySelector('#ktShopItemStatus').textContent.includes('装備しました'));
   assert.equal(db.prepare('SELECT gold FROM avatar_wallets WHERE user_id=?').get(user).gold,150);
   assert.equal(db.prepare('SELECT card_back_id AS id FROM card_back_loadouts WHERE user_id=?').get(user).id,'moon');
  }
  if(user&&width===390){
   assert.match(await body.textContent(),/装備中/);
   if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/カード裏面の拡大.png'});
  }
  await page.locator('#ktShopItemClose').click();
  await room.locator('[data-shop-back]').click();assert.ok(await page.locator('#ktShopHub').isVisible());
  assert.deepEqual(errors,[]);await page.close();console.log(width,lang,user?'account':'guest','OK');
 }
 const post=async (id,url,data)=>(await call(id,'/api'+url,'POST',JSON.stringify(data))).json();
 let room=await post('viewer','/rooms',{seats:3,name:'観察役'});
 await post('owner','/rooms/'+room.code+'/join',{actionId:crypto.randomUUID(),name:'船長'});
 const current=await (await call('viewer','/api/rooms/'+room.code)).json();
 room=await post('viewer','/rooms/'+room.code+'/start',{revision:current.revision,actionId:crypto.randomUUID(),fillCpu:true});
 const page=await browser.newPage({viewport:{width:375,height:667}});
 await page.route('**/api/**',async r=>{const req=r.request();const response=await call('viewer',new URL(req.url()).pathname,req.method(),req.postData()??undefined);await r.fulfill({status:response.status,contentType:'application/json',body:await response.text()})});
 await page.goto(base+'/tarot-kingdom-table.html?lang=ja&room='+room.code);
 await page.waitForFunction(()=>!!document.querySelector('.kt-fan-card[src$="/moon.webp"]'),null,{timeout:12000});
 assert.ok(await page.locator('.kt-fan-card[src*="/pirate-tarot/back.webp"]').count());
 assert.equal(await page.locator('#ktHand [src$="/moon.webp"]').count(),0);
 const saved=db.prepare('SELECT state FROM rooms WHERE code=?').get(room.code);const state=JSON.parse(saved.state);
 const count=await page.locator('.kt-fan-card[src$="/moon.webp"]').count();
 await page.locator('.kt-fan-card[src$="/moon.webp"]').first().evaluate(el=>el.dataset.backTestNode='retained');
 state.members.find(m=>m.id==='owner').cardBackId='chart';
 db.prepare('UPDATE rooms SET state=?,revision=revision+1 WHERE code=?').run(JSON.stringify(state),room.code);
 await page.waitForFunction(()=>document.querySelector('.kt-fan-card[data-back-test-node="retained"]')?.getAttribute('src')?.endsWith('/chart.webp'),null,{timeout:12000});
 assert.equal(await page.locator('.kt-fan-card[src$="/chart.webp"]').count(),count);
 console.log('equipped art only on human owner’s concealed fan, no card data, same-count update retains DOM');
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1});
