const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawn } = require('node:child_process');

const home = path.resolve(__dirname, '..');
const other = process.argv[2] && path.resolve(process.argv[2]);
if (!other) throw Error('Usage: node scripts/verify-tabletop-parity.cjs <local TROY repository> [capture directory]');
const capture = process.argv[3] && path.resolve(process.argv[3]);
if (capture) fs.mkdirSync(capture, {recursive:true});
const subjects = [
    {id:'sites',root:path.join(home,'public'),port:44341,css:'css/tarot-common-board.css',prefix:''},
    {id:'troy',root:path.join(other,'public'),port:44342,css:'tabletop-v65/css/tarot-common-board.css',prefix:'/tabletop-v65'}
];
const boxOf=(node)=>{
    const b=node.getBoundingClientRect();
    return [b.x,b.y,b.width,b.height].map(n=>Math.round(n*100)/100);
};
const geometries = [
    {width:320,height:568,seats:3,shape:'three'},
    {width:390,height:693,seats:3,shape:'one'},
    {width:390,height:693,seats:4,shape:'five'},
    {width:320,height:568,seats:4,shape:'one'}
];
const samples = {
    board:'#ktTable', toolbar:'.kt-bar', round:'#ktRound', deck:'#ktDeck', settings:'#ktSettings',
    felt:'#ktFelt', left:'#ktSeatLeft .kt-seat-panel', right:'#ktSeatRight .kt-seat-panel',
    head:'#ktSeatTop .kt-seat-panel', live:'.kt-seat-panel[data-turn=current]', next:'.kt-seat-panel[data-turn=next]',
    field:'#ktFieldCards', fieldCards:'#ktFieldCards .kt-field-top > .kt-card',
    pot:'.kt-pot', owner:'#ktFieldOwner', props:'#ktRuleProps .kt-rule-prop',
    self:'#ktMe', grave:'#ktGrave', hand:'#ktHand', handCards:'#ktHand .kt-card',
    actions:'#ktActions', buttons:'#ktActions button'
};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const server=(variant)=>spawn(process.execPath,[path.join(home,'scripts/playwright-static-server.cjs'),'--port',String(variant.port),'--root',variant.root],{stdio:['ignore','ignore','inherit']});
const origin=v=>'http://127.0.0.1:'+v.port;

async function snapshot(key) {
    const R=await import(pathToFileURL(path.join(home,'public/js/kingdomTable/rules.js')).href);
    const all=R.buildDeck(), card=id=>all.find(c=>c.id===id);
    const hand=['cup-4','coin-6','sword-9'].map(card);
    const field=(key.shape==='one'?['coin-8']:key.shape==='three'?['cup-8','coin-8','sword-8']:['sword-3','wand-4','cup-5','wand-6','sword-7']).map(card);
    const duplicate=field.find(c=>hand.some(h=>h.id===c.id));
    if(duplicate) hand[hand.indexOf(duplicate)] = card('coin-10');
    const pool=all.filter(c=>![...field,...hand].some(x=>x.id===c.id));
    const round=R.createRound({players:key.seats});
    const role=key.shape==='five'?R.evaluateRole(field):null;
    if(key.shape==='five')assert.ok(role,'The five-card case must be a legal poker role');
    // A still mock with cut+three cards is intentional; real multiple-eights sweep immediately.
    Object.assign(round,{
        players:[hand,...Array.from({length:key.seats-1},(_,i)=>pool.slice(i*8,i*8+8))].map(hand=>({hand,grave:[],exiled:[]})),
        deck:pool.slice((key.seats-1)*8,(key.seats-1)*8+53),aside:[],
        field:{kind:role?'role':'normal',count:field.length,role,plays:[{by:0,cards:field}]},
        phase:'play',turn:1,last:0,dealer:0,cut:!role,lock:role?null:'coin',back:!role,direction:1,passed:[],
        drew:false,ceded:0,judgement:false,han:[1,0,0,0].slice(0,key.seats),winner:null,openingWin:null,events:[]
    });
    return round;
}

