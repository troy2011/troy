import assert from 'node:assert/strict';
import test from 'node:test';
import {creditRaidCannon} from '../server/kraken-raid.mjs';
import {recordCompetitionAction} from '../server/raid-competition.mjs';
import {RAID_CANNON_FIELD} from '../server/raid-damage.mjs';
import {raidShipSkills} from '../public/js/kingdomTable/raidShipSkills.js';

const card=(num,suit='wand',major=false)=>({id:(major?'major':suit)+'-'+num,num,suit:major?null:suit,major});
const major=n=>card(n,null,true);
const play=(cards,by=0,kind='normal',rank=0)=>({type:'play',by,cards,kind,role:rank?{rank,tb:[10]}:null});
const clear=(by=0)=>({type:'clear',by});
const start=(cards)=>({type:'start',cards});
const room=(ship,events,remain=4)=>({
  members:[{id:'p0',shipId:ship},{id:'p1',shipId:'ranger'}],
  raid:{competitive:true,fleetVersion:1,cannonRules:RAID_CANNON_FIELD,multiplier:100,oil:[120000,120000],
    competition:{heat:0,roles:0,sequence:0,pot:0,round:1}},
  match:{round:{events,phase:'play',players:[{hand:Array(remain).fill(null)},{hand:[]}]}}
});
const sweep=(cards,prior)=>[...(prior?[prior]:[]),play(cards),clear()];
const role=(cards,rank=1)=>[play(cards,0,'role',rank)];
const five=[card(3),card(4,'sword'),card(5,'coin'),card(6,'cup'),card(7,'wand')];
const pair=[card(8),card(8,'cup')];
const plain=sweep([card(9,'sword')]);
const cases=[
  ['nameless',5,plain,role(five)],
  ['mary-celeste',16,sweep([card(6,'cup')]),plain],
  ['swallow',25,sweep([card(8)],play([card(4)],1)),sweep([card(8)],start([card(4)]))],
  ['palatine',18,sweep([card(9)]),plain],
  ['caleuche',23,sweep([card(10)],play([card(4)],1)),sweep([card(10)],play([card(4,'cup')],1))],
  ['constitution',23,sweep([card(10,'coin')]),plain],
  ['whydah',23,sweep([card(14),card(14,'sword')],play([card(6),card(6,'cup')],1)),plain],
  ['octavius',36,sweep([card(5)]),plain],
  ['adventure-galley',28,plain,sweep([card(8,'cup')])],
  ['deering',42,sweep([card(12)]),plain],
  ['galera-real',25,sweep(pair),plain],
  ['cutty-sark',24,role(five,1),role(five,3)],
  ['fancy',28,role(five,3),role(five,1)],
  ['golden-hind',24,role(five),role(five.map(c=>card(c.num,'cup')))],
  ['beagle',28,role(five),role([major(1),card(3),card(4),card(5,'cup'),card(6,'cup')])],
  ['satisfaction',26,role(five),plain],
  ['queen-anne',60,role([card(3),card(4),card(5),card(6,'sword'),card(7,'cup')]),role(five)],
  ['naglfar',55,role([...five.slice(0,4),major(0)]),role(five)],
  ['vasa',34,role([...five.slice(0,4),major(7)]),role(five)],
  ['dutchman',38,[play([card(3)],1),play(five.slice(1),0,'call',1)],role(five)],
  ['royal-fortune',45,role([...five.slice(0,4),card(15)]),role([...five.slice(0,4),major(15)])],
  ['victoria',17,[play([card(3,'coin')]),clear(1),play([card(4,'cup')]),clear(1),...sweep([card(8,'sword')])],plain]
];
const last=events=>events.at(-1);
for(const [ship,percent,positive,negative] of cases){
  test(ship+' recognizes its own shot, once per seat per round, with a stable receipt',()=>{
    const r=room(ship,structuredClone(positive));
    const events=r.match.round.events,from=events.length-1;
    const old=structuredClone(r);delete old.raid.fleetVersion;
    creditRaidCannon(old,from);const base=last(old.match.round.events).raidDamage;
    assert.ok(base>0);creditRaidCannon(r,from);
    assert.equal(last(events).raidDamage,base+Math.max(1,Math.floor(base*percent/100)));
    assert.equal(last(events).raidShipPerk,ship);assert.deepEqual(r.raid.competition.fleetUsed,[0]);
    assert.equal(last(old.match.round.events).raidShipPerk,undefined);
    const resumed=structuredClone(r);creditRaidCannon(resumed,from);
    assert.deepEqual(resumed.raid.cannonTotals,r.raid.cannonTotals);
    const fresh=room(ship,structuredClone(positive));fresh.raid.competition.fleetUsed=[0];
    creditRaidCannon(fresh,from);assert.equal(last(fresh.match.round.events).raidDamage,base);
    const miss=room(ship,structuredClone(negative));creditRaidCannon(miss,negative.length-1);
    assert.equal(last(miss.match.round.events).raidShipPerk,undefined);
  });
}
test('Swallow excludes own/unequal/role/borrowed replies and a subsequent overcall',()=>{
  for(const events of [
    sweep([card(8)],play([card(4)])),sweep(pair,play([card(4)],1)),
    sweep([card(8)],play(five,1,'role',1)),[play([card(4)],1),play(five.slice(1),0,'call',1),clear()],
    [play([card(4)],1),play([card(6)]),play([card(9)],1),clear(1)]
  ]){
    const r=room('swallow',events);creditRaidCannon(r,0);
    assert.ok(events.every(e=>!e.raidShipPerk));
  }
});
test('Call counts the borrowed card once for its five-card hand and never pays it again on clear',()=>{
  const q=[play([card(15,'cup')],1),play(five.slice(1),0,'call',1),clear()];
  const r=room('royal-fortune',q);creditRaidCannon(r,0);
  assert.equal(q[1].raidShipPerk,'royal-fortune');assert.equal(q[2].raidDamage,undefined);
  assert.equal(r.raid.cannonBases[0],37);
});
test('999 per-shot cap, empty oil, CPU, noncompetitive, and a six-card remaining hand',()=>{
  const r=room('satisfaction',role(five));r.raid.multiplier=9000;creditRaidCannon(r,0);
  assert.equal(last(r.match.round.events).raidDamage,999);
  for(const mutate of [r=>r.raid.oil[0]=0,r=>r.members[0].id=null,r=>r.raid.competitive=false,r=>r.match.round.players[0].hand=Array(6).fill(null)]){
    const r=room('satisfaction',role(five));mutate(r);creditRaidCannon(r,0);
    assert.equal(last(r.match.round.events).raidShipPerk,undefined);
  }
});
test('hold skills use an actual Eight Cut, countered rush, Eleven Back or matching pair/triple',()=>{
  for(const [ship,cards,extra,rush,expected] of [
    ['ranger',[card(8)],[{type:'cut'}],false,5000],['ranger',[card(8)],[{type:'cut'}],true,10000],
    ['ranger',[card(8)],[],false,0],['bounty',[card(11)],[{type:'back'}],false,3500],
    ['bounty',[major(20)],[{type:'back'}],false,0],['bounty',[card(11)],[],false,0],
    ['oseberg',pair,[],false,3000],['oseberg',[card(7),card(8)],[],false,0]
  ]){
    const r=room(ship,[]);const events=[play(cards),...extra],c=r.raid.competition;
    if(rush)c.event={kind:'rush',state:'pending',moves:3};
    recordCompetitionAction(r,0,events,()=>.999,'play');
    assert.equal(c.distanceHold??0,expected);assert.equal(!!c.fleetUsed,expected>0);
    if(expected){
      delete c.distanceHold;recordCompetitionAction(r,0,events,()=>.999,'play');
      assert.ok((c.distanceHold??0)<=3000);assert.deepEqual(c.fleetUsed,[0]);
    }
    assert.ok(events.every(e=>!e.raidShipPerk));
  }
});
test('26 shipyard descriptions match the damage, hold and wave support skills',()=>{
  assert.deepEqual(Object.keys(raidShipSkills).sort(),[...cases.map(row=>row[0]),'ranger','bounty','oseberg','pirate-santa-ship'].sort());
});


