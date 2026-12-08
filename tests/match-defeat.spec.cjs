const {test, expect}=require('@playwright/test');
const path=require('node:path');
const fs=require('node:fs');
const seats=['ユウキ','カイ','ミナ','ロウ'];
async function terminal(page,{offset=0,chips=[1420,1560,380,640],width=390,height=844,long=false,cpu=false,hash="",entry="deep"}={}) {
 const R=await import('../public/js/kingdomTable/rules.js');
 const M=await import('../public/js/kingdomTable/match.js');
 const Game=await import('../server/game.mjs');
 const deck=R.buildDeck(), get=id=>deck.find(c=>c.id===id);
 const match=M.createMatch({players:4}); M.startRound(match);
 const round=match.round;
 const hands=[['wand-9'],['cup-3','cup-4'],['wand-3','wand-4'],['coin-3','coin-4']].map(ids=>ids.map(get));
 const used=new Set(hands.flat().map(c=>c.id));
 Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:deck.filter(c=>!used.has(c.id)),aside:[],
   field:{kind:null,count:0,role:null,plays:[]},dealer:1,back:false,lock:null,direction:1,cut:false,passed:[],
   trashBy:null,judgement:false,han:[0,0,0,0],lastCardHan:0,last:0,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
 match.roundIndex=3;match.dealer=1;
 const room={code:'RANQ62',owner:'seat0',seats:4,status:'playing',turnAt:Date.now(),match,
   members:seats.map((name,idx)=>({name: long && idx===1 ? name+'AZ'.repeat(44) : name,id:cpu && idx>0 ? null : 'seat'+idx,rating:1181,avatarId:6}))};
 const initial=Game.viewRoom(room,'seat'+offset,0); let finished=false;
 const waiting=Game.viewRoom({...room,status:'waiting',match:null,members:room.members.slice(0,1)},'seat0',0);
 expect(Game.applyAction(room,0,{type:'play',ids:['wand-9'],kind:'normal'}).ok).toBe(true);
 expect(room.status).toBe('finished');
 match.chips=chips;
 room.results=seats.map(()=>({previous:1181,rating:1183,change:2}));
 room.coinRewards=seats.map(()=>10);
 const id='seat'+offset, media=[], errors=[], roomRequests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/rooms/')) roomRequests.push(r.method()); if(/victory-(cabin|\d{2}-v[12]\.)/.test(r.url())) media.push(r.url());});
 await page.route('**/api/**',r=>{
   const pathname=new URL(r.request().url()).pathname;
   if(pathname==='/api/me') return r.fulfill({json:{user:{name:seats[offset],rating:1181,games:10,avatarId:6},activeRoom:finished?null:room.code}});
   if(pathname==='/api/rooms' && r.request().method()==='POST') return r.fulfill({json:waiting});
   return r.fulfill({json:finished?Game.viewRoom(room,id,1):initial});
 });
 await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
 await page.clock.install({time:new Date('2026-11-20T00:00:00Z')});
 await page.clock.pauseAt(new Date('2026-11-20T00:00:01Z'));
 await page.goto('/tarot-kingdom-table.html'+(entry==='menu'?'':'?room=RANQ62'+hash));
 if(entry==='menu'){
   await page.locator('[data-tavern-mode=rated]').click();
   await page.locator('#ktRatedCpu').click();
 }
 await expect(page.locator('#ktTable')).toBeVisible();
 finished=true; await page.clock.runFor(1000);
 await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveCount(1);
 await page.clock.runFor(8000);
 const d=page.locator('#ktDialog');
 await expect(d).toBeVisible();
 return {d,media,errors,roomRequests};
}
for(const [width,height] of [[320,568],[390,760],[1280,900]]) {
 test('second place is a compact win: footer/settlement/details '+width,async({page})=>{
   const {d,media,errors}=await terminal(page,{width,height});
   await expect(d.locator('#ktDialogTitle')).toHaveText('勝利');
   await expect(d).toHaveClass(/is-match-place-win/);
   await expect(d.locator('video')).toHaveCount(0);
   await expect(d.locator('.kt-final-viewer-rank')).toHaveText('あなたの順位：2位');
   await expect(d.locator('.kt-final-leaders')).toHaveText('1位：カイ');
   const rows=d.locator('.kt-score-final li');
   await expect(rows).toHaveCount(4);
   await expect(rows.nth(1)).toHaveClass('kt-final-own');
   await expect(rows.nth(1)).toHaveText(/2位.*1420/);
   await expect(d.locator('.kt-final-settlement')).toContainText('1181 → 1183（+2）');
   await expect(d.locator('.kt-final-settlement')).toContainText('アバターコイン +10枚');
   const footer=d.getByRole('button',{name:'ロビーへ戻る'});
   await expect(footer).toBeInViewport({ratio:1});
   const details=d.locator('.kt-final-last-round');
   const shotDir=process.env.KT_DEFEAT_SHOTS;
   if(shotDir){ fs.mkdirSync(shotDir,{recursive:true}); await page.evaluate(async()=>{const a=new Image(); a.src='/assets/tarot-kingdom-table/victory-media/victory-cabin-a.webp';await a.decode();}); await page.screenshot({path:path.join(shotDir,'match-second-place-'+width+'.png')}); }
   await details.locator('summary').click();
   await expect(details).toHaveAttribute('open','');
   const card=details.locator('section[aria-label="上がり札"] .kt-card').first();
   await card.click(); await expect(page.locator('#ktZoom')).toBeVisible();
   await page.keyboard.press('Escape');await expect(card).toBeFocused();
   await expect(footer).toBeInViewport({ratio:1});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   expect(await d.locator('#ktDialogBody').evaluate(e=>e.scrollHeight>e.clientHeight || innerWidth>400)).toBe(true);
   expect(media.every(url=>new URL(url).pathname.endsWith('/victory-cabin-a.webp'))).toBe(true);
   expect(errors).toEqual([]);
 });
}
for(const offset of [0,1,2]){
 test('real projection with shared lead at offset '+offset,async({page})=>{
  const {d,media,errors}=await terminal(page,{offset,chips:[1500,1500,380,640],long:offset===2,width:320,height:568});
  await expect(d.locator('#ktDialogTitle')).toHaveText(offset<=1?'同率1位':'敗北');
  await expect(d).toHaveClass(offset<=1?/is-match-tie/:/is-match-loss/);
  await expect(d.locator('.kt-final-viewer-rank')).toHaveText(offset<=1?'あなたの順位：1位':'あなたの順位：4位');
  await expect(d.locator('.kt-final-leaders')).toContainText(offset===1?'ユウキ':'カイ');
  await expect(d.locator('.kt-final-leaders')).toContainText(offset<=1?'あなた':'ユウキ');
  expect(await d.locator('.kt-score-final .kt-final-place').allTextContents()).toEqual(['1位','1位','3位','4位']);
  await expect(d.getByRole('button',{name:'ロビーへ戻る'})).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(media).toHaveLength(0);expect(errors).toEqual([]);
 });
}


