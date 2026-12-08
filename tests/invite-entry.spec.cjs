const { test, expect } = require('@playwright/test');
const table = '/tarot-kingdom-table.html';
test('a first-time visitor follows the invite without a sign-in or avatar stop', async ({page})=>{
  let ready=false, created=0, logins=0;
  await page.route('**/signin-with-chatgpt?*',r=>{logins++;return r.abort();});
  await page.route('**/api/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/api/me')return r.fulfill({json:{guestAvailable:true,authProvider:ready?'guest':null,user:ready?{name:'旅人',rating:1000,games:0,avatarId:null}:null}});
    if(path==='/api/guest-session'){ready=true;created++;return r.fulfill({json:{ready:true}});}
    if(path==='/api/avatar-shop')return r.fulfill({json:{gold:0,equippedAvatarId:null,starterClaimed:false,ownedAvatarIds:[],catalog:[]}});
    if(path==='/api/rooms/012345/join')return r.fulfill({json:{code:'012345',status:'waiting',members:[],seats:3,revision:0}});
    return r.fulfill({json:{}});
  });
  await page.goto(table+'?room=012345');
  await expect(page.locator('#ktRoomCode')).toHaveText('012345');
  await expect(page.locator('#ktAvatarShop')).toBeHidden();
  await expect(page.locator('#ktSignIn')).toBeHidden();
  expect(created).toBe(1);
  expect(logins).toBe(0);
});
test('invalid invite codes are not submitted to the server', async ({page})=>{
  let joins=0;
  await page.route('**/api/**',r=>{
    if(r.request().url().endsWith('/join'))joins++;
    return r.fulfill({json:{guestAvailable:true,authProvider:'guest',user:{name:'旅人',rating:1000,games:0}}});
  });
  for(const room of ['https://example.test','I1L2O3','1234567']){
    await page.goto(table+'?'+new URLSearchParams({room}));
    await expect(page.locator('#ktAccount')).toContainText('1000');
    await expect(page.locator('#ktJoinCode')).toHaveValue('');
  }
  expect(joins).toBe(0);
});
