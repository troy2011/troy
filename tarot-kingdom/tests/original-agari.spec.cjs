const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const load = relative => import(pathToFileURL(resolve(relative)).href);

async function fixture(page, options) {
    const R=await load('public/js/kingdomTable/rules.js'), M=await load('public/js/kingdomTable/match.js');
    const G=await load('server/game.mjs');
    const deck=R.buildDeck(), card=id=>deck.find(c=>c.id===id);
    const winKind=options.kind||'normal', fromCall=winKind==='call';
    const own=winKind==='normal'?['wand-9']:['sword-5','cup-6','wand-7','coin-8',...(fromCall?[]:['sword-9'])];
    const winner=options.npc?1:0;
    const hands=[['cup-3','cup-4'],['wand-3','wand-4'],['coin-3','coin-4']].map((ids,i)=>(i===winner?own:ids).map(card));
    const used=new Set(hands.flat().map(c=>c.id));
    const borrowed=fromCall?card('sword-9'):null;
    if(borrowed)used.add(borrowed.id);
    const round=R.createRound({players:3});
    Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})), deck:deck.filter(c=>!used.has(c.id)), aside:[],
        field: borrowed?{kind:'normal',count:1,role:null,plays:[{by:2,cards:[borrowed],call:false}]}:{kind:null,count:0,role:null,plays:[]},
        dealer:0,back:false,lock:null,direction:1,cut:false,passed:[],trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,
        last:borrowed?2:winner,turn:winner,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
    const match=M.createMatch({players:3}); M.startRound(match); match.round=round;
    const room={code:'FNLT23',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:[
        {id:'viewer',name:'Viewer',rating:1000},{id:options.npc?null:'cpu-a',name:'カイ',rating:1000},{id:null,name:'ミナ',rating:1000}]};
    let revision=0;
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/api/**',async route=>{
        const url=new URL(route.request().url());
        if(url.pathname==='/api/me') return route.fulfill({json:options.practice?{user:null}:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
        if(url.pathname.endsWith('/action')){
            expect(G.applyAction(room,0,route.request().postDataJSON().action).ok).toBe(true);
            revision++;
        }
        return route.fulfill({json:G.viewRoom(room,'viewer',revision)});
    });
    if(options.lang)await page.addInitScript(lang=>localStorage.setItem('tarot-kingdom:language',lang),options.lang);
    if(options.practice)await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({
        contentType:'text/javascript',body:`export * from '/js/kingdomTable/rules.js?fixture=finish-win'; export function createRound(){return ${JSON.stringify(round)}}`}));
    await page.setViewportSize({width:options.width||390,height:844});
    if(options.reduced)await page.emulateMedia({reducedMotion:'reduce'});
    await page.addInitScript(()=>{
        window.fxWinEvents=[];
        new MutationObserver(ms=>{
            for(const m of ms)for(const node of m.addedNodes){
                if(!node.classList)continue;
                const cue=Object.entries({card:'.kt-fx-agari-slam',hit:'.kt-fx-hit',shard:'.kt-fx-shard',callout:'.kt-fx-stamp.is-big',toss:'.kt-fx-agari-toss'}).find(([,selector])=>node.matches(selector))?.[0];
                if(cue)window.fxWinEvents.push({cue,at:performance.now(),card:node.dataset.card||null,text:node.textContent,duration:node.getAnimations()[0]?.effect?.getTiming()?.duration,isBack:node.tagName==='IMG'&&node.classList.contains('kt-fx-back')});
            }
        }).observe(document,{subtree:true,childList:true});
    });
    await page.goto(options.practice?'/tarot-kingdom-table.html'+(options.fast?'?fast=1':''):'/tarot-kingdom-table.html?room='+room.code);
    if(options.practice){await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check();await page.locator('#ktStart').click();}
    await expect(page.locator('#ktTable')).toBeVisible();
    if(borrowed)await expect(page.locator('#ktFieldCards .kt-field-top [data-card="sword-9"]')).toBeVisible();
    return {
        errors, own, borrowed,
        async finish(){
            if(options.npc){
                expect(G.applyAction(room,winner,{type:'play',ids:own,kind:winKind}).ok).toBe(true);
                revision++;
                return;
            }
            for(const id of own)await page.locator('#ktHand [data-card="'+id+'"]').click();
            await page.locator('#ktPlay').click();
        },
        refresh(){revision++;},
        next(){M.startRound(match);revision++;}
    };
}

for(const opts of [{practice:true},{kind:'role',width:1280},{kind:'call'},{npc:true}])test('winning movement '+JSON.stringify(opts),async({page})=>{
    const game=await fixture(page,opts);
    await game.finish();
    const callout=page.locator('.kt-fx-stamp.is-big');
    await expect(callout).toBeInViewport({timeout:5000});
    await expect(callout).toHaveText('ヨーホー！');
    await expect.poll(()=>page.evaluate(()=>window.fxWinEvents.filter(e=>e.cue==='toss').length)).toBeGreaterThan(0);
    const timeline=await page.evaluate(()=>window.fxWinEvents), of=cue=>timeline.filter(e=>e.cue===cue);
    expect(of('card')).toHaveLength(1);
    expect(of('card')[0].card).toBe(game.own.at(-1));
    expect(of('card')[0].duration).toBe(620);
    expect(of('hit')).toHaveLength(2);
    expect(of('callout')).toHaveLength(1);
    expect(of('shard')).toHaveLength(30);
    expect(of('callout')[0].at).toBeGreaterThanOrEqual(of('card')[0].at+650);
    expect(of('hit')[1].at-of('hit')[0].at).toBeGreaterThanOrEqual(90);
    expect(of('shard').every(e=>Math.abs(e.at-of('hit')[0].at)<40)).toBe(true);
    expect(of('toss').filter(e=>e.isBack).every(e=>e.card===null)).toBe(true);
    expect(of('toss').filter(e=>!e.isBack).map(e=>e.card)).toEqual(opts.npc?['cup-3','cup-4']:[]);
    expect(of('toss')[0].at).toBeGreaterThanOrEqual(of('callout')[0].at+225);
    await expect(page.locator('#ktDialog')).toBeHidden();
    if(!opts.practice)game.refresh();
    await expect(page.locator('#ktDialog')).toBeVisible({timeout:6500});
    const elapsed=await page.evaluate(()=>performance.now()-window.fxWinEvents.find(e=>e.cue==='callout').at);
    expect(elapsed).toBeGreaterThanOrEqual(2900);
    expect(game.errors).toEqual([]);
});

for(const opts of [{practice:true,fast:true},{reduced:true}])test('static winning cue '+JSON.stringify(opts),async({page})=>{
    const game=await fixture(page,opts);
    await game.finish();
    if(opts.fast)await expect(page.locator('#ktFieldOwner')).toContainText('上がり札');
    else await expect(page.locator('.kt-fx-stamp.is-big')).toHaveText('ヨーホー！');
    await expect(page.locator('#ktFieldCards .kt-field-top [data-card="wand-9"]')).toBeVisible();
    await expect(page.locator('.kt-fx-agari-slam,.kt-fx-agari-toss,.kt-fx-hit')).toHaveCount(0);
    await expect(page.locator('#ktDialog')).toBeVisible({timeout:5000});
    expect(game.errors).toEqual([]);
});

test('starting a new online round cancels pending old win',async({page})=>{
    const game=await fixture(page,{});
    await game.finish();
    await expect(page.locator('.kt-fx-agari-slam')).toHaveCount(1);
    game.next();
    await expect(page.locator('#ktHand .kt-card')).toHaveCount(8);
    await expect(page.locator('.kt-fx-agari-slam,.kt-fx-stamp.is-big,.kt-fx-agari-toss')).toHaveCount(0);
    await page.waitForTimeout(3100);
    await expect(page.locator('#ktDialog')).toBeHidden();
    expect(game.errors).toEqual([]);
});

for(const muted of [false,true])test('online finish follows audio preference muted='+muted,async({page})=>{
    await page.addInitScript(mute=>{
        localStorage.setItem('troy:kingdom-table:sound',mute?'off':'on');
        window.finishNotes=[];
        const edge=AudioParam.prototype.setValueAtTime;
        AudioParam.prototype.setValueAtTime=function(value,at){
            if(value===70)window.finishNotes.push(performance.now());
            return edge.call(this,value,at);
        };
    },muted);
    const game=await fixture(page,{});
    await game.finish();
    await expect(page.locator('.kt-fx-stamp.is-big')).toBeVisible();
    const sounded=await page.evaluate(()=>({notes:window.finishNotes,stamp:window.fxWinEvents.find(cue=>cue.cue==='callout')?.at}));
    expect(sounded.notes).toHaveLength(muted?0:1);
    if(!muted)expect(Math.abs(sounded.notes[0]-sounded.stamp)).toBeLessThan(50);
});

for (const [lang, width, label] of [['ja', 320, 'ヨーホー！'], ['ja', 390, 'ヨーホー！'], ['en', 390, 'YoHo！']]) {
    test('frameless final-play and score cues '+lang+' '+width, async ({page}) => {
        const game = await fixture(page,{lang,width,reduced:true});
        await game.finish();
        const title = page.locator('.kt-fx-stamp.is-big');
        await expect(title).toHaveText(label);
        await expect(title).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(title).toHaveCSS('border-top-width', '0px');
        await expect(title).toBeInViewport();
        const expectedFace = lang === 'ja' ? 'KT Victory Kana' : 'KT Almendra';
        expect(await title.evaluate(el => getComputedStyle(el).fontFamily)).toContain(expectedFace);
        if (lang === 'ja') {
            const faceLoaded = await title.evaluate(async el => {
                const faces = await document.fonts.load('800 30px "KT Victory Kana"', el.textContent);
                return faces.some(face => face.status === 'loaded');
            });
            expect(faceLoaded).toBe(true);
        }
        await expect(title).toHaveCSS('box-shadow', 'none');
        await page.evaluate(async () => {
            const fx = await import('/js/kingdomTable/effects.js?v=field-pose-v1-coin-impact-v1-almendra-v1-special-title-v1-pass-display-v1');
            fx.bubble('PASS', {left:innerWidth/2-10,top:innerHeight/2-56,width:20,height:10}, {treatment:'pass'});
            fx.orb('+2Đ', fx.boxAt({x:innerWidth/2,y:innerHeight/2},10,10), null, 'gold');
        });
        const score = page.locator('.kt-fx-orb').filter({hasText:'+2Đ'}).last();
        await expect(score).toBeVisible();
        await expect(score).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(score).toHaveCSS('border-top-width', '0px');
        await expect(score).toHaveCSS('box-shadow', 'none');
        const pass = page.locator('.kt-fx-bubble.is-pass');
        await expect(pass).toHaveText('PASS');
        await expect(pass).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(pass).toHaveCSS('border-top-width', '0px');
        expect(await pass.evaluate(el => getComputedStyle(el).fontFamily)).toContain('KT Almendra');
        expect(game.errors).toEqual([]);
    });
}
