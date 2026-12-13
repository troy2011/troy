const { test, expect } = require('@playwright/test');
const path = require('node:path');

for (const width of [320, 390]) test.describe(`portrait ${width}`, () => {
  test.use({ viewport: { width, height: Number(process.env.GAUGE_HEIGHT || 568) }, deviceScaleFactor: 3, reducedMotion: "reduce", isMobile: true, hasTouch: true });
  test('the existing server deadline drains only the local timed turn without pushing the board', async ({ page }) => {
    const { startGame, viewRoom, TURN_MS } = await import('../server/game.mjs');
    const { createRound, buildDeck } = await import('../public/js/kingdomTable/rules.js');
    const time = new Date();
    await page.clock.install({ time });
    await page.clock.pauseAt(new Date(time.getTime()+100));
    const room = { code: '238371', owner: 'gauge-player', seats: 4,
      members: [{ id: 'gauge-player', name: 'ユウキ', rating: 1500 }] };
    startGame(room);
    room.members[3].id = 'other-human'; // Timed mixed table, not a CPU rating match.
    const cards = buildDeck();
    const get = id => cards.find(card => card.id === id);
    const hands = [['wand-4','cup-5','coin-8','sword-9','sword-11','major-19'],['cup-2','cup-3','major-7'],['coin-3','coin-4','major-16'],['sword-3','sword-4','major-15']].map(ids => ids.map(get));
    const lastCard = get('wand-3');
    const used = new Set([lastCard,...hands.flat()].map(card => card.id));
    room.match.round = Object.assign(createRound({ players: 4 }), {
      players: hands.map(hand => ({ hand, grave: [], exiled: [] })), deck: cards.filter(card => !used.has(card.id)),
      aside: [], field: { kind: 'normal', count: 1, role: null, plays: [{ by: 3, cards: [lastCard] }] },
      turn: 0, last: 3, dealer: 0, phase: 'play', winner: null, openingWin: null, back: false, lock: null,
      direction: 1, cut: false, passed: [], han: [0,0,0,0], events: []
    });
    room.match.lastResult = null;
    room.turnAt = +time;
    let revision = 1;
    let ticks = 0;
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', res => { if (res.url().includes('own-turn') && !res.ok()) errors.push(res.status() + ' ' + res.url()); });
    await page.route('**/api/**', async route => {
      const name = new URL(route.request().url()).pathname;
      if (name === '/api/me') return route.fulfill({json: {user: { name: 'ユウキ', rating:1500, games:1 }}});
      if (name.startsWith('/api/rooms/238371')) {
        const view = viewRoom(room, 'gauge-player', revision);
        if (name.endsWith('/tick')) ticks++;

        return route.fulfill({ json: view });
      }
      return route.fulfill({ json: {} });
    });
    await page.goto('/tarot-kingdom-table.html?room=238371');
    await expect(page.locator('#ktTable')).toBeVisible();
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(6);
    const gauge = page.locator('#ktOwnTurnGauge');
    if (process.env.GAUGE_BASELINE === '1') {
      await page.screenshot({ path: path.join(process.env.GAUGE_SHOTS,`board-before-${width}.png`), scale: 'device' });
      return;
    }
    await expect(gauge).toBeVisible();
    await expect(page.locator('.kt-seat-rating')).toHaveCount(0);
    await expect(page.locator('#ktMe .kt-player-rating')).toHaveText('レート1500');
    await expect(gauge).toHaveText('');
    await expect(page.locator('#ktGrave')).toHaveText('墓地・除外');
    await expect(gauge).toHaveAttribute('aria-hidden','true');
    await expect(page.locator('#ktOnlinePlayStatus')).not.toContainText('秒');
    const sizes = () => page.evaluate(() => {
      const bounds = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
      return { gauge: bounds('#ktOwnTurnGauge'), plaque: bounds('#ktMe'), hand: bounds('#ktHand'),
        grave: bounds('#ktGrave'), firstCard: bounds('#ktHand .kt-card'), selection: bounds('#ktSelection'),
        doc: document.documentElement.scrollWidth, viewport: innerWidth };
    });
    const before = await sizes();
    expect(before.doc).toBeLessThanOrEqual(before.viewport);
    expect(before.gauge.top).toBeGreaterThanOrEqual(before.plaque.bottom);
    expect(before.gauge.right).toBeLessThanOrEqual(before.grave.left);
    expect(before.gauge.top).toBeGreaterThanOrEqual(before.selection.bottom);
    expect(before.gauge.bottom).toBeLessThanOrEqual(before.firstCard.top);
    const timeSpent = () => gauge.locator('.kt-own-turn-fill').evaluate(el => el.getAnimations()[0]?.currentTime);
    expect(await timeSpent()).toBeLessThan(1500);
    const shot = label => process.env.GAUGE_SHOTS && page.screenshot({ path: path.join(process.env.GAUGE_SHOTS,`board-${label}-${width}.png`), scale: 'device' });
    await shot('full');
    await page.clock.fastForward(32000);
    await expect.poll(timeSpent).toBeGreaterThan(31000);
    expect(await timeSpent()).toBeLessThan(34000);
    await shot('elapsed');
    await page.locator('#ktHand .kt-card').first().click();
    const selected = await sizes();
    expect(selected.gauge.bottom).toBeLessThanOrEqual(selected.firstCard.top);
    await page.locator('#ktGrave').click();
    await expect(page.locator('#ktGraveDialog')).toBeVisible();
    await page.locator('#ktGraveClose').click();
    await page.locator('#ktHand .kt-card').first().click();
    room.match.round.players[0].grave.push(room.match.round.deck.shift());
    revision++;
    await page.clock.fastForward(1500);
    await page.locator('#ktGrave').click();
    await expect(page.locator('#ktGraveDialog')).toBeVisible();
    await expect(page.locator('#ktGraveBody .kt-card')).toHaveCount(1);
    await expect(page.locator('#ktGrave')).toHaveText('墓地・除外');
    await page.locator('#ktGraveClose').click();
    room.match.round.turn = 1; revision++;
    // Keep the mock server from advancing its CPU immediately.
    room.turnAt = +time+TURN_MS;
    await page.clock.fastForward(1500);
    await expect(gauge).toBeHidden();
    const after = await sizes();
    expect(after.plaque.top).toBe(before.plaque.top);
    expect(after.hand.top).toBe(before.hand.top);
    expect(after.grave.top).toBe(before.grave.top);
    await shot('other');
    room.match.round.turn = 0; revision++; room.members[3].id = null;
    await page.clock.fastForward(1500);
    await expect(gauge).toBeHidden();
    const ticksBeforeWaiting = ticks;
    await page.clock.fastForward(120000);
    await expect(gauge).toBeHidden();
    expect(ticks).toBe(ticksBeforeWaiting);
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(6);
    room.turnAt = +time+150000; // Fresh deadline for the mixed room below.
    room.members[1] = { id: 'real-person', name: '海賊船長ユウキ丸', rating: 2989 };
    room.members[2].rating = null;
    revision++;
    await page.clock.fastForward(1500);
    await expect(page.locator('.kt-seat-name').filter({ hasText: '海賊船長ユウキ丸' })).toHaveCount(1);
    await expect(page.locator('.kt-seat-panel .kt-seat-rating')).toHaveCount(0);
    await expect(page.locator('#ktMe .kt-player-rating')).toHaveText('レート1500');
    expect(errors).toEqual([]);
  });
});
