const {test,expect}=require('@playwright/test');
for(const [mode,call,win,motion,final] of [['batched reply',false,false,'reduce',false]]){
test('approved role impact: '+mode,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),Game=await import('../server/game.mjs');
  const deck=R.buildDeck(), cards=deck.filter(c=>!c.major&&((c.num===4&&['sword','coin'].includes(c.suit))||(c.num===6&&c.suit!=='wand')));
  const base=call?cards[0]:null, played=call?cards.slice(1):cards, own=win?played:[...played,deck.find(c=>!c.major&&c.num===10&&c.suit==='wand')];
  expect(R.roleName(R.evaluateRole(cards))).toBe('フルハウス');
  const match=M.createMatch({players:3}); M.startRound(match);
  const round=R.createRound({players:3});
  const higher=deck.filter(c=>!c.major&&((c.num===7&&['sword','coin'].includes(c.suit))||(c.num===8&&c.suit!=='wand')));
  const opp=deck.filter(c=>!c.major&&c.num===9);
  Object.assign(round,{players:[own,[...higher,...opp.slice(0,2)],opp.slice(2)].map(hand=>({hand,grave:[],exiled:[]})),deck:deck.filter(c=>![...cards,...own,...opp,...higher].includes(c)),aside:[],
    field:base?{kind:'normal',count:1,role:null,plays:[{by:2,cards:[base]}]}:{kind:null,count:0,role:null,plays:[]},back:false,lock:null,direction:1,cut:false,passed:[],
    trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,last:base?2:0,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
  match.round=round; if(final) match.roundIndex=match.rounds-1; if(final) match.played=match.rounds*match.rules.maxRoundsFactor-1;
  const room={code:'RLF222',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:['viewer','two','three'].map(id=>({id,name:id,rating:1000}))};
  let revision=0;
  await page.addInitScript(()=>{
    const data=new WeakMap(),buffers=new WeakMap();window.roleAudio={starts:[],stops:[],loaded:[],ambienceFades:[]};
    const get=Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer=async function(){const b=await get.call(this);const m=this.url.match(/(role-foley-v1|cheers-v1|impacts-v1)\/(\w+)\.mp3/);if(m)data.set(b,m[1]==='cheers-v1'?'cheer-'+m[2]:m[1]==='impacts-v1'?'impact-'+m[2]:m[2]);return b;};
    const decode=AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData=async function(b){const a=await decode.call(this,b),k=data.get(b);if(k){buffers.set(a,k);window.roleAudio.loaded.push(k);}return a;};
    const ramp=AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime=function(gain,time){if(gain===2)window.roleAudio.ambienceFades.push(gain);return ramp.call(this,gain,time);};
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start=function(at=0,...p){const id=buffers.get(this.buffer);if(id)window.roleAudio.starts.push({id,at,loop:this.loop,n:this.context.currentTime});return start.call(this,at,...p);};
    AudioBufferSourceNode.prototype.stop=function(at=0){const id=buffers.get(this.buffer);if(id)window.roleAudio.stops.push(id);return stop.call(this,at);};
  });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/me') return route.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(url.pathname.endsWith('/action')){const action=route.request().postDataJSON().action;expect(action.kind).toBe(call?'call':'role'); const r=Game.applyAction(room,0,action);expect(r.ok).toBe(true);const b=Game.applyAction(room,1,{type:'play',kind:'role',ids:higher.map(c=>c.id)});expect(b.ok).toBe(true);revision+=2;}
    return route.fulfill({json:Game.viewRoom(room,'viewer',revision)});
  });
  await page.setViewportSize({width:motion==='reduce'?390:1100,height:820});
  await page.emulateMedia({reducedMotion:motion});
  await page.goto('/tarot-kingdom-table.html?room=RLF222');
  await expect(page.locator('#ktTable')).toBeVisible();
  expect(await page.evaluate(()=>window.roleAudio.starts)).toEqual([]);
  await page.locator(`#ktHand [data-card="${played[0].id}"]`).click();
  await expect.poll(()=>page.evaluate(()=>window.roleAudio.loaded.length)).toBe(14);
  await expect.poll(()=>page.evaluate(()=>window.roleAudio.starts.filter(x=>x.id==='ambience').length)).toBe(1);
  expect(await page.evaluate(()=>window.roleAudio.ambienceFades)).toEqual([2]);
  for(const c of played.slice(1))await page.locator(`#ktHand [data-card="${c.id}"]`).click();
  await page.locator('#ktPlay').click();
  await expect.poll(()=>page.evaluate(()=>window.roleAudio.starts.filter(x=>x.id==='fullhouse').length),{timeout:12000}).toBe(2);
  if (win) await expect(page.locator('#ktDialog')).toBeVisible({timeout:12000});
  expect(await page.evaluate(()=>window.roleAudio.starts.some(x=>x.id==='bell'))).toBe(false);
  const wanted = final?'cheer-j':call?'cheer-a':'cheer-d';
  await expect.poll(()=>page.evaluate(()=>window.roleAudio.starts.filter(x=>x.id.startsWith('cheer-')).map(x=>x.id)),{timeout:18000}).toEqual(['cheer-d','cheer-e']);
  const beats=await page.evaluate(()=>window.roleAudio.starts);
  const impacts=beats.filter(x=>x.id.startsWith('impact-'));
  expect(impacts.map(x=>x.id)).toEqual(['impact-role','impact-role']);
  expect(beats.find(x=>x.id==='fullhouse').at - impacts[0].at).toBeGreaterThan(0.54);
  const reaction=beats.find(x=>x.id===wanted);
  expect(reaction.at).toBeGreaterThan(beats.find(x=>x.id==='fullhouse').at+0.7);
  if(!win) { await page.locator('#ktSettings').click(); await page.locator('#nvSoundSetting').uncheck(); await page.locator('#ktSettingsDialog .nv-plate-back').click(); }
  await expect.poll(()=>page.evaluate(()=>window.roleAudio.stops.filter(x=>x==='ambience').length)).toBe(1);
  expect(await page.evaluate(()=>window.roleAudio.starts.filter(x=>x.id==='ambience').length)).toBe(1);
  expect(errors).toEqual([]);
});
}
