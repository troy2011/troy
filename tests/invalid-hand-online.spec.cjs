const {test,expect}=require('@playwright/test');

test('a rejected play shakes only the actor’s backs for another viewer, without replay',async({browser})=>{
    const Rules=await import('../public/js/kingdomTable/rules.js');
    const Match=await import('../public/js/kingdomTable/match.js');
    const Game=await import('../server/game.mjs');
    const deck=Rules.buildDeck();
    const match=Match.createMatch({players:3}); Match.startRound(match);
    Object.assign(match.round,{phase:'play',turn:0,events:[],winner:null,field:{kind:null,count:0,role:null,plays:[]}});
    match.round.players[0].hand=['wand-3','cup-5','sword-6'].map(id=>deck.find(c=>c.id===id));
    const room={code:'SHAKE2',owner:'zero',seats:3,status:'playing',turnAt:Date.now(),match,
        members:['zero','one','two'].map(id=>({id,name:id,rating:1000}))};
    let revision=0;
    const actions=[];
    const launch=async id=>{
        const page=await browser.newPage({viewport:{width:375,height:667}});
        await page.addInitScript(()=>{
            window.shaken=[];
            const animate=Element.prototype.animate;
            Element.prototype.animate=function(frames,options){
                if(frames[1]?.translate==='-5px') window.shaken.push(this.id||this.className);
                return animate.call(this,frames,options);
            };
        });
        await page.route('**/api/**',r=>{
            const url=new URL(r.request().url());
            if(url.pathname==='/api/me')return r.fulfill({json:{user:{name:id,rating:1000,games:0},activeRoom:room.code}});
            if(url.pathname.endsWith('/action')){
                const {action}=r.request().postDataJSON();
                actions.push(action.type);
                const result=Game.applyAction(room,room.members.findIndex(m=>m.id===id),action);
                expect(result.ok).toBe(true);
                if(!result.ignored)revision++;
            }
            return r.fulfill({json:Game.viewRoom(room,id,revision)});
        });
        await page.goto('/tarot-kingdom-table.html?room='+room.code);
        await expect(page.locator('#ktTable')).toBeVisible();
        return page;
    };
    const actor=await launch('zero');
    const watcher=await launch('one');
    const before=JSON.stringify(room.match);
    const deadline=room.turnAt;
    await actor.locator('#ktHand [data-card="wand-3"]').click({position:{x:4,y:12}});
    await actor.locator('#ktHand [data-card="cup-5"]').click({position:{x:4,y:12}});
    await actor.locator('#ktPlay').click();
    await expect.poll(()=>watcher.evaluate(()=>window.shaken)).toEqual(['kt-opponent-hand']);
    expect(await actor.evaluate(()=>window.shaken)).toEqual(['ktHand']);
    expect(actions).toEqual(['invalidPlayCue']);
    expect(JSON.stringify(room.match)).toBe(before);
    expect(room.turnAt).toBe(deadline);
    expect(Game.viewRoom(room,'one',revision).invalidPlayCue).toEqual({by:2,at:expect.any(Number)});
    expect(Game.viewRoom(room,'zero',revision).invalidPlayCue).toBeUndefined();
    await watcher.reload(); await expect(watcher.locator('#ktTable')).toBeVisible();
    expect(await watcher.evaluate(()=>window.shaken)).toEqual([]);
    await watcher.close(); await actor.close();
});
