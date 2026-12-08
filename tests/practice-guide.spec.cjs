const {test,expect}=require('@playwright/test');
test.use({viewport:{width:320,height:740},storageState:{cookies:[],origins:[]}});
async function openPractice(page, fieldRank) {
 const R=await import('../public/js/kingdomTable/rules.js');
 const all=R.buildDeck().filter(card=>!card.major), get=id=>all.find(card=>card.id===id);
 const choices=[['coin-8','wand-9','cup-11'],['coin-4','wand-5','sword-10'],['sword-6','cup-7','coin-12']];
 const top=get('cup-'+fieldRank), hands=choices.map(list=>list.map(get)), used=new Set([top.id,...choices.flat()]);
 const round=R.createRound({players:3});
 Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:all.filter(card=>!used.has(card.id)),turn:0,last:2,phase:'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:[],events:[],judgement:false,trashBy:null,drew:false,ceded:0,han:[0,0,0],
  field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[top],call:false}]}});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,r=>r.fulfill({contentType:'text/javascript',body:'export * from "/js/kingdomTable/rules.js?fixture=practice-guide";export function createRound(){return '+JSON.stringify(round)+';}'}));
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/tarot-kingdom-table.html#practice');
 await page.locator('input[name=ktSeats][value="3"]').check();
 await page.locator('#ktStart').click();
 await expect(page.locator('#ktTable')).toBeVisible();
 return page.locator('#ktHand');
}
test('free practice says when to pass even when the optional setting is off', async ({page})=>{
 const hand=await openPractice(page,13), text=page.locator('#ktMessage');
 await expect(page.locator('#ktTurnHints')).not.toBeChecked();
 await expect(text).toHaveText('今は出せる札がない。「パス」で次の人へ。');
 await hand.locator('[data-card="coin-8"]').click();
 await expect(text).toHaveText('8を1枚出すと、相手はその8を使って役を作るか、パスします。');
 await expect(page.locator('#ktPlay')).toBeEnabled();
 await expect(page.locator('#ktPlay')).not.toHaveAttribute('data-invalid','');
 await page.locator('#ktPlay').click();
 await expect(text).toContainText('この8は中央の13より小さい数字です。');
 await expect(page.locator('#ktPlay')).toHaveAttribute('data-invalid','');
 await hand.locator('[data-card="coin-8"]').click();
 await expect(text).not.toContainText('この8は中央');
 await expect(page.locator('#ktPass')).toBeEnabled();
});
test('without tutorial prompts a valid ordinary play in practice is accepted',async({page})=>{
 const hand=await openPractice(page,6);
 await expect(page.locator('#ktTutorialCoach')).toBeHidden();
 await expect(page.locator('#ktMessage')).toContainText('光っている札を選んで');
 await hand.locator('[data-card="wand-9"]').click();
 await expect(page.locator('#ktMessage')).toHaveText('特別な効果はありません。');
 await page.locator('#ktPlay').click();
 await expect(hand.locator('[data-card="wand-9"]')).toHaveCount(0);
 await expect(page.locator('#ktFieldCards [data-card="wand-9"]')).toBeAttached();
});
