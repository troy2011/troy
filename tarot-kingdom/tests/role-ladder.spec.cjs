const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const fixture=String.raw`
window.roleLadderFixture=(kind)=>{
 clearTimeout(timer); timer=0;
 Fx.cancelAll(); cancelRulePropAnimations($('ktRuleProps'));
 const all=Rules.buildDeck(), card=id=>all.find(c=>c.id===id),r=match.round;
 const ids={
  single:['wand-5'],
  full:['wand-6','cup-6','sword-6','coin-9','wand-9'],
  flush:['sword-4','sword-5','sword-6','sword-7','sword-8'],
  opponent:['wand-6','cup-6','sword-6','coin-9','wand-9']
 }[kind]??[];
 const seat=kind==='opponent'?1:ME;
 r.players[seat].hand=[...ids,'cup-4','sword-10','coin-4'].map(card);
 if (kind==='opponent') r.players[ME].hand=['wand-2','wand-3','cup-5','sword-7','coin-8','cup-9','coin-10','coin-12'].map(card);
 Object.assign(r,{phase:'play',turn:seat,dealer:ME,last:2,back:false,lock:null,cut:false,direction:1,passed:[],drew:false,
  field:{kind:null,count:0,role:null,plays:[]}});
 seenEvents=r.events.length;
 if(ids.length && !Rules.play(r,seat,ids,ids.length===5?'role':'normal').ok)throw Error('illegal role ladder test');
 render();
};`;
const path='/tarot-kingdom-table.html';
async function checkNoOverlap(page){
 await expect.poll(()=>page.locator('#ktRoleLadder').evaluate(node=>{
   const a=node.getBoundingClientRect();
   const overlap=(b)=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
   return [...document.querySelectorAll('#ktFieldCards .kt-card,.kt-seat-panel,.kt-opponent-hand img,.kt-field-owner,#ktActions,#ktHand .kt-card,#ktMe,#ktGrave')]
     .filter(n=>!n.closest('[hidden]')).filter(n=>{const b=n.getBoundingClientRect();return b.width&&b.height&&overlap(b);}).map(n=>n.id||n.className);
 })).toEqual([]);
}
const ownReply=String.raw`
window.replyFixture=(mode)=>{
 clearTimeout(timer); timer=0;
 const r=match.round,all=Rules.buildDeck(),card=id=>all.find(c=>c.id===id);
 const full=['wand-6','cup-6','sword-6','coin-9','wand-9'].map(card);
 const hand=(mode==='low'?['wand-3','cup-3','sword-3','coin-4','wand-4']:
   ['wand-11','cup-11','sword-11','coin-11','coin-4','wand-4','cup-12']).map(card);
 const top={by:1,cards:full};
 r.players[ME].hand=hand;
 Object.assign(r,{phase:'play',turn:ME,dealer:ME,last:1,passed:[],drew:false,back:false,lock:null,cut:false,direction:1,
   field:{kind:'role',count:5,role:Rules.evaluateRole(full),plays:[top]}});
 if(mode==='cpu')r.turn=1;
 if(mode==='end'){r.phase='over';r.winner=1;}
 if(mode==='call'||mode==='partial') {
   r.field.plays=[...(mode==='call'?[{by:2,cards:[full[0]]}]:[]),{by:1,cards:full.slice(1),call:true}];
 }
 if(mode==='empty')r.field={kind:null,count:0,role:null,plays:[]};
 if(mode==='single')r.field={kind:'normal',count:1,role:null,plays:[{by:1,cards:[full[0]]}]};
 seenEvents=r.events.length;
 render();
};`;
for(const [width,height,seats,lang] of [[320,568,3,'ja'],[320,568,4,'ja'],[320,568,4,'en'],[390,844,4,'ja'],[390,844,4,'en'],[1024,768,4,'en']])test(`own reply guide ${width} × ${height}, seats ${seats}, ${lang}`,async({page})=>{
 await page.setViewportSize({width,height}); await page.emulateMedia({reducedMotion:'reduce'});
 const short=width===320 && height===568;
 if(short) await require('./helpers/returningPlayer.cjs')(page);
 await page.addInitScript(()=>localStorage.setItem('tarot-kingdom-table:first-voyage-intro','1'));
 await page.route(/\/ui\.js\?v=/,r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('public/js/kingdomTable/ui.js','utf8')+fixture+ownReply}));
 await page.goto(path+'?fast&lang='+lang);
 await page.locator('[data-tavern-mode="practice"]').click();
 await page.locator(`input[name=ktSeats][value="${seats}"]`).check();
 await page.locator('#ktStart').click();
 const rail=page.locator('#ktRoleLadder'), active=rail.locator('[aria-current=true]');
 const set=mode=>page.evaluate(mode=>window.replyFixture(mode),mode);
 await set('full');
 if(short) {
   // The eight rows have no safe slot on this deal. A hidden guide must
   // leave the hand usable and reappear on resize without a new play.
   await expect(rail).toHaveAttribute('data-layout','tight');
   await expect(rail).toHaveCSS('visibility','hidden');
   await expect(rail).toHaveJSProperty('hidden',false);
   await expect(page.locator('#ktPass')).toBeEnabled();
   const card=page.locator('#ktHand [data-card="cup-11"]');
   await card.click(); await expect(card).toHaveAttribute('aria-pressed','true');
   await card.click(); await expect(card).toHaveAttribute('aria-pressed','false');
   await page.setViewportSize({width:390,height:844});
 }
 await expect(rail).toBeVisible();
 await expect(rail).toHaveAttribute('data-language',lang);
 expect(await rail.locator('li').evaluateAll(rows=>rows.map(n=>+n.dataset.rank))).toEqual([8,6,7,5,4,3,2,1]);
 await expect(rail.locator('li')).toHaveText(lang==='ja'
   ? ['ロイヤル','ストフラ','5カード','ワールド','4カード','フルハウス','フラッシュ','ストレート']
   : ['Royal','StrFlush','5Card','World','4Card','FullHouse','Flush','Straight']);
 await expect(active).toHaveAttribute('aria-label',lang==='ja'?'フルハウス':'Full House');
 expect(await rail.locator('[data-playable]').evaluateAll(nodes=>nodes.map(n=>+n.dataset.rank))).toEqual([4,3]);
 await expect(rail.locator('[data-rank="8"]')).toHaveAttribute('data-unavailable','');
 await checkNoOverlap(page);
 const pos=await rail.boundingBox(),player=await page.locator('#ktMe').boundingBox(),cpu=await page.locator('#ktSeatLeft .kt-seat-panel').boundingBox();
 expect(pos.y).toBeGreaterThanOrEqual(cpu.y+cpu.height);
 expect(pos.y+pos.height).toBeLessThanOrEqual(player.y);
 expect(Math.abs(pos.x-player.x)).toBeLessThan(13);
 const cards=()=>page.locator('#ktFieldCards .kt-field-top .kt-card').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return [b.x,b.y,b.width,b.height];}));
 const before=await cards();await rail.evaluate(n=>n.style.display='none');
 expect(await cards()).toEqual(before);await rail.evaluate(n=>n.style.removeProperty('display'));
 await set('low'); await expect(active).toHaveAttribute('data-unavailable','');await expect(rail.locator('[data-playable]')).toHaveCount(0);
 await set('call');await expect(active).toBeVisible();
 if(short) {
   await page.setViewportSize({width,height});
   await expect(rail).toHaveCSS('visibility','hidden');
   await expect(rail).toHaveJSProperty('hidden',false);
   await expect(page.locator('#ktGrave')).toBeVisible();
   await expect(page.locator('#ktPass')).toBeEnabled();
 }
 for(const m of ['cpu','empty','single','partial','end']) {await set(m);await expect(rail).toBeHidden();}
});

