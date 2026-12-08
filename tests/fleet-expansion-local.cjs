// Run through the local tabletop entry with the real shop, art, and role effect modules.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const port = process.env.FLEET_PORT || '44362';
const newShips = [
    ['ranger', 500, 'Ranger', /1722/, 'ranger-weathered'],
    ['oseberg', 1300, 'Oseberg Ship', /834/],
    ['adventure-galley', 2600, 'Adventure Galley', /1698/],
    ['galera-real', 3800, 'Galera Real', /1571/],
    ['vasa', 4300, 'Vasa', /1628/],
];
(async () => {
    const server = spawn(process.execPath, ['scripts/playwright-static-server.cjs', '--port', port, '--root', 'public'], { stdio: ['ignore', 'pipe', 'inherit'] });
    let browser;
    try {
        await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(([code]) => { throw new Error('Static server exited before startup: ' + code); })]);
        const { shipStock } = await import('../public/js/kingdomTable/roleShip.js');
        const catalog = shipStock().map(({ id, price }) => ({ id, price }));
        browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
        for (const [width, height, lang] of [[320, 568, 'ja'], [390, 720, 'ja'], [1280, 900, 'en']]) {
            const page = await browser.newPage({ viewport: { width, height }, locale: lang === 'ja' ? 'ja-JP' : 'en-US' });
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            const state = { gold: 12500, ownedShipIds: ['nameless'], equippedShipId: 'nameless', catalog };
            await page.route('**/api/**', async route => {
                const { pathname } = new URL(route.request().url());
                if (pathname === '/api/me') return route.fulfill({ json: { user: { name: 'Captain', rating: 1000, games: 1, avatarId: 6, shipId: state.equippedShipId } } });
                if (pathname === '/api/avatar-shop') return route.fulfill({ json: { gold: state.gold, ownedAvatarIds: [6], equippedAvatarId: 6, starterClaimed: true, catalog: [{ id: 6, price: 100 }] } });
                if (pathname !== '/api/ship-shop') return route.fulfill({ json: {} });
                if (route.request().method() === 'POST') {
                    const { action, shipId, expectedPrice } = route.request().postDataJSON();
                    const price = catalog.find(ship => ship.id === shipId).price;
                    if (action === 'buy') {
                        assert.equal(expectedPrice, price);
                        state.gold -= price;
                        state.ownedShipIds.push(shipId);
                    } else {
                        assert.equal(action, 'equip');
                        assert(state.ownedShipIds.includes(shipId));
                        state.equippedShipId = shipId;
                    }
                }
                return route.fulfill({ json: state });
            });
            await page.goto(`http://127.0.0.1:${port}/tarot-kingdom-table.html?lang=${lang}`);
            await page.locator('#ktShopOpen').click();
            await page.locator('[data-shop-destination=ktShipyardRoom]').click();
            const yard = page.locator('#ktShipyardRoom');
            await page.waitForFunction(() => document.querySelector('#ktShipyardRoom [data-shop-balance]')?.textContent.includes('12,500'));
            assert.equal(await yard.locator('[data-shop-item]').count(), 25);
            const detail = page.locator('#ktShopItem');
            for (const [id, price, name, lore, art = id + '-fresh-v2'] of newShips) {
                await yard.locator(`[data-shop-item=${id}]`).click();
                assert.equal(await detail.locator('.kt-stock-ship-english').textContent(), name.toUpperCase());
                assert.match(await detail.locator('.kt-stock-detail-art').getAttribute('src'),new RegExp('/'+art+'-ship\\.webp$'));
                await detail.locator('.kt-stock-detail-art').evaluate(async img => {
                    await img.decode();
                    if (!img.naturalWidth) throw new Error('Missing adopted sprite');
                });
                assert.match(await detail.locator('.kt-stock-item-lore').textContent(), lore);
                assert.match(await detail.locator('.kt-stock-item-price').textContent(), new RegExp(price.toLocaleString('en-US')));
                await detail.getByRole('button', { name: /^(購入|Buy)$/ }).click();
                await detail.getByRole('button', { name: /^(確定する|Confirm)$/ }).click();
                await detail.getByRole('button', { name: /^(装備する|Equip)$/ }).click();
                await page.waitForFunction(() => /装備中|Equipped/.test(document.querySelector('#ktShopItem .kt-stock-item-price')?.textContent));
                assert.equal(state.equippedShipId, id);
                await detail.locator('#ktShopItemClose').click();
                await page.waitForFunction(id => document.activeElement?.dataset.shopItem === id, id);
            }
            assert.equal(state.gold, 0);
            await yard.locator('[data-shop-back]').click();
            await page.locator('#ktShopHubClose').click();
            if (width === 390) {
                for (const [id, shots] of [['ranger', 4], ['oseberg', 0], ['galera-real', 4], ['adventure-galley', 4], ['vasa', 4]]) {
                    const effect = await page.evaluate(async id => {
                        // Import the exact shop module instance by following the live entry's import URLs.
                        const entry = [...document.scripts].find(s => s.src.includes('/kingdomTable/ui.js'));
                        const source = await (await fetch(entry.src)).text();
                        const modulePath = source.match(/from '(\.\/roleShip\.js\?[^']+)'/)[1];
                        const { showRoleShip, shipStock } = await import(new URL(modulePath, entry.src));
                        const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
                        const img = new Image();
                        img.src = shipStock().find(s => s.id === id).image;
                        await img.decode();
                        const layer = document.querySelector('.kt-fx');
                        const cannons = [], smoke = [], sounds = [];
                        const observe = new MutationObserver(records => {
                            for (const record of records) {
                                for (const node of record.addedNodes) {
                                    if (node.matches?.('.kt-ship-cannon')) cannons.push([node.style.left, node.style.top, node.dataset.direction || 'side']);
                                    if (node.matches?.('.kt-ship-smoke')) smoke.push(1);
                                }
                            }
                        });
                        observe.observe(layer, { childList: true, subtree: true });
                        const oldHidden = layer.hidden;
                        layer.hidden = false;
                        const shown = showRoleShip({ rank: 4, shipId: id, table: { getBoundingClientRect: () => ({ top: 135, left: 10, width: 362 }) },
                            cards: { top: 430 }, fx: { moving: () => true, later: (ms, fn) => setTimeout(fn, ms) },
                            sound: shot => sounds.push(shot?.weight || 'waves') });
                        await wait(205);
                        const title = layer.querySelector('.kt-role-ship .kt-role-ship-title.is-visible')?.textContent;
                        const renderedShip = layer.querySelector('.kt-role-ship')?.dataset.ship;
                        await wait(1600);
                        observe.disconnect();
                        layer.hidden = oldHidden;
                        return { shown, title, renderedShip, cannons, smoke: smoke.length, sounds };
                    }, id);
                    assert.equal(effect.shown, true);
                    assert.equal(effect.renderedShip, id);
                    assert.equal(effect.title, 'FOUR OF A KIND');
                    assert.equal(effect.smoke, shots);
                    assert.equal(effect.cannons.length, shots);
                    assert.deepEqual(effect.sounds, ['waves', ...Array(shots).fill('small')]);
                    if (id === 'galera-real') {
                        assert(effect.cannons.every((shot) => shot[2] === 'bow'));
                        assert.equal(new Set(effect.cannons.map(shot => shot[0] + shot[1])).size, 1);
                    } else if (shots) {
                        assert(effect.cannons.every((shot) => shot[2] === 'side'));
                        assert.equal(new Set(effect.cannons.map(shot => shot[0] + shot[1])).size, id === 'ranger' ? 2 : shots);
                    }
                }
            }
            assert.deepEqual(errors, []);
            console.log(`${width}px ${lang}: 25 ships, 5 adopted art/details/buy/equip${width === 390 ? ' and role effects' : ''} OK`);
            await page.close();
        }
    } finally {
        await browser?.close();
        server.kill();
    }
})().catch(err => {
    console.error(err);
    process.exitCode = 1;
});
