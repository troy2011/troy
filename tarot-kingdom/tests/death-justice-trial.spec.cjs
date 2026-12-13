const {expect,test}=require('@playwright/test');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const mod=x=>import(pathToFileURL(resolve(process.env.KT_TRIAL_ROOT||'.',x)).href);

async function setup(page,opts){
 const R=await mod('public/js/kingdomTable/rules.js');
 const M=await mod('public/js/kingdomTable/match.js');
 const G=await mod('server/game.mjs');
 const deck=R.buildDeck(), get=id=>deck.find(c=>c.id===id);
 const seats=opts.seats||3;
 const own=[...opts.ids,...(opts.extra||[]),...(opts.last?[]:['coin-2'])];
 const hands=[own,...(opts.opponents||[['sword-15','coin-11'],['wand-15','coin-13'],['coin-15','sword-14']])].slice(0,seats).map(ids=>ids.map(get));
 const top=(opts.top||[]).map(get), gone=new Set([...hands.flat(),...top].map(c=>c.id));
 const round=R.createRound({players:seats});
 Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:opts.dry?[]:deck.filter(c=>!gone.has(c.id)),aside:[],
  field:top.length?{kind:'normal',count:top.length,role:null,plays:[{by:2,cards:top}]}:{kind:null,count:0,role:null,plays:[]},
  dealer:1,back:!!opts.back,lock:opts.lock||null,direction:opts.direction||1,cut:false,passed:[],trashBy:null,judgement:false,
  han:Array(seats).fill(0),lastCardHan:0,last:2,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
 const match=M.createMatch({players:seats}); M.startRound(match); match.round=round;
 const room={code:'FNLT23',owner:'me',seats,status:'playing',turnAt:Date.now(),match,members:[
   {id:'me',name:'Viewer',rating:1000,avatarId:opts.localAvatarId},{id:'first',name:'カイ',rating:1000,avatarId:opts.firstAvatarId??1},{id:'second',name:'ミナ',rating:1000,avatarId:2},
   {id:'third',name:'ロウ',rating:1000,avatarId:3}].slice(0,seats)};
 const faults=[];let rev=0, mutations=[];
 await page.route('**/api/**',async route=>{
  const u=new URL(route.request().url());
  if(u.pathname==='/api/me')return route.fulfill({json:opts.online?{user:{id:'me',name:'Viewer',rating:1000,games:0,avatarId:opts.localAvatarId},activeRoom:room.code}:{user:null}});
  if(u.pathname==='/api/avatar-shop' && opts.localAvatarId!==undefined)return route.fulfill({json:{gold:0,ownedAvatarIds:[opts.localAvatarId],catalog:[],equippedAvatarId:opts.localAvatarId,starterClaimed:true}});
  if(u.pathname.endsWith('/action')){
   const action=route.request().postDataJSON().action;
   mutations.push(action);
   const applied=G.applyAction(room,0,action);
   expect(applied.ok).toBe(true);
   rev++;
   if (action.type === 'play' && opts.autoPass) {
    for(let seat=1;seat<seats;seat++) {
     if(room.match.round.turn!==seat)continue;
     expect(G.applyAction(room,seat,{type:'pass'}).ok).toBe(true);rev++;
    }
   }
   if (action.type === 'deathSwap') {
    while (room.match.round.phase === 'deathSwap' && room.match.round.turn !== 0) {
     const seat=room.match.round.turn;
     const id=opts.swapOther&&seat===1?room.match.round.players[seat].hand[0].id:null;
     expect(G.applyAction(room,seat,{type:'deathSwap',id}).ok).toBe(true);rev++;
    }
   }
  }
  return route.fulfill({json:G.viewRoom(room,'me',rev)});
 });
 if(!opts.online)await page.route(/\/js\/kingdomTable\/rules\.js\?v=/,route=>route.fulfill({contentType:'text/javascript',
  body:`export * from '/js/kingdomTable/rules.js?selected-fixture'; export function createRound(){return ${JSON.stringify(round)}}`}));
 page.on('pageerror',err=>faults.push(err.message));
 await page.setViewportSize({width:opts.width||390,height:opts.height||844});
 await page.emulateMedia({reducedMotion:opts.motion?'no-preference':'reduce'});
 await page.goto('/tarot-kingdom-table.html'+(opts.online?'?room=FNLT23':'?fast=1'));
 if(!opts.online){await page.locator('[data-tavern-mode=practice]').click(); await page.locator(`input[name=ktSeats][value="${seats}"]`).check();await page.locator('#ktStart').click();}
 await expect(page.locator('#ktHand')).toBeVisible();
 for(const id of opts.ids)await page.locator('#ktHand [data-card="'+id+'"]').click();
 return {room,mutations,faults};
}


