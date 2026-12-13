const {test,expect}=require('@playwright/test');
const path=require('node:path');
for(const [width,height,lang] of [[320,568,'ja'],[390,844,'ja'],[390,844,'en']])test('actual shop opens flags, states/counts, close and previous categories '+width+' '+lang,async({page})=>{
 await page.setViewportSize({width,height});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:practice-role-records:v1',JSON.stringify({'2':53,'five-card-finish':9,'5':9,triplet:29,'no-quarter':190})));
 await page.route('**/api/**',r=>{
  const p=new URL(r.request().url()).pathname;
  return r.fulfill({json:p.endsWith('/flag-role-records')?{cpu:{'five-card-finish':1,triplet:1},online:{'2':2,'5':1,'no-quarter-win':99,broadside:9},unclassified:0}:p.endsWith('/me')?{user:{name:'船長',rating:1050,games:3}}:{gold:0,catalog:[],ownedCardBackIds:[],ownedAvatarIds:[],ownedShipIds:[]}});
 });
 await page.goto('/tarot-kingdom-table.html?lang='+lang);
 await page.locator('#ktShopOpen').click();
 const door=page.locator('[data-shop-destination=ktFlagRoom]');
 const doors=await page.locator('.kt-shop-hub-categories button,#ktShopHubClose').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];}));
 for(let i=0;i<doors.length;i++)for(let j=i+1;j<doors.length;j++){
  const [x,y,r,b]=doors[i],[X,Y,R,B]=doors[j];
  expect(Math.min(r,R)<=Math.max(x,X)||Math.min(b,B)<=Math.max(y,Y)).toBeTruthy();
 }
 if(process.env.KT_FLAG_SHOTS&&width===390&&lang==='ja')await page.screenshot({path:path.join(process.env.KT_FLAG_SHOTS,'shop-hub.png')});
 await door.click();
 const room=page.locator('#ktFlagRoom'),detail=page.locator('#ktFlagItem');
 await expect(room.locator('[data-flag-id]')).toHaveCount(19);
 for(const [id,left] of [['five-card-finish',9],['5',9],['triplet',29]]){
   const flag=room.locator('[data-flag-id="'+id+'"]'), progress=flag.locator('small');
   await expect(progress).toHaveAttribute('data-unlocked','true');await flag.click();
   await expect(detail.locator('.kt-flag-detail-count')).toContainText(lang==='ja'?'対戦用 あと'+left+'回':'Matches '+left+' to go');
   await detail.locator('form button').click();
 }
 await expect(room.locator('[data-flag-id="no-quarter-win"] small')).toHaveAttribute('data-unlocked','true');
 await expect(room.locator('[data-flag-id="2"] small')).toHaveText(lang==='ja'?'あと45回':'45 to go');
 await room.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
 if(process.env.KT_FLAG_SHOTS&&lang==='ja')await room.screenshot({path:path.join(process.env.KT_FLAG_SHOTS,'flag-shop-'+width+'.png')});
 const flush=room.locator('[data-flag-id="2"]');await flush.click();
 await expect(detail.locator('h2')).toHaveText(lang==='ja'?'フラッシュ':'Flush');
 await expect(detail.locator('[data-flag-detail]')).toContainText(lang==='ja'?'同じスートの5枚':'Five cards sharing a suit');
 await expect(detail).toContainText(lang==='ja'?'対戦用 あと98回':'Matches 98 to go');
 if(process.env.KT_FLAG_SHOTS&&width===390&&lang==='ja')await detail.screenshot({path:path.join(process.env.KT_FLAG_SHOTS,'flag-detail.png')});
 await detail.locator('form button').click();await expect(flush).toBeFocused();
 const broad=room.locator('[data-flag-id="broadside"]');
 await broad.click();
 await expect(detail).toContainText(lang==='ja'?'同じ局で5枚役を2回':'two five-card hands in the same round');
 await expect(detail.locator('.kt-flag-state')).toHaveAttribute('data-unlocked','true');
 await detail.locator('form button').click();
 const last=room.locator('[data-flag-id="plunder-and-burn"]');await last.click();await expect(detail).toBeVisible();await detail.locator('form button').click();
 await room.locator('[data-shop-back]').click();await expect(door).toBeFocused();
 for(const id of ['ktCardBackRoom','ktCrewRoom','ktShipyardRoom']){
   await page.locator('[data-shop-destination='+id+']').click();await expect(page.locator('#'+id)).toBeVisible();await page.locator('#'+id+' [data-shop-back]').click();
 }
 expect(errors).toEqual([]);
});
test('a missing or legacy combined endpoint never converts its counts to unlocks or reports 0 online',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({json:{counts:{'8':500},user:null}}));
 await page.goto('/tarot-kingdom-table.html?lang=ja');await page.locator('#ktShopOpen').click();await page.locator('[data-shop-destination=ktFlagRoom]').click();
 await expect(page.locator('[data-flag-note]')).toContainText('対戦記録を取得できません');
 await page.locator('[data-flag-id="8"]').click();
 await expect(page.locator('#ktFlagItem')).toContainText('対戦用 未確認');
 await expect(page.locator('#ktFlagItem .kt-flag-state')).toHaveText('未確認');
});

