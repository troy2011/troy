const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const fixture=String.raw`
window.fieldConditionsFixture=(mode)=>{
 clearTimeout(timer); timer=0;
 Fx.cancelAll(); cancelRulePropAnimations($('ktRuleProps'));
 const cards=Rules.buildDeck(), card=id=>cards.find(c=>c.id===id),r=match.round;
 const ids={eight:['coin-8'],both:['coin-8'],back:['cup-11'],major:['major-8'],
   pair:['wand-8','coin-8'],normal:['wand-7'],finish:['coin-8']}[mode]??[];
 if(mode==='call'){
   const response=['wand-4','cup-5','sword-6','wand-7'];
   r.players[r.turn].hand=[...response,'wand-3'].map(card);
   if(!Rules.play(r,r.turn,response,'call').ok) throw Error('illegal Call');
 } else if(mode==='passAll'){
   for(let i=0;i<r.players.length&&r.field.kind;i++){
     if(!Rules.pass(r,r.turn).ok) throw Error('illegal pass');
   }
 } else {
   r.players.forEach((p,i)=>p.hand=(i===ME?(mode==='finish'?ids:[...ids,'cup-3','cup-10','sword-3']):['wand-4','cup-5','sword-6','wand-7','wand-3']).map(card));
   Object.assign(r,{phase:'play',turn:ME,dealer:ME,last:mode==='both'?1:null,back:mode==='both',lock:null,cut:false,direction:1,passed:[],drew:false,
     field:mode==='both'?{kind:'normal',count:1,plays:[{by:1,cards:[card('coin-13')]}]}:{kind:null,count:0,plays:[]}});
   if(ids.length&&!Rules.play(r,ME,ids,'normal').ok)throw Error('illegal '+mode);
 }
 seenEvents=r.events.length;
 render();
 clearTimeout(timer); timer=0;
};`;
for(const [width,height,seats,lang] of [[320,568,4,'ja'],[390,844,4,'ja'],[390,844,3,'en'],[1024,768,4,'en']]) {
 test(`field conditions stay under the pile: ${width} ${seats} ${lang}`,async({page})=>{
  await page.setViewportSize({width,height});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(/\/ui\.js\?v=/,r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('public/js/kingdomTable/ui.js','utf8')+fixture}));
  await page.goto('/tarot-kingdom-table.html?fast&lang='+lang);
  await page.locator('[data-tavern-mode="practice"]').click();
  await page.locator(`input[name=ktSeats][value="${seats}"]`).check();
  await page.locator('#ktStart').click();
  const label=page.locator('#ktFieldConditions'), current=page.locator('#ktFieldCards .kt-field-top .kt-card');
  const go=mode=>page.evaluate(m=>window.fieldConditionsFixture(m),mode);
  const cut=lang==='ja'?'奪うかパス':'Take it or pass';
  const back=lang==='ja'?'強弱が逆転中':'Card ranks reversed';
  await go('normal');
  await expect(label).toBeHidden();
  for(const [mode,copy] of [['eight',cut],['back',back],['both',cut+' · '+back]]){
    await go(mode);
    await expect(label).toBeVisible();
    await expect(label).toHaveText(copy);
    if(lang==='ja') {
      await expect(label).toHaveCSS('font-size','12px');
      const loaded=await label.evaluate(async n=>(await document.fonts.load('700 12px "Troy Table JP"',n.textContent)).some(font=>font.status==='loaded'));
      expect(loaded).toBe(true);
    } else await expect(label).toHaveCSS('font-size','12px');
    const measured=await label.evaluate(node=>{
      const rect=n=>n.getBoundingClientRect(), a=rect(node);
      const fields=[...document.querySelectorAll('#ktFieldCards .kt-card')].map(rect);
      const overlaps=r=>a.x<r.right&&r.x<a.right&&a.y<r.bottom&&r.y<a.bottom;
      const obstacles=[...document.querySelectorAll('.kt-seat-panel,.kt-opponent-hand img,#ktMe,#ktHand .kt-card,#ktGrave,#ktActions button')].filter(x=>!x.closest('[hidden]'));
      return {gap:a.top-Math.max(...fields.map(r=>r.bottom)),overlaps:obstacles.some(n=>overlaps(rect(n))),inside:a.left>0&&a.right<innerWidth,clickable:getComputedStyle(node).pointerEvents};
    });
    expect(measured.gap).toBeGreaterThanOrEqual(1);
    expect(measured.gap).toBeLessThan(25);
    expect(measured.overlaps).toBe(false);
    expect(measured.inside).toBe(true);
    expect(measured.clickable).toBe('none');
    const cardBefore=await current.first().boundingBox(), controlsBefore=await page.locator('#ktActions').boundingBox();
    await label.evaluate(n=>n.style.display='none');
    expect(await current.first().boundingBox()).toEqual(cardBefore);
    expect(await page.locator('#ktActions').boundingBox()).toEqual(controlsBefore);
    await label.evaluate(n=>n.style.removeProperty('display'));
    if(process.env.TROY_FIELD_CAPTION_SHOT&&width===390&&mode==='both') await page.screenshot({path:`/tmp/troy-field-conditions-${lang}.png`});
  }
  await go('call');
  await expect(current).toHaveCount(5);
  await expect(label).toBeHidden();
  await go('both');
  await go('passAll');
  await expect(current).toHaveCount(0);
  await expect(label).toBeHidden();
  for(const mode of ['pair','major','finish']){
    await go(mode);
    await expect(label).toBeHidden();
  }
 });
}
