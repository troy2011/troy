const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ROOM = /^(?:[0-9]{6}|[A-HJ-NP-Z2-9]{6})$/;
const STATE_COOKIE = '__Host-tarot-troy-state';
const SESSION_COOKIE = '__Host-tarot-troy-session';
const STATE_TTL = 300;
const SESSION_TTL = 3600;
const GRANT_TTL = 90;
const BASE = '/auth/troy';
const TABLE = '/tarot-kingdom-table.html';
const enc = new TextEncoder();
const decode = value => Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const encode = value => btoa(String.fromCharCode(...new Uint8Array(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const timeNow = () => Math.floor(Date.now() / 1000);
const cookies = request => new Map((request.headers.get('cookie') ?? '').split(';').map(part => {
  const at = part.indexOf('=');
  return at < 0 ? ['', ''] : [part.slice(0, at).trim(), part.slice(at + 1).trim()];
}));
const cookie = (name,value,age) => `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const table = (room = '') => TABLE + (ROOM.test(room) ? '?' + new URLSearchParams({room}) : '#online');

export function readTroyBridgeConfig(env) {
  const { TROY_AUTH_ORIGIN: origin, TROY_TAROT_BRIDGE_KEY: bridgeKey, TROY_TAROT_SESSION_KEY: sessionKey } = env;
  if (![bridgeKey,sessionKey].every(key => typeof key === 'string' && /^[A-Za-z0-9_-]{43,128}$/.test(key)) || bridgeKey === sessionKey) return null;
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin || url.username || url.password) return null;
    return { origin, bridgeKey, sessionKey };
  } catch { return null; }
}

async function hmac(config) {
  return crypto.subtle.importKey('raw', enc.encode(config.sessionKey), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
}
async function seal(config, value) {
  const payload = encode(enc.encode(JSON.stringify(value)));
  const sig = encode(await crypto.subtle.sign('HMAC', await hmac(config), enc.encode(payload)));
  return payload + '.' + sig;
}
async function open(config, raw, origin, now) {
  if (!raw || raw.length > 400) return null;
  const parts = raw.split('.');
  if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !TOKEN.test(parts[1])) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmac(config), decode(parts[1]), enc.encode(parts[0])))) return null;
    const p = JSON.parse(new TextDecoder().decode(decode(parts[0])));
    if (p.origin !== origin || !Number.isSafeInteger(p.exp) || p.exp <= now) return null;
    return p;
  } catch { return null; }
}

export function sitesIdentity(request) {
  const id = request.headers.get('oai-authenticated-user-id');
  return id && request.headers.get('oai-authenticated-user-email') ? { id, provider:'chatgpt' } : null;
}

export async function readTarotIdentity(request, config, now = timeNow()) {
  // A deliberate, locally removable LINE connection takes precedence without merging account records.
  const session = config && await open(config, cookies(request).get(SESSION_COOKIE), new URL(request.url).origin, now);
  if (session?.kind === 'session' && TOKEN.test(session.subject)) return { id:'troy:line:' + session.subject, provider:'line' };
  return sitesIdentity(request);
}

function response(body, status, extra = {}) {
  return new Response(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',...extra}});
}
const redirect = (location, status = 303, setCookie = '') => response(null,status,{location,...(setCookie?{'Set-Cookie':setCookie}:{})});
const error = (status, text) => response(text,status,{'Content-Type':'text/plain; charset=utf-8'});
const invalid = () => error(400,'LINEログインを確認できませんでした。TROYからもう一度開いてください。');

async function smallBody(request, type) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== type || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = '';
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 512) { await reader.cancel(); return null; }
    text += decoder.decode(value,{stream:true});
  }
  return text + decoder.decode();
}

async function form(request) {
  const body = await smallBody(request, 'application/x-www-form-urlencoded');
  if (body === null) return null;
  const values = new URLSearchParams(body);
  const state = values.getAll('state'), code = values.getAll('code');
  return state.length === 1 && code.length === 1 && TOKEN.test(state[0]) && TOKEN.test(code[0]) ? {state:state[0],code:code[0]} : null;
}

function finishPage(state,code) {
  const nonce = random();
  // Identifiers pass strict base64url validation before interpolation.
  const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><title>LINEでログイン</title>
    <p>LINEログインを完了しています。</p><form method="post" action="${BASE}/complete">
    <input type="hidden" name="state" value="${state}"><input type="hidden" name="code" value="${code}">
    <button type="submit">対戦に進む</button></form><script nonce="${nonce}">document.forms[0].requestSubmit()</script></html>`;
  return response(html,200,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'strict-origin','Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`});
}

const codeHash = async code => encode(await crypto.subtle.digest('SHA-256',enc.encode(code)));
const validToken = value => typeof value === 'string' && TOKEN.test(value);

async function grantAuthorized(request,config) {
  const auth = request.headers.get('authorization') ?? '';
  if (!/^Bearer [A-Za-z0-9_-]{43,128}$/.test(auth)) return false;
  const [provided, expected] = await Promise.all([auth.slice(7),config.bridgeKey].map(key => crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])));
  const challenge = enc.encode('tarot-troy-grant-v1');
  return crypto.subtle.verify('HMAC',expected,await crypto.subtle.sign('HMAC',provided,challenge),challenge);
}

async function issueGrant(request,config,db,now) {
  // This is server-to-server only: no browser origin or cookie makes a grant.
  if (request.headers.has('origin') || request.headers.has('cookie') || !(await grantAuthorized(request,config))) return response(null,401);
  const body = await smallBody(request,'application/json');
  let grant;
  try { grant = JSON.parse(body); } catch { return response(null,400); }
  if (!grant || Object.keys(grant).length !== 3 || ![grant.state,grant.codeHash,grant.subject].every(validToken)) return response(null,400);
  try {
    // Remove expired grants in the same transaction, and never overwrite any unexpired grant.
    const [,result] = await db.batch([
      db.prepare('DELETE FROM troy_auth_grants WHERE expires_at <= ?').bind(now),
      db.prepare('INSERT INTO troy_auth_grants (state, code_hash, subject, expires_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING')
        .bind(grant.state,grant.codeHash,grant.subject,now+GRANT_TTL),
    ]);
    return response(null,result.meta.changes === 1 ? 201 : 409);
  } catch { return response(null,503); }
}

export async function handleTroyBridge(request,config,{ now = timeNow(), db } = {}) {
  const url = new URL(request.url), crossOrigin = request.headers.get('origin'), method = request.method;
  if (!config) return error(404,'このサイトではLINEログインを利用できません。');
  if (url.pathname === BASE + '/grants' && method === 'POST') return issueGrant(request,config,db,now);
  if (url.pathname === BASE + '/start' && method === 'GET') {
    const room = (url.searchParams.get('room') ?? '').toUpperCase();
    const state = random();
    const importingBrowser=url.searchParams.get('transfer')==='browser';
    const lang=url.searchParams.get('lang')==='en'?'en':'ja';
    const stateCookie = await seal(config,{kind:'state',state,room:ROOM.test(room)?room:'',origin:url.origin,exp:now+STATE_TTL,
      ...(importingBrowser?{lineImport:true,lang}:{})});
    const destination = new URL('/api/tarot/authorize',config.origin);
    destination.searchParams.set('state',state);
    return redirect(destination.href,303,cookie(STATE_COOKIE,stateCookie,STATE_TTL));
  }
  if (url.pathname === BASE + '/callback' && method === 'POST') {
    if (crossOrigin !== config.origin) return error(403,'LINEログイン元を確認できませんでした。');
    const posted = await form(request);
    // SameSite=Lax avoids relying on a state cookie on a cross-site POST. The
    // receipt page submits from this Site, where the browser sends that cookie.
    return posted ? finishPage(posted.state,posted.code) : invalid();
  }
  if (url.pathname === BASE + '/complete' && method === 'POST') {
    if (crossOrigin !== url.origin) return error(403,'このサイトから操作してください。');
    const posted = await form(request);
    const state = await open(config,cookies(request).get(STATE_COOKIE),url.origin,now);
    if (!posted || state?.kind !== 'state' || posted.state !== state.state) return invalid();
    let subject;
    try {
      // A single write returns and consumes the matching grant. Retry or concurrent
      // completion sees no row; a wrong code does not burn the legitimate grant.
      const redeemed = await db.prepare('DELETE FROM troy_auth_grants WHERE state = ? AND code_hash = ? AND expires_at > ? RETURNING subject')
        .bind(posted.state,await codeHash(posted.code),now).first();
      subject = redeemed?.subject;
      if (!validToken(subject)) return invalid();
    } catch { return error(503,'TROYへ接続できませんでした。'); }
    const session = await seal(config,{kind:'session',subject,origin:url.origin,exp:now+SESSION_TTL});
    const done = redirect(state.lineImport===true?TABLE+'?'+new URLSearchParams({'line-import':'1',lang:state.lang==='en'?'en':'ja'}):table(state.room),
      303,cookie(SESSION_COOKIE,session,SESSION_TTL));
    done.headers.append('Set-Cookie',cookie(STATE_COOKIE,'',0));
    return done;
  }
  if (url.pathname === BASE + '/switch' && method === 'POST') {
    if (crossOrigin !== url.origin) return error(403,'このサイトから操作してください。');
    return redirect(table(),303,cookie(SESSION_COOKIE,'',0));
  }
  return error(404,'ページが見つかりません。');
}