test('practice and online flag equipment are separate, with server-verified CPU progress',async({page})=>{
 let equipped=null;
 await page.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:practice-role-records:v1',JSON.stringify({'5':10})));
 await page.route('**/api/**',route=>{
  const p=new URL(route.request().url()).pathname;
  if(p==='/api/me')return route.fulfill({json:{user:{name:'船長',rating:1050,games:3}}});
  if(p==='/api/flag-role-records')return route.fulfill({json:{cpu:{'2':99},online:{'2':1,'5':2},unclassified:0}});
  if(p==='/api/flag-loadout'){
    if(route.request().method()==='POST') equipped=route.request().postDataJSON().flagId;
    return route.fulfill({json:{flagId:equipped}});
  }
  return route.fulfill({json:{}});
 });
 await page.goto('/tarot-kingdom-table.html?lang=ja');
 await page.locator('#ktShopOpen').click();
 await page.locator('[data-shop-destination=ktFlagRoom]').click();
 const detail=page.locator('#ktFlagItem');
 await page.locator('[data-flag-id="5"]').click();
 await expect(detail).toContainText('対戦用にはCPUレート戦とオンライン対戦の記録を合算');
 await expect(detail.locator('[data-online-flag]')).toHaveCount(0);
 await detail.locator('[data-practice-flag]').click();
 await expect(detail.locator('[data-practice-flag]')).toHaveText('練習用の旗を外す');
 await detail.locator('form button').click();
 await page.locator('[data-flag-id="2"]').click();
 await detail.locator('[data-online-flag]').click();
 await expect(detail.locator('[data-online-flag]')).toHaveText('対戦用の旗を外す');
 expect(equipped).toBe('2');
 await detail.locator('[data-online-flag]').click();
 await expect(detail.locator('[data-online-flag]')).toHaveText('オンライン対戦で掲げる');
 expect(equipped).toBe(null);
});

test('unearned hidden flags are invisible; online and practice unlock their own equipment',async({page})=>{
 let counts={},equipped=null;
 await page.route('**/api/**',route=>{
  const {pathname}=new URL(route.request().url());
  if(pathname==='/api/me')return route.fulfill({json:{user:{name:'Tester',rating:1050,games:1}}});
  if(pathname==='/api/flag-role-records')return route.fulfill({json:{cpu:{'weigh-anchor':1},online:counts,unclassified:0}});
  if(pathname==='/api/flag-loadout'){
   if(route.request().method()==='POST')equipped=route.request().postDataJSON().flagId;
   return route.fulfill({json:{flagId:equipped}});
  }
  return route.fulfill({json:{}});
 });
 await page.setViewportSize({width:390,height:844});
 await page.goto('/tarot-kingdom-table.html?lang=ja');
 await page.locator('#ktShopOpen').click();
 const door=page.locator('[data-shop-destination=ktFlagRoom]'), room=page.locator('#ktFlagRoom'), detail=page.locator('#ktFlagItem');
 await door.click();
 await expect(room.locator('[data-flag-id]')).toHaveCount(19);
 await expect(room).not.toContainText('シンク・オア・スイム');
 await expect(room).not.toContainText('ノー・プレイ、ノー・ペイ');
 await room.locator('[data-shop-back]').click();
 counts={'sink-or-swim':1,'weigh-anchor':1};
 await page.evaluate(()=>localStorage.setItem('tarot-kingdom-table:practice-role-records:v1:no-prey-no-pay','1'));
 await door.click();
 await expect(room.locator('[data-flag-id]')).toHaveCount(22);
 await room.locator('[data-flag-id="weigh-anchor"]').click();
 await expect(detail).toContainText('オンライン対人戦');
 await detail.locator('form button').click();
 await room.locator('[data-flag-id="sink-or-swim"]').click();
 await expect(detail).toContainText('数字2以下');
 await detail.locator('[data-online-flag]').click();
 await expect(detail.locator('[data-online-flag]')).toHaveText('対戦用の旗を外す');
 expect(equipped).toBe('sink-or-swim');
 await detail.locator('form button').click();
 await room.locator('[data-flag-id="no-prey-no-pay"]').click();
 await expect(detail).toContainText('単独1位');
 await expect(detail.locator('[data-online-flag]')).toHaveCount(0);
 await detail.locator('[data-practice-flag]').click();
 await expect(detail.locator('[data-practice-flag]')).toHaveText('練習用の旗を外す');
});

