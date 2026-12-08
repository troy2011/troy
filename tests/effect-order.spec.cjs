const {test,expect}=require('@playwright/test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
async function setup(page,{online=false,wasBack=false,pass=false,reduced=false,paused=false}={}){
    const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js');
    const Game=await import(pathToFileURL(resolve('server/game.mjs')).href);
    const all=R.buildDeck(),get=id=>all.find(c=>c.id===id);
    const hands=[['wand-11','wand-2'],pass?['cup-12','sword-13']:['cup-9','cup-13'],['sword-2','coin-6']].map(ids=>ids.map(get));
    const used=new Set(hands.flat().map(c=>c.id)),round=R.createRound({players:3});
    Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),field:{kind:null,count:0,role:null,plays:[]},
       turn:0,last:0,phase:'play',winner:null,openingWin:null,back:wasBack,lock:null,direction:1,cut:false,passed:[],events:[],aside:[],deck:all.filter(c=>!used.has(c.id)),judgement:false,trashBy:null,han:[0,0,0]});
    const match=M.createMatch({players:3});M.startRound(match);match.round=round;delete match.rng;
    const room={code:'123456',owner:'viewer',seats:3,status:'playing',match,members:[{id:'viewer',name:'あなた',rating:1000},{id:null,name:'NPC',rating:1140},{id:'other',name:'同席',rating:1000}]};
    Game.prepareTurn(room);
    let revision=0;const requests=[],errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/api/**',async route=>{
        const path=new URL(route.request().url()).pathname;requests.push(path);
        if(path==='/api/me')return route.fulfill({json:online?{user:{name:'テスト',rating:1000,games:0},activeRoom:room.code}:{user:null}});
        if(path.endsWith('/action')){assert.equal(Game.applyAction(room,0,route.request().postDataJSON().action).ok,true);revision++;}
        if(path.endsWith('/tick')&&Game.tick(room,Date.now()))revision++;
        return route.fulfill({json:Game.viewRoom(room,'viewer',revision)});
    });
    if(!online)await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({contentType:'text/javascript',body:'export * from "/js/kingdomTable/rules.js?fixture=effect-real";export function createRound(){return '+JSON.stringify(round)+';}'}));
    await page.addInitScript(({paused})=>{
       window.effectTrace={stamp:null,retired:null,next:null,flight:null,passed:null};
       new MutationObserver(records=>{
          for(const rec of records) {
             for(const n of rec.addedNodes){
                if(!(n instanceof Element))continue;
                if(n.matches('.kt-fx-stamp')&&n.textContent.includes('11バック'))window.effectTrace.stamp={text:n.textContent,at:performance.now()};
                if(n.matches('.kt-fx-bubble')&&n.textContent==='パス')window.effectTrace.passed=performance.now();
                if(n.matches('.kt-fx-card[data-card^=cup-]'))window.effectTrace.next={card:n.dataset.card,at:performance.now()};
             }
             for(const n of rec.removedNodes){
                if(n instanceof Element && n.matches('.kt-fx-stamp')&&n.textContent.includes('11バック'))window.effectTrace.retired=performance.now();
             }
          }
       }).observe(document,{subtree:true,childList:true});
       if(paused){
          const original=Element.prototype.animate;
          Element.prototype.animate=function(...args){
              const animation=original.apply(this,args);
              if(this.matches('.kt-fx-card[data-card="wand-11"]')){animation.pause();window.effectTrace.flight=animation;}
              return animation;
          };
       }
    },{paused});
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
    await page.goto(online?'/tarot-kingdom-table.html?room=123456':'/tarot-kingdom-table.html');
    if(!online){await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check();await page.locator('#ktStart').click();}
    await expect(page.locator('#ktTable')).toBeVisible();
    await page.locator('#ktHand [data-card=wand-11]').click();
    await page.locator('#ktPlay').click();
    return {room,requests,errors,advanceExternally(){assert.equal(Game.tick(room,room.turnAt+501),true);revision++;}};
}
for(const cfg of [{},{online:true},{online:true,wasBack:true},{pass:true}])test('board state cue resolves before CPU '+JSON.stringify(cfg),async({page})=>{
    const f=await setup(page,cfg), label=cfg.wasBack?'11バック解除':'11バック';
    const cue=page.locator('.kt-fx-stamp').filter({hasText:label});
    await expect(cue).toBeVisible();
    if(cfg.pass){
       expect(await page.evaluate(()=>window.effectTrace.passed)).toBeNull();
       await expect(cue).toHaveCount(0);
       await expect.poll(()=>page.evaluate(()=>window.effectTrace.passed)).not.toBeNull();
       const trace=await page.evaluate(()=>window.effectTrace);
       expect(trace.passed).toBeGreaterThanOrEqual(trace.retired);
    }else{
       const target=cfg.wasBack?'cup-13':'cup-9';
       await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card',target);
       const trace=await page.evaluate(()=>window.effectTrace);
       expect(trace.next.card).toBe(target);
       expect(trace.retired-trace.stamp.at).toBeGreaterThanOrEqual(335);
       expect(trace.next.at).toBeGreaterThanOrEqual(trace.retired);
       if(cfg.online)expect(f.room.match.round.events.at(-1).cards[0].id).toBe(target);
    }
    expect(f.errors).toEqual([]);
});
test('a rated slow flight does not let either CPU action or effect run ahead of actual landing',async({page})=>{
    const f=await setup(page,{online:true,paused:true});
    await expect.poll(()=>page.evaluate(()=>!!window.effectTrace.flight)).toBe(true);
    await page.waitForTimeout(650);
    expect(f.requests.some(url=>url.endsWith('/tick'))).toBe(false);
    expect(await page.evaluate(()=>window.effectTrace.stamp)).toBeNull();
    await page.evaluate(()=>window.effectTrace.flight.finish());
    await expect(page.locator('.kt-fx-stamp')).toHaveText('11バック');
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card','cup-9');
    const trace=await page.evaluate(()=>window.effectTrace);
    expect(trace.next.at).toBeGreaterThanOrEqual(trace.retired);
    expect(f.errors).toEqual([]);
});
test('rated reduced motion applies reversal with no waiting for decorative flight',async({page})=>{
    const f=await setup(page,{online:true,reduced:true});
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card','cup-9');
    expect(f.room.match.round.events.at(-1).cards[0].id).toBe('cup-9');
    expect(f.errors).toEqual([]);
});

test('a newer externally advanced rated snapshot waits behind the state cue',async({page})=>{
    const f=await setup(page,{online:true});
    const top=page.locator('#ktFieldCards .kt-field-top .kt-card');
    await expect(page.locator('.kt-fx-stamp')).toHaveText('11バック');
    f.advanceExternally();
    expect(f.room.match.round.events.at(-1).cards[0].id).toBe('cup-9');
    await page.evaluate(async()=>{
        const entry=new URL(document.querySelector('script[src*="kingdomTable/ui.js"]').src);
        const {send}=await import(new URL('online.js'+entry.search,entry));
        await send('fixture-refresh');
    });
    await expect(top).toHaveAttribute('data-card','wand-11');
    await expect(top).toHaveAttribute('data-card','cup-9');
    const trace=await page.evaluate(()=>window.effectTrace);
    expect(trace.next.at).toBeGreaterThanOrEqual(trace.retired);
    expect(f.errors).toEqual([]);
});

test('ending practice cancels a pending state cue and its CPU handoff',async({page})=>{
    const f=await setup(page,{paused:true});
    await expect.poll(()=>page.evaluate(()=>!!window.effectTrace.flight)).toBe(true);
    await page.locator('#ktSettings').click(); await page.locator('#ktExitCpu').click();
    await page.getByRole('button',{name:'終了して戻る'}).click();
    await expect(page.locator('#ktSetup')).toBeVisible();
    await page.evaluate(()=>window.effectTrace.flight.finish());
    await page.waitForTimeout(660);
    expect(await page.evaluate(()=>[window.effectTrace.stamp,window.effectTrace.next])).toEqual([null,null]);
    expect(f.errors).toEqual([]);
});
