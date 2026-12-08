import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {createGuestSession,readGuestIdentity} from '../server/guest-session.mjs';
import {readTarotIdentity} from '../server/troy-auth.mjs';
import {handleApi} from '../server/api.mjs';

const origin = 'https://play.example.test';
const makeReq = (path, headers = {}, method = 'GET') => new Request(origin + path, {method,headers});
const begin = (headers = {origin}) => makeReq('/api/guest-session',headers,'POST');
function fixture() {
  const keys = new Set();
  return {keys, prepare(sql) { return {bind(id) { return {
    async run() { assert.match(sql,/^INSERT INTO profiles/); assert(!keys.has(id)); keys.add(id); },
    async first() { assert.match(sql,/^SELECT 1 FROM profiles/); return keys.has(id) ? {ok:1} : null; },
  }; }}; }};
}
test('guest account uses a persistent opaque cookie, and a digest only is persisted server-side', async () => {
  const db = fixture(), response = await createGuestSession(begin(),db,null);
  assert.equal(response.status,201);
  assert.deepEqual(await response.json(),{ready:true});
  assert.equal(response.headers.get('cache-control'),'no-store');
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie,/^__Host-kt-guest=[0-9a-f]{64}; Path=\/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax$/);
  const pair = cookie.split(';')[0], token = pair.split('=')[1];
  const req = makeReq('/api/me',{cookie:pair});
  const id = 'tarot:guest:'+createHash('sha256').update(token).digest('hex');
  assert.deepEqual([...db.keys],[id]);
  const identity = await readGuestIdentity(req,db);
  assert.deepEqual(identity,{id,provider:'guest'});
  assert.deepEqual(await readGuestIdentity(req,db),identity);
  const again = await createGuestSession(begin({origin,cookie:pair}),db,identity);
  assert.equal(again.status,200);
  assert(!again.headers.has('set-cookie'));
  const other = await createGuestSession(begin(),db,null);
  assert.notEqual(other.headers.get('set-cookie'),cookie);
  assert.equal(db.keys.size,2);
});
test('unsaved and ambiguous cookies do not identify a player, and only same-origin POST starts a session', async () => {
  const db = fixture(), invented = '__Host-kt-guest='+'a'.repeat(64);
  assert.equal(await readGuestIdentity(makeReq('/api/me',{cookie:invented}),db),null);
  assert.equal(await readGuestIdentity(makeReq('/api/me',{cookie:invented+'; '+invented}),db),null);
  assert.equal((await createGuestSession(begin({origin:'https://other.example.test'}),db,null)).status,403);
  assert.equal((await createGuestSession(begin({}),db,null)).status,403);
  assert.equal((await createGuestSession(makeReq('/api/guest-session'),db,null)).status,405);
  assert.equal(db.keys.size,0);
  const anon = await handleApi(makeReq('/api/me'),db,{identity:null,guestAvailable:true});
  assert.deepEqual(await anon.json(),{user:null,authProvider:null,guestAvailable:true});
});
test('existing Site identity can take precedence without overwriting any browser or account data', async () => {
  const db = fixture();
  const req = begin({origin,'oai-authenticated-user-id':'native-123','oai-authenticated-user-email':'example@example.test'});
  const previous = await readTarotIdentity(req,null);
  const result = await createGuestSession(req,db,previous);
  assert.deepEqual(previous,{id:'native-123',provider:'chatgpt'});
  assert.equal(result.status,200);
  assert(!result.headers.has('set-cookie'));
  assert.equal(db.keys.size,0);
});
