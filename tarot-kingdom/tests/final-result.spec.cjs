const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox','--autoplay-policy=document-user-activation-required']}});

// Browser plugin not available. Playwright exercises the real UI with local transport fixtures.
// Flow: final play -> visible field for three seconds -> result with zoomable winning cards.
async function openFixture(page, scenario) {
    const R = await import('../public/js/kingdomTable/rules.js');
    const M = await import('../public/js/kingdomTable/match.js');
    const Game = await import('../server/game.mjs');
    const deck = R.buildDeck(), get = id => deck.find(card => card.id === id);
    const winner = scenario.remote ? 1 : 0;
    const seats = scenario.seats || 3;
    const finishing = (scenario.remote || scenario.finishTriplet ? ['sword-9', 'cup-9', 'wand-9'] : [scenario.major ? 'major-7' : 'wand-9']).map(get);
    const handIds = [['cup-3', 'cup-4'], ['wand-3', 'wand-4'], ['coin-3', 'coin-4']];
    if (seats === 4) handIds.push(['sword-4','sword-5']);
    const hands = handIds.map((ids, seat) => seat === winner ? finishing : ids.map(get));
    const used = new Set(hands.flat().map(card => card.id));
    const round = R.createRound({ players: seats });
    Object.assign(round, {
        players: hands.map(hand => ({ hand, grave: [], exiled: [] })), deck: deck.filter(card => !used.has(card.id)), aside: [],
        field: { kind: null, count: 0, role: null, plays: [] }, dealer: scenario.final ? (scenario.remote ? 0 : 1) : 0,
        back: false, lock: null, direction: 1, cut: false, passed: [], trashBy: null, judgement: false, han: Array(seats).fill(0), lastCardHan: 0,
        last: winner, turn: winner, drew: false, ceded: 0, phase: 'play', winner: null, openingWin: null, lastPlay: null, events: [],
    });
    const match = M.createMatch({ players: seats }); M.startRound(match); match.round = round;
    if (scenario.final) { match.roundIndex = 2; match.dealer = round.dealer; }
    // Major 7 pays +100 / -60 / -40. The viewer and Mina finish on 1010 each.
    if (scenario.tie) match.chips = [910, 1070, 1020];
    const room = { code: 'FNLT22', owner: 'viewer', seats, status: 'playing', turnAt: Date.now(), match,
        members: [{ id: 'viewer', name: 'あなた', rating: 1000, avatarId: scenario.avatar, flagId:scenario.ownFlag, shipId:scenario.ownShip }, { id: scenario.cpu ? null : 'second', name: scenario.remoteName ?? 'ミナ', rating: 1000, avatarId:scenario.remoteAvatar, flagId:scenario.remoteFlag, shipId:scenario.remoteShip }, { id: scenario.cpu ? null : 'third', name: 'カイ', rating: 1000 }] };
    if (seats === 4) {
        room.members[1].name = '長い名前でも結果の数字を見られる選手';
        room.members.push({id:'fourth',name:'エレナ',rating:1000});
    }
    if (scenario.kraken) {
        Object.assign(match,{kraken:true,krakenRated:true,played:2,chips:[400,1500,1100]});
        Object.assign(room,{kraken:true,krakenRated:true,krakenDefeats:2});
        room.members.forEach((member, seat) => Object.assign(member, {rating:1400,...(seat ? {name:['','右腕','左腕'][seat]} : {})}));
    }
    let revision = 0, reads = 0;
    const errors = [], requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) errors.push(message.text()); });
    await page.route('**/api/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/api/me') return route.fulfill({ json: scenario.practice ? { user: null } : { user: { name: '結果テスト', rating: 1000, games: 0 }, activeRoom: room.code } });
        if (url.pathname === '/api/flag-role-records' && scenario.ratedFlags) return route.fulfill({json: scenario.ratedFlags});
        if (url.pathname.endsWith('/action')) {
            requests.push(url.pathname);
            expect(Game.applyAction(room, 0, route.request().postDataJSON().action).ok).toBe(true); revision++;
        } else if (url.pathname.endsWith('/next') && route.request().method() === 'POST') {
            requests.push(url.pathname); M.startRound(match); revision++;
        } else reads++;
        return route.fulfill({ json: Game.viewRoom(room, 'viewer', revision) });
    });
    if (scenario.practice) await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/, route => route.fulfill({
        contentType: 'text/javascript', body: `export * from '/js/kingdomTable/rules.js?fixture=final-real'; export function createRound() { return ${JSON.stringify(round)}; }`,
    }));
    await page.setViewportSize({ width: scenario.width || 390, height: scenario.height || 844 });
    await page.emulateMedia({ reducedMotion: scenario.moving ? 'no-preference' : 'reduce' });
    if(!scenario.withoutActivation){
        await page.clock.install({ time: new Date('2026-11-16T00:00:00Z') });
        await page.clock.pauseAt(new Date('2026-11-16T00:00:01Z'));
    }
    if (scenario.remote) {
        expect(Game.applyAction(room, winner, { type: 'play', ids: finishing.map(card => card.id), kind: 'normal' }).ok).toBe(true);
        revision++;
    }
    await page.goto(scenario.practice ? '/tarot-kingdom-table.html?fast=1' : '/tarot-kingdom-table.html?room=FNLT22');
    if (scenario.withoutActivation) {
        // Wait for the first room snapshot without supplying a browser gesture.
        await expect.poll(()=>reads).toBeGreaterThan(0);
        expect(Game.applyAction(room, winner, {type:'play',ids:finishing.map(c=>c.id),kind:'normal'}).ok).toBe(true);revision++;
        return {room};
    }
    await expect(page).toHaveTitle('タロットキングダム 卓上戦');
    if (scenario.practice) { await page.locator('[data-tavern-mode=practice]').click(); await page.locator('label:has(input[name=ktSeats][value="3"]):visible').first().click(); await page.locator('#ktStart').click(); }
    await expect(page.locator('#ktTable')).toBeVisible();
    if (scenario.beforeFinish) await scenario.beforeFinish(page);
    if (!scenario.remote) {
        for (const card of finishing) await page.locator(`#ktHand [data-card="${card.id}"]`).click();
        if (scenario.major) await expect(page.locator('#ktMessage')).toContainText('＋1Đ');
        await page.locator('#ktPlay').click();
    }
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveCount(finishing.length);
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(winner === 0 ? 0 : 2);
    return { room, errors, requests, finishing,
        bump() { revision++; },
        async refresh() { const previous = reads; revision++; await page.clock.runFor(1000); await expect.poll(() => reads).toBeGreaterThan(previous); },
        nextRound() { M.startRound(match); revision++; },
    };
}

