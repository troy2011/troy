const { test, expect } = require('@playwright/test');

for (const [width, height] of [[320, 667], [375, 667], [1280, 940]]) {
    test(`Japanese menu hit areas follow the painted signs at ${width}×${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto('/tarot-kingdom-table.html');
        const art = page.locator('.kt-tavern-title-art');
        await expect(art).toBeVisible();
        await expect(page.locator('.kt-title-en')).toBeHidden();
        expect(await page.evaluate(() =>
            document.querySelector('.kt-tavern-title-art').getBoundingClientRect().height ===
            document.querySelector('.kt-tavern-cover').getBoundingClientRect().height)).toBe(true);
        // Points near the upper edge of each painted plaque in the 500 × 950 source.
        for (const [x, y, selector] of [
            [250, 535, '[data-tavern-mode=online]'], [250, 670, '[data-tavern-mode=rated]'],
            [250, 754, '[data-tavern-mode=practice]'], [145, 850, '.kt-tavern-nav-pair a'],
            [362, 850, '#ktTavernSettings'],
        ]) {
            const nav = page.locator(selector);
            await nav.scrollIntoViewIfNeeded();
            const box = await art.boundingBox();
            const point = { x: box.x + x * box.width / 500, y: box.y + y * box.height / 950 };
            expect(await page.evaluate(({ point, selector }) => !!document.elementFromPoint(point.x, point.y)?.closest(selector), { point, selector })).toBe(true);
        }
        const box = await art.boundingBox();
        await page.mouse.click(box.x + 362 * box.width / 500, box.y + 850 * box.height / 950);
        await expect(page.locator('#ktSettingsDialog')).toBeVisible();
        await page.getByRole('combobox', { name: '言語' }).selectOption('en');
        await expect(page.locator('.kt-title-en')).toBeVisible();
        await expect(art).toBeHidden();
    });
}
