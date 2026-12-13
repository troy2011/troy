const {test,expect}=require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:["--no-sandbox"]}});
const fs=require('node:fs/promises');
const path=require('node:path');

const roles=[
  ['straight','sword-3 sword-4 cup-5 coin-6 sword-7'],
  ['flush','sword-3 sword-4 sword-7 sword-9 sword-10'],
  ['fullhouse','sword-8 cup-8 coin-8 sword-9 cup-9'],
  ['four','sword-6 cup-6 coin-6 wand-6 wand-9'],
  ['world','major-2 major-4 major-8 major-14 major-21'],
  ['straightflush','sword-3 sword-4 sword-5 sword-6 sword-7'],
  ['five','sword-15 cup-15 coin-15 wand-15 major-15'],
  ['royal','sword-11 sword-12 sword-13 sword-14 sword-15']
];
const cases=roles.map(([role,cards],i)=>({role,cards,sweep:i%2===0}));
cases.push({role:'call',cards:'sword-8 cup-8 sword-9 cup-9',sweep:true,call:true},
           {role:'practice-call',cards:'sword-8 cup-8 sword-9 cup-9',sweep:true,call:true,practice:true},
           {role:'play-bonus',cards:roles[3][1],sweep:true,bonus:true},
           {role:'practice-four',cards:roles[3][1],practice:true,sweep:true},
           {role:'reduced-four',cards:roles[3][1],reduce:true,sweep:true},
           {role:'no-ship-cpu',cards:roles[3][1],cpuActor:true,sweep:true});