for (const scenario of [
    { name: 'fast practice', practice: true, major: true, width: 320 },
    { name: 'rated CPU final result', cpu: true, major: true, final: true, width: 390 },
    { name: 'remote three-card finish', remote: true, moving: true, width: 1280 },
]) test(`the final cards stay visible before the ${scenario.name}`, async ({ page }) => {
    const f = await openFixture(page, scenario);
    const dialog = page.locator('#ktDialog');
    await expect(dialog).toBeHidden();
    // An online view refresh must not cancel or restart the result pause.
    if (!scenario.practice) await f.refresh(); else await page.clock.runFor(1000);
    await page.clock.runFor(1999);
    await expect(dialog).toBeHidden();
    if (process.env.KT_SHOTS) {
        fs.mkdirSync(process.env.KT_SHOTS, { recursive: true });
        await page.screenshot({ path: path.join(process.env.KT_SHOTS, `final-field-${scenario.width}.png`) });
    }
    await page.clock.runFor(1);
    await expect(dialog).toBeVisible();
    const cards = dialog.locator('section[aria-label="上がり札"] .kt-card');
    expect(await cards.evaluateAll(nodes => nodes.map(node => node.dataset.card))).toEqual(f.finishing.map(card => card.id));
    await expect(dialog.locator('#ktDialogTitle')).toBeInViewport();
    await expect(cards.first()).toBeInViewport();
    if (process.env.KT_SHOTS) await page.screenshot({ path: path.join(process.env.KT_SHOTS, `final-result-clean-${scenario.width}.png`) });
    if (scenario.major) await expect(dialog.locator('.kt-result-note')).toContainText('切札 1Đ');
    if (scenario.final) await expect(dialog.locator('.kt-score-final li')).toHaveCount(3);
    await cards.first().click(); await expect(page.locator('#ktZoom')).toBeVisible();
    await page.keyboard.press('Escape'); await expect(page.locator('#ktZoom')).toBeHidden();
    await expect(cards.first()).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(f.errors).toEqual([]);
    if (process.env.KT_SHOTS) await page.screenshot({ path: path.join(process.env.KT_SHOTS, `final-result-${scenario.width}.png`) });
    expect(f.requests).toHaveLength(scenario.practice || scenario.remote ? 0 : 1);
});

test('a new online round cancels the previous result while it is waiting', async ({ page }) => {
    const f = await openFixture(page, { remote: true });
    f.nextRound(); await page.clock.runFor(1000);
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(8);
    await page.clock.runFor(4000);
    await expect(page.locator('#ktDialog')).toBeHidden();
    expect(f.errors).toEqual([]);
});

// Only a solo player's first, outright win plays the movie. The network and decoder
// are real here. Ordinary human rooms have their own captain/ship assertions below.
async function advanceToResult(page, selector='#ktDialog.is-victory') {
    const dialog=page.locator(selector);
    await expect.poll(async()=>{
        await page.clock.runFor(800);
        return dialog.isVisible();
    },{timeout:20000,intervals:[50,100,200]}).toBe(true);
    return dialog;
}
async function decodedMovie(dialog, width=600, height=454) {
    const player=dialog.locator('.kt-victory-player');
    await expect(player).toBeVisible();
    await expect.poll(()=>player.evaluate(v=>[v.videoWidth,v.videoHeight,v.playsInline,v.controls]))
        .toEqual([width,height,true,false]);
    await expect(dialog.locator('.kt-victory-poster')).toBeHidden();
    return player;
}

