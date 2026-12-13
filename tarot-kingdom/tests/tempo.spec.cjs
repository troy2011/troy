const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
// Browser plugin not available. The virtual clock checks visible progress, not just timer constants.
async function open(page,{online,pass,width=390,clear,reduced=false,fast=false,combine=false}){
 const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),Game=await import('../server/game.mjs');
 const all=R.buildDeck(),get=id=>all.find(card=>card.id===id);
 const hands=(clear==='cut'?[['cup-2','cup-4'],['wand-8','cup-8','coin-2','coin-4'],['coin-3','coin-5']]:[['cup-2','cup-4'],['wand-2','wand-7'],['coin-2','coin-4']]).map(ids=>ids.map(get));
 const old=(clear==='pass'?['cup-14','sword-15']:clear==='cut'?['sword-7','wand-7']:[pass?'sword-15':'sword-3']).map(get);
 const last=clear==='pass'?2:0, plays=clear==='pass'?old.map(card=>({by:last,cards:[card]})):[{by:last,cards:old}];
 const used=new Set([...hands.flat(),...old].map(card=>card.id));
 const round=R.createRound({players:3});Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:all.filter(card=>!used.has(card.id)),aside:[],field:{kind:'normal',count:clear==='cut'?2:1,role:null,plays},turn:1,last,phase:'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:clear==='pass'?[0]:[],events:[],judgement:false,trashBy:null,han:[0,0,0]});
 if(!online&&!clear){round.han[0]=1;round.majorClearHan=[1,0,0];round.events=[{type:'majorClear',by:0,num:19,add:1,total:1}];}
 const match=M.createMatch({players:3});M.startRound(match);match.round=round;
 const room={code:'123456',owner:'viewer',seats:3,status:'playing',match,members:[{id:'viewer',name:'あなた',rating:1000},{id:null,name:'カイ',rating:1140},{id:clear?null:'other',name:'ミナ',rating:1000}]};Game.prepareTurn(room);
 const deterministicDelay=()=>0.5;
 room.cpuPlan.delay=(await import('../public/js/kingdomTable/ai.js')).cpuActionDelay(room.cpuPlan.action,round,1,deterministicDelay);
 const delay=room.cpuPlan.delay;
 await page.addInitScript(() => {
  Math.random = () => 0.5;
  localStorage.setItem('tarot-kingdom-table:cpu-card-coach-v1',JSON.stringify(['minor-8']));
 });
 const time=new Date('2026-11-16T00:00:00Z'),start=time.getTime()+1000;room.turnAt=start;if(room.cpuPlan)room.cpuPlan.turnAt=start;
 let revision=0;const traffic=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
 if(clear&&!reduced)await page.addInitScript(()=>{
  window.testSweeps=[];
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(frames,options){
   const animation=animate.call(this,frames,options);
   if(this.dataset.fieldSweep==='true' && frames[2]?.opacity===0){animation.pause();window.testSweeps.push(animation);}
   return animation;
  };
 });
 async function externalAdvance(at){
  const now=at??await page.evaluate(()=>Date.now());
  if(!Game.tick(room,now))return false;
  revision++;room.turnAt=now;if(room.cpuPlan){
   room.cpuPlan.turnAt=now;
   room.cpuPlan.delay=(await import('../public/js/kingdomTable/ai.js')).cpuActionDelay(room.cpuPlan.action,room.match.round,room.match.round.turn,deterministicDelay);
  }
  return true;
 }
 await page.route('**/api/**',async route=>{const url=new URL(route.request().url());traffic.push(url.pathname);
  if(url.pathname==='/api/me')return route.fulfill({json:online?{user:{name:'テスト',rating:1000,games:0},activeRoom:room.code}:{user:null}});
  if(url.pathname.endsWith('/tick')){
   await externalAdvance();
   if(combine&&revision===1)await externalAdvance(await page.evaluate(()=>Date.now())+2000);
  }
  return route.fulfill({json:Game.viewRoom(room,'viewer',revision)});
 });
 if(!online)await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({contentType:'text/javascript',body:'export * from "/js/kingdomTable/rules.js?fixture=tempo-real";export function createRound(){return '+JSON.stringify(round)+';}'}));
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});await page.clock.install({time});await page.clock.pauseAt(new Date(start));
 await page.goto(online?'/tarot-kingdom-table.html?room=123456':'/tarot-kingdom-table.html'+(fast?'?fast=1':''));if(!online){await page.locator('[data-tavern-mode=practice]').click(); await page.locator('input[name=ktSeats][value="3"]').check();await page.locator('#ktStart').click();}
 await expect(page).toHaveTitle('タロットキングダム 卓上戦');await expect(page.locator('#ktTable')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 return {traffic,errors,field:old.at(-1).id,externalAdvance,delay};
}
for(const online of [false,true])for(const pass of [false,true])test((online?'rated':'practice')+' CPU '+(pass?'passes':'plays')+' without an animation or polling wait',async({page})=>{
 const f=await open(page,{online,pass,width:online?1280:390}),delay=f.delay;
 const initialRoomReads=f.traffic.filter(p=>p==='/api/rooms/123456').length;
 await page.clock.runFor(delay-1);await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card',f.field);await expect(page.locator('#ktMessage')).not.toContainText('パス');
 await page.clock.runFor(6);
 if(online)await expect.poll(()=>f.traffic.filter(p=>p.endsWith('/tick')).length).toBe(1);
 if(pass)await expect(page.locator('#ktMessage')).toContainText('パス');else await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card','wand-7');
 await expect(page.locator('#ktFieldState')).not.toContainText(/重ね|同数字|同じA|同色の大札/);
 if(online)expect(f.traffic.filter(p=>p==='/api/rooms/123456')).toHaveLength(initialRoomReads);
 if(!pass){await page.clock.runFor(240);await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveClass(/is-landed/);await expect(page.locator('.kt-fx-card')).toHaveCount(0);}
 if(process.env.KT_SHOTS){fs.mkdirSync(process.env.KT_SHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.KT_SHOTS,(online?'online':'practice')+'-'+(pass?'pass':'play')+'.png')});}
 expect(f.errors).toEqual([]);
});

