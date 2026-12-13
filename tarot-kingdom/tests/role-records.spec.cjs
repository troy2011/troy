const { test, expect } = require('@playwright/test');

test('role records are easy to find and separate account results from practice', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 580 });
    await page.route('**/api/role-records', route => route.fulfill({ json: { counts: { elemental: 2, highElemental: 1 } } }));
    await page.addInitScript(() => localStorage.setItem('tarot-kingdom-table:practice-role-records:v1', '{"elemental":4}'));
    await page.goto('/tarot-kingdom-table.html');
    await page.locator('#ktTavernSettings').click();
    await page.getByRole('button', {name: '役の記録'}).click();
    const dialog = page.getByRole('dialog', {name: '役の記録'});
    await expect(dialog.getByText('合計 3回')).toBeVisible();
    await expect(dialog.getByRole('row', {name: 'フォーカード 2回', exact: true})).toBeVisible();
    await dialog.getByRole('button', {name: '練習'}).click();
    await expect(dialog.getByText('合計 4回')).toBeVisible();
    await expect(dialog.getByRole('row', {name: 'フォーカード 4回', exact: true})).toBeVisible();
    await expect(dialog.getByRole('row', {name: 'フラッシュ 0回', exact: true})).toBeVisible();
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', {name: '役の記録'})).toBeFocused();
});

test('a guest can see practice counts without starting sign-in', async ({ page }) => {
    await page.route('**/api/role-records', route => route.fulfill({ status: 401, json: {} }));
    await page.goto('/tarot-kingdom-table.html');
    await page.locator('#ktTavernSettings').click();
    await page.getByRole('button', {name: '役の記録'}).click();
    const dialog = page.getByRole('dialog', {name: '役の記録'});
    // In guest mode a failed read offers retry, never a link out to sign-in.
    await expect(dialog.getByRole('status')).toContainText('「対戦」を押して再読み込み');
    await expect(dialog.getByRole('link', {name: 'ログイン'})).toBeHidden();
    await expect(dialog.getByRole('table')).toBeHidden();
    await dialog.getByRole('button', {name: '練習'}).click();
    await expect(dialog.getByText('合計 0回')).toBeVisible();

    // Retain the original signed-only host branch as a separate local fixture.
    await page.route('**/tarot-kingdom-table.html', async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace('data-kt-guest-mode="on"', '');
        await route.fulfill({response, body});
    });
    await page.goto('/tarot-kingdom-table.html');
    await page.locator('#ktTavernSettings').click();
    await page.getByRole('button', {name:'役の記録'}).click();
    await expect(dialog.getByRole('link', {name: 'ログイン'})).toBeVisible();
    await expect(dialog.getByRole('table')).toBeHidden();
    await dialog.getByRole('button', {name: '練習'}).click();
    await expect(dialog.getByText('合計 0回')).toBeVisible();
    await expect(dialog.getByRole('link', {name: 'ログイン'})).toBeHidden();
});
