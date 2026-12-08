const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const fixture=String.raw`
window.queuePassFixture = (mode='other') => {
 clearTimeout(timer); timer=0;
 Fx.cancelAll();
 if(!match){
   match=createMatch({players:3}); startPoolRound(match);
   match.over=false; match.lastResult=null; seenEvents=0;
   showTableScreen(true); $('ktFelt').dataset.seats='3';
 }
 const round=match.round, deck=Rules.buildDeck(), c=id=>deck.find(x=>x.id===id);
 const field={kind:'normal',count:1,role:null,plays:[{by:1,cards:[c('wand-4')]}]};
 round.players[ME].hand=[c('cup-9'),c('cup-10')];
 round.players[2].hand=[c('coin-7'),c('wand-7')];
 if(mode==='other') Object.assign(round,{phase:'play',turn:2,last:1,field,passed:[],events:[],back:false,lock:null,cut:false,openingWin:null,winner:null});
 if(mode==='response') {
   if(!Rules.play(round,2,['coin-7'],'normal').ok) throw Error('fixture reply illegal');
 }
 if(mode==='same-field') {
   if(!Rules.pass(round,2).ok) throw Error('fixture pass illegal');
 }
 if(mode==='reverse') { round.back=true; round.events.push({type:'back',on:true}); }
 if(mode==='empty') Object.assign(round,{turn:ME,last:2,field:{kind:null,count:0,plays:[]},passed:[]});
 if(mode==='exchange') Object.assign(round,{turn:ME,phase:'exchange'});
 if(mode==='forced') {
   round.events.push({type:'pass',by:ME,auto:true});
   Object.assign(round,{turn:1,passed:[ME]});
 }
 render();
};
window.queuePassEvents=()=>match.round.events.filter(x=>x.by===ME&&x.type==='pass');
`;
const queued='#ktPass[data-pass-queued]';
async function enterPractice(page,lang='ja') {
 await page.setViewportSize({width:320,height:580});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route(/\/js\/kingdomTable\/ui\.js\?v=/,r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('public/js/kingdomTable/ui.js','utf8')+fixture}));
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html?fast&lang='+lang);
 await expect.poll(()=>page.evaluate(()=>typeof window.queuePassFixture)).toBe('function');
 await page.evaluate(()=>window.queuePassFixture());
}
for(const lang of ['ja','en']) test('queue, cancel and pass once locally '+lang,async({page})=>{
 await enterPractice(page,lang);
 const pass=page.locator('#ktPass');
 const plain=lang==='ja'?'パス':'Pass';
 await expect(pass).toHaveText(plain);
 await pass.click();
 await expect(page.locator(queued)).toBeVisible();
 await expect(pass).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>window.queuePassEvents())).toEqual([]);
 await pass.click();
 await expect(pass).toHaveText(plain);
 await expect(page.locator(queued)).toHaveCount(0);
 await page.evaluate(()=>window.queuePassFixture('response'));
 expect(await page.evaluate(()=>window.queuePassEvents())).toEqual([]);
 await page.evaluate(()=>window.queuePassFixture());
 await pass.click();
 await page.evaluate(()=>window.queuePassFixture('same-field'));
 await expect.poll(()=>page.evaluate(()=>window.queuePassEvents())).toHaveLength(1);
 await expect(page.locator(queued)).toHaveCount(0);
});
for(const mode of ['empty','response','reverse','exchange','forced'])test('queued pass safely retires on '+mode,async({page})=>{
 await enterPractice(page);
 await page.locator('#ktPass').click();
 await expect(page.locator(queued)).toBeVisible();
 await page.evaluate(x=>window.queuePassFixture(x),mode);
 await expect(page.locator(queued)).toHaveCount(0);
 expect(await page.evaluate(()=>window.queuePassEvents())).toHaveLength(mode==='forced'?1:0);
 if(mode==='empty') await expect(page.locator('#ktPass')).toBeDisabled();
 if(mode==='exchange') await expect(page.locator('#ktPass')).toHaveText('交換しない');
});

for(const changed of [false,true]) test('online '+(changed?'cancels on a new play':'sends exactly once on the same field'),async({page})=>{
 const R=await import('../public/js/kingdomTable/rules.js'), M=await import('../public/js/kingdomTable/match.js'), G=await import('../server/game.mjs');
 const deck=R.buildDeck(), c=id=>deck.find(x=>x.id===id),match=M.createMatch({players:3});
 M.startRound(match);
 const r=match.round;
 Object.assign(r,{phase:'play',turn:2,last:1,back:false,lock:null,cut:false,passed:[],events:[],openingWin:null,winner:null,field:{kind:'normal',count:1,role:null,plays:[{by:1,cards:[c('wand-4')]}]}});
 r.players[0].hand=[c('cup-9'),c('cup-10')];r.players[2].hand=[c('coin-7'),c('wand-7')];
 const room={code:'QP2345',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:[{id:'viewer',name:'Viewer',rating:1000},{id:'one',name:'One',rating:1000},{id:'two',name:'Two',rating:1000}]};
 let rev=1;const actions=[];
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/**',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1000,games:1},activeRoom:room.code}});
   if(path.endsWith('/action')){
     const action=route.request().postDataJSON().action;
     actions.push(action);
     expect(G.applyAction(room,0,action).ok).toBe(true);
     rev++;
   }
   return route.fulfill({json:G.viewRoom(room,'viewer',rev)});
 });
 await page.goto('/tarot-kingdom-table.html?lang=en&room='+room.code);
 await expect(page.locator('#ktTable')).toBeVisible();
 const pass=page.getByRole('button',{name:'Pass',exact:true});
 await pass.click();
 await expect(page.getByRole('button',{name:'Pass queued'})).toBeVisible();
 await page.getByRole('button',{name:'Pass queued'}).click();
 expect(actions).toHaveLength(0);
 await pass.click();
 expect(actions).toHaveLength(0);
 expect(G.applyAction(room,2,changed ? {type:'play',kind:'normal',ids:['coin-7']} : {type:'pass'}).ok).toBe(true);
 rev++;
 if (changed) {
   await expect(page.locator('#ktFieldCards [data-card="coin-7"]')).toBeVisible();
   await expect(pass).toBeEnabled();
 } else {
   await expect.poll(()=>actions.length,{timeout:6000}).toBe(1);
   expect(actions.map(a=>a.type)).toEqual(['pass']);
 }
 await expect(page.locator(queued)).toHaveCount(0);
 await page.waitForTimeout(700);
 expect(actions).toHaveLength(changed ? 0 : 1);
});