test('Devil exchanges private selections after the field clears',async({page})=>{
 const v=await setup(page,{online:true,width:1280,ids:['major-15'],top:['wand-9'],extra:['major-11','major-10'],swapOther:true,autoPass:true});
 await expect(page.locator('#ktMessage')).toContainText('誰にも返されなければ');
 await page.locator('#ktPlay').click();
 await expect(page.locator('#ktChoiceFocus [data-card="major-15"]')).toBeVisible();
 await expect(page.locator('#ktPlay')).toHaveText('この札で参加');
 await expect(page.locator('#ktPass')).toHaveText('参加しない');
 await page.locator('#ktHand [data-card="coin-2"]').click();
 await page.locator('#ktPlay').click();
 expect(v.mutations.map(a=>a.type)).toEqual(['play','deathSwap']);
 expect(v.room.match.round.turn).toBe(0);
 expect(v.room.match.round.field.plays).toHaveLength(0);
 expect(v.room.match.round.players[0].hand.at(-1).id).toBe('sword-15');
 expect(v.faults).toEqual([]);
});
test('Wheel is quiet and minor eleven previews strength only',async({page})=>{
 await setup(page,{ids:['major-10'],top:['wand-7']});
 await expect(page.locator('#ktMessage')).not.toContainText(/運命|逆回り/);
 await page.unrouteAll();
 await setup(page,{ids:['wand-11'],top:['cup-9']});
 await expect(page.locator('#ktMessage')).toHaveText('数字の強弱を逆にする。');
});
test('Death discards white and colored cards on a clear without opening a choice',async({page})=>{
 const v=await setup(page,{ids:['major-13'],extra:['major-12'],top:['wand-9'],online:true,autoPass:true,opponents:[['major-17','coin-11'],['wand-15','coin-13']]});
 await expect(page.locator('#ktMessage')).toContainText('白札も対象');
 await page.locator('#ktPlay').click();
 await expect(page.locator('#ktChoiceFocus')).toBeHidden();
 expect(v.room.match.round.phase).toBe('play');
 expect(v.room.match.round.turn).toBe(0);
 expect(v.room.match.round.players[1].grave.at(-1).id).toBe('major-17');
 expect(v.room.match.round.players[2].grave.map(card=>card.id)).toContain('wand-15');
 expect(v.room.match.round.lock).toBe(null);
 await expect(page.locator('.kt-death-reap-title')).toHaveText('THE REAPING');
 await expect(page.locator('.kt-death-reap-card,.kt-death-reap-trail')).toHaveCount(0);
});

test('Death plays one scythe stroke for three public discards, then removes its effects',async({page})=>{
 const v=await setup(page,{ids:['major-13'],extra:['major-12'],top:['wand-9'],online:true,autoPass:true,motion:true,seats:4});
 await page.locator('#ktPlay').click();
 await expect(page.locator('.kt-death-reap-trail')).toHaveCount(1);
 await expect(page.locator('.kt-death-reap-card')).toHaveCount(3);
 expect(await page.locator('.kt-death-reap-face').evaluateAll(nodes=>nodes.map(n=>n.dataset.card))).toEqual(['sword-15','wand-15','coin-15']);
 await expect(page.locator('.kt-death-reap-title')).toHaveText('THE REAPING');
 if(process.env.KT_DEATH_SHOT){
  await page.waitForTimeout(720);await page.screenshot({path:process.env.KT_DEATH_SHOT});
 }
 await expect(page.locator('.kt-death-reap,.kt-death-reap-card')).toHaveCount(0);
 expect(v.faults).toEqual([]);
});
test('Death does not display a slash if no card was discarded',async({page})=>{
 const v=await setup(page,{ids:['major-13'],extra:['major-12'],top:['wand-9'],online:true,autoPass:true,motion:true,
     opponents:[['sword-15'],['coin-13']]});
 await page.locator('#ktPlay').click();
 expect(v.room.match.round.events.some(e=>e.type==='clear')).toBe(true);
 expect(v.room.match.round.events.some(e=>e.type==='deathDecree')).toBe(false);
 await page.waitForTimeout(1500);
 await expect(page.locator('.kt-death-reap')).toHaveCount(0);
 expect(v.faults).toEqual([]);
});

