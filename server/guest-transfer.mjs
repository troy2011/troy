const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const TTL_MS = 10 * 60 * 1000;
const hash = async code => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))), n=>n.toString(16).padStart(2,'0')).join('');
const response = (body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail = (error,status)=>response({error},status);
const clean = value => typeof value === 'string' && value.length <= 50 ? value.trim().toUpperCase().replace(/[\s-]/gu,'') : '';
const BAD_CODE = 'invalid_code';
const PLAYING = 'active_match';
const SAVED = 'receiver_has_data';
// A pristine receiver can attach the original profile without overwriting
// an independent profile that already contains gameplay or account activity.
const EMPTY_DESTINATION = `
  EXISTS (SELECT 1 FROM profiles WHERE user_id=?1 AND name='旅人' AND rating=1000 AND games=0)
  AND NOT EXISTS (SELECT 1 FROM avatar_wallets WHERE user_id=?1 AND (gold<>0 OR starter_avatar_id IS NOT NULL OR equipped_avatar_id IS NOT NULL))
  AND NOT EXISTS (SELECT 1 FROM avatar_ownership WHERE user_id=?1)
  AND NOT EXISTS (SELECT 1 FROM ship_ownership WHERE user_id=?1
    AND NOT (ship_id='ranger' AND mutation='starter-ranger-legacy-v1' AND applied=1))
  AND NOT EXISTS (SELECT 1 FROM ship_loadouts WHERE user_id=?1)
  AND NOT EXISTS (SELECT 1 FROM card_back_ownership WHERE user_id=?1)
  AND NOT EXISTS (SELECT 1 FROM card_back_loadouts WHERE user_id=?1)
  AND NOT EXISTS (SELECT 1 FROM played_roles WHERE user_id=?1)
  AND NOT EXISTS (SELECT 1 FROM guest_transfer_codes WHERE user_id=?1)
  AND NOT EXISTS (SELECT 1 FROM guest_browser_links WHERE user_id=?1)
`;
const EXISTS_ROOM = 'SELECT 1 FROM active_players WHERE user_id=?';
export async function handleGuestTransfer(request, db, identity, now = Date.now()) {
  if (request.method !== 'POST') return fail('method',405);
  if (request.headers.get('origin') !== new URL(request.url).origin) return fail('origin',403);
  if (identity?.provider !== 'guest') return fail('guest_only',403);
  const op = new URL(request.url).pathname.split('/').at(-1);
  if (!['issue','cancel','receive'].includes(op)) return fail('not_found',404);
  const {id, sessionId} = identity;
  if (op === 'cancel') {
    await db.prepare('DELETE FROM guest_transfer_codes WHERE user_id=?').bind(id).run();
    return response({cancelled:true});
  }
  if (await db.prepare(EXISTS_ROOM).bind(id).first()) return fail(PLAYING,409);
  if (op === 'issue') {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>ALPHABET[n & 31]).join('');
    const expiresAt = now + TTL_MS;
    // Issuing a new code invalidates the previous one for this profile.
    await db.prepare(`INSERT INTO guest_transfer_codes(user_id,code_hash,expires_at) VALUES(?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET code_hash=excluded.code_hash,expires_at=excluded.expires_at`)
      .bind(id,await hash(code),expiresAt).run();
    return response({code:code.match(/.{4}/g).join('-'), validForSeconds:TTL_MS/1000},201);
  }
  if (!request.body) return fail(BAD_CODE,400);
  let body='';
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  try {
    for (let bytes=0;;) {
      const {value,done}=await reader.read();
      if(done) break;
      bytes+=value.byteLength;
      if(bytes>256){await reader.cancel();return fail(BAD_CODE,400);}
      body+=decoder.decode(value,{stream:true});
    }
    body+=decoder.decode();
  } catch { return fail(BAD_CODE,400); }
  finally { reader.releaseLock(); }
  let code;
  try {code=clean(JSON.parse(body)?.code);} catch {return fail(BAD_CODE,400);}
  if (code.length!==16 || Array.from(code).some(c=>!ALPHABET.includes(c))) return fail(BAD_CODE,400);
  const digest=await hash(code);
  // A retry after a lost response is safe on the same browser only. The code
  // remains unusable on any other browser because the used digest is unique.
  const sameBrowser = () => db.prepare('SELECT 1 FROM guest_browser_links WHERE session_id=? AND code_hash=?').bind(sessionId,digest).first();
  if (await sameBrowser()) return response({linked:true});
  if (id!==sessionId || !(await db.prepare('SELECT 1 WHERE '+EMPTY_DESTINATION).bind(id).first())) return fail(SAVED,409);
  const result=await db.prepare(`INSERT INTO guest_browser_links(session_id,user_id,code_hash,linked_at)
    SELECT ?1,c.user_id,c.code_hash,?3 FROM guest_transfer_codes c
    WHERE c.code_hash=?2 AND c.expires_at>?3 AND c.user_id<>?1
      AND NOT EXISTS (SELECT 1 FROM active_players WHERE user_id IN (?1,c.user_id))
      AND ${EMPTY_DESTINATION}
    ON CONFLICT DO NOTHING`).bind(sessionId,digest,now).run();
  if (result.meta.changes===1 || await sameBrowser()) return response({linked:true});
  if (!(await db.prepare('SELECT 1 WHERE '+EMPTY_DESTINATION).bind(id).first())) return fail(SAVED,409);
  return fail('code_unavailable',409);
}
