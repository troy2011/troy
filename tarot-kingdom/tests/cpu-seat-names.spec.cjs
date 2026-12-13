const {test,expect}=require('@playwright/test');

for(const lang of ['ja','en']) test('rated CPU seat names fit on a 320px phone: '+lang,async({page})=>{
  const {CPU_ROSTER}=await import('../public/js/kingdomTable/cpuRoster.js');
  const {createMatch,startRound}=await import('../public/js/kingdomTable/match.js');
  const {viewRoom}=await import('../server/game.mjs');
  const match=createMatch({players:4});
  startRound(match);
  const room={code:'CPU234',owner:'viewer',seats:4,status:'playing',turnAt:Date.now(),match,members:[]};
  let rev=0;
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/api/**',r=>r.fulfill({json:r.request().url().endsWith('/me')
    ? {user:{name:'Test',rating:1300,games:1},activeRoom:room.code}
    : viewRoom(room,'viewer',++rev)}));
  for(let i=0;i<CPU_ROSTER.length;i+=3){
    const entries=Array.from({length:3},(_,s)=>CPU_ROSTER[(i+s)%CPU_ROSTER.length]);
    room.members=[{id:'viewer',name:'Test',rating:1300},...entries.map(c=>({id:null,name:c.name,rating:c.rating,cpuRosterId:c.id}))];
    await page.goto('/tarot-kingdom-table.html?fast&room=CPU234&lang='+lang);
    for(const [ix,c] of entries.entries()){
      const seat=page.locator('.kt-seat[data-seat="'+(ix+1)+'"]');
      const label=seat.locator('.kt-seat-name');
      const official=lang==='ja'?c.name:c.nameEn;
      await expect(label).toHaveText(official);
      await expect(label).toBeVisible();
      await expect(seat.locator('.kt-seat-name-full')).toBeHidden();
      expect(await label.evaluate(el=>Math.round(el.getBoundingClientRect().width)<=el.parentElement.clientWidth)).toBe(true);
    }
  }
});