test('Lovers starts at the solo win, decodes inline and pauses on leaving the result',async({page})=>{
    const hits=[];
    page.on('request', r=>{if(r.url().endsWith('victory-06-v2.mp4'))hits.push(r.url());});
    await openFixture(page,{avatar:6,cpu:true,final:true,moving:true,major:true,width:390});
    expect(hits).toHaveLength(0);
    const response=page.waitForResponse(r=>r.url().endsWith('victory-06-v2.mp4')&&r.ok());
    await advanceToResult(page);
    await response;
    const d=page.locator('#ktDialog.is-victory');
    await expect(d.locator('.kt-victory-poster')).toHaveAttribute('src',/victory-06-v2\.webp$/);
    const player=await decodedMovie(d);
    const reference=await player.elementHandle();
    await d.getByRole('button',{name:'ロビーへ戻る'}).click();
    await expect(d).toBeHidden();
    expect(await reference.evaluate(v=>v.paused)).toBe(true);
});

for (const [w,h] of [[320,568],[390,844],[1280,900]]) test('A cabin own sole-place layout '+w,async({page})=>{
 const pending=[];page.on('request',r=>{if(r.url().includes('victory-06-v2.mp4'))pending.push(r.url());});
 await openFixture(page,{cpu:true,avatar:6,final:true,major:true,width:w,height:h});
 await page.clock.runFor(7000);
 const d=page.locator('#ktDialog.is-victory');
 await expect(d).toBeVisible();await expect(d.locator('.kt-score-final li')).toHaveCount(3);
 await expect(d.locator('.kt-victory-poster')).toBeVisible();
 await expect(d.locator('video')).toHaveCount(0);
 for(const btn of await d.locator('.kt-dialog-actions button').all())await expect(btn).toBeInViewport();
 const dimensions=await d.locator('.kt-victory-frame').evaluate(e=>[e.offsetWidth,e.offsetHeight,document.documentElement.scrollWidth]);
 expect(Math.abs(dimensions[0]/dimensions[1]-600/454)).toBeLessThan(.01);
 expect(dimensions[2]).toBe(w);
 expect(pending).toHaveLength(0);
 if(process.env.KT_CAPTAIN_SHOTS) await page.screenshot({path:path.join(process.env.KT_CAPTAIN_SHOTS,'victory-'+w+'.png')});
});
test('movie request failure restores the poster, reports failure once and leaves the lobby action usable',async({page})=>{
 let attempts=0;
 await page.route('**/victory-06-v2.mp4',r=>{attempts++; return r.abort('failed');});
 await openFixture(page,{cpu:true,moving:true,avatar:6,final:true,major:true,width:390});
 expect(attempts).toBe(0);
 await advanceToResult(page);
 const d=page.locator('#ktDialog.is-victory');
 await expect(d.locator('.kt-victory-media-status[role=status]')).toHaveText('動画を再生できませんでした。');
 await expect(d.locator('video')).toHaveCount(0);
 await expect(d.locator('.kt-victory-poster')).toBeVisible();
 expect(attempts).toBe(1);
 await d.getByRole('button',{name:'ロビーへ戻る'}).click();
 await expect(d).toBeHidden();
});
test('other avatar respects reduced motion; ordinary result is not cabin or scroll treatment',async({page})=>{
 await openFixture(page,{cpu:true,avatar:12,final:true,major:true,width:390});
 await page.clock.runFor(7000);
 const result=page.locator('#ktDialog.is-victory');
 await expect(result).toBeVisible();
 await expect(result.locator('.kt-victory-poster')).toBeVisible();
 await expect(result.locator('.kt-victory-poster')).toHaveAttribute('src',/victory-12-v1\.webp$/);
 await expect(result.locator('video')).toHaveCount(0);
});
test('ordinary result never loads cabin or Lovers media',async({page})=>{
 const pending=[];page.on('request',r=>{if(/victory-cabin|victory-[0-9]+-v[123]\.mp4/.test(r.url()))pending.push(r.url());});
 await openFixture(page,{avatar:6,major:true,width:320,height:568});
 await page.clock.runFor(7000);
 const d=page.locator('#ktDialog');await expect(d).toBeVisible();await expect(d).not.toHaveClass(/is-victory/);
 await expect(d).toHaveClass(/is-round-result/);
 expect(await d.locator('.kt-dialog-box').evaluate(e=>getComputedStyle(e).display)).toBe('grid');
 expect(pending).toHaveLength(0);
});


