const {test,expect}=require('@playwright/test');
const fs=require('node:fs'), path=require('node:path');

test('both secret flags unlock through one real final play, without adding score',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.route(/\/kingdomTable\/ui\.js\?/,r=>r.fulfill({
  contentType:'text/javascript',
  body:fs.readFileSync(path.resolve(__dirname,'../public/js/kingdomTable/ui.js'),'utf8')+`
window.setupSecretFinish=()=>{
 clearTimeout(timer); timer=0; Fx.cancelAll();
 const r=match.round, card=id=>Rules.buildDeck().find(c=>c.id===id);
 const top=card('major-1');
 r.players[ME].hand=[card('wand-2')];
 r.players[1].hand=[card('cup-6')];
 r.players[2].hand=[card('coin-7')];
 Object.assign(match,{roundIndex:2,played:5,dealer:1,chips:[1000,100,100],fiveCardPlayed:[false,false,false]});
 Object.assign(r,{phase:'play',turn:ME,last:2,dealer:1,events:[],winner:null,openingWin:null,back:false,lock:null,cut:false,judgement:false,
  passed:[],field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[top]}]}});
 seenEvents=0;fieldKey='';selected=new Set();render();
};
`
 }));
 await page.goto('/tarot-kingdom-table.html?lang=ja&seed=42');
 await page.locator('[data-tavern-mode=practice]').click();
 await page.locator('input[name=ktSeats][value="3"]').check();
 await page.locator('#ktStart').click();
 await page.evaluate(()=>window.setupSecretFinish());
 await page.locator('#ktHand [data-card="wand-2"]').click();
 await page.locator('#ktPlay').click();
 const notice=page.getByRole('region',{name:'海賊旗の初解放'});
 await expect(notice).toContainText('シンク・オア・スイム');
 await expect(notice).toContainText('ノー・プレイ、ノー・ペイ');
 expect(await notice.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(async im=>{await im.decode();return [im.naturalWidth,im.naturalHeight]})))).toEqual([[640,320],[640,320]]);
 const ledger=page.getByRole('list',{name:'Đの内訳'});
 await expect(ledger).not.toContainText(/シンク・オア・スイム|ノー・プレイ、ノー・ペイ/);
 expect(await page.evaluate(()=>['sink-or-swim','no-prey-no-pay'].map(id=>localStorage.getItem('tarot-kingdom-table:practice-role-records:v1:'+id)))).toEqual(['1','1']);
});

test('Davy Jones’ Locker stays hidden until using the last-card Banish button',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.route(/\/kingdomTable\/ui\.js\?/,r=>r.fulfill({
  contentType:'text/javascript',
  body:fs.readFileSync(path.resolve(__dirname,'../public/js/kingdomTable/ui.js'),'utf8')+`
window.setupBanishFinish=()=>{
 clearTimeout(timer);timer=0;Fx.cancelAll();
 const r=match.round, card=id=>Rules.buildDeck().find(c=>c.id===id);
 r.players[ME].hand=[card('wand-12'),card('wand-2')];
 r.players[1].hand=[card('cup-6')];r.players[2].hand=[card('coin-7')];
 Object.assign(r,{phase:'play',turn:ME,last:2,events:[],winner:null,openingWin:null,back:false,lock:null,cut:false,
  passed:[],field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[card('cup-7')]}]}});
 if(!Rules.play(r,ME,['wand-12'],'normal').ok||!Rules.pass(r,1).ok||!Rules.pass(r,2).ok)throw Error('Cannot set up real Banish');
 seenEvents=r.events.length;fieldKey='';selected=new Set();render();
};
`
 }));
 await page.goto('/tarot-kingdom-table.html?lang=ja&seed=42');
 await page.locator('[data-tavern-mode=practice]').click();
 await page.locator('input[name=ktSeats][value="3"]').check();
 await page.locator('#ktStart').click();
 await page.evaluate(()=>window.setupBanishFinish());
 await expect(page.getByText('デイヴィ・ジョーンズ・ロッカー',{exact:true})).toHaveCount(0);
 await page.locator('#ktHand [data-card="wand-2"]').click();
 await expect(page.locator('#ktPlay')).toHaveText('除外して上がる');
 await page.locator('#ktPlay').click();
 const notice=page.getByRole('region',{name:'海賊旗の初解放'});
 await expect(notice).toContainText('デイヴィ・ジョーンズ・ロッカー');
 expect(await notice.locator('img').evaluate(async im=>{await im.decode();return [im.naturalWidth,im.naturalHeight]})).toEqual([640,320]);
 await expect(page.getByRole('list',{name:'Đの内訳'})).not.toContainText('デイヴィ・ジョーンズ・ロッカー');
 expect(await page.evaluate(()=>localStorage.getItem('tarot-kingdom-table:practice-role-records:v1:davy-jones-locker'))).toBe('1');
});
