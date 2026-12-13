const {test,expect}=require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
const path=require('node:path');
const shots=process.env.KT_CPU_SHOTS;
for(const width of [320,390,1280]) test('fixed CPU rating, title and whole-hand overlay render and survive a refresh '+width,async({page})=>{
 const { CPU_ROSTER }=await import('../public/js/kingdomTable/cpuRoster.js');
 const {getCpuPortrait}=await import('../public/js/kingdomTable/cpuPortraits.js');
 const M=await import('../public/js/kingdomTable/match.js');
 const G=await import('../server/game.mjs');
 const match=M.createMatch({players:4}); M.startRound(match); match.round.dealer=1; match.dealer=1;
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 const room={code:'FNLT22',owner:'viewer',seats:4,status:'playing',turnAt:Date.now(),match,members:[]};
 await page.route('**/api/**',route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/api/me') return route.fulfill({json:{user:{name:'CPUテスト',rating:1190,games:0,avatarId:0},activeRoom:room.code}});
   return route.fulfill({json:G.viewRoom(room,'viewer',0)});
 });
 for(let start=0;start<CPU_ROSTER.length;start+=3){
   const records=CPU_ROSTER.slice(start,start+3);
   const complete = [...records, ...CPU_ROSTER.filter(entry=>!records.includes(entry)).reverse().slice(0,3-records.length)];
   room.members=[{id:'viewer',name:'あなた',rating:1190,avatarId:0},...complete.map(({id,name,rating})=>({id:null,name,rating,cpuRosterId:id}))];
   await page.goto('/tarot-kingdom-table.html?room=FNLT22');
   await expect(page.locator('#ktTable')).toBeVisible();
   await expect(page.locator('[data-cpu-roster-id]:visible')).toHaveCount(3);
   const cpuDealer=page.locator('[data-cpu-roster-id] .kt-seat-panel .kt-badge-dealer');
   await expect(cpuDealer).toHaveCount(1);
   await expect(cpuDealer).toBeVisible();
   expect(await cpuDealer.evaluate(badge=>{
     const mark=badge.getBoundingClientRect(), plate=badge.closest('.kt-seat-panel').getBoundingClientRect();
     return mark.top>plate.top&&mark.bottom<plate.bottom&&mark.left>plate.left&&mark.right<plate.right;
   })).toBe(true);
   for(const entry of records){
     const seat=page.locator(`[data-cpu-roster-id="${entry.id}"]`);
     await expect(seat.locator('.kt-seat-name')).toHaveText(entry.name);
     await expect(seat.locator('.kt-seat-fixed-rate')).toHaveText(String(entry.rating));
     const portrait=seat.locator('.kt-seat-portrait:not(.kt-seat-grip)');
     await expect(portrait).toHaveAttribute('src',getCpuPortrait(entry.id).portrait);
     await expect.poll(()=>portrait.evaluate(n=>n.complete&&n.naturalWidth>0)).toBe(true);
     await expect.poll(()=>seat.locator('.kt-seat-grip').evaluate(n=>getComputedStyle(n).clipPath)).toContain('polygon(');
   }
   if(start===9 || records.some(entry=>entry.id==='fishman-veteran')) {
     await page.reload();
     for(const entry of records)await expect(page.locator(`[data-cpu-roster-id="${entry.id}"] .kt-seat-fixed-rate`)).toHaveText(String(entry.rating));
     if(shots) {
       await page.locator('.kt-seat-portrait').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode().catch(()=>{}))));
       await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
       await page.screenshot({path:path.join(shots,'table-'+width+'-'+start+'.png')});
     }
   }
 }
 expect(errors).toEqual([]);
});
