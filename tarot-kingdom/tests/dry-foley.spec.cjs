const {test,expect}=require('@playwright/test');
for (const mode of ['straight','straightflush','loss','missing-recording']) {
test('dry tabletop cues: '+mode,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),Game=await import('../server/game.mjs');
  const D=R.buildDeck(),pick=(n,s)=>D.find(c=>!c.major&&c.num===n&&c.suit===s);const lost=mode==='loss',missing=mode==='missing-recording';
  const cards=[3,4,5,6,7].map((n,i)=>pick(n,mode==='straightflush'?'sword':R.SUITS[i%4]));
  const hand=lost?[pick(9,'cup'),pick(11,'wand')]:[...cards,pick(10,'wand')], enemy=pick(2,'coin');
  const match=M.createMatch({players:3});M.startRound(match);const round=R.createRound({players:3});
  Object.assign(round,{players:[hand,[enemy],[pick(9,'coin'),pick(11,'cup')]].map(hand=>({hand,grave:[],exiled:[]})),
    deck:D.filter(c=>![...hand,enemy,pick(9,'coin'),pick(11,'cup')].includes(c)),aside:[],
    field:{kind:null,count:0,role:null,plays:[]},back:false,lock:null,direction:1,cut:false,passed:[],
    trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,last:0,turn:lost?1:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
  match.round=round;const room={code:'DRY222',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:['viewer','two','three'].map(id=>({id,name:id,rating:1000}))};
  let rev=0;const errs=[];page.on('pageerror',e=>errs.push(e.message));
  const fs=require('node:fs'),path=require('node:path');
  const engine=fs.readFileSync(path.join(__dirname,'../public/js/kingdomTable/sfxReal.js'),'utf8').replace('export function play(name, at = 0, ...args) {',
    "export function play(name, at = 0, ...args) { window.__dry.cues.push({name,at});");
  await page.addInitScript(()=>{window.__dry={cues:[],clips:[]}; const raw=Response.prototype.arrayBuffer, decode=AudioContext.prototype.decodeAudioData;
    const data=new WeakMap();Response.prototype.arrayBuffer=async function(){const b=await raw.call(this);const m=this.url.match(/role-foley-v1\/(\w+)\.mp3/);if(m)data.set(b,m[1]);return b;};
    AudioContext.prototype.decodeAudioData=async function(b){const a=await decode.call(this,b),name=data.get(b);if(name)window.__dry.clips.push(name);return a;};});
  await page.route(/\/kingdomTable\/sfxReal\.js\?v=/,r=>r.fulfill({contentType:'text/javascript',body:engine}));
  if(missing) await page.route('**/role-foley-v1/straight.mp3',r=>r.fulfill({status:404}));
  await page.route('**/api/**',async r=>{const u=new URL(r.request().url());
    if(u.pathname==='/api/me') return r.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(u.pathname.endsWith('/action')){const a=r.request().postDataJSON().action;expect(Game.applyAction(room,0,a).ok).toBe(true);rev++;}
    return r.fulfill({json:Game.viewRoom(room,'viewer',rev)});
  });
  await page.goto('/tarot-kingdom-table.html?room=DRY222');
  await expect(page.locator('#ktTable')).toBeVisible();
  await page.locator('#ktSettings').click();
  await page.locator('#ktSettingsDialog .nv-plate-back').click();
  await expect(page.locator('#ktSettingsDialog')).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>window.__dry.clips.length)).toBe(missing?7:8);
  const played=()=>page.evaluate(()=>window.__dry.cues);
  if(lost){
    const result=Game.applyAction(room,1,{type:'play',kind:'normal',ids:[enemy.id]});expect(result.ok).toBe(true);rev++;
    await expect.poll(async()=> (await played()).some(x=>x.name==='lose'),{timeout:9000}).toBe(true);
  }else{
    for(const card of cards)await page.locator(`#ktHand [data-card="${card.id}"]`).click();
    await page.locator('#ktPlay').click();
    await expect.poll(async()=> (await played()).filter(x=>x.name==='step').length >= (missing ? 6 : 5),{timeout:9000}).toBe(true);
    const audio=await played();expect(audio.filter(x=>x.name==='step'&&x.at===0)).toHaveLength(5);
    if(missing)expect(audio.some(x=>x.name==='step'&&x.at>=0.54)).toBe(true);
    expect(audio.some(x=>['straight','straightflush','legend','role'].includes(x.name))).toBe(false);
  }
  expect(errs).toEqual([]);
});
}
