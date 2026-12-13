// Paired sorties: generate each legal table once, replay each accepted move
// in each ship's own raid, including independent server oil, hold and damage.
import assert from 'node:assert/strict';
import {chooseAction} from '../public/js/kingdomTable/ai.js';
import * as Rules from '../public/js/kingdomTable/rules.js';
import {createMatch} from '../public/js/kingdomTable/match.js';
import {startPoolRound,settlePoolRound,syncHanPool} from '../public/js/kingdomTable/roundPool.js';
import {raidShipSkills} from '../public/js/kingdomTable/raidShipSkills.js';
import {raidShipMultiplier} from '../server/ship-shop.mjs';
import {startCompetitionRound,finishCompetitionRound,recordCompetitionAction} from '../server/raid-competition.mjs';
import {startRaidClock,raidClockSnapshot,advanceRaidClock} from '../server/raid-clock.mjs';
import {creditRaidCannon} from '../server/kraken-raid.mjs';
import {RAID_OIL_MS} from '../server/raid-oil.mjs';
import {RAID_CANNON_FIELD} from '../server/raid-damage.mjs';

const ships=Object.keys(raidShipSkills);
const runs=Number(process.argv[2]??64);
assert.ok(Number.isSafeInteger(runs)&&runs>0&&runs%8===0);
const seedRng=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
const result=Object.fromEntries(ships.map(id=>[id,{active:0,triggers:0,damage:0,groups:[0,0]}]));
for(let trial=0;trial<runs;trial++){
  const focus=trial%4, group=(trial>>2)%2, seed=Math.imul(trial+13,0x45d9f3b);
  const bots=[0,1,2,3].map(i=>seedRng(seed+i+100));
  const shared=createMatch({players:4,rng:seedRng(seed)});shared.raidTimed=true;shared.kraken=true;shared.arcanaTier='standard';
  const crew=group?['vasa','swallow','ranger','beagle']:['fancy','bounty','mary-celeste','palatine'];
  const rooms=ships.map(id=>{
    const members=crew.map((shipId,i)=>({id:'seat'+i,shipId:i===focus?id:shipId}));
    return {id,rand:seedRng(seed+75),members,status:'playing',triggers:0,now:0,
      raid:{competitive:true,fleetVersion:1,cannonRules:RAID_CANNON_FIELD,
        multipliers:members.map(m=>raidShipMultiplier(m.shipId)),cannonRatings:[1000,1000,1000,1000],
        oil:Array(4).fill(RAID_OIL_MS),initialOil:Array(4).fill(RAID_OIL_MS)}};
  });
  for(let n=0;!shared.over&&rooms.some(r=>r.status==='playing');n++){
    assert.ok(n<60,'sortie failed to end');
    const st=startPoolRound(shared);
    for(const r of rooms.filter(r=>r.status==='playing')){
      r.match={...shared,round:{...st,events:[...st.events]}};
      startCompetitionRound(r,r.rand);
      if(!r.raid.clock)startRaidClock(r,r.now);
      else advanceRaidClock(r,r.now,raidClockSnapshot(r,r.now),'next',[]);
    }
    while(st.phase!=='over'&&rooms.some(r=>r.status==='playing')){
      const seat=st.turn, pos=st.events.length;
      const a=chooseAction(st,seat,{rating:group?1250:1100,random:bots[seat]});
      const move=a.type==='play'?Rules.play(st,seat,a.ids,a.kind):Rules[a.type](st,seat,a.id);
      assert.ok(move.ok,JSON.stringify(a));syncHanPool(shared);
      for(const r of rooms.filter(r=>r.status==='playing')){
        const prev=r.match.round.events, events=st.events.slice(pos).map(e=>({...e}));
        r.now+=a.type==='play'?3500:1000;
        const clock=raidClockSnapshot(r,r.now);
        if(!clock.remainingMs){r.status='finished';continue;}
        r.match.round={...st,events:prev.concat(events)};
        const used=!!r.raid.competition.fleetUsed?.includes(focus);
        recordCompetitionAction(r,seat,events,r.rand,a.type);
        creditRaidCannon(r,pos);
        if(!used&&r.raid.competition.fleetUsed?.includes(focus))r.triggers++;
        advanceRaidClock(r,r.now,clock,'action',events);
      }
    }
    if(st.phase==='over'){
      settlePoolRound(shared);
      for(const r of rooms.filter(r=>r.status==='playing')){
        r.match={...shared,round:r.match.round};finishCompetitionRound(r);
      }
    }
  }
  for(const r of rooms){
    const s=result[r.id],damage=r.raid.cannonTotals?.[focus]??0;
    s.active+=Number(r.triggers>0);s.triggers+=r.triggers;s.damage+=damage;s.groups[group]+=damage;
  }
}
console.log(JSON.stringify({runs,groupSize:runs/2,ships:result},null,2));
