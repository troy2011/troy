const {test,expect}=require('@playwright/test');
const path=require('node:path');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
const m=(page)=>page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
async function enter(page,size,url='/tarot-kingdom-table.html?kraken-preview=1&fast=1#practice'){
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(url);
 if(size===3) await page.locator('label:has(input[name=ktSeats][value="3"]):visible').first().click();
 await page.locator('#ktKrakenStart').click();
 await expect(page.locator('#ktKrakenTitle')).toContainText('クラーケン');
}
for(const size of [3,4]) test('original Kraken tentacles take every opponent slot at '+size+' seats',async({page})=>{
 await m(page);
 await enter(page,size);
 const krakens=page.locator('.kt-seat[data-kraken-arm]:visible');
 await expect(krakens).toHaveCount(size-1);
 expect(await krakens.evaluateAll(e=>e.map(n=>n.dataset.krakenArm).sort())).toEqual(size===3?['left','right']:['left','main','right']);
 for(const slot of await krakens.all()){
   const arm=await slot.getAttribute('data-kraken-arm');
   await expect(slot.locator('.kt-seat-name')).toHaveText({left:'左腕',main:'主腕',right:'右腕'}[arm]);
   const portrait=slot.locator('.kt-seat-portrait:not(.kt-seat-grip)');
   await expect(portrait).toHaveAttribute('src',new RegExp(arm+'-arm\\.png'));
   await expect.poll(()=>portrait.evaluate(n=>n.complete&&n.naturalWidth>0)).toBe(true);
   await expect.poll(()=>slot.locator('.kt-seat-grip').evaluate(n=>getComputedStyle(n).clipPath)).toContain('polygon(');
 }
 if(process.env.KT_SHOTS)await page.screenshot({path:path.join(process.env.KT_SHOTS,`kraken-${size}.png`)});
});
test('the ordinary page and ordinary practice on the preview page stay ordinary',async({page})=>{
 await m(page);
 await page.goto('/tarot-kingdom-table.html?fast=1#practice');
 await expect(page.locator('#ktKrakenStart')).toBeHidden();
 await page.goto('/tarot-kingdom-table.html?kraken-preview=1&fast=1#practice');
 await expect(page.locator('#ktKrakenStart')).toBeVisible();
 await page.locator('#ktStart').click();
 await expect(page.locator('#ktTable')).toBeVisible();
 await expect(page.locator('#ktKrakenTitle')).toBeHidden();
 await expect(page.locator('[data-kraken-arm]')).toHaveCount(0);
});
for(const setup of [
 {name:'wins outright',chips:[1000,1000,1000],end:'クラーケン討伐'},
 {name:'ties for first',chips:[1000,900,1040],end:'同率1位'},
 {name:'finishes second',chips:[900,1200,900],end:'討伐ならず'},
 {name:'finishes last',chips:[700,1200,1100],end:'討伐ならず'},
]) test('Kraken result when the human '+setup.name,async({page})=>{
 await m(page);
 const movieRequests=[], defeatMusic=[];
 page.on('request', r=>{
   const path=new URL(r.url()).pathname;
   if(/\/victory-media\/victory-\d+[^/]*\.(?:mp4|webp)$/.test(path)) movieRequests.push(path);
   if(path.endsWith('/bgm-v1/defeat.mp3')) defeatMusic.push(path);
 });
 await page.route(/\/js\/kingdomTable\/roundPool\.js\?v=/,route=>route.fulfill({contentType:'text/javascript',body:`
  export * from '/js/kingdomTable/roundPool.js';
  import {startPoolRound as real} from '/js/kingdomTable/roundPool.js';
  import {buildDeck} from '/js/kingdomTable/rules.js';
  export function startPoolRound(match) {
    match.dealer=1; match.roundIndex=2; match.chips=${JSON.stringify(setup.chips)};
    const r=real(match); const all=buildDeck(); const get=id=>all.find(c=>c.id===id);
    r.players.forEach((p,i)=>{p.hand=[get(['wand-3','cup-4','coin-5'][i])];});
    Object.assign(r,{phase:'play',winner:null,openingWin:null,turn:0,drew:false,back:false,direction:1,passed:[],field:{kind:null,count:0,role:null,plays:[]},deck:all.filter(c=>!r.players.some(p=>p.hand[0].id===c.id)),events:[{type:'start',by:0}]});
    return r;
  }`}));
 await enter(page,3);
 if(setup.end==='討伐ならず') await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('#ktHand .kt-card').click();
 await page.locator('#ktPlay').click();
 await expect(page.locator('#ktDialogTitle')).toHaveText(setup.end,{timeout:9000});
 const note=page.locator('.kt-kraken-result');
 await expect(note).toBeVisible();
 await expect(page.locator('.kt-rating-result,.kt-avatar-earned')).toHaveCount(0);
 await expect(note.locator('.kt-kraken-result-art')).toBeVisible();
 await expect(page.locator('#ktDialog video,.kt-victory-video,.kt-victory-poster')).toHaveCount(0);
 expect(movieRequests).toHaveLength(0);
 if(setup.end==='討伐ならず'){
   await expect.poll(()=>defeatMusic.length).toBe(1);
   await expect(page.locator('#ktDialog .kt-score-final li')).toHaveCount(3);
   await expect(page.locator('#ktDialogActions button').first()).toBeEnabled();
 }
 if(setup.name==='wins outright'&&process.env.KT_SHOTS)await page.screenshot({path:path.join(process.env.KT_SHOTS,'kraken-slain.png')});
});

test('each of the three tentacle seats actually takes a turn using the exclusive strategy',async({page})=>{
 const failures=[]; page.on('pageerror',error=>failures.push(error.stack));
 await m(page);
 await page.route(/\/js\/kingdomTable\/krakenAI\.js\?v=1$/,route=>route.fulfill({contentType:'text/javascript',body:`
  import {chooseKrakenAction as choose} from '/js/kingdomTable/krakenAI.js';
  export function chooseKrakenAction(state,seat) {
    const action=choose(state,seat); (window.krakenDecisions ||= []).push([seat,action.type]); return action;
  }`}));
 await page.route(/\/js\/kingdomTable\/roundPool\.js\?v=/,route=>route.fulfill({contentType:'text/javascript',body:`
  export * from '/js/kingdomTable/roundPool.js';
  import {startPoolRound as real} from '/js/kingdomTable/roundPool.js';
  import {buildDeck} from '/js/kingdomTable/rules.js';
  export function startPoolRound(match) {
    match.dealer=1;
    const r=real(match),all=buildDeck();
    const ids=[['wand-10','cup-7'],['wand-3','cup-4'],['wand-2','cup-6'],['wand-7','cup-9']];
    r.players.forEach((p,i)=>{p.hand=ids[i].map(id=>all.find(c=>c.id===id));});
    Object.assign(r,{phase:'play',winner:null,openingWin:null,turn:1,drew:true,back:false,direction:1,passed:[],field:{kind:null,count:0,role:null,plays:[]},deck:all.filter(c=>!ids.flat().includes(c.id)),events:[{type:'deal'}]});
    return r;
  }`}));
 await enter(page,4);
 await expect.poll(()=>page.evaluate(()=>[...new Set((window.krakenDecisions||[]).map(a=>a[0]))].sort())).toEqual([1,2,3]);
 expect(failures).toEqual([]);
});