for(const seats of [3,4]) cases.push({role:'eight-cut-call-'+seats,cards:'sword-6 wand-7 coin-9 sword-10',sweep:true,call:true,eight:true,seats});
for(const c of cases)test('ship and cannon start on a human five-card play: '+c.role,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'),M=await import('../public/js/kingdomTable/match.js'),G=await import('../server/game.mjs');
  const deck=R.buildDeck(), ids=c.cards.split(' '), pick=s=>s.map(id=>deck.find(card=>card.id===id));
  const short=pick(['wand-2','cup-2','coin-2','sword-2']), other=pick(c.sweep?['cup-3','coin-3']:['coin-3','coin-4','coin-5','cup-13','cup-14']);
  const actor=pick([...ids,c.eight?'coin-2':'major-1']);
  const hands=c.eight?[actor,pick(['cup-8','wand-2']),pick(['sword-2','cup-3','wand-4']),
    ...(c.seats===4?[pick(['wand-5','cup-2','coin-4'])]:[])]:c.cpuActor?[other,actor,short]:[actor,short,other];
  const seats=hands.length;
  const borrowed=c.call?pick([c.eight?'cup-8':'coin-8'])[0]:null;
  const round=R.createRound({players:seats}),match=M.createMatch({players:seats});
  Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:deck.filter(c=>c!==borrowed&&!hands.flat().includes(c)),aside:[],
    field:borrowed&&!c.eight?{kind:'normal',count:1,role:null,plays:[{by:2,cards:[borrowed]}]}:{kind:null,count:0,role:null,plays:[]},back:false,lock:null,direction:1,cut:false,passed:[],trashBy:null,judgement:false,han:Array(seats).fill(0),lastCardHan:0,last:c.cpuActor||c.eight?1:0,turn:c.cpuActor||c.eight?1:0,dealer:0,drew:false,ceded:0,phase:'play',
    winner:null,openingWin:null,lastPlay:null,events:[],declinedLegalPlay:Array.from({length:seats},(_,i)=>i>0)});
  if(c.bonus)round.events.push({type:'play',by:0,kind:'role',cards:pick(ids),role:R.evaluateRole(pick(ids))});
  match.round=round;
  const room={code:'SPE222',owner:'viewer',seats,status:'playing',turnAt:Date.now(),match,
    members:['Viewer','短いCPU','次のCPU','最後のCPU'].slice(0,seats).map((name,i)=>({id:i?null:'viewer',name,rating:1000,shipId:i?null:'ranger'}))};
  let rev=0;
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:820}); if(c.reduce)await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    localStorage.setItem('troy:kingdom-table:bgm','off');
    window.voyageEvents=[];
    window.sweptPositions={};
    const log=(type)=>window.voyageEvents.push({type,t:performance.now()});
    window.voyageLog=log;
    document.addEventListener('click',e=>{if(e.target.closest?.('#ktPlay'))log('action');},true);
    const seen=new WeakSet();
    new MutationObserver(records=>{
      for(const rec of records){
        for(const n of rec.removedNodes)if(n.matches?.('.kt-role-ship'))log('end');
        for(const n of rec.addedNodes){
          if(n.matches?.('.kt-role-ship')){log('start:'+n.dataset.doubloons);log('title:'+n.querySelector('.kt-role-ship-title')?.textContent);}
          if(n.matches?.('.kt-fx-card.is-taken'))log('taken:'+n.dataset.card);
          const stamp=(n.matches?.('.kt-pass-stamp')?n:n.querySelector?.('.kt-pass-stamp'));
          if(n.matches?.('.kt-fx-bubble.is-pass') || (stamp && !seen.has(stamp)))log('bubble');
          if(stamp && !seen.has(stamp)){log('badge');seen.add(stamp);}
        }
        if(rec.type==='attributes' && rec.target.dataset.fieldSweep==='true') {
          log('sweep');
          log('swept-card:'+rec.target.dataset.card);
          window.sweptPositions[rec.target.dataset.card] = rec.target.getBoundingClientRect().x;
        }
        if(rec.target.id==='ktMessage' && /はパス/.test(rec.target.textContent))log('message');
      }
    }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-field-sweep']});
  });
  const audio=await fs.readFile(path.resolve(__dirname,'../public/js/kingdomTable/sfx.js'),'utf8');
  await page.route('**/kingdomTable/sfx.js*',r=>r.fulfill({contentType:'text/javascript',body:audio.replace('export function play(name, at = 0, ...args) {',"export function play(name, at = 0, ...args) { if(name==='pass')window.voyageLog('sound');").replace('export function playRoleShip(shot) {',"export function playRoleShip(shot) { if(shot){window.voyageLog(shot.burstMs?'burst':'shot');window.voyageLog('weight:'+shot.weight);}")}));
  if(c.practice){
    // Supply only the initial deal; local practice performs the real play, CPU decisions and passes.
    const source=await fs.readFile(path.resolve(__dirname,'../public/js/kingdomTable/match.js'),'utf8');
    await page.route('**/kingdomTable/match.js*',r=>r.fulfill({contentType:'text/javascript',body:source.replace('match.round.priorBroadsides =', 'Object.assign(match.round,'+JSON.stringify(round)+'); match.round.priorBroadsides =')}));
  }
  await page.route('**/api/**',async r=>{
    const u=new URL(r.request().url()).pathname;
    if(u==='/api/me')return r.fulfill({json:{user:{name:'Viewer',rating:1000},activeRoom:c.practice?null:room.code}});
    if(u.endsWith('/action')){
      expect(G.applyAction(room,0,r.request().postDataJSON().action).ok).toBe(true);rev++;
    }
    if(u.endsWith('/tick') && c.eight && !rev){
      expect(G.applyAction(room,1,{type:'play',kind:'normal',ids:['cup-8']}).ok).toBe(true);rev++;
      expect(round.turn).toBe(0);
      expect(round.events.filter(e=>e.type==='pass'&&e.auto).map(e=>e.by)).toEqual(c.seats===4?[2,3]:[2]);
    }
    if(u.endsWith('/tick') && c.cpuActor && !rev){
      await page.evaluate(()=>window.voyageLog('action'));
      expect(G.applyAction(room,1,{type:'play',kind:'role',ids}).ok).toBe(true);rev++;
    }
    if(u.endsWith('/tick')&&rev && !c.cpuActor)await page.evaluate(()=>window.voyageLog('tick'));
    const view=G.viewRoom(room,'viewer',rev);
    if((c.cpuActor||c.eight) && !rev)view.deadline=Date.now();
    return r.fulfill({json:view});
  });
  await page.goto('/tarot-kingdom-table.html'+(c.practice?'':'?room=SPE222'));
  if(c.practice){
    await page.locator('[data-tavern-mode=practice]').click();
    await page.locator('input[name=ktSeats][value="3"]').check(); await page.locator('#ktStart').click();
  }
  await expect(page.locator('#ktTable')).toBeVisible();
  if(c.eight) await expect(page.locator('#ktFieldCards .kt-field-top [data-card=cup-8]')).toBeVisible({timeout:10000});
  if(!c.cpuActor){
    for(const id of ids)await page.locator('#ktHand [data-card="'+id+'"]').click();
    await page.locator('#ktPlay').click();
  }
  const get=()=>page.evaluate(()=>window.voyageEvents);
  const want=c.eight?(seats-2)+(seats-1):c.sweep?2:1;
  await expect.poll(async()=>(await get()).filter(e=>e.type===(c.eight?'sound':'bubble')).length,{timeout:13000}).toBe(want);
  const amount=c.eight?1:c.bonus?7:({straight:2,flush:2,fullhouse:3,four:4,world:5,call:1,straightflush:8,five:8,royal:12,'practice-four':4,'reduced-four':4,'practice-call':1})[c.role];
  if(!c.cpuActor){
    const salvos=amount>=6?3+Math.min(3,Math.max(0,amount-10)):amount;
    await expect.poll(async()=>(await get()).filter(e=>['shot','burst'].includes(e.type)).length,{timeout:11000}).toBe(salvos);
    const kinds=(await get()).map(e=>e.type);
    expect(kinds.filter(k=>k==='burst')).toHaveLength(amount>=6?1:0);
    if(c.call){
      expect(kinds.filter(k=>k.startsWith('swept-card:')).sort()).toEqual(
        [...ids,borrowed.id].sort().map(id=>'swept-card:'+id)
      );
      const taken=kinds.indexOf('taken:'+borrowed.id);
      expect(taken).toBeGreaterThanOrEqual(0);
      const passAfterCall=kinds.indexOf('sound',taken);
      expect(passAfterCall).toBeGreaterThan(taken);
      expect(passAfterCall).toBeLessThan(kinds.indexOf('sweep'));
      if(c.eight){
        const positions=await page.evaluate(()=>window.sweptPositions);
        expect(positions['wand-7']).toBeLessThan(positions['cup-8']);
        expect(positions['cup-8']).toBeLessThan(positions['coin-9']);
        expect(round.han[0]).toBe(1);
        expect(round.events.filter(e=>e.type==='han')).toHaveLength(1);
        expect(round.players[0].hand.map(card=>card.id)).toEqual(['coin-2']);
      }
    }
    if(amount===2)expect(kinds.filter(k=>k.startsWith('weight:'))).toEqual(['weight:small','weight:large']);
    if(c.reduce)expect(kinds.some(k=>k.startsWith('start:'))).toBe(false);
    else {
      const ship = kinds.indexOf('start:'+amount);
      expect(ship).toBeGreaterThanOrEqual(0);
      if(c.sweep) expect(ship).toBeLessThan(kinds.indexOf('sweep'));
      expect(kinds.indexOf('shot')).toBeGreaterThan(ship);
      expect(kinds.filter(k=>k.startsWith('start:'))).toHaveLength(1);
      expect(kinds.filter(k=>k.startsWith('title:'))).toEqual([expect.not.stringContaining('Đ')]);
    }
    if(!c.sweep) await expect(page.locator('#ktSeatRight .kt-pass-stamp')).toHaveText('PASS');
  }else{
    await page.waitForTimeout(2200);
    expect((await get()).some(e=>e.type.startsWith('start:')||['shot','burst'].includes(e.type))).toBe(false);
    if(!c.sweep)await expect(page.locator('#ktSeatRight .kt-pass-stamp')).toHaveText('PASS');
  }
  expect((await get()).filter(e=>e.type==='sound')).toHaveLength(want);
  expect(errors).toEqual([]);
});
