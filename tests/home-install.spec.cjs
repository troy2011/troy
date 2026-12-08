const { test, expect, devices } = require('@playwright/test');
const path = '/tarot-kingdom-table.html';

test('top-left on compact screens, menu remains usable, manifest uses clean launch URL', async ({ page, request }) => {
    for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 760 });
        await page.goto(path + '?utm_source=instagram');
        const button = page.getByRole('button', { name: 'ホーム画面に追加' });
        await expect(button).toBeVisible();
        const box = await button.boundingBox();
        const logo = await page.locator('.kt-tavern-cover').boundingBox();
        const shop = await page.locator('#ktShopOpen').boundingBox();
        expect(box.x - logo.x).toBeLessThan(16);
        expect(box.y - logo.y).toBeLessThan(20);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x + box.width).toBeLessThan(shop.x);
        await page.locator('[data-tavern-mode="practice"]').click();
        await expect(button).not.toBeVisible();
    }
    const response = await request.get('/tabletop.webmanifest');
    expect(response.ok()).toBeTruthy();
    const manifest = await response.json();
    expect(manifest.start_url).toBe(path);
    expect(manifest.display).toBe('standalone');
    for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBeTruthy();
});

test.describe('iPhone', () => {
    test.use({ viewport: devices['iPhone 13'].viewport, userAgent: devices['iPhone 13'].userAgent, isMobile: true, hasTouch: true });
    test('Safari shows share instructions and closes with focus restored', async ({ page }) => {
        await page.goto(path);
        const button = page.getByRole('button', { name: 'ホーム画面に追加' });
        if(process.env.KT_ENTRY_SHOT) await page.screenshot({path:'/tmp/troy-browser-entry-safari.png',animations:'disabled'});
        await button.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText('Safariの「共有」');
        await expect(dialog).toContainText('「ホーム画面に追加」');
        await expect(dialog).toContainText('「ウェブアプリとして開く」');
        await expect(dialog).toContainText('最後に「追加」');
        await expect(button).toHaveAttribute('data-route','install');
        await expect(button.locator('.kt-home-install-firefly')).toBeHidden();
        await expect(dialog.getByRole('button', { name: 'URLをコピー' })).toBeHidden();
        await dialog.getByRole('button', { name: '閉じる' }).click();
        await expect(dialog).toBeHidden();
        await expect(button).toBeFocused();
    });
});

test.describe('Instagram', () => {
    test.use({ userAgent: devices['iPhone 13'].userAgent + ' Instagram 412.0' });
    test('asks to open normal browser and exposes a clean copyable URL', async ({ page }) => {
        await page.addInitScript(() => {
            Object.defineProperty(navigator, 'clipboard', { value: {
                writeText: async (value) => { window.copiedGameUrl = value; },
            } });
        });
        await page.goto(path + '?first-sail=no&utm_source=ig#invite');
        const button = page.getByRole('button', { name: '外部ブラウザで開く' });
        await expect(button).toHaveAttribute('data-route','browser');
        await expect(button.locator('.kt-home-install-caption')).toHaveText('ブラウザ で開く');
        await expect(page.getByRole('dialog')).toBeHidden();
        await button.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.locator('#ktHomeInstallRouteSteps li')).toHaveCount(2);
        await expect(dialog).toContainText('Instagramのブラウザ画面上部の「…」または「︙」');
        await expect(dialog).toContainText('左上の「ホーム追加」');
        await expect(dialog).toContainText('「外部ブラウザーで開く」');
        await expect(dialog).toContainText('アドレス欄に貼り付けて');
        const target = new URL(path, page.url()).href;
        await expect(dialog.getByLabel('ゲームのURL')).toHaveValue(target);
        await dialog.getByRole('button', { name: 'URLをコピー' }).click();
        await expect(dialog.getByRole('status')).toContainText('SafariやChromeを開いて');
        expect(await page.evaluate(() => window.copiedGameUrl)).toBe(target);
    });
    test('clipboard failure still lets the player copy the URL', async ({ page }) => {
        await page.addInitScript(() => {
            Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw Error('denied'); } } });
        });
        await page.goto(path);
        await page.getByRole('button', { name: '外部ブラウザで開く' }).click();
        await page.getByRole('button', { name: 'URLをコピー' }).click();
        await expect(page.getByRole('status').filter({ hasText: '長押し' })).toBeVisible();
        await expect(page.getByLabel('ゲームのURL')).toBeFocused();
    });
});

