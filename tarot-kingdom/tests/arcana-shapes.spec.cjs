const { test, expect } = require('@playwright/test');
for (const width of [320,390,1180]) {
test('old rank helpers and current arcana art are legible in the live table at '+width, async ({page},info)=>{
 const R=await import('../public/js/kingdomTable/rules.js');
 const M=await import('../public/js/kingdomTable/match.js');
 const G=await import('../server/game.mjs');
 const deck=R.buildDeck();
 const hand=[deck.find(c=>!c.major&&c.suit==='sword'&&c.num===10),deck.find(c=>!c.major&&c.suit==='cup'&&c.num===13),...([0,1,16,17,18,19,20].map(n=>deck.find(c=>c.major&&c.num===n)))];
 const match=M.createMatch({players:3}); M.startRound(match);
 const round=R.createRound({players:3});
 const fieldCard=deck.find(c=>!c.major&&c.suit==='coin'&&c.num===10);
 Object.assign(round,{players:[hand,[],[]].map(cards=>({hand:cards,grave:[],exiled:[]})),deck:[],aside:[],back:false,lock:null,direction:1,cut:false,passed:[],han:[0,0,0],lastCardHan:0,last:2,turn:1,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[],field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[fieldCard]}]}});
 match.round=round;
 const room={code:'FRME22',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:['viewer','other-1','other-2'].map(id=>({id,name:id,rating:1000}))};
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',route=>route.fulfill({json:new URL(route.request().url()).pathname==='/api/me'?{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}:G.viewRoom(room,'viewer',1)}));
 await page.setViewportSize({width,height:760});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/tarot-kingdom-table.html?room=FRME22');
 const cards=page.locator('#ktHand .kt-card');
 await expect(cards).toHaveCount(hand.length);
 const marks=await cards.evaluateAll(cs=>cs.map(c=>{const rank=c.querySelector('.kt-card-rank'),s=getComputedStyle(rank),v=rank.querySelector('.kt-card-value');return {kind:c.dataset.suit,col:s.color,bg:s.backgroundColor,gradient:getComputedStyle(v).backgroundImage,majorDigit:v.querySelector(".kt-card-major-digit")?.textContent??null,shape:s.borderTopLeftRadius,num:v.textContent,fits:v.getBoundingClientRect().width<=rank.getBoundingClientRect().width-1};}));
 for(const m of marks){
  expect(m.shape).toBe('3px');expect(m.fits).toBe(true);
  expect(m.bg).toBe('rgba(12, 15, 18, 0.94)');
 }
 expect(marks.find(x=>x.kind==='major'&&x.num==='1').gradient).toContain('linear-gradient');
 const special=marks.filter(x=>x.kind==='major'&&Number(x.num)>=16&&Number(x.num)<=19);
 expect(special.every(m=>m.majorDigit==='1')).toBe(true);
 expect(new Set(special.map(m=>m.col)).size).toBe(4);
 await expect.poll(()=>cards.locator('img.kt-card-art').evaluateAll(imgs=>imgs.filter(i=>i.naturalWidth===160&&i.src.includes('20261129-round-minor-square-major')).length)).toBe(hand.length);
 await expect(page.locator('#ktFieldCards .kt-card-rank')).toHaveCSS('border-radius','3px');
 await page.locator('#ktFieldCards button.kt-card').click();
 const zoom=page.locator('#ktZoom img');
 await expect(zoom).toBeVisible();
 await expect.poll(()=>zoom.evaluate(i=>i.naturalWidth)).toBe(640);
 expect(await zoom.getAttribute('src')).toContain('20261129-round-minor-square-major');
 await page.keyboard.press('Escape');
 await expect(page.locator('#ktZoom')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
 await page.screenshot({path:info.outputPath('arcana.png')});
});}

