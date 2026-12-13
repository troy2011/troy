const {test,expect}=require('@playwright/test'),fs=require('node:fs'),path=require('node:path');
for(const mode of ['separate and reconnect','same snapshot','reduced missing stem','muted','own pass'])test('turn / paper pass: '+mode,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),G=await import('../server/game.mjs');
  const D=R.buildDeck(),card=(s,n)=>D.find(c=>!c.major&&c.suit===s&&c.num===n);
  const own=[card('cup',6),card('wand',9)],others=[[card('coin',10)],[card('sword',12)]],base=card('coin',3);
  const ownPass=mode==='own pass',missing=mode==='reduced missing stem',batch=mode!=='separate and reconnect';
  const round=R.createRound({players:3}),match=M.createMatch({players:3});M.startRound(match);
  Object.assign(round,{players:[own,...others].map(hand=>({hand,grave:[],exiled:[]})),deck:D.filter(c=>![...own,...others.flat(),base].includes(c)),aside:[],field:ownPass?{kind:'normal',count:1,role:null,plays:[{by:2,cards:[base]}]}:{kind:null,count:0,role:null,plays:[]},back:false,lock:null,direction:1,cut:false,passed:[],trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,last:ownPass?2:0,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
  match.round=round;const room={code:'TRN234',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:['viewer','two','three'].map(id=>({id,name:id,rating:1000}))};let revision=0;
  const pass=seat=>{const r=G.applyAction(room,seat,{type:'pass'});expect(r.ok).toBe(true);revision++;};
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.turnLog={loaded:[],calls:[],running:[]};
    const original=Response.prototype.arrayBuffer,data=new WeakMap(),keys=new WeakMap(),decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
    Response.prototype.arrayBuffer=async function(){const b=await original.call(this);const m=this.url.match(/(role-foley-v1|turn-pass-v1)\/([\w-]+)\.mp3/);if(m)data.set(b,m[2]);return b;};
    AudioContext.prototype.decodeAudioData=async function(b){const a=await decode.call(this,b),k=data.get(b);if(k){keys.set(a,k);window.turnLog.loaded.push(k);}return a;};
    AudioBufferSourceNode.prototype.start=function(at=0,...extra){const key=keys.get(this.buffer);if(key)window.turnLog.running.push({key,at,n:this.context.currentTime});return start.call(this,at,...extra);};
  });
  const synth=fs.readFileSync(path.join(__dirname,'../public/js/kingdomTable/sfxReal.js'),'utf8').replace('export function play(name, at = 0, ...args) {',"export function play(name, at = 0, ...args) { window.turnLog.calls.push({name,at,args});");
  await page.route('**/sfxReal.js?*',r=>r.fulfill({contentType:'text/javascript',body:synth}));
  if(missing)await page.route('**/turn-pass-v1/self-turn.mp3',r=>r.fulfill({status:404}));
  await page.route('**/api/**',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(u.pathname.endsWith('/action')){const a=route.request().postDataJSON().action;expect(G.applyAction(room,0,a).ok).toBe(true);revision++;if(batch&&!ownPass){pass(1);pass(2);}}
    return route.fulfill({json:G.viewRoom(room,'viewer',revision)});
  });
  if(missing)await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/tarot-kingdom-table.html?room=TRN234');await expect(page.locator('#ktTable')).toBeVisible();
  await page.locator('#ktHand [data-card="'+own[0].id+'"]').click();
  await expect.poll(()=>page.evaluate(()=>window.turnLog.loaded.length)).toBe(missing?8:9);
  if(mode==='muted') { await page.locator('#ktSettings').click(); await page.locator('#nvSoundSetting').uncheck(); await page.locator('#ktSettingsDialog .nv-plate-back').click(); }
  await page.locator(ownPass?'#ktPass':'#ktPlay').click();
  let lastPassOffset;
  if(!batch){
    await expect.poll(()=>page.evaluate(()=>window.turnLog.calls.some(x=>x.name==='card'))).toBe(true);
    pass(1);
    await expect.poll(()=>page.evaluate(()=>window.turnLog.calls.filter(x=>x.name==='pass').length),{timeout:8000}).toBe(1);
    lastPassOffset=await page.evaluate(()=>window.turnLog.calls.length);
    pass(2);
  }
  const log=()=>page.evaluate(()=>window.turnLog);
  const turn=async()=>{const q=await log();return q.running.filter(x=>x.key==='self-turn').length+q.calls.filter(x=>x.name==='turn').length;};
  if(ownPass){
    await expect.poll(async()=>(await log()).calls.find(x=>x.name==='pass')?.args).toEqual([true]);expect(await turn()).toBe(0);
  }else if(mode==='muted'){
    await expect(page.locator('#ktPass')).toBeDisabled();await page.waitForTimeout(1350);
    expect((await log()).calls.filter(x=>['turn','pass','card'].includes(x.name))).toEqual([]);expect(await turn()).toBe(0);
  }else{
    await expect.poll(turn,{timeout:10000}).toBe(1);
    const q=await log();expect(q.calls.filter(x=>x.name==='pass').map(x=>x.args)).toEqual([[false],[false]]);
    expect(q.calls.filter(x=>x.name==='turn')).toHaveLength(missing?1:0);
    expect(q.running.filter(x=>x.key==='self-turn')).toHaveLength(missing?0:1);
    expect(q.calls.some(x=>x.name==='card')).toBe(true);
  }
  if(!batch){
    expect((await log()).calls.slice(lastPassOffset).filter(x=>['card','clear'].includes(x.name))).toEqual([]);
    await page.reload();await expect(page.locator('#ktTable')).toBeVisible();
    await page.locator('#ktHand [data-card="'+own[1].id+'"]').click();
    await expect.poll(()=>page.evaluate(()=>window.turnLog.loaded.length)).toBe(9);
    await page.waitForTimeout(450);
    expect(await turn()).toBe(0);expect((await log()).calls.filter(x=>x.name==='pass')).toEqual([]);
    // Reconnect on our own lead, then draw without advancing the turn.
    await expect(page.locator('#ktDraw')).toBeEnabled();
    await page.locator('#ktDraw').click();
    await expect(page.locator('#ktDraw')).toBeDisabled();
    await page.waitForTimeout(900);
    expect(await turn()).toBe(0);
  }
  expect(errors).toEqual([]);
});