for(const [width,height,seats] of [[390,720,4],[390,760,3],[1180,820,4]]) {
 test(`original-size portraits and controls fit at ${width}px (${seats} seats)`,async({page})=>{
  await setup(page,{ids:[],top:['cup-10'],extra:['wand-6','coin-8','cup-12'],direction:-1,back:true,online:true,width,height,seats});
  const status=page.locator('#ktFieldState'), message=page.locator('#ktMessage');
  await expect(status).not.toContainText('逆回り');
  await expect(status).toContainText('11バック');
  // The visible 11-back cue is on the table; keep the text for accessibility, not as a second badge.
  await expect(status).toHaveClass(/kt-prop-state-only/);
  await expect(status).toHaveCSS('clip-path','inset(50%)');
  const backProp=page.locator('#ktRuleProps [data-kind="back"]');
  await expect(backProp).toBeVisible();
  await expect.poll(()=>backProp.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await page.locator('#ktSettings').click();
  await page.locator('#ktTurnHints').check();
  await page.locator('#ktSettingsDialog').getByRole('button',{name:'設定を閉じる',exact:true}).click();
  await expect(message).toContainText('光っている札を選んで「出す」');
  await expect(page.locator('#ktHand [data-card="wand-6"]')).toHaveClass(/is-ready/);
  await expect(page.locator('#ktHand [data-card="coin-8"]')).toHaveClass(/is-ready/);
  await expect(page.locator('#ktHand [data-card="cup-12"]')).not.toHaveClass(/is-ready/);
  const players=page.locator('.kt-seat:visible');
  await expect(players).toHaveCount(seats-1);
  await expect.poll(()=>players.locator('.kt-seat-portrait').evaluateAll(imgs=>imgs.every(img=>img.complete&&img.naturalWidth>0))).toBe(true);
  await expect.poll(()=>players.locator('.kt-opponent-hand').evaluateAll(fans=>fans.every(fan=>Number.isFinite(parseFloat(fan.style.top))))).toBe(true);
  const boxes=await page.evaluate(()=>{
   const r=selector=>document.querySelector(selector).getBoundingClientRect();
   return {
    ordered:[...document.querySelectorAll('.kt-seat:not([hidden])')].every(seat=>{
     const art=seat.querySelector('.kt-seat-portrait').getBoundingClientRect(), panel=seat.querySelector('.kt-seat-panel').getBoundingClientRect();
     return art.top>=r('.kt-bar').bottom-1 && art.height>=122 && panel.height<=46;
    }),
    centerFollowsArt:document.querySelector('#ktSeatTop').hidden || Math.abs(r('#ktSeatLeft .kt-seat-panel').bottom-r('#ktSeatTop .kt-seat-panel').bottom-14)<=1,
    state:r('#ktFelt').bottom<=r('#ktActions').top+1 && r('#ktActions').bottom<=r('#ktMessage').top+1,
    noSideScroll:document.documentElement.scrollWidth<=innerWidth,
    handAndButtonsFit:innerWidth>700||document.documentElement.scrollHeight<=innerHeight+1 &&
      r('#ktActions').bottom<=innerHeight && [...document.querySelectorAll('#ktHand .kt-card')].every(card=>{
       const b=card.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth;
      }),
   };
  });
  expect(boxes).toEqual({ordered:true,centerFollowsArt:true,state:true,noSideScroll:true,handAndButtonsFit:true});
  await expect(page.locator('#ktPlay')).toBeDisabled();
  await page.locator('#ktHand [data-card="wand-6"]').click();
  await expect(page.locator('#ktPlay')).toBeEnabled();
 });
}

test('practice lights only playable cards with the stored setting off, unlike online play',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:turn-hints','off'));
 const fixture={ids:[],last:true,top:['cup-7'],extra:['wand-8','sword-2']};
 await setup(page,fixture);
 await expect(page.locator('#ktHand [data-card="wand-8"]')).toHaveClass(/is-ready/);
 await expect(page.locator('#ktHand [data-card="sword-2"]')).not.toHaveClass(/is-ready/);
 await page.locator('#ktSettings').click();
 await expect(page.locator('#ktTurnHints')).not.toBeChecked();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('tarot-kingdom-table:turn-hints'))).toBe('off');
 await page.unrouteAll();
 await setup(page,{...fixture,online:true});
 await expect(page.locator('#ktHand .is-ready')).toHaveCount(0);
});

