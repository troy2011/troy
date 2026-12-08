const {test,expect}=require('@playwright/test');
const path=require('node:path');
const fixture = [
  {rank:1,name:'月影の船長',avatarId:18,shipId:'dutchman',flagId:'4',currentRating:1240,games:18,peakRating:1385},
  {rank:1,name:'星の航海士',avatarId:17,shipId:'ranger',flagId:'8',currentRating:1355,games:9,peakRating:1385},
  {rank:3,name:'金貨の案内人',avatarId:15,currentRating:1250,games:6,peakRating:1268},
  {rank:4,name:'静かな灯台守',avatarId:9,currentRating:1100,games:4,peakRating:1180},
  {rank:5,name:'潮風の旅人',avatarId:null,shipId:'unknown-hull',flagId:'troy-private',currentRating:1107,games:3,peakRating:1107},
];
for (const width of [320,390,1280]) test('leaderboard is lazy, responsive and preserves shared rank '+width,async({page})=>{
  await page.setViewportSize({width,height:width<=390?720:900});
  let calls=0;
  const privateArtRequests=[];
  page.on('request',r=>{if(new URL(r.url()).pathname==='/api/troy-flag-art')privateArtRequests.push(r.url());});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname==='/api/rating-leaderboard') { calls++; return route.fulfill({json:{entries:fixture}}); }
    if(pathname==='/api/me')return route.fulfill({json:{user:{name:'月影の船長',rating:1225,games:15,avatarId:18}}});
    return route.fulfill({json:{gold:0,ownedAvatarIds:[18],equippedAvatarId:18,starterClaimed:true,catalog:[]}});
  });
  await page.goto('/tarot-kingdom-table.html');
  await page.getByRole('button',{name:'設定',exact:true}).click();
  await expect(page.locator('#ktAccount')).toContainText('1225');
  expect(calls).toBe(0);
  const trigger=page.getByRole('button',{name:'レートランキング'});
  await trigger.click();
  const dialog=page.getByRole('dialog',{name:'レートランキング'});
  await expect(dialog.getByRole('rowheader')).toHaveCount(5);
  await expect(dialog.getByText('1位',{exact:true})).toHaveCount(2);
  await expect(dialog.getByText('3位',{exact:true})).toHaveCount(1);
  await expect(dialog.getByText('1,385',{exact:true})).toHaveCount(2);
  expect(calls).toBe(1);
  expect(await dialog.evaluate(node=>node.scrollWidth <= node.clientWidth)).toBe(true);
  if(process.env.KT_PEAK_SHOT && width===390) await page.screenshot({path:path.join(process.env.KT_PEAK_SHOT,'rating-leaderboard-390.png')});
  const button=dialog.getByRole('button',{name:'月影の船長の詳細を見る'});
  await button.focus();
  await page.keyboard.press('Enter');
  const detail=page.getByRole('dialog',{name:'プレイヤー詳細'});
  await expect(detail).toBeVisible();
  await expect(detail.getByText('月影の船長',{exact:true})).toBeVisible();
  await expect(detail.locator('dd')).toHaveText(['1','1,240','1,385','18']);
  await expect(detail.locator('.kt-rating-profile-gear-label')).toHaveText(['船','海賊旗']);
  await expect(detail.locator('.kt-rating-profile-gear-name')).toHaveText(['フライング・ダッチマン','フォーカード']);
  await expect(detail.locator('img')).toHaveCount(3);
  await expect.poll(()=>detail.locator('img').evaluateAll(images=>images.every(i=>i.complete&&i.naturalWidth>0))).toBe(true);
  if(process.env.KT_PEAK_SHOT) await page.screenshot({path:path.join(process.env.KT_PEAK_SHOT,'rating-equipment-'+width+'.png')});
  expect(await detail.evaluate(node=>node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(detail).toBeHidden();
  await expect(button).toBeFocused();
  const last=dialog.getByRole('row').last();
  await last.locator('td').last().click();
  await expect(detail.getByText('潮風の旅人',{exact:true})).toBeVisible();
  await expect(detail.locator('img')).toHaveCount(0);
  await expect(detail.getByText('未装備',{exact:true})).toHaveCount(2);
  expect(privateArtRequests).toEqual([]);
  await detail.getByRole('button',{name:'ランキングに戻る'}).click();
  await expect(last.getByRole('button')).toBeFocused();
  expect(calls).toBe(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});
test('public guest leaderboard retry and empty ledger',async({page})=>{
  let status=401;
  await page.route('**/api/**',route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname!=='/api/rating-leaderboard')return route.fulfill({json:{user:null}});
    if(status===503)return route.fulfill({status,body:'Service unavailable',contentType:'text/plain'});
    return route.fulfill({status,json:status===200?{entries:[]}:{error:'ログイン'}});
  });
  await page.goto('/tarot-kingdom-table.html');
  await page.getByRole('button',{name:'設定',exact:true}).click();
  const trigger=page.getByRole('button',{name:'レートランキング'});
  await trigger.click();
  const dialog=page.getByRole('dialog',{name:'レートランキング'});
  await expect(dialog.getByRole('button',{name:'再試行'})).toBeVisible();
  await expect(dialog.getByRole('link',{name:'ログイン'})).toBeHidden();
  status=503;
  await dialog.getByRole('button',{name:'再試行'}).click();
  await expect(dialog.getByText('ランキングを表示できません。接続を確認して再試行してください。')).toBeVisible();
  status=200;
  await dialog.getByRole('button',{name:'再試行'}).click();
  await expect(dialog.getByText('まだレート戦の記録がありません。')).toBeVisible();
  await expect(dialog.getByRole('table')).toBeHidden();
});