test.describe('Android', () => {
    test.use({ viewport: devices['Pixel 7'].viewport, userAgent: devices['Pixel 7'].userAgent, isMobile: true, hasTouch: true });
    test('opens browser confirmation when supplied; uses menu fallback otherwise', async ({ page }) => {
        await page.goto(path);
        const button = page.getByRole('button', { name: 'ホーム画面に追加' });
        await button.click();
        await expect(page.getByRole('dialog')).toContainText('Chromeのアドレス欄の右にある「︙」');
        await page.getByRole('button', { name: '閉じる' }).click();
        const intercepted = await page.evaluate(() => {
            const event = new Event('beforeinstallprompt', {cancelable: true});
            event.prompt = async () => { window.requestedInstall = true; return { outcome: 'accepted' }; };
            window.dispatchEvent(event);
            return event.defaultPrevented;
        });
        expect(intercepted).toBeTruthy();
        await button.click();
        expect(await page.evaluate(() => window.requestedInstall)).toBeTruthy();
        await expect(page.getByRole('dialog')).toBeHidden();
        await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
        await expect(button).toBeHidden();
    });
});

test('installed mode hides the affordance', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await page.goto(path);
    await expect(page.locator('#ktHomeInstall')).toBeHidden();
});

test('shop frame with an inside caption and beginner mark leave a gap beside the Japanese artwork', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('tarot-kingdom-table:first-voyage-intro'));
    for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 760 });
        await page.goto(path);
        const button = page.getByRole('button', { name: 'ホーム画面に追加' });
        await expect(button).toHaveCSS('border-top-width', '0px');
        await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        const emblem = await button.locator('.kt-home-install-emblem').boundingBox();
        const caption = await button.locator('.kt-home-install-caption').boundingBox();
        const buttonBox = await button.boundingBox();
        const shop = page.locator('#ktShopOpen');
        const shopBox = await shop.boundingBox();
        expect(buttonBox.width).toBe(shopBox.width);
        expect(buttonBox.y).toBe(shopBox.y);
        expect(emblem.y + emblem.height).toBeLessThan(caption.y);
        expect(caption.y + caption.height).toBeLessThan(buttonBox.y + buttonBox.height);
        await expect(button.locator('.kt-home-install-caption')).toHaveText('ホーム追加');
        const frame = await button.locator('.kt-home-install-frame').getAttribute('src');
        expect(await shop.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(frame);
        const cover = await page.locator('.kt-tavern-cover').boundingBox();
        const practice = page.locator('[data-tavern-mode=practice]');
        const plaque = await practice.boundingBox();
        const indicator = practice.locator('.kt-practice-beginner-mark');
        await expect(indicator).toBeVisible();
        const mark = await indicator.boundingBox();
        expect(cover.x + cover.width * .415 - (mark.x + mark.width)).toBeGreaterThan(7);
        expect(Math.abs(mark.y + mark.height / 2 - plaque.y - plaque.height / 2)).toBeLessThan(1);
    }
});

test.describe('Instagram on Android at compact width', () => {
    test.use({viewport:{width:320,height:680},isMobile:true,hasTouch:true,userAgent:devices['Pixel 7'].userAgent+' Instagram 412.0'});
    test('keeps the shop frame, two-line label and practice entry without forcing a redirect',async({page})=>{
        await page.goto(path);
        const b=page.getByRole('button',{name:'外部ブラウザで開く'});
        await expect(b).toBeVisible();
        const icon=await b.locator('.kt-home-install-emblem').boundingBox(), label=await b.locator('.kt-home-install-caption').boundingBox(), box=await b.boundingBox();
        expect(icon.y+icon.height).toBeLessThanOrEqual(label.y);
        expect(label.y+label.height).toBeLessThan(box.y+box.height);
        expect(box.width).toBe((await page.locator('#ktShopOpen').boundingBox()).width);
        if(process.env.KT_ENTRY_SHOT) await page.screenshot({path:'/tmp/troy-browser-entry-instagram.png',animations:'disabled'});
        const light=b.locator('.kt-home-install-firefly');
        await expect(light).toBeVisible();
        await expect(light).toHaveCSS('pointer-events','none');
        await b.click();
        await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('外部ブラウザで開く');
        if(process.env.KT_ENTRY_SHOT) await page.screenshot({path:'/tmp/troy-browser-entry-help.png',animations:'disabled'});
        await page.getByRole('button',{name:'閉じる'}).click();
        await page.locator('[data-tavern-mode="practice"]').click();
        await expect(b).toBeHidden();
    });
});

