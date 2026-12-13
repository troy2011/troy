import assert from 'node:assert/strict';
import {test} from 'node:test';
import {creditRaidCannon} from '../server/kraken-raid.mjs';
import {recordCompetitionAction,startCompetitionRound} from '../server/raid-competition.mjs';
import {RAID_CANNON_FIELD} from '../server/raid-damage.mjs';

const card=(num,id)=>({id,num,suit:'cup',major:false});
function voyage(n=2){
  const room={members:Array.from({length:4},(_,i)=>({id:i<n?'s'+i:null})),status:'playing',
    match:{played:0,roundIndex:0,repeats:0,rounds:4,round:{events:[],phase:'play',players:Array.from({length:4},()=>({hand:[]}))}},
    raid:{interceptCannon:true,counterAssists:true,counterAssistPercent:50,fleetVersion:1,dealerCycle:true,finalDealerJackpot:true,
      competitive:true,oil:Array(n).fill(100000),multiplier:100,cannonRules:RAID_CANNON_FIELD}};
  startCompetitionRound(room,()=>.99);return room;
}
const play=(by,n,id)=>({type:'play',by,kind:'normal',cards:[card(n,id)]});
function accept(r,by,ev){
  const q=r.match.round,from=q.events.length;
  q.events.push(...ev);recordCompetitionAction(r,by,ev,()=>.99,'play');creditRaidCannon(r,from);return ev;
}
const cue=(r,kind)=>r.raid.competition.event={state:'pending',previewing:true,kind};

test('successful wave and vortex fire an immediate separate shot, keep the field bank and have no self carryover',()=>{
  for(const [kind,num,fx] of [['wave',5,'skip'],['undertow',11,'back']]){
    const r=voyage(1);cue(r,kind);
    const [hit]=accept(r,0,[play(0,num,'counter'),{type:fx,by:0}]);
    assert.equal(hit.raidIntercept,true);assert.equal(hit.raidDamage,12);
    assert.equal(r.raid.cannonBases[0],0);
    creditRaidCannon(r,0);assert.equal(r.raid.cannonTotals[0],12);
    const next=accept(r,0,[play(0,8,'later'),{type:'cut',by:0},{type:'clear',by:0}]).at(-1);
    assert.equal(next.raidDamage,num+8);assert.equal(next.raidIntercept,undefined);
  }
});
test('charge counter converts the existing eight clear or five-card shot once; stronger pending boost wins',()=>{
  for(const role of [false,true]){
    const r=voyage();r.match.round.events.push(play(1,4,'prior'));cue(r,'rush');
    r.raid.competition.armedAfter={0:0};
    const events=role?[{type:'play',by:0,kind:'role',role:{rank:2,tb:[9]},cards:[3,4,5,6,7].map(n=>card(n,'r'+n))}]:
      [play(0,8,'eight'),{type:'cut',by:0},{type:'clear',by:0}];
    accept(r,0,events);const shots=events.filter(e=>e.raidDamage);
    assert.equal(shots.length,1);assert.equal(shots[0].raidIntercept,true);
    const base=role?25:12;
    assert.equal(shots[0].raidDamage,base+Math.floor(base*.5));
    assert.equal(r.raid.cannonBases[0],base);assert.equal(r.raid.cannonTotals[0],shots[0].raidDamage);
    assert.equal(r.raid.competition.armedAfter[0],undefined);
    const resumed=structuredClone(r);creditRaidCannon(resumed,0);
    assert.deepEqual(resumed.raid.cannonTotals,r.raid.cannonTotals);
  }
});
test('counter without a partner uses its own converted-hit rate; a capped shot stays capped',()=>{
  for(const mult of [100,10000]){
    const r=voyage(1);r.raid.multiplier=mult;cue(r,'rush');
    const shot=accept(r,0,[play(0,8,'eight'),{type:'cut',by:0},{type:'clear',by:0}]).at(-1);
    assert.equal(shot.raidDamage,mult===100?10:999);
    assert.equal(shot.raidIntercept,true);assert.equal(shot.raidCrewBonus,undefined);
  }
});
test('ordinary cards, a failed cue, CPU, oil-out and already-launched legacy tables do not gain intercepts',()=>{
  for(const which of ['plain','miss','cpu','gone','old']){
    const r=voyage(2),seat=which==='cpu'?3:0;
    if(which!=='plain')cue(r,'wave');
    if(which==='old')delete r.raid.interceptCannon;
    if(which==='gone')r.raid.oil[seat]=0;
    const events=accept(r,seat,[play(seat,5,'five'),{type:which==='miss'?'pass':'skip',by:seat}]);
    assert.equal(events[0].raidIntercept,undefined);assert.equal(events[0].raidDamage,undefined);
  }
});
test('a later successful counter keeps a previous paid event and another shooter separate',()=>{
  const r=voyage();
  const old=accept(r,1,[play(1,10,'before'),{type:'clear',by:1}]).at(-1);
  cue(r,'wave');const hit=accept(r,0,[play(0,5,'now'),{type:'skip',by:0}])[0];
  assert.equal(old.raidDamage,10);assert.equal(old.raidIntercept,undefined);
  assert.equal(hit.raidDamage,12);assert.deepEqual(r.raid.cannonTotals.slice(0,2),[12,10]);
});

test('a recovered barrel readies only active partners once, including when the same pair counters a wave',()=>{
  for(const n of [1,4]){
    const r=voyage(n),c=r.raid.competition;
    r.raid.barrelAssists=true;
    if(n===4)r.raid.oil[3]=0;
    const pair={type:'play',by:0,kind:'normal',cards:[card(5,'one'),card(5,'two')]};
    c.barrel={state:'pending',born:c.round};cue(r,'wave');
    accept(r,0,[pair,{type:'skip',by:0}]);
    assert.equal(c.barrel.state,'great');
    assert.equal(pair.raidDamage,12);
    assert.deepEqual(Object.keys(c.armedAfter??{}),n===1?[]:['1','2']);
    if(n===4){
      const shot=accept(r,1,[play(1,8,'eight'),{type:'cut',by:1},{type:'clear',by:1}]).at(-1);
      assert.equal(shot.raidDamage,27);
      assert.equal(shot.raidCrewBonus,9);
      assert.deepEqual(Object.keys(c.armedAfter),['2']);
      creditRaidCannon(r,0);
      assert.deepEqual(r.raid.cannonTotals.slice(0,2),[12,27]);
      assert.equal(accept(r,1,[play(1,8,'again'),{type:'clear',by:1}]).at(-1).raidCrewBonus,undefined);
    }
  }
});
test('a collected barrel alone prepares partners without firing the picker, and a swept barrel prepares nobody',()=>{
  for(const state of ['pending','swept']){
    const r=voyage(2),c=r.raid.competition;
    r.raid.barrelAssists=true;c.barrel={state,born:c.round};
    const pair={type:'play',kind:'normal',by:0,cards:[card(4,'one'),card(4,'two')]};
    accept(r,0,[pair]);
    assert.equal(pair.raidDamage,undefined);
    assert.deepEqual(Object.keys(c.armedAfter??{}),state==='pending'?['1']:[]);
  }
});
