const {test,expect}=require('@playwright/test');
for (const reducedMotion of ['no-preference', 'reduce']) for(const call of [false,true]) test('rated Đ updates at landing; chips pause and roll before results: '+reducedMotion+(call?' CALL':''),async({page})=>{
const R=await import('../public/js/kingdomTable/rules.js'), M=await import('../public/js/kingdomTable/match.js'), G=await import('../server/game.mjs');
const ids=call?['wand-3','cup-4','sword-5','coin-6']:['wand-3','cup-4','sword-5','coin-6','wand-7'];
const all=R.buildDeck(),get=id=>all.find(c=>c.id===id);
const m=M.createMatch({players:3});const r=R.createRound({players:3});
Object.assign(r,{phase:'play',winner:null,openingWin:null,turn:0,last:0,events:[],back:false,cut:false,lock:null,judgement:false,han:[0,0,0],passed:[],field:call?{kind:'normal',count:1,role:null,plays:[{by:2,cards:[get('wand-7')]}]}:{kind:null,count:0,role:null,plays:[]},players:[ids,['coin-3','coin-4'],['coin-5','cup-8']].map(hand=>({hand:hand.map(get),grave:[]}))});
m.round=r;m.hanPool={current:[0,0,0],carry:[0,0,0]};
const room={match:m,seats:3,owner:'u0',code:'239239',status:'playing',turnAt:Date.now(),members:[{id:'u0',name:'Viewer',rating:1300},{id:null,name:'CPU1',rating:1300},{id:null,name:'CPU2',rating:1300}]};let rev=0, readsAfterWin=0;
await page.route('**/api/**',route=>{
 const p=new URL(route.request().url()).pathname;
 if(p==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1300,games:4},activeRoom:room.code}});
 if(p.endsWith('/action')){expect(G.applyAction(room,0,route.request().postDataJSON().action).ok).toBe(true);rev++;}
 if (rev && !p.endsWith('/action')) readsAfterWin++;
 return route.fulfill({json:G.viewRoom(room,'u0',rev + readsAfterWin)});
});
await page.emulateMedia({reducedMotion});
await page.setViewportSize({width:390,height:844});
await page.goto('/tarot-kingdom-table.html?room=239239');
await expect(page.locator('#ktMe .kt-chip')).toHaveText('1000');
const chips=page.locator('#ktMe .kt-chip');
const doubloons=page.locator('#ktMe .kt-seat-doubloons');
const dialog=page.locator('#ktDialog');
const before=await doubloons.textContent();
await page.evaluate((before) => {
 window.scoreTimeline = {landed:false,hanAt:null,frames:[],ship:null};
 window.scoreWatch = new MutationObserver(records => {
  const log=window.scoreTimeline;
  if(records.some(r=>[...r.removedNodes].some(n=>n.classList?.contains('kt-fx-agari-slam')))) log.landed=true;
  const chips=document.querySelector('#ktMe .kt-chip')?.textContent;
  const doubloons=document.querySelector('#ktMe .kt-seat-doubloons')?.textContent;
  const open=!document.getElementById('ktDialog').hidden;
  const ship=document.querySelector('.kt-role-ship');
  if(ship&&!log.ship) log.ship={amount:ship.dataset.doubloons,open};
  if(log.hanAt===null&&doubloons!==before) log.hanAt=performance.now();
  const otherChips=[...document.querySelectorAll('#ktSeatLeft .kt-chip,#ktSeatRight .kt-chip')].map(n=>Number(n.textContent)).sort((a,b)=>a-b);
  const values=[Number(chips),...otherChips];
  if(String(log.frames.at(-1)?.values)!==String(values))
   log.frames.push({values,open,landed:log.landed,at:performance.now()});
 });
 window.scoreWatch.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
}, before);
for(const id of ids)await page.locator('#ktHand [data-card="'+id+'"]').click();
await page.locator('#ktPlay').click();
await expect.poll(()=>rev).toBe(1);
if(reducedMotion==='no-preference') {
 await expect(chips).toHaveText('1000');
 await expect(doubloons).toHaveText(before);
}
await expect(dialog).toBeHidden();
const wantChips=String(m.chips[0]), wantDoubloons=m.lastResult.winnerHan+'Đ';
await expect(doubloons).toHaveText(wantDoubloons);
if(reducedMotion==='no-preference') await expect(chips).toHaveText('1000');
await expect(chips).toHaveText(wantChips);
await expect.poll(()=>readsAfterWin).toBeGreaterThan(0);
await expect(dialog).toBeVisible({timeout:20000});
const log=await page.evaluate(() => { window.scoreWatch.disconnect(); return window.scoreTimeline; });
const changes=log.frames.filter(f=>f.values.some(n=>n!==1000));
expect(changes.at(-1).values).toEqual([m.chips[0],...m.chips.slice(1).sort((a,b)=>a-b)]);
expect(changes.every(f=>!f.open)).toBe(true);
if(reducedMotion==='no-preference'){
 expect(changes.length).toBeGreaterThan(3);
 expect(changes[0].at-log.hanAt).toBeGreaterThanOrEqual(380);
 expect(changes.every(f=>f.landed)).toBe(true);
 expect(changes.every((f,i)=>!i||f.values.every((n,seat)=>seat===0?n>=changes[i-1].values[seat]:n<=changes[i-1].values[seat]))).toBe(true);
} else expect(changes).toHaveLength(1);
await expect(dialog.locator('.kt-score').first().locator('.kt-chip').first()).toHaveText(wantChips);
if(reducedMotion==='no-preference') expect(log.ship).toEqual({amount:call?'2':'3',open:false});
else expect(log.ship).toBeNull();
await page.reload();
await expect(chips).toHaveText(wantChips);
await expect(doubloons).toHaveText(wantDoubloons);
});