const cleanHome = '/tarot-kingdom-table.html';
const home = '#ktHomeInstall';
const help = '#ktHomeInstallHelp';
const mark = '.kt-home-install-firefly';
const safari = devices['iPhone 13'].userAgent;
const chromeIOS = safari.replace(/Version\/[^ ]+/, 'CriOS/130.0.0.0');
const chromeAndroid = devices['Pixel 7'].userAgent;

for (const [platform, sourceUA, externalUA, expected] of [
    ['iPhone/Safari', safari, safari, 'Safariの「共有」'],
    ['iPhone/Chrome', safari, chromeIOS, 'Chromeのアドレス欄'],
    ['Android/Chrome', chromeAndroid, chromeAndroid, 'インストールしてショートカットを作成'],
]) {
    test('Instagram copy → separate '+platform+' browser → practice without installing', async ({ browser, baseURL }) => {
        const opts = {baseURL,viewport:{width:320,height:480},isMobile:true,hasTouch:true,locale:'ja-JP'};
        const from = await browser.newContext({...opts,userAgent:sourceUA+' Instagram 412.0'});
        const target = await browser.newContext({...opts,userAgent:externalUA});
        try {
            await from.addInitScript(() => Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>window.copied=v}}));
            const source = await from.newPage(), external = await target.newPage();
            await source.goto(cleanHome+'?utm_source=ig');
            await expect(source.locator(help)).toBeHidden();
            await expect(source.locator(home)).toHaveAttribute('data-route','browser');
            await expect(source.locator(home+' '+mark)).toBeVisible();
            await source.locator(home).click();
            await expect(source.locator('#ktHomeInstallTitle')).toBeFocused();
            expect(await source.locator(help).evaluate(d=>d.scrollTop)).toBe(0);
            await expect(source.locator('#ktHomeInstallTitle')).toBeInViewport({ratio:1});
            await expect(source.locator('#ktHomeInstallRouteSteps li').first()).toBeInViewport({ratio:1});
            await source.locator('#ktHomeInstallCopy').click();
            await expect(source.locator('#ktHomeInstallStatus')).toContainText('コピーしました');
            const copied = await source.evaluate(()=>window.copied);
            expect(copied).toBe(new URL(cleanHome,baseURL).href);
            // Follow the user's copy/paste step in an independent browser context;
            // this does not simulate Instagram itself opening another application.
            await external.goto(copied);
            await expect(external.locator(help)).toBeHidden();
            await expect(external.locator(home)).toHaveAttribute('data-route','install');
            await expect(external.locator(home+' '+mark)).toBeVisible();
            await external.locator(home).click();
            await expect(external.locator('#ktHomeInstallSteps')).toContainText(expected);
            await expect(external.locator('#ktHomeInstallRouteSteps')).toBeHidden();
            await expect(external.locator('#ktHomeInstallLink')).toBeHidden();
            await external.locator(help+' form button').click();
            await expect(external.locator(home)).toBeFocused();
            await external.reload();
            await expect(external.locator(home+' '+mark)).toBeHidden();
            await external.locator('[data-tavern-mode=practice]').click();
            await expect(external.locator(home)).toBeHidden();
            await expect(external.locator(help)).toBeHidden();
        } finally { await from.close(); await target.close(); }
    });
}

test.describe('Install prompt edge cases', () => {
    test.use({viewport:{width:390,height:740},userAgent:chromeAndroid,isMobile:true,hasTouch:true});
    for(const outcome of ['dismissed','rejected']) test(outcome+' native prompt can be retried through menu; no auto-prompt',async({page})=>{
        await page.goto(cleanHome);
        await page.evaluate(outcome=>{
            window.installCalls=0;
            const event = new Event('beforeinstallprompt',{cancelable:true});
            event.prompt=async()=>{window.installCalls++;if(outcome==='rejected')throw Error('unavailable');return {outcome};};
            window.dispatchEvent(event);
        },outcome);
        expect(await page.evaluate(()=>window.installCalls)).toBe(0);
        await page.locator(home).click();
        expect(await page.evaluate(()=>window.installCalls)).toBe(1);
        if(outcome==='dismissed'){
            await expect(page.locator(help)).toBeHidden();
            await page.locator(home).click();
        }
        await expect(page.locator(help)).toContainText('Chromeのアドレス欄の右にある「︙」');
        await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
        await expect(page.locator(help)).toBeHidden();
        await expect(page.locator(home)).toBeHidden();
        await page.locator('[data-tavern-mode=practice]').click();
    });
});