for(const [width,height,cpu,won,entry,hash] of [
 [390,844,true,false,'menu',''],
 [1280,900,true,true,'deep','#online'],
 [390,844,false,false,'deep','#online'],
]) {
 test('final return shows correct lobby '+width+' '+entry+' '+cpu,async({page})=>{
  const {d,media,errors,roomRequests}=await terminal(page,{width,height,cpu,entry,hash,
   ...(won?{chips:[1560,1420,380,640]}:{})});
  if(won){
   await expect(d.locator('.kt-victory-poster')).toBeVisible();
   await expect(d.locator('video')).toHaveCount(0);
   expect(media.some(url=>url.endsWith('.mp4'))).toBe(false);
  }
  await d.getByRole('button',{name:'ロビーへ戻る'}).click();
  const setup=page.locator('#ktSetup');
  const lobby=page.locator(cpu?'#ktTavernCpu':'#ktTavernOnline');
  await expect(lobby).toBeVisible();
  await expect(setup).toHaveAttribute('data-nv-mode',cpu?'rated':'online');
  for(const id of [cpu?'ktTavernOnline':'ktTavernCpu','ktTable','ktDialog','ktLobby']) await expect(page.locator('#'+id)).toBeHidden();
  if(cpu) await expect(page.locator('#ktCpuMode')).toBeFocused();
  expect(new URL(page.url()).hash).toBe(cpu?'#cpu':'#online'); expect(new URL(page.url()).search).toBe('');
  const before=roomRequests.length;
  await page.clock.runFor(3000); expect(roomRequests).toHaveLength(before);
  await page.reload(); await expect(lobby).toBeVisible();
  await setup.locator('[data-tavern-back]').click();
  await expect(setup.locator('[data-tavern-mode=online]')).toBeVisible();
  expect(errors).toEqual([]);
 });
}
