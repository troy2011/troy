// Local QA only. Sites injects authenticated headers in production; never add an impersonation route.
// Browser plugin not available. Use the project's Playwright for reproducible multi-browser checks.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
const base = process.env.TEST_URL || 'http://127.0.0.1:44316';
assert.ok(new URL(base).hostname === '127.0.0.1', 'identity fixtures must stay local');
const evidence = process.env.TEST_EVIDENCE || `${process.env.TEMP}/kingdom-online-qa`;
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch();
const errors = [];
try {
  for (const seats of [3, 4]) {
    const clients = [];
    for (let index = 0; index < seats; index++) {
      const context = await browser.newContext({ viewport: { width: index ? 390 : 1280, height: index ? 844 : 900 },
        reducedMotion: 'reduce', extraHTTPHeaders: { 'oai-authenticated-user-id': `browser-${Date.now()}-${seats}-${index}`, 'oai-authenticated-user-email': 'fixture@example.test' } });
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/tarot-kingdom-table.html');
      await page.locator('#ktAccount').filter({ hasText: 'あなたのレート' }).waitFor();
      await page.locator('#ktNickname').fill(`船員${index}`);
      clients.push({ context, page });
    }
    const host = clients[0].page;
    await host.locator(`input[name=ktSeats][value="${seats}"]`).check();
    await host.locator('#ktCreateRoom').click();
    await host.locator('#ktLobby').waitFor({ state: 'visible' });
    const code = await host.locator('#ktRoomCode').textContent();
    for (const { page } of clients.slice(1)) {
      await page.locator('#ktJoinCode').fill(code); await page.locator('#ktJoinRoom').click();
      await page.locator('#ktLobby').waitFor({ state: 'visible' });
    }
    await host.locator('#ktRoomMembers li').nth(seats - 1).waitFor();
    await host.locator('#ktRoomStart').click();
    for (const { page } of clients) {
      await page.locator('#ktTable').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#ktHand .kt-card').count(), 8);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await clients[1].page.screenshot({ path: `${evidence}/mobile-${seats}.png`, fullPage: true });
    await host.screenshot({ path: `${evidence}/desktop-${seats}.png`, fullPage: true });
    // Reload a member and resume the same room from its URL/account.
    await clients[1].page.reload(); await clients[1].page.locator('#ktTable').waitFor({ state: 'visible' });
    const api = async (client, path, body) => {
      const response = await client.context.request.fetch(base + '/api' + path, body ? { method: 'POST', headers: { Origin: base }, data: body } : {});
      const value = await response.json();
      if (!response.ok()) throw new Error(`${response.status()} ${value.error}`);
      return value;
    };
    // First human action through the actual card controls; remaining actions use the same authenticated API.
    let moved = false;
    for (let index = 0; index < seats; index++) {
      const client = clients[index], view = await api(client, `/rooms/${code}`);
      if (view.match.round.turn !== 0) continue;
      let releaseOld, gotOld, deliveredOld;
      const oldResponseReady = new Promise(resolve => { gotOld = resolve; });
      const releaseOldResponse = new Promise(resolve => { releaseOld = resolve; });
      const oldResponseDelivered = new Promise(resolve => { deliveredOld = resolve; });
      let delayed = false;
      await client.page.route(`**/api/rooms/${code}`, async route => {
        if (delayed) return route.continue();
        delayed = true;
        const response = await route.fetch();
        gotOld(); await releaseOldResponse;
        await route.fulfill({ response });
        deliveredOld();
      });
      await oldResponseReady;
      const action = chooseAction(view.match.round, 0);
      if (action.type === 'play') {
        for (const id of action.ids) await client.page.locator(`#ktHand [data-card="${id}"]`).click();
        await client.page.locator('#ktPlay').click();
      } else if (action.type === 'pass') await client.page.locator('#ktPass').click();
      else await api(client, `/rooms/${code}/action`, { revision: view.revision, actionId: crypto.randomUUID(), action });
      // A poll captured before the move must not overwrite its newer response.
      if (['play', 'pass'].includes(action.type)) {
        await client.page.waitForFunction(async revision => (await import('/js/kingdomTable/online.js?v=sites-avatar-prices-v30')).online.view.revision > revision, view.revision);
      }
      releaseOld();
      await oldResponseDelivered;
      await client.page.unroute(`**/api/rooms/${code}`);
      if (['play', 'pass'].includes(action.type)) {
        assert.ok(await client.page.evaluate(async () => (await import('/js/kingdomTable/online.js?v=sites-avatar-prices-v30')).online.view.revision) > view.revision);
      }
      moved = true; break;
    }
    assert.ok(moved);
    let steps = 0;
    while (steps++ < 3000) {
      const views = await Promise.all(clients.map(client => api(client, `/rooms/${code}`)));
      const ownerView = views[0];
      if (ownerView.status === 'finished') break;
      const index = views.findIndex(view => view.match.round.turn === 0);
      const view = views[index], client = clients[index];
      const operation = view.match.round.phase === 'over' ? 'next' : 'action';
      const body = { revision: view.revision, actionId: crypto.randomUUID() };
      if (operation === 'action') body.action = chooseAction(view.match.round, 0);
      try { await api(client, `/rooms/${code}/${operation}`, body); }
      catch (error) { if (!error.message.startsWith('409')) throw error; }
    }
    assert.ok(steps < 3000);
    for (const client of clients) {
      const profile = await api(client, '/me'); assert.equal(profile.user.games, 1);
    }
    await host.locator('#ktDialogTitle').filter({ hasText: '勝ち' }).waitFor();
    await host.screenshot({ path: `${evidence}/result-${seats}.png`, fullPage: true });
    console.log(`${seats}-player match: UI join/start/reload, ${steps} server actions, rating once, mobile fits`);
    for (const client of clients) await client.context.close();
  }
  assert.deepEqual(errors, []); console.log(`Browser checks passed; evidence: ${evidence}`);
} finally { await browser.close(); }
