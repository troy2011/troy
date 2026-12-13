const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// Browser plugin not available. All identity and persistence fixtures stay on localhost.
async function fixture(page, options = {}) {
    const { handleApi } = await import('../server/api.mjs');
    const { handleHomeNews } = await import('../server/home-news.mjs');
    const R = await import('../public/js/kingdomTable/rules.js');
    const M = await import('../public/js/kingdomTable/match.js');
    const Game = await import('../server/game.mjs');
    const sql = new DatabaseSync(':memory:');
    const dir = path.join(__dirname,'../drizzle');
    for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())
        sql.exec(fs.readFileSync(path.join(dir,name),'utf8'));
    sql.prepare("INSERT INTO avatar_wallets (user_id,starter_avatar_id,equipped_avatar_id) VALUES ('owner',0,0)").run();
    let fail = false;
    const db = { sql, prepare(query) { return { values: [], bind(...values) { this.values = values; return this; },
        args() {return query.includes('?1')?[Object.fromEntries(this.values.map((v,i)=>['?'+(i+1),v]))]:this.values;},
        first() {return sql.prepare(query).get(...this.args())??null;},
        all() {return {results:sql.prepare(query).all(...this.args())};},
        run() {return {meta:{changes:Number(sql.prepare(query).run(...this.args()).changes)}};}};},
        async batch(statements) { sql.exec('BEGIN'); try { const result = []; for (const statement of statements) { result.push(await statement.run()); if (fail) { fail = false; throw Error('Injected storage failure'); } } sql.exec('COMMIT'); return result; } catch (error) { sql.exec('ROLLBACK'); throw error; } } };
    const base = 'http://127.0.0.1:44317';
    const call = async (user, pathname, body) => {
        const headers = { Origin: base, 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': `${user}@example.test` };
        const response = await handleApi(new Request(base + '/api' + pathname, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers }), db);
        const data = await response.json(); expect(response.status, data.error).toBeLessThan(400); return data;
    };
    const codes = await import('./helpers/openingHands.mjs');
    const makeFriend = () => call('friend', '/rooms', { seats: options.seats || 3 });
    const friend = options.friendCode ? await codes.withRoomCodes([options.friendCode], makeFriend) : await makeFriend();
    let initial;
    if (options.phase || options.human) {
        initial = await call('owner', '/rooms', { seats: 3 });
        if (options.human) { await call('co-player', `/rooms/${initial.code}/join`, { actionId: crypto.randomUUID() }); initial = await call('owner', `/rooms/${initial.code}`); }
        initial = await call('owner', `/rooms/${initial.code}/start`, { revision: initial.revision, actionId: crypto.randomUUID(), fillCpu: true });
        if (options.phase) {
            const room = JSON.parse(sql.prepare('SELECT state FROM rooms WHERE code=?').get(initial.code).state);
            if (options.phase === 'retrieve') {
                const state = room.match.round; state.openingWin = null; room.match.lastResult = null;
                const removed = state.players[0].hand.pop(); (removed.major ? state.aside : state.players[0].grave).push(removed);
                const index = state.deck.findIndex(card => !card.major); state.players[1].grave.push(state.deck.splice(index, 1)[0]);
                for (const play of state.field.plays) for (const card of play.cards) (card.major ? state.aside : state.players[play.by].grave).push(card);
                state.field = { kind: null, count: 0, role: null, plays: [] }; state.phase = 'retrieve'; state.turn = 0; state.last = 0; state.back = false; state.cut = false; state.lock = null;
            } else {
                const all = R.buildDeck(), get = id => all.find(card => card.id === id);
                const hands = [['major-7'], ['cup-3', 'cup-4'], ['coin-3', 'coin-4']].map(ids => ids.map(get));
                const used = new Set(['wand-2', ...hands.flat().map(card => card.id)]);
                const state = R.createRound({ players: 3 }); Object.assign(state, { players: hands.map(hand => ({ hand, grave: [], exiled: [] })), deck: all.filter(card => !used.has(card.id)), aside: [], field: { kind: 'normal', count: 1, role: null, plays: [{ by: 2, cards: [get('wand-2')] }] }, turn: 0, last: 2, phase: 'play', winner: null, openingWin: null, back: false, lock: null, direction: 1, cut: false, passed: [], han: [0, 0, 0], events: [] });
                room.match.round = state; room.match.lastResult = null;
                if (options.phase === 'finish-ready') { room.match.roundIndex = 2; room.match.dealer = 1; state.dealer = 1; }
                else expect(Game.applyAction(room, 0, { type: 'play', ids: ['major-7'], kind: 'normal' }).ok).toBe(true);
            }
            sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(room), initial.code);
        }
    }
    const leaves = [], errors = []; let dropped = false, failed = false;
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (!['error', 'warning'].includes(message.type())) return;
        const text = message.text();
        if ((options.lostResponse && text.includes('ERR_FAILED')) || (options.storageFailure && text.includes('503'))) return;
        errors.push(text + ' ' + message.location().url);
    });
    await page.route('**/api/**', async route => {
        const req = route.request(), url = new URL(req.url()); expect(url.hostname).toBe('127.0.0.1');
        if (url.pathname.endsWith('/leave')) { leaves.push(req.postDataJSON()); if (options.storageFailure && !failed) { fail = true; failed = true; } }
        const headers = { ...req.headers(), 'oai-authenticated-user-id': 'owner', 'oai-authenticated-user-email': 'owner@example.test' };
        const dispatch = url.pathname === '/api/home-news' ? handleHomeNews : handleApi;
        const response = await dispatch(new Request(req.url(), { method: req.method(), headers, ...(req.method() === 'POST' ? { body: req.postData() } : {}) }), db);
        if (url.pathname.endsWith('/leave') && options.lostResponse && !dropped) { dropped = true; await route.abort('failed'); return; }
        await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
    });
    await require('./helpers/returningPlayer.cjs')(page);
    const time = new Date(); await page.clock.install({ time }); await page.clock.pauseAt(new Date(time.getTime() + 1000));
    await page.setViewportSize({ width: options.width || 390, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(initial ? `/tarot-kingdom-table.html?room=${initial.code}` : options.practice ? '/tarot-kingdom-table.html?seed=3&fast=1' : `/tarot-kingdom-table.html?mode=cpu&seats=${options.seats || 3}`);
    if (options.practice) { await page.locator('[data-tavern-mode=practice]').click(); await page.locator('#ktStart').click(); }
    await expect(page).toHaveTitle('タロットキングダム 卓上戦'); await expect(page.locator('#ktTable')).toBeVisible();
    const profile = () => call('owner', '/me');
    return { db, sql, call, friend, leaves, errors, profile, close: () => sql.close() };
}
async function shot(page, name) { if (process.env.KT_SHOTS) { fs.mkdirSync(process.env.KT_SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.KT_SHOTS, name) }); } }
async function joinFriend(page, f) {
    await expect(page.locator('#ktJoinCode')).toHaveAttribute('inputmode', 'numeric');
    if (!await page.locator('#ktJoinCode').isVisible()) {
        if (await page.locator('[data-tavern-back]').isVisible()) await page.locator('[data-tavern-back]').click();
        await page.locator('[data-tavern-mode=online]').click();
    }
    expect(f.friend.code).toMatch(/^[0-9]{6}$/);
    await page.locator('#ktJoinCode').fill(f.friend.code); await page.locator('#ktJoinRoom').click();
    await expect(page.locator('#ktLobby')).toBeVisible(); await expect(page.locator('#ktRoomCode')).toHaveText(f.friend.code);
    expect((await f.profile()).activeRoom).toBe(f.friend.code);
}

