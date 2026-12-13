const { test, expect } = require('@playwright/test');
const fs = require('node:fs'), path = require('node:path');
// Browser plugin not available. Reproducible local Playwright uses actual rules and server DTOs.
async function openEffect(page, scenario) {
  const R = await import('../public/js/kingdomTable/rules.js'), M = await import('../public/js/kingdomTable/match.js'), Game = await import('../server/game.mjs');
  const all = R.buildDeck(), get = id => all.find(card => card.id === id), actor = 0, viewer = scenario.remote ? 2 : 0;
  const trigger = scenario.devil ? ['major-15'] : scenario.trigger;
  const hands = [[...trigger, scenario.final, ...(scenario.extra || [])], ['cup-3', 'coin-3'], ['cup-4', 'coin-4']].map(ids => ids.map(get));
  const first = scenario.devil ? get('sword-12') : scenario.field ? get(scenario.field) : null, used = new Set([...hands.flat(), ...(first ? [first] : [])].map(c => c.id));
  const match = M.createMatch({ players: 3 }); M.startRound(match);
  const round = R.createRound({ players: 3 }); Object.assign(round, {
    players: hands.map(hand => ({ hand, grave: [], exiled: [] })), deck: all.filter(card => !used.has(card.id)), aside: [],
    field: { kind: first ? 'normal' : null, count: first ? 1 : 0, role: null, plays: first ? [{ by: 2, cards: [first], start: true }] : [] },
    back: Boolean(scenario.back), lock: null, direction: 1, cut: false, passed: [], trashBy: null, judgement: false, han: scenario.swapProof ? [0, 2, 0] : [0, 0, 0], devilHan: [0, 0, 0], lastCardHan: 0,
    dealer: 0, last: 0, turn: 0, drew: false, ceded: 0, phase: 'play', winner: null, openingWin: null, lastPlay: null, events: [],
  }); match.round = round;
  const room = { code: '123456', owner: viewer === 0 ? 'viewer' : 'player-0', seats: 3, status: 'playing', turnAt: Date.now(), match,
    members: [0, 1, 2].map(seat => ({ id: seat === viewer ? 'viewer' : 'player-' + seat, name: seat === viewer ? 'あなた' : ['カイ', 'ミナ', 'ロウ'][seat], rating: 1000 })) };
  let revision = 0;
  function action(value) {
    expect(Game.applyAction(room, actor, value).ok).toBe(true); revision++;
    if (scenario.autoPass !== false && value.type === 'play' && room.match.round.phase === 'play' && room.match.round.field.kind) {
      for (let seat = 1; seat < 3; seat++) { expect(Game.applyAction(room, seat, { type: 'pass' }).ok).toBe(true); revision++; }
    }
    if (value.type === 'deathSwap' && room.match.round.phase === 'deathSwap') {
      for (const seat of [1,2]) { expect(Game.applyAction(room,seat,{type:'deathSwap',id:scenario.swapProof && seat === 2 ? 'cup-4' : null}).ok).toBe(true); revision++; }
    }
  }
  if (scenario.remote) { action({ type: 'play', ids: trigger, kind: 'normal' }); if(scenario.devil && room.match.round.phase==='deathSwap')action({type:'deathSwap',id:null}); action(scenario.devil ? { type: 'play', ids: [scenario.final], kind: 'normal' } : { type: scenario.trigger.includes('major-12') ? 'give' : 'trash', id: scenario.final }); }
  if(scenario.practice) await page.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:cpu-card-coach-v1',JSON.stringify(['white-full','white','major-12'])));
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (['warning', 'error'].includes(m.type())) errors.push(m.text()); });
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/me') return route.fulfill({ json: scenario.practice ? { user: null } : { user: { name: '新効果テスト', rating: 1000, games: 0 }, activeRoom: room.code } });
    if (url.pathname.endsWith('/action')) action(route.request().postDataJSON().action);
    return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
  });
  if (scenario.practice) await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/, route => route.fulfill({ contentType: 'text/javascript',
    body: `export * from '/js/kingdomTable/rules.js?fixture=effects-real'; export function createRound() { return ${JSON.stringify(round)}; }`,
  }));
  await page.setViewportSize({ width: scenario.width, height: scenario.height || 844 }); await page.emulateMedia({ reducedMotion: scenario.motion ? 'no-preference' : 'reduce' });
  if (!scenario.realtime) { const time = new Date('2026-11-16T00:00:00Z'); await page.clock.install({ time }); await page.clock.pauseAt(new Date(time.getTime() + 1000)); }
  await page.goto(scenario.practice ? (scenario.quietCheck ? '/tarot-kingdom-table.html' : '/tarot-kingdom-table.html?fast=1') : '/tarot-kingdom-table.html?room=123456');
  if (scenario.practice) { await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check(); await page.locator('#ktStart').click(); }
  await expect(page).toHaveTitle('タロットキングダム 卓上戦'); await expect(page.locator('#ktTable')).toBeVisible();
  return { room, errors, trigger, async play(ids) { for (const id of ids) await page.locator(`#ktHand [data-card="${id}"]`).click(); await page.locator('#ktPlay').click(); if (scenario.practice) await page.clock.runFor(10000); } };
}
for (const scenario of [
  { name: 'single knight final minor', trigger: ['sword-12'], final: 'coin-2', width: 320 },
  { name: 'paired knights final minor', trigger: ['sword-12', 'cup-12'], final: 'coin-2', width: 390 },
  { name: 'Hanged Man final court eleven', trigger: ['major-12'], final: 'cup-11', width: 390 },
  { name: 'mixed Hanged Man final court fourteen', trigger: ['major-12', 'sword-12'], final: 'cup-14', width: 1280 },
  { name: 'practice Hanged Man final court twelve', trigger: ['major-12'], final: 'cup-12', width: 320, practice: true },
  { name: 'rotated remote Hanged Man final court thirteen', trigger: ['major-12'], final: 'cup-13', width: 390, remote: true },
]) test(scenario.name + ' can win with the last-card effect', async ({ page }) => {
  const f = await openEffect(page, scenario);
  const gift = scenario.trigger.includes('major-12');
  if (!scenario.remote) {
    await f.play(f.trigger);
    await expect(page.locator('#ktMessage')).toContainText(gift ? 'に渡す手札を1枚' : '最後の1枚でも上がれます');
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(1);
    await page.locator(`#ktHand [data-card="${scenario.final}"]`).click();
    await expect(page.locator('#ktPlay')).toHaveText(gift ? '渡して上がる' : '捨てて上がる');
    await page.locator('#ktPlay').click();
  }
  await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveCount(gift ? 0 : 1);
  if (!gift) await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card', scenario.final);
  await expect(page.locator('#ktFieldState')).not.toContainText('同数字');
  if (!gift) await expect(page.locator('#ktFieldOwner')).toContainText('捨てて上がり'); await expect(page.locator('#ktDialog')).toBeHidden();
  await page.clock.runFor(2999); await expect(page.locator('#ktDialog')).toBeHidden(); await page.clock.runFor(4000);
  await expect(page.locator('#ktDialog')).toBeVisible(); await expect(page.locator('.kt-result-head')).toContainText(gift ? '札渡しで上がり' : '捨てて上がり');
  await expect(page.locator('.kt-han-pill-big')).toHaveText('2Đ'); await expect(page.locator('.kt-result-note li')).toHaveText(['上がり 1Đ','親 1Đ']);
  if (!gift) {
  const proof = page.locator('#ktDialog section[aria-label="上がり札"]'); await expect(proof).toContainText('捨てた上がり札');
  await expect(proof.locator('.kt-card')).toHaveCount(1); await expect(proof.locator('.kt-card')).toHaveAttribute('data-card', scenario.final);
  await expect(proof).toBeInViewport();
  if (process.env.KT_SHOTS) { fs.mkdirSync(process.env.KT_SHOTS,{recursive:true}); await page.screenshot({path:path.join(process.env.KT_SHOTS, scenario.name.replaceAll(' ','-')+'.png')}); }
  await proof.locator('button').click(); await expect(page.locator('#ktZoom')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.locator('#ktZoom')).toBeHidden();
  await page.getByRole('button', { name: '墓地を見る', exact: true }).click(); await expect(page.locator('#ktGraveDialog')).toBeVisible();
  await expect(page.locator(`#ktGraveDialog [data-card="${scenario.final}"]`)).toHaveCount(1);
  } else await expect(page.locator('#ktDialog section[aria-label="上がり札"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); expect(f.errors).toEqual([]);
  if (!scenario.practice) { expect(f.room.match.round.lastCardHan).toBe(0); expect(f.room.match.round.field.plays).toHaveLength(0); }
});
for (const remote of [false,true]) test(`Devil clear grants no han, ${remote?'rotated remote':'local'} result breakdown`, async ({ page }) => {
  const f = await openEffect(page, {devil:true,final:'wand-2',width:remote?1280:390,remote});
  if (!remote) {
    await f.play(['major-15']);
    await expect(page.locator('#ktMessage')).toHaveAttribute('data-last',/デッドマンズ・チェスト/);
    await expect(page.locator('#ktChoiceFocus [data-card="major-15"]')).toBeVisible();
    await expect(page.locator('#ktTable')).toHaveClass(/is-choice-focus/);
    await expect(page.locator('#ktHand [data-card="wand-2"]')).toBeVisible();
    await page.locator('#ktPass').click();
    await f.play(['wand-2']);
  }
  await page.clock.runFor(8000);
  await expect(page.locator('.kt-result-note li')).toHaveText(['上がり 1Đ','親 1Đ']);
  await expect(page.locator('.kt-han-pill-big')).toHaveText('2Đ');
  expect(f.errors).toEqual([]);
});
for(const field of ['sword-7','major-1'])test('Death stays on top without a suit lock or a choice against '+field,async({page})=>{
 const f=await openEffect(page,{trigger:['major-13'],final:'cup-11',extra:['major-10'],field,autoPass:false,width:390});
 await f.play(['major-13']);
 await expect(page.locator('#ktFieldState')).not.toContainText('ロック');
 await expect(page.locator('#ktChoiceFocus')).toBeHidden();
 expect(f.room.match.round.phase).toBe('play');expect(f.room.match.round.turn).toBe(1);
 expect(f.room.match.round.field.plays.at(-1).cards[0].id).toBe('major-13');
 expect(f.errors).toEqual([]);
});
for(const [name,trigger,han] of [
 ['ハイストレート',['wand-11','cup-12','sword-13','coin-14','wand-15'],3],
 ['ハイフラッシュ',['sword-2','sword-4','sword-7','sword-9','major-16'],3],
 ['ハイフルハウス',['wand-15','cup-15','sword-15','wand-2','cup-2'],4],
 ['エレメンタル',['wand-15','cup-15','sword-15','coin-15','wand-2'],10],
 ['ハイファイブカード',['wand-15','cup-15','sword-15','coin-15','major-15'],15],
 ['ハイワールド',['major-16','major-17','major-18','major-19','major-21'],15]
])test(name+' is displayed with its own han',async({page})=>{
 const f=await openEffect(page,{trigger,final:'coin-6',width:390});await f.play(trigger);await expect(page.locator('#ktMessage')).toHaveAttribute('data-last',new RegExp(name));await expect(page.locator('#ktMe .kt-seat-doubloons')).toHaveText((han+2)+'Đ');await f.play(['coin-6']);await page.clock.runFor(8000);await expect(page.locator('.kt-han-pill-big')).toHaveText((han+2)+'Đ');expect(f.errors).toEqual([]);
});

for (const motion of [false, true]) test('Devil tells the player who exchanged cards and who lost han ('+(motion?'motion':'reduced motion')+')', async ({page})=>{
  const f = await openEffect(page, {devil:true,final:'wand-2',extra:['wand-15'],width:320,swapProof:true,motion,realtime:motion});
  await expect(page.locator('#ktHand .kt-card')).toHaveCount(3);
  expect(await page.locator('#ktHand .kt-card').evaluateAll(cards => cards.map(card => card.dataset.card))).toEqual(['wand-2','major-15','wand-15']);
  await f.play(['major-15']);
  await expect(page.locator('#ktMessage')).toHaveAttribute('data-last',/デッドマンズ・チェスト/);
  await page.locator('#ktHand [data-card="wand-2"]').click();
  await page.locator('#ktPlay').click();
  await expect(page.locator('#ktDevilOutcome')).toHaveCount(0);
  const deltas=f.room.match.round.events.filter(e=>e.type.startsWith('devil') && e.from!==undefined);
  expect(deltas.filter(e=>e.type==='devilCardTransfer').map(({from,to})=>[from,to])).toEqual([[0,2],[2,0]]);
  expect(deltas.filter(e=>e.type==='devilHanTransfer').map(({from,by})=>[from,by])).toEqual([[1,0]]);
  expect(f.room.match.round.han.slice(0,3)).toEqual([1,1,0]);
  if (motion) {
    await expect(page.locator('.kt-devil-soul-chest')).toHaveCount(1);
    await expect(page.locator('.kt-devil-soul-wisp')).toHaveCount(1);
    await expect(page.locator('.kt-devil-soul-loss')).toHaveText('−1Đ');
    if (process.env.KT_SHOTS) {
      fs.mkdirSync(process.env.KT_SHOTS,{recursive:true});
      await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.kt-devil-soul-wisp')).opacity)>.83);
      await page.screenshot({path:path.join(process.env.KT_SHOTS,'devil-soul-320.png')});
    }
    await expect(page.locator('.kt-devil-soul-chest')).toHaveCount(0);
  } else {
    await expect(page.locator('.kt-devil-soul-wisp')).toHaveCount(0);
    await expect(page.locator('.kt-fx-bubble').filter({hasText:'−1Đ'})).toHaveCount(1);
  }
  await expect(page.locator('#ktHand [data-card="cup-4"]')).toBeVisible();
  if (!motion) await page.clock.runFor(850);
  await expect(page.locator('#ktMessage')).toHaveAttribute('data-last',/から あなた へ1Đ/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(f.errors).toEqual([]);
});

for (const width of [320,390,1280]) test('named Devil choice keeps eight cards and controls at '+width, async ({page}) => {
 const f=await openEffect(page,{devil:true,final:'wand-2',extra:['sword-9','coin-9','cup-5','major-16','sword-10','major-7','cup-14'],width,height:width===320?568:width===390?736:900});
 await f.play(['major-15']);
 const title=page.locator('#ktChoiceFocus .kt-choice-label');
 await expect(title).toHaveText('デッドマンズ・チェスト');
 await expect(page.locator('#ktHand .kt-card')).toHaveCount(8);
 const entirelyVisible = node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;};
 expect(await page.locator('#ktHand').evaluate(entirelyVisible)).toBe(true);
 expect(await page.locator('#ktPass').evaluate(entirelyVisible)).toBe(true);
 expect(await title.evaluate(entirelyVisible)).toBe(true);
 expect(await page.locator('#ktChoiceFocus .kt-card').evaluate(entirelyVisible)).toBe(true);
 expect(await page.locator('#ktHand .kt-card').evaluateAll(nodes=>nodes.every(node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;}))).toBe(true);
 if (process.env.KT_SHOTS) await page.screenshot({path:path.join(process.env.KT_SHOTS,'devil-'+width+'.png')});
 await page.locator('#ktPass').click();
 await expect(page.locator('#ktChoiceFocus')).toBeHidden();
 expect(f.errors).toEqual([]);
});

for (const [trigger,field,title,back,practice] of [
 ['major-8','cup-7','MIGHTY CUT',false],
 ['major-14','major-20','CHRISTENING',true],
 ['major-21','major-10','WORLD’S END',false]
]) test('engine-backed no-choice text cue '+title+(practice?' (practice CPU)':''), async ({page}) => {
 const f=await openEffect(page,{trigger:[trigger],field,final:'wand-2',width:390,height:736,autoPass:false,back,practice,quietCheck:true});
 await page.evaluate(() => {
   const table = document.querySelector('#ktTable');
   const focus = document.querySelector('#ktChoiceFocus');
   const cue = { text: [], everDimmed: false, everEnlarged: false };
   window.quietAbility = cue;
   new MutationObserver(records => {
     for (const r of records) {
       if (r.target === table && r.attributeName === 'class' && ((r.oldValue || '').includes('is-choice-focus') || table.classList.contains('is-choice-focus'))) cue.everDimmed = true;
       if (r.target === focus && [...r.addedNodes].some(n => n instanceof HTMLElement && n.matches('.kt-card'))) cue.everEnlarged = true;
       for (const n of r.addedNodes) if (n instanceof HTMLElement && n.matches('.kt-fx-stamp')) cue.text.push(n.textContent);
     }
   }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
 });
 await f.play(f.trigger);
 await page.clock.runFor(3500);
 await expect(page.locator('#ktChoiceFocus')).toBeHidden();
 await expect(page.locator('#ktTable')).not.toHaveClass(/is-choice-focus/);
 if (!practice) await expect(page.locator('#ktHand .kt-card')).toHaveCount(1);
 const trace = await page.evaluate(() => window.quietAbility);
 expect(trace.everDimmed).toBe(false);
 expect(trace.everEnlarged).toBe(false);
 expect(trace.text.filter(t => t === title)).toEqual([title]);
 expect(f.errors).toEqual([]);
});

for (const back of [false, true]) test('Justice names only the 11 Back removal ('+back+')', async ({page}) => {
 const f=await openEffect(page,{trigger:['major-11'],field:back?'cup-12':'cup-9',final:'wand-2',width:390,height:736,autoPass:false,back,quietCheck:true});
 await page.evaluate(()=>{
   window.justiceTitleTrace=[];
   new MutationObserver(records=>{
     for(const r of records) for(const n of r.addedNodes)
       if(n instanceof HTMLElement && n.matches('.kt-special-role-title, .kt-fx-stamp')) window.justiceTitleTrace.push(n.textContent);
   }).observe(document.body,{childList:true,subtree:true});
 });
 await f.play(f.trigger);
 await page.clock.runFor(4200);
 const titles=await page.evaluate(()=>window.justiceTitleTrace);
 expect(titles.filter(t=>t==='PIRATE CODE')).toEqual(back?['PIRATE CODE']:[]);
 expect(titles).not.toContain('ライブリバース');
 expect(titles).not.toContain('LIVE REVERSE');
 expect(f.errors).toEqual([]);
});
