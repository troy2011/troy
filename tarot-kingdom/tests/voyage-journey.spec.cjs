const {test,expect}=require('@playwright/test');
const home='/tarot-kingdom-table.html';
test.use({storageState:{cookies:[],origins:[]},hasTouch:true,isMobile:true});
const actionPage=page=>({
  play:page.locator('#ktPlay'), pass:page.locator('#ktPass'), draw:page.locator('#ktDraw'),
  choices:page.locator('#ktHand .kt-voyage-single-hint:not([aria-disabled=true])'),
  round:page.locator('#ktDialogActions .kt-button-main'),
  practice:page.locator('#ktStart')
});
async function playUntilFinished(page,{realtime=false}={}){
 const {play,pass,draw,choices,round}=actionPage(page);
 const summary='#ktDialog.is-round-result:not([hidden])';
 for(let turn=0;turn<160;turn++){
    if(await page.locator(summary).isVisible()) return;
    if(await round.isVisible()) await round.click(); // e.g. resolve optional recovery
    else if(await choices.count()&&await choices.first().isVisible()){
       await choices.first().tap({position:{x:8,y:16}});
       if(await play.isEnabled()) await play.tap();
       else if(await pass.isEnabled()) await pass.tap();
    }else if(await draw.isEnabled()&&await draw.isVisible()) await draw.tap();
    else if(await pass.isEnabled()&&await pass.isVisible()) await pass.tap();
    if(realtime) await page.waitForTimeout(300);
    else {
       await page.clock.runFor(1000);
       await new Promise(resolve=>setTimeout(resolve,25));
    }
 }
 throw Error('Tutorial did not reach round result without a Continue button');
}
for(const [width,height,track] of [[320,640,'basic'],[390,844,'call'],[390,844,'major']])test(`a fresh mobile visit finishes ${track} and begins practice normally`,async({page})=>{
 test.setTimeout(65000);
 const error=[];page.on('pageerror',e=>error.push(e.message));
 await page.setViewportSize({width,height});
 await page.clock.install();
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 const {play,practice}=actionPage(page);
 if(track==='major'){
    await page.goto('/tarot-kingdom-tutorial.html');
    await page.getByRole('link',{name:'白札を加えて練習'}).tap();
    await expect(page).toHaveURL(/first-sail=major/);
 }else{
    await page.goto(home);
    const entry=page.getByRole('button',{name:'練習',exact:true});
    await expect(entry.locator('.kt-voyage-button-light')).toHaveCount(1);
    await entry.tap();
    await expect(page).toHaveURL(/first-sail=1$/);
 }
 await expect(page.locator('#ktTutorialNext')).toBeHidden();
 if(track==='call'){
    await page.getByRole('button',{name:'4枚のヒント'}).tap();
    for(const id of ['coin-4','wand-9','coin-9','cup-4'])await page.locator('#ktHand [data-card="'+id+'"]').tap({position:{x:7,y:14}});
    await expect(play).toHaveText('コール');
    await play.tap();
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveCount(5);
 }else if(track==='basic'){
    await page.locator('#ktHand [data-card="wand-7"]').tap({position:{x:8,y:16}});
    await expect(play).toHaveClass(/kt-voyage-submit-hint/);
    await play.tap();
    await expect(page.locator('#ktTutorialText')).toHaveText('この8を奪って5枚役を作るか、パス。全員がパスすると中央の札が片づく。');
    const path=await page.locator('.kt-voyage-reading-light').evaluate(mark=>{
       const points=mark.getAnimations().at(0)?.effect.getKeyframes();
       const source=document.querySelector('#ktFieldCards .kt-field-top .kt-card');
       if(!points||!source)return null;
       const a=source.getBoundingClientRect(),first=new DOMMatrix(points[0].transform),last=new DOMMatrix(points.at(-1).transform);
       // Snapshot the destination without its visually translated rectangle.
       const top=mark.offsetParent.getBoundingClientRect().top+mark.offsetTop;
       return {startY:first.m42,lastY:last.m42,length:Math.abs(first.m42),pointer:getComputedStyle(mark).pointerEvents,sourceAbove:a.bottom<top};
    });
    expect(path?.sourceAbove).toBe(true);
    expect(path?.startY).toBeLessThan(-50);
    expect(path?.lastY).toBe(0);
    expect(path?.pointer).toBe('none');
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 await playUntilFinished(page);
 const result=page.getByRole('button',{name:'今度は自分で一局'});
 await expect(result).toBeVisible();
 await expect(result.locator('.kt-voyage-button-light')).toHaveCount(1);
 await result.tap();
 await expect(page).toHaveURL(/#practice$/);
 await expect(practice).toBeVisible();
 await expect(practice.locator('.kt-voyage-button-light')).toHaveCount(1);
 await practice.tap();
 await expect(page.locator('#ktTable')).toBeVisible();
 await expect(page.locator('#ktTutorialHeader')).toBeHidden();
 expect(error).toEqual([]);
});

test('first-entry light does not compete with external-browser guidance',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:navigator.userAgent+' Instagram 412.0'}));
 await page.goto(home);
 await expect(page.getByRole('button',{name:'外部ブラウザで開く'}).locator('.kt-guide-firefly')).toBeVisible();
 await expect(page.locator('[data-tavern-mode=practice] .kt-voyage-button-light')).toHaveCount(0);
});

test('first voyage reaches results with normal animations and an unmodified clock',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto(home);
 await page.getByRole('button',{name:'練習',exact:true}).tap();
 await page.locator('#ktHand [data-card="wand-7"]').tap({position:{x:8,y:16}});
 await page.locator('#ktPlay').tap();
 await expect(page.locator('#ktTutorialText')).toHaveText('この8を奪って5枚役を作るか、パス。全員がパスすると中央の札が片づく。');
 await playUntilFinished(page,{realtime:true});
 await expect(page.getByRole('button',{name:'今度は自分で一局'})).toBeVisible();
});

test('home-add and first practice cues do not animate simultaneously on a phone',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:navigator.userAgent+' Android 14 Chrome/130.0'}));
 await page.goto(home);
 const end=await page.locator('.kt-home-install-firefly').evaluate(el=>{
     const timing=el.getAnimations().at(0).effect.getTiming();return timing.delay+Number(timing.duration);
 });
 const start=await page.locator('[data-tavern-mode=practice] .kt-voyage-button-light').evaluate(el=>el.getAnimations().at(0).effect.getTiming().delay);
 expect(start).toBeGreaterThanOrEqual(end);
});
