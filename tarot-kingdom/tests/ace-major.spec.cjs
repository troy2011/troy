const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const cases = [
    { suit: 'sword', major: 16, width: 320 },
    { suit: 'cup', major: 17, width: 390 },
    { suit: 'coin', major: 18, width: 430 },
    { suit: 'wand', major: 19, width: 1280 },
    { suit: 'sword', major: 16, width: 390, practice: true },
    { suit: 'wand', major: 19, width: 320, practice: true },
    { suit: 'sword', major: 1, width: 390, back: true },
    { suit: 'sword', major: 1, width: 320, back: true, practice: true },
    { suit: 'cup', major: 16, width: 390, blocked: true },
    { suit: 'sword', major: 16, width: 320, back: true, blocked: true },
];
// Browser plugin not available. Use the project's Playwright with a local transport fixture.
for (const scenario of cases) test(`${scenario.practice ? 'practice' : 'online'} ace ${scenario.suit} / major ${scenario.major}${scenario.back ? ' during back' : ''}`, async ({ page }) => {
    const R = await import('../public/js/kingdomTable/rules.js');
    const M = await import('../public/js/kingdomTable/match.js');
    const Game = await import('../server/game.mjs');
    const all = R.buildDeck(), get = id => all.find(card => card.id === id);
    const target = `major-${scenario.major}`, ace = `${scenario.suit}-15`;
    const hands = [[target], ['wand-2', 'wand-3'], ['cup-2', 'cup-3']].map(ids => ids.map(get));
    const used = new Set([ace, ...hands.flat().map(card => card.id)]);
    const round = R.createRound({ players: 3 });
    Object.assign(round, {
        players: hands.map(hand => ({ hand, grave: [], exiled: [] })), deck: all.filter(card => !used.has(card.id)), aside: [],
        field: { kind: 'normal', count: 1, role: null, plays: [{ by: 2, cards: [get(ace)] }] },
        back: !!scenario.back, lock: null, cut: false, passed: [], trashBy: null, judgement: false, han: [0, 0, 0], lastCardHan: 0,
        last: 2, turn: 0, drew: false, ceded: 0, phase: 'play', winner: null, openingWin: null, lastPlay: null, events: [],
    });
    const match = M.createMatch({ players: 3 }); M.startRound(match); match.round = round;
    const room = { code: 'ACEF22', owner: 'viewer', seats: 3, status: 'playing', turnAt: Date.now(), match,
        members: [{ id: 'viewer', name: 'あなた', rating: 1000 }, { id: 'other1', name: 'ミナ', rating: 1000 }, { id: 'other2', name: 'カイ', rating: 1000 }] };
    let revision = 0, actions = 0;
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) errors.push(message.text()); });
    await page.route('**/api/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/api/me') return route.fulfill({ json: scenario.practice ? { user: null } : { user: { name: 'A返しテスト', rating: 1000, games: 0 }, activeRoom: room.code } });
        if (url.pathname.endsWith('/action')) {
            const {action} = route.request().postDataJSON();
            if (action.type !== 'invalidPlayCue') actions++;
            expect(Game.applyAction(room, 0, action).ok).toBe(true); revision++;
        }
        return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
    });
    if (scenario.practice) await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/, route => route.fulfill({
        contentType: 'text/javascript', body: `export * from '/js/kingdomTable/rules.js?fixture=ace-real'; export function createRound() { return ${JSON.stringify(round)}; }`,
    }));
    await page.setViewportSize({ width: scenario.width, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-11-16T00:00:00Z') }); await page.clock.pauseAt(new Date('2026-11-16T00:00:01Z'));
    await page.goto(scenario.practice ? '/tarot-kingdom-table.html?fast=1' : '/tarot-kingdom-table.html?room=ACEF22');
    if (scenario.practice) { await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check(); await page.locator('#ktStart').click(); }
    await expect(page).toHaveTitle('タロットキングダム 卓上戦'); await expect(page.locator('#ktTable')).toBeVisible();
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card', ace);
    const hint = page.locator('#ktFieldState');
    await expect(hint).not.toContainText(/同じA|同色の大札/);
    if (scenario.back) await expect(hint).toContainText('11バック');
    await page.locator(`#ktHand [data-card="${target}"]`).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (scenario.blocked) { await expect(page.locator('#ktPlay')).not.toHaveAttribute('data-invalid', ''); await page.locator('#ktPlay').click(); await expect(page.locator('#ktPlay')).toHaveAttribute('data-invalid', ''); expect(actions).toBe(0); expect(errors).toEqual([]); return; }
    await expect(page.locator('#ktPlay')).toBeEnabled(); await expect(page.locator('#ktMessage')).toContainText('＋1Đ');
    if (process.env.KT_SHOTS) {
        fs.mkdirSync(process.env.KT_SHOTS, { recursive: true });
        await page.screenshot({ path: path.join(process.env.KT_SHOTS, `ace-major-${scenario.practice ? 'practice' : 'online'}-${scenario.suit}${scenario.back ? '-back' : ''}.png`) });
    }
    await page.locator('#ktPlay').click();
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card', target);
    await expect(page.locator('#ktDialog')).toBeHidden(); await page.clock.runFor(3000);
    await expect(page.locator('#ktDialog')).toBeVisible(); await expect(page.locator('#ktDialog .kt-result-note')).toContainText('切札 1Đ');
    await expect(page.locator('#ktDialog section[aria-label="上がり札"] .kt-card')).toHaveAttribute('data-card', target);
    expect(actions).toBe(scenario.practice ? 0 : 1); expect(errors).toEqual([]);
});
