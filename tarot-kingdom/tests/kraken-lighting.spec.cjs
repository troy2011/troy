const {test,expect}=require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
for(const [name,mode,roll] of [['a movement gently dims just the lantern area','boss',0],['a movement can miss','boss',.9],['normal opponents never roll for Kraken flashes','normal',0]]) {
 test(name,async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
  await page.addInitScript(() => {
    localStorage.setItem('troy:kingdom-table:bgm','off');
    localStorage.setItem('troy:kingdom-table:sound','off');
    window.kLightRolls=0;
    window.kLightFlashes=0;
    document.addEventListener('DOMContentLoaded',()=>{
      const app=document.querySelector('#ktApp');
      new MutationObserver(()=>{if(app.classList.contains('is-kraken-flickering'))window.kLightFlashes++;})
        .observe(app,{attributes:true,attributeFilter:['class']});
    });
  });
  await page.route(/\/js\/kingdomTable\/krakenLighting\.js\?v=/,route=>route.fulfill({contentType:'text/javascript',body:`
      export * from '/js/kingdomTable/krakenLighting.js';
      import {createKrakenLighting as real} from '/js/kingdomTable/krakenLighting.js';
      export function createKrakenLighting(opts){return real({...opts,random:()=>{window.kLightRolls++;return ${roll};}});}
  `}));
  await page.route(/\/js\/kingdomTable\/roundPool\.js\?v=/,route=>route.fulfill({contentType:'text/javascript',body:`
      export * from '/js/kingdomTable/roundPool.js';
      import {startPoolRound as real} from '/js/kingdomTable/roundPool.js';
      import {buildDeck} from '/js/kingdomTable/rules.js';
      export function startPoolRound(match){
        const r=real(match), deck=buildDeck(), ids=[['wand-10','cup-7'],['wand-3','wand-4'],['cup-2','cup-6'],['wand-7','wand-9']];
        r.players.forEach((p,i)=>{p.hand=ids[i].map(id=>deck.find(c=>c.id===id));});
        Object.assign(r,{phase:'play',winner:null,openingWin:null,turn:1,drew:true,back:false,direction:1,passed:[],field:{kind:null,count:0,role:null,plays:[]},deck:deck.filter(c=>!ids.flat().includes(c.id)),events:[{type:'deal'}]});
        return r;
      }
  `}));
  await page.goto('/tarot-kingdom-table.html?kraken-preview=1&seed=42#practice');
  await page.locator(mode==='boss'?'#ktKrakenStart':'#ktStart').click();
  const darkness=page.locator('#ktKrakenDarkness'),app=page.locator('#ktApp');
  if(mode==='boss'){
    await expect(page.locator('.is-kraken-revealing')).toHaveCount(1);
    expect(await page.evaluate(()=>window.kLightRolls)).toBe(0);
    await expect(darkness).toHaveCSS('animation-name','kt-kraken-entry-darkness');
  }
  if(mode==='boss'&&roll===0){
    await expect(app).toHaveClass(/is-kraken-flickering/);
    await expect(darkness).toHaveCSS('opacity','0');
    await expect(darkness).toHaveCSS('animation-name','none');
    const state=await app.evaluate(el=>{
      const anim=document.getAnimations().find(a=>a.animationName==='kt-kraken-lantern-dip');
      anim.pause();
      return [0,150,319,500,750].map(ms=>{
        anim.currentTime=ms;
        return Number(getComputedStyle(el,'::before').opacity);
      });
    });
    expect(state[0]).toBe(0);
    expect(state[1]).toBeLessThan(state[2]);
    expect(state[2]).toBeCloseTo(.24,2);
    expect(state[3]).toBeLessThan(state[2]);
    expect(state[4]).toBeLessThan(.01);
    await expect(app).not.toHaveClass(/is-kraken-flickering/);
    await expect(darkness).toHaveCSS("opacity","0");
  } else {
    await expect(page.locator('.kt-field-top .kt-card').first()).toBeVisible({timeout:9000});
    expect(await page.evaluate(()=>window.kLightFlashes)).toBe(0);
    if(mode==='normal') expect(await page.evaluate(()=>window.kLightRolls)).toBe(0);
    else await expect.poll(()=>page.evaluate(()=>window.kLightRolls)).toBeGreaterThan(0);
  }
 });
}