for (const seats of [3, 4]) test(`exit a ${seats}-seat CPU game and join a friend with one rated loss`, async ({ page }) => {
    const f = await fixture(page, { seats, width: seats === 3 ? 320 : 1280, lostResponse: seats === 4, friendCode: seats === 3 ? '000123' : undefined });
    const before = await f.profile(), code = before.activeRoom; expect(code).toMatch(/^[0-9]{6}$/);
    await page.locator('#ktSettings').click(); await expect(page.locator('#ktExitCpu')).toBeInViewport(); await shot(page, `cpu-exit-button-${seats}.png`);
    await page.locator('#ktExitCpu').click(); await expect(page.locator('#ktDialog')).toContainText('CPU全員への敗北');
    const preview = await page.locator('#ktDialog .kt-dialog-label').textContent();
    await page.clock.runFor(3000); await expect(page.locator('#ktDialogTitle')).toHaveText('CPU戦を途中終了しますか？');
    await shot(page, `cpu-exit-confirm-${seats}.png`);
    if (seats === 3) await page.keyboard.press('Escape'); else await page.getByRole('button', { name: '対戦を続ける', exact: true }).click();
    await expect(page.locator('#ktDialog')).toBeHidden();
    expect((await f.profile()).user.games).toBe(0); expect(f.leaves).toHaveLength(0);
    await page.locator('#ktSettings').click(); await page.locator('#ktExitCpu').click(); await page.getByRole('button', { name: '降参して退出', exact: true }).click();
    await expect(page.locator('#ktSetup')).toBeVisible(); await expect(page.locator('#ktAccount')).toContainText('1戦');
    await expect(page).toHaveURL(/#cpu$/); await expect(page.locator('#ktRatedCpu')).toBeVisible();
    const after = await f.profile(); expect(after.activeRoom).toBeNull(); expect(after.user.games).toBe(1); expect(after.user.rating).toBeLessThan(before.user.rating);
    expect(preview).toContain(String(after.user.rating)); await expect(page.locator('#ktResume')).toBeHidden();
    expect(JSON.parse(f.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state).forfeited).toBe(true);
    expect(f.leaves).toHaveLength(seats === 4 ? 2 : 1); if (seats === 4) expect(f.leaves[0].actionId).toBe(f.leaves[1].actionId);
    await joinFriend(page, f);
    const friendView = await f.call('friend', `/rooms/${f.friend.code}`);
    await f.call('friend', `/rooms/${f.friend.code}/start`, { revision: friendView.revision, actionId: crypto.randomUUID(), fillCpu: true });
    await page.clock.runFor(1000); await expect(page.locator('#ktTable')).toBeVisible(); await expect(page.locator('#ktExitCpu')).toBeHidden();
    await page.reload(); await expect(page.locator('#ktTable')).toBeVisible();
    await expect(page.locator('#ktMe .kt-player-rating')).toHaveText(`レート${after.user.rating}`);
    expect((await f.profile()).user.games).toBe(1); expect(f.errors).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); f.close();
});

