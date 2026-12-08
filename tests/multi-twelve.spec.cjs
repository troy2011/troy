const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
for (const count of [2, 3]) test(`multi-twelve ${count}-card play permits exactly one chosen discard`, async ({ page }) => {
  const R = await import('../public/js/kingdomTable/rules.js');
  const M = await import('../public/js/kingdomTable/match.js');
  const Game = await import('../server/game.mjs');
  const all = R.buildDeck(), get = id => all.find(card => card.id === id);
  const twelves = ['sword-12', 'cup-12', 'wand-12'].slice(0, count).map(get);
  const hands = [[...twelves, get('coin-2'), get('coin-3')], [get('wand-2')], [get('sword-2')]];
  const used = new Set(hands.flat().map(card => card.id));
  const match = M.createMatch({ players: 3 }); M.startRound(match);
  const round = R.createRound({ players: 3 });
  Object.assign(round, {
    players: hands.map(hand => ({ hand, grave: [], exiled: [] })), deck: all.filter(card => !used.has(card.id)), aside: [],
    field: { kind: null, count: 0, role: null, plays: [] }, back: false, lock: null, direction: 1, cut: false, passed: [],
    trashBy: null, judgement: false, han: [0, 0, 0], lastCardHan: 0, last: 0, turn: 0, drew: false,
    ceded: 0, phase: 'play', winner: null, openingWin: null, lastPlay: null, events: [],
  });
  match.round = round;
  const room = { code: 'TWEL22', owner: 'viewer', seats: 3, status: 'playing', turnAt: Date.now(), match,
    members: [{ id: 'viewer', name: 'あなた', rating: 1000 }, { id: 'opponent-1', name: 'ミナ', rating: 1000 }, { id: 'opponent-2', name: 'カイ', rating: 1000 }] };
  let revision = 0, discarded = 0;
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/me') return route.fulfill({ json: { user: { name: '小札12テスト', rating: 1000, games: 0 }, activeRoom: room.code } });
    if (url.pathname.endsWith('/action')) {
      const action = route.request().postDataJSON().action;
      expect(Game.applyAction(room, 0, action).ok).toBe(true); revision++;
      if (action.type === 'play') {
        // Simulate both opponents passing through the same real server engine.
        expect(Game.applyAction(room, 1, { type: 'pass' }).ok).toBe(true);
        expect(Game.applyAction(room, 2, { type: 'pass' }).ok).toBe(true);
        revision += 2;
      } else if (action.type === 'trash') discarded++;
    }
    return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
  });
  await page.setViewportSize({ width: count === 2 ? 320 : 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tarot-kingdom-table.html?room=TWEL22');
  await expect(page.locator('#ktTable')).toBeVisible();
  for (const card of twelves) await page.locator(`#ktHand [data-card="${card.id}"]`).click();
  await page.locator('#ktPlay').click();
  await expect(page.locator('#ktPlay')).toHaveText('除外する');
  await expect(page.locator('#ktMessage')).toContainText('手札を1枚だけ除外できます');
  await expect(page.locator('#ktHand .kt-card')).toHaveCount(2);
  await page.locator('#ktHand [data-card="coin-2"]').click();
  await page.locator('#ktHand [data-card="coin-3"]').click();
  await expect(page.locator('#ktHand .is-selected')).toHaveCount(1);
  await expect(page.locator('#ktHand [data-card="coin-3"]')).toHaveClass(/is-selected/);
  if (process.env.KT_SHOTS) {
    fs.mkdirSync(process.env.KT_SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(process.env.KT_SHOTS, `twelve-${count}-choice.png`) });
  }
  await page.locator('#ktPlay').click();
  await expect(page.locator('#ktPlay')).toHaveText('出す');
  await expect(page.locator('#ktHand .kt-card')).toHaveCount(1);
  expect(discarded).toBe(1);
  expect(room.match.round.players[0].exiled.map(card => card.id)).toEqual(['coin-3']);
  expect(room.match.round.phase).toBe('play');
  await page.locator('#ktGrave').click();
  await expect(page.locator('#ktGraveDialog [data-card="coin-3"]')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
