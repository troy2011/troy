const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.use({ hasTouch: true, reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.KT_BROWSER_EXECUTABLE } });

test.beforeEach(async ({ page }) => {
    await page.route('**/api/**', route => route.fulfill({ json: { user: null } }));
});

for (const [width, lang, name] of [[320, 'ja', '対戦設定'], [390, 'en', 'Match settings']]) {
    test(`battle helm opens and closes settings at ${width}px (${lang})`, async ({ page }) => {
        await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
        await require('./helpers/returningPlayer.cjs')(page);
        await page.goto('/tarot-kingdom-table.html?lang=' + lang);
        await page.locator('[data-tavern-mode=practice]').click();
        await page.locator('#ktStart').click();
        const settings = page.getByRole('button', { name, exact: true });
        await expect(settings.locator('svg[aria-hidden="true"]')).toBeVisible();
        await expect(settings).toHaveAttribute('aria-controls', 'ktSettingsDialog');
        const { x, y, width: hitWidth, height: hitHeight } = await settings.boundingBox();
        expect(hitWidth).toBeGreaterThanOrEqual(44);
        expect(hitHeight).toBeGreaterThanOrEqual(44);
        expect((await page.locator('.kt-bar').boundingBox()).height).toBe(30);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        if (process.env.KT_HELM_SHOTS) await page.screenshot({ path: path.join(process.env.KT_HELM_SHOTS, 'battle-helm-' + width + '.png') });
        // Also tap below the painted wheel, inside the larger touch area.
        await page.touchscreen.tap(x + hitWidth / 2, y + hitHeight - 3);
        const dialog = page.locator('#ktSettingsDialog');
        await expect(dialog).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(settings).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(dialog).toBeVisible();
    });
}

test('the main tutorial keeps its chapter controls and the battle helm', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/tarot-kingdom-tutorial.html?lang=ja');
    await page.locator('.tt-lessons summary').tap();
    await page.locator('#ttChapters button').first().tap();
    await expect(page).toHaveURL(/tutorial=1/);
    await page.getByRole('button', { name: '始める', exact: true }).tap();
    await expect(page.locator('#ktTutorialProgress')).toBeVisible();
    await expect(page.locator('#ktTutorialRestart')).toBeInViewport();
    const helm = page.getByRole('button', { name: '対戦設定', exact: true });
    await expect(helm).toBeInViewport();
    if (process.env.KT_HELM_SHOTS) await page.screenshot({ path: path.join(process.env.KT_HELM_SHOTS, 'tutorial-helm-320.png') });
    await helm.tap();
    const dialog = page.locator('#ktSettingsDialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.locator('#ktTutorialExit').tap();
    await expect(page).toHaveURL(/tarot-kingdom-tutorial\.html/);
    await expect(page.locator('.tt-lessons summary')).toBeVisible();
    if (!await page.locator('.tt-lessons').evaluate(d => d.open)) await page.locator('.tt-lessons summary').tap();
    await expect(page.locator('#ttChapters button').first()).toBeVisible();
});
