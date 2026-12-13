const { test, expect } = require('@playwright/test');

for (const reducedMotion of ['no-preference','reduce']) test('home and practice transition: '+reducedMotion, async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion});
  await page.addInitScript(()=>{
    window.screenFades=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function (...args) {
      if(this.classList.contains('kt-screen-veil')) window.screenFades.push({
        playing:!document.getElementById('ktTable').hidden,
        duration:args[1].duration,
        pointerEvents:getComputedStyle(this).pointerEvents
      });
      return animate.apply(this,args);
    };
  });
  await page.route('**/api/**',route=>route.fulfill({json:{user:null}}));
  await page.goto('/tarot-kingdom-table.html?seed=3');
  await expect(page.locator('#ktSetup')).toBeVisible();
  await page.locator('[data-tavern-mode=practice]').click();
  await page.locator('#ktStart').click();
  await expect(page.locator('#ktTable')).toBeVisible();
  await page.locator('#ktSettings').click();
  await page.locator('#ktExitCpu').click();
  await page.getByRole('button',{name:'終了して戻る',exact:true}).click();
  await expect(page.locator('#ktSetup')).toBeVisible();
  await expect(page.locator('.kt-screen-veil')).toHaveCount(0);
  expect(await page.evaluate(()=>window.screenFades)).toEqual(reducedMotion==='reduce' ? [] : [
    {playing:false,duration:230,pointerEvents:'none'},
    {playing:true,duration:310,pointerEvents:'none'},
    {playing:false,duration:310,pointerEvents:'none'}
  ]);
});

for(const [width,reducedMotion] of [[320,'no-preference'],[390,'no-preference'],[390,'reduce']]){
 test('shop destinations and return transition at '+width+' '+reducedMotion,async({page})=>{
  await page.setViewportSize({width,height:width===320?568:844});
  await page.emulateMedia({reducedMotion});
  await page.addInitScript(()=>{
    window.shopFades=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(frames,opts){
      if(opts?.id==='kt-destination-fade')window.shopFades.push({id:this.id,duration:opts.duration});
      if(this.classList.contains('kt-screen-veil'))window.shopFades.push({id:'home',duration:opts.duration});
      return animate.call(this,frames,opts);
    };
  });
  await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
  await page.goto('/tarot-kingdom-table.html');
  const shop=page.locator('#ktShopOpen'),hub=page.locator('#ktShopHub');
  await shop.click();
  await expect(hub).toBeVisible();
  const sign=hub.locator('[data-shop-destination="ktCrewRoom"]');
  await sign.click();
  const crew=page.locator('#ktCrewRoom');
  await expect(crew).toBeVisible();
  await crew.locator('[data-shop-back]').click();
  await expect(crew).toBeHidden();
  await expect(sign).toBeFocused();
  await hub.locator('#ktShopHubClose').click();
  await expect(hub).toBeHidden();
  await expect(shop).toBeFocused();
  await expect(page.locator('.kt-screen-veil')).toHaveCount(0);
  expect(await page.evaluate(()=>window.shopFades)).toEqual(reducedMotion==='reduce'?[]:[
    {id:'ktShopHub',duration:245},{id:'ktCrewRoom',duration:245},
    {id:'ktShopHub',duration:245},{id:'home',duration:225}
  ]);
 });
}

test('rulebook navigation is a same-origin transition and back still works',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.addInitScript(()=>{
   addEventListener('pageswap',e=>sessionStorage.setItem('outgoingViewTransition',String(Boolean(e.viewTransition))));
   addEventListener('pagereveal',e=>sessionStorage.setItem('incomingViewTransition',String(Boolean(e.viewTransition))));
 });
 await page.goto('/tarot-kingdom-table.html');
 await page.locator('#ktSetup a[href="tarot-kingdom-table-rules.html"]').click();
 await expect(page).toHaveURL(/tarot-kingdom-table-rules/);
 await expect(page.locator('.nv-rules-head h1')).toBeVisible();
 const support=await page.evaluate(()=> 'ViewTransition' in window && typeof PageRevealEvent==='function');
 if(support)await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('incomingViewTransition'))).toBe('true');
 await page.locator('.nv-rules-back').click();
 await expect(page).toHaveURL(/tarot-kingdom-table\.html$/);
});
