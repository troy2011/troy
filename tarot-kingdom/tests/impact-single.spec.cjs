const {test,expect}=require('@playwright/test'), fs=require('node:fs'),path=require('node:path');
for (const [name,count,motion,missing] of [['single moving',1,'no-preference',false],['single reduced',1,'reduce',false],['pair unchanged',2,'no-preference',false],['single unavailable',1,'no-preference',true]]) test(name,async({page})=>{
 const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),G=await import('../server/game.mjs');
 const deck=R.buildDeck(),get=(s,n)=>deck.find(c=>!c.major&&c.suit===s&&c.num===n);
 const match=M.createMatch({players:3});M.startRound(match);
 const round=R.createRound({players:3}), hand=['sword','wand'].slice(0,count).map(s=>get(s,5)),opp=[get('cup',9),get('coin',11)];
 Object.assign(round,{players:[hand,[opp[0]],[opp[1]]].map(hand=>({hand,grave:[],exiled:[]})),deck:deck.filter(c=>![...hand,...opp].includes(c)),aside:[],field:{kind:null,count:0,role:null,plays:[]},back:false,lock:null,direction:1,cut:false,passed:[],trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,last:0,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
 match.round=round;const room={code:'SNG234',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:['viewer','two','three'].map(id=>({id,name:id,rating:1000}))};let revision=0;
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
   window.hitLog={loaded:[],records:[],synth:[]};
   const original=Response.prototype.arrayBuffer,data=new WeakMap(),keys=new WeakMap();
   Response.prototype.arrayBuffer=async function(){const buffer=await original.call(this);const m=this.url.match(/(role-foley-v1|impacts-v1)\/([\w-]+)\.mp3/);if(m)data.set(buffer,m[1]==='impacts-v1'?'impact-'+m[2]:m[2]);return buffer;};
   const decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
   AudioContext.prototype.decodeAudioData=async function(buffer){const audio=await decode.call(this,buffer),key=data.get(buffer);if(key){keys.set(audio,key);window.hitLog.loaded.push(key);}return audio;};
   AudioBufferSourceNode.prototype.start=function(at=0,...args){const id=keys.get(this.buffer);if(id)window.hitLog.records.push({id,at});return start.call(this,at,...args);};
 });
 const src=fs.readFileSync(path.join(__dirname,'../public/js/kingdomTable/sfxReal.js'),'utf8')
 .replace('export function play(name, at = 0, ...args) {',"export function play(name, at = 0, ...args) { window.hitLog.synth.push({name,at});")
 .replace('export function playFinishCoins(at) {',"export function playFinishCoins(at) { window.hitLog.synth.push({name:'coins-only',at});");
 await page.route(/\/kingdomTable\/sfxReal\.js\?v=/,r=>r.fulfill({contentType:'text/javascript',body:src}));
 if(missing)await page.route('**/impacts-v1/single.mp3',r=>r.fulfill({status:404}));
 await page.route('**/api/**',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname==='/api/me') return r.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
  if(u.pathname.endsWith('/action')){const a=r.request().postDataJSON().action;expect(G.applyAction(room,0,a).ok).toBe(true);revision++;}
  return r.fulfill({json:G.viewRoom(room,'viewer',revision)});
 });
 await page.emulateMedia({reducedMotion:motion});
 await page.goto('/tarot-kingdom-table.html?room=SNG234');
 await expect(page.locator('#ktTable')).toBeVisible();
 await page.locator('#ktHand [data-card="'+hand[0].id+'"]').click();
 await expect.poll(()=>page.evaluate(()=>window.hitLog.loaded.length)).toBe(missing?9:10);
 for(const c of hand.slice(1))await page.locator('#ktHand [data-card="'+c.id+'"]').click();
 await page.locator('#ktPlay').click();
 await expect(page.locator('#ktDialog')).toBeVisible({timeout:12000});
 const log=await page.evaluate(()=>window.hitLog);
 const accents=log.records.filter(x=>x.id.startsWith('impact-'));const old=log.synth.filter(x=>x.name==='finish'); const coins=log.synth.filter(x=>x.name==='coins-only');
 if(count===1&&!missing){
    expect(accents.map(x=>x.id)).toEqual(['impact-single']);expect(old).toHaveLength(0);
    expect(coins).toEqual([{name:'coins-only',at:.14}]);
    expect(log.records.some(x=>x.id==='bell')).toBe(false);
 }else{
    expect(accents).toEqual([]);expect(coins).toEqual([]);expect(old).toHaveLength(1);
 }
 expect(errors).toEqual([]);
});
