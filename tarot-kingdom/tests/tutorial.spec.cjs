const { test, expect } = require('@playwright/test');
const fs = require('node:fs'), path = require('node:path');
test.use({ deviceScaleFactor:3,isMobile:true,hasTouch:true });

async function fitTable(page) {
    const layout = await page.evaluate(() => {
        const actions = [...document.querySelectorAll('#ktActions button:not([hidden])')];
        return { width: innerWidth, height: visualViewport.height, scrollWidth: document.documentElement.scrollWidth,
            scrollHeight: document.scrollingElement.scrollHeight, buttons: actions.map(button => {
                const r=button.getBoundingClientRect();
                return { bottom:r.bottom, reachable:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) };
            }) };
    });
    expect(layout.buttons.length).toBeGreaterThanOrEqual(2);
    await expect(page.locator('#ktActions button[hidden]:enabled')).toHaveCount(0);
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.width);
    expect(layout.scrollHeight).toBeLessThanOrEqual(layout.height+1);
    for (const button of layout.buttons) {
        expect(button.bottom).toBeLessThanOrEqual(layout.height);
        expect(button.reachable).toBe(true);
    }
}

// Drive the page only through what a player sees: the lit cards, the lit button and "次へ".
async function playThrough(page, { width, shots }) {
    const titles = [];
    for (let i = 0; i < 300; i += 1) {
        const dialog = page.locator('#ktDialog');
        if (await dialog.isVisible()) {
            const title = await page.locator('#ktDialogTitle').textContent();
            if (!titles.includes(title)) titles.push(title);
            if (title === 'チュートリアル完了') return titles;
            await dialog.locator('.kt-button-main').click();
            continue;
        }
        if (await page.locator('#ktTutorialNext').isVisible()) {
            await fitTable(page);
            await expect(page.locator('#ktTutorialNext')).toHaveClass(/is-tutorial-target/);
            expect((await page.locator('#ktTutorialText').textContent()).length).toBeLessThanOrEqual(22);
            await page.locator('#ktTutorialNext').click(); continue;
        }
        const targets = page.locator('#ktHand .kt-card.is-tutorial-target');
        if (await targets.count()) {
            const step = await page.locator('body').getAttribute('data-tt-step');
            const capture = shots && ['0:0','3:0','4:0'].includes(step);
            if (capture) await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#ktTable img')].map(im=>im.decode().catch(()=>{})));});
            expect((await page.locator('#ktTutorialText').textContent()).length).toBeLessThanOrEqual(22);
            if (capture) await page.screenshot({ path: path.join(shots, `tutorial-${width}-${(await page.locator('body').getAttribute('data-tt-step')).replace(/:/g, '-')}.png`) });
            await fitTable(page);
            for (const id of await targets.evaluateAll(nodes => nodes.map(n => n.dataset.card)))
                await page.locator(`#ktHand [data-card="${id}"]`).click({position:{x:9,y:18}});
            await expect(page.locator('#ktPlay')).toHaveClass(/is-tutorial-target/);
            await expect(page.locator('#ktTutorialText')).toHaveText('「' + await page.locator('#ktPlay').textContent() + '」をタップ');
            if (capture && step === '4:0') await page.screenshot({path:path.join(shots, 'tutorial-390-call-ready.png'),animations:'disabled'});
            await fitTable(page);
            await page.locator('#ktPlay').click();
            continue;
        }
        if (await page.locator('#ktPass.is-tutorial-target').count()) { await page.locator('#ktPass').click(); continue; }
        await page.clock.runFor(1000);
    }
    throw new Error('tutorial did not finish');
}

