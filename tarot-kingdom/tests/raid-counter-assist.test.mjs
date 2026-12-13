import assert from 'node:assert/strict';
import {test} from 'node:test';
import {creditRaidCannon,raidFinishGuard} from '../server/kraken-raid.mjs';
import {recordCompetitionAction,startCompetitionRound} from '../server/raid-competition.mjs';
import {RAID_CANNON_FIELD} from '../server/raid-damage.mjs';
const card=(num,id='card')=>({id,num,suit:'cup',major:false});
function voyage(n=4){
  const room={members:Array.from({length:4},(_,i)=>({id:i<n?'s'+i:null})),status:'playing',
    match:{played:0,roundIndex:0,repeats:0,rounds:4,round:{events:[],phase:'play',players:Array.from({length:4},()=>({hand:[]}))}},
    raid:{fleetVersion:1,counterAssists:true,dealerCycle:true,finalDealerJackpot:true,competitive:true,oil:Array(n).fill(100000),multiplier:100,cannonRules:RAID_CANNON_FIELD}};
  startCompetitionRound(room,()=>.99);return room;
}
function counter(room,kind,seat,num,extra){
  room.raid.competition.event={state:'pending',previewing:true,kind};
  const events=[{type:'play',kind:'normal',by:seat,cards:[card(num)]},{type:extra,by:seat}];
  room.match.round.events.push(...events);
  recordCompetitionAction(room,seat,events,()=>.99,'play');
}
function fire(room,seat,num,kind='normal'){
  const events=room.match.round.events,from=events.length;
  events.push({type:'play',kind,by:seat,cards:[card(num,'next'+from)]});
  if(kind==='normal')events.push({type:'clear',by:seat});
  creditRaidCannon(room,from);
  return events.at(-1);
}
test('real success only, each other human gets one hit; pass, CPU, oil-out, solo and legacy never arm',()=>{
  for(const [kind,num,fx] of [['wave',5,'skip'],['rush',8,'cut'],['undertow',11,'back']]){
    const r=voyage(3);r.raid.oil[2]=0;
    counter(r,kind,0,num,'pass');assert.equal(r.raid.competition.armedAfter,undefined);
    counter(r,kind,3,num,fx);assert.equal(r.raid.competition.armedAfter,undefined);
    counter(r,kind,0,num,fx);counter(r,kind,0,num,fx);
    assert.deepEqual(Object.keys(r.raid.competition.armedAfter),['1']);
    assert.equal(fire(r,0,12).raidCrewBonus,undefined);
    const copy=JSON.parse(JSON.stringify(r));
    const event=fire(copy,1,12,'role');assert.ok(event.raidCrewBonus>0);
    const damage=copy.raid.cannonTotals[1];
    creditRaidCannon(copy,0);assert.equal(copy.raid.cannonTotals[1],damage);
    assert.equal(fire(copy,1,12).raidCrewBonus,undefined);
  }
  const solo=voyage(1);counter(solo,'wave',0,5,'skip');assert.equal(solo.raid.competition.armedAfter,undefined);
  const old=voyage();delete old.raid.counterAssists;counter(old,'wave',0,5,'skip');assert.equal(old.raid.competition.armedAfter,undefined);
});
test('bonus respects cap and deal boundary, and five-card charge can prepare the crew',()=>{
  const r=voyage(2),e={type:'play',kind:'role',role:{rank:2,tb:[9]},by:0,cards:[3,4,5,6,7].map(n=>card(n,'role'+n))};
  r.raid.competition.event={kind:'rush',state:'pending',previewing:true};
  r.match.round.events.push(e);recordCompetitionAction(r,0,[e],()=>.99,'play');
  assert.ok(r.raid.competition.event.crewReady);
  r.raid.multiplier=10000;
  assert.equal(fire(r,1,21).raidDamage,999);assert.equal(r.raid.competition.armedAfter[1],undefined);
  counter(r,'wave',0,5,'skip');r.match.played++;startCompetitionRound(r,()=>.99);
  assert.equal(r.raid.competition.armedAfter,undefined);
});

test('world-event settlement discards an armed shot without firing',()=>{
  const room=voyage(2);
  counter(room,'wave',0,5,'skip');room.status='finished';
  raidFinishGuard(room);
  assert.equal(room.raid.competition.armedAfter,undefined);
  assert.equal(room.raid.cannonTotals,undefined);
});
