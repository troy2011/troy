import test from 'node:test';
import assert from 'node:assert/strict';
import {startsRaidLv2,startLevelTwoRound,recordLevelTwoMove,finishLevelTwoRound,levelTwoEncounterView,spendLevelTwoRush,RAID_LV2_TUNING} from '../server/raid-level-two.mjs';
import {competitionView,competitionReward,settleCrewPrize} from '../server/raid-competition.mjs';
import {raidClockSnapshot,raidClockExpiry} from '../server/raid-clock.mjs';
import {anchorRaidClock,raidClockDisplay} from '../public/js/kingdomTable/raidClockView.js';
import {raidFieldShots} from '../server/raid-damage.mjs';

const none=()=>.99;
function voyage(enabled=true){
  const c={round:2,sequence:0};
  const room={status:'playing',raid:{levelTwoRules:enabled?1:0,competition:c},match:{round:{phase:'play'}}};
  startLevelTwoRound(room,c,none);
  return [room,c];
}
const play=(r,c,suit,num=7,extra=[],major=false)=>{
  const p={type:'play',kind:'normal',by:0,cards:[{id:suit+num,suit,num,major}]};
  return [recordLevelTwoMove(r,c,[p,...extra],p),p];
};
function next(r,c,random=none){
  finishLevelTwoRound(r,c,6000);c.round++;startLevelTwoRound(r,c,random);
}
test('new ordinary competitive Lv2 only',()=>{
  assert.ok(startsRaidLv2({level:2,competitive:true}));
  for(const raid of [{level:1,competitive:true},{level:3,competitive:true},{level:2},{level:2,competitive:true,crimson:true}])assert.equal(startsRaidLv2(raid),false);
  assert.equal(voyage(false)[1].lv2,undefined);
});
test('red is right eye; yellow is left; one eye is not success and forces a vortex on the next deal',()=>{
  const [r,c]=voyage();
  play(r,c,'wand');play(r,c,'wand');play(r,c,'cup');
  assert.deepEqual(c.lv2.primary.eyes,['rightEye']);
  assert.equal(c.lv2.successes,0);
  next(r,c);assert.equal(levelTwoEncounterView(c).kind,'undertow');
  assert.equal(c.lv2.primary.kind,'eyes');
  play(r,c,'sword');
  assert.equal(c.lv2.primary.state,'great');
  assert.equal(c.lv2.successes,1);
});
test('both eyes in the same deal prevent guaranteed vortex and give white pursuit',()=>{
  const [r,c]=voyage();
  play(r,c,'wand');assert.deepEqual(play(r,c,'sword')[0],['eyes']);
  const [,white]=play(r,c,'arcana',4,[],true);
  assert.ok(white.raidLv2PursuitOnly);
  const [,ordinary]=play(r,c,'cup');
  assert.equal(ordinary.raidLv2PursuitOnly,undefined);
  assert.equal([...raidFieldShots([white],0,()=>true)][0][1],4);
  next(r,c);assert.equal(levelTwoEncounterView(c).kind,'arms');
});
test('two deals of eye failure trigger capped charge that five or 8-cut stops; no instant retreat penalty',()=>{
  const [r,c]=voyage();
  next(r,c);next(r,c);
  assert.equal(c.lv2.primary.kind,'rush');
  assert.equal(c.lv2.rushExtraMs,RAID_LV2_TUNING.rushExtraMs);
  assert.equal(c.distancePenalty,undefined);
  assert.equal(spendLevelTwoRush(r.raid,4000),RAID_LV2_TUNING.rushExtraMs-4000);
  const p={type:'play',kind:'role',cards:[{num:9,suit:'wand'}]};
  recordLevelTwoMove(r,c,[p],p,{five:true});
  assert.equal(c.lv2.rushExtraMs,0);
  assert.equal(c.lv2.primary.state,'great');
});
test('only matching arm color stops it; arm miss starts a wave, wave persists and stops with a real 5 skip',()=>{
  const [r,c]=voyage();
  play(r,c,'wand');play(r,c,'sword');next(r,c);
  assert.equal(c.lv2.primary.target,'leftArm'); // deterministic RNG
  play(r,c,'cup');
  next(r,c);next(r,c);
  assert.equal(c.lv2.wave.kind,'wave');assert.equal(c.lv2.wave.state,'pending');assert.equal(c.distancePenalty,undefined);
  next(r,c);assert.equal(c.lv2.wave.state,'pending');
  const [success]=play(r,c,'wand',5,[{type:'skip'}]);
  assert.ok(success.includes('wave'));assert.equal(c.oilDelta,undefined);
});
test('an unanswered wave keeps the existing 6-second oil loss',()=>{
  const [r,c]=voyage();
  c.lv2.wave={kind:'wave',state:'pending',lastRound:c.round};
  finishLevelTwoRound(r,c,6000);assert.equal(c.oilDelta,-6000);
});
test('vortex also rolls normally after a successful defense, suppressing damage until real 11-back or Major 20',()=>{
  const [r,c]=voyage();play(r,c,'wand');play(r,c,'sword');
  next(r,c,()=>0);assert.equal(c.lv2.vortex.kind,'undertow');
  const [,under]=play(r,c,'cup');assert.ok(under.raidSubmerged);
  assert.deepEqual([...raidFieldShots([under,{type:'clear',by:0}],0,()=>true)],[]);
  play(r,c,'sword',11);assert.equal(c.lv2.vortex.state,'pending');
  play(r,c,'arcana',20,[],true);assert.equal(c.lv2.vortex.state,'great');
  const [,after]=play(r,c,'cup');assert.equal(after.raidSubmerged,undefined);
});
test('JP clears carried hazards and its clock remains protected',()=>{
  const [r,c]=voyage();next(r,c);c.jp='active';c.round++;
  startLevelTwoRound(r,c,()=>0);assert.equal(levelTwoEncounterView(c),null);
});
test('server and display agree on doubled approach, automatic cap and exhaustion edge',()=>{
  const r={status:'playing',raid:{clock:{totalMs:50000,remainingMs:50000,anchorMs:1000,rushMs:10000}}};
  const start=anchorRaidClock(raidClockSnapshot(r,1000),0);
  assert.equal(raidClockSnapshot(r,6000).remainingMs,40000);
  assert.equal(raidClockDisplay(start,5000).leftMs,40000);
  assert.equal(raidClockSnapshot(r,16000).remainingMs,25000);
  assert.equal(raidClockDisplay(start,15000).leftMs,25000);
  assert.equal(raidClockExpiry(r),41000);
});
test('a wave and guaranteed next-deal vortex coexist; a 5 still dodges the wave',()=>{
  const [r,c]=voyage();
  delete c.lv2.primary;
  c.lv2.wave={kind:'wave',sequence:4,state:'pending',lastRound:c.round+1};
  next(r,c);
  const v=c.lv2.vortex;
  assert.equal(levelTwoEncounterView(c).wavePending,true);
  const [cleared]=play(r,c,'wand',5,[{type:'skip'}]);
  assert.deepEqual(cleared,['wave']);assert.equal(c.lv2.vortex,v);
  assert.equal(levelTwoEncounterView(c).wavePending,undefined);
  next(r,c);assert.equal(c.lv2.vortex,v);
});
test('a successful 5 on the closing action prevents the guaranteed dive; no event means no penalty',()=>{
  const [r,c]=voyage();delete c.lv2.primary;
  c.lv2.wave={kind:'wave',sequence:2,state:'pending',lastRound:c.round};
  r.match.round.phase='over';
  play(r,c,'coin',5,[{type:'skip'}]);
  next(r,c);assert.equal(c.lv2.vortex,undefined);
  c.lv2.hadCue=false;delete c.lv2.primary;delete c.lv2.wave;
  next(r,c);assert.equal(c.lv2.vortex,undefined);
});
import {advanceRaidClock,startRaidClock} from '../server/raid-clock.mjs';
import {oilAt,oilExpiry,chargeOil} from '../server/raid-oil.mjs';

