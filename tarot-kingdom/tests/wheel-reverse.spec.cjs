const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
// Browser plugin not available. Exercise real rules and rotated private server views locally.
async function open(page,{online,seats,group,width}){
 const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),Game=await import('../server/game.mjs');
 const all=R.buildDeck(),get=id=>all.find(c=>c.id===id),trigger=group?['major-11','wand-11']:['major-11'];
 const hands=[[...trigger,'wand-2','cup-7'],...Array.from({length:seats-1},(_,i)=>['cup-'+(i+12),'coin-'+(i+12)])].map(ids=>ids.map(get)),field=(group?['sword-9','coin-9']:['sword-9']).map(get),used=new Set([...hands.flat(),...field].map(c=>c.id));
 const round=R.createRound({players:seats});Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:all.filter(c=>!used.has(c.id)),aside:[],field:{kind:'normal',count:field.length,role:null,plays:[{by:1,cards:field}]},direction:1,turn:0,last:1,phase:'play',winner:null,openingWin:null,back:false,lock:null,cut:false,passed:[],events:[],judgement:false,trashBy:null});
 const match=M.createMatch({players:seats});M.startRound(match);match.round=round;
 const room={code:'123456',owner:'viewer',seats,status:'playing',turnAt:Date.now(),match,members:hands.map((_,i)=>({id:i?'other-'+i:'viewer',name:i?'相手'+i:'あなた',rating:1000}))};let revision=0;
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
 await page.route('**/api/**',async route=>{const url=new URL(route.request().url());if(url.pathname==='/api/me')return route.fulfill({json:online?{user:{name:'テスト',rating:1000,games:0},activeRoom:room.code}:{user:null}});if(url.pathname.endsWith('/action')){expect(Game.applyAction(room,0,route.request().postDataJSON().action).ok).toBe(true);revision++;}return route.fulfill({json:Game.viewRoom(room,'viewer',revision)});});
 if(!online)await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({contentType:'text/javascript',body:'export * from "/js/kingdomTable/rules.js?fixture=reverse-real";export function createRound(){return '+JSON.stringify(round)+';}'}));
 const time=new Date('2026-11-16T00:00:00Z');await page.clock.install({time});await page.clock.pauseAt(new Date(time.getTime()+1000));await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});await page.goto(online?'/tarot-kingdom-table.html?room=123456':'/tarot-kingdom-table.html');if(!online){await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="'+seats+'"]').check();await page.locator('#ktStart').click();}
 await expect(page).toHaveTitle('タロットキングダム 卓上戦');await expect(page.locator('#ktTable')).toBeVisible();return{room,errors,trigger,passAll(){for(let n=0;round.field.kind;n++){expect(n).toBeLessThan(seats);expect(Game.applyAction(room,round.turn,{type:'pass'}).ok).toBe(true);revision++;}}};
}
for(const scenario of [{seats:3,width:390},{seats:4,width:320,group:true},{seats:3,width:390,online:true},{seats:4,width:1280,online:true,group:true}])test(scenario.seats+' seats '+(scenario.online?'online':'practice')+' keep normal turns with Justice and switch the field owner',async({page})=>{
 const f=await open(page,scenario);for(const id of f.trigger)await page.locator('#ktHand [data-card="'+id+'"]').click();await page.locator('#ktPlay').click();
 await expect(page.locator('#ktFieldState')).toContainText('11バック');await expect(page.locator('#ktSeatRight .kt-seat-panel')).toHaveAttribute('data-turn','current');await expect(page.locator('#ktMe')).toHaveAttribute('data-turn','owner');
 if(scenario.online){f.passAll();await page.clock.runFor(1100);}else await page.clock.runFor(250*(scenario.seats-1));
 await expect(page.locator('#ktFieldCards .kt-card')).toHaveCount(0);await expect(page.locator('#ktFieldState')).not.toContainText('11バック');await expect(page.locator('#ktMe')).toHaveClass(/is-turn/);await expect(page.locator('[data-turn=owner]')).toHaveCount(0);
 if(scenario.online){await page.reload();await expect(page.locator('#ktFieldState')).not.toContainText('11バック');}
 await page.clock.runFor(2000);await expect(page.locator('.kt-fx-stamp')).toHaveCount(0);
 if(process.env.KT_SHOTS){fs.mkdirSync(process.env.KT_SHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.KT_SHOTS,'reverse-'+scenario.seats+'-'+(scenario.online?'online':'practice')+'.png')});}
 await page.locator('#ktHand [data-card="wand-2"]').click();await page.locator('#ktPlay').click();await expect(page.locator('#ktSeatRight')).toHaveClass(/is-turn/);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(f.errors).toEqual([]);
});