test.describe('Motion preferences and no install cue in the installed app',()=>{
    test.use({userAgent:safari,viewport:{width:320,height:568},hasTouch:true,isMobile:true});
    test('static guide, non-intercepting, once only; game remains available',async({page})=>{
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.goto(cleanHome);
        const light=page.locator(home+' '+mark);
        await expect(light).toHaveCSS('pointer-events','none');
        expect(await light.evaluate(el=>el.getAnimations().length)).toBe(0);
        expect(Number(await light.evaluate(el=>getComputedStyle(el).opacity))).toBeGreaterThan(0);
        await page.locator(home).click();
        await expect(light).toBeHidden();
        await page.keyboard.press('Escape');
        await expect(page.locator(help)).toBeHidden();
        await expect(page.locator(home)).toBeFocused();
    });
    test('standard display-mode:standalone hides CTA without relying on Apple-only property',async({page})=>{
        await page.addInitScript(()=>{
            const real=window.matchMedia.bind(window);
            window.matchMedia=q=>q==='(display-mode: standalone)'?Object.assign(new EventTarget(),{matches:true}):real(q);
        });
        await page.goto(cleanHome);
        await expect(page.locator(home)).toBeHidden();
        await expect(page.locator(help)).toBeHidden();
        await expect(page.locator('[data-tavern-mode=practice]')).toBeVisible();
    });
});

test.describe('Protected navigation and unrecognized Android browser',()=>{
    test.use({userAgent:chromeAndroid+' SamsungBrowser/24.0',viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    test('do not mislabel other browsers as Chrome; a deep-linked game page stays unchanged',async({page})=>{
        await page.goto(cleanHome+'?lang=en#practice');
        await expect(page.locator('[data-tavern-back]')).toBeVisible();
        await expect(page.locator(help)).toBeHidden();
        expect(new URL(page.url()).hash).toBe('#practice');
        await page.locator('[data-tavern-back]').click();
        await page.locator(home).click();
        await expect(page.locator(help)).toContainText('your browser’s menu');
        await expect(page.locator('#ktHomeInstallCopy')).toBeHidden();
        await expect(page.locator(help)).not.toContainText('Instagram');
    });
});

const installInvite = '.kt-home-install-invite';
const installSeenKey = 'tarot-kingdom-table:home-install-invite-v1';
const iPadDesktopUA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
const iPadMobileUA = 'Mozilla/5.0 (iPad; CPU OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';

for (const desktopMode of [false,true]) {
    test.describe('iPad Safari ' + (desktopMode ? 'desktop sites' : 'mobile sites'), () => {
        test.use({ userAgent:desktopMode ? iPadDesktopUA : iPadMobileUA, hasTouch:true });
        test.beforeEach(async ({page}) => {
            if (desktopMode) await page.addInitScript(() => {
                Object.defineProperty(navigator,'platform',{get:()=>'MacIntel'});
                Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});
            });
        });
        for (const lang of ['ja','en']) {
            test(`shows the exact three menu steps (${lang})`, async ({page}) => {
                await page.goto(path+'?lang='+lang);
                await page.locator('#ktHomeInstall').click();
                const dialog = page.locator('#ktHomeInstallHelp');
                const labels = lang === 'ja' ? ['「共有」','「ホーム画面に追加」','「追加」'] : ['Share','Add to Home Screen','Add'];
                await expect(dialog.locator('ol strong')).toHaveText(labels);
                await expect(dialog.locator('ol li').nth(1)).toContainText(lang==='ja' ? '「表示を増やす」' : '“View More”');
                await expect(dialog.locator('ol li').last()).toContainText(lang==='ja' ? '「ウェブアプリとして開く」' : '“Open as Web App”');
                await expect(dialog.locator('#ktHomeInstallAfter')).toBeVisible();
            });
        }

        test('reaches a player who stays on the home screen without playing; not again after Later', async ({page}) => {
            await page.setViewportSize({width:390,height:820});
            await page.clock.install();
            await page.goto(path);
            await expect(page.locator('#ktHomeInstall')).toBeVisible();
            await expect(page.locator(installInvite)).toHaveCount(0);
            await page.clock.runFor(8200);
            const offer = page.locator('#ktHomeInstallInviteHost '+installInvite);
            await expect(offer).toBeInViewport();
            const game = page.locator('[data-tavern-mode=online]');
            expect((await offer.boundingBox()).y+(await offer.boundingBox()).height).toBeLessThan((await game.boundingBox()).y);
            await offer.getByRole('button',{name:'あとで'}).click();
            await expect(offer).toHaveCount(0);
            await expect(page.locator('#ktHomeInstall')).toBeFocused();
            await page.reload();
            await page.clock.runFor(8300);
            await expect(offer).toHaveCount(0);
            await expect(page.locator('#ktHomeInstall')).toBeVisible();
            expect(await page.evaluate(key=>localStorage.getItem(key),installSeenKey)).toBe('1');
        });
    });
}

