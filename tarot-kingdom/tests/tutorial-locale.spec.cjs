const { expect, test } = require('@playwright/test');

test.use({ locale: 'en-US', viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

test('English tutorial picker and live lesson keep the language across navigation', async ({ page }) => {
    await page.goto('/tarot-kingdom-tutorial.html?lang=en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('Tutorial — Tarot Kingdom');
    const plaque = page.getByRole('heading', { name: 'Tutorial', exact: true });
    await expect(plaque).toBeVisible();
    expect((await plaque.boundingBox()).width).toBeGreaterThan(120);
    await expect(page.locator('#ttChapters button')).toHaveCount(5);
    await expect(page.locator('#ttChapters button').first()).toContainText('Playing the basics');
    await expect(page.locator('#ttChapters')).not.toContainText(/[\u3040-\u30ff\u3400-\u9fff]/u);
    await page.locator('.tt-lessons summary').click();
    await page.getByRole('button', { name: /Chapter 1/ }).click();
    await expect(page).toHaveURL(/tutorial=1&lang=en$/);
    await expect(page.locator('#ktDialogTitle')).toHaveText('Chapter 1: Playing the basics');
    await page.locator('#ktDialogBody summary').click();
    await expect(page.locator('#ktDialogBody')).toContainText('Six of Wands');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.locator('#ktTutorialProgress')).toContainText('Ch. 1 · Basics');
    await expect(page.locator('#ktTutorialText')).toHaveText('Tap the glowing card');
    await page.locator('#ktTutorialDetail').click();
    await expect(page.locator('#ktTutorialDetailText')).toContainText('Nine of Cups');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
