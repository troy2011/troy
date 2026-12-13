const { test, expect } = require('@playwright/test');

test('long press on a short phone opens a labeled card detail without selecting the card', async ({ page }) => {
  const Rules = await import('../public/js/kingdomTable/rules.js');
  const all = Rules.buildDeck();
  const get = id => all.find(card => card.id === id);
  const hands = [['major-11', 'major-13', 'coin-2'], ['cup-3', 'coin-3'], ['cup-4', 'coin-4']].map(ids => ids.map(get));
  const used = new Set(hands.flat().map(card => card.id));
  const round = Rules.createRound({ players: 3 });
  Object.assign(round, {
    players: hands.map(hand => ({ hand, grave: [], exiled: [] })),
    deck: all.filter(card => !used.has(card.id)), aside: [], events: [],
    field: { kind: null, count: 0, role: null, plays: [] },
    phase: 'play', turn: 0, dealer: 0, last: 0, openingWin: null, winner: null
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 320, height: 560 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/me', route => route.fulfill({ json: { user: null } }));
  await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `export * from '/js/kingdomTable/rules.js?fixture=tcg-inspector'; export function createRound() { return ${JSON.stringify(round)}; }`
  }));
  await page.goto('/tarot-kingdom-table.html?fast=1');
  await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check();
  await page.locator('#ktStart').click();

  const card = page.locator('#ktHand [data-card="major-11"]');
  const cut = page.locator('#ktHand [data-card="major-13"]');
  const dialog = page.locator('#ktHandInspector');
  await expect(card).toBeEnabled();
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 12, box.y + box.height / 2);
  await page.mouse.down();
  await expect(dialog).toBeVisible();
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await expect(page.locator('#ktInspectTitle')).toContainText('正義');
  await expect(page.locator('#ktInspectArt img')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#ktInspectDetails dt').first()).toBeVisible();
  await expect(page.locator('#ktInspectDetails dd').first()).toBeVisible();
  await expect(page.locator('#ktInspectDetails .kt-inspect-flavor')).not.toBeEmpty();
  await expect(page.locator('#ktInspectClose')).toBeInViewport({ ratio: 1 });
  await expect(card).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#ktInspectDetails').evaluate(node => node.scrollBy(0, 100));
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(card).toBeFocused();

  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await cut.press('Shift+Enter');
  await expect(page.locator('#ktInspectTitle')).toContainText('死神');
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#ktInspectClose').click();
  await expect(cut).toBeFocused();
  expect(errors).toEqual([]);
});
