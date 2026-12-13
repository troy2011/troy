const {test, expect}=require('@playwright/test');
test('rated Kraken entrance plays again with passive opening effects, not on same-room reload',async({page})=>{
    const R=await import('../public/js/kingdomTable/rules.js');
    const M=await import('../public/js/kingdomTable/match.js');
    const G=await import('../server/game.mjs');
    const H=await import('./helpers/openingHands.mjs');
    let active=null;
    const room=(code, first)=>{
        const m=M.createMatch({players:3});m.kraken=true;m.krakenRated=true;
        const hands=H.handsFor(3);
        const spare=R.buildDeck().find(c=>!hands.flat().includes(c.id)&&c.id!==first&&c.id==='coin-6');
        for(const hand of hands) if(hand.includes(first)) hand[hand.indexOf(first)]=spare.id;
        M.startRound(m,H.deckForHands(hands,0,first));
        return {code,owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match:m,kraken:true,krakenRated:true,
            members:[{id:'viewer',name:'Viewer',rating:1400},{id:null,name:'左腕',rating:1400},{id:null,name:'右腕',rating:1400}]};
    };
    await page.setViewportSize({width:390,height:844});
    await page.route('**/api/**',r=>{
        const p=new URL(r.request().url()).pathname;
        if(p==='/api/me')return r.fulfill({json:{user:{name:'Viewer',rating:1400,games:20},activeRoom:active.code}});
        return r.fulfill({json:G.viewRoom(active,'viewer',1)});
    });
    const reveal=page.locator('#ktTable.is-kraken-revealing');
    for(const [code,first,marker] of [['121234','cup-7',null],['221234','major-20','back'],['321234','major-8','clear'],['421234','wand-8','cut']]){
        active=room(code,first);
        if(marker) expect(active.match.round.events.some(e=>e.type===marker)).toBe(true);
        await page.goto('/tarot-kingdom-table.html?room='+code);
        await expect(reveal).toBeVisible();
        await expect(page.locator('#ktHand')).toBeHidden();
        await expect(page.locator('#ktFieldCards')).toBeHidden();
        await page.reload();
        await expect(page.locator('#ktKrakenTitle')).toBeVisible();
        await expect(reveal).toHaveCount(0);
    }
});
