const {test,expect}=require('@playwright/test');
test.use({storageState:{cookies:[],origins:[]},viewport:{width:390,height:844}});
for(const first of ['pass','cup-4','wand-7']) test('first tutorial allows '+first+' and explains the first effect while the round keeps moving',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html');
 await page.locator('[data-tavern-mode=practice]').click();
 await expect(page).toHaveURL(/first-sail=1$/);
 const hand=page.locator('#ktHand');
 await expect(hand.locator('.is-ready')).toHaveCount(7);
 await expect(page.locator('#ktDeck')).toHaveText('31');
 if(first==='pass')await page.locator('#ktPass').click();
 else {
  await hand.locator('[data-card="'+first+'"]').click({position:{x:8,y:16}});
  await page.locator('#ktPlay').click();
 }
 const next=page.getByRole('button',{name:'続ける',exact:true});
 await expect(next).toHaveCount(0);
 await expect(page.locator('#ktTutorialNext')).toBeHidden();
 await expect(page.locator('#ktTutorialText')).toContainText(/手番|番が飛ぶ|番が飛んだ|この8を奪って5枚役を作るか、パス。全員がパスすると中央の札が片づく。/);
 await expect.poll(()=>hand.evaluate(e=>e.inert)).toBe(false);
 await expect.poll(()=>page.locator('#ktActions').evaluate(e=>e.inert)).toBe(false);
 await expect(page.locator('#ktPass')).toBeEnabled();
 await page.locator('#ktTutorialExit').click();
 await expect(page).toHaveURL(/#practice$/);
 await expect(page.locator('#ktStart')).toBeVisible();
 await page.goto('/tarot-kingdom-table.html');
 await page.locator('[data-tavern-mode=practice]').click();
 await expect(page).toHaveURL(/#practice$/);
});

test('Major Arcana tutorial is an optional separate real round',async({page})=>{
 await page.goto('/tarot-kingdom-tutorial.html?lang=en');
 await page.getByRole('link',{name:'Play with Major Arcana'}).click();
 await expect(page).toHaveURL(/first-sail=major&lang=en$/);
 await expect(page.locator('#ktHand [data-card="major-14"]')).toBeVisible();
 await expect(page.locator('#ktDeck')).toHaveText('53');
});

test('small-screen onboarding explains Eight Cut without asking for an unavailable Call', async ({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html');
 await page.locator('[data-tavern-mode=practice]').click();
 await expect(page.locator('#ktTutorialText')).toContainText('✓は1枚で出せる');
 const caption=page.locator('#ktTutorialProgress');
 const restart=page.locator('#ktTutorialRestart');
 const captionBox=await caption.boundingBox(), restartBox=await restart.boundingBox();
 expect(captionBox.x+captionBox.width).toBeLessThanOrEqual(restartBox.x);
 expect(await caption.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 await page.locator('#ktHand [data-card="wand-7"]').click();
 await page.locator('#ktPlay').click();
 await expect(page.locator('#ktTutorialText')).toHaveText('この8を奪って5枚役を作るか、パス。全員がパスすると中央の札が片づく。');
 await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card',/-8$/);
 await expect(page.locator('#ktTutorialText')).not.toContainText('コール');
 await expect(page.locator('#ktTutorialNext')).toBeHidden();
 await expect(page.locator('#ktPass')).toBeEnabled();
});

test('the first screen recommends practice and marks only legal single-card replies', async ({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html');
 const practice=page.locator('[data-tavern-mode=practice]');
 await expect(practice.locator('.kt-practice-beginner-mark')).toBeVisible();
 await expect(practice).toHaveAccessibleName('練習');
 await expect(practice.getByText('はじめてならここ')).toHaveCount(0);
 await practice.click();
 const hand=page.locator('#ktHand');
 await expect(hand.locator('.kt-voyage-single-hint')).toHaveCount(7);
 await expect(hand.locator('[data-card="coin-4"]')).not.toHaveClass(/kt-voyage-single-hint/);
 await expect(hand.locator('[data-card="cup-4"]')).toHaveAccessibleName(/1枚で出せる/);
 await hand.locator('[data-card="cup-4"]').click();
 await page.locator('#ktPlay').click();
 await expect(page.locator('#ktTutorialText')).toContainText('番が飛んだ');
 await expect(page.locator('#ktTutorialNext')).toBeHidden();
 await hand.locator('[data-card="wand-7"]').click();
 await expect(page.locator('#ktPlay')).not.toHaveClass(/kt-voyage-submit-hint/);
});

test('the first-play Call explains exactly which cards are combined when legal', async ({page})=>{
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html?first-sail=1');
 for(const id of ['wand-10','cup-10','sword-10','cup-4']) await page.locator('#ktHand [data-card="'+id+'"]').click();
 await expect(page.locator('#ktPlay')).toHaveText('コール');
 await expect(page.locator('#ktMessage')).toHaveText('5枚の組み合わせで出すと、札ごとの効果は発動しません。');
 await expect(page.locator('#ktPlay')).toBeEnabled();
});

test('optional Call guidance highlights possible choices but never picks one for you', async ({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html?first-sail=1');
 const hand=page.locator('#ktHand'), picked=hand.locator('.is-selected');
 const help=page.getByRole('button',{name:'4枚のヒント'});
 const play=page.locator('#ktPlay');
 await expect(help).toBeVisible();
 await help.click();
 await expect(picked).toHaveCount(0);
 await expect(play).toBeDisabled();
 await expect(page.locator('#ktFieldCards [data-card="wand-4"]')).toHaveClass(/kt-voyage-effect/);
 await expect(page.locator('#ktTutorialText')).toContainText('あと4枚');
 await expect(hand.locator('[data-card="coin-4"]')).toHaveClass(/kt-voyage-call-hint/);
 await expect(hand.locator('[data-card="wand-7"]')).not.toHaveClass(/kt-voyage-call-hint/);
 for(const id of ['coin-4','wand-9','coin-9','cup-4']) {
  const card=hand.locator('[data-card="'+id+'"]');
  await expect(card).toHaveClass(/kt-voyage-call-hint/);
  await card.click();
 }
 await expect(picked).toHaveCount(4);
 await expect(page.locator('#ktTutorialText')).toHaveText('中央の札を奪って5枚役。「コール」を押そう。');
 await expect(play).toHaveText('コール');
 await play.click();
 const combined=page.locator('#ktFieldCards .kt-field-top');
 await expect(combined.locator('.kt-card')).toHaveCount(5);
 await expect(combined.locator('[data-card="wand-4"]')).toBeAttached();
 await expect(hand.locator('.kt-voyage-call-hint')).toHaveCount(0);
});

test('practice beginner mark is not shown again after clicking or finishing a legacy tutorial',async({page})=>{
 await page.route('**/api/**',route=>route.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html');
 const practice=page.locator('[data-tavern-mode=practice]');
 const mark=practice.locator('.kt-practice-beginner-mark');
 await expect(mark).toBeVisible();
 await practice.click();
 await expect(page).toHaveURL(/first-sail=1$/);
 await page.goto('/tarot-kingdom-table.html');
 await expect(mark).toBeHidden();
 await expect(practice).toHaveAccessibleName('練習');
 await practice.click();
 await expect(page).toHaveURL(/#practice$/);
 await page.evaluate(()=>{
  localStorage.removeItem('tarot-kingdom-table:first-voyage-intro');
  localStorage.setItem('tarot-kingdom-tutorial:done','["basics"]');
 });
 await page.goto('/tarot-kingdom-table.html');
 await expect(mark).toBeHidden();
});

test('only a legal first submission points to Play; passing does not spend the cue',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.goto('/tarot-kingdom-table.html?first-sail=1');
 const hand=page.locator('#ktHand'), play=page.locator('#ktPlay'), pass=page.locator('#ktPass');
 const copy=page.locator('#ktTutorialText');
 await expect(play).not.toHaveClass(/kt-voyage-submit-hint/);
 const illegal=hand.locator('[data-card="coin-4"]'), legal=hand.locator('[data-card="cup-4"]');
 await illegal.click();
 // Rejected submissions explain the invalid move without consuming the cue or turn.
 await expect(play).toBeEnabled();
 await expect(play).not.toHaveClass(/kt-voyage-submit-hint/);
 await play.click();
 await expect(play).toHaveAttribute('data-invalid','');
 await expect(illegal).toHaveClass(/is-selected/);
 await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveAttribute('data-card','wand-4');
 await expect(pass).toBeEnabled();
 await expect(play).not.toHaveClass(/kt-voyage-submit-hint/);
 await illegal.click();
 await legal.click();
 await expect(play).toBeEnabled();
 await expect(play).toHaveClass(/kt-voyage-submit-hint/);
 await expect(copy).toContainText('「出す」を押そう');
 await legal.click();
 await expect(play).not.toHaveClass(/kt-voyage-submit-hint/);
 await pass.click();
 await expect(copy).toContainText(/番が飛ぶ|番が飛んだ|手番|この8を奪って5枚役を作るか、パス。全員がパスすると中央の札が片づく。/);
 await expect(pass).toBeEnabled();
 const ready=hand.locator('.kt-voyage-single-hint').first();
 await ready.click({position:{x:8,y:16}});
 await expect(play).toHaveClass(/kt-voyage-submit-hint/);
 await play.click();
 await expect(play).not.toHaveClass(/kt-voyage-submit-hint/);
});

for (const motion of ['no-preference','reduce']) test('new guidance draws attention locally without a tap ('+motion+')',async({page},info)=>{
 await page.setViewportSize({width:320,height:740});
 await page.emulateMedia({reducedMotion:motion});
 await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
 await page.addInitScript(()=>{
  const animate=Element.prototype.animate;
  window.readingCues=[];
  Element.prototype.animate=function(...args){
   if(this.matches('.kt-voyage-reading-light')) window.readingCues.push(document.querySelector('#ktTutorialText').textContent);
   return animate.apply(this,args);
  };
 });
 await page.goto('/tarot-kingdom-table.html?first-sail=1');
 const panel=page.locator('#ktTutorialCoach'), line=page.locator('#ktTutorialText'), mark=panel.locator('.kt-voyage-reading-light');
 const motions=()=>page.evaluate(()=>window.readingCues.length), cueCount=n=>motion==='reduce'?0:n;
 await expect(line).toContainText('先に手札をなくせば勝ち');
 await expect(mark).toBeVisible();
 expect(await motions()).toBe(cueCount(1));
 const card=page.locator('#ktHand [data-card="wand-7"]'), play=page.locator('#ktPlay');
 await card.click();
 await expect(line).toContainText('「出す」を押そう');
 expect(await motions()).toBe(cueCount(2));
 await card.click();
 await card.click();
 await expect(line).toContainText('「出す」を押そう');
 expect(await motions()).toBe(cueCount(2));  // Re-reading the same cue is quiet.
 await play.click();
 await expect(line).toHaveText('この8を奪って5枚役を作るか、パス。全員がパスすると中央の札が片づく。');
 expect(await motions()).toBe(cueCount(3));
 if(motion==='no-preference' && process.env.KT_FIREFLY_CAPTURE) {
    await mark.evaluate(e=>e.getAnimations().forEach(a=>{a.pause(); a.currentTime=690;}));
    await page.screenshot({path:'/tmp/troy-tutorial-firefly-320.png',animations:'allow'});
 }

 expect(await line.evaluate(e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight+1)).toBe(true);
 await expect(line).not.toBeFocused();
 await expect(page.locator('#ktPass')).toBeEnabled();
 await expect(page.locator('#ktTutorialNext')).toBeHidden();
 const before=await panel.boundingBox();
 // Skip only the decorative animation: neither space nor hit-testing may change.
 await mark.evaluate(e=>e.getAnimations().forEach(a=>a.finish()));
 const after=await panel.boundingBox();
 expect(after).toEqual(before);
 expect(await mark.evaluate(e=>getComputedStyle(e).pointerEvents)).toBe('none');
 if(motion==='no-preference') await page.screenshot({path:info.outputPath('voyage-reading-guide-320.png'),animations:'allow'});
});
