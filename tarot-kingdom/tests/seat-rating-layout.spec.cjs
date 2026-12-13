const {test,expect}=require('@playwright/test');
for(const [width,seats,lang] of [[320,4,'ja'],[390,4,'ja'],[320,3,'ja'],[320,4,'en']])test(`fixed ratings clear hand counts at ${width}px, ${seats} seats, ${lang}`,async({page})=>{
 const M=await import('../public/js/kingdomTable/match.js'),G=await import('../server/game.mjs');
 const {CPU_ROSTER}=await import('../public/js/kingdomTable/cpuRoster.js');
 const match=M.createMatch({players:seats});M.startRound(match);
 const members=[{id:'viewer',name:'あなた',rating:1490},...CPU_ROSTER.slice(-seats+1).map(({id,name,rating})=>({id:null,cpuRosterId:id,name,rating}))];
 const room={code:'SEAT24',owner:'viewer',seats,status:'playing',turnAt:Date.now(),match,members};
 await page.setViewportSize({width,height:720});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/**',route=>new URL(route.request().url()).pathname==='/api/me'
     ?route.fulfill({json:{user:{name:'テスト',rating:1490},activeRoom:room.code}})
     :route.fulfill({json:G.viewRoom(room,'viewer',0)}));
 await page.goto('/tarot-kingdom-table.html?room=SEAT24&lang='+lang);
 const ratings=page.locator('.kt-seat-fixed-rate');
 await expect(ratings).toHaveCount(seats-1);
 for(const rate of await ratings.all()){
     await expect(rate).toBeVisible();
     const bounds=await rate.evaluate(n=>{
         const seat=n.closest('.kt-seat-panel'), counter=seat.querySelector('.kt-seat-count'), unit=counter.nextElementSibling;
         const r=n.getBoundingClientRect(),p=seat.getBoundingClientRect();
         const against=[counter,unit,...seat.querySelectorAll('.kt-seat-chips,.kt-seat-doubloons')].map(e=>e.getBoundingClientRect());
         return {contained:r.left>=p.left+1&&r.right<=p.right-1&&r.bottom<=p.bottom-1,
            safe:against.every(b=>r.bottom<=b.top-.5 || r.top>=b.bottom+.5 || r.left>=b.right+.5 || r.right<=b.left-.5)};
     });
     expect(bounds).toEqual({contained:true,safe:true});
 }
 if(process.env.KT_SEAT_SHOT && width===320 && seats===4 && lang==='ja'){
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled([...document.images].filter(n=>n.getClientRects().length).map(n=>n.decode()));});
    await page.screenshot({path:'/tmp/troy-seat-fixed-rating-320.png',animations:'disabled'});
 }
});
