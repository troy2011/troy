// Local-only end-to-end QA. Run from any directory: node tests/raid-four-browsers.mjs
// One HTTPS origin, four isolated Chrome contexts with the real guest-session,
// raid HTTP/router, room rules and table UI. Only nondeterministic inputs and
// board setup are fixtures; no mocked browser/API responses, all non-loopback requests blocked.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,rmSync,statSync,existsSync,createReadStream,writeFileSync} from 'node:fs';
import https from 'node:https';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname,extname,join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';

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
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.avif':'image/avif','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2','.woff':'font/woff','.webmanifest':'application/manifest+json'};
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
        :await handleApi(request,d1,{identity,guestAvailable:true,raidPreview:true,raidCompetition:true,raidNow:now,raidDamageRandom:()=>.5});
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
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const contextOptions={serviceWorkers:'block',ignoreHTTPSErrors:true,viewport:{width:390,height:844},locale:'ja-JP',reducedMotion:'reduce'};
const contexts=[], pages=[];
const jpQa=process.env.RAID_JP_SHOTS;
const videoDir=process.env.RAID_JP_VIDEO;
const videoStarts=new Map();
const isolated=async (storageState)=>{
  const ctx=await browser.newContext({...contextOptions,storageState,...(videoDir?{recordVideo:{dir:videoDir,size:{width:390,height:844}}}:{})});
  if(videoDir)await ctx.addInitScript(()=>{
    const rawBuffer=Response.prototype.arrayBuffer;
    const rawDecode=BaseAudioContext.prototype.decodeAudioData;
    const rawStart=AudioBufferSourceNode.prototype.start;
    const data=new WeakMap(),sounds=new WeakMap();
    window.__jpAudioTimeline=[];
    Response.prototype.arrayBuffer=async function(){
      const b=await rawBuffer.call(this);
      const k=this.url.match(/\/(jackpot\/(?:enter|payout|drop)\.ogg|jp-tide\.ogg)$/)?.[1];
      if(k)data.set(b,k);return b;
    };
    BaseAudioContext.prototype.decodeAudioData=function(b,...args){
      const name=data.get(b);
      const decoded=rawDecode.call(this,b,...args);
      if(name)decoded.then(buffer=>sounds.set(buffer,name),()=>{});
      return decoded;
    };
    AudioBufferSourceNode.prototype.start=function(when=0,...args){
      const result=rawStart.call(this,when,...args);
      if(sounds.has(this.buffer))window.__jpAudioTimeline.push({name:sounds.get(this.buffer),at:Date.now()+Math.max(0,when-this.context.currentTime)*1000});
      return result;
    };
  });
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
const newPage=async ctx=>{const start=Date.now();const p=await ctx.newPage();videoStarts.set(p,start);p.on('pageerror',e=>errors.push(e.stack));return p;};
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
  db.prepare('INSERT INTO kraken_encounters VALUES(?,?,1)').run('fixture-hunter','win-10');
  await get(contexts[0],'/api/kraken-raid'); // allocate the tenth win through the real endpoint

  db.prepare('INSERT INTO kraken_raid_callers (threshold,display_name) VALUES(?,?)').run(10,'テスト船長');
  const tableWithLang=table+'?lang=ja';
  await pages[0].goto(base+tableWithLang);
  await vis(pages[0],'#ktRaidOpen');
  assert.match(await pages[0].locator('#ktRaidOpen').innerText(),/王国からの緊急布告[\s\S]*クラーケン襲来 · Lv1[\s\S]*テスト船長/);
  if(process.env.RAID_ALERT_SHOT)await pages[0].locator('#ktRaidEntry').screenshot({path:process.env.RAID_ALERT_SHOT});
  await pages[0].locator('#ktRaidOpen').click();
  await vis(pages[0],'#ktRaidDialog[open]');
  await until(async()=>/テスト船長/.test(await pages[0].locator('#ktRaidCaller').textContent()),'arrival message');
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
  if(!jpQa)for(const seats of [3,4]){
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
  if(!jpQa)console.log('PASS ordinary 3/4-seat rated CPU games deal cards and resume by reloading with raid active');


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
  await guideReturn.close();
  await pages[0].locator('.kt-raid-royal img').evaluate(img=>img.decode());
  if(process.env.RAID_EVENT_SHOT)await pages[0].screenshot({path:process.env.RAID_EVENT_SHOT});

  await pages[0].locator('#ktRaidCoop').click();
  await vis(pages[0],'#ktRoomCode');
  assert.equal(await pages[0].locator('#ktLobby').getAttribute('data-raid-lobby'),'');
  assert.equal(await pages[0].locator('#ktRoomMembers .nv-seat-vacant').count(),3);
  assert.ok(await pages[0].locator('#ktRoomMembers').evaluate(el=>new Set([...el.children].map(li=>li.getBoundingClientRect().top)).size===1));

  if(process.env.RAID_CREW_SHOT)await pages[0].screenshot({path:process.env.RAID_CREW_SHOT});
  roomCode=(await pages[0].locator('#ktRoomCode').textContent()).trim();
  assert.match(roomCode,/^[A-Z0-9]{6}$/);
  const roomApi='/api/rooms/'+roomCode;
  // Same URL the invite copier would share; join sequentially to preserve seat order.
  const invite=base+tableWithLang+'&room='+roomCode;
  for(let i=1;i<4;i++){
    await pages[i].goto(invite);
    await vis(pages[i],'#ktRoomCode');
    assert.equal((await pages[i].locator('#ktRoomCode').textContent()).trim(),roomCode);
  }
  await until(async()=>/4\/4/.test(await pages[0].locator('#ktRoomCapacity').textContent()),'host latest lobby with four humans');
  await pages[0].locator('#ktRoomStart').click();
  await Promise.all(pages.map(p=>vis(p,'#ktTable')));
  await waitHp(15000);
  const launched=await Promise.all(contexts.map(c=>get(c,roomApi)));
  assert(launched.every(v=>v.status==='playing'&&v.raid.clock.totalMs===300000&&v.members.length===4&&!v.members.some(m=>m.cpu)));
  console.log('PASS entrance/caller/guide, invite, four guest cookies, host UI start, shared initial 15000 HP / five-minute approach');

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
  assert.match(await pages[3].locator('#ktRaidDepartCopy').textContent(),/報酬は受け取れません/);
  const afterOil=await get(contexts[0],roomApi);
  assert.equal(afterOil.status,'playing');assert.equal(afterOil.members.length,4);
  assert.equal(afterOil.members.find(m=>m.name===names[3]).departed,true);
  assert.equal(afterOil.match.round.turn,0);
  assert.equal((await get(contexts[3],roomApi)).raid.departed,true);
  for(const p of pages.slice(0,3))assert.equal(await p.locator('#ktRaidDepart').evaluate(d=>d.open),false);
  console.log('PASS oil-out darkens only the fourth browser, preserves three live seats and lets the turn advance');

  if(jpQa) {
    await pages[0].emulateMedia({reducedMotion:'no-preference'});
    if(videoDir)for(const p of pages.slice(0,2)){
      await p.mouse.click(18,485);
      await p.waitForResponse(r=>r.url().endsWith('/jackpot/payout.ogg')&&r.ok(),{timeout:1800}).catch(()=>{});
    }
    await pages[1].emulateMedia({reducedMotion:'no-preference'});
    await pages[2].setViewportSize({width:320,height:568});
    for(const p of pages.slice(0,3))await p.evaluate(()=>{
      window.__jpPhases=[];
      const node=document.querySelector('#ktRaidJP');
      new MutationObserver(()=>window.__jpPhases.push(node.dataset.phase)).observe(node,{attributes:true,attributeFilter:['data-phase']});
    });
  }
  change(roomCode,r=>{
    board(r,0,[[card('winner-white7',7,'arcana',true)],[card('lose8',8,'cup')],[card('lose9',9,'coin')],[card('f2',12,'coin')]]);
    r.raid.clock={totalMs:300000,remainingMs:240000,anchorMs:now()+12000,oilSeats:[0]};
    r.match.chips=[117,1,1,1];r.raid.competition.pot=20;
    if(jpQa){
      r.members[0].flagId='kraken-slayer';
      r.match.played=3;Object.assign(r.raid.competition,{round:4,jp:'active',jpPot:145});}
  });
  if(jpQa){
    if(videoDir){
      await vis(pages[0],'#ktJackpotCinema[data-mode=entry]');
      await pages[0].waitForFunction(()=>document.querySelector('#ktJackpotCinema [data-jp=sea]').complete);
      await pages[0].waitForTimeout(1260);
      await pages[0].screenshot({path:join(jpQa,'jp-cinema-entry.png')});
      await pages[0].locator('#ktJackpotCinema').waitFor({state:'hidden'});
    }
    await Promise.all(pages.slice(0,3).map(async p=>{
      await vis(p,'#ktRaidJP[data-phase=active]');
      assert.equal(await p.locator('#ktRaidJPAmount').textContent(),'+145');
      assert.equal(await p.locator('#ktRaidJPLabel').textContent(),'JP：勝者総取り');
      assert.ok(await p.locator('#ktRaidJP').evaluate(e=>{
        const b=e.getBoundingClientRect();const cards=document.querySelector('#ktFieldCards').getBoundingClientRect();
        const guide=document.querySelector('.kt-suit-guide').getBoundingClientRect();
        return b.left>=0&&b.right<=innerWidth&&b.top>=cards.bottom-2&&b.bottom<innerHeight
          && (!guide.height||b.bottom<=guide.top||b.right<=guide.left||b.left>=guide.right);
      }));
    }));
    await Promise.all(pages.slice(0,3).map((p,i)=>p.screenshot({path:join(jpQa,'jp-entry-'+i+'.png')})));
  }
  const payment=pages[0].waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith(roomApi+'/action')&&r.ok());
  const actionAt=Date.now();
  if(videoDir)for(const [i,p] of pages.slice(0,2).entries()){
    console.log('JP VIDEO',i,await p.video().path(),(actionAt-videoStarts.get(p))/1000);
  }
  await clickCards(pages[0],['winner-white7']);
  const won=await (await payment).json();
  const expected=jpQa?175:25;
  assert.equal(won.status,'finished');assert.equal(won.raid.rewardPoints,expected);
  if(jpQa){
    assert.deepEqual(won.raid.jackpotResult,{round:4,winner:0,points:150});
    await Promise.all(pages.slice(0,2).map(async(p,i)=>{
      await vis(p,'#ktRaidJP[data-phase=burst]');
      await vis(p,'#ktJackpotCinema[data-mode=settlement][data-reveal]');
      assert.equal(await p.locator('[data-jp=amount]').textContent(),'+150');
      assert.match(await p.locator('[data-jp=name]').textContent(),i===0?/あなた/:/試験キャプテン/);
      assert.equal(await p.locator('#ktRaidJPAmount').textContent(),'+150');
      assert.match(await p.locator('#ktRaidJPLabel').textContent(),i===0?/JP獲得！/:/試験キャプテン が総取り/);
      const flag=p.locator('[data-jp=flag]');
      assert.match(await flag.getAttribute('src'),/kraken-slayer-v2/);
      await p.waitForTimeout(650);
      await p.screenshot({path:join(jpQa,'jp-payoff-'+i+'.png')});
    }));
    const reduced=await pages[2].evaluate(()=>window.__jpPhases);
    assert(!reduced.includes('burst'));
  }
  assert.equal(won.raid.roundAward.normal,25);
  await Promise.all(pages.slice(0,3).map(p=>vis(p,'.kt-raid-total')));
  const report=await Promise.all(pages.slice(0,3).map(p=>p.locator('.kt-raid-total').first().textContent()));
  assert(report[0].includes('25 ダメージ')&&report.slice(1).every(s=>s.includes('0 ダメージ')));
  assert.equal(await pages[0].locator('.kt-raid-treasure-value').first().getAttribute('aria-hidden'),'true');
  assert.equal(await pages[0].locator('.kt-raid-treasure').first().getAttribute('aria-label'),'アバターポイント '+expected+' 獲得');
  for(const p of pages.slice(1,3))assert.equal(await p.locator('.kt-raid-treasure').count(),0);
  const other=await Promise.all(contexts.slice(1).map(c=>get(c,roomApi)));
  assert(other.every(v=>v.status==='finished'&&v.raid.rewardPoints===0));
  for(let i=0;i<3;i++)assert.equal(await wallet(contexts[0]),expected);
  assert.deepEqual(await Promise.all(contexts.map(wallet)),[expected,0,0,0]);
  if(jpQa){
    for(const p of pages.slice(0,3))assert.match(await p.locator('.kt-jp-result').first().textContent(),/第4局JPを総取り.*\+150 pt/);
    for(const [i,p] of pages.slice(0,2).entries()){
      assert.equal((await p.evaluate(()=>window.__jpPhases)).filter(x=>x==='burst').length,1);
      if(videoDir){
        const cues=await p.evaluate(()=>window.__jpAudioTimeline);
        if(i===0){
          assert.equal(cues.filter(c=>c.name==='jackpot/enter.ogg').length,1);
          assert.equal(cues.filter(c=>c.name==='jackpot/payout.ogg').length,1);
          assert.ok(cues.some(c=>c.name==='jp-tide.ogg'));
        }
        writeFileSync(join(videoDir,'timeline-'+i+'.json'),JSON.stringify({start:videoStarts.get(p),cues}));
      }
      await p.reload();await vis(p,'.kt-jp-result');
      assert.equal(await p.locator('#ktRaidJP').getAttribute('data-phase'),'won');
    }
    assert.deepEqual(await Promise.all(contexts.map(wallet)),[175,0,0,0]);
    console.log('PASS JP across three views: entry, exact final +150, one payoff, reduced motion, reconnect, unchanged funding');
  }
  console.log('PASS remaining captain can finish; damage 25/0/0; reward +'+expected+' once for winner and zero for other/departed players');
  // Open two real solo voyages against the same boss, already at 2 HP.
  // Submit potential lethal shots in parallel through the two browser sessions.
  const sides=await Promise.all(contexts.slice(0,2).map(c=>post(c,'/api/kraken-raid',{})));
  assert.notEqual(sides[0].code,sides[1].code);
  assert.equal(sides[0].raid.day,sides[1].raid.day);
  db.prepare(`INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage,settled_at)
    VALUES(?, 'fixture-prior-voyages','N0REAL','Earlier voyages','nameless',100,120,14973,?)`).run(JSON.parse(stored(roomCode).state).raid.day,now()-2000);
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
  assert(outcomes.every(v=>v.status==='finished'&&v.raid.outcome==='saved'));
  assert.deepEqual(outcomes.map(v=>v.raid.damage).sort((a,b)=>a-b),[0,25]);
  const cleared=await get(contexts[2],'/api/kraken-raid?day='+sides[0].raid.day);
  assert.equal(cleared.hp,0);assert.equal(cleared.totalDamage,15023);assert.equal(cleared.outcome,'saved');
  const winner=race.findIndex(v=>v.raid.damage===25);
  assert.notEqual(winner,-1);
  await post(contexts[winner],sidePath[winner]+'/action',acts[winner]);
  assert.equal((await get(contexts[2],'/api/kraken-raid?day='+sides[0].raid.day)).totalDamage,15023);
  await Promise.all(rivals.map(p=>vis(p,'.kt-raid-total')));
  await Promise.all(rivals.map(p=>vis(p,'[data-outcome="saved"]')));
  console.log('PASS simultaneous lethal shots from separate browser voyages: exactly one cannon credits, HP reaches zero, retry is idempotent, both show saved');
  assert.deepEqual(errors,[]);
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
