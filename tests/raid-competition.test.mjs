import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyCompetitionPenalties,competitionReward,competitionView,finishCompetitionRound,jackpotChance,recordCompetitionAction,recordCompetitionFieldClear,salvoHoldMs,startCompetitionRound} from '../server/raid-competition.mjs';

const card=(num,major=false,suit='wand')=>({id:major?'a'+num:suit+num,num,major,suit:major?'arcana':suit});
const p=(kind,num,{seat=0,major=false,length=1}={})=>({type:'play',by:seat,kind,cards:Array.from({length},(_,i)=>card(num,major,['wand','sword','coin','cup','arcana'][i]))});
const action=(r,i,events,type='play')=>recordCompetitionAction(r,i,events,()=>.99,type);
const newRoom=(humans=4)=>{
  const room={status:'playing',members:Array.from({length:4},(_,i)=>({id:i<humans?'user'+i:null})),
    raid:{competitive:true,oil:Array.from({length:humans},()=>140000),initialOil:Array.from({length:humans},()=>160000)},
    match:{raidTimed:true,played:0,round:{phase:'play',players:Array.from({length:4},()=>({hand:Array(5).fill(card(2))}))}}};
  startCompetitionRound(room,()=>0);
  return room;
};
const cue=(r,kind,extra={})=>r.raid.competition.event={kind,sequence:1,state:'pending',previewing:true,...extra};
const end=(r,winner)=>{r.match.round.phase='over';r.match.round.winner=winner;finishCompetitionRound(r);};
const next=(r,number,random=()=>.99)=>{r.match.round.phase='play';r.match.played=number-1;startCompetitionRound(r,random);};

