import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import { calculateRating, expectedScore } from '../public/js/kingdomTable/rating.js';
import { SOLO_CPU_POLICY, soloCpuRatings, cpuActionRating, soloCpuLevelIndex } from '../server/cpu-calibration.mjs';
import { forfeitCpuGame, prepareTurn, tick } from '../server/game.mjs';

const tagged = {cpuPolicy: SOLO_CPU_POLICY};
test('the seven anchors and interpolated level use only the individual displayed CPU rating', () => {
  assert.deepEqual([100,1000,1050,1100,1150,1200,1250,1300,3000].map(soloCpuLevelIndex),[0,0,.2,.35,.55,.85,1.4,3,3]);
  for(let r=101;r<=3000;r++) {
    const delta=soloCpuLevelIndex(r)-soloCpuLevelIndex(r-1);
    assert.ok(delta>=0 && delta<=.032000000001);
  }
  assert.equal(cpuActionRating(tagged,{rating:1200},()=>.849),1000);
  assert.equal(cpuActionRating(tagged,{rating:1200},()=>.851),870);
  assert.equal(cpuActionRating(tagged,{rating:1250},()=>.39),1090);
  assert.equal(cpuActionRating(tagged,{rating:1250},()=>.41),1000);
  for(const [value,expected] of [[900,870],[1000,870],[1300,1140],[2700,1140]])
    assert.equal(cpuActionRating(tagged,{rating:value},()=>assert.fail('pure policy consumes no RNG')),expected);
  assert.equal(cpuActionRating(tagged,{id:'human',rating:1200},()=>assert.fail()),1200);
});
test('every ordered distinct selection occurs once across six equiprobable shuffle cells; all integer band endpoints and interiors reachable', () => {
  for(const seats of [3,4]){
    const pairs=new Set(), pairsUnordered=new Map();
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){
      const roles=Array.from({length:41},(_,k)=>{
        const draws=[(i+.5)/3,(j+.5)/2,...Array(seats-1).fill((k+.5)/41)];
        return soloCpuRatings(1100,seats,()=>draws.shift()).map(x=>x-1100);
      });
      const bands=roles[0].map(n=>[-60,-20,25].indexOf(n));assert.ok(!bands.includes(-1));assert.equal(new Set(bands).size,seats-1);
      pairs.add(bands.join()); const key=[...bands].sort().join();pairsUnordered.set(key,(pairsUnordered.get(key)||0)+1);
      bands.forEach((band,s)=>{const expectedMax=[-25,20,60][band];assert.equal(roles.at(-1)[s],expectedMax);assert.equal(new Set(roles.map(a=>a[s])).size,expectedMax-roles[0][s]+1);});
      for(const row of roles) {
        const opponentRatings=row.map(r=>r+1100);
        const loss=calculateRating({playerRating:1100,opponentRatings,playerChips:0,opponentChips:row.map(()=>1)}).change;
        assert.ok(loss >= (seats===3?-18:-17) && loss <= (seats===3?-14:-15));
      }
    }
    assert.equal(pairs.size,6);
    assert.deepEqual([...pairsUnordered.values()],seats===3?[2,2,2]:[6]);
  }
  assert.deepEqual(soloCpuRatings(100,4,()=>.99999),[100,120,160]);
  assert.deepEqual(soloCpuRatings(3000,4,()=>.99999),[2975,3000,3000]);
});
test('untagged snapshots preserve both generations of decision lookup indefinitely',()=>{
  assert.equal(cpuActionRating({},{rating:1160,strategyRating:1000},()=>assert.fail()),1000);
  assert.equal(cpuActionRating({},{rating:1160},()=>assert.fail()),1160);
});
test('turn planning uses the stored strategy rather than the number displayed for settlement', () => {
  const deck=R.buildDeck(), get=id=>deck.find(card=>card.id===id);
  const round=R.createRound({players:3});
  Object.assign(round,{
    players:[['coin-7','coin-9'],['wand-4','wand-9','wand-13'],['cup-7']]
      .map(ids=>({hand:ids.map(get),grave:[],exiled:[]})),
    turn:1,last:0,phase:'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:[],
    field:{kind:'normal',count:1,role:null,plays:[{by:0,cards:[get('sword-3')]}]},events:[],
  });
  const bot={id:null,rating:1160,strategyRating:1000};
  const room={status:'playing',members:[{id:'owner',rating:1000},bot,{id:null,rating:1000}],match:{round}};
  prepareTurn(room);
  assert.deepEqual(room.cpuPlan.action.ids,['wand-4']);
  bot.strategyRating=1140;
  prepareTurn(room);
  assert.deepEqual(room.cpuPlan.action.ids,['wand-13']);

  delete bot.strategyRating;
  prepareTurn(room);
  assert.deepEqual(room.cpuPlan.action.ids,['wand-13'], 'unmarked old room without strategyRating keeps old scale');
  room.cpuPolicy=SOLO_CPU_POLICY;bot.rating=1300;
  room.match.chips=[1000,1000,1000];room.match.dealer=0;room.match.seats=3;
  prepareTurn(room);
  assert.deepEqual(room.cpuPlan.action.ids,['wand-13']);
  delete room.cpuPlan;
  assert.equal(tick(room,room.turnAt+60000),true);
  assert.equal(round.events.some(e=>e.type==='play'&&e.by===1),true);
  assert.ok(!round.players[1].hand.some(c=>c.id==='wand-13'),'uncached auto tick uses top policy too');
});
test('forfeit settlement uses the stored displayed ratings, not CPU strategy', () => {
  const room={owner:'owner',status:'playing',match:{over:false},
    members:[{id:'owner',rating:1300},{id:null,rating:1160,strategyRating:1140},{id:null,rating:1160,strategyRating:1140}]};
  assert.equal(forfeitCpuGame(room,0).ok,true);
  assert.deepEqual(room.results[0].comparisons.map(row=>row.rating),[1160,1160]);
  assert.equal(room.results[0].expected,expectedScore(1300,1160));
});
