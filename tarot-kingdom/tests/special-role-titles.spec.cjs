const {test,expect}=require('@playwright/test');
for(const [reducedMotion,five] of [['no-preference',false],['reduce',false],['no-preference',true]])test('special roles appear above cards and a direct win has no field-clear voyage: '+reducedMotion+' / five='+five,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),Game=await import('../server/game.mjs');
  const match=M.createMatch({players:3});M.startRound(match);
  const round=R.createRound({players:3}),deck=R.buildDeck();
  const hands=[five?['wand-6','cup-6','sword-6','wand-8','sword-8']:['wand-6','cup-6','sword-6'],['coin-7','cup-4'],['cup-7','coin-4']]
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
  await page.setViewportSize({width:320,height:700});await page.emulateMedia({reducedMotion});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(url.pathname.endsWith('/action')){
      expect(Game.applyAction(room,0,route.request().postDataJSON().action).ok).toBe(true);revision++;
    }
    return route.fulfill({json:Game.viewRoom(room,'viewer',revision)});
  });
  await page.goto('/tarot-kingdom-table.html?room=SPE222');
  await expect(page.locator('#ktTable')).toBeVisible();
  for(const c of hands[0].slice())await page.locator(`#ktHand [data-card="${c.id}"]`).click();
  await page.locator('#ktPlay').click();
  const title=page.locator('.kt-special-role-title');
  const ship=page.locator('.kt-role-ship');
  await expect(title).toHaveText(five?'FULL SAIL':'THREE OF A KIND');
  if(five) await expect(ship).toHaveCount(0);
  await expect(title).toHaveCSS('font-family',/KT Almendra/);
  const b=await title.boundingBox(),c=await page.locator('#ktFieldCards').boundingBox();
  expect(b.y+b.height).toBeLessThanOrEqual(c.y+2);
  expect(b.x).toBeGreaterThanOrEqual(7);expect(b.x+b.width).toBeLessThanOrEqual(313);
  if(!five && reducedMotion==='no-preference' && process.env.SPECIAL_ROLE_SCREENSHOT) {
    await expect.poll(()=>title.evaluate(node=>+getComputedStyle(node).opacity)).toBeGreaterThan(.94);
    await page.screenshot({path:process.env.SPECIAL_ROLE_SCREENSHOT});
  }
  await expect(title).toHaveText('NO QUARTER');
  await expect(page.locator('#ktDialog')).not.toBeVisible();
  await expect(page.locator('#ktDialog')).toBeVisible();
  await expect(title).toHaveCount(0);
  expect(errors).toEqual([]);
});
