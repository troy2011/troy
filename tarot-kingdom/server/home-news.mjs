const automatic = {mode:'automatic'};
const MAX_BYTES = 4096;
const json = (body, status=200) => Response.json(body,{status,headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
}});

async function smallBody(request) {
  if (!request.body) return null;
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,text='';
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) return JSON.parse(text+decoder.decode());
      bytes+=value.byteLength;
      if (bytes>MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      text+=decoder.decode(value,{stream:true});
    }
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export function normalizeHomeNews(input) {
  if (input?.mode==='automatic' || input?.mode==='off') return {mode:input.mode,ja:'',en:''};
  if (input?.mode!=='custom') return null;
  const clean=value => typeof value==='string' ? value.replace(/\s+/gu,' ').trim() : '';
  const ja=clean(input.ja), en=clean(input.en);
  if (!ja || !en || ja.length>180 || en.length>180 || /[\u0000-\u001f\u007f]/u.test(ja+en)) return null;
  return {mode:'custom',ja,en};
}

async function readNews(db) {
  const row=await db.prepare('SELECT mode, ja, en FROM home_news WHERE id = 1').first();
  const entry=normalizeHomeNews(row);
  return entry?.mode==='custom' ? entry : {mode:entry?.mode??automatic.mode};
}

export async function handleHomeNews(request, db, {identity,editorId}={}) {
  const url=new URL(request.url);
  if (url.pathname==='/api/home-news') {
    if (request.method!=='GET') return json({error:'method'},405);
    try { return json(db ? await readNews(db) : automatic); }
    catch { return json(automatic); }
  }

  // Only the explicitly configured, signed LINE identity can edit. A linked
  // guest/browser profile, player display name and client input confer no rights.
  if (!editorId?.startsWith('troy:line:') || identity?.provider!=='line' || identity.id!==editorId)
    return json({error:'not_authorized'},403);
  if (!db) return json({error:'unavailable'},503);

  try {
    if (request.method==='GET') return json(await readNews(db));
    if (request.method!=='PUT') return json({error:'method'},405);
    if (request.headers.get('origin')!==url.origin) return json({error:'origin'},403);
    if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')
      return json({error:'content_type'},415);
    const input=normalizeHomeNews(await smallBody(request));
    if (!input) return json({error:'invalid_news'},400);
    await db.prepare(`INSERT INTO home_news (id,mode,ja,en) VALUES (1,?,?,?)
      ON CONFLICT(id) DO UPDATE SET mode=excluded.mode,ja=excluded.ja,en=excluded.en`)
      .bind(input.mode,input.ja,input.en).run();
    return json(await readNews(db));
  } catch { return json({error:'unavailable'},503); }
}
