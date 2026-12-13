import {incomingReferral, provisionReferralProfile} from './referrals.mjs';

// The browser only holds an opaque, host-scoped secret. D1 only stores its
// SHA-256 digest (as a namespaced profile key), never the cookie itself.
const COOKIE = '__Host-kt-guest';
const MAX_AGE = 60 * 60 * 24 * 365;
const TOKEN = /^[a-f0-9]{64}$/;
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
async function profileKey(token) {
  return 'tarot:guest:' + hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))));
}
export async function readGuestIdentity(request, db, {browserLinks = false} = {}) {
  const values = (request.headers.get('cookie') ?? '').split(';').map(part => part.trim())
    .filter(part => part.startsWith(COOKIE + '=')).map(part => part.slice(COOKIE.length + 1));
  if (values.length !== 1 || !TOKEN.test(values[0])) return null;
  const sessionId = await profileKey(values[0]);
  if (browserLinks) {
    const resolved = await db.prepare(`SELECT COALESCE(
      (SELECT user_id FROM guest_browser_links WHERE session_id=?1),
      (SELECT user_id FROM profiles WHERE user_id=?1)
    ) AS user_id`).bind(sessionId).first();
    return resolved?.user_id ? { id:resolved.user_id, sessionId, provider:'guest' } : null;
  }
  const id = sessionId;
  return await db.prepare('SELECT 1 FROM profiles WHERE user_id=?').bind(id).first()
    ? { id, provider: 'guest' } : null;
}
export async function createGuestSession(request, db, identity, enrollReferrals=false) {
  const reply = (body, status, cookie) => Response.json(body, {
    status, headers: { 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) }
  });
  if (request.method !== 'POST') return reply({error:'未対応の操作です。'}, 405);
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return reply({error:'このサイトから操作してください。'}, 403);
  if (identity) return reply({ready:true}, 200);
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const id = await profileKey(token);
  const insert = db.prepare('INSERT INTO profiles(user_id,name) VALUES(?,?)').bind(id,'旅人');
  await provisionReferralProfile(db,id,insert,enrollReferrals ? incomingReferral(request) : null);
  return reply({ready:true}, 201, `${COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; Secure; HttpOnly; SameSite=Lax`);
}
