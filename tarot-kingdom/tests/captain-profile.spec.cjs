const {test,expect}=require('@playwright/test');

for (const lang of ['ja','en']) test('guest can skip on practice entry and save name and free avatar together: '+lang,async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:'reduce'});
  let name='旅人', avatarId=null, calls=0, saved;
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/me')return route.fulfill({json:{user:{name,avatarId,rating:1000,games:0},guestAvailable:true,authProvider:'guest'}});
    if(path==='/api/avatar-shop')return route.fulfill({json:{starterClaimed:avatarId!==null,equippedAvatarId:avatarId,ownedAvatarIds:avatarId===null?[]:[avatarId],gold:0,catalog:[]}});
    if(path==='/api/profile'){
      calls++; saved=route.request().postDataJSON();
      if(calls===1)return route.fulfill({status:500,json:{error:'test retry'}});
      name=saved.name??name;avatarId=saved.starterAvatarId??avatarId;
      return route.fulfill({json:{name,avatarId}});
    }
    return route.fulfill({json:{}});
  });
  await page.goto('/tarot-kingdom-table.html?lang='+lang+'#practice');
  const start=page.locator('#ktStart'), dialog=page.locator('#ktCaptainProfile'), entry=page.locator('#ktTavernCpu [data-captain-editor]');
  await expect(start).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(entry).toHaveText(lang==='ja'?'名前と無料アバターを設定':'Set your name and free avatar');
  await expect(entry).toHaveClass(/kt-captain-link--incomplete/);
  expect((await entry.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await entry.click();
  await expect(dialog.locator('[data-starter-avatar]')).toHaveCount(7);
  await expect(dialog.locator('[aria-pressed=true]')).toHaveCount(0);
  await page.locator('#ktCaptainLater').click();
  await expect(dialog).toBeHidden();
  await expect(start).toBeEnabled();
  expect(calls).toBe(0);
  await entry.click();
  await page.locator('#ktCaptainName').fill('リーフ');
  await page.locator('[data-starter-avatar="0"]').click();
  await expect(page.locator('[data-starter-avatar="0"]')).toHaveAttribute('aria-pressed','true');
  expect(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth)).toBe(true);
  if(lang==='ja' && process.env.KT_CAPTAIN_SCREENSHOT)await page.screenshot({path:process.env.KT_CAPTAIN_SCREENSHOT});
  await page.locator('#ktCaptainSave').click();
  await expect(page.locator('#ktCaptainStatus')).toContainText(lang==='ja'?'保存できません':'Could not save');
  await expect(page.locator('#ktCaptainName')).toHaveValue('リーフ');
  await page.locator('#ktCaptainSave').click();
  await expect(dialog).toBeHidden();
  expect(saved).toEqual({name:'リーフ',starterAvatarId:0});
  await page.reload();
  await expect(entry).toHaveText(lang==='ja'?'プロフィール設定':'Profile settings');
  await expect(entry).not.toHaveClass(/kt-captain-link--incomplete/);
  await entry.click();
  await expect(page.locator('#ktCaptainName')).toHaveValue('リーフ');
  await expect(page.locator('#ktCaptainCrew')).toBeHidden();
  await page.locator('#ktCaptainClose').click();
  await start.click();
  await expect(page.locator('#ktTable')).toBeVisible();
});

test('name entry stays prominent after choosing only the free avatar',async({page})=>{
  await page.setViewportSize({width:390,height:760});
  await page.emulateMedia({reducedMotion:'reduce'});
  let name='旅人', avatarId=null;
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/me')return route.fulfill({json:{user:{name,avatarId,rating:1000,games:0},guestAvailable:true,authProvider:'guest'}});
    if(path==='/api/avatar-shop')return route.fulfill({json:{starterClaimed:avatarId!==null,equippedAvatarId:avatarId,ownedAvatarIds:avatarId===null?[]:[avatarId],gold:0,catalog:[]}});
    if(path==='/api/profile'){
      const p=route.request().postDataJSON();
      name=p.name??name; avatarId=p.starterAvatarId??avatarId;
      return route.fulfill({json:{name,avatarId}});
    }
    return route.fulfill({json:{}});
  });
  await page.goto('/tarot-kingdom-table.html#cpu');
  const cta=page.locator('#ktTavernCpu [data-captain-editor]');
  const play=page.locator('#ktRatedCpu');
  await expect(cta).toHaveText('名前と無料アバターを設定');
  await expect(play).toBeEnabled();
  await expect(cta).toHaveClass(/kt-captain-link--incomplete/);
  const [a,b]=await Promise.all([play.boundingBox(),cta.boundingBox()]);
  expect(b.y).toBeGreaterThanOrEqual(a.y+a.height);
  if(process.env.KT_PROFILE_ENTRY_PREVIEW)await page.screenshot({path:process.env.KT_PROFILE_ENTRY_PREVIEW});
  await cta.click();
  await page.locator('[data-starter-avatar="0"]').click();
  await page.locator('#ktCaptainSave').click();
  await expect(cta).toHaveText('対戦名を設定');
  await expect(cta).toHaveClass(/kt-captain-link--incomplete/);
  await cta.click();
  await expect(page.locator('#ktCaptainCrew')).toBeHidden();
  await page.locator('#ktCaptainName').fill('リーフ');
  await page.locator('#ktCaptainSave').click();
  await expect(cta).toHaveText('プロフィール設定');
  await expect(cta).not.toHaveClass(/kt-captain-link--incomplete/);
  await expect(play).toBeEnabled();
});