test('all eligible humans feed the same pot; every round goes to one top player, never CPU',()=>{
 const r=newRoom(3);
 action(r,0,[p('normal',12,{major:true})]);
 action(r,1,[p('normal',14,{seat:1,major:true})]);
 action(r,3,[p('role',7,{seat:3,major:true,length:5})]);
 assert.equal(r.raid.competition.pot,10);assert.equal(r.raid.competition.roles,0);
 end(r,2);finishCompetitionRound(r);
 assert.deepEqual(r.raid.competition.normal,[0,0,10,0]);
 next(r,2);action(r,0,[p('normal',12,{major:true})]);end(r,3);
 assert.deepEqual(r.raid.competition.normal,[0,0,10,0]);
 r.raid.oil[2]=0;assert.equal(competitionReward(r,2).total,0);
});
test('wave cue is on the play; an early real 5 counters and adds to the pot',()=>{
 const r=newRoom();r.raid.competition.heat=4;
 const move=p('normal',5);
 recordCompetitionAction(r,0,[move,{type:'skip'}],()=>0,'play');
 assert.equal(move.raidTone,'wave');
 assert.equal(r.raid.competition.event.previewing,true);
 action(r,1,[p('normal',5,{seat:1}),{type:'skip'}]);
 assert.equal(r.raid.competition.event.state,'great');
 assert.equal(r.raid.competition.event.early,true);
 assert.equal(r.raid.competition.pot,20);
});
test('4 hazards apply different outcomes; 11 reversals in either direction work',()=>{
 const c=kind=>{const r=newRoom();cue(r,kind,{previewing:false,moves:1});return r;};
 const w=c('wave');action(w,0,[p('normal',7)]);assert.deepEqual(applyCompetitionPenalties(w),{distancePenalty:0,distanceHold:0});assert.equal(w.raid.oil[0],134000);
 const x=c('rush');action(x,0,[p('normal',7)]);assert.deepEqual(applyCompetitionPenalties(x),{distancePenalty:8000,distanceHold:0});assert.deepEqual(applyCompetitionPenalties(x),{distancePenalty:0,distanceHold:0});
 const y=c('rush');action(y,0,[p('normal',8),{type:'cut'}]);assert.equal(y.raid.competition.event.state,'great');assert.deepEqual(applyCompetitionPenalties(y),{distancePenalty:0,distanceHold:6000});
 const u=c('undertow');u.raid.competition.pot=25;u.raid.competition.normal[0]=40;
 action(u,0,[p('normal',7)]);assert.equal(u.raid.competition.pot,0);assert.equal(u.raid.competition.normal[0],40);
 const b=c('undertow');action(b,0,[p('normal',11),{type:'back',on:false}]);assert.equal(b.raid.competition.event.state,'great');
});
test('the first actual field clear reveals a forecast, and the next expires it',()=>{
 const r=newRoom(3);
 const event=cue(r,'wave');
 for(let i=0;i<8;i++)action(r,0,[p('normal',7)]);
 assert.equal(event.previewing,true);
 recordCompetitionFieldClear(r,[{type:'clear',by:0}],()=>.99);
 assert.equal(event.previewing,false);assert.equal(event.state,'pending');assert.equal(event.untilClear,true);
 for(let i=0;i<12;i++)action(r,0,[p('normal',7)]);
 assert.equal(event.state,'pending');
 recordCompetitionFieldClear(r,[{type:'clear',by:3}],()=>.99);
 assert.equal(event.state,'missed');
 applyCompetitionPenalties(r);
 assert.deepEqual(r.raid.oil,[134000,134000,134000]);
});
test('a valid counter wins even on the move that clears the field',()=>{
 const r=newRoom();const event=cue(r,'rush',{previewing:false,untilClear:true});
 action(r,0,[p('normal',8),{type:'cut'},{type:'clear',by:0}]);
 assert.equal(event.state,'great');
 assert.equal(applyCompetitionPenalties(r).distancePenalty,0);
});
test('only a failed giant wave rolls for an eligible deck fish; it is private and lasts through clears',()=>{
 const r=newRoom(3);r.match.round.players[0].hand.push(card(3));r.match.round.players[1].hand.push(card(4));
 cue(r,'undertow',{previewing:false,untilClear:true});
 recordCompetitionFieldClear(r,[{type:'clear',by:1}],()=>0);
 assert.equal(r.raid.competition.deckFish,undefined);
 cue(r,'wave',{previewing:false,untilClear:true});
 recordCompetitionFieldClear(r,[{type:'clear',by:1}],()=>.3);
 assert.equal(r.raid.competition.deckFish,undefined);
 cue(r,'rush',{previewing:false,untilClear:true});
 recordCompetitionFieldClear(r,[{type:'clear',by:1}],()=>0);
 const fish=r.raid.competition.deckFish;
 assert.equal(fish.targetSeat,2);assert.equal(fish.state,'pending');
 assert.equal(competitionView(r,0,n=>n).deckFish,undefined);
 assert.equal(competitionView(r,2,n=>n).deckFish.privateDeck,true);
 recordCompetitionFieldClear(r,[{type:'clear',by:1}],()=>0);
 assert.equal(fish.state,'pending');assert.equal(r.raid.competition.event.state,'missed');
 action(r,0,[p('normal',13),{type:'lock',suit:'wand'}]);
 assert.equal(fish.state,'great');assert.equal(fish.matching,true);
 cue(r,'wave',{previewing:false,untilClear:true});
 recordCompetitionFieldClear(r,[{type:'clear',by:1}],()=>0);
 assert.equal(r.raid.competition.deckFish,fish,'maximum one fish per deal');
 next(r,2);assert.equal(r.raid.competition.deckFish,undefined);
});
test('only the captain sees the fish; any human can lock, matching doubles the oil, and only live seats recover',()=>{
 const r=newRoom(3);r.raid.oil[2]=0;cue(r,'school',{targetSeat:0,suit:'wand'});
 const v=i=>competitionView(r,i,n=>n);
 assert.equal(v(0).encounter.privateDeck,true);assert.equal(v(1).encounter,undefined);
 const other=structuredClone(r);
 action(other,1,[p('normal',13,{seat:1}),{type:'lock',suit:'cup'}]);applyCompetitionPenalties(other);
 assert.deepEqual(other.raid.oil,[146000,146000,0]);
 action(r,1,[p('normal',13,{seat:1}),{type:'lock',suit:'wand'}]);assert.equal(v(0).encounter.state,'great');
 assert.equal(v(1).encounter,undefined);applyCompetitionPenalties(r);
 assert.deepEqual(r.raid.oil,[152000,152000,0]);
});
test('fish reward and crashing wave oil cost both apply on the same clearing move',()=>{
 const r=newRoom();
 cue(r,'wave',{previewing:false,untilClear:true});
 r.raid.competition.deckFish={kind:'school',sequence:2,targetSeat:0,suit:'wand',state:'pending'};
 action(r,0,[p('normal',13),{type:'lock',suit:'wand'},{type:'clear',by:0}]);
 assert.equal(r.raid.competition.deckFish.state,'great');
 assert.equal(r.raid.competition.event.state,'missed');
 applyCompetitionPenalties(r);
 assert.deepEqual(r.raid.oil,[146000,146000,146000,146000]);
});
test('going out still wins immediately; a late omen is cancelled rather than penalized',()=>{
 const r=newRoom();cue(r,'wave',{previewing:false,moves:1});r.match.round.phase='over';action(r,0,[p('normal',5,{major:true}),{type:'win',by:0}]);
 end(r,0);assert.equal(r.raid.competition.event,undefined);assert.deepEqual(applyCompetitionPenalties(r),{distancePenalty:0,distanceHold:0});
 assert.equal(competitionReward(r,0).total,5);
});
test('only round 4 draws JP; accepted cards from any human accrue, then only top receives, over normal cap',()=>{
 const r=newRoom();let draws=0;const roll=()=>{draws++;return 0;};
 for(let n=1;n<=3;n++){
  next(r,n,roll);for(let i=0;i<4;i++)action(r,i,[p('role',9,{seat:i,length:5})]);end(r,0);
 }
 assert.equal(draws,0);assert.ok(jackpotChance(4)>jackpotChance(1));
 next(r,4,roll);assert.equal(draws,1);assert.equal(r.raid.competition.jp,'active');
 r.raid.competition.normal[1]=145;
 action(r,2,[p('call',7,{seat:2,length:4,major:true})]);
 action(r,1,[p('normal',5,{seat:1})]);
 end(r,1);finishCompetitionRound(r);
 assert.deepEqual(competitionReward(r,1),{normal:150,bonus:25,total:175});
 assert.equal(competitionReward(r,2).total,0);assert.equal(r.raid.competition.jp,'won');
 assert.deepEqual(competitionView(r,1,n=>(n+3)%4).jackpotResult,{round:4,winner:0,points:25});
 assert.deepEqual(competitionView(r,0,n=>n).jackpot,{state:'won',points:25});
 next(r,5,roll);assert.equal(draws,1);assert.equal(competitionView(r,1,n=>n).jackpot,undefined);
 assert.deepEqual(competitionView(r,2,n=>(n+2)%4).jackpotResult,{round:4,winner:3,points:25});
});

