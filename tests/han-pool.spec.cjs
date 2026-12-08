const { test, expect } = require('@playwright/test');
for (const [width, seats, language, motion] of [[320,3,'ja','no-preference'],[390,4,'en','reduce']]) {
    test(`pool stacks and settles at ${width}px / ${language} / ${motion}`, async ({ page }) => {
        const Match = await import('../public/js/kingdomTable/match.js');
        const Pool = await import('../public/js/kingdomTable/roundPool.js');
        const Rules = await import('../public/js/kingdomTable/rules.js');
        const Game = await import('../server/game.mjs');
        const match = Match.createMatch({players:seats});
        Pool.startPoolRound(match);
        Object.assign(match.round,{
            phase:'play', turn:0, winner:null, openingWin:null, events:[],
            han:[2,1,...Array(seats - 2).fill(0)], field:{kind:null,count:0,role:null,plays:[]}
        });
        const card = Rules.buildDeck().find(c => c.id === 'wand-4');
        match.round.players[0].hand = [card];
        const members = Array.from({length:seats}, (_,p) => ({id:'viewer' + p, name:'P' + p, rating:1000}));
        const room = {code:'684215', owner:'viewer0', seats, status:'playing', turnAt:Date.now(), match, members};
        Game.finishRound(room);
        let revision = 1;
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.setViewportSize({width,height:740});
        await page.emulateMedia({reducedMotion:motion});
        await page.addInitScript(() => {
            window.poolFlights = 0;
            const animate = Element.prototype.animate;
            Element.prototype.animate = function(...args) {
                if (this.classList.contains('kt-fx-agari-toss')) window.firstToss ??= performance.now();
                if (this.classList.contains('kt-han-pool-flight')) {
                    window.poolFlights++;
                    window.firstPool ??= performance.now();
                    const [frames] = args;
                    window.poolPausedBeforeSweep = frames[1].transform === frames[2].transform
                        && frames[2].offset > frames[1].offset;
                }
                return animate.apply(this,args);
            };
        });
        await page.route('**/api/**', route => {
            const url = new URL(route.request().url());
            if (url.pathname === '/api/me') return route.fulfill({json:{user:{name:'Pool test',rating:1000,games:0},activeRoom:room.code}});
            if (url.pathname.endsWith('/action')) {
                const result = Game.applyAction(room,0,route.request().postDataJSON().action);
                expect(result.ok).toBe(true);
                revision++;
            }
            return route.fulfill({json:Game.viewRoom(room,'viewer0',revision)});
        });
        await page.goto('/tarot-kingdom-table.html?room=684215&lang=' + language);
        const own = page.locator('#ktMe .kt-han-pool');
        const other = page.locator('#ktSeatRight .kt-han-pool');
        await expect(own).toBeVisible();
        await expect(own.locator('i')).toHaveCount(2);
        await expect(other).toBeVisible();
        await expect(page.locator('#ktMe .kt-chip')).toHaveText('980');
        expect(await page.evaluate(() => [...document.querySelectorAll('.kt-han-pool')].every(el => {
            const r = el.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
        }))).toBe(true);
        await page.locator('#ktHand [data-card="wand-4"]').click();
        await page.locator('#ktPlay').click();
        const score = page.locator('#ktDialog .kt-pool-result');
        await expect(score).toContainText(language === 'en' ? 'Pool chips: +' : 'プールチップ +', {timeout:20000});
        const awarded = room.match.lastResult.hanPool.collected;
        await expect(score).toContainText(String(awarded));
        await expect(own).toBeHidden();
        if (motion === 'reduce') expect(await page.evaluate(() => window.poolFlights)).toBe(0);
        else {
            const scene = await page.evaluate(() => ({count:window.poolFlights, stagger:window.firstPool - window.firstToss,
                paused:window.poolPausedBeforeSweep}));
            expect(scene.count).toBeGreaterThan(2);
            expect(scene.stagger).toBeLessThan(20);
            expect(scene.paused).toBe(true);
        }
        expect(errors).toEqual([]);
    });
}
