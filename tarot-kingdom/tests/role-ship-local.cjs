const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const ports={sites:44351,troy:44352};
const fs=require('node:fs'); const output=process.env.SHIP_RECORD;
const recordingHost=process.env.SHIP_HOST;
if(recordingHost)for(const h of Object.keys(ports))if(h!==recordingHost)delete ports[h];
const roots={sites:'public',troy:'../troy-ship-stage/public'};
const cases=[
 {"kind":"straight","rank":1,"cards":["wand-3","cup-4","coin-5","sword-6","wand-7"]},
 {"kind":"straight-call","rank":1,"call":true,"cards":["cup-4","wand-3","coin-5","sword-6","wand-7"]},
 {"kind":"fire-flush","rank":2,"cards":["wand-2","wand-4","wand-6","wand-9","wand-12"]},
 {"kind":"fire-flush","rank":2,"call":true,"cards":["wand-2","wand-4","wand-6","wand-9","wand-12"]},
 {"kind":"water-flush","rank":2,"cards":["cup-2","cup-4","cup-6","cup-9","cup-12"]},
 {"kind":"wind-flush","rank":2,"cards":["sword-2","sword-4","sword-6","sword-9","sword-12"]},
 {"kind":"earth-flush","rank":2,"cards":["coin-2","coin-4","coin-6","coin-9","coin-12"]},
 {"kind":"water-flush","rank":2,"cards":["cup-4","cup-2","cup-6","cup-9","cup-12"],"call":true,"win":true},
 {"kind":"full-house","rank":3,"cards":["sword-4","coin-4","cup-6","sword-6","coin-6"]},
 {"kind":"full-house-call","rank":3,"call":true,"cards":["sword-4","coin-4","cup-6","sword-6","coin-6"]},
 {"kind":"four-card","rank":4,"cards":["sword-4","coin-4","cup-4","wand-4","coin-6"]},
 {"kind":"four-card-call","rank":4,"call":true,"cards":["sword-4","coin-4","cup-4","wand-4","coin-6"]},
 {"kind":"elemental","rank":4,"high":"elemental","cards":["sword-15","coin-15","cup-15","wand-15","coin-6"]},
 {"kind":"elemental-call","rank":4,"high":"elemental","call":true,"cards":["sword-15","coin-15","cup-15","wand-15","coin-6"]},
 {"kind":"world","rank":5,"cards":["major-21","major-3","major-7","major-9","major-12"]},
 {"kind":"world-call","rank":5,"call":true,"cards":["major-21","major-3","major-7","major-9","major-12"]},
 {"kind":"five-card","rank":7,"cards":["sword-15","coin-15","cup-15","wand-15","major-15"]},
 {"kind":"five-card-call","rank":7,"call":true,"cards":["sword-15","coin-15","cup-15","wand-15","major-15"]},
 {"kind":"straight-flush","rank":6,"cards":["cup-3","cup-4","cup-5","cup-6","cup-7"]},
 {"kind":"straight-flush-call","rank":6,"call":true,"cards":["cup-3","cup-4","cup-5","cup-6","cup-7"]},
 {"kind":"royal-straight-flush","rank":8,"cards":["cup-11","cup-12","cup-13","cup-14","cup-15"],"en":true},
 {"kind":"royal-straight-flush-call","rank":8,"call":true,"cards":["cup-11","cup-12","cup-13","cup-14","cup-15"]},
 {"kind":"elemental","rank":9,"high":"highElemental","cards":["major-16","major-17","major-18","major-19","major-4"]},
 {"kind":"elemental-call","rank":9,"high":"highElemental","call":true,"cards":["major-16","major-17","major-18","major-19","major-4"]},
 {"kind":"straight","rank":1,"cards":["wand-3","cup-4","coin-5","sword-6","wand-7"],"sweep":true},
 {"kind":"straight","rank":1,"cards":["wand-3","cup-4","coin-5","sword-6","wand-7"],"reduce":true},
 {"kind":"neutral","rank":2,"cards":["major-2","major-4","major-6","major-9","major-12"],"neutral":true}
];
(async()=>{
 const R=await import('../public/js/kingdomTable/rules.js');
 const servers=Object.entries(ports).map(([host,port])=>spawn(process.execPath,['scripts/playwright-static-server.cjs','--port',String(port),'--root',roots[host]],{stdio:'ignore'}));
 let b;
 try{
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  for(const host of Object.keys(ports))for(const [idx,c] of cases.entries()){
   const deck=R.buildDeck(),get=id=>deck.find(x=>x.id===id),selected=c.cards.map(get);
   assert(selected.every(Boolean)); const role=R.evaluateRole(selected); assert(role,c.kind); assert.equal(R.roleRank(role),c.rank,c.kind); if(c.high)assert.equal(role.high,c.high,c.kind);
   const hand=c.call?selected.slice(1):selected;
   const own=c.win?hand:[...hand,get('coin-10')], other=deck.filter(x=>![...own,...selected].includes(x)).slice(0,12);
   const round=R.createRound({players:3});
   const half=c.sweep?3:6;
   const spare=deck.filter(x=>![...own,...other,...selected].includes(x));
   Object.assign(round,{players:[own,other.slice(0,half),other.slice(6,6+half)].map(hand=>({hand,grave:[],exiled:[]})),deck:spare,aside:[],dealer:0,
    field:c.call?{kind:'normal',count:1,role:null,plays:[{by:2,cards:[selected[0]]}]}:{kind:null,count:0,role:null,plays:[]},
    back:false,lock:null,direction:1,cut:false,passed:[],trashBy:null,judgement:false,han:[0,0,0],lastCardHan:0,last:c.call?2:0,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
   if(c.call)assert(R.checkCall(round,0,hand).ok,c.kind+': illegal Call');
   if(process.env.SHIP_CASES && !process.env.SHIP_CASES.split(',').includes(String(idx))) continue;
   const width=Number(process.env.SHIP_WIDTH)||(output?390:idx%2?320:390), en=output?false:c.en;
   if(process.env.SHIP_HOST && process.env.SHIP_HOST!==host)continue;
   const page=await b.newPage({viewport:{width,height:width===320?568:720},isMobile:true,hasTouch:true,locale:en?'en-US':'ja-JP',reducedMotion:c.reduce?'reduce':'no-preference'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{
    const raw=new WeakMap(), files=new WeakMap(), ab=Response.prototype.arrayBuffer, dec=AudioContext.prototype.decodeAudioData, start=AudioBufferSourceNode.prototype.start;
    window.shipRecoil=[]; const animate=Element.prototype.animate; Element.prototype.animate=function(frames,options){if(this.matches('.kt-role-ship')&&frames.some(k=>k.translate)) window.shipRecoil.push(frames);return animate.call(this,frames,options);};
    window.shipEvents=[];window.shipLoaded=[];window.shipTitles=[];window.shipFlares=[];
    new MutationObserver((records)=>{
      for(const r of records){
        for(const n of r.addedNodes)if(n.matches?.('.kt-ship-cannon'))window.shipFlares.push([Number(n.dataset.shot),performance.now(),n.dataset.weight,n.dataset.tint]);
        const n=r.target;if(n.matches?.('.kt-role-ship-title.is-visible')) {
          const b=n.getBoundingClientRect();window.shipTitles.push({t:performance.now(),visibility:getComputedStyle(n).visibility,w:b.width,h:b.height,role:n.parentElement?.dataset.role});
        }
      }
    }).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']});
    Response.prototype.arrayBuffer=async function(){const b=await ab.call(this);if(this.url.includes('/role-ship-v1/')||/\/role-foley-v1\/cannon\.mp3$/.test(this.url))raw.set(b,new URL(this.url).pathname.split('/').pop());return b;};
    AudioContext.prototype.decodeAudioData=async function(b){const n=raw.get(b),a=await dec.call(this,b);if(n){files.set(a,{name:n,duration:a.duration});window.shipLoaded.push(n);}return a;};
    AudioBufferSourceNode.prototype.start=function(...args){const f=files.get(this.buffer);if(f)window.shipEvents.push([f.name,performance.now(),f.duration,this.playbackRate.value]);return start.apply(this,args);};
   });
   if(process.env.SHIP_FULL_AUDIO==='1') await page.addInitScript(()=>{
      const sinks=new Map(), connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(target,...ports){
         if(target===this.context.destination){
            if(!sinks.has(this.context))sinks.set(this.context,this.context.createMediaStreamDestination());
            connect.call(this,sinks.get(this.context),ports[0]||0,0);
         }
         return connect.call(this,target,...ports);
      };
      let running=[];
      window.startFullAudio=()=>{
         running=[...sinks.values()].map(sink=>{
            const rec=new MediaRecorder(sink.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:192000}),chunks=[];
            rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
            const zero=performance.timeOrigin/1000+performance.now()/1000;
            rec.start();
            return {rec,chunks,zero};
         });
      };
      window.stopFullAudio=()=>Promise.all(running.map(({rec,chunks,zero})=>new Promise(resolve=>{
         rec.onstop=async()=>resolve({zero,bytes:[...new Uint8Array(await new Blob(chunks).arrayBuffer())]});
         rec.stop();
      })));
   });
   const prefix=host==='troy'?'/tabletop-v65':'';
   const shop=process.env.SHIP_SHOP==='1';
   await page.route(/\/js\/kingdomTable\/rules\.js\?v=[^&]+$/,route=>route.fulfill({contentType:'application/javascript',body:'export * from '+JSON.stringify(prefix+'/js/kingdomTable/rules.js?ship-fixture=1')+'; export function createRound(){ return '+JSON.stringify(round)+'; }'}));
   await page.route(/\/js\/kingdomTable\/ai\.js\?v=[^&]+$/,route=>route.fulfill({contentType:'application/javascript',body:'export * from '+JSON.stringify(prefix+'/js/kingdomTable/ai.js?ship-fixture=1')+'; export const cpuActionDelay=()=>4000;'}));
   await page.route('**/api/**',route=>route.fulfill({json:{user:null}}));
   const account=process.env.SHIP_ACCOUNT==='1';
   let accountState={gold:12000,equippedShipId:'ranger',ownedShipIds:['ranger'],
       catalog:[{id:'ranger',price:0},{id:'dutchman',price:5000}]};
   if(account)await page.route('**/api/ship-shop',async route=>{
     if(route.request().method()==='POST'){
       const {action,shipId,expectedPrice}=route.request().postDataJSON();
       assert.equal(shipId,'dutchman');if(action==='buy')assert.equal(expectedPrice,5000);
       if(action==='buy'){accountState.gold-=5000;accountState.ownedShipIds.push(shipId);}
       else {assert.equal(action,'equip');accountState.equippedShipId=shipId;}
     }
     await route.fulfill({json:accountState});
   });
   await page.goto('http://127.0.0.1:'+ports[host]+'/tarot-kingdom-table.html?lang='+(en?'en':'ja')+(shop?'&shipShopPreview=1':''));
   if(shop){
     if(host==='sites'){await page.locator('#ktShopOpen').click();await page.locator('[data-shop-destination=ktShipyardRoom]').click();}
     await page.locator('#ktShipShopOpen').click();
     assert.equal(await page.locator('#ktShipShop [data-ship-id]').count(),20);
     const ship=page.locator('#ktShipShop [data-ship-id=dutchman] button');
     await ship.click(); await ship.click(); await ship.click();
     assert.match(await ship.textContent(),/装備中|Equipped/);
     assert.match(await page.locator('#ktShipShop [data-note]').textContent(),/20,000/);
     if(output&&idx===4){await page.locator('#ktShipShop [data-grid]').evaluate(el=>el.scrollIntoView());await page.screenshot({path:output+'/shop.png'});}
     await page.locator('#ktShipShop [data-close]').click();
     if(host==='sites'){await page.locator('#ktShipyardRoom [data-shop-back]').click();await page.locator('#ktShopHubClose').click();}
     if(idx===4){await page.reload(); assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('tarot-kingdom:ship-shop-demo:v2')).id),'dutchman');}
   }
   if(account){
     await page.locator('#ktShopOpen').click();
     await page.locator('[data-shop-destination=ktShipyardRoom]').click();
     await page.waitForFunction(()=>document.querySelector('#ktShipyardRoom .kt-stock-balance')?.textContent.includes('12,000'));
     await page.locator('#ktShipyardRoom [data-shop-item=dutchman]').click();
     assert.equal(accountState.gold,12000);
     await page.locator('#ktShopItem').getByRole('button',{name:/^購入$|^Buy$/}).click();
     assert.equal(accountState.gold,12000);
     await page.locator('#ktShopItem').getByRole('button',{name:/^確定する$|^Confirm$/}).click();
     await page.locator('#ktShopItem').getByRole('button',{name:/^装備する$|^Equip$/}).click();
     await page.waitForFunction(()=>document.querySelector('#ktShopItemBody')?.textContent.match(/装備中|Equipped/));
     assert.equal(accountState.gold,7000);
     await page.locator('#ktShopItemClose').click();
     await page.locator('#ktShipyardRoom [data-shop-back]').click();
     await page.locator('#ktShopHubClose').click();
     await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/ship-shop')&&r.ok()),page.reload()]);
   }
   if(host==='sites')await page.locator('[data-tavern-mode=practice]').click();
   else await page.getByRole('button',{name:en?/CPU Practice/i:'CPU練習'}).click();
   await page.locator('input[name=ktSeats][value="3"]').check();
   await page.locator('#ktStart').click();
   await page.locator('#ktTable').waitFor();
   for(const card of hand)await page.locator('#ktHand [data-card="'+card.id+'"]').click();
   await page.waitForFunction(()=>window.shipLoaded.includes('foam-pass-slow.mp3')&&window.shipLoaded.includes('cannon.mp3'),{},{timeout:5000});
   const dir=output&&!c.neutral&&!c.reduce ? output+'/'+String(idx).padStart(2,'0')+'-'+c.kind+'-'+width:null;
   let cdp;
   const frames=[];
   if(dir){
      fs.mkdirSync(dir,{recursive:true});
      cdp=await page.context().newCDPSession(page);
      cdp.on('Page.screencastFrame',r=>{
         const n=frames.length;
         frames.push(r.metadata.timestamp);
         fs.writeFileSync(dir+'/'+String(n).padStart(4,'0')+'.jpg',Buffer.from(r.data,'base64'));
         void cdp.send('Page.screencastFrameAck',{sessionId:r.sessionId}).catch(()=>{});
      });
      await cdp.send('Page.startScreencast',{format:'jpeg',quality:85,maxWidth:390,maxHeight:720,everyNthFrame:1});
      if(process.env.SHIP_FULL_AUDIO==='1') await page.evaluate(()=>startFullAudio());
      await page.waitForTimeout(350);
   }
   await page.locator('#ktPlay').click();
   if(c.reduce){
    await page.waitForFunction(()=>document.querySelectorAll('#ktFieldCards .kt-field-top .kt-card').length===5);
    assert.equal(await page.locator('.kt-role-ship').count(),0);
    assert.deepEqual(await page.evaluate(()=>shipEvents),[]);
    assert.deepEqual(errors,[]); console.log(host,width,c.reduce?'reduced motion':'neutral flush'); await page.close(); continue;
   }
   const titleKey=c.rank===2?'water-flush':c.rank===9?'high-elemental':c.kind.replace(/-call$/,'');
   const overlay=page.locator('.kt-role-ship[data-role="'+titleKey+'"]');
   await overlay.waitFor({timeout:6500}).catch(async err=>{console.log(host,c.kind,errors,await page.evaluate(()=>({fx:document.querySelector('.kt-fx')?.innerHTML, field:document.querySelector('#ktFieldCards')?.innerText, hand:document.querySelector('#ktHand')?.innerText, play:document.querySelector('#ktPlay')?.outerHTML, shipEvents, shipLoaded, felt:document.querySelector('#ktFelt')?.getBoundingClientRect().toJSON()})));throw err;});
   assert.equal(await overlay.getAttribute('data-ship'),shop||account?'dutchman':'ranger');
   const obj=await overlay.evaluate(x=>{
    const b=x.getBoundingClientRect(), nodes=[...document.querySelectorAll('#ktFieldCards .kt-field-top .kt-card')];
    return {bottom:b.bottom, top:Math.min(...nodes.map(n=>n.getBoundingClientRect().top)), land:nodes.map(n=>[n.dataset.card,n.className]), count:nodes.length,panels:Math.min(...[...document.querySelectorAll('#ktFelt .kt-seat-panel')].map(n=>n.getBoundingClientRect()).filter(b=>b.width>0&&b.top>0).map(b=>b.top)),pointer:getComputedStyle(x).pointerEvents};
   });
   assert(obj.bottom<=obj.top&&(c.sweep||obj.count===5&&obj.land.every(([,cl])=>!cl.includes('is-arriving')))&&obj.pointer==='none',JSON.stringify(obj));
   const title=overlay.locator('.kt-role-ship-title');
   if(en)assert.equal(await title.textContent(),'Royal Straight Flush');
   else {assert.equal(await title.evaluate(el=>el.tagName),'IMG'); assert(!/コール|ハイ(?!エレメンタル)/.test(await title.getAttribute('alt')));}
   const art=overlay.locator('.kt-role-ship-art');
   assert.equal(await art.evaluate(el=>el.complete&&el.naturalWidth>0),true);
   const motion=await art.evaluate(el=>{
     const anim=el.getAnimations()[0], frames=anim.effect.getKeyframes();
     return {duration:anim.effect.getTiming().duration,origin:getComputedStyle(el).transformOrigin,
       entries:frames.map(f=>[f.offset,Number(f.transform.match(/scale\(([\d.]+)\)/)?.[1])])};
   });
   const scales=motion.entries.map(([,scale])=>scale), peakIndex=scales.indexOf(Math.max(...scales));
   assert(motion.entries.length>6 && motion.duration===1750 &&
      (c.rank<=2 ? scales.every(x=>x===1) :
        Math.abs(motion.entries[peakIndex][0]*motion.duration-820)<1 &&
        scales[peakIndex]/scales[0]>1.18 && scales.at(-1)===scales[peakIndex] &&
        scales.slice(1).every((value,i)=>value>=scales[i])),JSON.stringify(motion));
   await page.waitForFunction(()=>shipTitles.length>0,{},{timeout:2200});
   const titleInfo=await page.evaluate(()=>shipTitles[0]);
   assert(titleInfo.visibility==='visible'&&titleInfo.w>0&&titleInfo.h>0&&titleInfo.role===titleKey,JSON.stringify(titleInfo));
   await page.waitForFunction(()=>window.shipEvents.length>=1,{},{timeout:2000});
   const calls=await page.evaluate(()=>window.shipEvents);
   assert.equal(calls[0][0],'foam-pass-slow.mp3');
   assert(Math.abs(calls[0][2]-1.75)<.025,'wave duration must match the ship pass');
   const titleDelay=titleInfo.t-calls[0][1];
   assert(titleDelay>680&&titleDelay<1040,'unexpected ship/title delay: '+titleDelay);
   const metrics=await overlay.evaluate(root=>{
      const r=root.getBoundingClientRect(), art=root.querySelector('.kt-role-ship-art'), title=root.querySelector('.kt-role-ship-title'), shade=root.querySelector('.kt-role-ship-shade');
      return {height:r.height,width:r.width, artH:art.offsetHeight,titleH:title.offsetHeight,titleW:title.getBoundingClientRect().width,
        mask:getComputedStyle(shade).maskImage, movesTitle:!!title.dataset.motion&&title.getAnimations().some(a=>a.effect.getKeyframes().some(k=>k.translate||k.scale)),twoLine:title.classList.contains('is-two-line')};
   });
   assert(Math.abs(metrics.artH-metrics.height)<1&&metrics.height>137&&metrics.movesTitle&&metrics.mask!=='none',JSON.stringify(metrics));
   if(!en){
     const target=Math.max(12,Math.min(34,metrics.width*.097))*(metrics.twoLine?2.03:1);
     assert(Math.abs(metrics.titleH-target)<1.1 && metrics.titleW<metrics.width,JSON.stringify(metrics));
   }
   if(dir&&process.env.SHIP_SHOTS){await page.waitForTimeout(180);await page.screenshot({path:dir+'/stage.png'});}
   await overlay.waitFor({state:'detached',timeout:3000});
   const allCues=await page.evaluate(()=>shipEvents);
   const flares=await page.evaluate(()=>shipFlares);
   const weights=({3:['small','large'],4:Array(4).fill('small'),5:['grand'],
       6:['small','small','small','medium','large'],7:Array(5).fill('medium'),
       8:['medium','medium','large','grand'],9:['small','small','small','small','large']})[c.rank]||[];
   assert.deepEqual(flares.map(x=>x[2]),weights);
   const kicks=await page.evaluate(()=>shipRecoil);
   assert.equal(kicks.length,weights.length);
   assert(kicks.every(frames=>frames.every(k=>Math.abs(parseFloat(k.translate.split(' ')[1]))<=4)));
   if(c.high==='elemental'||c.rank===9)assert.deepEqual(flares.slice(0,4).map(x=>x[3]),['fire','water','wind','earth']);
   assert.deepEqual(allCues.map(x=>x[0]),['foam-pass-slow.mp3',...weights.map(()=> 'cannon.mp3')]);
   flares.forEach(([idx,t],i)=>assert(idx===i && Math.abs(t-allCues[i+1][1])<38 && Math.abs(t-titleInfo.t)>80,JSON.stringify({flares,allCues,titleInfo})));
   if(c.win)await page.locator('#ktDialog').waitFor({timeout:5000});
   if(dir){
      const audio=[];
      await page.waitForTimeout(process.env.SHIP_FULL_AUDIO==='1'?1100:280);
      if(process.env.SHIP_FULL_AUDIO==='1'){
        const tracks=await page.evaluate(()=>stopFullAudio());
        assert.equal(tracks.length,2,'expected actual game and BGM outputs');
        tracks.forEach(({bytes,zero},i)=>{assert(bytes.length>1000);fs.writeFileSync(dir+'/live-'+i+'.webm',Buffer.from(bytes));audio.push(zero);});
      }
      await cdp.send('Page.stopScreencast');
      const origin=await page.evaluate(()=>performance.timeOrigin/1000);
      fs.writeFileSync(dir+'/frames.json',JSON.stringify({frames,audio,cues:allCues.map(([file,t,,rate],i)=>[file,origin+t/1000,rate,flares[i-1]?.[2]||null])}));
   }
   assert.deepEqual(errors,[]);
   console.log(host,width,c.kind,c.call?(c.win?'call+win':'call'):c.sweep?'auto-clear':'',metrics.titleH.toFixed(1)+'px',metrics.artH.toFixed(0)+'px',calls[0][0]);
   await page.close();
  }
 }finally{await b?.close();for(const s of servers)s.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