test('five-minute distance clock: a counter freezes distance for 6 control seconds, not the personal oil',()=>{
 const r=newRoom();r.match.round.turn=0;
 r.match.round.phase='arrange'; // active human choice
 r.raid.oil=[360000,360000,360000,360000];
 r.raid.closesAt=999000;
 startRaidClock(r,0);assert.equal(raidClockSnapshot(r,0).totalMs,300000);
 assert.equal(raidClockExpiry(r),300700);
 cue(r,'rush');action(r,0,[p('normal',8),{type:'cut'}]);
 advanceRaidClock(r,700,raidClockSnapshot(r,700),'action',[]);
 const start=1400;
 assert.equal(raidClockExpiry(r),start+306000);
 assert.equal(oilAt(r,start+4000,0).remainingMs,356000);
 assert.equal(raidClockSnapshot(r,start+4000).remainingMs,300000);
 assert.equal(raidClockSnapshot(r,start+4000).distanceHoldMs,2000);
 advanceRaidClock(r,start+4000,raidClockSnapshot(r,start+4000),'action',[]);
 assert.equal(raidClockSnapshot(r,start+6700).remainingMs,300000);
 assert.equal(raidClockSnapshot(r,start+8700).remainingMs,298000);
 cue(r,'rush',{previewing:false,moves:1});action(r,0,[p('normal',7)]);
 advanceRaidClock(r,start+8700,raidClockSnapshot(r,start+8700),'action',[]);
 assert.equal(raidClockSnapshot(r,start+8700).remainingMs,290000);
});

import {advanceRaidClock,raidClockExpiry,raidClockSnapshot,startRaidClock} from '../server/raid-clock.mjs';
import {oilAt} from '../server/raid-oil.mjs';