for(const scenario of [{name:'tied lead',tie:true},{name:'loss',remote:true}]) test('Lovers media is absent in '+scenario.name,async({page})=>{
 const requests=[];page.on('request',r=>{if(/victory-cabin|victory-[0-9]+-v[123]\.mp4/.test(r.url()))requests.push(r.url());});
 await openFixture(page,{cpu:true,avatar:6,final:true,major:!scenario.remote,...scenario});
 await page.clock.runFor(7000);
 const d=page.locator('#ktDialog');
 await expect(d).toBeVisible();await expect(d).not.toHaveClass(/is-victory/);
 await expect(d.locator('.kt-victory-video,video')).toHaveCount(0);
 expect(requests).toHaveLength(0);
 if(scenario.tie) {
   const chips=await d.locator('.kt-score-final .kt-chip').allTextContents();
   expect(chips).toEqual(['1010','1010','980']);
   await expect(d).toHaveClass(/is-match-tie/);
 }
});
test('Lovers autoplay respects app sound setting and result details still open',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('troy:kingdom-table:sound','off'));
 await openFixture(page,{cpu:true,moving:true,avatar:6,final:true,major:true,width:320,height:568});
 await advanceToResult(page);
 const d=page.locator('#ktDialog.is-victory');
 await decodedMovie(d);
 await expect.poll(()=>d.locator('video').evaluate(v=>[v.muted,v.videoWidth])).toEqual([true,600]);
 const details=d.locator('.kt-victory-last-round');
 await details.locator('summary').click();
 await expect(details).toHaveAttribute('open','');
 await expect(details.locator('.kt-dialog-cards .kt-card').first()).toBeVisible();
 await expect(d.locator('.kt-dialog-actions button').first()).toBeInViewport();
});
test.describe('strict browser autoplay',()=>{

 for (const muted of [false,true]) test('autoplay without a prior gesture; app sound '+(muted?'off':'on'),async({page})=>{
   await page.addInitScript(muted=>{
     if(muted)localStorage.setItem('troy:kingdom-table:sound','off');
     window.victoryPolicy=[];const start=HTMLMediaElement.prototype.play;
     HTMLMediaElement.prototype.play=function(){if(this.classList.contains('kt-victory-player'))window.victoryPolicy.push({muted:this.muted,active:navigator.userActivation.hasBeenActive,time:this.currentTime});return start.call(this);};
   },muted);
   const hits=[];page.on('request',r=>{if(/victory-06-v2\.mp4/.test(r.url()))hits.push(r.url());});
   await openFixture(page,{avatar:6,final:true,major:true,cpu:true,moving:true,withoutActivation:true,width:390});
   expect(hits).toHaveLength(0);
   await new Promise(resolve=>setTimeout(resolve,10000));
   const d=page.locator('#ktDialog.is-victory'),player=d.locator('video'),sound=d.locator('.kt-victory-enable-sound');
   await expect(player).toBeVisible();
   const trace=await page.evaluate(()=>window.victoryPolicy); console.log('autoplay native policy trace',trace);
   expect(trace[0].active).toBe(false);
   await expect.poll(()=>player.evaluate(v=>[v.videoWidth,v.videoHeight,v.muted])).toEqual([600,454,true]);
   expect(await player.evaluate(v=>v.currentTime>0 && (!v.paused || v.ended) && v.playsInline)).toBe(true);
   expect(hits.length).toBeGreaterThan(0);
   expect(trace).toEqual(muted?[{muted:true,active:false,time:0}]:[
     {muted:false,active:false,time:0},{muted:true,active:false,time:0}]);
   await expect(sound).toHaveCount(0);
   if(muted) {
     await player.evaluate(v=>{v.muted=false;v.dispatchEvent(new Event('volumechange'));});
     expect(await player.evaluate(v=>v.muted)).toBe(true);
   }
 });
 test('denying both autoplay attempts keeps the static result and a working return action',async({page})=>{
   await page.addInitScript(()=>{
     const play=HTMLMediaElement.prototype.play;
     window.refused=[];
     HTMLMediaElement.prototype.play=function(){
       if(!this.classList.contains('kt-victory-player'))return play.call(this);
       window.refused.push(this.muted);
       return Promise.reject(new DOMException('denied','NotAllowedError'));
     };
   });
   await openFixture(page,{cpu:true,avatar:6,final:true,major:true,moving:true,withoutActivation:true,width:390});
   const d=page.locator('#ktDialog.is-victory');
   await expect(d.locator('.kt-victory-media-status')).toHaveText('動画を再生できませんでした。',{timeout:15000});
   expect(await page.evaluate(()=>window.refused)).toEqual([false,true]);
   await expect(d.locator('video')).toHaveCount(0);
   await expect(d.locator('.kt-victory-poster')).toBeVisible();
   await d.getByRole('button',{name:'ロビーへ戻る'}).click();
   await expect(d).toBeHidden();
 });
});
for(const id of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21])test('reviewed avatar mapping '+id,async({page})=>{
 const stem='victory-'+String(id).padStart(2,'0')+'-v'+(id===1?3:[4,5,6,7,8,9,10,11,16].includes(id)?2:1),hits=[];
 page.on('request',r=>{if(/victory-\d{2}-v[123]\.mp4/.test(r.url()))hits.push(r.url());});
 await openFixture(page,{cpu:true,moving:true,avatar:id,final:true,major:true,width:320,height:568});
 expect(hits).toHaveLength(0);
 await advanceToResult(page);
 const d=page.locator('#ktDialog.is-victory');
 await expect(d.locator('.kt-victory-poster')).toHaveAttribute('src',new RegExp(stem));
 await expect.poll(()=>d.locator('.kt-victory-poster').evaluate(img=>[img.naturalWidth,img.naturalHeight])).toEqual(id===16?[960,540]:[600,454]);
 if(process.env.TAROT_V17_SCREENSHOTS && [13,14,15,17,18].includes(id)) {
  await d.locator('.kt-victory-poster').evaluate(img=>img.decode());
  await page.clock.runFor(60);
  await page.waitForTimeout(170);
  await page.screenshot({path:path.join(process.env.TAROT_V17_SCREENSHOTS,'victory-'+id+'-320.png')});
 }
 await decodedMovie(d,...(id===16?[1280,720]:[600,454]));
 expect(hits.length).toBeGreaterThan(0);expect(hits.every(url=>url.includes(stem))).toBe(true);
});