test('new role flags decode and enforce the exact unlock thresholds in the shop',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let ledger={cpu:{'final-trump':99,careening:99},online:{'feed-the-fish':1,marooned:1,'against-the-tide':1},unclassified:0};
 await page.route('**/api/**',r=>{
  const pathname=new URL(r.request().url()).pathname;
  return r.fulfill({json:pathname==='/api/flag-role-records'?ledger:pathname==='/api/me'?{user:{name:'Tester',rating:1050,games:1}}:{flagId:null}});
 });
 await page.goto('/tarot-kingdom-table.html?lang=ja');
 await page.locator('#ktShopOpen').click();
 const door=page.locator('[data-shop-destination=ktFlagRoom]');
 const room=page.locator('#ktFlagRoom'), item=page.locator('#ktFlagItem');
 const flag=id=>room.locator('[data-flag-id="'+id+'"]');
 await door.click();
 await expect(flag('final-trump').locator('small')).toHaveText('あと1回');
 await expect(flag('careening').locator('small')).toHaveText('あと1回');
 await expect(flag('feed-the-fish')).toHaveCount(1);
 await expect(flag('marooned')).toHaveCount(1);
 await expect(flag('keelhaul')).toHaveCount(0);
 await room.locator('[data-shop-back]').click();
 ledger.cpu['final-trump']=100;ledger.cpu.careening=100;ledger.online.keelhaul=1;
 await door.click();
 for (const id of ['keelhaul','feed-the-fish','marooned','final-trump','careening']) {
  await expect(flag(id).locator('small')).toHaveText('解放済み');
  await flag(id).locator('img').evaluate(img=>img.decode());
 }
 const transparent=flag('against-the-tide').locator('img');
 await expect(transparent).toHaveAttribute('src',/against-the-tide-transparent\.webp$/);
 expect(await transparent.evaluate(async img=>{
  await img.decode();
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
  return [c.width,c.height,ctx.getImageData(0,0,1,1).data[3],ctx.getImageData(c.width/2,c.height/2,1,1).data[3]];
 })).toEqual([640,320,0,255]);
 await flag('against-the-tide').click();
 await expect(item.locator('.kt-flag-detail-art')).toHaveAttribute('src',/against-the-tide-transparent\.webp$/);
 await item.locator('form button').click();
 await flag('keelhaul').click();
 await expect(item).toContainText('合計5枚以上');
 await expect(item.locator('[data-online-flag]')).toBeVisible();
});

test('Crimson flag stays hidden until its own first defeat and can equip it',async({page})=>{
 let crimsonKrakenDefeats=0, equipped=null;
 const crimsonArtRequests=[];
 page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/crimson-kraken-slayer.webp'))crimsonArtRequests.push(r.url());});
 await page.setViewportSize({width:390,height:844});
 await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/me') return route.fulfill({json:{user:{name:'Tester',rating:1500,games:2,krakenDefeats:9,crimsonKrakenDefeats}}});
    if(path==='/api/flag-role-records') return route.fulfill({json:{cpu:{},online:{},unclassified:0}});
    if(path==='/api/flag-loadout'){
        if(route.request().method()==='POST') equipped=route.request().postDataJSON().flagId;
        return route.fulfill({json:{flagId:equipped}});
    }
    return route.fulfill({json:{}});
 });
 await page.goto('/tarot-kingdom-table.html?lang=ja');
 await page.locator('#ktShopOpen').click();
 const door=page.locator('[data-shop-destination=ktFlagRoom]'), room=page.locator('#ktFlagRoom'), detail=page.locator('#ktFlagItem');
 await door.click();
 const flag=room.locator('[data-flag-id="crimson-kraken-slayer"]');
 const regular=room.locator('[data-flag-id="kraken-slayer"]');
 await expect(regular).toBeVisible();
 await expect(regular.locator('img')).toHaveAttribute('src',/kraken-slayer-v2\.webp$/);
 await expect.poll(()=>regular.locator('img').evaluate(i=>i.complete&&i.naturalWidth===640)).toBe(true);
 await expect(flag).toHaveCount(0);
 await expect(room).not.toContainText('紅クラーケン');
 expect(crimsonArtRequests).toHaveLength(0);
 await room.locator('[data-shop-back]').click();
 crimsonKrakenDefeats=1; await door.click(); await flag.click();
 await expect(detail).toContainText('レートCPU戦で紅クラーケンを1回討伐（単独1位）');
 await expect(detail.locator('.kt-flag-state')).toHaveText('解放済み');
 await expect(detail.locator('[data-practice-flag]')).toHaveCount(0);
 await expect.poll(()=>detail.locator('img').evaluate(i=>i.complete&&i.naturalWidth===640)).toBe(true);
 await detail.getByRole('button',{name:'対戦で掲げる'}).click();
 expect(equipped).toBe('crimson-kraken-slayer');
 await expect(detail.getByRole('button',{name:'対戦用の旗を外す'})).toBeVisible();
});
