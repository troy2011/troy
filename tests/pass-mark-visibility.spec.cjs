const { test, expect } = require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:["--no-sandbox"]}});
const path = require('node:path');

for (const [width, height, lang] of [[320,568,'ja'], [390,844,'ja'], [1100,768,'en']]) {
  test(`persistent player and CPU pass marks are legible after passing (${width}, ${lang})`, async ({ page }) => {
    const rules = await import('../public/js/kingdomTable/rules.js');
    const matchModule = await import('../public/js/kingdomTable/match.js');
    const game = await import('../server/game.mjs');
    const deck = rules.buildDeck(), byId = new Map(deck.map(c => [c.id,c]));
    const match = matchModule.createMatch({players:4}), round = matchModule.startRound(match);
    const hands = [['cup-6','wand-9'],['coin-10','wand-7'],['cup-12','sword-9'],['sword-10','sword-12']].map(ids=>ids.map(id=>byId.get(id)));
    const first = byId.get('coin-3');
    Object.assign(round, {
      players:hands.map(hand=>({hand,grave:[],exiled:[]})), deck:deck.filter(c=>c!==first&&!hands.flat().includes(c)), aside:[],
      field:{kind:'normal', count:1, role:null, plays:[{by:3,cards:[first]}]}, turn:0, dealer:1, passed:[1], last:3,
      phase:'play', events:[], openingWin:null, drew:false, han:[0,12,0,0]
    });
    match.hanPool={current:[0,120,0,0],carry:[0,0,0,0]};
    const room={code:'BDB222', owner:'viewer', seats:4, status:'playing', turnAt:Date.now(), match, members:[
      {id:'viewer',name:'テスト船長',rating:1100},{id:null,name:'ミナ',rating:1150},
      {id:'p2',name:'B',rating:1100},{id:'p3',name:'C',rating:1100}
    ]};
    let rev=1;
    await page.setViewportSize({width,height});
    await page.route('**/api/**', async route=>{
      const p=new URL(route.request().url()).pathname;
      if(p==='/api/me') return route.fulfill({json:{user:{name:'テスト船長',rating:1100},activeRoom:room.code}});
      if(p.endsWith('/action')){
        expect(game.applyAction(room,0,route.request().postDataJSON().action).ok).toBe(true); rev++;
      }
      return route.fulfill({json:game.viewRoom(room,'viewer',rev)});
    });
    await page.goto('/tarot-kingdom-table.html?room=BDB222&lang='+lang);
    const cpu=page.locator('#ktSeatRight .kt-pass-stamp'), player=page.locator('#ktMe .kt-pass-stamp');
    await expect(cpu).toBeVisible(); await expect(player).toHaveCount(0);
    await page.locator('#ktPass').click(); await expect(player).toBeVisible();
    await expect(page.locator('.kt-fx-bubble.is-pass, .kt-badge-pass')).toHaveCount(0);
    await page.waitForTimeout(1050);
    await expect(page.locator('.kt-pass-stamp')).toHaveCount(2);
    for(const mark of [cpu,player]){
      await expect(mark).toHaveText('PASS');
      const style=await mark.evaluate(e=>{
        const s=getComputedStyle(e), b=e.getBoundingClientRect();
        return {font:parseFloat(s.fontSize),stroke:parseFloat(s.webkitTextStrokeWidth),paint:s.paintOrder,
          background:s.backgroundColor, boxShadow:s.boxShadow, border:s.borderTopWidth,
          x:b.x, right:b.right, y:b.y, bottom:b.bottom};
      });
      expect(style.font).toBeGreaterThanOrEqual(15); expect(style.stroke).toBeGreaterThanOrEqual(2);
      expect(style.paint).toContain('stroke'); expect(style.border).toBe('0px');
      expect(style.background).toBe('rgba(0, 0, 0, 0)'); expect(style.boxShadow).toBe('none');
      expect(style.x).toBeGreaterThanOrEqual(0); expect(style.right).toBeLessThanOrEqual(width);
      expect(style.y).toBeGreaterThanOrEqual(0); expect(style.bottom).toBeLessThanOrEqual(height);
    }
    const noOverlap=await cpu.evaluate(e=>{
      const b=e.getBoundingClientRect(), panel=e.closest('.kt-seat-panel');
      return ['.kt-han-pool-count','.kt-han-pool-icons','.kt-badge-dealer','.kt-seat-name','.kt-seat-count'].every(sel=>{
        const d=panel.querySelector(sel).getBoundingClientRect();
        return b.right<=d.left+.5 || b.left>=d.right-.5 || b.bottom<=d.top+.5 || b.top>=d.bottom-.5;
      });
    });
    expect(noOverlap).toBe(true);
    const avoidsSuitGuide = await player.evaluate(e=>{
      const a=e.getBoundingClientRect(), b=document.querySelector('.kt-suit-guide').getBoundingClientRect();
      return a.right<=b.left || a.left>=b.right || a.bottom<=b.top || a.top>=b.bottom;
    });
    expect(avoidsSuitGuide).toBe(true);
    if(process.env.KT_PASS_MARK_SHOTS) await page.screenshot({path:path.join(process.env.KT_PASS_MARK_SHOTS,`pass-mark-${width}-${lang}.png`)});
    expect(round.turn).toBe(2);
    expect(game.applyAction(room,2,{type:'pass'}).ok).toBe(true); rev++;
    await expect(page.locator('#ktTable')).toBeVisible();
    await expect(page.locator('.kt-pass-stamp')).toHaveCount(0);
  });
}
