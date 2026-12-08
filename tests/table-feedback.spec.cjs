const {test,expect}=require('@playwright/test'), fs=require('node:fs'), path=require('node:path');
for(const mode of ['gift','devil'])test('table feedback, private '+mode+' and quiet reconnect',async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),G=await import('../server/game.mjs');
  const D=R.buildDeck(),c=id=>D.find(x=>x.id===id);
  const hands=[['coin-3','wand-5'],['cup-11','cup-10'],['sword-5','sword-7']].map(ids=>ids.map(c));
  const round=R.createRound({players:3}),match=M.createMatch({players:3});M.startRound(match);
  Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:D.filter(x=>!hands.flat().includes(x)),aside:[],field:{kind:null,count:0,role:null,plays:[]},back:false,lock:null,direction:1,cut:false,passed:[],trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,last:1,turn:1,drew:false,ceded:0,phase:mode==='gift'?'give':'deathSwap',winner:null,openingWin:null,lastPlay:null,events:[]});
  if(mode==='gift')round.giveTo=0;
  else Object.assign(round,{deathSwap:{seats:[1,0],choices:{1:'cup-11'},mode:'devil'},effectTriggerCard:c('major-15'),turn:0});
  match.round=round;let revision=0;
  const room={code:'TFB234',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:['viewer','two','three'].map(id=>({id,name:id,rating:1000}))};
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.cues=[]});
  const synth=fs.readFileSync(path.join(__dirname,'../public/js/kingdomTable/sfxReal.js'),'utf8').replace('export function play(name, at = 0, ...args) {',"export function play(name, at = 0, ...args) { window.cues.push(name);");
  await page.route(/\/sfxReal\.js\?/,r=>r.fulfill({contentType:'text/javascript',body:synth}));
  await page.route('**/turn-pass-v1/self-turn.mp3',r=>r.fulfill({status:404}));
  await page.route('**/api/**',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    return route.fulfill({json:G.viewRoom(room,'viewer',revision)});
  });
  await page.setViewportSize({width:320,height:740});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/tarot-kingdom-table.html?room=TFB234');await expect(page.locator('#ktTable')).toBeVisible();
  const owned=page.locator('#ktHand [data-card="coin-3"]');await owned.click({force:true});
  const transfer=mode==='gift'?R.give(round,1,'cup-11'):R.deathSwap(round,0,'coin-3');
  expect(transfer.ok).toBe(true);revision++;
  const received=page.locator('#ktHand [data-card="cup-11"]');
  await expect(received).toHaveClass(/is-drawn/);
  await expect(received).toHaveAttribute('aria-label',/受け取った札/);
  if(mode==='gift'){
    await expect(page.locator('.kt-seat.is-last-card .is-final-hand-card')).toHaveCount(1);
    await expect.poll(()=>page.evaluate(()=>window.cues.filter(n=>n==='last-card').length)).toBe(0);
  }
  round.turn=0;round.events.push({type:'pass',by:1});revision++;
  await expect(page.locator('.kt-your-turn-flag')).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>window.cues.filter(n=>n==='turn').length)).toBe(1);
  await page.waitForTimeout(1300);
  expect(await page.evaluate(()=>window.cues.filter(n=>n==='turn').length)).toBe(1);
  if(mode==='gift') expect(await page.evaluate(()=>window.cues.filter(n=>n==='last-card').length)).toBe(0);
  if(process.env.KT_SHOTS)await page.screenshot({path:path.join(process.env.KT_SHOTS,mode+'-feedback.png')});
  await page.reload();await expect(page.locator('#ktMe')).toHaveClass(/is-turn/);await expect(page.locator('.kt-your-turn-flag')).toHaveCount(0);await received.click();
  await expect(received).not.toHaveClass(/is-drawn/);
  await page.waitForTimeout(1000);expect(await page.evaluate(()=>window.cues.filter(n=>n==='turn'||n==='last-card'))).toEqual([]);
  expect(errors).toEqual([]);
});
