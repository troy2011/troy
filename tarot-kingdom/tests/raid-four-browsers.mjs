// Local-only end-to-end QA. Run from any directory: node tests/raid-four-browsers.mjs
// One HTTPS origin, four isolated Chrome contexts with the real guest-session,
// raid HTTP/router, room rules and table UI. Only nondeterministic inputs and
// board setup are fixtures; no mocked browser/API responses, all non-loopback requests blocked.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,rmSync,statSync,existsSync,createReadStream} from 'node:fs';
import https from 'node:https';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname,extname,join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {startCompetitionRound} from '../server/raid-competition.mjs';

const checkout=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(join(checkout,'package.json'));
const {chromium}=require('playwright');
const {handleApi}=await import(join(checkout,'server/api.mjs'));
const {createGuestSession,readGuestIdentity}=await import(join(checkout,'server/guest-session.mjs'));
const {raidOilDay}=await import(join(checkout,'server/raid-oil.mjs'));
const {serveRaidGuide}=await import(join(checkout,'server/raid-guide.mjs'));

const db=new DatabaseSync(':memory:');
for(const file of readdirSync(join(checkout,'drizzle')).filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync(join(checkout,'drizzle',file),'utf8'));
for(let i=1;i<=9;i++)db.prepare('INSERT INTO kraken_encounters VALUES(?,?,1)').run('fixture-hunter','win-'+i);
const d1={prepare(query){
  return {
    bind(...values){this.values=values;return this;},
    exec(method){const args=this.values??[];return db.prepare(query)[method](...(query.includes('?1')?[Object.fromEntries(args.map((v,i)=>['?'+(i+1),v]))]:args));},
    first(){return this.exec('get')??null;},all(){return {results:this.exec('all')};},run(){return this.exec('run');},
    batchResult(){return /^SELECT/i.test(query.trim())?this.all():{meta:{changes:Number(this.run().changes)}};}
  };
},async batch(statements){db.exec('BEGIN');try{const result=statements.map(s=>s.batchResult());db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}};
const now=Date.now;
let base;
const tmp=mkdtempSync(join(tmpdir(),'raid-four-browsers-'));
const key=join(tmp,'key'),cert=join(tmp,'cert');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
const pub=join(checkout,'public'), errors=[];
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.avif':'image/avif','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff':'font/woff','.woff2':'font/woff2','.woff':'font/woff','.webmanifest':'application/manifest+json'};
const server=https.createServer({key:readFileSync(key),cert:readFileSync(cert)},async (req,res)=>{
  try {
    const url=new URL(req.url,base);
    if(url.pathname.startsWith('/api/')||url.pathname==='/tarot-kingdom-raid-guide.html'){
      const chunks=[];for await(const part of req)chunks.push(part);
      const request=new Request(url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined});
      const identity=await readGuestIdentity(request,d1,{browserLinks:true});
      const out=url.pathname==='/tarot-kingdom-raid-guide.html'?await serveRaidGuide(request,d1,{enabled:true,identity,readGuide:()=>readFileSync(join(checkout,'server/assets/kraken-raid-field-guide.html'),'utf8')})
        :url.pathname==='/api/guest-session'?await createGuestSession(request,d1,identity)
        :url.pathname==='/api/tabletop-release'?Response.json({id:'raid-four-client-test',protocol:1})
        :await handleApi(request,d1,{identity,guestAvailable:true,raidPreview:true,raidCompetition:true,raidNow:now,raidDamageRandom:()=>.5,christmasRandom:()=>.999,krakenRandom:()=>.999});
      if(process.env.RAID_TEST_HTTP)console.log(req.method,url.pathname,out.status);
      res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));return;
    }
    const file=resolve(pub,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(pub+sep)||!existsSync(file)||!statSync(file).isFile()){
      res.writeHead(404);res.end();return;
    }
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});
    createReadStream(file).pipe(res);
  }catch(e){errors.push(e.stack);if(!res.headersSent)res.writeHead(500);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
base='https://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote','--disable-back-forward-cache']});
const contextOptions={serviceWorkers:'block',ignoreHTTPSErrors:true,viewport:{width:390,height:844},locale:'ja-JP',reducedMotion:'reduce'};
const contexts=[], pages=[];
const isolated=async (storageState)=>{
  const ctx=await browser.newContext({...contextOptions,storageState});
  await ctx.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  return ctx;
};
const table='/tarot-kingdom-table.html';
const stored=code=>db.prepare('SELECT * FROM rooms WHERE code=?').get(code);
const change=(code,fn)=>{const old=stored(code),room=JSON.parse(old.state);fn(room);
  const updated=db.prepare('UPDATE rooms SET state=?,revision=revision+1 WHERE code=? AND revision=?').run(JSON.stringify(room),code,old.revision);
  assert.equal(updated.changes,1);return room;
};
const json=async(promise, label='API')=>{const res=await promise;const data=await res.json();assert.ok(res.ok(),label+' '+res.status()+' '+JSON.stringify(data));return data;};
const get=(client,path)=>json(client.request.get(base+path),path);
const post=(client,path,data)=>json(client.request.post(base+path,{data,headers:{origin:base}}),path);
const wallet=async client=>(await get(client,'/api/avatar-shop')).gold;
const until=async(fn,what,ms=15000)=>{
  const t=Date.now()+ms;let last;
  while(Date.now()<t){try{if(await fn())return;}catch(e){last=e;}await new Promise(r=>setTimeout(r,90));}
  throw Error('Timed out: '+what+(last?' '+last.message:''));
};
const vis=async(page,selector)=>page.locator(selector).first().waitFor({state:'visible',timeout:15000});
const newPage=async ctx=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.stack));return p;};
async function visitShipyard(page,raidActive){
  await page.locator('#ktShopOpen').click();
  await page.locator('[data-shop-destination=ktShipyardRoom]').click();
  await vis(page,'#ktShipyardRoom .kt-stock-card');
  const line=page.locator('#ktShipyardRaidLine');
  assert.equal(await line.isVisible(),true);
  assert.equal(await line.innerText(),'船を集めるほど砲撃が強くなるぞ。');
  if(process.env.QA_FLEET){
    await page.locator('#ktShipyardRoom .kt-stock-card').first().click();
    const detail=await page.locator('#ktShopItemBody').innerText();
    assert.match(detail,/レイド得意技　/);assert.doesNotMatch(detail,/新ルールで出航|各局1回/);
    await page.locator('#ktShopItemClose').click();
  }
  if(process.env.KT_RELEASE_SHOTS&&raidActive)await page.screenshot({path:process.env.KT_RELEASE_SHOTS+'/shipyard-'+page.viewportSize().width+'.png'});
  await page.locator('#ktShipyardRoom [data-shop-back]').click();
  await page.locator('#ktShopHubClose').click();
}
const card=(id,num,suit,major=false)=>({id,num,suit,major});
const seq=[card('fx3',3,'wand'),card('fx4',4,'cup'),card('fx5',5,'sword'),card('fx6',6,'coin'),card('fx7',7,'wand')];
const board=(room,turn,hands)=>{
  const r=room.match.round;
  r.phase='play';r.players.forEach((p,i)=>p.hand=hands[i]);r.turn=turn;r.field={plays:[]};r.passed=[];
  r.trashBy=null;r.giveTo=null;r.lockSuit=null;r.cut=false;r.back=false;r.events=[];r.lastPlay=null;r.openingWin=null;
  room.match.lastResult=null;room.match.over=false;
};
const clickCards=async (page,ids)=>{
  const play=page.locator('#ktPlay');
  for(const id of ids)await page.locator(`#ktHand [data-card="${id}"]`).click({timeout:12000});
  await play.click({timeout:12000});
};
const waitHp=async(want,active=pages)=>Promise.all(active.map(p=>p.waitForFunction(n=>document.querySelector('#ktRaidHudMeter')?.value===n,want,{timeout:16000})));
let roomCode;
try {
  // Create genuine, separate guest cookies. Check profiles and unique sessions
  // before the UI enters the raid through its ordinary modal and invite link.
  const ids=[], names=['試験キャプテン','試験二番','試験三番','試験四番'];
  for(const name of names){
    const c=await isolated();contexts.push(c);
    await c.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:first-voyage-intro','1'));
    await post(c,'/api/guest-session',{});
    await post(c,'/api/profile',{name});
    const token=(await c.cookies()).find(k=>k.name==='__Host-kt-guest').value;
    ids.push('tarot:guest:'+createHash('sha256').update(token).digest('hex'));
    assert.equal((await get(c,'/api/me')).user.name,name);
    pages.push(await newPage(c));
  }
  if (process.env.QA_CPU_ONLY) {
    for(const seats of [3,4]){
      const c=contexts[seats-3],p=pages[seats-3];
      p.on('pageerror',e=>console.error('PAGEERROR',e.stack));
      p.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text())});
      p.on('response',async r=>{if(r.url().includes('/api/rooms') && r.status()>=400)console.error('HTTP',r.status(),r.url(),await r.text())});
      await p.goto(base+table+'?lang=ja#cpu');
      await p.locator('input[name="ktSeats"][value="'+seats+'"]').check();
      await p.locator('#ktRatedCpu').click();
      try {
        await vis(p,'#ktTable');
        await vis(p,'#ktHand [data-card]');
        await vis(p,'#ktSeatLeft .kt-seat-portrait, #ktSeatRight .kt-seat-portrait');
        const code=new URL(p.url()).searchParams.get('room');
        await p.reload();
        await vis(p,'#ktHand [data-card]');
        assert.equal(new URL(p.url()).searchParams.get('room'),code);
        await vis(p,'#ktSeatLeft .kt-seat-portrait, #ktSeatRight .kt-seat-portrait');
        assert.equal((await get(c,'/api/rooms/'+code)).seats,seats);
        console.log('PASS CPU '+seats+' opens and resumes with cards and avatars');
      } catch (e){console.error('CPU '+seats+' UI:',await p.locator('#ktOnlineStatus, #ktRatedCpuStatus, #ktRound, #ktMe').allTextContents());throw e;}
    }
    assert.deepEqual(errors,[]);
    process.exitCode=0;
  } else {
  assert.equal(new Set(ids).size,4);
  if(process.env.QA_FLEET){
    for(const [seat,shipId] of ['swallow','queen-anne','pirate-santa-ship'].entries()){
      db.prepare('INSERT INTO ship_ownership(user_id,ship_id,mutation,applied) VALUES(?,?,?,1)').run(ids[seat],shipId,'fixture-'+seat);
      const shop=await post(contexts[seat],'/api/ship-shop',{action:'equip',shipId});
      assert.equal(shop.equippedShipId,shipId);
    }
  }
  await pages[0].goto(base+table+'?lang=ja&raid=1');
  await pages[0].waitForFunction(()=>document.querySelector('#ktAccount')?.textContent.includes('1000'));
  await until(async()=>(await get(contexts[0],'/api/kraken-raid?entrance=1')).open===false,'no active raid');
  assert.equal(await pages[0].locator('#ktRaidEntry').isVisible(),false);
  assert.equal(await pages[0].locator('#ktRaidDialog').evaluate(e=>e.open),false);
  assert.equal((await contexts[0].request.get(base+'/tarot-kingdom-raid-guide.html?lang=ja',{maxRedirects:0})).status(),302);
  if(process.env.RAID_ONLINE_SHOT){
    await pages[0].locator('[data-tavern-mode=online]').click();
    await vis(pages[0],'#ktCreateRoom');
    await pages[0].locator('#ktNickname').blur();
    await pages[0].screenshot({path:process.env.RAID_ONLINE_SHOT});
  }
  for(const [route,photo,selector] of [
    [table+'?lang=ja#cpu',process.env.RAID_CPU_SHOT,'#ktRatedCpu'],
    ['/tarot-kingdom-table-rules.html',process.env.RAID_RULES_SHOT,'.nv-rule-link']
  ]){
    const review=await newPage(contexts[0]);
    for(const [width,height] of [[390,844],[320,568]]){
      await review.setViewportSize({width,height});
      await review.goto(base+route);
      await vis(review,selector);
      assert.ok(await review.locator(selector).first().evaluate(el=>el.getBoundingClientRect().height>=44));
      assert.ok(await review.locator('body').evaluate(el=>el.scrollWidth<=innerWidth+1));
      if(route.includes('rules'))assert.equal(await review.locator('.nv-rule-index').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
      if (width===390&&photo)await review.screenshot({path:photo});
    }
    if (route.includes('rules')){
      await review.locator('.nv-rule-link[data-rule=reply]').click();
      await vis(review,'#reply[open]');
      await review.locator('#reply [data-rule-close]').click();
      assert.equal(await review.locator('#reply').evaluate(e=>e.open),false);
    }
    await review.close();
  }
  for(const width of [320,390]){
    const page=await newPage(contexts[0]);
    await page.setViewportSize({width,height:844});
    await page.goto(base+table+'?lang=ja');
    await page.locator('#ktTavernSettings').click();
    const settings=page.locator('#ktSettingsDialog');
    assert.equal(await settings.locator('#ktSettingsPlayTitle').innerText(),'対戦の設定');
    assert.equal(await settings.locator('#ktSettingsAccountTitle').innerText(),'船長の情報');
    const sound=settings.locator('#nvSoundSetting'), checked=await sound.isChecked();
    await sound.click();assert.notEqual(await sound.isChecked(),checked);
    await sound.click();assert.equal(await sound.isChecked(),checked);
    assert.ok(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await settings.evaluate(async()=>{const font=await document.fonts.load('800 16px "Troy Board Display Serif"','船長の情報');return font.length===1 && font[0].status==='loaded';}));
    if(process.env.KT_SETTINGS_SHOT&&width===390)await page.screenshot({path:process.env.KT_SETTINGS_SHOT});
    await page.close();
  }
  console.log('PASS settings split into match and captain sections on 320px and 390px');
  await pages[0].goto(base+table+'?lang=ja');
  await visitShipyard(pages[0],false);
  db.prepare('INSERT INTO kraken_encounters VALUES(?,?,1)').run('fixture-hunter','win-10');
  await get(contexts[0],'/api/kraken-raid'); // allocate the tenth win through the real endpoint

  db.prepare('INSERT INTO kraken_raid_callers (threshold,display_name) VALUES(?,?)').run(10,'テスト船長');
  const tableWithLang=table+'?lang=ja';
  await pages[0].goto(base+tableWithLang);
  await vis(pages[0],'#ktRaidOpen');
  assert.match(await pages[0].locator('#ktRaidOpen').innerText(),/号外！[\s\S]*クラーケン襲来 · Lv1[\s\S]*テスト船長/);
  const poster=pages[0].locator('#ktRaidOpen');
  assert.equal(await poster.locator('#ktRaidEntryCaller').innerText(),'犯人：テスト船長');
  const longName='海を渡るとても長い名前のテスト船長候補';
  db.prepare('UPDATE kraken_raid_callers SET display_name=? WHERE threshold=?').run(longName,10);
  for(const [width,height] of [[320,568],[390,844]]){
    await pages[0].setViewportSize({width,height});await pages[0].reload();
    await vis(pages[0],'#ktRaidOpen');
    await visitShipyard(pages[0],true);
    await poster.click();
    await vis(pages[0],'#ktRaidDialog[open]');
    const fits=await pages[0].locator('.kt-raid-royal').evaluate(frame=>{
      const box=frame.getBoundingClientRect(),copy=frame.querySelector('#ktRaidKingAppeal').getBoundingClientRect();
      return copy.right<box.right-8&&copy.bottom<=box.bottom&&copy.top>=box.top&&getComputedStyle(frame,'::after').backgroundImage.includes('king-portrait');
    });
    assert.ok(fits,'royal appeal fits inside right border at '+width);
    if(process.env.KT_RELEASE_SHOTS)await pages[0].screenshot({path:process.env.KT_RELEASE_SHOTS+'/warrant-'+width+'.png'});
    await pages[0].locator('#ktRaidDialog .kt-raid-return').click();
    assert.equal(await poster.locator('#ktRaidEntryCaller').textContent(),'犯人：'+longName);
    assert.ok(await poster.evaluate(el=>{
      const label=el.querySelector('#ktRaidEntryCaller'), heading=el.querySelector('small');
      const box=el.getBoundingClientRect(), line=label.getBoundingClientRect();
      const style=getComputedStyle(label);
      return parseFloat(getComputedStyle(heading).fontSize)>=24 && style.whiteSpace==='nowrap' &&
        style.textOverflow==='ellipsis' && line.right<box.left+box.width*.74 && label.title===label.textContent;
    }));
    if(process.env.RAID_ALERT_SHOT&&width===390)await pages[0].screenshot({path:process.env.RAID_ALERT_SHOT});
  }
  db.prepare('UPDATE kraken_raid_callers SET display_name=? WHERE threshold=?').run('テスト船長',10);
  await pages[0].reload();await vis(pages[0],'#ktRaidOpen');
  await pages[0].locator('#ktRaidOpen').click();
  await vis(pages[0],'#ktRaidDialog[open]');
  assert.equal(await pages[0].locator('#ktRaidDialog .kt-raid-caller').innerText(),'場を流すか、5枚役で砲撃！');
  assert.equal(await pages[0].locator('#ktRaidKingAppeal').innerText(),'「札勝負はいつも通りじゃ。追いつかれる前に撃て！油は毎日満タンに戻るぞ。」');
  const eventText=await pages[0].locator('#ktRaidDialog').innerText();
  assert.match(eventText,/WANTED[\s\S]*王様からの異例の呼びかけ[\s\S]*全員敗北[\s\S]*自分だけ敗北/);
  assert.doesNotMatch(eventText,/撃退数|出現条件|次のレイド|討伐回数/);
  assert.equal(await pages[0].locator('#ktRaidGuideLink').getAttribute('href'),'/tarot-kingdom-raid-guide.html?lang=ja');
  assert.ok(await pages[0].locator('#ktRaidGuideLink').isVisible());
  const guideResponse=await contexts[0].request.get(base+'/tarot-kingdom-raid-guide.html?lang=ja');
  assert.equal(guideResponse.status(),200);assert.match(await guideResponse.text(),/出航から討伐まで/);assert.doesNotMatch(await guideResponse.text(),/10の倍数|5回撃退|each time the community reaches/);
  const guideReturn=await newPage(contexts[0]);
  await guideReturn.goto(base+'/tarot-kingdom-raid-guide.html?lang=ja');
  assert.equal(await guideReturn.locator('.quick-counters a').count(),3);
  await guideReturn.setViewportSize({width:320,height:568});
  const guideText=await guideReturn.locator('main').innerText();
  assert.match(guideText,/8カットか5枚役/);
  assert.match(guideText,/その次に場が流れるまで/);
  assert.match(guideText,/オーラス初回にJPのチャンス/);
  assert.doesNotMatch(guideText,/第1〜3局で5枚役|第4局：当たれば丸ごとJP/);
  assert.doesNotMatch(guideText,/999|360|5〜12秒|最大12|150ポイント/);
  assert.ok(await guideReturn.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await guideReturn.locator('#language').click();
  const englishGuide=await guideReturn.locator('main').innerText();
  assert.match(englishGuide,/You have until the next clear to respond/);
  assert.match(englishGuide,/their first deal has a chance of a jackpot/);
  assert.doesNotMatch(englishGuide,/earlier rule|round-four draw|Points and the fourth-round jackpot|in rounds 1–3 gives you a chance at a jackpot in round 4/i);
  assert.doesNotMatch(englishGuide,/999|360|150 per person/);
  assert.ok(await guideReturn.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await guideReturn.locator('#language').click();
  await guideReturn.locator('.quick-counters a[href="#charge"]').click();
  assert.equal(new URL(guideReturn.url()).hash,'#charge');
  await guideReturn.goto(base+'/tarot-kingdom-raid-guide.html?lang=ja');
  if(process.env.RAID_GUIDE_SHOT)await guideReturn.screenshot({path:process.env.RAID_GUIDE_SHOT});
  const normalContexts=await Promise.all([isolated(),isolated()]);
  for(const [i,c] of normalContexts.entries()){
    await c.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:first-voyage-intro','1'));
    await post(c,'/api/guest-session',{});
    await post(c,'/api/profile',{name:'通常の試験'+i});
  }
  const standardEntry=await newPage(normalContexts[0]);
  const standardJoin=await newPage(normalContexts[1]);
  for(const [width,height] of [[390,844],[320,568]]){
    await standardEntry.setViewportSize({width,height});
    await standardEntry.goto(base+tableWithLang);
    await standardEntry.locator('[data-tavern-mode=online]').click();
    await vis(standardEntry,'#ktCreateRoom');
    assert.ok(await standardEntry.locator('#ktSetup').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await standardEntry.locator('#ktJoinRoom').evaluate(el=>el.getBoundingClientRect().height>=44));
    assert.ok(await standardEntry.locator('#ktCreateRoom').evaluate(el=>{
      const position=id=>document.querySelector(id).getBoundingClientRect().top;
      return position('.kt-room-rule')<position('.kt-online-name')&&position('.kt-online-name')<el.getBoundingClientRect().top&&position('#ktJoinRoom')>el.getBoundingClientRect().bottom&&getComputedStyle(el).fontFamily.includes('Troy Board Display Serif');
    }));
    await standardEntry.locator('#ktNickname').fill('試験船長');
  }
  await standardEntry.locator('#ktCreateRoom').click();
  await vis(standardEntry,'#ktRoomCode');
  assert.equal(await standardEntry.locator('#ktLobby').getAttribute('data-raid-lobby'),null);
  const standardCode=(await standardEntry.locator('#ktRoomCode').textContent()).trim();
  await standardJoin.goto(base+tableWithLang);
  await standardJoin.locator('[data-tavern-mode=online]').click();
  await standardJoin.locator('#ktJoinCode').fill(standardCode);
  await standardJoin.locator('#ktJoinRoom').click();
  await vis(standardJoin,'#ktRoomCode');
  assert.equal((await standardJoin.locator('#ktRoomCode').textContent()).trim(),standardCode);
  await standardEntry.close();
  await standardJoin.close();
  console.log('PASS ordinary online room creation and code join through native controls');
  for(const seats of [3,4]){
    const c=await isolated();
    await c.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:first-voyage-intro','1'));
    await post(c,'/api/guest-session',{});
    await post(c,'/api/profile',{name:'CPU試験'+seats});
    const page=await newPage(c);
    await page.goto(base+tableWithLang+'&mode=cpu&seats='+seats);
    await vis(page,'#ktTable');
    const code=new URL(page.url()).searchParams.get('room');
    assert.match(code,/^[A-Z0-9]{6}$/);
    const first=await get(c,'/api/rooms/'+code);
    assert.equal(first.status,'playing');
    assert.equal(first.members.filter(member=>member.cpu).length,seats-1);
    assert.ok(first.match.round.players[0].hand.length>0);
    await page.reload();
    await vis(page,'#ktTable');
    assert.equal(new URL(page.url()).searchParams.get('room'),code);
    assert.ok((await get(c,'/api/rooms/'+code)).match.round.players[0].hand.length>0);
    await c.close();
  }
  console.log('PASS ordinary 3/4-seat rated CPU games deal cards and resume by reloading with raid active');


  await guideReturn.locator('a[data-return]').first().click();
  await vis(guideReturn,'#ktRaidDialog[open]');
  await guideReturn.setViewportSize({width:320,height:568});
  const small=guideReturn.locator('#ktRaidDialog');
  assert.ok(await small.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await guideReturn.locator('#ktRaidSail').scrollIntoViewIfNeeded();
  assert.ok(await guideReturn.locator('#ktRaidSail').evaluate(el=>{const {top,bottom}=el.getBoundingClientRect();return top>=0&&bottom<=innerHeight;}));
  const english=await newPage(contexts[0]);await english.setViewportSize({width:320,height:568});
  await english.goto(base+table+'?raid=1&lang=en');
  await vis(english,'#ktRaidDialog[open]');
  assert.match(await english.locator('#ktRaidDialog').innerText(),/ROYAL PROCLAMATION[\s\S]*everyone loses/);
  assert.ok(await english.locator('#ktRaidDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await english.close();
  for(const page of [pages[0],guideReturn]){
    assert.ok(await page.locator('.kt-raid-royal').evaluate(panel=>{
      const edge=getComputedStyle(panel,'::after'), box=panel.getBoundingClientRect();
      const quote=panel.querySelector('#ktRaidKingAppeal').getBoundingClientRect();
      return edge.backgroundImage.includes('king-portrait') && parseFloat(edge.width)>0 &&
        quote.right<box.right && quote.left>box.left && quote.bottom<=box.bottom;
    }));
  }
  if(process.env.RAID_EVENT_SMALL_SHOT)await guideReturn.locator('.kt-raid-royal').screenshot({path:process.env.RAID_EVENT_SMALL_SHOT});
  await pages[0].locator('.kt-raid-royal img').evaluate(img=>img.decode());
  await guideReturn.close();
  if(process.env.RAID_EVENT_SHOT)await pages[0].screenshot({path:process.env.RAID_EVENT_SHOT});

  await pages[0].locator('#ktRaidCoop').click();
  await vis(pages[0],'#ktRoomCode');
  assert.equal(await pages[0].locator('#ktLobby').getAttribute('data-raid-lobby'),'');
  for(const width of [320,390]){
    await pages[0].setViewportSize({width,height:844});
    assert.ok(await pages[0].locator('#ktLobby').evaluate(el=>{
      const box=sel=>el.querySelector(sel).getBoundingClientRect();
      return box('.nv-companion-title').bottom<=box('.kt-raid-lobby-art').top &&
        box('.kt-raid-lobby-art').bottom<=box('.kt-lobby-heading').top &&
        el.scrollWidth<=el.clientWidth+1 && box('#ktRoomCode').right<box('#ktRoomCapacity').left &&
        getComputedStyle(el.querySelector('.nv-companion-title'),'::before').backgroundSize==='contain';
    }));
  }
  assert.equal(await pages[0].locator('#ktRoomMembers .nv-seat-vacant').count(),3);
  assert.ok(await pages[0].locator('#ktRoomMembers').evaluate(el=>new Set([...el.children].map(li=>li.getBoundingClientRect().top)).size===1));

  if(process.env.RAID_CREW_SHOT)await pages[0].screenshot({path:process.env.RAID_CREW_SHOT});
  roomCode=(await pages[0].locator('#ktRoomCode').textContent()).trim();
  assert.match(roomCode,/^[0-9]{6}$/);
  const roomApi='/api/rooms/'+roomCode;
  await contexts[0].grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
  await pages[0].bringToFront();
  await pages[0].locator('#ktCopyRoom').click();
  const invite=await pages[0].evaluate(()=>navigator.clipboard.readText());
  assert.equal(invite,base+table+'?room='+roomCode);
  // Use the real copy link, and also paste only the room code in the shared join field.
  for(let i=1;i<4;i++){
    if(i===2){
      await contexts[i].grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
      await pages[i].bringToFront();
      await pages[i].goto(base+tableWithLang);
      await pages[i].locator('[data-tavern-mode=online]').click();
      const input=pages[i].locator('#ktJoinCode');
      assert.equal(await input.getAttribute('inputmode'),'numeric');
      assert.equal(await input.getAttribute('type'),'text');
      await pages[i].evaluate(code=>navigator.clipboard.writeText(code),roomCode);
      await input.focus();await pages[i].keyboard.press('Control+v');
      assert.equal(await input.inputValue(),roomCode);
      await pages[i].locator('#ktJoinRoom').click();
    }else await pages[i].goto(invite);
    await vis(pages[i],'#ktRoomCode');
    assert.equal((await pages[i].locator('#ktRoomCode').textContent()).trim(),roomCode);
  }
  await until(async()=>/4\/4/.test(await pages[0].locator('#ktRoomCapacity').textContent()),'host latest lobby with four humans');
  await pages[0].locator('#ktRoomStart').click();
  await Promise.all(pages.map(p=>vis(p,'#ktTable')));
  await waitHp(15000);
  const launched=await Promise.all(contexts.map(c=>get(c,roomApi)));
  // Version 2 adds 5% to the four-player five-minute approach. Older saved clocks are tested below.
  assert.equal(JSON.parse(stored(roomCode).state).raid.voyageClockVersion,2);
  assert(launched.every(v=>v.status==='playing'&&v.raid.clock.totalMs===315000&&v.members.length===4&&!v.members.some(m=>m.cpu)));
  console.log('PASS entrance/caller/guide, invite, four guest cookies, host UI start, shared initial 15000 HP / 315-second approach (voyage clock v2)');

  if(process.env.QA_FLEET){
    const {runFleetBrowser}=await import('./raid-fleet-browser.mjs');
    await runFleetBrowser({pages,roomCode,change,stored,now,board,card,clickCards,invite,vis,until});
    assert.deepEqual(errors,[]);
  }else if(process.env.QA_JACKPOT){
    const p=pages[0], winner='jp-winner';
    await Promise.all(pages.slice(0,3).map(p=>p.emulateMedia({reducedMotion:'no-preference'})));
    await p.setViewportSize({width:390,height:844});
    await pages[1].setViewportSize({width:320,height:568});
    const roster=[[card(winner,10,'cup')],[card('jp-two',3,'coin')],[card('jp-three',4,'cup')],[card('jp-four',5,'wand')]];
    const fixture=(played,jp)=>change(roomCode,r=>{
      board(r,0,roster);
      r.match.played=played;r.match.roundIndex=played;r.match.dealer=played;r.match.round.dealer=played;
      r.match.repeats=0;r.match.chips=[117,1,1,1];
      r.raid.clock={totalMs:300000,remainingMs:290000,anchorMs:now()+16000,oilSeats:[0]};
      const c=r.raid.competition;c.roles=3;
      startCompetitionRound(r,()=>0);
      if(jp){assert.equal(c.jp,'active');assert.equal(c.jpRound,4);c.jpPot=45;}
    });
    fixture(2,false);
    await Promise.all(pages.map(p=>p.waitForFunction(()=>/第3局/.test(document.querySelector('#ktRound').textContent))));
    assert.equal(await p.locator('.kt-jp-mark').isVisible(),false);
    fixture(3,true);
    await p.locator('.kt-jp-cinematic[data-stage="locked"]').waitFor({state:'visible'});
    await p.locator('.kt-jp-cinematic[data-stage="opened"]').waitFor({state:'visible'});
    assert.ok(await p.locator('.kt-jp-open').evaluate(img=>img.complete&&img.naturalWidth>0));
    assert.equal(await p.locator('.kt-jp-chain').count(),8);
    if(process.env.RAID_JP_SHOTS)await p.screenshot({path:join(process.env.RAID_JP_SHOTS,'01-jackpot-chest.png')});
    await Promise.all(pages.map(p=>p.locator('#ktRaidScene[data-jp-sea=gold]').waitFor({state:'attached'})));
    await p.locator('.kt-jp-cinematic').waitFor({state:'detached'});
    for(const v of pages){
      await vis(v,'.kt-jp-mark');assert.equal(await v.locator('.kt-jp-number').textContent(),'45');
      assert.ok(await v.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    assert.ok(await pages[1].evaluate(()=>{
      const pot=document.querySelector('.kt-jp-compact-count').getBoundingClientRect();
      const settings=document.getElementById('ktSettings').getBoundingClientRect();
      return pot.width>0 && pot.right<settings.left && !document.querySelector('.kt-jp-pot').getClientRects().length;

    }));
    assert.ok(await p.locator('.kt-raid-offshore').evaluate(el=>getComputedStyle(el,'::before').opacity==='1'));
    const restored=await newPage(contexts[1]);
    await restored.goto(invite);await vis(restored,'.kt-jp-mark');
    assert.equal(await restored.locator('.kt-jp-cinematic').count(),0);
    await restored.close();
    if(process.env.RAID_JP_SHOTS){
      await p.screenshot({path:join(process.env.RAID_JP_SHOTS,'02-jackpot-board.png')});
      await pages[1].screenshot({path:join(process.env.RAID_JP_SHOTS,'02-jackpot-compact.png')});
    }
    const accepted=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith(roomApi+'/action')&&r.ok());
    await clickCards(p,[winner]);
    const got=await (await accepted).json();
    assert.equal(got.raid.roundAward.bonus,50);
    assert.equal(got.raid.roundAward.winner,0);
    await Promise.all(pages.map(p=>vis(p,'.kt-jp-cinematic[data-stage="paid"] .kt-jp-claim')));
    await p.waitForFunction(()=>document.querySelector('.kt-jp-claim strong')?.textContent==='+50');
    assert.match(await p.locator('.kt-jp-claim b').textContent(),/あなたが総取り/);
    assert.match(await pages[1].locator('.kt-jp-claim b').textContent(),new RegExp(names[0]));
    if(process.env.RAID_JP_SHOTS)await p.screenshot({path:join(process.env.RAID_JP_SHOTS,'03-jackpot-claim.png')});
    await Promise.all(pages.map(p=>vis(p,'#ktDialog:not([hidden])')));
    assert.equal((await get(contexts[1],roomApi)).raid.roundAward.bonus,50);
    assert.deepEqual(errors,[]);
    console.log('PASS final-dealer JP on the fourth deal without repeats: two chest poses, fragmented chains, golden sea, refresh without replay, real winning action pays exactly 50 and all viewers see the right winner');
  } else {
  change(roomCode,r=>{
    board(r,0,[[...seq,card('hq',13,'cup')],[card('second',10,'wand')],[card('third',11,'cup')],[card('fourth',12,'coin')]]);
    r.raid.clock={totalMs:300000,remainingMs:290000,anchorMs:now()+2000,oilSeats:[0]};
  });
  await clickCards(pages[0],seq.map(c=>c.id));
  await until(async()=>(await get(contexts[0],roomApi)).raid.damage===25,'real five-card cannon accepted');
  await waitHp(14975);
  const volley=await Promise.all(contexts.map(c=>get(c,roomApi)));
  assert.deepEqual(volley.map(v=>v.raid.damage),[25,0,0,0]);
  assert(volley.every(v=>!Object.hasOwn(v.raid,'multiplier')));
  console.log('PASS volley persisted +25 only to shooter, synchronized 14975 HP on all four UIs');

  const reopen=await isolated(await contexts[2].storageState());
  const rejoin=await newPage(reopen);
  await pages[2].close();pages[2]=rejoin;
  assert.equal((await get(reopen,'/api/me')).user.name,names[2]);
  await rejoin.goto(invite);await vis(rejoin,'#ktTable');
  await waitHp(14975,[rejoin]);
  assert.equal((await get(reopen,roomApi)).code,roomCode);
  console.log('PASS restored browser context reconnects under same guest cookie to the active four-seat raid');

  // Give seat four a one-second eligible turn and let the real server poll/tick expire it.
  change(roomCode,r=>{
    board(r,3,[[card('hq2',13,'cup')],[card('s2',10,'wand')],[card('t2',11,'cup')],[card('f2',12,'coin')]]);
    r.raid.clock={totalMs:300000,remainingMs:250000,anchorMs:now()-1500,oilSeats:[3]};
    r.raid.oil[3]=1000;
    r.raid.competition.normal[3]=35; // previously earned; departure must forfeit it
  });
  await vis(pages[3],'#ktRaidDepart[open]');
  assert.match(await pages[3].locator('#ktRaidDepartCopy').textContent(),/報酬はもらえません/);
  const afterOil=await get(contexts[0],roomApi);
  assert.equal(afterOil.status,'playing');assert.equal(afterOil.members.length,4);
  assert.equal(afterOil.members.find(m=>m.name===names[3]).departed,true);
  assert.equal(afterOil.match.round.turn,0);
  assert.equal((await get(contexts[3],roomApi)).raid.departed,true);
  for(const p of pages.slice(0,3))assert.equal(await p.locator('#ktRaidDepart').evaluate(d=>d.open),false);
  console.log('PASS oil-out darkens only the fourth browser, preserves three live seats and lets the turn advance');

  change(roomCode,r=>{
    board(r,0,[[card('winner-white7',7,'arcana',true)],[card('lose8',8,'cup')],[card('lose9',9,'coin')],[card('f2',12,'coin')]]);
    r.raid.clock={totalMs:300000,remainingMs:240000,anchorMs:now()+12000,oilSeats:[0]};
    r.match.chips=[117,1,1,1];r.raid.competition.pot=20;
  });
  const payment=pages[0].waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith(roomApi+'/action')&&r.ok());
  await clickCards(pages[0],['winner-white7']);
  const won=await (await payment).json();
  assert.equal(won.status,'finished');assert.equal(won.raid.rewardPoints,6);
  assert.equal(won.raid.roundAward.normal,25);
  await Promise.all(pages.slice(0,3).map(p=>vis(p,'.kt-raid-total')));
  const report=await Promise.all(pages.slice(0,3).map(p=>p.locator('.kt-raid-total').first().textContent()));
  assert(report[0].includes('25 ダメージ')&&report.slice(1).every(s=>s.includes('0 ダメージ')));
  for(const p of pages.slice(0,3))assert.equal(await p.locator('.kt-raid-treasure-value').first().textContent(),'+6');
  if(process.env.RAID_REPORT_SHOT)await pages[0].screenshot({path:process.env.RAID_REPORT_SHOT});
  const other=await Promise.all(contexts.slice(1).map(c=>get(c,roomApi)));
  assert(other.every(v=>v.status==='finished'));
  assert.deepEqual(other.map(v=>v.raid.rewardPoints),[6,6,0]);
  for(let i=0;i<3;i++)assert.equal(await wallet(contexts[0]),6);
  assert.deepEqual(await Promise.all(contexts.map(wallet)),[6,6,6,0]);
  console.log('PASS remaining captain can finish; DOM totals 25/0/0; three crew shares of six from 25 gross, zero for the departed seat');
  // Open two real solo voyages against the same boss, already at 2 HP.
  // Submit potential lethal shots in parallel through the two browser sessions.
  const sides=await Promise.all(contexts.slice(0,2).map(c=>post(c,'/api/kraken-raid',{})));
  assert.notEqual(sides[0].code,sides[1].code);
  assert.equal(sides[0].raid.day,sides[1].raid.day);
  db.prepare(`INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage,settled_at)
    VALUES(?, ?,'N0REAL','Earlier voyages','nameless',100,120,14973,?)`).run(JSON.parse(stored(roomCode).state).raid.day,ids[3],now()-2000);
  for(const side of sides)change(side.code,r=>{
    board(r,0,[[...seq,card('final-extra',13,'cup')],[card('final-a1',10,'wand')],[card('final-a2',11,'cup')],[card('final-a3',12,'coin')]]);
    r.raid.clock={totalMs:120000,remainingMs:110000,anchorMs:now()+10000,oilSeats:[0]};
  });
  const rivals=await Promise.all(contexts.slice(0,2).map(newPage));
  await Promise.all(rivals.map((p,i)=>p.goto(base+tableWithLang+'&room='+sides[i].code)));
  await Promise.all(rivals.map(p=>vis(p,'#ktTable')));await waitHp(2,rivals);
  const sidePath=sides.map(v=>'/api/rooms/'+v.code);
  const fresh=await Promise.all(contexts.slice(0,2).map((c,i)=>get(c,sidePath[i])));
  const acts=fresh.map(v=>({revision:v.revision,actionId:randomUUID(),action:{type:'play',kind:'role',ids:seq.map(c=>c.id)}}));
  const race=await Promise.all(contexts.slice(0,2).map((c,i)=>post(c,sidePath[i]+'/action',acts[i])));
  const outcomes=await Promise.all(contexts.slice(0,2).map((c,i)=>get(c,sidePath[i])));
  // Only the finishing boat plays the last jackpot. The other boat settles immediately.
  const victor=outcomes.findIndex(v=>v.raid.victory);
  assert.notEqual(victor,-1);
  assert.equal(outcomes.filter(v=>v.raid.victory).length,1);
  assert.equal(outcomes[victor].status,'playing');
  assert.equal(outcomes[victor].raid.jackpot.state,'active');
  assert.equal(outcomes[1-victor].status,'finished');
  assert.equal(outcomes[1-victor].raid.outcome,'saved');
  assert.deepEqual(outcomes.map(v=>v.raid.damage).sort((a,b)=>a-b),[0,25]);
  const cleared=await get(contexts[2],'/api/kraken-raid?day='+sides[0].raid.day);
  assert.equal(cleared.hp,0);assert.equal(cleared.totalDamage,15023);assert.equal(cleared.outcome,'saved');
  const winner=race.findIndex(v=>v.raid.damage===25);
  assert.equal(winner,victor);
  await post(contexts[winner],sidePath[winner]+'/action',acts[winner]);
  assert.equal((await get(contexts[2],'/api/kraken-raid?day='+sides[0].raid.day)).totalDamage,15023);
  const finalBoat=sides[winner].code;
  const finalPage=rivals[winner];
  const finalRoom=change(finalBoat,r=>{
    assert.equal(r.raid.finale.kind,'victor');
    board(r,0,[[card('final-win',7,'arcana',true)],[card('last-a',9,'coin')],[card('last-b',11,'cup')],[card('last-c',12,'wand')]]);
  });
  await vis(finalPage,'#ktHand [data-card="final-win"]');
  const paid=finalPage.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith(sidePath[winner]+'/action')&&r.ok());
  await clickCards(finalPage,['final-win']);
  const settlement=await (await paid).json();
  assert.equal(settlement.raid.roundAward.winner,0);
  assert.equal(settlement.raid.roundAward.bonus,finalRoom.raid.competition.jpPot+5);
  assert.equal(settlement.status,'finished');
  assert.deepEqual(settlement.raid.victory,outcomes[victor].raid.victory);
  assert.equal(settlement.raid.jackpot.state,'won');
  assert.equal((await get(contexts[2],'/api/kraken-raid?day='+sides[0].raid.day)).totalDamage,15023);
  await Promise.all(rivals.map(p=>vis(p,'.kt-raid-total')));
  await vis(rivals[1-victor],'[data-outcome="saved"]');
  await vis(finalPage,'.kt-raid-jp-recipient');
  assert.equal(await finalPage.locator('.kt-raid-jp-recipient').innerText(),
    'JP獲得：'+settlement.members[0].name+'（+'+settlement.raid.roundAward.bonus+'pt）');
  assert.equal(await finalPage.locator('.kt-raid-total').innerText(),'25 ダメージ');
  assert.equal(await rivals[1-victor].locator('.kt-raid-total').innerText(),'0 ダメージ');
  const captain=await newPage(contexts[3]);
  await captain.goto(base+tableWithLang);
  // The leader earns the flag when they claim it, not at the time of defeat.
  assert.equal((await get(contexts[3],'/api/flag-loadout?raidFlags=1')).raidTopFinishes,0);
  await captain.locator('#ktRaidOpen').click();
  const claim=captain.locator('#ktRaidVictoryClaim');
  await vis(captain,'#ktRaidVictoryClaim');
  assert.match(await claim.innerText(),/海賊旗/);
  const claimed=captain.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/kraken-raid/claim')&&r.ok());
  await claim.click();
  assert.equal((await (await claimed).json()).flag,true);
  await captain.locator('#ktRaidDialog').waitFor({state:'hidden'});
  await captain.locator('#ktShopOpen').click();
  await captain.locator('[data-shop-destination=ktFlagRoom]').click();
  await captain.locator('[data-flag-id="raid-gyotaku"]').click();
  await vis(captain,'#ktFlagItem[open] [data-online-flag]');
  assert.equal(await captain.locator('#ktFlagItem [data-practice-flag]').count(),0);
  await captain.locator('#ktFlagItem [data-online-flag]').click();
  await until(async()=>(await get(contexts[3],'/api/flag-loadout')).flagId==='raid-gyotaku','earned flag equipped');
  if(process.env.RAID_FLAG_SHOT)await captain.screenshot({path:process.env.RAID_FLAG_SHOT});
  assert.equal((await get(contexts[3],'/api/flag-loadout?raidFlags=1')).raidTopFinishes,1);
  console.log('PASS earlier voyage leader receives one Gyotaku and equips it through the shop');
  console.log('PASS simultaneous lethal shots from separate browser voyages: exactly one cannon credits, HP reaches zero, retry is idempotent, only the finishing boat plays the last jackpot');
  assert.deepEqual(errors,[]);
  }
}
}catch(e){
  console.error(e);
  if(roomCode){const r=JSON.parse(stored(roomCode)?.state??'{}');console.error('room detail',r.status,r.match?.round?.turn,r.match?.round?.phase,r.raid?.clock,r.raid?.oil);}
  if(errors.length)console.error('page/server errors:',errors);
  if(process.env.RAID_TEST_SHOTS)await Promise.allSettled(pages.map((p,i)=>p.screenshot({path:join(process.env.RAID_TEST_SHOTS,'raid-four-failure-'+i+'.png')})));
  process.exitCode=1;
}finally{
  await browser.close();await new Promise(r=>server.close(r));db.close();rmSync(tmp,{recursive:true,force:true});
}
