const {test,expect}=require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
for (const scene of [
    {label:'normal CPU single 5',width:390,height:844,seats:3,card:'coin-5',actor:0,viewer:2,ids:['ktSeatLeft']},
    {label:'rotated four-seat Double Grog',width:320,height:568,seats:4,card:'major-5',actor:0,viewer:2,ids:['ktSeatLeft','ktMe']},
    {label:'four seats preserve separate PASS and SKIP after reconnect',width:390,height:844,seats:4,card:'coin-5',actor:0,viewer:0,ids:['ktSeatRight'],coexist:true},
    {label:'desktop rotated human double skip',width:1100,height:768,seats:4,card:'major-5',actor:2,viewer:1,ids:['ktSeatTop','ktSeatLeft']}
]) test('A skipped seat keeps its SKIP stamp until a reply: '+scene.label,async({page})=>{
    const R=await import('../public/js/kingdomTable/rules.js'), M=await import('../public/js/kingdomTable/match.js'), G=await import('../server/game.mjs');
    const deck=R.buildDeck(), get=id=>deck.find(c=>c.id===id);
    const match=M.createMatch({players:scene.seats}), r=M.startRound(match);
    const hands=[['wand-7','cup-11'],['sword-7','coin-3'],['cup-10','wand-3'],['cup-7','wand-9']].slice(0,scene.seats);
    hands[scene.actor].push(scene.card);
    const used=new Set(hands.flat());
    Object.assign(r,{players:hands.map(h=>({hand:h.map(get),exiled:[],grave:[]})),phase:'play',
        turn:scene.actor,last:scene.actor,dealer:1,field:{kind:null,count:0,role:null,plays:[]},passed:[],events:[],back:false,lock:null,cut:false,judgement:false,deck:deck.filter(c=>!used.has(c.id)),openingWin:null});
    const mee='user'+scene.viewer;
    const members=hands.map((_,s)=>({id:s===scene.viewer||scene.width===1100?'user'+s:null,name:'席'+s,rating:1150}));
    const room={code:'SKP234',owner:mee,seats:scene.seats,status:'playing',turnAt:Date.now(),match,members};
    let rev=1;
    await page.setViewportSize({width:scene.width,height:scene.height});
    // This scenario tests pass state, not the first-time coaching pause.
    await page.addInitScript(() => localStorage.setItem('tarot-kingdom-table:cpu-card-coach-v1',
        JSON.stringify(['minor-5','major-5','white','white-full'])));
    await page.route('**/api/**',route=>{
        if(new URL(route.request().url()).pathname==='/api/me')return route.fulfill({json:{user:{name:'席'+scene.viewer,rating:1150},activeRoom:room.code}});
        return route.fulfill({json:G.viewRoom(room,mee,rev)});
    });
    await page.goto('/tarot-kingdom-table.html?room='+room.code);
    await expect(page.locator('#ktTable')).toBeVisible();
    expect(G.applyAction(room,scene.actor,{type:'play',ids:[scene.card],kind:'normal'}).ok).toBe(true);rev++;
    const marks=page.locator('[data-seat-cue="skip"]');
    await expect(marks).toHaveCount(scene.ids.length,{timeout:7000});
    for(const id of scene.ids){
        const mark=page.locator('#'+id+' [data-seat-cue="skip"]');
        await expect(mark).toHaveText('SKIP');
        const bounds=await mark.boundingBox();
        expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(scene.width);
        expect(bounds.y).toBeGreaterThanOrEqual(0);expect(bounds.y+bounds.height).toBeLessThanOrEqual(scene.height);
        const fits=await mark.evaluate(el=>{
            const r=el.getBoundingClientRect(),host=el.closest('.kt-seat-panel,.kt-me');
            return [...host.querySelectorAll('.kt-seat-name,.kt-seat-count,.kt-badge-dealer,.kt-han-pool-count,[data-seat-cue="pass"]')].filter(neighbor=>neighbor!==el).every(neighbor=>{
                const b=neighbor.getBoundingClientRect();return r.right<=b.left+.5||r.left>=b.right-.5||r.bottom<=b.top+.5||r.top>=b.bottom-.5;
            });
        });
        expect(fits).toBe(true);
    }
    const passMarks=page.locator('[data-seat-cue="pass"]');
    await expect(passMarks).toHaveCount(0);
    rev++;await page.waitForTimeout(1600);
    await expect(marks).toHaveCount(scene.ids.length);
    if (scene.coexist) {
        expect(G.applyAction(room,r.turn,{type:'pass'}).ok).toBe(true);rev++;
        await expect(passMarks).toHaveText('PASS');
        await expect(marks).toHaveText('SKIP');
        await page.reload();
        await expect(passMarks).toHaveText('PASS');
        await expect(marks).toHaveText('SKIP');
    }
    const replyId=hands[r.turn][0];
    const reply=G.applyAction(room,r.turn,{type:'play',ids:[replyId],kind:'normal'});
    expect(reply.ok,reply.reason).toBe(true);rev++;
    await expect(marks).toHaveCount(0,{timeout:7000});
    await expect(passMarks).toHaveCount(0);
});