test('Whydah ignores the points already spent on a previous salvo, and Victoria ignores other seats’ suits',()=>{
  const salvo=[play([card(12),card(12,'cup')],1),play(five,1,'role',1),clear()];
  const r=room('whydah',salvo);
  creditRaidCannon(r,0);
  assert.equal(salvo[2].raidDamage,24);assert.equal(salvo[2].raidShipPerk,undefined);
  const other=[play([card(3,'coin')],1),clear(1),play([card(4,'cup')],1),clear(1),...sweep([card(8,'sword')])];
  const v=room('victoria',other);
  creditRaidCannon(v,other.length-1);
  assert.equal(last(other).raidShipPerk,undefined);
});

test('an active legacy campaign preserves its cannon base on both sides of the departure cutover',()=>{
  for(const enabled of [false,true]){
    const r=room('nameless',sweep([card(8)]));
    delete r.raid.cannonRules;
    if(!enabled)delete r.raid.fleetVersion;
    creditRaidCannon(r,0,()=>.5);
    const event=last(r.match.round.events);
    assert.equal(event.raidDamage,enabled?2:1);
    assert.equal(event.raidShipPerk,enabled?'nameless':undefined);
    if(enabled){
      assert.equal(creditRaidCannon(r,0,()=>.5),false);
      assert.equal(r.raid.cannonTotals[0],2);
    }
  }
});