for (const reducedMotion of ['no-preference','reduce']) test('portrait glint plays one chime only if the cut-in is shown: '+reducedMotion,async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion});
 await page.addInitScript(()=>{
   localStorage.setItem('troy:kingdom-table:bgm','off');
   const bytes=new WeakSet(),buffers=new WeakSet();
   window.cutinChime={ready:false,hits:[]};
   const raw=Response.prototype.arrayBuffer, decode=AudioContext.prototype.decodeAudioData, start=AudioBufferSourceNode.prototype.start;
   Response.prototype.arrayBuffer=async function(){
     const result=await raw.call(this);
     if(this.url.endsWith('/role-cutin-chime-v2.ogg')) bytes.add(result);
     return result;
   };
   AudioContext.prototype.decodeAudioData=async function(data){
     const decoded=await decode.call(this,data);
     if(bytes.has(data)){buffers.add(decoded);window.cutinChime.ready=true;}
     return decoded;
   };
   AudioBufferSourceNode.prototype.start=function(...args){
     if(buffers.has(this.buffer)){
       const eyes=document.querySelector('.kt-role-cutin-art .kt-role-cutin-eye');
       window.cutinChime.hits.push({inPortrait:!!eyes,at:eyes?.getAnimations()[0]?.currentTime ?? 0});
     }
     return start.apply(this,args);
   };
 });
 await page.route(/\/ui\.js\?v=/,r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('public/js/kingdomTable/ui.js','utf8')+fixture}));
 await page.goto(path+'?lang=ja');
 await page.locator('[data-tavern-mode=practice]').click();
 await page.locator('input[name=ktSeats][value="3"]').check();
 await page.locator('#ktStart').click();
 await page.locator('#ktFelt').click({position:{x:16,y:16}});
 await expect.poll(()=>page.evaluate(()=>window.cutinChime.ready)).toBe(true);
 await page.evaluate(()=>window.roleLadderFixture('opponent'));
 if(reducedMotion==='no-preference') await expect.poll(()=>page.evaluate(()=>window.cutinChime.hits.length)).toBe(1);
 await page.waitForTimeout(1050);
 const hits=await page.evaluate(()=>window.cutinChime.hits);
 if(reducedMotion==='reduce') expect(hits).toEqual([]);
 else {
   expect(hits).toHaveLength(1);
   expect(hits[0].inPortrait).toBe(true);
   expect(hits[0].at).toBeGreaterThan(60);
   expect(hits[0].at).toBeLessThan(300);
 }
});
