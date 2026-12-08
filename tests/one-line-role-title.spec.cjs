const {test,expect}=require('@playwright/test');
for(const [width,royal] of [[320,true],[390,true],[320,false]])test('doubloon payout title remains one line at '+width+' / royal='+royal,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),Game=await import('../server/game.mjs');
  const match=M.createMatch({players:3});M.startRound(match);
  const round=R.createRound({players:3}),deck=R.buildDeck();
  const hands=[royal?['sword-11','sword-12','sword-13','sword-14','sword-15','wand-2']:['sword-3','sword-4','sword-7','sword-9','sword-10','wand-2'],['coin-7','cup-4'],['cup-7','coin-4']]
     .map(ids=>ids.map(id=>deck.find(c=>c.id===id)));
  Object.assign(round,{
    players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:deck.filter(c=>!hands.flat().includes(c)),aside:[],
    field:{kind:null,count:0,role:null,plays:[]},back:false,lock:null,direction:1,cut:false,passed:[],
    trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,last:0,turn:0,dealer:0,drew:false,ceded:0,
    phase:'play',winner:null,openingWin:null,lastPlay:null,events:[],declinedLegalPlay:[false,true,true]
  });
  match.round=round;
  const room={code:'SPE222',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,
    members:['viewer','two','three'].map(id=>({id,name:id,rating:1000,shipId:'ranger'}))};
  let revision=0;
  await page.setViewportSize({width,height:700});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(url.pathname.endsWith('/action')){
      expect(Game.applyAction(room,0,route.request().postDataJSON().action).ok).toBe(true);revision++;
      while(round.field.kind && round.turn!==0){const pass=Game.applyAction(room,round.turn,{type:'pass'}); expect(pass.ok).toBe(true);revision++;}
    }
    return route.fulfill({json:Game.viewRoom(room,'viewer',revision)});
  });
  await page.goto('/tarot-kingdom-table.html?room=SPE222');
  await expect(page.locator('#ktTable')).toBeVisible();
  for(const c of hands[0].slice(0,5))await page.locator(`#ktHand [data-card="${c.id}"]`).click();
  await page.locator('#ktPlay').click();
  const title=page.locator('.kt-role-ship-title.is-visible');
  await expect(title).toHaveText(royal?'+12Đ':'+2Đ');
  const size=await title.evaluate(t=>{
    const parent=t.closest('.kt-role-ship').getBoundingClientRect();
    const b=t.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(t);
    const lines=new Set([...r.getClientRects()].map(x=>Math.round(x.top)));
    return {lineCount:lines.size,box:b.toJSON(),stage:parent.toJSON(),font:getComputedStyle(t).fontSize};
  });
  expect(size.lineCount).toBe(1); expect(size.box.left).toBeGreaterThanOrEqual(size.stage.left+4);
  expect(size.box.right).toBeLessThanOrEqual(size.stage.right-4);
  expect(parseFloat(size.font)).toBeGreaterThan(18);
  if (royal && width===320 && process.env.SINGLE_TITLE_SCREENSHOT) {
    await expect.poll(()=>title.evaluate(n=>+getComputedStyle(n).opacity)).toBeGreaterThan(.94);
    await page.screenshot({path:process.env.SINGLE_TITLE_SCREENSHOT});
  }
  expect(errors).toEqual([]);
});