test('new Star uses strict autoplay and no early or other movie requests',async({page})=>{
 await page.addInitScript(()=>{window.victoryStarPolicy=[];const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.classList.contains('kt-victory-player')){const activated=navigator.userActivation.hasBeenActive;window.victoryStarPolicy.push([this.muted,activated,this.currentTime]);if(!activated&&!this.muted)return Promise.reject(new DOMException('test audible autoplay denial','NotAllowedError'));}return play.call(this);};});
 const hits=[],poster=[];page.on('request',r=>{const u=r.url();if(/victory-\d{2}-v[123]\.mp4/.test(u))hits.push(u);if(/victory-\d{2}-v[123]\.webp/.test(u))poster.push(u);});
 await openFixture(page,{avatar:17,final:true,major:true,cpu:true,moving:true,withoutActivation:true,width:390});
 expect(hits).toHaveLength(0);expect(poster).toHaveLength(0);
 await new Promise(resolve=>setTimeout(resolve,10000)); // Do not evaluate page before real autoplay: CDP can supply transient activation.
 const result=page.locator('#ktDialog.is-victory'),video=result.locator('video'),sound=result.locator('.kt-victory-enable-sound');
 await expect(video).toBeVisible({timeout:15000});
 await expect.poll(()=>video.evaluate(v=>[v.videoWidth,v.videoHeight,v.muted])).toEqual([600,454,true]);
 await expect(sound).toHaveCount(0);
 expect((await page.evaluate(()=>window.victoryStarPolicy)).slice(0,2)).toEqual([[false,false,0],[true,false,0]]);
 expect(hits.length).toBeGreaterThan(0);expect(hits.every(s=>s.includes('victory-17-v1.mp4'))).toBe(true);
 expect(poster.length).toBeGreaterThan(0);expect(poster.every(s=>s.includes('victory-17-v1.webp'))).toBe(true);
 if(process.env.TAROT_V17_SCREENSHOTS) await page.screenshot({path:path.join(process.env.TAROT_V17_SCREENSHOTS,'victory-17-playing-390.png')});
 await expect(result.getByRole('button',{name:'ロビーへ戻る'})).toBeEnabled();
 expect(await page.evaluate(()=>window.victoryStarPolicy)).toHaveLength(2);
});


for (const sc of [
    { name: 'practice repeat', practice: true, width:320, height:568, major:true },
    { name: 'online next', remote:true, width:390, height:844 },
    { name: 'rated CPU next', remote:true, cpu:true, width:1280, height:900 },
]) test('round ledger pins its real continuation action: '+sc.name,async({page})=>{
 const f=await openFixture(page,sc);
 await page.clock.runFor(7200);
 const d=page.locator('#ktDialog.is-round-result');
 const body=d.getByRole('region',{name:'局結果の明細'});
 const next=d.getByRole('button',{name:sc.practice?'連荘：次へ':'次の局へ',exact:true});
 await expect(d).toBeVisible();
 await expect(d.locator('.kt-round-context')).toHaveText(/\/ 全3局/);
 await expect(next).toBeInViewport({ratio:1});
 const before=await next.boundingBox();
 await expect(next).toBeFocused();
 const details=d.locator('.kt-round-details');
 await details.locator('summary').click();
 await expect(details).toHaveAttribute('open','');
 await expect(details.locator('.kt-result-row')).toHaveCount(2);
 await body.evaluate(el=>{el.scrollTop=el.scrollHeight;});
 const after=await next.boundingBox();
 expect(after.y).toBeCloseTo(before.y,0);
 await expect(next).toBeInViewport({ratio:1});
 await d.getByRole('button',{name:'墓地を見る',exact:true}).click();
 const grave=page.locator('#ktGraveDialog');
 await expect(grave).toBeVisible();await page.keyboard.press('Escape');await expect(grave).toBeHidden();
 await expect(next).toBeInViewport({ratio:1});
 await body.evaluate(el=>{el.scrollTop=0;});
 await details.locator('summary').click();await expect(details).not.toHaveAttribute('open','');
 await body.evaluate(el=>{el.scrollTop=0;});
 await expect(body.locator('.kt-round-hero')).toBeInViewport({ratio:1});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth)).toBe(true);
 if (process.env.KT_ROUND_PREVIEWS) {
   await page.clock.runFor(600);
   await page.waitForTimeout(180);
   await page.screenshot({path:path.join(process.env.KT_ROUND_PREVIEWS,'round-ledger-'+sc.width+'.png')});
 }
 await next.click();
 await expect(d).toBeHidden();
 if(!sc.practice) { await expect.poll(()=>f.requests.filter(p=>p.endsWith('/next')).length).toBe(1); await expect(page.locator('#ktHand .kt-card')).toHaveCount(8); }
});


