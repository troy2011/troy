const {test,expect}=require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
test('left portrait and card fan mirror vertically together, while the right are undisturbed',async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route('**/api/**',route=>route.fulfill({json:{user:null}}));
    await page.goto('/tarot-kingdom-table.html?kraken-preview=1&seed=42#practice');
    await page.locator('#ktKrakenStart').click();
    const left=page.locator('[data-kraken-arm="left"]');
    await expect(left.locator('.kt-fan-card').first()).toBeVisible();
    const poses=await page.locator('[data-kraken-arm="left"], [data-kraken-arm="right"]').evaluateAll(seats=>Object.fromEntries(seats.map(seat=>{
      const [portrait,grip,fan]=['.kt-seat-portrait:not(.kt-seat-grip)','.kt-seat-grip','.kt-opponent-hand'].map(s=>seat.querySelector(s));
      const matrix=el=>new DOMMatrix(getComputedStyle(el).transform);
      const sign=el=>{const a=matrix(el);return Math.sign(a.a*a.d-a.b*a.c)};
      const card=fan.children[Math.floor(fan.children.length/2)].getBoundingClientRect();
      return [seat.dataset.krakenArm,{portrait:sign(portrait),grip:sign(grip),fan:sign(fan),
        cardAbove:card.top+card.height/2<seat.getBoundingClientRect().top+fan.offsetTop}];
    })));
    expect(poses.left).toEqual({portrait:-1,grip:-1,fan:-1,cardAbove:true});
    expect(poses.right).toEqual({portrait:1,grip:1,fan:1,cardAbove:false});
});
