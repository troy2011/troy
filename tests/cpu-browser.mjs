import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
const base = process.env.TEST_URL || 'http://127.0.0.1:44316';
assert.equal(new URL(base).hostname, '127.0.0.1', 'identity fixtures must stay local');
const evidence = process.env.TEST_EVIDENCE || `${process.env.TEMP}/kingdom-cpu-qa`;
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch();
const errors = [];
try {
  for (const seats of [3, 4]) {
    const context = await browser.newContext({ viewport: { width: seats === 3 ? 320 : 390, height: 844 }, reducedMotion: 'reduce',
      extraHTTPHeaders: { 'oai-authenticated-user-id': `cpu-browser-${Date.now()}-${seats}`, 'oai-authenticated-user-email': 'cpu-fixture@example.test' } });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    let creations = 0;
    page.on('request', request => { if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/rooms') creations++; });
    if (seats === 3) {
      await page.goto(base + '/tarot-kingdom-table.html');
      await page.locator('#ktAccount').filter({ hasText: 'あなたのレート' }).waitFor();
      await page.locator('input[name=ktSeats][value="3"]').check();
      await page.screenshot({ path: `${evidence}/cpu-entry-320.png`, fullPage: true });
      await page.locator('#ktRatedCpu').click();
    } else {
      // Same return URL as the native sign-in continuation.
      await page.goto(base + '/tarot-kingdom-table.html?mode=cpu&seats=4');
    }
    await page.locator('#ktTable').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#ktMe .kt-player-rating').textContent(), 'レート1000');
    const code = new URL(page.url()).searchParams.get('room');
    const get = async path => { const r = await context.request.get(base + '/api' + path); assert.ok(r.ok()); return r.json(); };
    let view = await get(`/rooms/${code}`);
    assert.equal(view.seats, seats);
    assert.equal(view.members.filter(member => member.cpu).length, seats - 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: `${evidence}/cpu-playing-${seats}.png`, fullPage: true });
    await page.reload(); await page.locator('#ktTable').waitFor({ state: 'visible' });
    assert.equal(new URL(page.url()).searchParams.get('room'), code);
    assert.equal(creations, 1, 'reload must resume instead of creating another match');
    let steps = 0, decisions = 0;
    while (steps++ < 3000) {
      view = await get(`/rooms/${code}`);
      if (view.status === 'finished') break;
      const round = view.match.round;
      if (round.phase === 'over' || round.turn === 0) {
        const operation = round.phase === 'over' ? 'next' : 'action';
        const body = { revision: view.revision, actionId: crypto.randomUUID() };
        if (operation === 'action') body.action = chooseAction(round, 0);
        const r = await context.request.post(`${base}/api/rooms/${code}/${operation}`, { headers: { Origin: base }, data: body });
        assert.ok(r.ok() || r.status() === 409, `${r.status()} ${await r.text()}`);
        decisions++;
      } else await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(steps < 3000, 'CPU match must finish');
    const profile = await get('/me');
    assert.equal(profile.user.games, 1);
    assert.equal(profile.user.rating, view.match.ratingResult.rating);
    await page.locator('#ktDialog').filter({ hasText: `レート 1000 → ${profile.user.rating}` }).waitFor({ state: 'visible' });
    assert.equal(await page.locator('#ktMe .kt-player-rating').textContent(), `レート${profile.user.rating}`);
    await page.screenshot({ path: `${evidence}/cpu-result-${seats}.png`, fullPage: true });
    await page.getByRole('button', { name: 'ロビーへ戻る', exact: true }).click();
    await page.locator('#ktAccount').filter({ hasText: `あなたのレート ${profile.user.rating} · 1戦` }).waitFor();
    await page.reload();
    await page.locator('#ktAccount').filter({ hasText: `あなたのレート ${profile.user.rating} · 1戦` }).waitFor();
    console.log(`${seats}-seat CPU: ${decisions} human decisions, real CPU ticks, reload resumes, rating ${profile.user.rating} persisted once`);
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log(`CPU browser checks passed: ${evidence}`);
} finally { await browser.close(); }