function oilCrew(vortex=false){
 const [r,c]=voyage();
 r.members=[{id:'captain'},{id:'crew'}];
 r.raid.competitive=true;r.raid.closesAt=500000;r.raid.oil=[120000,120000];
 Object.assign(r.match.round,{turn:0,field:{plays:[]},players:[{hand:[]},{hand:[]}],events:[]});
 if(vortex)c.lv2.vortex={kind:'undertow',sequence:9,state:'pending',moves:8};
 return [r,c];
}

test('Lv2 whirlpool doubles only the active human’s real oil use and expires at the true oil edge',()=>{
 const [r]=oilCrew(true);startRaidClock(r,1000);
 const anchor=r.raid.clock.anchorMs;
 const read=oilAt(r,anchor+2500,0);
 assert.equal(read.remainingMs,115000);assert.equal(read.burnRate,2);
 assert.equal(oilAt(r,anchor+2500,1).remainingMs,120000);
 assert.equal(oilExpiry(r),anchor+60000);
 chargeOil(r,anchor+2500);
 assert.deepEqual(r.raid.oil,[115000,120000]);
});

test('switching at a vortex edge charges the previous state once, then switches the next turn rate',()=>{
 const [r,c]=oilCrew();startRaidClock(r,1000);
 const a=r.raid.clock.anchorMs+2000;
 c.lv2.vortex={kind:'undertow',sequence:9,state:'pending',moves:8};
 advanceRaidClock(r,a,raidClockSnapshot(r,a),'action',[]);
 assert.equal(r.raid.oil[0],118000);assert.equal(r.raid.clock.oilRate,2);
 const b=r.raid.clock.anchorMs+3000;
 c.lv2.vortex.state='great';
 advanceRaidClock(r,b,raidClockSnapshot(r,b),'action',[]);
 assert.equal(r.raid.oil[0],112000);assert.equal(r.raid.clock.oilRate,undefined);
 assert.equal(oilAt(r,r.raid.clock.anchorMs+1000,0).remainingMs,111000);
});

