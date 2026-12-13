
const { test, expect } = require('@playwright/test');
test.use({ isMobile:true, hasTouch:true, deviceScaleFactor:2.75 });

const cases = [
  { mode:'rated', seats:4, width:390, height:590, motion:true },
  { mode:'rated', seats:4, width:320, height:500 },
  { mode:'practice', seats:4, width:390, height:560 },
  { mode:'online', seats:4, width:320, height:510, back:true },
  { mode:'online', seats:3, width:390, height:620, devil:true },
  { mode:'online', seats:4, width:390, height:570, opposite:true },
];

for (const c of cases) test(`${c.mode} ${c.width}x${c.height} keeps the board and actions inside the viewport`, async ({ page }) => {
  const R = await import('../public/js/kingdomTable/rules.js');
  const M = await import('../public/js/kingdomTable/match.js');
  const Game = await import('../server/game.mjs');
  const all = R.buildDeck(), get = id => all.find(card => card.id === id);
  const target = c.back ? 'major-16' : 'major-14', ace = 'sword-15';
  const names = ['常連で使うとても長い表示名例', '隣席のものすごく長い表示名', '右席のとても長い表示名', '船上の長い名前のプレイヤー'];
  if (process.env.KT_TURN_SHOTS) names.splice(0,names.length,'あなた','カイ','ミナ','ロウ');
  const hands = [[target,'major-15','wand-4','cup-14','coin-7','sword-8','coin-2','sword-11'],
    ['wand-2','wand-3'], ['cup-2','cup-3'], ['coin-3','coin-4']].slice(0,c.seats).map(ids => ids.map(get));
  const used = new Set([ace,...hands.flat().map(card => card.id)]);
  const round = R.createRound({ players:c.seats });
  Object.assign(round,{
    players:hands.map(hand => ({ hand, grave:[], exiled:[] })), deck:all.filter(card => !used.has(card.id)), aside:[],
    field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[get(ace)]}]},
    back:!!c.back, lock:null, cut:false, passed:[], trashBy:null, judgement:false, han:[2,0,0,0].slice(0,c.seats), lastCardHan:0, dealer:0,
    last:2, turn:0, drew:false, ceded:0, phase:'play', winner:null, openingWin:null, lastPlay:null, events:[],
  });
  if (c.back) Object.assign(round,{ passed:[1] });
  if (c.opposite) Object.assign(round,{ turn:3 });
  if (c.devil) Object.assign(round,{
    phase:'deathSwap', turn:1, deathSwap:{ mode:'devil', seats:[1,2,0], choices:{} }, effectTriggerCard:get('major-15'),
  });
  const match = M.createMatch({players:c.seats}); M.startRound(match); match.round=round;
  const room = { code:'RSM234', owner:'viewer', seats:c.seats, status:'playing', turnAt:Date.now(), match,
    members:names.slice(0,c.seats).map((name,i)=>({id:i ? (c.mode==='rated' ? null : 'other'+i) : 'viewer',name,rating:1223,avatarId:6})) };
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname==='/api/me') return route.fulfill({json:c.mode==='practice' ? {user:null} :
      {user:{name:names[0],rating:1223,games:1}, ...(c.mode==='online' ? {activeRoom:room.code} : {})}});
    if(url.pathname==='/api/rooms' && route.request().method()==='POST') return route.fulfill({json:Game.viewRoom({...room,status:'waiting',match:null,members:room.members.slice(0,1)},'viewer',0)});
    if (url.pathname.includes('rooms')) return route.fulfill({json:Game.viewRoom(room,'viewer',0)});
    return route.fulfill({json:{}});
  });
  if(c.mode!=='online') await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/, route=>route.fulfill({
    contentType:'text/javascript',
    body:`export * from '/js/kingdomTable/rules.js?fixture=mobile-real'; export function createRound(){ return ${JSON.stringify(round)}; }`,
  }));
  await page.setViewportSize({width:c.width,height:c.height}); await page.emulateMedia({reducedMotion:c.motion || c.mode==='practice'?'no-preference':'reduce'});
  await page.goto(c.mode==='online' ? '/tarot-kingdom-table.html?room=RSM234' : '/tarot-kingdom-table.html?fast=1');
  if(c.mode!=='online') {
    await page.locator('[data-tavern-mode='+ (c.mode==='rated' ? 'rated':'practice') +']').click();
    await page.locator('input[name=ktSeats][value="'+c.seats+'"]').check();
    await page.locator(c.mode==='rated' ? '#ktRatedCpu':'#ktStart').click();
  }
  await expect(page.locator('#ktTable')).toBeVisible();
  await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card',ace);
  const measure = () => page.evaluate(() => {
    const box = (s) => { const el=document.querySelector(s); if(!el) return null; const r=el.getBoundingClientRect(); return {top:r.top,bottom:r.bottom,height:r.height}; };
    const panel=document.querySelector('#ktMe'),rating=panel.querySelector('.kt-player-rating');
    const compact=panel.classList.contains('kt-player-name-fit');
    let wouldOverflow=false;
    if (rating?.hidden) {
      // Measure the same full label the UI considered before fitting the long name.
      panel.classList.remove('kt-player-name-fit');
      rating.hidden=false;
      wouldOverflow=rating.getBoundingClientRect().right>panel.getBoundingClientRect().right-7;
      rating.hidden=true;
      panel.classList.toggle('kt-player-name-fit',compact);
    }
    return { compact, wouldOverflow, ratingHidden:rating?.hidden,
       page:document.scrollingElement.scrollHeight, viewport:visualViewport.height,
       width:visualViewport.width, pageWidth:document.scrollingElement.scrollWidth, me:box('#ktMe'), rate:box('#ktMe .kt-player-rating')||null, felt:box('#ktFelt'), field:box('#ktFieldCards'), notice:box('.kt-message-wrap'),
       hand:box('#ktHand'), actions:box('#ktActions'), buttons:[...document.querySelectorAll('#ktActions button:not([hidden])')].map(b=>b.getBoundingClientRect().bottom) };
  });
  const before=await measure();
  if (process.env.KT_TURN_SHOTS && (c.mode==='rated' && c.width===390 || c.opposite)) {
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#ktTable img')].map(im=>im.decode().catch(()=>{})));});
    await page.screenshot({path:process.env.KT_TURN_SHOTS+(c.opposite?'/sites-turquoise-opponent.png':'/sites-turquoise-active.png'),animations:'disabled'});
  }
  const chairs = page.locator('.kt-seat-panel[data-turn],#ktMe[data-turn]');
  await expect(chairs).toHaveCount(c.devil?1:2);
  if(!c.devil) {
    await expect(page.locator(c.opposite?'#ktSeatLeft .kt-seat-panel':'#ktMe')).toHaveAttribute('data-turn','current');
    await expect(page.locator('#ktSeatTop .kt-seat-panel')).toHaveAttribute('data-turn','owner');
    const cues = await chairs.evaluateAll(items=>items.map(el=>{
      const core=getComputedStyle(el,'::before'), halo=getComputedStyle(el,'::after');
      return {turn:el.dataset.turn, animation:core.animationName, path:core.offsetPath,
        light:core.backgroundImage, clip:core.maskComposite, radius:core.borderRadius, plateRadius:getComputedStyle(el).borderRadius,
        halo:halo.boxShadow };
    }));
    for (const cue of cues) {
      expect(cue.animation).toBe('none');
      expect(cue.path).toBe('none');
      expect(cue.light).toContain('conic-gradient');
      expect(cue.light).not.toContain('transparent');
      expect(cue.clip).toMatch(/^exclude(?:, exclude)*$/);
      expect(cue.radius).toBe(cue.plateRadius);
    }
    expect(cues.find(c=>c.turn==='current').halo).not.toBe(cues.find(c=>c.turn==='owner').halo);
  }
  expect(await page.locator('#ktTurnOrder').evaluate(node=>getComputedStyle(node).clipPath)).toContain('50%');
  if(c.mode!=='practice') await expect(page.locator('#ktMe .kt-player-rating')).toHaveText('レート1223');
  if(c.devil) {
    if(!process.env.KT_BASELINE) await expect(page.locator('#ktMessage')).toContainText('持っていれば悪魔に1Đ');
  } else if (!c.opposite) {
    await page.locator('#ktHand [data-card="'+target+'"]').click({position:{x:6,y:18}});
    if (process.env.KT_BASELINE) await expect(page.locator('#ktPlay')).toBeDisabled();
    else {
      await expect(page.locator('#ktPlay')).not.toHaveAttribute('data-invalid', '');
      await expect(page.locator('#ktMessage')).not.toContainText('出せません');
      await page.locator('#ktPlay').click();
    }
    if(!process.env.KT_BASELINE)
      await expect(page.locator('#ktMessage')).toContainText(c.back?'より小さい数字を。':'中央のAには、この札ではなく白札の16で返せます。');
  }
  const after=await measure();
  if(process.env.KT_BASELINE || process.env.KT_MEASURE) console.log('VIEW', c.mode, c.width, c.height, JSON.stringify({before,after}));
  if(process.env.KT_BASELINE) return;

  await expect(page.locator('.kt-your-turn-flag')).toHaveCount(0);
  expect(after.page).toBeLessThanOrEqual(after.viewport+1);
  expect(after.pageWidth).toBeLessThanOrEqual(after.width+1);
  expect(after.notice.height).toBe(before.notice.height);
  expect(after.me.height).toBe(before.me.height);
  if(c.mode==='practice')expect(after.rate).toBeNull();
  else if(c.width===320){
    expect(after.ratingHidden).toBe(true);
    expect(after.compact).toBe(true);
    expect(after.wouldOverflow).toBe(true);
    expect(after.rate.height).toBe(0);
  }else{
    expect(after.ratingHidden).toBe(false);
    expect(after.rate.height).toBeGreaterThan(0);
    expect(after.rate.top).toBeGreaterThanOrEqual(after.me.top);
    expect(after.rate.bottom).toBeLessThanOrEqual(after.me.bottom);
  }
  expect(after.hand.top).toBeGreaterThanOrEqual(after.me.bottom);
  expect(after.field.bottom).toBeLessThanOrEqual(after.me.top);
  for(const bottom of after.buttons) expect(bottom).toBeLessThanOrEqual(after.viewport);
  await expect(page.locator('#ktPass:visible,#ktPlay:visible')).toHaveCount(2);
  await expect(page.locator('#ktActions button[hidden]:enabled')).toHaveCount(0);
  expect(await page.locator('#ktActions button:not([hidden])').evaluateAll(buttons=>buttons.every(button=>{
    const r=button.getBoundingClientRect(); return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }))).toBe(true);
  const full = ('自分の番とは関係ない長い通知を何度でも出して確認する。').repeat(12);
  await page.locator('#ktMessage').evaluate((el,text)=>{el.textContent=text;},full);
  // A long burst must still fit, but the truncated content remains readable on demand.
  await page.setViewportSize({width:c.width-1,height:c.height-10});
  await expect(page.locator('#ktMessageMore')).toBeVisible();
  await page.locator('#ktMessageMore').click();
  await expect(page.locator('#ktMessageFull')).toHaveText(full);
  await page.locator('#ktMessageDialog').getByRole('button',{name:'閉じる'}).click();
  const long=await measure();
  expect(long.viewport).toBe(after.viewport-10);
  expect(long.notice.height).toBe(after.notice.height);
  expect(long.page).toBeLessThanOrEqual(long.viewport+1);
  for(const bottom of long.buttons) expect(bottom).toBeLessThanOrEqual(long.viewport);
  if(!c.devil && !c.opposite) {
    await page.locator('#ktSettings').click(); await page.locator('#ktArrange').click();
    await expect(page.locator('#ktArrangeActions')).toBeVisible();
    expect(await page.locator('#ktArrangeActions').evaluate(el=>el.getBoundingClientRect().bottom<=visualViewport.height)).toBe(true);
  }
});
