const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const https = require('node:https');
const { execFileSync } = require('node:child_process');
const { Miniflare } = require('miniflare');
const { test, expect, chromium } = require('@playwright/test');
const root = path.resolve('dist/server');
const built = fs.existsSync(path.join(root,'wrangler.json'));
const table = '/tarot-kingdom-table.html';
const subject = 's'.repeat(43), code = 'c'.repeat(43);
const nativeId = 'fixture-native-site';
const temporary = () => fs.mkdtempSync(path.join(os.tmpdir(),'tarot-troy-cert-'));
const openssl = process.env.OPENSSL_TEST_BIN || (process.platform==='win32'
  ? path.resolve('C:/Program Files/Git/usr/bin/openssl.exe') : 'openssl');

function localHttps(tls, handler) {
  const server = https.createServer(tls, async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const response = await handler(req, chunks.length ? Buffer.concat(chunks) : undefined);
      const headers = Object.fromEntries(response.headers);
      delete headers['content-encoding']; delete headers['content-length'];
      if(response.headers.getSetCookie().length) headers['set-cookie']=response.headers.getSetCookie();
      res.writeHead(response.status,headers);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      res.writeHead(500); res.end(String(error));
    }
  });
  return new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',()=>resolve(server)));
}

test('TROY handoff, mixed-account match and explicit browser profile transfer', async ({baseURL})=>{
  test.setTimeout(90000);
  test.skip(!built,'run npm run build first for real packaged-Worker QA');
  const tmp=temporary(), key=path.join(tmp,'key.pem'), cert=path.join(tmp,'cert.pem');
  let browser, siteServer, troyServer, mf;
  try {
    execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=tarot.test','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
    const tls={key:fs.readFileSync(key),cert:fs.readFileSync(cert)};
    let issuedState='', issued=0, tarot='', troy='', authenticatingSubject=subject;
    const origins = {}, sentCookies = {};
    troyServer=await localHttps(tls,async req=>{
      const url=new URL(req.url,troy);
      if(url.pathname==='/launch') return new Response('<a href="'+tarot+'/auth/troy/start'+url.search+'">TROY</a>',{headers:{'content-type':'text/html'}});
      if(url.pathname!=='/api/tarot/authorize') return new Response(null,{status:404});
      issuedState=url.searchParams.get('state');
      assert.match(issuedState,/^[A-Za-z0-9_-]{43}$/);
      const { createHash } = require('node:crypto');
      const grant = {state:issuedState,codeHash:createHash('sha256').update(code).digest('base64url'),subject:authenticatingSubject};
      const endpoint = tarot+'/auth/troy/grants';
      const options={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(grant)};
      assert.equal((await mf.dispatchFetch(endpoint,options)).status,401);
      options.headers.Authorization='Bearer '+keys.TROY_TAROT_BRIDGE_KEY;
      const attempt = await mf.dispatchFetch(endpoint,options);
      assert.equal(attempt.status,201);
      assert.equal((await mf.dispatchFetch(endpoint,options)).status,409);
      issued++;
      const html=`<form method="post" action="${tarot}/auth/troy/callback"><input name="state" value="${issuedState}"><input name="code" value="${code}"></form><script>document.forms[0].submit()</script>`;
      return new Response(html,{headers:{'content-type':'text/html','referrer-policy':'strict-origin'}});
    });
    troy='https://localhost:'+troyServer.address().port;
    const keys={TROY_AUTH_ORIGIN:troy,TROY_TAROT_BRIDGE_KEY:'fixture-only-bridge-'.repeat(4),TROY_TAROT_SESSION_KEY:'fixture-only-session-'.repeat(4)};
    const config=JSON.parse(fs.readFileSync(path.join(root,'wrangler.json'),'utf8'));
    mf=new Miniflare({compatibilityDate:config.compatibility_date,compatibilityFlags:config.compatibility_flags,
      modulesRoot:root,modules:['index.js',...fs.readdirSync(root,{recursive:true}).filter(x=>x!=='index.js'&&/\.(js|mjs)$/.test(x))]
        .map(x=>({type:'ESModule',path:path.join(root,x)})),
      d1Databases:{DB:'00000000-0000-4000-8000-000000000000'},d1Persist:false,bindings:keys
    });
    siteServer=await localHttps(tls,async (req,body)=>{
      const url=new URL(req.url,tarot);
      if(!url.pathname.startsWith('/api/')&&!url.pathname.startsWith('/auth/troy/')) return fetch(baseURL+url.pathname+url.search);
      const headers={...req.headers}; delete headers.host; delete headers.connection;
      if(headers.cookie?.split(';').some(k=>k.trim()==='test-site-auth=fixture')){
        headers['oai-authenticated-user-id']=nativeId;
        headers['oai-authenticated-user-email']='fixture-site@example.test';
      }
      if(req.method==='POST'&&url.pathname.startsWith('/auth/troy/')) {
        origins[url.pathname]=headers.origin;
        sentCookies[url.pathname]=headers.cookie??'';
      }
      return mf.dispatchFetch(url.href,{method:req.method,headers,redirect:'manual',body});
    });
    tarot='https://127.0.0.1:'+siteServer.address().port;
    const db=await mf.getD1Database('DB');
    for(const file of fs.readdirSync('drizzle').filter(s=>/^\d{4}.*\.sql$/.test(s)).sort())
      await db.batch(fs.readFileSync(path.join('drizzle',file),'utf8').split('--> statement-breakpoint').filter(s=>s.trim()).map(s=>db.prepare(s)));
    await db.batch([nativeId,'troy:line:'+subject].flatMap(id=>[
      db.prepare('INSERT INTO avatar_wallets(user_id,gold,starter_avatar_id,equipped_avatar_id) VALUES(?,0,0,0)').bind(id),
      db.prepare("INSERT INTO avatar_ownership(user_id,avatar_id,mutation,applied) VALUES(?,0,'fixture',1)").bind(id)
    ]));
    browser=await chromium.launch({executablePath:process.env.KT_CHROMIUM_BIN||undefined});
    const native=await browser.newContext({ignoreHTTPSErrors:true}), line=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
    await native.addCookies([{url:tarot,name:'test-site-auth',value:'fixture',secure:true,httpOnly:true}]);
    const p1=await native.newPage(),p2=await line.newPage();
    await p1.goto(tarot+table+'#online');
    await expect(p1.locator('#ktAccount')).toContainText('1000');
    await p1.locator('#ktNickname').fill('Native Sites');
    await p1.locator('#ktCreateRoom').click();
    await expect(p1.locator('#ktRoomCode')).toHaveText(/^\d{6}$/);
    const room=await p1.locator('#ktRoomCode').textContent();

    await p2.goto(troy+'/launch?room='+room);
    await p2.getByRole('link',{name:'TROY'}).click();
    const debug = p2.waitForResponse(r=>r.url()===tarot+"/auth/troy/complete");
    const completed = await debug; if(completed.status()!==303) console.log("fixture error", await completed.text()); assert.equal(completed.status(),303, JSON.stringify({origins,hasState:sentCookies["/auth/troy/complete"]?.includes("tarot-troy-state"),issued}));
    await expect(p2).toHaveURL(new RegExp('/tarot-kingdom-table.html\\?room='+room));
    await expect(p2.locator('#ktRoomCode')).toHaveText(room);
    assert.equal(issued,1);
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM troy_auth_grants').first()).n,0);
    assert.equal(origins['/auth/troy/callback'],troy);
    assert.doesNotMatch(sentCookies['/auth/troy/callback'],/tarot-troy-state/);
    assert.equal(origins['/auth/troy/complete'],tarot);
    assert.match(sentCookies['/auth/troy/complete'],/tarot-troy-state/);
    const jar=await line.cookies(tarot);
    assert.ok(jar.some(k=>k.name==='__Host-tarot-troy-session'&&k.secure&&k.httpOnly&&k.sameSite==='Lax'));
    assert.ok(!jar.some(k=>k.name==='__Host-tarot-troy-state'));
    assert.equal(await p2.evaluate(async()=> (await (await fetch('/api/me')).json()).authProvider),'line');
    assert.equal(await p1.evaluate(async()=> (await (await fetch('/api/me')).json()).authProvider),'chatgpt');
    const persisted = async()=>JSON.parse((await db.prepare('SELECT state FROM rooms WHERE code=?').bind(room).first()).state);
    assert.deepEqual((await persisted()).members.map(m=>m.id),[nativeId,'troy:line:'+subject]);
    const started=await p1.evaluate(async room=>{
      const prefix='/api/rooms/'+room, before=await (await fetch(prefix)).json();
      const r=await fetch(prefix+'/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:before.revision,actionId:crypto.randomUUID(),fillCpu:true})});
      return {http:r.status,body:await r.json()};
    },room);
    assert.equal(started.http,200);
    await expect(p1.locator('#ktHand .kt-card').first()).toBeVisible();
    await expect(p2.locator('#ktHand .kt-card').first()).toBeVisible();
    assert.equal((await persisted()).status,'playing');

    // An occupied LINE identity opens the browser’s data only after explicit overwrite consent.
    authenticatingSubject='u'.repeat(43);
    const replacedId='troy:line:'+authenticatingSubject;
    await db.batch([
      db.prepare("INSERT INTO profiles(user_id,name,rating,games) VALUES (?,'太郎',1180,5)").bind(replacedId),
      db.prepare('INSERT INTO avatar_wallets(user_id,gold,starter_avatar_id,equipped_avatar_id) VALUES(?,55,0,0)').bind(replacedId)
    ]);
    const original=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
    const transfer=await original.newPage();
    await transfer.goto(tarot+table+'?lang=ja');
    await expect(transfer.locator('#ktAccount')).toContainText('1000');
    const guestCookie=(await original.cookies(tarot)).find(k=>k.name==='__Host-kt-guest');
    assert.ok(guestCookie);
    const guestId='tarot:guest:'+require('node:crypto').createHash('sha256').update(guestCookie.value).digest('hex');
    await db.batch([
      db.prepare("UPDATE profiles SET name='海のミナ',rating=1427,games=9 WHERE user_id=?").bind(guestId),
      db.prepare('INSERT INTO avatar_wallets(user_id,gold,starter_avatar_id,equipped_avatar_id) VALUES(?,320,0,0)').bind(guestId),
      db.prepare("INSERT INTO avatar_ownership(user_id,avatar_id,mutation,applied) VALUES(?,0,'transfer-fixture',1)").bind(guestId)
    ]);
    await transfer.locator('#ktTavernSettings').click();
    await transfer.locator('#ktLineTransferOpen').click();
    const dialog=transfer.locator('#ktLineTransfer');
    await expect(dialog).toBeVisible();
    await transfer.locator('#ktLineTransferSignIn').click();
    await expect(transfer).toHaveURL(/line-import=1.*lang=ja/);
    await expect(dialog).toBeVisible();
    await expect(transfer.locator('#ktLineTransferProfile')).toContainText('海のミナ');
    assert.equal((await db.prepare('SELECT count(*) AS n FROM line_browser_links').first()).n,0);
    await expect(transfer.locator('#ktLineTransferOverwrite')).toHaveText('LINE側の「太郎」のデータを上書きしますか？');
    await expect(transfer.locator('#ktLineTransferWarning')).toContainText('元には戻せません');
    await expect(transfer.locator('#ktLineTransferConfirm')).toHaveText('上書きして引き継ぐ');
    await expect(transfer.locator('#ktLineTransferClose')).toHaveText('キャンセル');
    await transfer.locator('#ktLineTransferClose').click();
    await expect(dialog).toBeHidden();
    assert.equal((await db.prepare('SELECT count(*) AS n FROM line_browser_links').first()).n,0);
    await transfer.locator('#ktTavernSettings').click();
    await transfer.locator('#ktLineTransferOpen').click();
    await expect(transfer.locator('#ktLineTransferOverwrite')).toContainText('太郎');
    await transfer.locator('#ktLineTransferConfirm').click();
    assert.equal((await db.prepare('SELECT gold FROM avatar_wallets WHERE user_id=?').bind(replacedId).first()).gold,55);
    await expect(transfer.locator('#ktLineTransferStatus')).toHaveText('LINEに引き継ぎました。');
    await expect(transfer.locator('#ktLineTransferConfirm')).toBeHidden();
    const verified=await transfer.evaluate(async()=>({
      me:await (await fetch('/api/me')).json(),
      wallet:await (await fetch('/api/avatar-shop')).json()
    }));
    assert.equal(verified.me.authProvider,'line');
    assert.equal(verified.me.user.name,'海のミナ');assert.equal(verified.me.user.rating,1427);
    assert.equal(verified.wallet.gold,320);
    assert.equal((await db.prepare('SELECT guest_id FROM line_browser_links WHERE line_id=?').bind('troy:line:'+authenticatingSubject).first()).guest_id,guestId);
    const fresh=await browser.newContext({ignoreHTTPSErrors:true});
    const fromLine=await fresh.newPage();
    await fromLine.goto(troy+'/launch');
    await fromLine.getByRole('link',{name:'TROY'}).click();
    await expect(fromLine.locator('#ktAccount')).toContainText('1427');
    assert.ok(!(await fresh.cookies(tarot)).some(c=>c.name==='__Host-kt-guest'));
    assert.equal(await fromLine.evaluate(async()=>(await(await fetch('/api/avatar-shop')).json()).gold),320);

  } finally {
    await browser?.close();
    await mf?.dispose();
    for(const server of [siteServer,troyServer]) if(server) await new Promise(resolve=>server.close(resolve));
    // Each path was created by this fixture in its own freshly created temp folder.
    for(const file of [key,cert]) if(fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(tmp);
  }
});