test('JP, unaffected raids, card-choice pauses and nonacting seats do not get doubled oil',()=>{
 const [r,c]=oilCrew(true);c.jp='active';
 startRaidClock(r,1000);assert.equal(r.raid.clock.oilRate,undefined);
 c.jp='missed';r.raid.levelTwoRules=undefined;delete c.lv2;
 startRaidClock(r,1000);
 assert.equal(oilAt(r,3700,0).remainingMs,118000);
 const [choice]=oilCrew(true);
 choice.raid.clock={totalMs:120000,remainingMs:120000,oilRate:2,choicePhase:'retrieve'};
 assert.equal(oilExpiry(choice),null);assert.equal(oilAt(choice,12000,0).remainingMs,120000);
});

test('3× charge distance agrees on server/client and stops oil charging when the ship is caught',()=>{
 const [r]=oilCrew(true);
 r.raid.clock={totalMs:100000,remainingMs:24000,anchorMs:1000,rushMs:35000,rushRate:3,oilRate:2,oilSeats:[0]};
 const c=raidClockSnapshot(r,1000);
 assert.equal(raidClockDisplay(anchorRaidClock(c,0),4000).leftMs,12000);
 assert.equal(raidClockSnapshot(r,5000).remainingMs,12000);
 assert.equal(raidClockExpiry(r),9000);
 chargeOil(r,15000);
 assert.deepEqual(r.raid.oil,[104000,120000]);
});

import {settleBroadsideDamage} from '../server/raid-broadside.mjs';

function tacticVoyage(){
 const [room,c]=voyage();room.raid.levelTwoTactics=1;return [room,c];
}

test('armor stores only the shooter’s damage; after a counter one white card per sailor releases it',()=>{
 const [r,c]=tacticVoyage();
 const [,guarded]=play(r,c,'cup');
 assert.ok(guarded.raidArmored);
 assert.equal(settleBroadsideDamage(r.raid,guarded,100),22);
 assert.equal(c.lv2.stock[0],78);
 play(r,c,'wand');
 assert.equal(c.lv2.opening,undefined); // one eye is not a successful defense
 play(r,c,'sword');
 assert.equal(c.lv2.opening.through,c.round+1);
 const [,white]=play(r,c,'arcana',5,[],true);
 assert.ok(white.raidBroadside);
 assert.equal(settleBroadsideDamage(r.raid,white,100),224);
 assert.equal(c.lv2.stock[0],0);
 const [,second]=play(r,c,'arcana',8,[],true);
 assert.equal(second.raidBroadside,undefined);
 const ally={type:'play',kind:'normal',by:1,cards:[{major:true,num:5}]};
 recordLevelTwoMove(r,c,[ally],ally);assert.ok(ally.raidBroadside);
});

test('a forced dive wipes reserve at the next deal and consumes only five real human plays',()=>{
 const [r,c]=tacticVoyage();c.lv2.stock={0:300};c.lv2.opening={through:c.round+1,used:[]};
 finishLevelTwoRound(r,c,6000);
 assert.equal(c.lv2.stock[0],300); // the ending deal's pending hit still settles
 c.round++;startLevelTwoRound(r,c,none);
 assert.equal(c.lv2.stock,undefined);assert.equal(c.lv2.opening,undefined);
 assert.equal(c.lv2.vortex.moves,5);
 for(let i=0;i<8;i++)recordLevelTwoMove(r,c,[{type:'play',by:1}],null);
 recordLevelTwoMove(r,c,[{type:'pass',by:0}],null);
 assert.equal(c.lv2.vortex.moves,5);
 for(let i=0;i<4;i++)play(r,c,'cup');
 assert.equal(c.lv2.vortex.state,'pending');
 play(r,c,'cup');assert.equal(c.lv2.vortex.state,'missed');
});

