import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { handleTroyBridge, readTarotIdentity, readTroyBridgeConfig } from '../server/troy-auth.mjs';

const site = 'https://tarot.example.test', troy = 'https://troy.example.test';
const env = {TROY_AUTH_ORIGIN:troy,TROY_TAROT_BRIDGE_KEY:'bridge-fixture-'.repeat(4),TROY_TAROT_SESSION_KEY:'session-fixture-'.repeat(4)};
const cfg = readTroyBridgeConfig(env), now = 60_000;
const siteHeaders = {'oai-authenticated-user-id':'native-player','oai-authenticated-user-email':'test@example.test'};
const code = 'c'.repeat(43), subject = 's'.repeat(43), base = '/auth/troy';
const fixtureDb = (state, expiry = now+90) => {
  let used = false;
  return {prepare(sql) {
    assert.match(sql,/DELETE FROM troy_auth_grants.*RETURNING subject/);
    return {bind(bState,hash,clock) { return {async first() {
      if (used || bState!==state || hash!==createHash('sha256').update(code).digest('base64url') || clock>=expiry) return null;
      used=true;
      return {subject};
    }}; }};
  }};
};
const readCookie = response => response.headers.getSetCookie()[0].split(';')[0];
const request = (path, options = {}) => new Request(site+base+path, options);
const post = (path, origin, values, cookie) => request(path,{method:'POST',headers:{origin,...(cookie?{cookie}:{})},body:new URLSearchParams(values)});
const begin = async suffix => {
  const res = await handleTroyBridge(request('/start'+suffix),cfg,{now});
  const dest = new URL(res.headers.get('location'));
  assert.equal(dest.origin,troy);
  assert.equal(dest.pathname,'/api/tarot/authorize');
  assert.deepEqual([...dest.searchParams.keys()],['state']);
  assert.match(res.headers.get('Set-Cookie'),/^__Host-tarot-troy-state=.*Max-Age=300; HttpOnly; Secure; SameSite=Lax$/);
  return {cookie:readCookie(res),state:dest.searchParams.get('state')};
};

test('bridge fails closed for unset/same keys or an unsafe configured origin', async () => {
  assert.equal(readTroyBridgeConfig({}),null);
  assert.equal(readTroyBridgeConfig({...env,TROY_AUTH_ORIGIN:'https://troy.example.test/path'}),null);
  assert.equal(readTroyBridgeConfig({...env,TROY_TAROT_SESSION_KEY:env.TROY_TAROT_BRIDGE_KEY}),null);
  assert.equal((await handleTroyBridge(request('/start'),null)).status,404);
  assert.deepEqual(await readTarotIdentity(request('/start',{headers:siteHeaders}),null),{id:'native-player',provider:'chatgpt'});
});

test('same-origin receipt completes cookie-less cross-site callback; valid LINE overrides but never merges', async () => {
  const {state,cookie} = await begin('?room=a2h3p4');
  assert.match(state,/^[A-Za-z0-9_-]{43}$/);
  const callback = await handleTroyBridge(post('/callback',troy,{state,code}),cfg,{now});
  assert.equal(callback.status,200);
  assert.equal(callback.headers.get('cache-control'),'no-store');
  assert.equal(callback.headers.get('referrer-policy'),'strict-origin');
  assert.match(await callback.text(),/action="\/auth\/troy\/complete"/);
  const db = fixtureDb(state);
  const res = await handleTroyBridge(post('/complete',site,{state,code},cookie),cfg,{now,db});
  assert.equal(res.status,303);
  assert.equal(res.headers.get('location'),'/tarot-kingdom-table.html?room=A2H3P4');
  const [browserSession,droppedState] = res.headers.getSetCookie();
  assert.match(browserSession,/^__Host-tarot-troy-session=.*Max-Age=3600; HttpOnly; Secure; SameSite=Lax$/);
  assert.match(droppedState,/^__Host-tarot-troy-state=; Path=\/; Max-Age=0/);
  const onSite = cookie => request('/start',{headers:{...siteHeaders,cookie}});
  const identity = {id:'troy:line:'+subject,provider:'line'};
  const browser = readCookie(res);
  assert.deepEqual(await readTarotIdentity(onSite(browser),cfg,now),identity);
  assert.deepEqual(await readTarotIdentity(onSite(browser),cfg,now+3600),{id:'native-player',provider:'chatgpt'});
  assert.equal(await readTarotIdentity(request('/start',{headers:{cookie:browser.replace(/=./,'=x')}}),cfg,now),null);
  assert.equal(await readTarotIdentity(new Request(troy,{headers:{cookie:browser}}),cfg,now),null);
  assert.equal((await handleTroyBridge(post('/complete',site,{state,code},cookie),cfg,{now,db})).status,400);
  const cleared = await handleTroyBridge(post('/switch',site,{},browser),cfg,{now});
  assert.match(cleared.headers.get('Set-Cookie'),/^__Host-tarot-troy-session=; Path=\/; Max-Age=0/);
});

test('wrong origins, forged and expired state never redeem', async () => {
  const {state,cookie} = await begin('?room=https://other.example.test/');
  const db = { prepare() { assert.fail('must not reach grant storage'); } };
  assert.equal((await handleTroyBridge(post('/callback','null',{state,code}),cfg,{now,db})).status,403);
  assert.equal((await handleTroyBridge(post('/complete',troy,{state,code},cookie),cfg,{now,db})).status,403);
  assert.equal((await handleTroyBridge(post('/complete',site,{state:'p'.repeat(43),code},cookie),cfg,{now,db})).status,400);
  assert.equal((await handleTroyBridge(post('/complete',site,{state,code},cookie.replace(/=./,'=x')),cfg,{now,db})).status,400);
  assert.equal((await handleTroyBridge(post('/complete',site,{state,code},cookie),cfg,{now:now+300,db})).status,400);
  assert.equal((await handleTroyBridge(post('/complete',site,{state,code}),cfg,{now,db})).status,400);
  assert.equal((await handleTroyBridge(post('/switch','https://other.example.test',{}),cfg,{now})).status,403);
  const denied = await handleTroyBridge(post('/complete',site,{state,code},cookie),cfg,{now,db:fixtureDb(state)});
  assert.equal(denied.headers.get('location'),'/tarot-kingdom-table.html#online');
});

test('expired grants and mismatched codes cannot complete', async () => {
  const {state,cookie}=await begin('');
  const db=fixtureDb(state);
  const perform=(submitted,at)=>handleTroyBridge(post('/complete',site,{state,code:submitted},cookie),cfg,{now:at,db});
  assert.equal((await perform('d'.repeat(43),now)).status,400);
  assert.equal((await perform(code,now+90)).status,400);
  assert.equal((await perform(code,now+89)).status,303);
});

test('explicit browser import survives LINE sign-in with language, without automatically linking data', async () => {
  const {state,cookie}=await begin('?transfer=browser&lang=en');
  const done=await handleTroyBridge(post('/complete',site,{state,code},cookie),cfg,{now,db:fixtureDb(state)});
  assert.equal(done.status,303);
  assert.equal(done.headers.get('location'),'/tarot-kingdom-table.html?line-import=1&lang=en');
  assert.deepEqual(await readTarotIdentity(request('/start',{headers:{cookie:readCookie(done)}}),cfg,now),{id:'troy:line:'+subject,provider:'line'});
});
