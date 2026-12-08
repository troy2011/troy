const {test,expect}=require('@playwright/test');
const scenarios=[
 {name:'ordinary clear without a lock',mode:'clear',locked:false,sound:null},
 {name:'a pass sweep releases the lock',mode:'clear',locked:true,sound:'suit-unlock'},
 {name:'a reduced-motion reset releases the lock',mode:'reset',locked:true,sound:'suit-unlock',reduce:true},
 {name:'a winning role plays its own foley without a clear voyage',mode:'full',sound:'full-sail'},
 {name:'muted effects stay muted',mode:'full',sound:null,mute:true,reduce:true},
 {name:'the scored single broadside has its own cue',mode:'full',broadside:3,sound:'broadside'},
 {name:'the scored double broadside has a different cue',mode:'full',broadside:6,sound:'double-broadside',reduce:true},
 {name:'opening eight plays at its caption',mode:'eight',sound:'piece-of-eight',reduce:true},
];
for(const scenario of scenarios)test(scenario.name,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'), M=await import('../public/js/kingdomTable/match.js'), G=await import('../server/game.mjs');
  const deck=R.buildDeck(),get=id=>deck.find(card=>card.id===id);
  const full=scenario.mode==='full', reset=scenario.mode==='reset', oct=scenario.mode==='eight';
  const first=full?null:get('sword-13');
  const handIds=full?['wand-6','cup-6','sword-6','wand-8','sword-8']:reset?['major-14','cup-4']:['cup-4','wand-8'];
  const hands=[handIds,['coin-7','cup-9'],['cup-7','coin-4']].map(ids=>ids.map(get));
  const match=M.createMatch({players:3});
  const round=R.createRound({players:3});
  Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:deck.filter(c=>c!==first && !hands.flat().includes(c)),aside:[],
    field:{kind:first?'normal':null,count:first?1:0,role:null,plays:first?[{by:2,cards:[first],start:true}]:[]},
    back:false, lock:scenario.locked?'sword':null, cut:false, direction:1, passed:[], trashBy:null,
    judgement:false,han:[0,0,0], dealer:0,last:first?2:0,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,
    events:scenario.locked?[{type:'play',by:2,kind:'normal',cards:[first],role:null},{type:'lock',suit:'sword'}]:[]});
  if(scenario.broadside){
    round.events.push({type:'play',by:0,kind:'role',cards:handIds.map(get),role:R.evaluateRole(handIds.map(get))});
    round.priorBroadsides=[scenario.broadside===6?1:0,0,0];
  }
  match.round=round;
  const room={code:'FAL234',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,
    members:['viewer','one','two'].map(id=>({id,name:id,rating:1000,shipId:'ranger'}))};
  let revision=0;
  const commit=(seat,action)=>{ expect(G.applyAction(room,seat,action).ok).toBe(true); revision++; };
  await page.addInitScript(({mute})=>{
    if(mute)localStorage.setItem('troy:kingdom-table:sound','off');
    localStorage.setItem('troy:kingdom-table:bgm','off');
    const bytes=new WeakMap(), buffers=new WeakMap();
    window.specialFoley={decoded:[],played:[]};
    const arrayBuffer=Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer=async function(){
      const samples=await arrayBuffer.call(this), cue=this.url.match(/table-foley-v1\/([a-z-]+)\.ogg/)?.[1];
      if(cue)bytes.set(samples,cue);
      return samples;
    };
    const decode=AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData=async function(samples){
      const cue=bytes.get(samples), buffer=await decode.call(this,samples);
      if(cue){buffers.set(buffer,cue);window.specialFoley.decoded.push(cue);}
      return buffer;
    };
    const begin=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const cue=buffers.get(this.buffer);
      if(cue)window.specialFoley.played.push({cue,title:document.querySelector('.kt-special-role-title')?.textContent??null,
        ship:!!document.querySelector('.kt-role-ship, .kt-role-cutin'), duration:this.buffer.duration});
      return begin.apply(this,args);
    };
  },{mute:!!scenario.mute});
  await page.route('**/api/**',r=>{
    const pathname=new URL(r.request().url()).pathname;
    if(pathname==='/api/me')return r.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(pathname.endsWith('/action')){
      commit(0,r.request().postDataJSON().action);
      if(scenario.mode==='clear')commit(1,{type:'pass'});
    }
    return r.fulfill({json:G.viewRoom(room,'viewer',revision)});
  });
  await page.setViewportSize({width:390,height:844});
  if(scenario.reduce)await page.emulateMedia({reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/tarot-kingdom-table.html?room='+room.code);
  await expect(page.locator('#ktTable')).toBeVisible();
  const handCard=id=>page.locator('#ktHand [data-card="'+id+'"]');
  await handCard(handIds[0]).click();
  const hits=()=>page.evaluate(()=>window.specialFoley.played);
  if(!scenario.mute)await expect.poll(()=>page.evaluate(()=>new Set(window.specialFoley.decoded).size)).toBeGreaterThanOrEqual(7);
  expect(await hits()).toEqual([]);
  if(full){
    for(const id of handIds.slice(1))await handCard(id).click();
    await page.locator('#ktPlay').click();
    await expect(page.locator('.kt-role-ship')).toHaveCount(0);
    const title=scenario.broadside===6?'DOUBLE BROADSIDE':scenario.broadside===3?'BROADSIDE':'FULL SAIL';
    await expect(page.locator('.kt-special-role-title')).toHaveText(title,{timeout:12000});
  }else if(oct){
    // Arrange the next opening deal with the real rules, then let the online client receive it.
    const odd=deck.filter(c=>c.suit==='wand'&&c.num%2===1).concat(get('major-17'));
    const others=deck.filter(c=>!odd.includes(c));
    const dealt=odd.flatMap((c,i)=>[c,others[2*i],others[2*i+1]]);
    match.round=R.createRound({players:3,deck:[...others.slice(16),...dealt.reverse()]});
    expect(match.round.openingWin).toBe('odd');
    G.finishRound(room);
    revision++;
    await expect(page.locator('.kt-special-role-title')).toHaveText('PIECE OF EIGHT',{timeout:12000});
  }else if(reset){
    await page.locator('#ktPlay').click();
    await expect(page.locator('.kt-special-role-title')).toHaveText('CHRISTENING');
  }else{
    await page.locator('#ktPass').click();
    await expect(page.locator('#ktFieldCards .kt-field-top')).toHaveCount(0);
  }
  if(scenario.sound){
    await expect.poll(async()=>(await hits())[0]?.cue,{timeout:6500}).toBe(scenario.sound);
    const [beat]=await hits();
    expect(beat.duration).toBeGreaterThan(.25);
    expect(beat.ship).toBe(false);
    if(full||oct)expect(beat.title).toBe(({broadside:'BROADSIDE','double-broadside':'DOUBLE BROADSIDE','full-sail':'FULL SAIL','piece-of-eight':'PIECE OF EIGHT'})[beat.cue]);
  }
  await page.waitForTimeout(900);
  await expect.poll(async()=>(await hits()).map(x=>x.cue)).toEqual(
    scenario.broadside?[scenario.sound,'full-sail']:scenario.sound?[scenario.sound]:[]);

  if(scenario.mode==='clear' && scenario.locked){
    await page.reload();
    await expect(page.locator('#ktTable')).toBeVisible();
    await page.locator('#ktFelt').click({position:{x:20,y:20}});
    await expect.poll(()=>page.evaluate(()=>new Set(window.specialFoley.decoded).size)).toBeGreaterThanOrEqual(7);
    expect(await hits()).toEqual([]);
  }
  expect(errors).toEqual([]);
});