test('English profile opens the chosen entry even when two captains share their name and rank',async({page})=>{
  const duplicate=fixture.slice(0,2).map(v=>({...v,name:'Captain'}));
  await page.route('**/api/**',r=>r.fulfill({json:new URL(r.request().url()).pathname==='/api/rating-leaderboard'?{entries:duplicate}:{user:{name:'Viewer',rating:1000,games:1}}}));
  await page.goto('/tarot-kingdom-table.html?lang=en');
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByRole('button',{name:'Rating leaderboard'}).click();
  const trigger=page.getByRole('button',{name:'View profile: Captain'}).nth(1);
  await trigger.click();
  const profile=page.getByRole('dialog',{name:'Player profile'});
  await expect(profile.locator('dt')).toHaveText(['Rank','Current rating','Peak rating','Rated matches']);
  await expect(profile.locator('dd')).toHaveText(['1','1,355','1,385','9']);
  await expect(profile.locator('.kt-rating-profile-gear-label')).toHaveText(['Ship','Pirate flag']);
  await expect(profile.locator('.kt-rating-profile-gear-name')).toHaveText(['Ranger','Royal Straight Flush']);
  await profile.getByRole('button',{name:'Back to rankings'}).click();
  await expect(trigger).toBeFocused();
});

test('leaderboard visitor sees the equipped TROY flag without going into a match',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const imageRequests=[];
  await page.route('**/api/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/rating-leaderboard')return route.fulfill({json:{entries:[
      {...fixture[0],name:'トロイ',flagId:null,publicTroyFlag:true},
      {...fixture[1],name:'旅人',flagId:'troy-private'} // Not enough to request art.
    ]}});
    if(url.pathname==='/api/troy-flag-art'){
      imageRequests.push(url.search);
      return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>'});
    }
    return route.fulfill({json:{user:{name:'見学者',rating:1000,games:0},guestAvailable:true}});
  });
  await page.goto('/tarot-kingdom-table.html?lang=ja');
  await page.getByRole('button',{name:'設定',exact:true}).click();
  await page.getByRole('button',{name:'レートランキング'}).click();
  await page.getByRole('button',{name:'トロイの詳細を見る'}).click();
  const profile=page.getByRole('dialog',{name:'プレイヤー詳細'});
  await expect(profile.getByText('TROYの海賊旗')).toBeVisible();
  await expect.poll(()=>profile.locator('.kt-rating-profile-gear-flag').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  expect(imageRequests).toEqual(['?leaderboard=1']);
  await profile.getByRole('button',{name:'ランキングに戻る'}).click();
  await page.getByRole('button',{name:'旅人の詳細を見る'}).click();
  await expect(profile.locator('.kt-rating-profile-gear-flag')).toHaveCount(0);
  expect(imageRequests).toEqual(['?leaderboard=1']);
});
