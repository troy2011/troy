const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
// Browser plugin not available. Fixed initial decks use the actual rules, match and server DTOs.
const scenarios = [
    { name: 'practice parent even', players: 3, winner: 0, practice: true, width: 320, parity: 'even' },
    { name: 'online child odd', players: 4, winner: 1, width: 390, parity: 'odd' },
    { name: 'online parent odd', players: 3, winner: 0, width: 1280, parity: 'odd' },
    { name: 'online rotated child even', players: 3, dealer: 2, viewer: 2, winner: 0, width: 320, parity: 'even' },
    { name: 'duplicate numbers do not win', players: 3, winner: 0, practice: true, width: 390, duplicate: true, parity: 'even' },
];
for (const scenario of scenarios) test(scenario.name, async ({ page }) => {
    const R = await import('../public/js/kingdomTable/rules.js');
    const M = await import('../public/js/kingdomTable/match.js');
    const Game = await import('../server/game.mjs');
    const H = await import('./helpers/openingHands.mjs');
    const own = scenario.duplicate ? ['wand-2','cup-2','wand-4','wand-6','wand-8','wand-10','wand-12','wand-14'] : scenario.parity === 'even' ? H.EVEN_HAND : H.ODD_HAND;
    const dealer = scenario.dealer || 0, viewer = scenario.viewer || 0;
    const deck = H.deckForHands(H.handsFor(scenario.players, { [scenario.winner]: own }), dealer);
    const match = M.createMatch({ players: scenario.players }); match.dealer = dealer; M.startRound(match, deck);
    const room = { code: 'DEAL22', owner: viewer === 0 ? 'viewer' : 'player-0', seats: scenario.players, status: 'playing', turnAt: Date.now(), match,
        members: Array.from({ length: scenario.players }, (_, seat) => ({ id: seat === viewer ? 'viewer' : 'player-' + seat, name: seat === viewer ? 'あなた' : ['船長','カイ','ミナ','ロウ'][seat], rating: 1000 })) };
    Game.finishRound(room); let revision = 0, nexts = 0;
    const errors = []; page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (['error','warning'].includes(message.type())) errors.push(message.text()); });
    await page.route('**/api/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/api/me') return route.fulfill({ json: scenario.practice ? { user: null } : { user: { name: '配札テスト', rating: 1000, games: 0 }, activeRoom: room.code } });
        if (url.pathname.endsWith('/next')) {
            expect(room.match.round.phase).toBe('over'); nexts++;
            M.startRound(room.match, H.deckForHands(H.handsFor(scenario.players), room.match.dealer)); Game.finishRound(room); revision++;
        }
        return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
    });
    if (scenario.practice) await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/, route => route.fulfill({ contentType: 'text/javascript',
        body: `export * from '/js/kingdomTable/rules.js?fixture=opening-real'; import { createRound as real } from '/js/kingdomTable/rules.js?fixture=opening-real'; let first = true; export function createRound(options) { const selected = first ? ${JSON.stringify(deck)} : ${JSON.stringify(H.deckForHands(H.handsFor(scenario.players)))}; first = false; return real({ ...options, deck: selected }); }`,
    }));
    await page.setViewportSize({ width: scenario.width, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' });
    const time = new Date(); await page.clock.install({ time }); await page.clock.pauseAt(new Date(time.getTime() + 1000));
    await page.goto(scenario.practice ? '/tarot-kingdom-table.html?fast=1' : '/tarot-kingdom-table.html?room=DEAL22');
    if (scenario.practice) { await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check(); await page.locator('#ktStart').click(); }
    await expect(page).toHaveTitle('タロットキングダム 卓上戦'); await expect(page.locator('#ktTable')).toBeVisible();
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(8);
    if (scenario.duplicate) {
        await expect(page.locator('#ktDialog')).toBeHidden(); await expect(page.locator('#ktFieldCards')).not.toContainText('ピース・オブ・エイト');
        await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card', 'major-20'); expect(errors).toEqual([]); return;
    }
    await expect(page.locator('#ktFieldCards')).toContainText(`ピース・オブ・エイト（${scenario.parity === 'even' ? '偶数' : '奇数'}揃い）`);
    const remaining = 78 - scenario.players * 8;
    await expect(page.locator('#ktDeck')).toHaveText(String(remaining));
    await expect(page.locator('#ktDeck')).toHaveAccessibleName(`山札 ${remaining}枚`);
    if (scenario.practice) await expect(page.locator('#ktMessage')).toContainText('ピース・オブ・エイト');
    else {
        await expect(page.locator('#ktFieldOwner')).toContainText('の最初の手札で成立');
        await expect(page.locator('#ktMessage')).toBeEmpty();
    }
    await expect(page.locator('#ktDialog')).toBeHidden();
    await page.clock.runFor(2999); await expect(page.locator('#ktDialog')).toBeHidden(); await page.clock.runFor(5000);
    await expect(page.locator('#ktDialog')).toBeVisible(); await expect(page.locator('#ktDialog .kt-result-head')).toContainText('ピース・オブ・エイト');
    const proof = page.locator('#ktDialog section[aria-label="配札上がりの手札"]'); await expect(proof.locator('.kt-card')).toHaveCount(8);
    expect((await proof.locator('.kt-card').evaluateAll(nodes => nodes.map(node => node.dataset.card))).sort()).toEqual([...own].sort());
    const expectedHan = scenario.winner === dealer ? 6 : 5; await expect(page.locator('#ktDialog .kt-han-pill-big')).toHaveText(`${expectedHan}Đ`);
    const parity = scenario.parity === 'even' ? '偶数' : '奇数';
    const breakdown = [`ピース・オブ・エイト（${parity}揃い） 5Đ`];
    if (scenario.winner === dealer) breakdown.push('親 1Đ');
    await expect(page.locator('#ktDialog .kt-result-note li')).toHaveText(breakdown);
    const result = match.lastResult;
    for (let index = 0; index < result.payments.length; index++) {
        const payment = result.payments[index];
        await expect(page.locator('#ktDialog .kt-result-row').nth(index)).toContainText(`8枚 × ${payment.han}Đ`);
        await expect(page.locator('#ktDialog .kt-result-row').nth(index).locator('.kt-chip')).toHaveText(String(payment.paid));
    }
    if (scenario.practice) {
        // A newly earned flag precedes the eight cards, inside the same scrollable ledger.
        const unlock=page.locator('#ktDialog .kt-flag-unlock-banner');
        await expect(unlock).toBeInViewport();
        await expect(unlock).toContainText('ピース・オブ・エイト');
        await expect(page.locator('#ktDialogActions button').first()).toBeInViewport();
        await page.mouse.move(scenario.width/2,420);
        await page.mouse.wheel(0,340);
        await page.clock.runFor(300);
    }
    await expect(proof).toBeInViewport();
    if (process.env.KT_SHOTS) { fs.mkdirSync(process.env.KT_SHOTS,{recursive:true}); await page.screenshot({ path:path.join(process.env.KT_SHOTS, `opening-${scenario.name.replaceAll(' ','-')}.png`) }); }
    await proof.locator('button').first().click(); await expect(page.locator('#ktZoom')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.locator('#ktZoom')).toBeHidden();
    await page.locator('#ktDialogActions button').first().click(); await expect(page.locator('#ktDialog')).toBeHidden();
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card','major-20');
    if (scenario.practice) {
        await page.reload();
        await page.getByRole('button',{ name:'メニューへ戻る',exact:true }).click();
        await page.locator("#ktTavernSettings").click();
        await page.locator("#ktRoleRecordsOpen").click();
        await page.locator("#ktRoleRecordsPractice").click();
        const row = page.getByRole("row",{name:"ピース・オブ・エイト 1回",exact:true});
        await expect(row).toBeVisible();
        if (process.env.KT_SHOTS) { await row.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.KT_SHOTS,"opening-practice-record.png")}); }
    }
    if (!scenario.practice) expect(nexts).toBe(1); expect(errors).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
