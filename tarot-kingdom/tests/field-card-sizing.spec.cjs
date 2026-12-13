const { test, expect } = require('@playwright/test');

for (const [width, height, reducedMotion] of [[320, 700, 'reduce'], [390, 760, 'no-preference'], [1180, 820, 'no-preference']]) {
  test(`table field box stays fixed from zero through five cards at ${width}px`, async ({ page }) => {
    const R = await import('../public/js/kingdomTable/rules.js');
    const M = await import('../public/js/kingdomTable/match.js');
    const Game = await import('../server/game.mjs');
    const deck = R.buildDeck();
    const royal = deck.filter(card => !card.major && card.suit === 'sword' && card.num >= 11);
    const hand = deck.filter(card => !card.major && card.suit === 'cup').slice(0, 7);
    const prior = deck.filter(card => !card.major && card.suit === 'coin').slice(0, 5);
    const match = M.createMatch({ players: 3 }); M.startRound(match);
    const round = R.createRound({ players: 3 });
    Object.assign(round, {
      players: [hand, hand, hand].map(cards => ({ hand: cards, grave: [], exiled: [] })), deck: [], aside: [],
      back: false, lock: null, direction: 1, cut: false, passed: [], han: [0, 0, 0], lastCardHan: 0,
      last: 2, turn: 1, drew: false, ceded: 0, phase: 'play', winner: null, openingWin: null, lastPlay: null, events: [],
    });
    match.round = round;
    const room = { code: 'FLDS22', owner: 'viewer', seats: 3, status: 'playing', turnAt: Date.now(), match,
      members: ['viewer', 'other-1', 'other-2'].map(id => ({ id, name: id, rating: 1000 })) };
    let revision = 0;
    function setField(count, call = false, past = true) {
      const cards = royal.slice(0, count);
      const play = { by: 2, cards: call ? cards.slice(1) : cards, ...(call ? { call: true } : {}) };
      const first = call ? [{ by: 1, cards: cards.slice(0, 1) }] : past ? [{ by: 1, cards: prior }] : [];
      round.field = { kind: count === 5 ? 'role' : count ? 'normal' : null, count: call ? 5 : count,
        role: count === 5 ? R.evaluateRole(cards) : null, plays: count ? [...first, play] : [] };
    }
    setField(0);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', async route => {
      const u = new URL(route.request().url());
      if (u.pathname === '/api/me') return route.fulfill({ json: { user: { name: 'Viewer', rating: 1000, games: 0 }, activeRoom: room.code } });
      return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
    });
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion });
    await page.goto('/tarot-kingdom-table.html?room=FLDS22');
    await expect(page.locator('#ktFieldCards .kt-field-empty')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const measure = () => page.evaluate(() => {
      const selectors = ['.kt-field-heading', '#ktFieldCards', '#ktMe', '#ktHand', '#ktActions'];
      return {
        anchors: selectors.map(selector => {
          const node = document.querySelector(selector), r = node.getBoundingClientRect();
          return [r.top + scrollY, r.height];
        }),
        hand: document.querySelector('#ktHand .kt-card').offsetWidth,
        viewportFits: document.documentElement.scrollWidth <= innerWidth,
        cards: [...document.querySelectorAll('#ktFieldCards .kt-field-play .kt-card')].map(card => {
          const rect = card.getBoundingClientRect();
          return { width: parseFloat(getComputedStyle(card).width), left: rect.left, right: rect.right };
        })
      };
    });
    const base = await measure();
    for (const [count, call, past] of [[1,false,false],[2,false,true],[3,false,true],[4,false,true],[5,false,false],[5,true,true],[0,false,false]]) {
      setField(count, call, past); revision++;
      await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveCount(count);
      await expect(page.locator('#ktFieldCards .kt-field-past')).toHaveCount(count && past && !call ? 1 : 0);
      if (call) await expect(page.locator('#ktFieldCards .kt-field-top .kt-card').first()).toBeVisible();
      const result = await measure();
      expect(result.anchors, 'anchor positions with '+count+' cards, call='+call).toEqual(base.anchors);
      expect(result.hand).toBe(base.hand);
      expect(result.viewportFits).toBe(true);
      for (const card of result.cards) {
        expect(card.width).toBeCloseTo(Math.max(48, Math.min(0.16 * width, 88)), 1);
        expect(card.left).toBeGreaterThanOrEqual(0);
        expect(card.right).toBeLessThanOrEqual(width);
      }
    }
    await expect(page.locator('#ktFieldCards .kt-field-empty')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
