import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceRaidClock,expirePersonalOil,raidClockExpiry,raidClockSnapshot,startRaidClock,retreatForRaidClock} from '../server/raid-clock.mjs';
import {chargeOil,oilExpiry} from '../server/raid-oil.mjs';
import {anchorRaidClock,raidClockDisplay} from '../public/js/kingdomTable/raidClockView.js';

function cpuRoom(delay){
  const r={status:'playing',members:[{id:'captain'},{id:null}],
    match:{round:{turn:1,phase:'play',events:[],field:{},players:[{hand:[]},{hand:[]}]}},
    turnAt:1000,cpuPlan:{turnAt:1000,turn:1,phase:'play',eventCount:0,delay},
    raid:{competitive:true,dealerCycle:true,oil:[360000],closesAt:1000000}};
  startRaidClock(r,1000);return r;
}
test('a competitive CPU plan can advance only after grace and up to its stored deadline',()=>{
  for(const [delay,elapsed] of [[260,0],[700,0],[1000,300],[1600,900]]){
    const original=cpuRoom(delay),room=JSON.parse(JSON.stringify(original));
    const initial=raidClockSnapshot(room,1000),hud=anchorRaidClock(initial,200);
    for(const lag of [0,5000,60000]){
      const at=1000+delay+lag,late=raidClockSnapshot(room,at);
      assert.equal(late.remainingMs,120000-elapsed);
      assert.equal(raidClockDisplay(hud,200+delay+lag).leftMs,late.remainingMs);
      assert.equal(late.running,false);assert.equal(raidClockExpiry(room),null);
      chargeOil(room,at);assert.equal(oilExpiry(room),null);assert.deepEqual(room.raid.oil,[360000]);
    }
  }
});
test('a CPU clock carries long animations through short actions and honors card holds and JP',()=>{
  const room=cpuRoom(1600);
  room.raid.clock.holdMs=800;
  assert.equal(raidClockSnapshot(room,9000).remainingMs,119900);
  room.raid.clock.jpPaused=true;assert.equal(raidClockSnapshot(room,9000).remainingMs,120000);
  delete room.raid.clock.jpPaused;delete room.raid.clock.holdMs;
  advanceRaidClock(room,2000,raidClockSnapshot(room,2000),'action',[{type:'play',kind:'role'}]);
  const from=raidClockSnapshot(room,2000).remainingMs;
  assert.equal(raidClockSnapshot(room,3600).remainingMs,from);
  advanceRaidClock(room,3600,raidClockSnapshot(room,3600),'tick',[]);
  assert.equal(raidClockSnapshot(room,5200).remainingMs,from);
});
test('CPU arrival within plan retires at that edge, while saved timed raids keep their CPU pause',()=>{
  const room=cpuRoom(1000);room.raid.clock.remainingMs=250;
  assert.equal(raidClockExpiry(room),1950);assert.equal(retreatForRaidClock(room,9000),true);
  assert.deepEqual(room.raid.oil,[360000]);assert.equal(room.status,'finished');
  const saved=cpuRoom(1000);delete saved.raid.dealerCycle;startRaidClock(saved,1000);
  assert.equal(raidClockSnapshot(saved,99000).remainingMs,120000);assert.equal(raidClockExpiry(saved),null);
});

test('late oil expiry opens the newly scheduled CPU window at observation time',()=>{
  const room=cpuRoom(1000);
  room.members.push({id:'other'});
  room.raid.oil=[100,0,10000];
  room.raid.clock={totalMs:120000,remainingMs:11000,anchorMs:1000,oilSeats:[0]};
  room.match.round.turn=0;
  assert.equal(expirePersonalOil(room,9000,r=>{
    r.match.round.turn=1;r.turnAt=9000;r.cpuPlan={...r.cpuPlan,turnAt:9000};
  }),true);
  assert.deepEqual(room.raid.oil,[0,0,10000]);
  assert.equal(raidClockSnapshot(room,9000).remainingMs,10900);
  assert.equal(raidClockSnapshot(room,90000).remainingMs,9900);
});
