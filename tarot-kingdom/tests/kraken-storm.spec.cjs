const {test,expect} = require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
const url = '/tarot-kingdom-table.html?kraken-preview=1#practice';
const scope = '#ktApp.kt-kraken-storm';
const track = '**/kraken-storm-v1/rain-wind-thunder-v2.ogg';
async function setup(page, width) {
  await page.route('**/api/**', r => r.fulfill({json:{user:null}}));
  await page.setViewportSize({width,height:844});
  await page.addInitScript(() => {
    localStorage.setItem('troy:kingdom-table:bgm','off');
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    window.stormAudio = {starts:0, stops:0};
    const storm = n => n.loop && Math.abs(n.buffer?.duration - 33)<.02;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const r = start.apply(this,args);
      if(storm(this)) window.stormAudio.starts++;
      return r;
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const r = stop.apply(this,args);
      if(storm(this)) window.stormAudio.stops++;
      return r;
    };
  });
}
for (const width of [320,390]) test('storm lighting and actual loop are scoped to Kraken at '+width,async ({page}) => {
  await setup(page,width);
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  const response = page.waitForResponse(track);
  await page.locator('#ktKrakenStart').click();
  await expect(page.locator(scope)).toHaveCount(1);
  expect((await response).ok()).toBe(true);
  await expect.poll(()=>page.evaluate(()=>window.stormAudio.starts)).toBe(1);
  await expect(page.locator('.is-kraken-revealing')).toHaveCount(0);
  expect(await page.locator(scope).evaluate(el=>getComputedStyle(el,'::before').animationName)).toBe('none');
  expect(await page.locator('#ktKrakenDarkness').evaluate(el=>getComputedStyle(el).opacity)).toBe('0');
  await page.locator('#ktSettings').click();
  await page.locator('#nvSoundSetting').uncheck();
  await expect.poll(()=>page.evaluate(()=>window.stormAudio.stops)).toBe(1);
  await page.locator('#nvSoundSetting').check();
  await expect.poll(()=>page.evaluate(()=>window.stormAudio.starts)).toBe(2);
  await page.keyboard.press('Escape');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect.poll(()=>page.locator(scope).evaluate(el=>getComputedStyle(el,'::before').animationName)).toBe('none');
  await page.locator('#ktSettings').click();
  await page.locator('#ktExitCpu').click();
  await page.getByRole('button',{name:'終了して戻る',exact:true}).click();
  await expect(page.locator(scope)).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>window.stormAudio.stops)).toBe(2);
  await page.locator('#ktStart').click();
  await expect(page.locator('#ktTable')).toBeVisible();
  await expect(page.locator(scope)).toHaveCount(0);
  expect(await page.evaluate(()=>window.stormAudio.starts)).toBe(2);
  expect(errors).toEqual([]);
});
test('fast battles skip the storm entirely',async({page})=>{
  await setup(page,390);
  const requested=[];page.on('request',r=>{if(r.url().includes('/kraken-storm-v1/')) requested.push(r.url());});
  await page.goto(url.replace('#','&fast=1#'));
  await page.locator('#ktKrakenStart').click();
  await expect(page.locator('#ktKrakenTitle')).toBeVisible();
  await expect(page.locator(scope)).toHaveCount(0);
  expect(requested).toEqual([]);
});

test('entering rated Kraken starts storm before any card is touched',async({page})=>{
  await setup(page,390);
  const Game=await import('../server/game.mjs');
  const M=await import('../public/js/kingdomTable/match.js');
  const match=M.createMatch({players:3});
  M.startRound(match);
  Object.assign(match,{kraken:true,krakenRated:true,startRating:1350,opponentRatings:[1350,1350]});
  const user={name:'Tester',rating:1350,games:9,avatarId:6};
  const room={code:'STORM1',owner:'viewer',status:'playing',seats:3,turnAt:Date.now(),match,
    members:[{id:'viewer',...user},{id:null,name:'Left',cpu:true,rating:1350},{id:null,name:'Right',cpu:true,rating:1350}]};
  await page.route('**/api/**',route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname==='/api/me') return route.fulfill({json:{user}});
    if(pathname==='/api/rooms') return route.fulfill({json:Game.viewRoom({...room,status:'waiting',match:null,members:room.members.slice(0,1)},'viewer',0)});
    return route.fulfill({json:Game.viewRoom(room,'viewer',0)});
  });
  await page.goto('/tarot-kingdom-table.html');
  await page.locator('[data-tavern-mode=rated]').click();
  await page.locator('#ktRatedCpu').click();
  await expect(page.locator(scope)).toHaveCount(1);
  await expect.poll(()=>page.evaluate(()=>window.stormAudio.starts)).toBe(1);
  await expect(page.locator('.is-kraken-revealing')).toHaveCount(0);
});
