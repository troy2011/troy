const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
// Browser plugin not available. Both transports use the real rules and private server views.
async function open(page,scenario={}) {
 const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),Game=await import('../server/game.mjs');
 const all=R.buildDeck(),get=id=>all.find(card=>card.id===id),target=scenario.target||'sword-7';
 const own=scenario.stuck?['major-16','major-17']:['wand-2','cup-3','sword-4','coin-5','wand-8','cup-11','coin-15'];
 const hands=[own,['cup-2','sword-2'],['coin-2','wand-3'],...(scenario.seats===4?[['sword-3','coin-3']]:[])].map(ids=>ids.map(get));
 const aside=scenario.exchange?[get('major-15')]:[],used=new Set([...hands.flat(),...aside,get(target)].map(card=>card.id));
 const round=R.createRound({players:hands.length});Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:[...all.filter(card=>!used.has(card.id)),get(target)],aside,
 field:{kind:null,count:0,role:null,plays:[]},turn:0,last:0,phase:scenario.exchange?'exchange':'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:[],events:[],judgement:false,trashBy:null,drew:false,ceded:0,han:hands.map(()=>0)});
 const match=M.createMatch({players:hands.length});M.startRound(match);match.round=round;
 const room={code:'123456',owner:'viewer',seats:hands.length,status:'playing',turnAt:Date.now(),match,members:hands.map((_,i)=>({id:i?'other-'+i:'viewer',name:i?'相手'+i:'あなた',rating:1000}))};
 let revision=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
 await page.route('**/api/**',async route=>{const url=new URL(route.request().url());if(url.pathname==='/api/me')return route.fulfill({json:scenario.online?{user:{name:'テスト',rating:1000,games:0},activeRoom:room.code}:{user:null}});
 if(url.pathname.endsWith('/action')){const action=route.request().postDataJSON().action;expect(Game.applyAction(room,0,action).ok).toBe(true);revision++;}
 return route.fulfill({json:Game.viewRoom(room,'viewer',revision)});
 });
 if(!scenario.online)await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({contentType:'text/javascript',body:'export * from "/js/kingdomTable/rules.js?fixture=draw-real";export function createRound(){return '+JSON.stringify(round)+';}'}));
 const time=new Date('2026-11-16T00:00:00Z');await page.clock.install({time});await page.clock.pauseAt(new Date(time.getTime()+1000));await page.setViewportSize({width:scenario.width||390,height:844});await page.emulateMedia({reducedMotion:scenario.motion?'no-preference':'reduce'});
 await page.goto(scenario.online?'/tarot-kingdom-table.html?room=123456':'/tarot-kingdom-table.html');if(!scenario.online){await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="'+hands.length+'"]').check();await page.locator('#ktStart').click();}
 await expect(page).toHaveTitle('タロットキングダム 卓上戦');await expect(page.locator('#ktTable')).toBeVisible();await expect(page.locator('#ktHand .is-drawn')).toHaveCount(0);
 return {room,errors,target,async opponentDraw(){round.turn=1;round.drew=false;expect(Game.applyAction(room,1,{type:'draw'}).ok).toBe(true);revision++;},async shot(name){if(process.env.KT_SHOTS){fs.mkdirSync(process.env.KT_SHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.KT_SHOTS,name+'.png')});}}};
}
for(const scenario of [{width:320},{width:390,target:'major-16',motion:true},{width:390,online:true},{width:1280,seats:4,online:true,target:'major-19'}])test('a new draw is identified privately at '+scenario.width+'px '+(scenario.online?'online':'practice'),async({page})=>{
 const f=await open(page,scenario),hand=page.locator('#ktHand');const selected='wand-2';await hand.locator('[data-card="'+selected+'"]').click();await page.locator('#ktDraw').click();
 const fresh=hand.locator('.is-drawn');await expect(fresh).toHaveCount(1);await expect(fresh).toHaveAttribute('data-card',f.target);await expect(fresh).not.toHaveClass(/is-selected/);await expect(hand.locator('[data-card="'+selected+'"]')).toHaveClass(/is-selected/);
 await expect(fresh).toHaveAttribute('aria-label',/引いた札/);expect(await fresh.evaluate(node=>getComputedStyle(node,'::after').content)).toBe('"NEW"');
 const id=card=>hand.locator('[data-card="'+card+'"]');
 const lift=element=>element.evaluate(node=>getComputedStyle(node).getPropertyValue('--kt-card-lift').trim());
 await page.mouse.move(0,0);
 expect(await lift(fresh)).toBe('0px');expect(await lift(id(selected))).toBe('14px');
 await fresh.click();expect(await lift(fresh)).toBe('14px');
 await fresh.click();expect(await lift(fresh)).toBe('0px');
 const rank=f.target==='sword-7'?'ソードの7':f.target==='major-16'?'大札16 塔':'大札19 太陽';await expect(page.locator('#ktMessage')).toContainText(rank);
 await hand.locator('[data-card="'+selected+'"]').click();await expect(page.locator('#ktSelection')).toHaveText('引いた札：'+rank);
 if(scenario.online){await page.clock.runFor(1100);await expect(fresh).toHaveAttribute('data-card',f.target);}
 await page.locator('#ktSettings').click(); await page.locator('#ktArrange').click();await fresh.click();await page.locator('#ktMoveLeft').click();await page.locator('#ktArrangeDone').click();await expect(hand.locator('.is-drawn')).toHaveAttribute('data-card',f.target);await expect(page.locator('#ktSelection')).toContainText(rank);
 await page.clock.runFor(400);await expect(page.locator('.kt-fx-card')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(await fresh.evaluate(node=>getComputedStyle(node).zIndex===node.style.getPropertyValue('--kt-card-order'))).toBe(true);
 await f.shot('draw-'+scenario.width+'-'+(scenario.online?'online':'practice'));
 await hand.locator('[data-card="wand-2"]').click();await page.locator('#ktPlay').click();await expect(hand.locator('.is-drawn')).toHaveCount(0);await expect(page.locator('#ktSelection')).not.toContainText('引いた札');expect(f.errors).toEqual([]);
 if(scenario.online){expect(f.room.match.round.events.find(e=>e.type==='draw').cards).toBeUndefined();}
});
test('an unplayable draw stays marked after the automatic cede',async({page})=>{
 const f=await open(page,{online:true,stuck:true,target:'major-18'});await page.locator('#ktDraw').click();await expect(page.locator('#ktHand .is-drawn')).toHaveAttribute('data-card','major-18');await expect(page.locator('#ktSelection')).toContainText('大札18 月');await page.clock.runFor(1100);await expect.poll(()=>f.room.match.round.turn).toBe(1);await expect(page.locator('#ktSelection')).toContainText('大札18 月');expect(f.errors).toEqual([]);
});
test('a Devil replacement is highlighted and an unchanged reconnect is not treated as a new draw',async({page})=>{
 const f=await open(page,{online:true,exchange:true,target:'major-17'});await page.locator('#ktHand [data-card="wand-2"]').click();await page.locator('#ktPlay').click();await expect(page.locator('#ktHand .is-drawn')).toHaveAttribute('data-card','major-17');await expect(page.locator('#ktSelection')).toContainText('大札17 星');await expect(page.locator('#ktHand .kt-card')).toHaveCount(7);await page.reload();await expect(page.locator('#ktTable')).toBeVisible();await expect(page.locator('#ktHand .is-drawn')).toHaveCount(0);expect(f.errors).toEqual([]);
});
test('an opponent draw reveals neither its identity nor a false own-hand marker',async({page})=>{
 const f=await open(page,{online:true,target:'major-19'});await f.opponentDraw();await page.clock.runFor(1100);await expect(page.locator('#ktMessage')).toContainText('1枚引いた');await expect(page.locator('#ktHand .is-drawn')).toHaveCount(0);await expect(page.locator('#ktMessage')).not.toContainText('大札19');await expect(page.locator('#ktSelection')).not.toContainText('引いた札');expect(f.errors).toEqual([]);
});