test.describe('one invitation across home and practice', () => {
    test.use({userAgent:iPadMobileUA,hasTouch:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
    test('first completed practice round offers install without disabling the next round',async ({page})=>{
        const fs = require('node:fs');
        await page.route(/\/ui\.js\?v=/, r => r.fulfill({contentType:'text/javascript',body:
            fs.readFileSync('public/js/kingdomTable/ui.js','utf8')+`
                window.preparePracticeFinish=()=>{
                    clearTimeout(timer);timer=0;clearCpuCardPause();cancelResultPresentation();Fx.cancelAll();
                    selected=new Set();rejectedSelection=null;match.played=0;match.over=false;match.lastResult=null;
                    const round=match.round, hand=Rules.buildDeck().find(c=>c.id==='wand-9');
                    Object.assign(round,{phase:'play',turn:ME,last:ME,drew:false,back:false,cut:false,lock:null,passed:[],
                        field:{kind:null,count:0,role:null,plays:[]}});
                    round.players[ME].hand=[hand];
                    seenEvents=round.events.length;render();
                };
            `}));
        await page.goto(path+'?fast#practice');
        await page.locator('input[name=ktSeats][value="3"]').check();
        await page.locator('#ktStart').click();
        await page.evaluate(()=>window.preparePracticeFinish());
        await expect(page.locator(installInvite)).toHaveCount(0);
        await page.locator('#ktHand [data-card="wand-9"]').click({position:{x:4,y:12}});
        await page.locator('#ktPlay').click();
        const actions = page.locator('#ktDialogActions');
        const invite = actions.locator(installInvite);
        await expect(invite).toBeInViewport();
        const next = actions.locator('.kt-button-main');
        await expect(next).toBeInViewport();
        await expect(next).toBeEnabled();
        await invite.getByRole('button',{name:'ホーム画面に追加'}).click();
        await expect(page.locator('#ktHomeInstallHelp')).toBeVisible();
        await expect(page.locator('#ktHomeInstallRouteSteps')).toContainText('「表示を増やす」');
        await page.locator('#ktHomeInstallHelp').getByRole('button',{name:'閉じる'}).click();
        await invite.getByRole('button',{name:'あとで'}).click();
        await expect(invite).toHaveCount(0);
        await expect(next).toBeFocused();
        await next.click();
        await expect(page.locator('#ktDialog')).toBeHidden();
        await page.clock.install();
        await page.goto(path);
        await page.clock.runFor(8500);
        await expect(page.locator(installInvite)).toHaveCount(0);
    });

    test('non-practice offers wait until a fresh match ending',async({page})=>{
        const fs = require('node:fs');
        await page.route(/\/ui\.js\?v=/, r => r.fulfill({contentType:'text/javascript',body:
            fs.readFileSync('public/js/kingdomTable/ui.js','utf8')+`
                window.showOnlineInstallProbe=(over,restored)=>{
                    if(!match) match=createMatch({players:3});
                    online.view={code:'INSTALL-QA'};
                    match.played=1;match.over=over;
                    restoredFinishedRound=restored?resultIdentity():null;
                    openDialog('結果',[],[['戻る',()=>{},true]]);
                    offerHomeInstallAfterPlay();
                };
            `}));
        await page.goto(path+'?fast#online');
        const offer = page.locator('#ktDialogActions '+installInvite);
        await page.evaluate(()=>window.showOnlineInstallProbe(false,false));
        await expect(offer).toHaveCount(0);
        await page.evaluate(()=>window.showOnlineInstallProbe(true,true));
        await expect(offer).toHaveCount(0);
        await page.evaluate(()=>window.showOnlineInstallProbe(true,false));
        await expect(offer).toBeVisible();
    });

    test('does not offer anything while open as an installed app',async({page})=>{
        await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
        await page.clock.install();
        await page.goto(path);
        await page.clock.runFor(8500);
        await expect(page.locator('#ktHomeInstall')).toBeHidden();
        await expect(page.locator(installInvite)).toHaveCount(0);
        expect(await page.evaluate(key=>localStorage.getItem(key),installSeenKey)).toBe(null);
    });

    test('never interrupts a player who leaves the home screen before the delay',async({page})=>{
        await page.clock.install();
        await page.goto(path);
        await page.locator('[data-tavern-mode=online]').click();
        await page.clock.runFor(8500);
        await expect(page.locator(installInvite)).toHaveCount(0);
        expect(await page.evaluate(key=>localStorage.getItem(key),installSeenKey)).toBe(null);
    });
});
