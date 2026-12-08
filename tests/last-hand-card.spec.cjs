const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
const root=fs.existsSync('public/tabletop-v65')?'public/tabletop-v65':'public';
const read=name=>fs.readFileSync(root+'/js/kingdomTable/'+name,'utf8');
for(const reducedMotion of ['no-preference','reduce']) test('last-card cue: '+reducedMotion,async({page})=>{
    await page.setViewportSize({width:375,height:667});
    await page.emulateMedia({reducedMotion});
    await page.addInitScript(()=>{
        window.cues=0; window.flights=[];
        const animate=Element.prototype.animate;
        Element.prototype.animate=function(frames,options){
            if(this.classList.contains('kt-last-card-guide')) window.flights.push({from:frames[0].transform,to:frames[3].transform,x:parseFloat(this.style.left),y:parseFloat(this.style.top),duration:options.duration,hold:frames.at(-2).offset-frames.at(-3).offset,loop:frames.slice(4,-2).map(frame=>frame.transform)});
            return animate.call(this,frames,options);
        };
    });
    await page.route(/\/kingdomTable\/sfx\.js\?/,r=>r.fulfill({contentType:'text/javascript',body:read('sfx.js').replace(
        'export function play(name, at = 0, ...args) {',
        "export function play(name, at = 0, ...args) { if (name === 'last-card') window.cues++;"
    )}));
    const fixture="\nwindow.lastCardFixture=(seat,count)=>{\n    const deck=Rules.buildDeck();\n    if(!match){\n        $('ktTable').hidden=false; $('ktSetup').hidden=true; $('ktFelt').dataset.seats='4';\n        match=createMatch({players:4}); startPoolRound(match); seenEvents=0; resetDrawFeedback();\n        Object.assign(match.round,{phase:'play',turn:1,events:[],winner:null});\n        match.round.players.forEach((p,i)=>{p.hand=deck.slice(i*2,i*2+2);});\n    }\n    if(seat!==undefined){\n        match.round.players[seat].hand=deck.slice(seat*2,seat*2+count);\n        if(seat===2 && count===1) match.round.field={kind:'normal',count:1,role:null,plays:[{by:3,cards:[deck[12]]}]};\n        match.round.events.push({type:'testFixture'});\n    }\n    render();\n};\n";
    await page.route(/\/kingdomTable\/ui\.js\?/,r=>r.fulfill({contentType:'text/javascript',body:read('ui.js')+fixture}));
    const lastCardDownloads=[];
    page.on('request',req=>{if(req.url().includes('/last-card-flash04'))lastCardDownloads.push(req.url());});
    await page.goto('/tarot-kingdom-table.html');
    await expect.poll(()=>page.evaluate(()=>typeof window.lastCardFixture)).toBe('function');
    await page.evaluate(()=>window.lastCardFixture());
    await page.locator('#ktFelt').click({position:{x:16,y:16}});
    const self=page.locator('#ktHand .is-final-hand-card');
    const other=page.locator('#ktSeatRight .kt-fan-card.is-final-hand-card');
    const cues=()=>page.evaluate(()=>window.cues);
    await expect(self).toHaveCount(0);
    await expect(other).toHaveCount(0);
    for(const [seat,card] of [[1,other],[0,page.locator('#ktHand .kt-card')],[2,page.locator('#ktSeatTop .is-final-hand-card')],[3,page.locator('#ktSeatLeft .is-final-hand-card')]]){
        await page.evaluate(seat=>window.lastCardFixture(seat,1),seat);
        const newest=page.locator(`.kt-last-card-guide[data-seat="${seat}"]`);
        await expect(newest).toBeVisible();
        await expect(newest).toHaveCSS('width','30px');
        await expect(newest).toHaveCSS('pointer-events','none');
        await expect(newest.locator('.kt-last-card-guide-tail')).toHaveCount(reducedMotion==='reduce'?0:1);
        if (reducedMotion==='no-preference') {
            const start=await page.evaluate(()=>window.flights.at(-1));
            const [dx,dy]=start.from.match(/translate\(([-.\d]+)px, ([-.\d]+)px\)/).slice(1).map(Number);
            const fieldCard=page.locator('#ktFieldCards .kt-field-top .kt-card').first();
            if(seat===2) await expect(fieldCard).toBeVisible();
            const field=await (await fieldCard.count()?fieldCard:page.locator('#ktFieldCards')).boundingBox();
            expect(Math.abs(start.x+dx-(field.x+field.width*.5))).toBeLessThan(2);
            expect(Math.abs(start.y+dy-(field.y+field.height*.54))).toBeLessThan(2);
        }
        const edge=await card.boundingBox();
        const destination=await newest.evaluate(n=>({x:parseFloat(n.style.left),y:parseFloat(n.style.top)}));
        expect(Math.abs(destination.x-(edge.x+.76*edge.width))).toBeLessThan(3);
        expect(Math.abs(destination.y-(edge.y+5))).toBeLessThan(3);
        if(seat!==0){
            await expect(card).toBeVisible();
            await expect(card).toHaveCSS('box-shadow',/rgb\(255, 89, 101\)/);
        }else{
            await expect(page.locator('#ktHand .kt-card')).toHaveCount(1);
            await expect(self).toHaveCount(0);
            await expect(page.locator('#ktHand .kt-card')).not.toHaveCSS('box-shadow',/rgb\(255, 89, 101\)/);
        }
        await page.evaluate(seat=>window.lastCardFixture(seat,1),seat);
        await expect(page.locator('[data-kt-feedback="last-card"]')).toHaveCount(0);
    }
    const paths=await page.evaluate(()=>window.flights);
    expect(paths).toHaveLength(reducedMotion==='reduce'?0:4);
    for(const path of paths){
        expect(path.from).not.toBe(path.to);
        expect(path.hold * path.duration).toBeGreaterThan(900);
        const orbit=path.loop.map(transform=>transform.match(/translate\(([-.\d]+)px, ([-.\d]+)px\)/).slice(1).map(value=>Number(value)||0));
        expect(orbit).toHaveLength(8);
        expect(orbit[1]).toEqual([-10,-10]);
        expect(orbit[3]).toEqual([0,-20]);
        expect(orbit[5]).toEqual([10,-10]);
        expect(orbit.at(-1)).toEqual([0,0]);
    }
    await page.evaluate(()=>window.lastCardFixture(1,2));
    await expect(other).toHaveCount(0);
    await expect(page.locator('.kt-last-card-guide[data-seat="1"]')).toHaveCount(0);
    await expect(self).toHaveCount(0);
    expect(await cues()).toBe(0);
    expect(lastCardDownloads).toEqual([]);
});
