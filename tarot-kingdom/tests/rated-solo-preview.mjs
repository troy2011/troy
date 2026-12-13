// Against a locally built Worker with an isolated migrated D1 database only.
// No mocked network, identity headers or production access. Each context uses
// a newly created browser guest. Confirm what the real CPU lobby actually runs.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { calculateRating } from '../public/js/kingdomTable/rating.js';
const base=new URL(process.env.TEST_URL || 'http://127.0.0.1:43983');
assert.equal(base.hostname,'127.0.0.1');
const browser=await chromium.launch({executablePath:process.env.KT_CHROMIUM_BIN||undefined});
try {
  for(const seats of [3,4]){
    const ctx=await browser.newContext({locale:'ja-JP',viewport:{width:390,height:844},reducedMotion:'reduce'});
    const page=await ctx.newPage(), errors=[], creates=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/rooms')creates.push(r.url())});
    await page.goto(base.origin+'/tarot-kingdom-table.html#cpu');
    await page.locator('#ktAccount').filter({hasText:'1000'}).waitFor({state:'attached'});
    await page.locator('input[name=ktSeats][value="'+seats+'"]').check();
    await page.locator('#ktRatedCpu').click();
    await page.locator('#ktTable').waitFor({state:'visible'});
    const code=new URL(page.url()).searchParams.get('room');assert.match(code,/^\d{6}$/);
    const call=(path,body=null)=>page.evaluate(async({path,body})=>{
      const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
      if(!r.ok)throw Error(r.status+' '+await r.text());return r.json();
    },{path,body});
    const snap=await call('/api/rooms/'+code), lineup=snap.match.opponentRatings;
    assert.equal(snap.match.startRating,1000);
    assert.deepEqual(snap.members.slice(1).map(m=>m.rating),lineup);
    const bands=lineup.map(r=>r>=940&&r<=975?'low':r>=980&&r<=1020?'mid':r>=1025&&r<=1060?'high':'invalid');
    assert.equal(bands.includes('invalid'),false);assert.equal(new Set(bands).size,seats-1);
    await page.reload();await page.locator('#ktTable').waitFor({state:'visible'});
    assert.equal(new URL(page.url()).searchParams.get('room'),code);
    const resumed=await call('/api/rooms/'+code);assert.deepEqual(lineup,resumed.match.opponentRatings);assert.equal(creates.length,1);
    const out=await call('/api/rooms/'+code+'/leave',{revision:resumed.revision,actionId:crypto.randomUUID()});
    assert.equal(out.left,true);assert.equal(out.ratingResult.change,calculateRating({playerRating:1000,opponentRatings:lineup,playerChips:0,opponentChips:lineup.map(()=>1)}).change);
    assert.equal((await call('/api/me')).user.games,1);assert.deepEqual(errors,[]);
    console.log(JSON.stringify({seats,lineup,bands,resume:'same room',forfeitChange:out.ratingResult.change}));await ctx.close();
  }
} finally {await browser.close()}
