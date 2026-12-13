const {test,expect}=require('@playwright/test');
for(const scenario of [
  {name:'human viewer wins', winner:0, dock:true},
  {name:'human opponent wins on narrow English layout',winner:1,dock:true,width:320,lang:'en',captain:'WWWWWWWWWWWWWWWW'},
  {name:'CPU wins',winner:1,cpu:true},
  {name:'ordinary round',winner:0,ordinary:true},
  {name:'finishing without playing a card',winner:0,ordinary:true,cardless:true},
  {name:'reduced motion',winner:0,reduce:true},
]){
test(scenario.name,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),G=await import('../server/game.mjs');
  const deck=R.buildDeck(), get=id=>deck.find(c=>c.id===id);
  const hands=[['cup-4','wand-8'],['coin-7','cup-6'],['cup-7','coin-4']];
  hands[scenario.winner]=['sword-9'];
  const match=M.createMatch({players:3}); const round=M.startRound(match); const cards=hands.map(ids=>ids.map(get));
  Object.assign(round,{players:cards.map(hand=>({hand,grave:[],exiled:[]})),deck:deck.filter(c=>!cards.flat().includes(c)),aside:[],
    field:{kind:null,count:0,role:null,plays:[]},phase:scenario.cardless?'trash':'play',back:false,lock:null,cut:false,direction:1,events:[],passed:[],
    last:scenario.winner,turn:scenario.winner,dealer:scenario.winner===0?1:0,han:[0,0,0],drew:false,winner:null,openingWin:null,lastPlay:null});
  match.dealer=round.dealer;
  if(!scenario.ordinary)match.roundIndex=2;
  const members=['viewer','rival','third'].map((id,i)=>({id:scenario.cpu&&i>0?null:id,name:i===scenario.winner&&scenario.captain?scenario.captain:id,rating:1020,shipId:i===scenario.winner?'vasa':'ranger',flagId:i===scenario.winner?'5':null,avatarId:7}));
  const room={code:'DKF234',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members};
  let rev=0, acted=false;
  function play() {if(acted)return;acted=true;expect(G.applyAction(room,scenario.winner,(scenario.cardless?{type:'trash',id:'sword-9'}:{type:'play',ids:['sword-9'],kind:'normal'})).ok).toBe(true);rev++;}
  await page.route('**/api/**',route=>{
    const p=new URL(route.request().url()).pathname;
    if(p==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(p.endsWith('/action'))play();
    return route.fulfill({json:G.viewRoom(room,'viewer',rev)});
  });
  await page.addInitScript(()=>{
   const seen=new WeakMap(), tracks=new WeakMap();
   window.dockEvents=[];
   window.agariStamps=[];
   new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes){
       if(node.nodeType===1&&node.matches('.kt-fx-stamp.is-big'))window.agariStamps.push(node.textContent);
   }}).observe(document,{childList:true,subtree:true});
   const arr=Response.prototype.arrayBuffer;
   Response.prototype.arrayBuffer=async function(){const x=await arr.call(this);if(this.url)seen.set(x,this.url.split('/').at(-1));return x;};
   const dec=AudioContext.prototype.decodeAudioData;
   AudioContext.prototype.decodeAudioData=async function(x){const key=seen.get(x),a=await dec.call(this,x);if(key)tracks.set(a,key);return a;};
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(at=0,...args){const key=tracks.get(this.buffer);if(['dock-approach.ogg','dock-contact.ogg','j.mp3'].includes(key))window.dockEvents.push({key,t:performance.now()+1000*Math.max(0,at-this.context.currentTime)}); return start.call(this,at,...args);};
  });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:scenario.width??390,height:scenario.width===320?568:844});
  await page.emulateMedia({reducedMotion:scenario.reduce?'reduce':'no-preference'});
  await page.goto('/tarot-kingdom-table.html?room='+room.code+'&lang='+(scenario.lang??'ja'));
  await expect(page.locator('#ktTable')).toBeVisible();
  if(scenario.winner===0){
    await page.locator('#ktHand [data-card="sword-9"]').click();
    await page.locator('#ktPlay').click();
  }else{
    await page.locator('#ktFelt').click({position:{x:18,y:20}});
    play();
  }
  const dock=page.locator('.kt-final-dock');
  if(scenario.dock) {
    await expect(dock).toBeVisible({timeout:10500});
    await expect(dock).toHaveAttribute('data-ship','vasa');
    await expect(dock.locator('.kt-final-dock-flag')).toBeVisible();
    await expect(page.locator('.kt-fx-agari-toss')).toHaveCount(0);
    const vessel=dock.locator('.kt-final-dock-vessel');
    const width=await vessel.evaluate(n=>n.style.width);
    await expect(dock).toHaveClass(/has-landed/,{timeout:5000});
    await expect(page.locator('.kt-fx-agari-toss').first()).toBeVisible();
    expect(await vessel.evaluate(n=>n.style.width)).toBe(width);
    await expect(page.locator('#ktDialog')).not.toBeVisible();
    const plaque=dock.locator('.kt-final-dock-plaque');
    await expect(plaque.locator('.kt-final-dock-label')).toHaveText(scenario.lang==='en'?'Winner':'勝者');
    await expect(plaque.locator('.kt-final-dock-name')).toHaveText(scenario.captain??'あなた');
    await expect(plaque.locator('.kt-final-dock-ship-name')).toHaveText(scenario.lang==='en'?'VASA':'ヴァーサ / VASA');
    const fit=await plaque.evaluate(el=>{
      const box=el.getBoundingClientRect(), name=el.querySelector('.kt-final-dock-name');
      return {
        inside:box.left>=0&&box.right<=innerWidth&&box.bottom<=innerHeight&&box.top>=0,
        ellipsis:getComputedStyle(name).textOverflow==='ellipsis'&&name.scrollWidth>name.clientWidth,
        image:getComputedStyle(el).backgroundImage.match(/url\("(.*?)"\)/)?.[1]
      };
    });
    expect(fit.inside).toBe(true);
    expect(fit.ellipsis).toBe(Boolean(scenario.captain));
    expect(fit.image).toMatch(/final-dock-brass\.svg$/);
    const asset=await page.request.get(fit.image);
    expect(asset.ok()).toBe(true);
    expect(asset.headers()['content-type']).toContain('image/svg+xml');
    expect((await asset.text()).match(/<use href="#bolt"/g)).toHaveLength(4);
    if(process.env.KT_DOCK_SHOTS)await page.screenshot({path:process.env.KT_DOCK_SHOTS+'/dock-'+(scenario.width??390)+'.png'});
  }
  await expect(page.locator('#ktDialog')).toBeVisible({timeout:13000});
  await expect(dock).toHaveCount(0);
  if(scenario.dock){
    await expect(page.locator('.kt-online-winner')).toHaveAttribute('data-ship','');
    await expect(page.locator('.kt-online-winner')).toHaveAttribute('data-flag','');
    const cues=await page.evaluate(()=>window.dockEvents);
    expect(cues.map(x=>x.key)).toEqual(['dock-approach.ogg','dock-contact.ogg','j.mp3']);
    expect(cues[2].t-cues[1].t).toBeGreaterThanOrEqual(100);
  }else{
    expect(await page.evaluate(()=>window.dockEvents.some(x=>x.key.startsWith('dock-')))).toBe(false);
  }
  const agari=await page.evaluate(()=>window.agariStamps.filter(text=>/YoHo|ヨーホー|上がり|GOING OUT/i.test(text)));
  expect(agari).toEqual(scenario.dock ? [] : ['ヨーホー！']);
  expect(errors).toEqual([]);
});
}