test('ordinary shots stay harmless during a dive; an 11/20 defense fires only after surfacing',()=>{
 const [r,c]=tacticVoyage();
 c.lv2.vortex={kind:'undertow',sequence:5,state:'pending',moves:5,crewOnly:true};
 const [,under]=play(r,c,'wand');
 assert.equal([...raidFieldShots([under],0,()=>true)].length,0);
 const [,surface]=play(r,c,'arcana',20,[],true);
 assert.equal(c.lv2.vortex.state,'great');
 assert.ok(surface.raidBroadside);assert.equal(surface.raidSubmerged,undefined);
 assert.equal([...raidFieldShots([under,surface],0,()=>true)].length,1);
});

test('playing a card costs a minimum even during granted grace, never in addition to elapsed oil',()=>{
 const [r]=oilCrew(true);r.raid.levelTwoTactics=1;startRaidClock(r,1000);
 chargeOil(r,1001,{firedSeat:0});assert.equal(r.raid.oil[0],113000);
 chargeOil(r,r.raid.clock.anchorMs+5000,{firedSeat:0});assert.equal(r.raid.oil[0],103000);
 assert.equal(r.raid.oil[1],120000);
 const [normal]=oilCrew();normal.raid.levelTwoTactics=1;startRaidClock(normal,1000);
 chargeOil(normal,1001,{firedSeat:0});assert.equal(normal.raid.oil[0],116500);
 const [passed]=oilCrew();passed.raid.levelTwoTactics=1;startRaidClock(passed,1000);
 chargeOil(passed,1001);assert.equal(passed.raid.oil[0],120000);
});

test('real eye completion pushes the ship distance back, never just a partial eye',()=>{
 const [r,c]=tacticVoyage();play(r,c,'wand');
 assert.equal(c.tacticalRetreat,undefined);
 play(r,c,'sword');assert.equal(c.tacticalRetreat,10000);
});

test('the new shot minimum is suspended during the final jackpot',()=>{
 const [r]=oilCrew();r.raid.levelTwoTactics=1;startRaidClock(r,1000);
 r.raid.clock.jpPaused=true;
 chargeOil(r,r.raid.clock.anchorMs+50,{firedSeat:0});
 assert.equal(r.raid.oil[0],119950);
});

test('Lv2 guard is shared and opens only on a completed counter, without overriding dives or JP',()=>{
 const [r,c]=tacticVoyage();
 r.members=[{id:'captain'},{id:'crew'}];c.normal=[0,0];c.bonus=[0,0];
 const view=seat=>competitionView(r,seat,x=>x);
 assert.equal(view(0).krakenPose,'guard');
 play(r,c,'wand');
 assert.equal(view(1).krakenPose,'guard');
 assert.equal(view(0).encounter.kind,'eyes');
 play(r,c,'sword');
 assert.equal(view(0).krakenPose,'open');
 assert.equal(view(1).krakenPose,'open');
 play(r,c,'arcana',5,[],true);
 assert.equal(view(0).broadsideReady,undefined);
 assert.equal(view(0).krakenPose,'open');
 assert.equal(view(1).broadsideReady,true);
 c.round=c.lv2.opening.through+1;
 assert.equal(view(0).krakenPose,'guard');
 c.lv2.vortex={kind:'undertow',state:'pending',moves:3};
 assert.equal(view(0).krakenPose,undefined);
 delete c.lv2.vortex;
 c.jp='active';
 assert.equal(view(0).krakenPose,undefined);
 c.jp='missed';delete r.raid.levelTwoTactics;
 assert.equal(view(0).krakenPose,undefined);
});

test('owned flags add points after the share, but cannot raise an unearned share or the JP award',()=>{
 const r={code:'20',raid:{sharedPrize:true,collectionFlags:[3,7],oil:[20,20],competition:{normal:[8,0],bonus:[0,100]}},members:[{id:'a'},{id:'b'}],match:{round:{dealer:0}}};
 settleCrewPrize(r);
 assert.deepEqual(competitionReward(r,0),{normal:5,bonus:0,total:5});
 assert.deepEqual(competitionReward(r,1),{normal:9,bonus:100,total:109});
 r.raid.competition={normal:[0,0],bonus:[0,100]};
 settleCrewPrize(r);
 assert.deepEqual(competitionReward(r,1),{normal:0,bonus:100,total:100});
});