for (const width of [320, 390, 430]) for (const reducedMotion of ['no-preference', 'reduce']) {
    test(`tutorial plays to the end at ${width}px (${reducedMotion})`, async ({ page }) => {
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
        await page.clock.install();
        await page.setViewportSize({ width, height: width===390 && process.env.KT_SHOTS ? 700 : 565 });
        await page.emulateMedia({ reducedMotion });
        await page.goto('/tarot-kingdom-tutorial.html');
        await expect(page.locator('#ttChapters button')).toHaveCount(5);
        const apis=[];
        page.on('request', request=>{if(new URL(request.url()).pathname.startsWith('/api/')) apis.push(request.url());});
        await page.locator('.tt-lessons summary').click();
    await page.locator('#ttChapters button').first().click();
        await expect(page.locator('#ktTable')).toBeVisible();
        await expect(page.locator('#ttTable')).toHaveCount(0);
        const shots = width === 390 ? process.env.KT_SHOTS : null;
        if (shots) fs.mkdirSync(shots, { recursive: true });
        const titles = await playThrough(page, { width, shots: reducedMotion === 'reduce' ? null : shots });
        expect(titles).toEqual(['第1章 基本の出し方', '第1章 クリア', '第2章 数字の効果', '第2章 クリア', '第3章 大札', '第3章 クリア',
            '第4章 5枚役', '第4章 クリア', '第5章 中央の札を奪って上がる', 'チュートリアル完了']);
        const score = page.locator('#ktDialogBody details');
        await expect(score).not.toHaveAttribute('open');
        await score.locator('summary').click();
        await expect(score).toHaveAttribute('open');
        await expect(page.locator('#ktDialogBody')).toContainText('5Đ');
        const breakdown = page.locator('#ktDialogBody .kt-han-breakdown');
        for (const entry of ['フルハウス 1Đ', 'スリーカード 1Đ', '切札 1Đ', '上がり 1Đ']) {
            await expect(breakdown).toContainText(entry);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(apis).toEqual([]);
        expect(await page.evaluate(()=>localStorage.getItem('tarot-kingdom-table:practice-role-records:v1'))).toBeNull();
        expect(errors).toEqual([]);
    });
}

test('a wrong card or button is stopped and the step is shown again', async ({ page }) => {
    await page.clock.install();
    await page.setViewportSize({ width: 390, height: 760 });
    await page.goto('/tarot-kingdom-tutorial.html?chapter=1');
    await page.locator('#ktDialog .kt-button-main').click();
    await expect(page.locator('#ktHand [data-card="cup-9"]')).toHaveClass(/is-tutorial-target/);
    await page.locator('#ktHand [data-card="coin-9"]').click({position:{x:9,y:18}});
    await expect(page.locator('#ktTutorialText')).toHaveText("光る札だけ選ぶ");
    await expect(page.locator('#ktHand [data-card="coin-9"]')).not.toHaveClass(/is-selected/);
    await expect(page.locator('#ktPass')).toBeDisabled();
    await expect(page.locator('#ktFieldCards [data-card="wand-6"]')).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-tt-step', '0:0');
    await page.locator('#ktHand [data-card="cup-9"]').click({position:{x:9,y:18}});
    await page.locator('#ktPlay').click();
    await expect(page.locator('#ktFieldCards [data-card="cup-9"]')).toBeVisible();
});

test('reduced motion stops the pulsing guide', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/tarot-kingdom-tutorial.html?chapter=1');
    await page.locator('#ktDialog .kt-button-main').click();
    const target = page.locator('#ktHand .kt-card.is-tutorial-target').first();
    expect(await target.evaluate(node => getComputedStyle(node, '::after').animationName)).toBe('none');
    expect(await page.locator('#ktTutorialCoach').evaluate(node => parseFloat(getComputedStyle(node).animationDuration))).toBeLessThanOrEqual(0.12);
});

test('the table setup links to the tutorial', async ({ page }) => {
    await page.goto('/tarot-kingdom-table.html');
    await expect(page.locator('#ktTutorial')).toHaveAttribute('href', 'tarot-kingdom-tutorial.html');
});

