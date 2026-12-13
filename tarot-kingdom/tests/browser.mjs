// Local QA only. Sites injects authenticated headers in production; never add an impersonation route.
// Browser plugin not available. Use the project's Playwright for reproducible multi-browser checks.
import { chromium, expect } from '@playwright/test';
import { chooseAvatar } from './helpers/initialAvatar.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
const base = process.env.TEST_URL || 'http://127.0.0.1:44316';
assert.ok(new URL(base).hostname === '127.0.0.1', 'identity fixtures must stay local');
const evidence = process.env.TEST_EVIDENCE || `${process.env.TEMP}/kingdom-online-qa`;
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || undefined,
  args: ['--disable-dev-shm-usage', '--disable-gpu', '--no-zygote', '--disable-back-forward-cache'] });
const errors = [];
try {
  for (const seats of [3, 4]) {
    const clients = [];
    for (let index = 0; index < seats; index++) {
      const context = await browser.newContext({ locale:'ja-JP', viewport: { width: index ? 390 : 1280, height: index ? 844 : 900 },
        reducedMotion: 'reduce', extraHTTPHeaders: { 'oai-authenticated-user-id': `browser-${Date.now()}-${seats}-${index}`, 'oai-authenticated-user-email': 'fixture@example.test' } });
      await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      await context.addInitScript(() => localStorage.setItem('tarot-kingdom-table:first-voyage-intro', '1'));
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/tarot-kingdom-table.html');
      await page.locator('#ktAccount').filter({ hasText: 'あなたのレート' }).waitFor({state:'attached'});
      await chooseAvatar(page);
      await page.locator('[data-tavern-mode=online]').click();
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
    await expect(host.locator('#ktRoomMembers .nv-seat-occupied')).toHaveCount(seats);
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
      const onlineModule = await client.page.evaluate(() => performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/js/kingdomTable/online.js')?.name);
      assert.ok(onlineModule && new URL(onlineModule).origin === base);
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
      await Promise.race([oldResponseReady, new Promise((_,reject) => {
        setTimeout(() => reject(Error('room poll did not arrive')),15000).unref();
      })]);
      const action = chooseAction(view.match.round, 0);
      const currentRevision = () => client.page.evaluate(async src => (await import(src)).online.view.revision, onlineModule);
      const submitted = client.page.waitForResponse(r => r.request().method()==='POST' && r.url().endsWith('/action'));
      if (action.type === 'play') {
        for (const id of action.ids) await client.page.locator(`#ktHand [data-card="${id}"]`).click();
        await client.page.locator('#ktPlay').click();
      } else if (action.type === 'pass') await client.page.locator('#ktPass').click();
      else assert.fail('expected a playable opening hand, got '+action.type);
      // A poll captured before the move must not overwrite its newer response.
      const reply = await submitted;
      assert.ok(reply.ok(), 'opening action '+reply.status());
      const nextRevision = (await reply.json()).revision;
      assert.ok(nextRevision > view.revision);
      await expect.poll(currentRevision).toBe(nextRevision);
      const resumed = client.page.waitForResponse(r => r.request().method()==='GET' && r.url().endsWith('/rooms/'+code));
      releaseOld();
      await oldResponseDelivered;
      assert.equal((await (await resumed).json()).revision, view.revision);
      await client.page.unroute(`**/api/rooms/${code}`);
      assert.equal(await currentRevision(), nextRevision);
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
    const result = await api(clients[0], `/rooms/${code}`);
    assert.equal(result.status, 'finished');
    const {chips} = result.match;
    const place = 1 + chips.filter(n => n > chips[0]).length;
    const tied = place === 1 && chips.filter(n => n === chips[0]).length > 1;
    // The loop uses API actions, so first observe the host's real final poll, then the result beat.
    await host.bringToFront();
    await expect.poll(() => host.evaluate(async () => {
      const src = performance.getEntriesByType('resource').find(e => new URL(e.name).pathname === '/js/kingdomTable/online.js').name;
      return (await import(src)).online.view.revision;
    }), {timeout:15000}).toBe(result.revision);
    await expect(host.locator('#ktDialogTitle')).toHaveText(tied ? '同率1位' : place <= 2 ? '勝利' : '敗北', {timeout:12000});
    await expect(host.locator('.kt-score-final li .kt-chip')).toHaveText([...chips].sort((a,b) => b-a).map(String));
    await host.screenshot({ path: `${evidence}/result-${seats}.png`, fullPage: true });
    console.log(`${seats}-player match: UI join/start/reload, ${steps} server actions, rating once, mobile fits`);
    for (const client of clients) await client.context.close();
  }
  assert.deepEqual(errors, []); console.log(`Browser checks passed; evidence: ${evidence}`);
} finally { await browser.close(); }
