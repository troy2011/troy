const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
// The transport is a local fixture. Role validation, settlement and private DTOs use the real server engine.
for (const call of [false, true]) test(`royal ${call ? 'call' : 'hand role'} shows its name and ${call ? 9 : 10} role han`, async ({ page }) => {
  const R = await import('../public/js/kingdomTable/rules.js');
  const M = await import('../public/js/kingdomTable/match.js');
  const Game = await import('../server/game.mjs');
  const all = R.buildDeck();
  const royal = all.filter(card => !card.major && card.suit === 'sword' && card.num >= 11);
  const base = call ? royal[0] : null;
  const own = call ? royal.slice(1) : royal;
  const opponents = [all.filter(card => !card.major && card.suit === 'wand' && [2, 3].includes(card.num)),
    all.filter(card => !card.major && card.suit === 'cup' && [2, 3].includes(card.num))];
  const used = new Set([...royal, ...opponents.flat()].map(card => card.id));
  const match = M.createMatch({ players: 3 }); M.startRound(match);
  const round = R.createRound({ players: 3 });
  Object.assign(round, {
    players: [own, ...opponents].map(hand => ({ hand, grave: [], exiled: [] })), deck: all.filter(card => !used.has(card.id)), aside: [],
    field: base ? { kind: 'normal', count: 1, role: null, plays: [{ by: 2, cards: [base] }] } : { kind: null, count: 0, role: null, plays: [] },
    back: false, lock: null, direction: 1, cut: false, passed: [], trashBy: null, judgement: false, han: [0, 0, 0], lastCardHan: 0,
    last: base ? 2 : 0, turn: 0, drew: false, ceded: 0, phase: 'play', winner: null, openingWin: null, lastPlay: null, events: [],
  });
  match.round = round;
  const room = { code: 'RYAL22', owner: 'viewer', seats: 3, status: 'playing', turnAt: Date.now(), match,
    members: [{ id: 'viewer', name: 'あなた', rating: 1000 }, { id: 'other-1', name: 'ミナ', rating: 1000 }, { id: 'other-2', name: 'カイ', rating: 1000 }] };
  let revision = 0;
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/me') return route.fulfill({ json: { user: { name: '役テスト', rating: 1000, games: 0 }, activeRoom: room.code } });
    if (url.pathname.endsWith('/action')) {
      const action = route.request().postDataJSON().action;
      expect(action.kind).toBe(call ? 'call' : 'role');
      const outcome = Game.applyAction(room, 0, action);
      expect(outcome.ok).toBe(true);
      revision++;
    }
    return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
  });
  await page.setViewportSize({ width: call ? 320 : 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tarot-kingdom-table.html?room=RYAL22');
  await expect(page.locator('#ktTable')).toBeVisible();
  for (const card of own) await page.locator(`#ktHand [data-card="${card.id}"]`).click();
  await expect(page.locator('#ktPlay')).toHaveText(call ? 'コール' : '役を出す');
  await page.locator('#ktPlay').click();
  await expect(page.locator('#ktFieldOwner')).toContainText('ロイヤルストレートフラッシュ');
  const banner = page.locator('.kt-fx-banner-text.is-long');
  await expect(banner).toBeVisible();
  expect(await banner.evaluate(node => {
    const box = node.getBoundingClientRect(), band = node.parentElement.getBoundingClientRect();
    return box.left >= band.left && box.right <= band.right && box.top >= band.top && box.bottom <= band.bottom;
  })).toBe(true);
  await expect(page.locator('#ktDialog')).toBeVisible();
  await expect(page.locator('#ktDialog')).toContainText(`役${call ? 9 : 10}`);
  await expect(page.locator('#ktMe .kt-seat-doubloons')).toHaveText(`${call ? 11 : 12}Đ`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  if (process.env.KT_SHOTS) {
    fs.mkdirSync(process.env.KT_SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(process.env.KT_SHOTS, `royal-${call ? 'call' : 'hand'}.png`) });
  }
});