test('restart keeps the chapter and browser back returns to the picker', async ({page})=>{
    await page.goto('/tarot-kingdom-tutorial.html');
    await page.locator('.tt-lessons summary').click();
    await page.locator('#ttChapters button').first().click();
    await expect(page).toHaveURL(/tutorial=1$/);
    await page.locator('#ktDialog .kt-button-main').click();
    await page.locator('#ktHand [data-card="cup-9"]').click({position:{x:9,y:18}});
    await page.locator('#ktPlay').click();
    await expect(page.locator('body')).not.toHaveAttribute('data-tt-step','0:0');
    await page.locator('#ktTutorialRestart').click();
    await expect(page.locator('#ktDialogTitle')).toContainText('第1章');
    await expect(page.locator('body')).toHaveAttribute('data-tt-step','0:0');
    await page.goBack();
    await expect(page.locator('#ttChapters button')).toHaveCount(5);
});

test('short prompt stays on the board and original explanations are opt-in', async ({page})=>{
    await page.goto('/tarot-kingdom-table.html?tutorial=1');
    const intro = page.locator('#ktDialogBody details');
    await expect(intro).not.toHaveAttribute('open');
    await page.locator('#ktDialogActions .kt-button-main').click();
    await expect(page.locator('#ktTutorialText')).toHaveText('光る札をタップ');
    await page.locator('#ktTutorialDetail').click();
    await expect(page.locator('#ktTutorialDetailDialog')).toBeVisible();
    await expect(page.locator('#ktTutorialDetailText')).toContainText('ワンドの6');
    await page.locator('#ktTutorialDetailDialog button').click();
    await expect(page.locator('#ktTutorialText')).toHaveText('光る札をタップ');
    await page.locator('#ktHand [data-card="cup-9"]').click({position:{x:9,y:18}});
    await expect(page.locator('#ktTutorialText')).toHaveText('「出す」をタップ');
    await page.locator('#ktPlay').click();
    await expect(page.locator('#ktTutorialText')).toHaveText('6に9で返せた！');
    await expect(page.locator('#ktTutorialNext')).toHaveClass(/is-tutorial-target/);
});


test('a lesson entry cannot resume a live or rated room or send profile requests', async ({ page }) => {
    const requests=[];
    page.on('request', request=>{
        const u=new URL(request.url());
        if(u.pathname.startsWith('/api/') || u.pathname.startsWith('/auth/')) requests.push(u.pathname);
    });
    await page.goto('/tarot-kingdom-table.html?tutorial=1&room=RSM234&mode=cpu&seats=4');
    await expect(page.locator('#ktTutorialHeader')).toBeVisible();
    await expect(page.locator('#ktDialog')).toBeVisible();
    await expect(page.locator('#ktOnlinePlayStatus')).toBeHidden();
    await expect(page.locator('#ktExitCpu')).toBeHidden();
    await expect(page.locator('#ktMe .kt-player-rating')).toHaveCount(0);
    await page.locator('#ktDialog .kt-button-main').click();
    await expect(page.locator('#ktHand .is-tutorial-target')).toHaveCount(1);
    expect(requests).toEqual([]);
});


test('the real tabletop remains one screen with the lesson coach', async ({ page }) => {
    await page.setViewportSize({ width:320, height:568 });
    await page.emulateMedia({ reducedMotion:'reduce' });
    await page.goto('/tarot-kingdom-table.html?tutorial=1');
    await page.locator('#ktDialogActions .kt-button-main').click();
    await expect(page.locator('#ktSelection')).toHaveAttribute('aria-hidden','true');
    await expect(page.locator('#ktTutorialText')).toBeVisible();
    await fitTable(page);
    expect(Math.round((await page.locator('.kt-bar').boundingBox()).height)).toBe(30);
    expect(Math.round((await page.locator('.kt-message-wrap').boundingBox()).height)).toBe(40);
    if(process.env.KT_FINAL_LESSON_SHOT){
        await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled([...document.images].filter(n=>n.getClientRects().length).map(n=>n.decode()));});
        await page.screenshot({path:process.env.KT_FINAL_LESSON_SHOT,animations:'disabled'});
    }
});
