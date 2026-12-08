const {test,expect}=require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
const path=require('node:path');
const shots=process.env.KT_GRIP_SHOTS;
for(const width of [390,1280]) test('every selected avatar and fallback CPU uses a foreground grip '+width, async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  const M=await import('../public/js/kingdomTable/match.js');
  const G=await import('../server/game.mjs');
  const match=M.createMatch({players:4}); M.startRound(match);
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  const capture=async(filename)=>{
    if(!shots)return;
    await page.locator('.kt-seat-portrait,.kt-avatar-portrait,.kt-fan-card,.kt-avatar-back').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode().catch(()=>{}))));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.screenshot({path:path.join(shots,filename)});
  };
  let list=[0,1,2,3];
  const room={code:'FNLT22',owner:'viewer',seats:4,status:'playing',turnAt:Date.now(),match,members:[]};
  await page.route('**/api/**', route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/me')return route.fulfill({json:{user:{name:'Grip tester',rating:1000,games:0,avatarId:list[0]},activeRoom:room.code}});
    return route.fulfill({json:G.viewRoom(room,'viewer',0)});
  });
  for(let n=0;n<22;n++) {
    list=Array.from({length:4},(_,j)=>n+j<22?n+j:undefined);
    room.members=list.map((avatarId,j)=>({id:j===0?'viewer':'other'+j,name:['あなた','カイ','ミナ','ロウ'][j],rating:1000,avatarId}));
    await page.goto('/tarot-kingdom-table.html?room=FNLT22');
    await expect(page.locator('#ktTable')).toBeVisible();
    const own=page.locator('.kt-avatar-fingers');
    await expect(own).toBeVisible();
    await expect.poll(()=>own.evaluate(n=>getComputedStyle(n).clipPath)).toContain('polygon(');
    expect(await own.evaluate(n=>Number(getComputedStyle(n).zIndex))).toBeGreaterThan(await page.locator('.kt-avatar-fan').evaluate(n=>Number(getComputedStyle(n).zIndex)));
    const seats=page.locator('.kt-seat[data-seat]');
    await expect(seats).toHaveCount(3);
    for(const seat of await seats.all()) {
      const grip=seat.locator('.kt-seat-grip'), fan=seat.locator('.kt-opponent-hand');
      await expect.poll(()=>grip.evaluate(n=>n.complete&&n.naturalWidth>0&&getComputedStyle(n).clipPath.startsWith('polygon('))).toBe(true);
      expect(await grip.evaluate(n=>Number(getComputedStyle(n).zIndex))).toBeGreaterThan(await fan.evaluate(n=>Number(getComputedStyle(n).zIndex)));
      expect(await seat.locator('.kt-fan-card').count()).toBeGreaterThan(0);
    }
    if(n%4===0) await capture(width+'-'+n+'.png');
  }
  // CPU-only room renders all three legacy portraits (rogue/captain/sailor).
  list=[0,undefined,undefined,undefined];
  room.members=list.map((avatarId,j)=>({id:j===0?'viewer':null,name:['あなた','カイ','ミナ','ロウ'][j],rating:1000,avatarId}));
  await page.goto('/tarot-kingdom-table.html?room=FNLT22');
  await expect(page.locator('#ktTable')).toBeVisible();
  for(const k of ['rogue','captain','sailor']){
    const grip=page.locator('[data-portrait='+k+'] .kt-seat-grip');
    await expect(grip).toHaveAttribute('src',new RegExp(k+'\\.webp'));
    await expect.poll(()=>grip.evaluate(e=>getComputedStyle(e).clipPath)).toContain('polygon(');
  }
  await capture(width+'-cpu.png');
  expect(errors).toEqual([]);
});