test('human flush cannon holds longer and a five-card hit cancels the charge',()=>{
 const r=newRoom(3);
 cue(r,'rush',{previewing:false,moves:3});
 action(r,3,[p('role',7,{seat:3,length:5})]);
 assert.deepEqual(applyCompetitionPenalties(r),{distancePenalty:0,distanceHold:0});
 action(r,0,[{...p('role',7,{length:5}),role:{rank:2,tb:[10]}}]);
 assert.equal(r.raid.competition.event.state,'great');
 assert.deepEqual(applyCompetitionPenalties(r),{distancePenalty:0,distanceHold:10000,stackSalvo:true});
 cue(r,'rush',{previewing:false,moves:3});
 action(r,0,[p('normal',8),{type:'cut'}]);
 action(r,0,[{...p('call',9,{length:4}),role:{rank:6,tb:[15]}}]);
 assert.deepEqual(applyCompetitionPenalties(r),{distancePenalty:0,distanceHold:12000,stackSalvo:true});
});

test('salvos follow actual five-card hand strength, with a royal correctly derived from stored rank',()=>{
 const ranks=[{rank:1},{rank:2},{rank:3},{rank:4},{rank:5},{rank:7},{rank:6,tb:[14]},{rank:6,tb:[15]}];
 assert.deepEqual(ranks.map(salvoHoldMs),[5000,6000,7000,8000,9000,10000,11000,12000]);
});

test('JP lets a whole fourth deal run without approach; oil still burns and fifth deal resumes',()=>{
 const r=newRoom(); r.match.round.phase='arrange';r.match.round.turn=0;
 r.raid.competition.roles=4;r.raid.closesAt=1000000;
 startRaidClock(r,0);r.raid.clock.remainingMs=20000;
 const before=raidClockSnapshot(r,700);
 r.match.played=3;startCompetitionRound(r,()=>0);
 advanceRaidClock(r,700,before,'next',[]);
 assert.equal(raidClockExpiry(r),null);
 assert.equal(raidClockSnapshot(r,41400).remainingMs,32000);
 assert.equal(oilAt(r,41400,0).remainingMs,100000);
 r.match.round.phase='over';r.match.round.winner=0;
 const endClock=raidClockSnapshot(r,41400);
 finishCompetitionRound(r);advanceRaidClock(r,41400,endClock,'action',[]);
 r.match.played=4;r.match.round.phase='arrange';startCompetitionRound(r,()=>0);
 advanceRaidClock(r,42000,raidClockSnapshot(r,42000),'next',[]);
 assert.equal(raidClockExpiry(r),74700);
});

test('two valid five-card plays add only earned pause to the unspent hold',()=>{
 const r=newRoom();r.match.round.phase='arrange';r.match.round.turn=0;startRaidClock(r,0);
 const base=raidClockSnapshot(r,700);
 const play1={...p('role',7,{length:5}),role:{rank:2,tb:[11]}};
 action(r,0,[play1]);advanceRaidClock(r,700,base,'action',[play1]);
 assert.equal(raidClockSnapshot(r,7300).distanceHoldMs,4000); // 4.6s grace, then used 2s
 const play2={...p('role',9,{length:5}),role:{rank:3,tb:[9]}};
 const prev=raidClockSnapshot(r,7300);
 action(r,0,[play2]);advanceRaidClock(r,7300,prev,'action',[play2]);
 assert.equal(raidClockSnapshot(r,7300).distanceHoldMs,11000);
});

test('departure fixes the shared time and starting distance to the number of humans, not CPU seats',()=>{
 for (const [count,min,meters] of [[1,2,192],[2,3,288],[3,4,384],[4,5,480]]){
  const r=newRoom(count);
  r.match.round.phase='arrange';r.match.round.turn=0;r.raid.closesAt=999000;
  r.raid.oil=Array(count).fill(360000);
  r.raid.initialOil=[...r.raid.oil];
  startRaidClock(r,0);
  const clock=raidClockSnapshot(r,0);
  assert.equal(clock.totalMs,min*60000);
  assert.equal(clock.remainingMs,min*60000);
  assert.equal(raidClockDisplay(anchorRaidClock(clock,0),0).distanceM,meters);
  r.raid.oil[count-1]=0;
  advanceRaidClock(r,800,raidClockSnapshot(r,800),'action',[]);
  assert.equal(raidClockSnapshot(r,800).totalMs,min*60000);
 }
 const short=newRoom(3);
 short.raid.oil=[10000,10000,10000];
 startRaidClock(short,0);
 const clock=raidClockSnapshot(short,0);
 assert.equal(clock.totalMs,240000);
 assert.equal(clock.remainingMs,30000);
 assert.equal(raidClockDisplay(anchorRaidClock(clock,0),0).distanceM,48);
});