test('round ledger stays contained with four seats and long names at zoom-sized width',async({page})=>{
 await openFixture(page,{remote:true,seats:4,width:256,height:450});
 await page.clock.runFor(7200);
 const d=page.locator('#ktDialog.is-round-result');
 await expect(d).toBeVisible();
 await expect(d.locator('.kt-round-ledger li')).toHaveCount(4);
 await expect(d.locator('.kt-round-context')).toHaveText(/全4局/);
 const next=d.getByRole('button',{name:'次の局へ',exact:true});
 await expect(next).toBeInViewport({ratio:1});
 const body=d.getByRole('region',{name:'局結果の明細'});
 const size=await body.evaluate(e=>({available:e.clientWidth,required:e.scrollWidth,y:e.clientHeight,content:e.scrollHeight}));
 expect(size.required).toBeLessThanOrEqual(size.available);
 expect(size.content).toBeGreaterThan(size.y);
 const first=d.locator('#ktDialogBody');
 const last=d.locator('#ktDialogActions button').last();
 await last.focus();await page.keyboard.press('Tab');await expect(first).toBeFocused();
 await page.keyboard.press('Shift+Tab');await expect(last).toBeFocused();
 await expect(next).toBeInViewport({ratio:1});
});

for(const [width,height] of [[320,568],[390,844]])test('opponent captain displays their own flag and avatar on mobile '+width,async({page})=>{
    const {errors}=await openFixture(page,{remote:true,final:true,avatar:6,ownFlag:'8',remoteAvatar:width===320?0:2,remoteFlag:'2',remoteShip:'vasa',width,height});
    await page.clock.runFor(7000);
    const result=page.locator('#ktDialog'), captain=result.locator('.kt-captain-banner');
    await expect(captain.locator('.kt-captain-banner-name')).toHaveText('ミナ');
    await expect(captain).toHaveAttribute('data-flag','2');
    await expect(captain.locator('.kt-captain-banner-portrait')).toHaveAttribute('src',width===320?/00-fool\/table-portrait\.png/:/roster-preview\/02\.png/);
    await expect(captain.locator('.kt-winner-crown')).toHaveAttribute('src',/winner-crown\.png/);
    await expect(captain.locator('.kt-winner-ship-art')).toHaveAttribute('src',/vasa-fresh-v2-ship\.webp/);
    await expect(captain.locator('.kt-captain-banner-caption')).toHaveText('WINNER');
    await expect(captain.locator('.kt-captain-banner-flag-name')).toHaveCount(0);
    const art=captain.locator('img.kt-flag-banner-art');
    await expect(art).toHaveAttribute('src',/flush\.webp/);
    const box=await art.evaluate(async img=>{await img.decode(); return img.getBoundingClientRect().width;});
    expect(box).toBeGreaterThan(width*.43);
    await expect(result.locator('#ktRematchReady')).toBeInViewport();
    await expect(result.locator('.kt-victory-player')).toHaveCount(0);
    expect(errors).toEqual([]);
    if(process.env.KT_CAPTAIN_SHOTS)await page.screenshot({path:path.join(process.env.KT_CAPTAIN_SHOTS,'captain-'+width+'.png')});
});
test('Fool uses the shared avatar and the same hull sizing at a given viewport',async({page})=>{
    await openFixture(page,{remote:true,final:true,remoteAvatar:0,remoteName:'カイ',remoteFlag:'2',remoteShip:'vasa',width:390,height:844});
    await page.clock.runFor(7000);
    const panel=page.locator('#ktDialog .kt-online-winner');
    await expect(panel.locator('.kt-captain-banner-portrait')).toHaveAttribute('src',/00-fool\/table-portrait\.png/);
    const crown=panel.locator('.kt-winner-crown'), vessel=panel.locator('.kt-winner-ship');
    await expect(crown).toBeVisible();
    const sizing=await vessel.evaluate(n=>Number.parseFloat(n.style.getPropertyValue('--kt-winner-ship-width')));
    const {shipSizeFactor}=await import('../public/js/kingdomTable/shipScale.js');
    expect(sizing).toBeCloseTo((.27+.365*shipSizeFactor('vasa'))*100,5);
    if(process.env.KT_CAPTAIN_SHOTS)await page.screenshot({path:path.join(process.env.KT_CAPTAIN_SHOTS,'fool-390.png')});
});
test('practice first unlock appears once at the result without hiding the next action',async({page})=>{
    await page.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:practice-role-records:v1',JSON.stringify({triplet:29})));
    await openFixture(page,{practice:true,remote:false,finishTriplet:true,width:390});
    await page.clock.runFor(7000);
    const result=page.locator('#ktDialog'), banner=result.locator('.kt-flag-unlock-banner');
    await expect(banner).toContainText('スリーカード');
    await expect(banner.locator('img')).toHaveAttribute('src',/three\.webp/);
    await expect(result.locator('#ktDialogActions button').first()).toBeInViewport();
    if(process.env.KT_CAPTAIN_SHOTS)await page.screenshot({path:path.join(process.env.KT_CAPTAIN_SHOTS,'unlock-390.png')});
    await result.locator('#ktDialogActions button').first().click();
    await expect(banner).toBeHidden();
});

