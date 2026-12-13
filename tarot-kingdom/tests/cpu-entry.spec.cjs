const {test,expect}=require('@playwright/test');
for(const seats of [3,4]) test(`CPU entry keeps the ${seats}-seat rating intent without sign-in`,async({page})=>{
  await page.setViewportSize({width:seats===3?320:390,height:844});
  let actual=null;
  await page.route('**/api/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/api/me')return r.fulfill({json:{guestAvailable:true,authProvider:'guest',user:{name:'旅人',rating:1000,games:0}}});
    if(path==='/api/rooms'){
      actual=r.request().postDataJSON();
      return r.fulfill({status:409,json:{error:'テスト用の応答'}});
    }
    return r.fulfill({json:{}});
  });
  await page.goto('/tarot-kingdom-table.html#cpu');
  await expect(page.locator('#ktAccount')).toContainText('1000');
  await page.locator(`input[name=ktSeats][value="${seats}"]`).check();
  await expect(page.locator('#ktRatedCpu')).toHaveText('レート戦で遊ぶ');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('#ktRatedCpu').click();
  await expect(page.locator('#ktRatedCpuStatus')).toHaveText('テスト用の応答');
  expect(actual.seats).toBe(seats);
  await expect(page).not.toHaveURL(/signin-with-chatgpt/);
});