test('failed storage keeps the CPU game and the exit prompt available for retry', async ({ page }) => {
    const f = await fixture(page, { storageFailure: true }); const before = await f.profile();
    await page.locator('#ktSettings').click(); await page.locator('#ktExitCpu').click(); await page.getByRole('button', { name: '降参して退出', exact: true }).click();
    await expect(page.locator('#ktDialog')).toContainText('退出できませんでした'); await expect(page.getByRole('button', { name: '降参して退出', exact: true })).toBeEnabled();
    expect((await f.profile()).activeRoom).toBe(before.activeRoom); expect((await f.profile()).user.games).toBe(0);
    await page.getByRole('button', { name: '降参して退出', exact: true }).click(); await expect(page.locator('#ktSetup')).toBeVisible(); await expect(page.locator('#ktAccount')).toContainText('1戦');
    await joinFriend(page, f); expect((await f.profile()).user.games).toBe(1); expect(f.errors).toEqual([]); f.close();
});

test('practice can be paused for confirmation and ended without affecting rating', async ({ page }) => {
    const f = await fixture(page, { practice: true, width: 320 }); const ids = await page.locator('#ktHand .kt-card').evaluateAll(nodes => nodes.map(node => node.dataset.card));
    await page.locator('#ktSettings').click(); await page.locator('#ktExitCpu').click(); await expect(page.locator('#ktDialog')).toContainText('レートは変わりません');
    await page.clock.runFor(5000); expect(await page.locator('#ktHand .kt-card').evaluateAll(nodes => nodes.map(node => node.dataset.card))).toEqual(ids);
    await page.getByRole('button', { name: '終了して戻る', exact: true }).click(); await expect(page.locator('#ktSetup')).toBeVisible();
    expect((await f.profile()).user.games).toBe(0); expect(f.leaves).toHaveLength(0); await joinFriend(page, f); expect(f.errors).toEqual([]); f.close();
});