for(const online of [false,true])for(const clear of ['pass','cut'])test((online?'rated':'practice')+' waits for all old cards after '+clear,async({page})=>{
 const f=await open(page,{online,clear}),base=f.delay;
 const pile=page.locator('#ktFieldCards .kt-field-top .kt-card');
 const ticks=()=>f.traffic.filter(p=>p.endsWith('/tick')).length;
 await page.clock.runFor(base+6);
 await expect(pile).toHaveCount(0);
 await page.clock.runFor(400);
 const expected=clear==='pass'?2:4;
 await expect.poll(()=>page.evaluate(()=>window.testSweeps.length)).toBe(expected);
 await page.clock.runFor(1000);
 await expect(pile).toHaveCount(0);expect(ticks()).toBe(online?1:0);
 if(online&&clear==='pass'){
  // Simulate another tab advancing CPU and a newer response already in flight.
  expect(await f.externalAdvance()).toBe(true);
  await page.evaluate(async()=>{
   const entry=new URL(document.querySelector('script[src*="kingdomTable/ui.js"]').src);
   const ui=await (await fetch(entry)).text();
   const url=new URL(ui.match(/'([^']*online\.js\?[^']+)'/)[1],entry).href;
   const {send}=await import(url);
   await send('fixture-refresh');
  });
  await expect(pile).toHaveCount(0);
 }
 await page.evaluate(()=>window.testSweeps.slice(0,-1).forEach(animation=>animation.finish()));
 await expect(pile).toHaveCount(0);expect(ticks()).toBe(online?1:0);
 await page.evaluate(()=>window.testSweeps.at(-1).finish());
 await page.clock.runFor(100);
 await expect(pile).toHaveAttribute('data-card',/^coin-[24]$/);
 await expect(page.locator('.kt-fx-card[data-card="'+f.field+'"]')).toHaveCount(0);
 expect(f.errors).toEqual([]);
});
test('rated reduced motion skips the sweep gate but keeps new pacing',async({page})=>{
 const f=await open(page,{online:true,clear:'pass',reduced:true});
 const pile=page.locator('#ktFieldCards .kt-field-top .kt-card');
 await page.clock.runFor(f.delay+6);await expect(pile).toHaveCount(0);
 await expect(page.locator('.kt-fx-card')).toHaveCount(0);
 await page.clock.runFor(826);await expect(pile).toHaveAttribute('data-card',/^coin-[24]$/);
 expect(f.errors).toEqual([]);
});
test('fast practice keeps its 60ms pace and skips the sweep gate',async({page})=>{
 const f=await open(page,{online:false,clear:'pass',fast:true});
 const pile=page.locator('#ktFieldCards .kt-field-top .kt-card');
 await page.clock.runFor(60);await expect(pile).toHaveCount(0);
 await expect(page.locator('.kt-fx-card')).toHaveCount(0);
 await page.clock.runFor(60);await expect(pile).toHaveAttribute('data-card',/^coin-[24]$/);
 expect(f.errors).toEqual([]);
});

