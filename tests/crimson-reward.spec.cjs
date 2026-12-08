const {test,expect}=require('@playwright/test');

test('first live Crimson victory displays the dedicated flag once and keeps the separate total after reopening',async({page})=>{
 const R=await import('../public/js/kingdomTable/rules.js'), M=await import('../public/js/kingdomTable/match.js'), G=await import('../server/game.mjs');
 const ids=['wand-3','cup-4','sword-5','coin-6','wand-7'],all=R.buildDeck(),get=id=>all.find(c=>c.id===id);
 const m=M.createMatch({players:4});const r=R.createRound({players:4});
 m.rounds=1; m.dealer=1;
 Object.assign(r,{phase:'play',dealer:1,winner:null,openingWin:null,turn:0,last:0,events:[],back:false,cut:false,lock:null,
  judgement:false,han:[0,0,0,0],passed:[],field:{kind:null,count:0,role:null,plays:[]},
  players:[ids,['coin-3','coin-4'],['coin-5','cup-8'],['cup-6','cup-7']].map(hand=>({hand:hand.map(get),grave:[]}))});
 Object.assign(m,{kraken:true,krakenRated:true,crimsonKraken:true,round:r,hanPool:{current:[0,0,0,0],carry:[0,0,0,0]}});
 const room={match:m,seats:4,owner:'u0',code:'234561',status:'playing',turnAt:Date.now(),kraken:true,crimsonKraken:true,krakenRated:true,
  members:[{id:'u0',name:'Viewer',rating:1500},...['右腕','主腕','左腕'].map(name=>({id:null,name,rating:1500}))]};
 let rev=0;
 await page.route('**/api/**',route=>{
  const p=new URL(route.request().url()).pathname;
  if(p==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1500,games:4,krakenDefeats:8,crimsonKrakenDefeats:rev},activeRoom:room.code}});
  if(p.endsWith('/action')){
   expect(G.applyAction(room,0,route.request().postDataJSON().action).ok).toBe(true);
   expect(room.status).toBe('finished');
   rev++;
  }
  const view=G.viewRoom(room,'u0',rev);
  if (rev) Object.assign(view.match,{krakenDefeats:8,crimsonKrakenDefeats:1});
  return route.fulfill({json:view});
 });
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:390,height:844});
 await page.goto('/tarot-kingdom-table.html?room='+room.code);
 for(const id of ids)await page.locator('#ktHand [data-card="'+id+'"]').click();
 await page.locator('#ktPlay').click();
 const report=page.locator('.kt-kraken-result');
 await expect(report).toContainText('紅クラーケン討伐：累計1回');
 await expect(report.locator('.kt-flag-unlock-item')).toHaveCount(1);
 await expect(report.locator('.kt-flag-unlock-item')).toContainText('紅クラーケン討伐旗');
 await page.reload();
 await expect(report).toContainText('紅クラーケン討伐：累計1回');
 await expect(report.locator('.kt-flag-unlock-item')).toHaveCount(0);
});
