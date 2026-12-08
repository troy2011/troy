const {test, expect}=require('@playwright/test');
const fs=require('node:fs');

const fixture=`\nwindow.guideFixtures=(stage)=>{
if(!match){$('ktTable').hidden=false;$('ktSetup').hidden=true;$('ktFelt').dataset.seats='3';match=createMatch({players:3});startPoolRound(match);resetDrawFeedback();}
const r=match.round,deck=Rules.buildDeck(),c=id=>deck.find(c=>c.id===id);
r.players[ME].hand=['sword-6','coin-2','wand-9','cup-12'].map(c);
Object.assign(r,{phase:'play',turn:ME,events:[],winner:null,drew:false,back:false,lock:null,cut:false,passed:[],last:1,field:stage==='draw'?{kind:null,count:0,role:null,plays:[]}:{kind:'normal',count:1,role:null,plays:[{by:1,cards:[c('wand-6')]}]}});
if(stage==='devil'){r.phase='deathSwap';r.effectTriggerCard=c('major-15');r.deathSwap={mode:'devil',seats:[1,ME,2],choices:{}};}
seenEvents=0;selected=new Set(stage==='selected'||stage==='devil'?['sword-6']:[]);render();
};`;

for (const lang of ['ja','en']) test('two actions and bottom guidance stay in place at 320px: '+lang,async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route(/\/kingdomTable\/ui\.js\?/,r=>r.fulfill({contentType:'text/javascript',
        body:fs.readFileSync('public/js/kingdomTable/ui.js','utf8')+fixture}));
    await page.goto('/tarot-kingdom-table.html?fast&lang='+lang);
    await expect.poll(()=>page.evaluate(()=>typeof window.guideFixtures)).toBe('function');
    const seed=stage=>page.evaluate(s=>window.guideFixtures(s),stage);
    const dock=page.locator('#ktActions');
    const play=page.locator('#ktPlay');
    const guide=page.locator('#ktMessage');
    const pass=page.locator('#ktPass');
    const draw=page.locator('#ktDraw');
    const fixed=()=>page.evaluate(()=>['ktHand','ktFieldCards','ktActions','ktPlay']
        .map(id=>JSON.stringify(document.getElementById(id).getBoundingClientRect())));
    const fullyVisible=()=>page.evaluate(()=>{
        const msg=document.querySelector('#ktMessage');
        return msg.scrollHeight<=msg.clientHeight && msg.getBoundingClientRect().bottom<=innerHeight-12
            && document.scrollingElement.scrollHeight===innerHeight && scrollY===0;
    });
    await seed('normal');
    const before=await fixed(), left=await pass.boundingBox();
    const right=await play.boundingBox();
    expect(left.height).toBeGreaterThanOrEqual(58);
    expect(right.width / left.width).toBeCloseTo(57 / 43, 2);
    await expect(pass).toHaveCSS('background-image',/action-gilded-walnut-v1/);
    await expect(play).toHaveCSS('background-image',/action-gilded-red-v1/);
    expect(await page.evaluate(() => ['ktPass','ktPlay'].every(id=>{
        const button=document.getElementById(id),r=button.getBoundingClientRect();
        return [[r.left+8,r.top+8],[r.right-8,r.bottom-8]].every(([x,y])=>document.elementFromPoint(x,y)===button);
    }))).toBe(true);
    expect(right.x-left.x-left.width).toBeGreaterThanOrEqual(8);
    expect((await guide.boundingBox()).y).toBeGreaterThan(right.y+right.height);
    await seed('selected');
    await play.click();
    await expect(guide).toContainText(lang==='ja'?'同じ数字なら':'Same rank:');
    expect(await fixed()).toEqual(before);
    expect(await fullyVisible()).toBe(true);
    await seed('draw');
    await expect(pass).toBeHidden();
    await expect(draw).toHaveText(lang==='ja'?'1枚引く':'Draw 1');
    expect(await draw.boundingBox()).toEqual(left);
    await seed('devil');
    await expect(dock.locator('button:visible')).toHaveCount(2);
    await expect(pass).toHaveText(lang==='ja'?'参加しない':"Don't join");
    await expect(play).toHaveText(lang==='ja'?'この札で参加':'Join with this card');
    expect(await fullyVisible()).toBe(true);
});
