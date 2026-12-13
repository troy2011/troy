const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
async function openRetrieveFixture(page, { width = 390, height = 844, offline = false, beforeClear = false } = {}) {
  const R = await import('../public/js/kingdomTable/rules.js');
  const M = await import('../public/js/kingdomTable/match.js');
  const Game = await import('../server/game.mjs');
  const all = R.buildDeck(), get = id => all.find(card => card.id === id);
  const own = ['wand-5', 'cup-5', 'sword-9', 'coin-9', 'major-16', 'major-20', 'cup-15'].map(get);
  const hands = [own, ['wand-2', 'sword-2'].map(get), ['cup-2', 'coin-2'].map(get)];
  const held = new Set(hands.flat().map(card => card.id));
  const grave = [...all.filter(card => !card.major && !held.has(card.id)), get('major-17')];
  const used = new Set([...hands.flat(), ...grave].map(card => card.id));
  const match = M.createMatch({ players: 3 }); M.startRound(match);
  const round = R.createRound({ players: 3 });
  Object.assign(round, { players: hands.map((hand, seat) => ({ hand, grave: seat === 1 ? grave.slice(0, 25) : seat === 2 ? grave.slice(25) : [], exiled: [] })),
    deck: all.filter(card => !used.has(card.id)), aside: [], field: { kind: null, count: 0, role: null, plays: [] },
    back: false, lock: null, direction: 1, cut: false, passed: [], trashBy: null, judgement: false, han: [0, 0, 0], lastCardHan: 0,
    last: 0, turn: 0, drew: false, ceded: 0, phase: 'retrieve', effectTriggerCard: get('major-20'), winner: null, openingWin: null, lastPlay: null, events: [],
  });
  if(beforeClear){
    const nextGrave = round.players[1].grave.shift();
    const judgement = get('major-20');
    round.players[0].hand=round.players[0].hand.filter(card=>card!==judgement);
    delete round.effectTriggerCard;
    Object.assign(round,{phase:'play',turn:2,passed:[1],back:true,judgement:true,
      judgementTriggerCard:judgement,field:{kind:'normal',count:1,role:null,plays:[{by:1,cards:[nextGrave]},{by:0,cards:[judgement]}]}});
  }
  match.round = round;
  const room = { code: 'RETR22', owner: 'viewer', seats: 3, status: 'playing', turnAt: Date.now(), match,
    members: [{ id: 'viewer', name: 'あなた', rating: 1000 }, { id: 'other-1', name: 'ミナ', rating: 1000 }, { id: 'other-2', name: 'カイ', rating: 1000 }] };
  let revision = 0;
  const actions = [], errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/me') return route.fulfill({ json: offline ? { user: null } : { user: { name: '回収テスト', rating: 1000, games: 0 }, activeRoom: room.code } });
    if (url.pathname.endsWith('/action')) {
      const action = route.request().postDataJSON().action;
      expect(action.type).toBe('retrieve');
      actions.push(action); expect(Game.applyAction(room, 0, action).ok).toBe(true); revision++;
    }
    return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
  });
  if (offline) await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/, route => route.fulfill({
    contentType: 'text/javascript', body: `export * from '/js/kingdomTable/rules.js?fixture=retrieve-real'; export function createRound() { return ${JSON.stringify(round)}; }`,
  }));
  if(beforeClear)await page.addInitScript(()=>{
    window.sweeping=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(frames,options){
      const a=animate.call(this,frames,options);
      if(this.dataset.fieldSweep==='true'){a.pause();window.sweeping.push(a);}
      return a;
    };
  });
  await page.setViewportSize({ width, height }); await page.emulateMedia({ reducedMotion: beforeClear?'no-preference':'reduce' });
  await page.goto(offline ? '/tarot-kingdom-table.html?fast=1' : '/tarot-kingdom-table.html?room=RETR22');
  if (offline) { await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check(); await page.locator('#ktStart').click(); }
  if(beforeClear){
    await expect(page.locator('#ktFieldCards .kt-field-top [data-card=major-20]')).toBeVisible();
    return { clearRemotely(){ expect(Game.applyAction(room,2,{type:'pass'}).ok).toBe(true);revision++; }, recovered:grave[0].id, errors };
  }
  await expect(page.locator('#ktDialogTitle')).toHaveText('回収する札を選ぶ');
  await expect(page.locator('#ktDialog')).toBeVisible();
  return { room, actions, errors, finishRemotely() { expect(Game.applyAction(room, 0, { type: 'retrieve', id: null }).ok).toBe(true); revision++; } };
}
for (const scenario of [{ width: 320, height: 568 }, { width: 390, height: 844, offline: true }, { width: 1280, height: 900, skip: true }]) {
  test(`retrieve keeps the hand visible at ${scenario.width}px in ${scenario.offline ? 'practice' : 'online'} play`, async ({ page }) => {
    const fixture = await openRetrieveFixture(page, scenario);
    const hand = page.locator('#ktDialog .kt-retrieve-hand'), choices = page.locator('#ktDialog .kt-retrieve-options');
    const ids = selector => page.locator(selector).evaluateAll(nodes => nodes.map(node => node.dataset.card));
    await expect(page.locator('#ktDialog .kt-choice-label')).toHaveText('RESURRECTION');
    const candle = page.locator('#ktJudgementCandle');
    await expect(candle).toHaveClass(/is-lit/);
    await expect(candle.locator('.kt-candle-flame')).toBeVisible();
    await expect(page.locator('#ktChoiceFocus')).toBeHidden();
    await expect(hand).toContainText('現在の手札（7枚）');
    await expect(choices.locator('[data-card="major-17"]')).toHaveCount(0);
    await expect(hand.locator('.kt-card')).toHaveCount(7);
    expect(await ids('#ktDialog .kt-retrieve-hand .kt-card')).toEqual(await ids('#ktHand .kt-card'));
    const first = hand.locator('button').first(); await first.click();
    await expect(page.locator('#ktZoom')).toBeVisible(); await page.keyboard.press('Escape');
    await expect(page.locator('#ktZoom')).toBeHidden(); await expect(first).toBeFocused();
    expect(fixture.actions).toHaveLength(0); expect(fixture.room.match.round.players[0].hand).toHaveLength(7);
    const before = await hand.boundingBox();
    expect(await choices.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
    await choices.evaluate(node => { node.scrollTop = node.scrollHeight; });
    const after = await hand.boundingBox(); expect(Math.abs(after.y - before.y)).toBeLessThan(1);
    expect(await hand.evaluate(node => { const r = node.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })).toBe(true);
    const last = choices.locator('button.kt-card').last(); await expect(last).toBeInViewport();
    const chosen = await last.getAttribute('data-card');
    await expect(page.getByRole('button', { name: '回収しない', exact: true })).toBeInViewport();
    if (process.env.KT_SHOTS) { fs.mkdirSync(process.env.KT_SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.KT_SHOTS, `retrieve-hand-${scenario.width}.png`) }); }
    if (scenario.skip) await page.getByRole('button', { name: '回収しない', exact: true }).click(); else await last.click();
    await expect(page.locator('#ktDialog')).toBeHidden(); await expect(page.locator('#ktDialog')).not.toHaveClass(/is-retrieve/);
    await expect(candle.locator('.kt-candle-flame')).toBeHidden();
    await expect(candle).toBeHidden();
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(scenario.skip ? 7 : 8);
    if (!scenario.skip) await expect(page.locator(`#ktHand [data-card="${chosen}"]`)).toHaveCount(1);
    if (scenario.offline) expect(fixture.actions).toHaveLength(0);
    else { expect(fixture.actions).toHaveLength(1); expect(fixture.actions[0].id).toBe(scenario.skip ? null : chosen); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); expect(fixture.errors).toEqual([]);
  });
}
test('a remote end to retrieval closes the obsolete chooser', async ({ page }) => {
  const fixture = await openRetrieveFixture(page);
  fixture.finishRemotely();
  await expect(page.locator('#ktDialog')).toBeHidden();
  await expect(page.locator('#ktHand .kt-card')).toHaveCount(7);
  expect(fixture.actions).toHaveLength(0); expect(fixture.errors).toEqual([]);
});

test('Judgement offers the newly cleared opponent card only after all field cards finish sweeping', async ({page})=>{
  const f=await openRetrieveFixture(page,{beforeClear:true});
  f.clearRemotely();
  await expect.poll(()=>page.evaluate(()=>window.sweeping.length)).toBe(2);
  await expect(page.locator('#ktDialog')).toBeHidden();
  await page.evaluate(()=>window.sweeping[0].finish());
  await expect(page.locator('#ktDialog')).toBeHidden();
  await page.evaluate(()=>window.sweeping[1].finish());
  await expect(page.locator('#ktDialog .kt-retrieve-options [data-card="'+f.recovered+'"]')).toBeVisible();
  expect(f.errors).toEqual([]);
});
