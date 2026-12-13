const { test, expect } = require('@playwright/test');

for(const width of [320,390]) test.describe('field depth '+width,()=>{
    test.use({viewport:{width,height:width===320?568:693},isMobile:true,hasTouch:true,deviceScaleFactor:3});
    test('real five-card play overlaps slightly without hiding any rank or controls',async({page})=>{
        const R=await import('../public/js/kingdomTable/rules.js');
        const keys=['sword-3','cup-4','coin-5','wand-6','sword-7'];
        const self=[...keys,'coin-10'], all=R.buildDeck(), get=id=>all.find(c=>c.id===id);
        const cards=self.map(get), pool=all.filter(c=>!self.includes(c.id));
        expect(R.evaluateRole(keys.map(get))).toBeTruthy();
        const round=R.createRound({players:3});
        Object.assign(round,{
            players:[cards,pool.slice(0,8),pool.slice(8,16)].map(hand=>({hand,grave:[],exiled:[]})),
            deck:pool.slice(16), aside:[], field:{kind:null,count:0,role:null,plays:[]},
            phase:'play', turn:0, last:null, dealer:0, cut:false, lock:null, back:false,
            direction:1, passed:[], drew:false, ceded:0, judgement:false, han:[0,0,0],
            winner:null, openingWin:null, events:[],
        });
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.clock.install({time:new Date('2026-11-24T14:30:00Z')});
        await page.clock.pauseAt(new Date('2026-11-24T14:30:01Z'));
        await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({
            contentType:'application/javascript',
            body:`export * from '/js/kingdomTable/rules.js?field-depth=1'; export function createRound(){ return ${JSON.stringify(round)}; }`,
        }));
        await page.route('**/api/**',route=>route.fulfill({json:{user:null}}));
        await page.goto('/tarot-kingdom-table.html?fast=1');
        await page.locator('[data-tavern-mode=practice]').click();
        await page.locator('input[name=ktSeats][value="3"]').check();
        await page.locator('#ktStart').click();
        const before=await page.evaluate(()=>[document.querySelector('#ktRuleProps').offsetHeight,document.querySelector('#ktActions').getBoundingClientRect().bottom]);
        for(const id of keys) await page.locator('#ktHand [data-card="'+id+'"]').click({position:{x:4,y:13}});
        await expect(page.locator('#ktPlay')).toBeEnabled();
        await page.locator('#ktPlay').click();
        const fan=page.locator('.kt-field-top[data-field-fan]');
        await expect(fan.locator('button.kt-card')).toHaveCount(5);
        await expect(fan.locator('.kt-card-rank svg')).toHaveCount(0);
        const actual=await fan.evaluate(node=>{
            const cards=[...node.querySelectorAll('button.kt-card')];
            const rects=cards.map(c=>c.getBoundingClientRect());
            const hits=cards.map(c=>['.kt-card-value'].every(s=>{
                const r=c.querySelector(s).getBoundingClientRect();
                const dx=r.width*.22,dy=r.height*.22;
                return [[-dx,-dy],[dx,-dy],[0,0],[-dx,dy],[dx,dy]].every(([x,y])=>c.contains(document.elementFromPoint(r.x+r.width/2+x,r.y+r.height/2+y)));
            }));
            return {
                overlaps:rects.slice(1).map((r,i)=>rects[i].right-r.left),
                cardWidth:cards[2].offsetWidth,
                distinct:new Set(cards.map(c=>getComputedStyle(c).rotate)).size,
                hits,
                hand: getComputedStyle(document.querySelector('#ktHand .kt-card')).rotate,
                table:getComputedStyle(document.querySelector('#ktFieldCards')).transform,
                same:[document.querySelector('#ktRuleProps').offsetHeight,document.querySelector('#ktActions').getBoundingClientRect().bottom],
                buttons:[...document.querySelectorAll('#ktActions button:not([hidden])')].every(c=>{const r=c.getBoundingClientRect();return c.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),
                fits:document.scrollingElement.scrollHeight<=visualViewport.height+1
            };
        });
        expect(actual.overlaps.every(n=>n>1 && n<actual.cardWidth*.43)).toBe(true);
        expect(actual.distinct).toBe(5);
        expect(actual.hits).toEqual([true,true,true,true,true]);
        expect(actual.hand).toBe('none');
        expect(actual.table).toMatch(/^matrix3d/);
        expect(actual.same).toEqual(before);
        await expect(page.locator('#ktPass:visible,#ktPlay:visible')).toHaveCount(2);
        await expect(page.locator('#ktActions button[hidden]:enabled')).toHaveCount(0);
        expect(actual.buttons&&actual.fits).toBe(true);
        if(process.env.KT_FIELD_SHOTS){
            await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#ktTable img')].map(im=>im.decode().catch(()=>{})));});
            await page.screenshot({path:process.env.KT_FIELD_SHOTS+'/sites-five-card-table-'+width+'-natural-badges-DPR3.png',animations:'disabled'});
        }
    });
});
