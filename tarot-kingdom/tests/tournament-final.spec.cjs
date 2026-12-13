const { test, expect } = require('@playwright/test');
for(const lang of ['ja','en']){
 test('simplified rulebook and tutorial are in sync: '+lang,async({page})=>{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('/tarot-kingdom-table-rules.html?lang='+lang+'#chips');
   const chips=page.locator('#chips');
   await expect(chips).toBeVisible();
   const rows=chips.locator('tbody tr');
   await expect(rows).toHaveCount(8);
   for(const [i,value] of [2,2,3,4,5,8,8,12].entries()) await expect(rows.nth(i).locator('td')).toHaveText(value+'Đ');
   await expect(chips).toContainText(lang==='ja'?'ノー・クォーター':'No Quarter');
   await expect(chips).toContainText(lang==='ja'?'勝者の役記録にその局で1回':'The winner records the achievement once for that round.');
   await page.goto('/tarot-kingdom-tutorial.html?lang='+lang);
   await expect(page.locator('a[href*="tarot-kingdom-table-rules"]')).toBeVisible();
   expect(errors).toEqual([]);
 });
}