test('CPU game hides exit while choosing a Judgement recovery and restores it after skipping', async ({ page }) => {
    const f = await fixture(page, { phase: 'retrieve', width: 320 });
    try {
        await expect(page.locator('#ktDialogTitle')).toHaveText('回収する札を選ぶ');
        await expect(page.locator('#ktDialog').getByRole('button', { name: 'CPU戦を終了', exact: true })).toHaveCount(0);
        await expect(page.locator('#ktExitCpu')).toBeHidden();
        await page.getByRole('button', { name: '回収しない', exact: true }).click();
        await expect(page.locator('#ktDialog')).toBeHidden();
        await page.locator('#ktSettings').click();
        await expect(page.locator('#ktExitCpu')).toBeVisible();
        expect(f.leaves).toHaveLength(0);
    } finally { f.close(); }
});

test('CPU game can still exit from the round result dialog', async ({ page }) => {
    const f = await fixture(page, { phase: 'result', width: 320 });
    await page.clock.runFor(3000);
    await expect(page.locator('#ktDialog')).toBeVisible(); const title = await page.locator('#ktDialogTitle').textContent();
    await page.locator('#ktDialog').getByRole('button', { name: 'CPU戦を終了', exact: true }).click();
    await page.getByRole('button', { name: '対戦を続ける', exact: true }).click(); await page.clock.runFor(3000);
    await expect(page.locator('#ktDialogTitle')).toHaveText(title);
    await page.locator('#ktDialog').getByRole('button', { name: 'CPU戦を終了', exact: true }).click(); await page.getByRole('button', { name: '降参して退出', exact: true }).click();
    await expect(page.locator('#ktSetup')).toBeVisible(); await expect(page.locator('#ktAccount')).toContainText('1戦'); await joinFriend(page, f); expect(f.errors).toEqual([]); f.close();
});

test('a mixed human table does not offer CPU-only termination', async ({ page }) => {
    const f = await fixture(page, { human: true }); await expect(page.locator('#ktExitCpu')).toBeHidden(); expect(f.errors).toEqual([]); f.close();
});

test('a forfeiture in another tab closes the stale exit confirmation', async ({ page }) => {
    const f = await fixture(page); const before = await f.profile(); await page.locator('#ktSettings').click(); await page.locator('#ktExitCpu').click();
    const view = await f.call('owner', `/rooms/${before.activeRoom}`);
    await f.call('owner', `/rooms/${before.activeRoom}/leave`, { revision: view.revision, actionId: crypto.randomUUID() });
    await page.clock.runFor(2000); await expect(page.locator('#ktSetup')).toBeVisible(); await expect(page.locator('#ktDialog')).toBeHidden();
    await expect(page.locator('#ktAccount')).toContainText('1戦'); await joinFriend(page, f); expect(f.errors).toEqual([]); f.close();
});


