const fs=require('node:fs');
const path=require('node:path');
const https=require('node:https');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const {Miniflare}=require('miniflare');
const {test,expect,chromium}=require('@playwright/test');
test('a clean guest hosts, another joins, browser reloads preserve items, old account stays separate, and a one-time code links a new browser',async({baseURL})=>{
  const root=path.resolve('dist/server');
  test.skip(!fs.existsSync(path.join(root,'wrangler.json')),'run npm run build for packaged-Worker QA');
  const config=JSON.parse(fs.readFileSync(path.join(root,'wrangler.json'),'utf8'));
  const mf=new Miniflare({compatibilityDate:config.compatibility_date,compatibilityFlags:config.compatibility_flags,
    modulesRoot:root,modules:['index.js',...fs.readdirSync(root,{recursive:true}).filter(p=>p!=='index.js'&&/\.(js|mjs)$/.test(p))]
      .map(p=>({type:'ESModule',path:path.join(root,p)})),
    d1Databases:{DB:'00000000-0000-4000-8000-000000000000'},d1Persist:false});
  const errors=[];
  let browser,proxy,base;
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tarot-guest-'));
  try {
    const db=await mf.getD1Database('DB');
    for(const file of fs.readdirSync('drizzle').filter(s=>/^\d{4}.*\.sql$/.test(s)).sort())
      await db.batch(fs.readFileSync(path.join('drizzle',file),'utf8').split('--> statement-breakpoint').filter(s=>s.trim()).map(s=>db.prepare(s)));
    await db.prepare('INSERT INTO profiles(user_id,name,rating,games) VALUES (?,?,?,?)').bind('fixture-existing','昔の船長',1435,27).run();
    const key=path.join(tmp,'key.pem'),cert=path.join(tmp,'cert.pem');
    execFileSync(process.env.OPENSSL_TEST_BIN||'openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
    proxy=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},async(req,res)=>{
      try {
        const u=new URL(req.url,base);
        let r;
        if (u.pathname.startsWith('/api/')){
          const data=[];for await(const c of req)data.push(c);
          const headers={...req.headers};delete headers.host;delete headers.connection;
          if(headers.cookie?.split(';').some(c=>c.trim()==='legacy-fixture=yes')){
            headers['oai-authenticated-user-id']='fixture-existing';
            headers['oai-authenticated-user-email']='test@example.test';
          }
          r=await mf.dispatchFetch(u.href,{method:req.method,headers,body:data.length?Buffer.concat(data):undefined});
        } else r=await fetch(baseURL+u.pathname+u.search);
        if (process.env.KT_TEST_DEBUG && u.pathname.startsWith('/api/')) console.error(req.method,u.pathname,r.status,await r.clone().text());
        const headers=Object.fromEntries(r.headers);delete headers['content-length'];delete headers['content-encoding'];
        if(r.headers.getSetCookie().length)headers['set-cookie']=r.headers.getSetCookie();
        res.writeHead(r.status,headers);res.end(Buffer.from(await r.arrayBuffer()));
      } catch(e){errors.push(e.message);res.writeHead(500);res.end();}
    });
    await new Promise(r=>proxy.listen(0,'127.0.0.1',r));
    base='https://127.0.0.1:'+proxy.address().port;
    browser=await chromium.launch({executablePath:process.env.KT_CHROMIUM_BIN||undefined});
    const a=await browser.newContext({ignoreHTTPSErrors:true,locale:'ja-JP',viewport:{width:390,height:850}});
    const b=await browser.newContext({ignoreHTTPSErrors:true,locale:'ja-JP',viewport:{width:390,height:850}});
    const p=await a.newPage(),q=await b.newPage();
    const authRequests=[];
    for(const x of [p,q]){
      x.on('pageerror',e=>errors.push(e.message));
      x.on('request',r=>{if(new URL(r.url()).pathname==='/signin-with-chatgpt')authRequests.push(r.url());});
    }
    const table='/tarot-kingdom-table.html';
    await p.goto(base+table+'#online');
    await expect(p.locator('#ktAccount')).toContainText('1000');
    await expect(p.locator('#ktAvatarShop')).toBeHidden();
    await p.locator('#ktNickname').fill('船長A');
    await p.locator('#ktCreateRoom').click();
    await expect(p.locator('#ktRoomCode')).toHaveText(/^\d{6}$/);
    const room=await p.locator('#ktRoomCode').textContent();
    await q.goto(base+table+'?room='+room);
    await expect(q.locator('#ktRoomCode')).toHaveText(room);
    await expect(q.locator('#ktAvatarShop')).toBeHidden();
    const cookie=async c=>(await c.cookies(base)).find(k=>k.name==='__Host-kt-guest');
    const aCookie=await cookie(a),bCookie=await cookie(b);
    expect(aCookie.httpOnly&&aCookie.secure).toBe(true);
    expect(aCookie.value).not.toBe(bCookie.value);
    await expect(p.locator('#ktRoomCapacity')).toContainText('2/4');
    await p.locator('#ktFillCpu').check();
    await p.locator('#ktRoomStart').click();
    await expect(p.locator('#ktHand .kt-card').first()).toBeVisible();
    await expect(q.locator('#ktHand .kt-card').first()).toBeVisible();
    await q.reload();
    await expect(q.locator('#ktHand .kt-card').first()).toBeVisible();
    expect((await cookie(b)).value).toBe(bCookie.value);
    const unauth=await browser.newContext({ignoreHTTPSErrors:true});
    expect((await unauth.request.get(base+'/api/rooms/'+room)).status()).toBe(401);
    const digest=require('node:crypto').createHash('sha256').update(aCookie.value).digest('hex');
    // Fund only the local test wallet; real purchases still use server-earned points.
    await db.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES(?,300) ON CONFLICT(user_id) DO UPDATE SET gold=300').bind('tarot:guest:'+digest).run();
    const stock=await (await a.request.get(base+'/api/card-back-shop')).json();
    const item=stock.catalog.find(i=>i.price>0&&i.price<=300);
    expect(item).toBeTruthy();
    const exchanged=await a.request.post(base+'/api/card-back-shop',{headers:{Origin:base},data:{action:'buy',cardBackId:item.id,expectedPrice:item.price}});
    expect(exchanged.ok()).toBe(true);
    expect((await exchanged.json()).ownedCardBackIds).toContain(item.id);
    const reopened=await browser.newContext({ignoreHTTPSErrors:true,storageState:await a.storageState()});
    expect((await (await reopened.request.get(base+'/api/card-back-shop')).json()).ownedCardBackIds).toContain(item.id);
    expect((await (await b.request.get(base+'/api/card-back-shop')).json()).ownedCardBackIds).not.toContain(item.id);
    const settings=await reopened.newPage();
    await settings.goto(base+table);
    await expect(settings.locator('#ktAccount')).toContainText('1000');
    await settings.getByRole('button',{name:'設定',exact:true}).click();
    await expect(settings.locator('#ktSignIn')).toBeHidden();
    await settings.locator('#ktLegacyAccount summary').click();
    await expect(settings.locator('#ktSignIn')).toBeVisible();
    await reopened.addCookies([{url:base,name:'legacy-fixture',value:'yes',httpOnly:true}]);
    await db.prepare('INSERT INTO avatar_wallets(user_id,gold,starter_avatar_id,equipped_avatar_id) VALUES(?,42,0,0)').bind('fixture-existing').run();
    await db.prepare("INSERT INTO avatar_ownership(user_id,avatar_id,mutation,applied) VALUES(?,0,'fixture',1)").bind('fixture-existing').run();
    await settings.reload();
    await expect(settings.locator('#ktAccount')).toContainText('1435 · 27戦');
    expect((await (await reopened.request.get(base+'/api/me')).json()).authProvider).toBe('chatgpt');
    expect((await cookie(reopened)).value).toBe(aCookie.value);
    expect((await (await reopened.request.get(base+'/api/avatar-shop')).json()).gold).toBe(42);
    const spare=await browser.newContext({ignoreHTTPSErrors:true,locale:'ja-JP',viewport:{width:320,height:675}});
    const target=await browser.newContext({ignoreHTTPSErrors:true,locale:'ja-JP',viewport:{width:390,height:844}});
    const untouched=await browser.newContext({ignoreHTTPSErrors:true,locale:'ja-JP',viewport:{width:390,height:844}});
    const showTransfer=async context=>{
      const page=await context.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base+table);
      await expect(page.locator('#ktAccount')).toContainText('1000');
      await page.getByRole('button',{name:'設定',exact:true}).click();
      await page.locator('#ktTransferOpen').click();
      await expect(page.locator('#ktTransfer')).toBeVisible();
      return page;
    };
    const sender=await showTransfer(spare);
    await sender.locator('#ktTransferIssueOpen').click();
    await expect(sender.locator('#ktTransferCode')).toHaveValue(/^[A-Z2-9]{4}(?:-[A-Z2-9]{4}){3}$/);
    const transferCode=await sender.locator('#ktTransferCode').inputValue();
    const spareId='tarot:guest:'+require('node:crypto').createHash('sha256').update((await cookie(spare)).value).digest('hex');
    await db.prepare('UPDATE profiles SET rating=1265,games=9 WHERE user_id=?').bind(spareId).run();
    await db.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES(?,88)').bind(spareId).run();
    if(process.env.KT_TEST_SHOTS)await sender.screenshot({path:process.env.KT_TEST_SHOTS+'/guest-transfer-320.png'});
    expect(await sender.locator('#ktTransfer').evaluate(node=>node.scrollWidth===node.clientWidth)).toBe(true);
    const receiver=await showTransfer(target);
    await receiver.locator('#ktTransferReceiveOpen').click();
    await expect(receiver.locator('#ktTransferInput')).toBeFocused();
    await receiver.locator('#ktTransferInput').fill('FFFF-FFFF-FFFF-FFFF');
    await receiver.locator('#ktTransferReceive').click();
    await expect(receiver.locator('#ktTransferStatus')).toContainText('このコードは使えません');
    await receiver.locator('#ktTransferInput').fill(transferCode.toLowerCase().replaceAll('-',' '));
    await receiver.locator('#ktTransferReceive').click();
    await expect(receiver.locator('#ktTransferStatus')).toContainText('引き継ぎが完了しました');
    await expect(receiver.locator('#ktAccount')).toContainText('1265 · 9戦');
    expect((await (await target.request.get(base+'/api/avatar-shop')).json()).gold).toBe(88);
    expect((await (await spare.request.get(base+'/api/avatar-shop')).json()).gold).toBe(88);
    const replay=await showTransfer(untouched);
    await replay.locator('#ktTransferReceiveOpen').click();
    await replay.locator('#ktTransferInput').fill(transferCode);
    await replay.locator('#ktTransferReceive').click();
    await expect(replay.locator('#ktTransferStatus')).toContainText('このコードは使えません');
    if(process.env.KT_TEST_SHOTS)await replay.screenshot({path:process.env.KT_TEST_SHOTS+'/guest-transfer-390.png'});
    expect(authRequests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    if (process.env.KT_TEST_DEBUG) console.error(errors);
    await browser?.close();
    if(proxy)await new Promise(r=>proxy.close(r));
    await mf.dispose();
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});
