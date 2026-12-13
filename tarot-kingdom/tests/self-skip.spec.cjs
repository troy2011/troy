const {test,expect}=require('@playwright/test');
for(const scene of [
    {name:'minor 5 targets local player',actor:3,id:'wand-5',at:1,width:390},
    {name:'Double Grog targets the second seat in English',actor:2,id:'major-5',at:1,width:320,lang:'en'},
    {name:'same effect only skips other players',actor:1,id:'major-5',at:0,width:390},
    {name:'reduced motion keeps the message but mute stays silent',actor:3,id:'wand-5',at:1,width:320,muted:true,reduce:true},
    {name:'joining a game never replays an old skip',actor:3,id:'wand-5',at:0,width:390,already:true},
])test(scene.name,async({page})=>{
    const G=await import('../server/game.mjs'), M=await import('../public/js/kingdomTable/match.js'), R=await import('../public/js/kingdomTable/rules.js');
    const deck=R.buildDeck(), get=id=>deck.find(c=>c.id===id);
    const cards=[['cup-7','sword-9'],['coin-8','wand-4'],['sword-8','coin-4'],['wand-7','sword-3']];
    cards[scene.actor].push(scene.id);
    const hands=cards.map(ids=>ids.map(get));
    const match=M.createMatch({players:4}), round=R.createRound({players:4});
    Object.assign(round,{events:[],turn:scene.actor,dealer:scene.actor,last:scene.actor,phase:'play',
        field:{kind:null,count:0,role:null,plays:[]},players:hands.map(hand=>({hand,grave:[],exiled:[]})),
        deck:deck.filter(c=>!hands.flat().includes(c)),passed:[],direction:1});
    match.round=round;
    const room={code:'SKP234',owner:'viewer',seats:4,status:'playing',turnAt:Date.now(),match,
        members:['viewer','one','two','three'].map(id=>({id,name:id,rating:1000}))};
    let revision=0;
    const play=()=>{
        expect(G.applyAction(room,scene.actor,{type:'play',ids:[scene.id],kind:'normal'}).ok).toBe(true);
        revision++;
    };
    if(scene.already) play();
    await page.addInitScript(({muted})=>{
        localStorage.setItem('troy:kingdom-table:bgm','off');
        if(muted) localStorage.setItem('troy:kingdom-table:sound','off');
        window.skipTrace={rendered:0,decoded:0,starts:[]};
        const bytes=new WeakSet(),decoded=new WeakSet();
        const arrayBuffer=Response.prototype.arrayBuffer;
        Response.prototype.arrayBuffer=async function(){
            const blob=await arrayBuffer.call(this);
            if(this.url.endsWith('/self-skip.ogg')) bytes.add(blob);
            return blob;
        };
        const decode=AudioContext.prototype.decodeAudioData;
        AudioContext.prototype.decodeAudioData=async function(blob){
            const own=bytes.has(blob),buffer=await decode.call(this,blob);
            if(own){decoded.add(buffer);window.skipTrace.decoded++;}
            return buffer;
        };
        const start=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(...args){
            if(decoded.has(this.buffer))window.skipTrace.starts.push({visible:!!document.querySelector('.kt-self-skip')});
            return start.apply(this,args);
        };
        new MutationObserver(records=>{
            for(const rec of records)for(const n of rec.addedNodes){
                if(n.nodeType===1&&n.classList.contains('kt-self-skip'))window.skipTrace.rendered++;
            }
        }).observe(document,{subtree:true,childList:true});
    },scene);
    await page.route('**/api/**',route=>{
        const url=new URL(route.request().url());
        if(url.pathname==='/api/me')return route.fulfill({json:{user:{name:'viewer',rating:1000,games:0},activeRoom:room.code}});
        return route.fulfill({json:G.viewRoom(room,'viewer',revision)});
    });
    if(scene.reduce)await page.emulateMedia({reducedMotion:'reduce'});
    await page.setViewportSize({width:scene.width,height:scene.width===320?568:844});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/tarot-kingdom-table.html?lang='+(scene.lang??'ja')+'&room='+room.code);
    await expect(page.locator('#ktTable')).toBeVisible();
    await page.locator('#ktFelt').click({position:{x:18,y:20}});
    const trace=()=>page.evaluate(()=>window.skipTrace);
    if(!scene.muted) await expect.poll(async()=>(await trace()).decoded).toBeGreaterThan(0);
    if(!scene.already)play();
    await expect(page.locator('#ktFieldCards .kt-field-top [data-card="'+scene.id+'"]')).toBeVisible();
    const cue=page.locator('.kt-self-skip'), seal=cue.locator('.kt-self-skip-seal');
    if(scene.at){
        await expect(seal).toHaveText(scene.lang==='en'?'TURN SKIPPED':'手番スキップ',{timeout:6000});
        await expect(page.locator('#ktSelfSkipNotice')).toHaveText(scene.lang==='en'?'Your turn was skipped':'あなたの手番が飛ばされました');
        if(scene.reduce)await expect(cue).toHaveCSS('animation-name','none');
        const bounds=await seal.boundingBox(), button=await page.locator('#ktPlay').boundingBox();
        expect(bounds.x).toBeGreaterThan(0);
        expect(bounds.x+bounds.width).toBeLessThan(scene.width);
        expect(bounds.y+bounds.height).toBeLessThan(button.y);
        if(process.env.KT_SKIP_SHOTS)await page.screenshot({path:process.env.KT_SKIP_SHOTS+'/kt-self-skip-'+scene.width+'-'+(scene.lang??'ja')+'.png'});
        await expect(cue).toHaveCount(0,{timeout:3000});
    }
    // A new snapshot with the same event history must not replay it.
    revision++;
    await page.waitForTimeout(1500);
    expect((await trace()).rendered).toBe(scene.at);
    // Double Grog already uses its own tankards rather than the personal skip sound.
    expect((await trace()).starts).toEqual(scene.at&&!scene.muted&&scene.id!=='major-5'?[{visible:true}]:[]);
    expect(errors).toEqual([]);
});
