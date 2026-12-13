const { test, expect } = require('@playwright/test');
test.use({ viewport:{width:320,height:540}, isMobile:true, hasTouch:true, deviceScaleFactor:3 });

async function table(page,{ motion, freshBack = false, multiCut = false, mixed = false }) {
  const R = await import('../public/js/kingdomTable/rules.js');
  const M = await import('../public/js/kingdomTable/match.js');
  const G = await import('../server/game.mjs');
  const all = R.buildDeck();
  const card = key => all.find(c=>c.id===key);
  const round = R.createRound({players:4});
  const hands = [[freshBack?'sword-11':'sword-8','wand-3','coin-7','cup-10'],['wand-10','sword-12'],['cup-2','cup-3'],['coin-2','coin-3']];
  // Fewer than four cards force the responders to pass immediately after a
  // single minor eight. Leave a real call window for the live and reload checks.
  if (!multiCut && !freshBack && !mixed) hands[3].push('wand-8','cup-8','coin-8','coin-4');
  if (multiCut) hands[0][3] = 'cup-8';
  const top = multiCut ? ['sword-10','cup-10'].map(card) : mixed ? ['sword-9','cup-9'].map(card) : [card('sword-10')];
  const used = new Set([...top.map(c=>c.id),...hands.flat()]);
  Object.assign(round,{
    players:hands.map(ids=>({hand:ids.map(card),grave:[],exiled:[]})), deck:all.filter(c=>!used.has(c.id)), aside:[],
    field:{kind:'normal',count:top.length,role:null,plays:[{by:3,cards:top}]}, last:3, turn:0, dealer:0,
    phase:'play', winner:null, openingWin:null, back:!freshBack, direction:-1, lock:multiCut ? null : mixed ? ['sword','cup'] : 'sword', cut:false, passed:[],
    trashBy:null, judgement:false, drew:false, ceded:0, events:[{type:'play',kind:'normal',by:3,cards:top}],
  });
  const match=M.createMatch({players:4}); M.startRound(match); match.round=round;
  const members=['旅人','カイ','ミナ','ロウ'].map((name,i)=>({id:'u'+i,name,rating:1223,avatarId:[6,2,4,0][i]}));
  const room={code:'RSM234',owner:'u0',seats:4,status:'playing',turnAt:Date.now(),match,members};
  let revision=0;
  await page.emulateMedia({reducedMotion:motion?'no-preference':'reduce'});
  await page.route('**/api/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/me')return route.fulfill({json:{user:{name:'旅人',rating:1223,games:1},activeRoom:room.code}});
    if(url.pathname.endsWith('/action')){
      const action=route.request().postDataJSON().action;
      expect(action.type).toBe('play');
      const played=R.play(round,0,action.ids,action.kind);
      expect(played.ok).toBe(true);
      revision++;
    }
    if(url.pathname.includes('/rooms/'))return route.fulfill({json:G.viewRoom(room,'u0',revision)});
    return route.fulfill({json:{}});
  });
  await page.addInitScript(()=>{
    window.propMotion=[]; window.propSound=[]; window.propSoundTimes=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(frames, options){
      if(this.matches('.kt-rule-prop,.kt-rule-prop img'))window.propMotion.push(frames);
      return animate.call(this,frames,options);
    };
  });
  await page.route(/\/kingdomTable\/sfx\.js\?v=/,route=>route.fulfill({
    contentType:'application/javascript',
    body:"export * from '/js/kingdomTable/sfx.js?prop-sound-spy=1'; export function playRuleProp(kind){window.propSound.push(kind); window.propSoundTimes.push(performance.now())}",
  }));
  await page.goto('/tarot-kingdom-table.html?room=RSM234');
  await expect(page.locator('#ktTable')).toBeVisible();
  return { round, R, passes:()=>{while(round.field.plays.length){ const res=R.pass(round,round.turn); if(!res.ok)throw Error(res.reason); } revision++;} };
}

const impact = '#ktRuleProps .kt-rule-impact';
const prop = kind => '#ktRuleProps .kt-rule-prop:not(.kt-rule-impact)[data-kind='+kind+']';