test('rated CPU threshold is shown on actual result, not from online counts or after restoring',async({page})=>{
    const f=await openFixture(page,{cpu:true,major:true,final:true,ratedFlags:{cpu:{'5':10},cpuBeforeRoom:{'5':9},onlineBeforeRoom:{broadside:99},online:{broadside:99}}});
    await page.clock.runFor(7000);
    const banner=page.locator('#ktDialog .kt-flag-unlock-banner');
    await expect(banner).toContainText('ザ・ワールド');
    await expect(banner.locator('figure')).toHaveCount(1);
    await f.refresh();
    await expect(banner).toHaveCount(1);
    await page.reload();
    await expect(page.locator('#ktTable')).toBeVisible();
    await page.clock.runFor(7000);
    await expect(page.locator('#ktDialog')).toBeVisible();
    await expect(banner).toHaveCount(0);
});

for (const scenario of [
    {name:'movie',avatar:6,moving:true}, {name:'reduced-motion poster',avatar:6}, {name:'standalone captain',avatar:null},
]) test('solo CPU win with an equipped flag: '+scenario.name,async({page})=>{
    const movies=[];
    page.on('request',request=>{if(request.url().endsWith('victory-06-v2.mp4'))movies.push(request.url());});
    await openFixture(page,{cpu:true,final:true,ownFlag:'2',width:390,...scenario});
    const result=page.locator('#ktDialog.is-victory'), captain=result.locator('.kt-captain-banner');
    await expect.poll(async()=>{await page.clock.runFor(1000);return result.isVisible();},{timeout:20000}).toBe(true);
    if (scenario.avatar!==null) {
        await expect(result.locator('.kt-victory-video')).toBeVisible();
        if (scenario.moving) await expect.poll(()=>movies.length).toBeGreaterThan(0);
        else await expect(result.locator('.kt-victory-poster')).toBeVisible();
        await expect(captain).toHaveCount(0);
    } else {
        await expect(result.locator('.kt-victory-video,.kt-avatar-victory')).toHaveCount(0);
        await expect(captain).toHaveAttribute('data-flag','2');
        await expect(captain.locator('.kt-captain-banner-caption')).toHaveText('VICTORIOUS CAPTAIN');
    }
    await expect(result.locator('.kt-score-final li')).toHaveCount(3);
    await expect(result.getByRole('button',{name:'ロビーへ戻る'})).toBeInViewport();
    if(process.env.KT_CAPTAIN_SHOTS && scenario.name==='reduced-motion poster')
        await page.screenshot({path:path.join(process.env.KT_CAPTAIN_SHOTS,'solo-victory-390.png')});
});

test('online winner with a movie avatar sees their own ship and flag, with no movie',async({page})=>{
    await openFixture(page,{final:true,avatar:6,ownFlag:'2',ownShip:'vasa',remoteAvatar:2,width:390});
    await page.clock.runFor(8000);
    const d=page.locator('#ktDialog');
    const winner=d.locator('.kt-online-winner');
    await expect(winner.locator('.kt-captain-banner-name')).toHaveText('あなた');
    await expect(winner).toHaveAttribute('data-flag','2');
    await expect(winner).toHaveAttribute('data-ship','vasa');
    await expect(d.locator('.kt-victory-player,.kt-avatar-victory')).toHaveCount(0);
    await expect(d.locator('#ktRematchReady')).toBeInViewport();
    if(process.env.KT_CAPTAIN_SHOTS)await page.screenshot({path:path.join(process.env.KT_CAPTAIN_SHOTS,'winner-390.png')});
});