async function examine(browser,key,variant,round) {
    const page=await browser.newPage({viewport:{width:key.width,height:key.height},isMobile:true,hasTouch:true,deviceScaleFactor:3,reducedMotion:'reduce'});
    try {
        await page.clock.install({time:new Date('2026-11-24T15:00:00Z')});
        await page.clock.pauseAt(new Date('2026-11-24T15:00:01Z'));
        await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({
            contentType:'application/javascript',
            body:'export * from '+JSON.stringify(variant.prefix+'/js/kingdomTable/rules.js?parity=1')+
                '; export function createRound(){ return '+JSON.stringify(round)+'; }'
        }));
        await page.route('**/api/**',route=>route.fulfill({json:{user:null}}));
        await page.goto(origin(variant)+'/tarot-kingdom-table.html?fast=1');
        if(variant.id==='sites') await page.locator('[data-tavern-mode=practice]').click();
        else await page.getByRole('button',{name:'CPU\u7df4\u7fd2'}).click();
        await page.locator('input[name=ktSeats][value="'+key.seats+'"]').check();
        await page.locator('#ktStart').click();
        await page.locator('#ktTable').waitFor();
        await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled([...document.images].filter(n=>n.getClientRects().length).map(n=>n.decode()));});
        if(capture) await page.screenshot({path:path.join(capture,variant.id+'-'+key.width+'-'+key.seats+'-'+key.shape+'.png'),animations:'disabled'});
        return await page.evaluate(({selectors,boxBody})=>{
            const box=Function('return '+boxBody)();
            const positions=Object.fromEntries(Object.entries(selectors).map(([name,query])=>[
                name,[...document.querySelectorAll(query)].filter(x=>x.getClientRects().length).map(box)
            ]));
            const hits=[...document.querySelectorAll('#ktSettings,#ktGrave,#ktActions button')].every(x=>{
                const b=x.getBoundingClientRect();
                return x.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
            });
            const cardIds=(q)=>[...document.querySelectorAll(q)].map(x=>x.dataset.card);
            return {positions,hits,scroll:document.scrollingElement.scrollHeight,
                field:cardIds(selectors.fieldCards),hand:cardIds(selectors.handCards),
                grave:document.querySelector('#ktGrave').textContent,deck:document.querySelector('#ktDeck').textContent};
        },{selectors:samples,boxBody:String(boxOf)});
    } finally { await page.close(); }
}

(async()=>{
    {
        const hashes=subjects.map(x=>crypto.createHash('sha256').update(fs.readFileSync(path.join(x.root,x.css))).digest('hex'));
        assert.equal(hashes[0],hashes[1],'Shared board sheets differ byte-for-byte');
    }
    const servers=subjects.map(server);
    let browser;
    try {
        for (const v of subjects) {
            for(let i=0;i<50;i++){try{if((await fetch(origin(v)+'/tarot-kingdom-table.html')).ok) break;}catch{} if(i===49)throw Error('Local server did not start: '+v.id);await wait(100);}
        }
        browser=await chromium.launch();
        for(const key of geometries) {
            const round=await snapshot(key);
            const [sites,troy]=await Promise.all(subjects.map(v=>examine(browser,key,v,round)));
            const counts=['field','hand','grave','deck'];
            for(const name of counts) assert.deepEqual(sites[name],troy[name],name+' fixture differs');
            for(const run of [sites,troy]){
                assert.ok(run.hits,'Some tabletop controls are not hit-testable');
                assert.equal(run.scroll,key.height,'The tabletop has vertical scrolling');
            }
            const delta=Object.keys(samples).flatMap(name=>{
                const a=sites.positions[name], b=troy.positions[name];
                if(a.length!==b.length || a.some((box,i)=>box.some((x,j)=>Math.abs(x-b[i][j])>.5))) return [{name,sites:a,troy:b}];
                return [];
            });
            console.log(JSON.stringify({key,diff:delta}));
            assert.deepEqual(delta,[],'At least one shared box differs by over 0.5 CSS px');
        }
    } finally {
        if(browser)await browser.close();
        for(const p of servers)p.kill();
    }
})().catch(err=>{console.error(err);process.exitCode=1;});
