const { test, expect } = require('@playwright/test');
for(const [lang, help, practice, label] of [
  ['ja','5枚役と特殊役を数えます。','練習','役ごとの回数'],
  ['en','Counts five-card hands and special hands.','Practice','Counts by hand'],
]) {
  test('record description covers both tabs in '+lang,async({page})=>{
    await page.setViewportSize({width:320,height:650});
    await page.route('**/api/role-records',r=>r.fulfill({json:{counts:{'piece-of-eight':4,'double-broadside':2,'against-the-tide':1}}}));
    await page.goto('/tarot-kingdom-table.html?lang='+lang);
    await page.locator('#ktTavernSettings').click();
    await page.locator('#ktRoleRecordsOpen').click();
    const dialog=page.locator('#ktRoleRecords');
    await expect(dialog.getByText(help,{exact:true})).toBeVisible();
    await expect(dialog.getByRole('table',{name:label})).toBeVisible();
    const name=lang==='ja'?'ピース・オブ・エイト':'Piece of Eight';
    const doubled=lang==='ja'?'ダブルブロードサイド':'Double Broadside';
    await expect(dialog.getByRole('row').filter({hasText:name})).toContainText('4');
    await expect(dialog.getByRole('row').filter({hasText:doubled})).toContainText('2');
    const straight=dialog.locator('summary').getByText(lang==='ja'?'ストレート':'Straight',{exact:true});
    const recipe=dialog.getByText(lang==='ja'?'数字が連続する5枚。AはA・2・3・4・5のときだけ1として使えます。':'Five consecutive ranks. An Ace can be low only in A–2–3–4–5.',{exact:true});
    await expect(recipe).toBeHidden();
    await straight.click();
    await expect(recipe).toBeVisible();
    await straight.press('Enter');
    await expect(recipe).toBeHidden();
    const against=dialog.locator('summary').getByText(lang==='ja'?'アゲインスト・ザ・タイド':'Against the Tide',{exact:true});
    await against.click();
    await expect(dialog.getByText(lang==='ja'?/最初の手札がすべて10以下/:/starting hand contains only cards ranked 10 or lower/)).toBeVisible();
    await expect(dialog).not.toContainText(/八宝連環|総帆展張|両舷斉射|降伏無用/);
    await dialog.getByRole('button',{name:practice,exact:true}).click();
    await expect(against).toHaveCount(0);
    await expect(dialog.getByText(help,{exact:true})).toBeVisible();
    await expect(dialog.getByRole('table',{name:label})).toBeVisible();
  });
}

for(const [lang,names] of [
  ['ja',['フルセイル','ブロードサイド','ダブルブロードサイド','ノー・クォーター','プランダー＆バーン']],
  ['en',['Full Sail','Broadside','Double Broadside','No Quarter','Plunder & Burn']],
]) {
  test('current special hand names in the rulebook '+lang,async({page})=>{
    await page.goto('/tarot-kingdom-table-rules.html?lang='+lang+'#chips');
    const dialog=page.locator('#chips');
    await expect(dialog).toBeVisible();
    for(const title of names) await expect(dialog).toContainText(title);
    await expect(dialog).not.toContainText(/総帆展張|舷側斉射|両舷斉射|降伏無用|略奪焼討/);
  });
}