test('a completed game replaces the pending forfeit with its real result', async ({ page }) => {
    const f = await fixture(page, { phase: 'finish-ready' }); const before = await f.profile();
    await page.locator('#ktSettings').click(); await page.locator('#ktExitCpu').click();
    const view = await f.call('owner', `/rooms/${before.activeRoom}`);
    await f.call('owner', `/rooms/${before.activeRoom}/action`, { revision: view.revision, actionId: crypto.randomUUID(), action: { type: 'play', ids: ['major-7'], kind: 'normal' } });
    await page.clock.runFor(1000); await expect(page.locator('#ktExitCpu')).toBeHidden(); await expect(page.locator('#ktDialog')).toBeHidden();
    await page.clock.runFor(3000); await expect(page.locator('#ktDialogTitle')).toHaveText('勝利');
    await expect(page.getByRole('button', { name: '降参して退出', exact: true })).toHaveCount(0);
    const after = await f.profile(); expect(after.user.games).toBe(1); expect(after.user.rating).toBeGreaterThan(before.user.rating); expect(f.leaves).toHaveLength(0);
    await page.getByRole('button', { name: 'ロビーへ戻る', exact: true }).click(); await expect(page.locator('#ktSetup')).toBeVisible();
    await joinFriend(page, f); expect((await f.profile()).user.games).toBe(1); expect(f.errors).toEqual([]); f.close();
});

for (const seats of [3, 4]) test('a suspended rated CPU game resumes from CPU menu, not online rooms (' + seats + ' seats)', async ({ page }) => {
    const f = await fixture(page, { seats, width: seats === 3 ? 320 : 375 });
    try {
        const before = await f.profile(), code = before.activeRoom;
        const hand = await page.locator('#ktHand .kt-card').evaluateAll(nodes => nodes.map(n => n.dataset.card));
        const writes = [];
        page.on('request', req => { if (req.method() === 'POST' && new URL(req.url()).pathname.startsWith('/api/rooms')) writes.push(req.url()); });
        await page.goto('/tarot-kingdom-table.html');
        await expect(page.locator('#ktHomeResume')).toBeVisible();
        await page.locator('[data-tavern-mode=online]').click();
        await expect(page.locator('#ktResume')).toBeHidden();
        await page.locator('[data-tavern-back]').click();
        await page.locator('[data-tavern-mode=rated]').click();
        await expect(page.locator('#ktRatedCpu')).toHaveText('\u30ec\u30fc\u30c8\u6226\u3092\u518d\u958b');
        await page.locator('#ktRatedCpu').click();
        await expect(page.locator('#ktTable')).toBeVisible();
        expect(new URL(page.url()).searchParams.get('room')).toBe(code);
        expect(await page.locator('#ktHand .kt-card').evaluateAll(nodes => nodes.map(n => n.dataset.card))).toEqual(hand);
        expect((await f.profile()).user.games).toBe(before.user.games);
        expect(writes).toEqual([]);
    } finally { f.close(); }
});

test('CPU entry never opens or replaces an active room with a human opponent', async ({ page }) => {
    const f = await fixture(page, { human: true, width: 375 });
    try {
        const code = (await f.profile()).activeRoom;
        await page.goto('/tarot-kingdom-table.html');
        await expect(page.locator('#ktHomeResume')).toBeVisible();
        await page.locator('[data-tavern-mode=rated]').click();
        await expect(page.locator('#ktAccount')).toContainText('1000');
        await page.locator('#ktRatedCpu').click();
        await expect(page.locator('#ktRatedCpuStatus')).not.toBeEmpty();
        await expect(page.locator('#ktTable')).toBeHidden();
        expect((await f.profile()).activeRoom).toBe(code);
        await page.locator('[data-tavern-back]').click();
        await page.locator('[data-tavern-mode=online]').click();
        await expect(page.locator('#ktResume')).toBeVisible();
        await page.locator('#ktResume').click();
        await expect(page.locator('#ktTable')).toBeVisible();
        expect(new URL(page.url()).searchParams.get('room')).toBe(code);
    } finally { f.close(); }
});