import {anchorRaidClock,raidClockDisplay} from '../public/js/kingdomTable/raidClockView.js';

test('an unclaimed barrel persists across deals and costs nothing to ignore',()=>{
 const r=newRoom();
 recordCompetitionAction(r,0,[p('normal',7)],()=>0,'play');
 assert.deepEqual(competitionView(r,0,n=>n).barrel,{state:'pending',round:1,id:1});
 recordCompetitionFieldClear(r,[{type:'clear',by:3}],()=>.99);
 action(r,3,[p('normal',7,{seat:3,length:3})]);
 assert.equal(r.raid.competition.barrel.state,'pending');
 end(r,0);
 assert.equal(competitionView(r,0,n=>n).barrel.state,'pending');
 assert.equal(competitionReward(r,0).total,0);
 assert.deepEqual(r.raid.oil,[140000,140000,140000,140000]);
 next(r,2);
 assert.deepEqual(competitionView(r,0,n=>n).barrel,{state:'pending',round:2,id:1});
 const other=newRoom();
 recordCompetitionAction(other,0,[p('normal',7)],()=>.4,'play');
 recordCompetitionAction(other,0,[p('normal',7)],()=>0,'play');
 assert.equal(other.raid.competition.barrel,undefined,'a missed draw cannot be rerolled');
});
test('barrel goes to the first live human pair: personal oil, round-winner pot, even as a last play',()=>{
 const r=newRoom(3);
 recordCompetitionAction(r,0,[p('normal',7)],()=>0,'play');
 action(r,3,[p('normal',9,{seat:3,length:2})]); // CPU
 r.raid.oil[0]=0;
 action(r,0,[p('normal',9,{length:2})]); // departed
 action(r,2,[p('normal',9,{seat:2,length:3})]);
 assert.equal(r.raid.competition.barrel.state,'pending');
 r.raid.oil[2]=155000;
 action(r,2,[p('normal',9,{seat:2,length:2})]);
 action(r,1,[p('normal',9,{seat:1,length:2})]);
 assert.equal(r.raid.competition.pot,15);
 applyCompetitionPenalties(r);applyCompetitionPenalties(r);
 assert.deepEqual(r.raid.oil,[0,140000,160000]);
 assert.deepEqual(competitionView(r,2,n=>n).barrel,{state:'great',round:1,id:1,points:15,own:true,oilMl:5});
 assert.deepEqual(competitionView(r,1,n=>n).barrel,{state:'great',round:1,id:1,points:15,own:false});
 end(r,1);
 assert.equal(competitionReward(r,1).total,15);
 assert.equal(competitionReward(r,2).total,0);
 const last=newRoom();
 recordCompetitionAction(last,0,[p('normal',7)],()=>0,'play');
 last.raid.competition.pot=145;
 last.match.round.phase='over';
 action(last,0,[p('normal',9,{length:2}),{type:'win',by:0}]);
 end(last,0);
 assert.equal(last.raid.competition.barrel.points,5);
 assert.equal(competitionReward(last,0).total,150);
});


test('only an actual giant wave or whirlpool washes an unclaimed barrel away',()=>{
 for(const hazard of ['wave','rush','undertow']){
   const r=newRoom();
   recordCompetitionAction(r,0,[p('normal',7)],()=>0,'play');
   const event=cue(r,hazard);
   recordCompetitionFieldClear(r,[{type:'clear'}],()=>.99);
   assert.equal(event.untilClear,true);
   assert.equal(r.raid.competition.barrel.state,'pending','the warning alone does not consume the barrel');
   recordCompetitionFieldClear(r,[{type:'clear'}],()=>.99);
   assert.equal(r.raid.competition.barrel.state,'swept');
   assert.equal(competitionView(r,0,n=>n).barrel.sweptBy,hazard);
   action(r,0,[p('normal',9,{length:2})]);
   assert.equal(r.raid.competition.pot,0,'a later pair cannot recover the swept barrel');
   next(r,2);
   assert.equal(r.raid.competition.barrel,undefined);
 }
 const saved=newRoom();
 recordCompetitionAction(saved,0,[p('normal',7)],()=>0,'play');
 cue(saved,'rush',{previewing:false,untilClear:true});
 action(saved,0,[p('normal',8),{type:'cut'},{type:'clear'}]);
 assert.equal(saved.raid.competition.event.state,'great');
 assert.equal(saved.raid.competition.barrel.state,'pending');
});