for(const {width,cpu} of [{width:390,cpu:true},{width:390,cpu:false},{width:1280,cpu:false}]) test('Shipwreck Captain replaces Tower in the table and result '+width+(cpu?' solo':' online'),async({page})=>{
 const stale=[]; page.on('request',r=>{if(/16-kraken|16-tower\/(?:player-icon|table-portrait|victory\.gif)|victory-16-v1/.test(r.url())) stale.push(r.url());});
 const f=await openFixture(page,{avatar:16,remoteAvatar:16,final:true,major:true,cpu,ownFlag:'2',ownShip:'vasa',width,beforeFinish:async page=>{
    const self=page.locator('.kt-avatar-portrait');
    const opponent=page.locator('[data-avatar-id="16"] .kt-seat-portrait:not(.kt-seat-grip)');
    for(const portrait of cpu ? [self] : [self,opponent]){
      await expect(portrait).toHaveAttribute('src',/shipwreck-captain-portrait/);
      await expect.poll(()=>portrait.evaluate(i=>i.naturalWidth)).toBe(640);
    }
    await expect(page.locator('.kt-avatar-fan-registered .kt-avatar-back')).toHaveCount(1);
    if(!cpu) {
      const grip=page.locator('[data-avatar-id="16"] .kt-seat-grip');
      await expect.poll(()=>grip.evaluate(e=>getComputedStyle(e).clipPath)).toContain('polygon(');
      await expect(page.locator('[data-avatar-id="16"] .kt-opponent-hand img')).toHaveCount(2);
    }
    if(process.env.KT_SHOTS) await page.screenshot({path:path.join(process.env.KT_SHOTS,'tower-table-'+width+(cpu?'-solo':'')+'.png')});
 }});
 const result=page.locator('#ktDialog.is-victory');
 await expect.poll(async()=>{await page.clock.runFor(1000);return result.isVisible();},{timeout:20000}).toBe(true);
 if (cpu) await expect(result.locator('.kt-victory-poster')).toHaveAttribute('src',/victory-16-v2\.webp/);
 else await expect(result.locator('.kt-online-winner .kt-captain-banner-portrait')).toHaveAttribute('src',/shipwreck-captain-portrait/);
 await expect(result.locator('video')).toHaveCount(0);
 expect(stale).toEqual([]); expect(f.errors).toEqual([]);
 if(process.env.KT_SHOTS) await page.screenshot({path:path.join(process.env.KT_SHOTS,'tower-winner-'+width+(cpu?'-solo':'')+'.png')});
});


test('Tower solo victory plays the new movie, not the Kraken boss footage', async ({page}) => {
 const movies = [];
 page.on('request', request => { if (/victory-16-.*\.mp4/.test(request.url())) movies.push(request.url()); });
 await openFixture(page,{avatar:16,final:true,major:true,cpu:true,moving:true,width:390});
 const result = page.locator('#ktDialog.is-victory');
 await expect.poll(async()=>{await page.clock.runFor(1000);return result.isVisible();},{timeout:20000}).toBe(true);
 await expect(result.locator('.kt-victory-player')).toHaveAttribute('src',/victory-16-v2\.mp4/);
 await expect.poll(()=>result.locator('.kt-victory-player').evaluate(v=>v.currentTime)).toBeGreaterThan(0);
 expect(movies.every(url=>url.endsWith('victory-16-v2.mp4'))).toBe(true);
});

test('rated Kraken outranks a Tower-equipped player: result and rating without a movie, also after reloading', async ({page})=>{
 const movies=[];
 page.on('request',r=>{if(/\/victory-media\/victory-\d+[^/]*\.(?:mp4|webp)$/.test(new URL(r.url()).pathname)) movies.push(r.url());});
 const f=await openFixture(page,{kraken:true,avatar:16,final:true,cpu:true,moving:true,width:390});
 const dialog=page.locator('#ktDialog.is-kraken-result.is-match-loss');
 await advanceToResult(page,'#ktDialog.is-kraken-result.is-match-loss');
 const checkResult=async()=>{
   await expect(page.locator('#ktDialogTitle')).toHaveText('討伐ならず');
   await expect(dialog.locator('.kt-rating-result')).toContainText('1400 → 1384');
   await expect(dialog.locator('.kt-kraken-count')).toHaveText('クラーケン討伐：累計2回');
   await expect(dialog.getByRole('button',{name:'ロビーへ戻る'})).toBeEnabled();
   await expect(dialog.locator('video,.kt-victory-video,.kt-flag-unlock-banner')).toHaveCount(0);
   expect(movies).toEqual([]);
 };
 await checkResult();
 await page.reload();
 await expect(page.locator('#ktTable')).toBeVisible();
 await advanceToResult(page,'#ktDialog.is-kraken-result.is-match-loss');
 await expect(dialog).toBeVisible(); await checkResult();
 expect(f.errors).toEqual([]);
});