test('a true pass-only turn and a call-only turn have different instructions',async({page})=>{
 await setup(page,{ids:[],last:true,top:['cup-10'],extra:['cup-12','sword-13'],back:true});
 await expect(page.locator('#ktMessage')).toContainText('札を選んでください');
 await expect(page.locator('#ktHand .is-ready')).toHaveCount(0);
 await expect(page.locator('#ktPass')).toBeEnabled();
 await page.unrouteAll();
 await setup(page,{ids:[],last:true,top:['cup-10'],extra:['cup-11','cup-12','cup-13','cup-14'],back:true});
 await expect(page.locator('#ktMessage')).not.toContainText('組み合わせで出せます');
 await expect(page.locator('#ktHand .is-ready')).toHaveCount(4);
 await page.locator('#ktSettings').click();
 await expect(page.locator('#ktTurnHints')).not.toBeChecked();
 await page.locator('#ktTurnHints').check();
 await page.locator('#ktSettingsDialog').getByRole('button',{name:'設定を閉じる',exact:true}).click();
 await expect(page.locator('#ktMessage')).toContainText('組み合わせで出せます');
 await expect(page.locator('#ktHand .is-ready')).toHaveCount(4);
 for(const id of ['cup-11','cup-12','cup-13','cup-14'])await page.locator(`#ktHand [data-card="${id}"]`).click();
 await expect(page.locator('#ktPlay')).toHaveText('コール');
 await expect(page.locator('#ktPlay')).toBeEnabled();
});

for(const [width,height] of [[390,760],[1180,820]]) {
 test('Kraken cards sit behind the grip at '+width+'px',async({page})=>{
  const v=await setup(page,{ids:[],extra:['wand-6','coin-8','cup-12'],online:true,width,height,seats:4,localAvatarId:16,firstAvatarId:16});
  await expect(page.locator('#ktAvatarSeat .kt-avatar-portrait')).toHaveAttribute('src',/\/16-kraken-three-arms\.png(?:\?|$)/);
  const seat=page.locator('.kt-seat[data-avatar-id="16"]');
  await expect(seat).toHaveCount(1);
  await expect(seat.locator('.kt-seat-grip')).toHaveCount(1);
  const fan=seat.locator('.kt-opponent-hand');
  await expect(fan.locator('.kt-fan-card')).toHaveCount(2);
  await expect.poll(()=>seat.locator('.kt-seat-grip').evaluate(img=>img.complete&&img.naturalWidth>0&&img.style.clipPath.startsWith('polygon('))).toBe(true);
  const geometry=await page.evaluate(()=>{
   const seat=document.querySelector('.kt-seat[data-avatar-id="16"]');
   const grip=seat.querySelector('.kt-seat-grip');
   const hand=seat.querySelector('.kt-opponent-hand');
   const local=document.querySelector('#ktAvatarSeat');
   const figure=local.querySelector('.kt-avatar-portrait');
   const right=Math.max(...[...hand.children].map(card=>card.getBoundingClientRect().right));
   const r=figure.getBoundingClientRect();
   return {right,viewport:innerWidth,scale:r.width/r.height,gripAbove:Number(getComputedStyle(grip).zIndex)>Number(getComputedStyle(hand).zIndex),
    localFanBelow:Number(getComputedStyle(local.querySelector('.kt-avatar-fingers')).zIndex)>Number(getComputedStyle(local.querySelector('.kt-avatar-fan')).zIndex),
    localClip:getComputedStyle(local.querySelector('.kt-avatar-fingers')).clipPath,
    localX:parseFloat(getComputedStyle(figure.parentElement).getPropertyValue('--kt-avatar-x'))};
  });
  expect(geometry.right).toBeLessThanOrEqual(geometry.viewport);
  expect(geometry.gripAbove).toBe(true);
  expect(geometry.scale).toBeCloseTo(8/7,2);
  expect(geometry.localClip).toMatch(/^polygon/);
  expect(geometry.localFanBelow).toBe(true);
  expect(geometry.localX).toBeCloseTo(58.26,2);
  expect(v.faults).toEqual([]);
  if(process.env.KT_SHOTS)await page.screenshot({path:require('node:path').join(process.env.KT_SHOTS,'kraken-'+width+'.png')});
 });
}