async function visibleAndTouchable(page) {
  return page.evaluate(async()=>{
    await Promise.all([...document.querySelectorAll('#ktRuleProps img')].map(im=>im.decode()));
    for(const rank of document.querySelectorAll('#ktFieldCards .kt-field-top .kt-card-rank')) {
      const r=rank.getBoundingClientRect();
      if(!rank.closest('.kt-card').contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return false;
      for (const prop of document.querySelectorAll('#ktRuleProps .kt-rule-prop')) {
        const art=prop.querySelector('img'),p=art.getBoundingClientRect();
        if(p.left>=r.right || p.right<=r.left || p.top>=r.bottom || p.bottom<=r.top)continue;
        const {width:w,height:h,x:left,y:top}=p;
        const canvas=document.createElement('canvas');
        canvas.width=art.naturalWidth; canvas.height=art.naturalHeight;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(art,0,0);
        const clip=getComputedStyle(prop).clipPath.match(/"([^"]+)"/);
        const path=clip && new Path2D(clip[1]);
        for(let x=r.left+2;x<r.right-1;x+=2) for(let y=r.top+2;y<r.bottom-1;y+=2) {
          if(x>=left && x<left+w && y>=top && y<top+h && (!path || ctx.isPointInPath(path,x-left,y-top,'evenodd')) && ctx.getImageData(Math.floor((x-left)*art.naturalWidth/w),Math.floor((y-top)*art.naturalHeight/h),1,1).data[3]>90)
            throw Error('Visible prop pigment covers the rank: '+JSON.stringify({kind:prop.dataset.kind,x,y,r:r.toJSON(),left,top,clip:clip?.[1]}));
        }
      }
    }
    const visible=[...document.querySelectorAll('#ktActions button:not([hidden])')];
    if (!['ktPass','ktPlay'].every(id=>visible.some(b=>b.id===id))) throw Error('Missing pass/play controls');
    if (document.querySelector('#ktDraw[hidden]:not([disabled])')) throw Error('Hidden draw is actionable');
    return document.scrollingElement.scrollHeight <= visualViewport.height+1 && visible.every(b=>{
      const r=b.getBoundingClientRect();
      return r.width>0 && r.height>0 && r.top>=0 && r.bottom<=visualViewport.height && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
  });
}

async function showInitial(page) {
  for (const kind of ['lock','back']) {
    const art=page.locator(prop(kind)+' img');
    await expect(art).toBeVisible();
    await expect.poll(()=>art.evaluate(im=>im.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.locator(prop('lock')+' [data-suit=sword]')).toHaveCount(0);
  await expect(page.locator(prop('lock')+' img')).toHaveAttribute('src', /tankard-sword-shadow\.webp$/);
  const glass = page.locator(prop('back')+' img');
  await expect(glass).toHaveAttribute('src', /whisky-spill-shadow.webp$/);
  expect(await glass.evaluate(im=>getComputedStyle(im).transform)).toBe('none');
  await expect(page.locator('.kt-hourglass-flip')).toHaveCount(0);
  await expect(page.locator('#ktFieldConditions')).toBeVisible();
  await expect(page.locator('#ktFieldConditions')).toContainText('強弱が逆転中');
  await expect(page.locator('#ktFieldState .is-back')).toContainText('11バック');
  await expect(page.locator(impact)).toHaveCount(0);
}

async function placeEight(page) {
  await page.locator('#ktHand [data-card=sword-8]').click({ position:{x:7,y:16} });
  await expect(page.locator('#ktPlay')).toBeEnabled();
  await page.locator('#ktPlay').click();
}

test('tavern props: live knife, settled overlap, reload without arrivals, and field clear',async({page})=>{
  const state=await table(page,{motion:true});
  await showInitial(page);
  expect(await visibleAndTouchable(page)).toBe(true);
  await placeEight(page);
  await expect.poll(()=>page.evaluate(()=>window.propSound)).toEqual(['cut']);
  const cutFade=await page.evaluate(()=>window.propMotion);
  expect(cutFade).toContainEqual([{opacity:0},{opacity:1}]);
  expect(cutFade.flat().every(frame=>Object.keys(frame).every(k=>k==='opacity'||k==='offset'))).toBe(true);
  await expect(page.locator(impact)).toHaveCount(0);
  await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card','sword-8');
  await expect(page.locator(prop('cut'))).toBeVisible();
  await showInitial(page);
  expect(await visibleAndTouchable(page)).toBe(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await showInitial(page);
  await expect(page.locator(prop('cut'))).toBeVisible();
  expect(await page.locator('#ktRuleProps').evaluate(host=>host.getAnimations({subtree:true}).length)).toBe(0);
  if(process.env.KT_PROP_SCREENSHOTS){
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#ktTable img')].map(img=>img.decode().catch(()=>{})));});
    await page.screenshot({path:process.env.KT_PROP_SCREENSHOTS+'/table-rule-props-settled-320.png',animations:'disabled'});
  }
  state.passes();
  await expect(page.locator('#ktRuleProps .kt-rule-prop')).toHaveCount(0);
  expect(await page.evaluate(()=>window.propSound)).toEqual([]);
  expect(await page.evaluate(()=>window.propMotion.some(frames=>frames.at(-1)?.opacity===0))).toBe(true);
  await expect(page.locator('#ktFieldConditions')).toBeHidden();
  await expect(page.locator('#ktFieldState .is-back')).toHaveCount(0);
});

test('tavern props: reduced motion leaves a static cue and no strike animation',async({page})=>{
  await table(page,{motion:false});
  await showInitial(page);
  await placeEight(page);
  await expect(page.locator(prop('cut'))).toBeVisible();
  await expect(page.locator(impact)).toHaveCount(0);
  expect(await page.evaluate(()=>window.propMotion)).toEqual([]);
  expect(await visibleAndTouchable(page)).toBe(true);
});

test('fresh 11-back fades in as a whisky spill and plays one assigned cue',async({page})=>{
  await table(page,{motion:true,freshBack:true});
  await expect(page.locator(prop('back'))).toHaveCount(0);
  await page.locator('#ktHand [data-card=sword-11]').click({position:{x:7,y:16}});
  await expect(page.locator('#ktPlay')).toBeEnabled();
  await page.locator('#ktPlay').click();
  await expect.poll(()=>page.evaluate(()=>window.propSound)).toEqual(['back']);
  expect(await page.evaluate(()=>window.propMotion)).toEqual([[{opacity:0},{opacity:1}]]);
  await showInitial(page);
  expect(await visibleAndTouchable(page)).toBe(true);
});

for (const suit of ['coin','cup','sword','wand','three']) test('reference board '+suit+': Kai current, viewer owns field, three props together', async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js');
  const all=R.buildDeck(), get=id=>all.find(c=>c.id===id);
  // Combined props + three settled cards is a visual-only layout fixture:
  // the real engine clears a multi-eight immediately.
  const count=suit==='three'?3:1, vessel=count===3?'coin':suit;
  const field=count===3?['cup-8','coin-8','sword-8'].map(get):[get(suit+'-8')];
  const own=count===3?['cup-4','coin-6','sword-9'].map(get):[get('cup-4')];
  const pool=all.filter(c=>![...field,...own].some(x=>x.id===c.id));
  const round=R.createRound({players:3});
  Object.assign(round,{
    players:[own,pool.slice(0,8),pool.slice(8,16)].map(hand=>({hand,grave:[],exiled:[]})),
    deck:pool.slice(16,69), aside:[], field:{kind:'normal',count,role:null,plays:[{by:0,cards:field}]},
    phase:'play', turn:1, last:0, dealer:0, cut:true, lock:vessel, back:true, direction:1, passed:[],
    drew:false, ceded:0, judgement:false, han:[1,0,0], winner:null, openingWin:null, events:[],
  });
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.clock.install({time:new Date('2026-11-24T14:30:00Z')});
  await page.clock.pauseAt(new Date('2026-11-24T14:30:01Z'));
  await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({
    contentType:'application/javascript',
    body:`export * from '/js/kingdomTable/rules.js?owner-final=1'; export function createRound(){ return ${JSON.stringify(round)}; }`,
  }));
  await page.route('**/api/**',route=>route.fulfill({json: {user:null}}));
  await page.goto('/tarot-kingdom-table.html?fast=1');
  await page.locator('[data-tavern-mode=practice]').click();
  await page.locator('input[name=ktSeats][value="3"]').check();
  await page.locator('#ktStart').click();
  await expect(page.locator('#ktSeatRight .kt-seat-panel')).toHaveAttribute('data-turn','current');
  await expect(page.locator('#ktSeatLeft .kt-seat-panel')).not.toHaveAttribute('data-turn');
  await expect(page.locator('#ktMe')).toHaveAttribute('data-turn','owner');
  await expect(page.locator(prop('cut')+' img')).toHaveAttribute('src', /knife-reference-shadow\.webp$/);
  await expect(page.locator(prop('lock'))).toHaveAttribute('data-vessel', vessel);
  await expect(page.locator(prop('lock')+' > img')).toHaveAttribute('src', new RegExp('tankard-'+vessel+'-shadow[.]webp$'));
  await expect(page.locator(prop('lock')+' [data-suit='+vessel+']')).toHaveCount(0);
  const overlap = await page.evaluate(() => {
    const a=document.querySelector('#ktFieldCards .kt-field-top .kt-card').getBoundingClientRect();
    const b=document.querySelector('#ktRuleProps [data-kind=lock]').getBoundingClientRect();
    return {left:a.right-b.left, y:Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top)};
  });
  if(count===1){expect(overlap.left).toBeGreaterThan(2); expect(overlap.left).toBeLessThan(11);}
  expect(overlap.y).toBeGreaterThan(count===3 ? 18 : 20);
  await expect(page.locator(prop('back')+' img')).toHaveAttribute('src', /whisky-spill-shadow\.webp$/);
  expect(await page.evaluate(()=>['lock','cut'].map(kind=>getComputedStyle(document.querySelector('#ktRuleProps [data-kind='+kind+']:not(.kt-rule-impact)')).zIndex))).toEqual(['1','2']);
  expect(await visibleAndTouchable(page)).toBe(true);
  expect(await page.evaluate(()=>[...document.querySelectorAll('#ktRuleProps img')].every(p=>getComputedStyle(p).filter==='none'))).toBe(true);
  await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveCount(count);
  await expect(page.locator('#ktHand .kt-card')).toHaveCount(count);
  await expect(page.locator('#ktHandStatus')).toHaveClass('kt-hand-count-sr');
  await expect(page.locator('#ktSelection')).toHaveClass(/is-turn-note/);
  await expect(page.locator('.kt-hand-header #ktGrave')).toBeVisible();
  await expect(page.locator('#ktTable .kt-bar #ktRound')).toBeVisible();
  await expect(page.locator('#ktDeck')).toHaveText(/^\d+$/);
  await expect(page.locator('#ktDeck')).toHaveAttribute('aria-label', /^山札 /);
  await expect(page.locator('#ktTable .kt-brand')).toHaveCount(0);
  await expect(page.locator('#ktOnlinePlayStatus')).toBeHidden();
  const hit=el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
  expect(await page.locator('#ktGrave').evaluate(hit)).toBe(true);
  if(count===3){
    expect(await page.locator(prop('lock')).evaluate(el=>el.offsetWidth)).toBe(70);
    expect(await page.locator(prop('back')).evaluate(el=>el.offsetWidth)).toBe(272);
    expect(await page.locator(prop('cut')).evaluate(el=>el.offsetWidth)).toBe(56);
  }
  if(process.env.KT_FINAL_SHOTS){
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#ktTable img')].map(im=>im.decode().catch(()=>{})));});
    await page.screenshot({path:process.env.KT_FINAL_SHOTS+'/sites-vessel-'+suit+'-compact-hud-320-DPR3.png',animations:'disabled'});
  }
  if(count===3){
    await page.locator('#ktGrave').click();
    await expect(page.locator('#ktGraveDialog')).toBeVisible();
    await page.locator('#ktGraveClose').click();
    await page.locator('#ktSettings').click();
    const settings=page.locator('#ktSettingsDialog');
    await expect(settings).toBeVisible();
    for(const id of ['ktArrange','ktExitCpu','nvSoundSetting','nvMusicSetting'])
      await expect(settings.locator('#'+id)).toBeVisible();
    await expect(settings.locator('a[href="tarot-kingdom-table-rules.html"]')).toBeVisible();
    if(process.env.KT_FINAL_SHOTS)await page.screenshot({path:process.env.KT_FINAL_SHOTS+'/sites-compact-table-settings-320-DPR3.png',animations:'disabled'});
    await page.locator('#ktArrange').click();
    await expect(settings).toBeHidden();
    await expect(page.locator('#ktArrangeDone')).toBeVisible();
    await page.locator('#ktArrangeDone').click();
    await expect(page.locator('#ktActions')).toBeVisible();
    await page.locator('#ktSettings').click();
    await page.locator('#ktExitCpu').click();
    await expect(settings).toBeHidden();
    await expect(page.locator('#ktDialog')).toBeVisible();
    await page.locator('#ktDialogActions button').first().click();
    await expect(page.locator('#ktDialog')).toBeHidden();
    await expect(page.locator('#ktTable')).toBeVisible();
  }
});

test('pair of eights staggers knife contacts and sounds, then clears', async({page})=>{
  await table(page,{motion:true,multiCut:true});
  await page.evaluate(()=>{
    window.knifeBurst=0; window.knifeSizes=[];
    const host=document.querySelector('#ktRuleProps');
    new MutationObserver(()=>{
      const knives=[...host.querySelectorAll('.kt-rule-impact[data-multiple]')];
      window.knifeBurst=Math.max(window.knifeBurst,knives.length);
      if(knives.length===2)window.knifeSizes=knives.map(k=>[k.getBoundingClientRect().width, parseFloat(getComputedStyle(k).getPropertyValue('--kt-knife-width'))]);
    }).observe(host,{childList:true});
  });
  for(const id of ['sword-8','cup-8'])await page.locator('#ktHand [data-card='+id+']').click({position:{x:7,y:16}});
  await expect(page.locator('#ktPlay')).toBeEnabled();
  await page.locator('#ktPlay').click();
  await expect.poll(()=>page.evaluate(()=>window.knifeBurst)).toBe(2);
  const knifeSizes=await page.evaluate(()=>window.knifeSizes.map(row=>Math.round(row[0])));
  expect(knifeSizes).toEqual([56,56]);
  await expect.poll(()=>page.evaluate(()=>window.propSound)).toEqual(['cut','cut']);
  const times=await page.evaluate(()=>window.propSoundTimes);
  expect(times[1]-times[0]).toBeGreaterThan(38);
  await expect(page.locator(impact)).toHaveCount(0);
});

test('mixed lock shows one original tankard per locked suit, without added symbols', async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await table(page,{motion:false,mixed:true});
  const lock=page.locator(prop('lock'));
  await expect(lock).toHaveAttribute('data-vessel','mixed');
  const mugs=lock.locator('.kt-lock-vessel');
  await expect(mugs).toHaveCount(2);
  await expect(mugs.nth(0).locator('img')).toHaveAttribute('src',/tankard-sword-shadow\.webp$/);
  await expect(mugs.nth(1).locator('img')).toHaveAttribute('src',/tankard-cup-shadow\.webp$/);
  await expect(lock.locator('svg')).toHaveCount(0);
  expect((await mugs.nth(1).boundingBox()).x).toBeGreaterThan((await mugs.nth(0).boundingBox()).x);
  expect(await visibleAndTouchable(page)).toBe(true);
  for (const width of [320,375,412]) {
    await page.setViewportSize({width,height:667});
    const sizes=await page.evaluate(async()=>{
      const props=await import('/js/kingdomTable/ruleProps.js?v=table-cues-v4');
      const host=document.querySelector('#ktRuleProps'), round={phase:'play',lock:['sword','cup']};
      const size=(img)=>{const r=img.getBoundingClientRect();return [r.width,r.height];};
      props.renderRuleProps(host,round,{fieldSize:2});
      const group=[...host.querySelectorAll('.kt-lock-vessel img')];
      await Promise.all(group.map(img=>img.decode()));
            const mixed=group.map(size);
      const targets=[...document.querySelectorAll('#ktFieldCards .kt-field-top .kt-card')].map(el=>el.getBoundingClientRect());
      const coversArt=group.every((img,i)=>{
        const r=img.getBoundingClientRect(),c=targets[i];
        return c && Math.min(r.right,c.right)-Math.max(r.left,c.left)>16 && Math.min(r.bottom,c.bottom)-Math.max(r.top,c.top)>15;
      });
      const solo=[];
      for(const suit of round.lock) {
        props.renderRuleProps(host,{...round,lock:suit},{fieldSize:2});
        const img=host.querySelector('[data-kind=lock] > img');
        await img.decode();
        solo.push(size(img));
      }
      props.renderRuleProps(host,{...round,back:true},{fieldSize:2});
      return {mixed,solo,coversArt};
    });
    expect(sizes.mixed).toEqual(sizes.solo); expect(sizes.coversArt).toBe(true);
    expect(await visibleAndTouchable(page)).toBe(true);
  }
  await page.setViewportSize({width:375,height:667});
  if(process.env.KT_PROP_SCREENSHOTS) {
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
    await page.screenshot({path:process.env.KT_PROP_SCREENSHOTS+'/Tabletop-Two-Lock-Tankards-375x667.png'});
  }
});