test('rated batching hides a next play already received in the same clear response',async({page})=>{
 const f=await open(page,{online:true,clear:'pass',combine:true});
 const card=page.locator('#ktFieldCards .kt-field-top .kt-card');
 await page.clock.runFor(f.delay+6);
 await expect(card).toHaveClass(/is-arriving/);
 await expect(card).toBeHidden();
 await page.clock.runFor(1000);
 await expect.poll(()=>page.evaluate(()=>window.testSweeps.length)).toBe(2);
 await expect(card).toBeHidden();
 await expect(page.locator('.kt-fx-card[data-card^="coin-"]')).toHaveCount(0);
 await page.evaluate(()=>window.testSweeps.forEach(animation=>animation.finish()));
 await expect(card).toBeVisible();
 await expect(card).toHaveAttribute('data-card',/^coin-[24]$/);
 expect(f.errors).toEqual([]);
});
test('rated reload settles onto the current board without replaying a past sweep',async({page})=>{
 const f=await open(page,{online:true,clear:'pass'});
 const card=page.locator('#ktFieldCards .kt-field-top .kt-card');
 await page.clock.runFor(f.delay+6);
 await expect(card).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>window.testSweeps.length)).toBe(2);
 await page.reload();
 await expect(page.locator('#ktTable')).toBeVisible();
 await page.clock.runFor(826);
 await expect(card).toHaveAttribute('data-card',/^coin-[24]$/);
 expect(await page.evaluate(()=>window.testSweeps.length)).toBe(0);
 expect(f.errors).toEqual([]);
});

test('the first field card leaves the deck only after the final hand card lands',async({page})=>{
 await page.setViewportSize({width:390,height:780});
 await page.addInitScript(()=>{
  window.openingDeal=[];
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(frames,options){
   const a=animate.call(this,frames,options);
   if(options?.id==='kt-opening-hand-deal'){a.pause();window.openingDeal.push(a);}
   return a;
  };
 });
 await page.route('**/api/**',route=>route.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html?seed=3');
 await page.locator('[data-tavern-mode=practice]').click();
 await page.locator('input[name=ktSeats][value="3"]').check();
 await page.locator('#ktStart').click();
 const first=page.locator('#ktFieldCards .kt-field-top .kt-card');
 const flight=page.locator('.kt-fx [data-opening-field]');
 await expect.poll(()=>page.evaluate(()=>window.openingDeal.length)).toBe(24);
 await expect(first).toBeHidden();
 await expect(flight).toHaveCount(0);
 await page.evaluate(()=>window.openingDeal.slice(0,-1).forEach(a=>a.finish()));
 await expect(flight).toHaveCount(0);
 await page.evaluate(()=>window.openingDeal.at(-1).finish());
 await expect(flight).toHaveCount(1);
 await expect(first).toHaveClass(/is-landed/);
});
