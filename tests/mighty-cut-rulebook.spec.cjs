const { test, expect }=require('@playwright/test');

for (const [lang, text] of [['ja','場を確実に流す'],['en','Clears the table outright']]) {
  test('Major 8 effect is in the '+lang+' rulebook',async({page})=>{
    await page.setViewportSize({width:320,height:650});
    await page.goto('/tarot-kingdom-table-rules.html?lang='+lang+'#majors');
    const ability=page.locator('#majors li').filter({hasText:text});
    await expect(ability).toBeVisible();
    await expect(ability).toContainText(lang==='ja'?'マイティ・カット':'Mighty Cut');
  });
}
