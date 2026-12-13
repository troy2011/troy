import assert from 'node:assert/strict';
export async function runFleetBrowser(qa){
  const {pages,roomCode,change,stored,now,board,card,clickCards,invite,vis,until}=qa;
  for(const page of pages){
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.addInitScript(()=>{
      localStorage.setItem('troy:kingdom-table:sound','on');
      const raw=new WeakMap(),decoded=new WeakMap();
      const read=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
      Response.prototype.arrayBuffer=async function(){const b=await read.call(this);raw.set(b,this.url);return b;};
      BaseAudioContext.prototype.decodeAudioData=async function(bytes,...args){const b=await decode.call(this,bytes,...args);decoded.set(b,raw.get(bytes));return b;};
      window.sounds=[];
      AudioBufferSourceNode.prototype.start=function(...args){const f=decoded.get(this.buffer);if(f)window.sounds.push(f.split('/').pop());return start.apply(this,args);};
    });
  }
  const clickAndCheck=async(page,ids)=>{
    const waiting=page.waitForResponse(x=>x.url().endsWith('/action')&&x.request().method()==='POST');
    await clickCards(page,ids);
    const resp=await waiting;assert.equal(resp.status(),200,await resp.text());
  };
  for(const mode of ['swallow','ordinary','role','santa','legacy-santa']){
    const enhanced=mode==='swallow',role=mode==='role';
    const legacy=mode==='legacy-santa',santa=mode==='santa'||legacy,seat=santa?2:role?1:0,p=pages[seat];
    const reply=card('reply8',8,'cup'),lead=card('enemy4',4,'coin');
    const five=[3,4,5,6,7].map((n,i)=>card('role'+n,n,['wand','wand','wand','coin','cup'][i]));
    change(roomCode,r=>{
      assert.equal(r.members[seat].shipId,santa?'pirate-santa-ship':role?'queen-anne':'swallow');
      assert.equal(r.raid.fleetVersion,1);
      r.raid.competition.fleetUsed=[];delete r.raid.competition.event;
      const hands=Array.from({length:4},(_,i)=>[card('keep'+i,12,'cup')]);
      hands[seat].unshift(...(santa?[card('wave5',5,'wand')]:role?five:[reply]));
      if(enhanced)hands[3].unshift(lead);
      board(r,enhanced?3:seat,hands);
      Object.assign(r.match.round,{direction:1,lock:null,last:null,judgement:false,ceded:0});
      r.raid.oil=[140000,157000,120000,110000];r.raid.initialOil=[160000,160000,160000,160000];
      // The Santa perk only restores oil. Current wave rules add a separate
      // intercept. Saved voyages without interceptCannon still fire no shot.
      if(legacy)delete r.raid.interceptCannon;
      else if(santa)assert.equal(r.raid.interceptCannon,true);
      if(santa)r.raid.competition.event={kind:'wave',sequence:99,state:'pending',previewing:false,moves:3};
      r.raid.clock={totalMs:300000,remainingMs:180000,anchorMs:now()+60000,oilSeats:[enhanced?3:seat]};
    });
    if(enhanced){
      await pages[3].goto(invite);await vis(pages[3],'#ktRaidOil');
      await clickAndCheck(pages[3],['enemy4']);
      assert.equal(JSON.parse(stored(roomCode).state).match.round.turn,0);
    }
    await p.goto(invite);await vis(p,'#ktRaidOil');
    await p.evaluate(()=>{
      window.muzzles=[];window.damageNumbers=[];window.flights=[];
      new MutationObserver(bs=>{for(const b of bs)for(const n of b.addedNodes){
        if(n.matches?.('.kt-raid-flying-shot'))window.flights.push(n.dataset.gun??'salvo');
        if(n.matches?.('.kt-raid-deck-muzzle'))window.muzzles.push(n.dataset.gun);
        if(n.matches?.('.kt-raid-damage-number'))window.damageNumbers.push(n.textContent);
      }}).observe(document.body,{subtree:true,childList:true});
    });
    await clickAndCheck(p,santa?['wave5']:role?five.map(c=>c.id):[reply.id]);
    const ev=JSON.parse(stored(roomCode).state).match.round.events;
    const shots=ev.filter(e=>e.by===seat&&e.raidDamage>0);
    if(santa){
      const snap=JSON.parse(stored(roomCode).state);
      assert.equal(snap.raid.competition.event.state,'great');
      assert.deepEqual(snap.raid.oil,[152000,160000,132000,122000]);
      assert.deepEqual(snap.raid.competition.fleetUsed,[seat]);
      if(!legacy){
        assert.equal(shots.length,1);
        const hit=shots[0];
        assert.equal(hit.type,'play');
        assert.equal(hit.raidIntercept,true);
        assert.equal(hit.raidInterceptOnly,true);
        assert.equal(hit.raidShipPerk,undefined);
        await until(async()=>await p.evaluate(()=>window.damageNumbers.length>0),'wave intercept',20000);
        await p.waitForTimeout(700);
        const seen=await p.evaluate(()=>[window.muzzles,window.damageNumbers,window.flights,window.sounds.filter(f=>/^deck-(normal|special)\.mp3$/.test(f))]);
        assert.deepEqual(seen,[['right'],[String(hit.raidDamage)],['dedicated'],['deck-special.mp3']]);
        await p.reload();await vis(p,'#ktRaidOil');
        const resumed=JSON.parse(stored(roomCode).state).raid;
        assert.deepEqual(resumed.cannonTotals,snap.raid.cannonTotals);
        assert.deepEqual(resumed.oil,snap.raid.oil);
        assert.deepEqual(resumed.competition.fleetUsed,[seat]);
        console.log('PASS Santa effective five: capped oil, one wave intercept and no extra skill shot, survives reconnect');
        continue;
      }
      assert.equal(shots.length,0);
      await p.waitForTimeout(1500);
      assert.deepEqual(await p.evaluate(()=>[...window.muzzles,...window.damageNumbers,...window.flights,...window.sounds.filter(f=>/^deck-(normal|special)\.mp3$/.test(f))]),[]);
      await p.reload();await vis(p,'#ktRaidOil');
      assert.deepEqual(JSON.parse(stored(roomCode).state).raid.competition.fleetUsed,[seat]);
      console.log('PASS saved Santa voyage: capped oil, zero shots or launch sounds, survives reconnect');
      continue;
    }
    assert.equal(shots.length,1);assert.equal(shots[0].raidShipPerk,enhanced?'swallow':role?'queen-anne':undefined);
    assert.equal(shots[0].type,role?'play':'clear');
    await until(async()=>await p.evaluate(()=>window.damageNumbers.length>0),'visible damage',20000);
    await p.waitForTimeout(700);
    const observed=await p.evaluate(()=>({flights:window.flights,sides:window.muzzles,sounds:window.sounds.filter(f=>/^deck-(normal|special)\.mp3$/.test(f)),damage:window.damageNumbers}));
    assert.deepEqual(observed.sides,role?[]:[enhanced?'right':'left']);
    assert.deepEqual(observed.sounds,role?[]:[enhanced?'deck-special.mp3':'deck-normal.mp3']);
    assert.equal(observed.damage.length,1);
    if(role)assert.ok(observed.flights.length>0 && observed.flights.every(f=>f==='salvo'));
    console.log('PASS',mode,'authoritative',shots[0].type,shots[0].raidDamage,JSON.stringify(observed));
    const before=JSON.parse(stored(roomCode).state).raid.cannonTotals;
    await p.reload();await vis(p,'#ktRaidOil');assert.deepEqual(JSON.parse(stored(roomCode).state).raid.cannonTotals,before);
  }
}
