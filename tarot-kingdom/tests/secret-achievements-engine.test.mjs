import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import { createMatch,settleRound } from '../public/js/kingdomTable/match.js';
import { settlePoolRound } from '../public/js/kingdomTable/roundPool.js';

const all=R.buildDeck(), cards=ids=>ids.map(id=>all.find(c=>c.id===id));
function hand(m,own,top=[],back=false){
    const r=m.round=R.createRound({players:3});
    Object.assign(r,{phase:'play',winner:null,openingWin:null,turn:0,last:2,back,lock:null,cut:false,judgement:false,passed:[],direction:1,drew:false,events:[],lastPlay:null,han:[0,0,0],
        players:[own,['cup-10'],['wand-13']].map(ids=>({hand:cards(ids),grave:[],exiled:[]})),
        field:{kind:top.length?'normal':null,count:top.length,role:null,plays:top.length?[{by:2,cards:cards(top)}]:[]}});
    m.lastResult=null;return r;
}
const marked=(m,id)=>m.round.events.filter(e=>e.type==='secretAchievement'&&e.secretId===id).map(e=>e.by);
test('Sink or Swim: legal reply of printed 0–2, including pairs; never an empty lead, a 3/4, a minor ace, or a choice',()=>{
  for(const [ids,top,back,earned] of [
    [['cup-2'],['wand-2'],false,true],
    [['major-0'],['coin-2'],true,true],
    [['major-1'],['wand-2'],true,true],
    [['cup-2','major-2'],['wand-3','sword-3'],true,true],
    [['sword-2'],[],false,false],
    [['sword-3'],['wand-2'],false,false],
    [['coin-4'],['wand-2'],false,false],
    [['sword-15'],['coin-4'],false,false],
  ]){
    const m=createMatch({players:3});const r=hand(m,ids,top,back);
    assert.ok(R.play(r,0,ids,'normal').ok); settleRound(m); settleRound(m);
    assert.deepEqual(marked(m,'sink-or-swim'),earned?[0]:[],ids.join(','));
    assert.equal(m.lastResult.winnerHan,2+Number(ids.length===1&&ids[0].startsWith('major-')));
  }
  const m=createMatch({players:3});const r=hand(m,['major-2'],['cup-4'],true);
  r.phase='ferry'; assert.ok(R.ferry(r,0,'major-2').ok);settleRound(m);assert.deepEqual(marked(m,'sink-or-swim'),[]);
});
test('No Prey, No Pay tracks every round: even a beaten five-card play or call disqualifies its owner, not opponents',()=>{
  for(const [actor,mode] of [[0,'role'],[0,'call'],[1,'role'],[1,'call']]){
    const m=createMatch({players:3});const r=hand(m,['sword-4']);
    r.events.push({type:'play',kind:mode,by:actor});
    assert.ok(R.play(r,0,['sword-4'],'normal').ok);settleRound(m);
    assert.deepEqual(marked(m,'no-prey-no-pay'),[]);
    // Force scheduled last round, not a mid-round win, then settle the actual chip ledger.
    m.played=5;m.roundIndex=2;m.dealer=2;const r2=hand(m,['sword-4']);r2.dealer=2;assert.ok(R.play(r2,0,['sword-4'],'normal').ok);
    settleRound(m);settleRound(m);assert.equal(m.over,true);assert.deepEqual(marked(m,'no-prey-no-pay'),actor===0?[]:[0]);
  }
});
test('No Prey takes the final sole chip leader (including collected/refunded pool); never ties or legacy unknown history',()=>{
  const ending=(balances,pool,winner,legacy=false)=>{
    const m=createMatch({players:3});m.played=5;m.roundIndex=2;m.dealer=2;m.chips=balances.slice();
    const r=hand(m,['cup-2']);r.phase='over';r.winner=winner;r.events=[];r.openingWin=null;r.dealer=2;
    if(legacy) delete m.fiveCardPlayed;
    if(pool)m.hanPool={current:[0,0,0],carry:pool};
    settlePoolRound(m);settlePoolRound(m);return m;
  };
  assert.deepEqual(marked(ending([100,280,120],[0,200,0],0),'no-prey-no-pay'),[0]);
  assert.deepEqual(marked(ending([100,280,120],null,0),'no-prey-no-pay'),[1]);
  assert.deepEqual(marked(ending([100,200,120],[120,0,0],null),'no-prey-no-pay'),[0]);
  assert.deepEqual(marked(ending([100,200,120],[100,0,0],null),'no-prey-no-pay'),[]);
  assert.deepEqual(marked(ending([300,100,100],null,0,true),'no-prey-no-pay'),[]);
});

test('Davy Jones’ Locker credits exactly one genuine last-card Banish, never play, gift, or legacy Death',()=>{
 for(const [trigger,rest,earned] of [
   ['wand-12',['cup-2'],true],
   ['wand-12',['cup-2','coin-3'],false],
   ['wand-12',[],false],
   ['major-12',['cup-2'],false]
 ]){
  const m=createMatch({players:3});const r=hand(m,[trigger,...rest],['cup-7']);
  assert.ok(R.play(r,0,[trigger],'normal').ok);
  if(rest.length){
   assert.ok(R.pass(r,1).ok);assert.ok(R.pass(r,2).ok);
   if(trigger==='major-12'){ assert.ok(R.give(r,0,rest[0]).ok); }
   else {
    assert.equal(r.trashKind,'knight');
    assert.equal(R.trash(r,0,'fake').ok,false);
    assert.ok(R.trash(r,0,rest[0]).ok);
    if(rest.length>1)assert.ok(R.play(r,0,[rest[1]],'normal').ok);
   }
  }
  settleRound(m); settleRound(m);
  assert.deepEqual(marked(m,'davy-jones-locker'),earned?[0]:[]);
  assert.equal(m.lastResult.winnerHan,2,'achievement adds no Đ');
 }
 const m=createMatch({players:3});const r=hand(m,['cup-12']);
 Object.assign(r,{phase:'trash',trashKind:'death'});
 assert.ok(R.trash(r,0,'cup-12').ok);settleRound(m);
 assert.deepEqual(marked(m,'davy-jones-locker'),[]);
});

test('Keelhaul checks actual manual and automatic forced passes, not a deliberate pass or just a clear',()=>{
 for(const mode of ['manual','auto','voluntary','no-opponent-play','four-cards','after-clear']){
  const m=createMatch({players:3});
  const field=mode==='auto'?['coin-14','sword-14']:[mode==='voluntary'?'coin-2':'coin-14'];
  const r=hand(m,['cup-7'],field);
  const last=mode==='no-opponent-play'?0:2;
  r.players[2].hand=cards(['wand-3','wand-10']);
  if(mode==='auto') assert.ok(R.resolveForcedPasses(r));
  else assert.ok(R.pass(r,0).ok);
  if(r.turn===1) assert.ok(R.pass(r,1).ok);
  if(mode==='no-opponent-play') {
    r.turn=last;
  } else assert.ok(R.play(r,2,['wand-3'],'normal').ok);
  const playedBefore = ['cup-1','sword-2','wand-2'];
  // Fixture puts earlier cards in the same field without altering the legal final response.
  const earlier = playedBefore.slice(0, mode==='after-clear'?0:mode==='four-cards'?2:3);
  r.field.plays.unshift(...earlier.map(id=>({by:1,cards:cards([id])})));
  if(mode==='after-clear') {
   const clear=r.events.findIndex(e=>e.type==='clear');
   assert.ok(clear>=0);
   r.events.splice(clear,0,...playedBefore.map(()=>({type:'play',by:1,kind:'normal',cards:cards(['sword-2'])})));
  }
  assert.ok(R.play(r,0,['cup-7'],'normal').ok);
  if(mode==='four-cards'||mode==='after-clear') assert.equal(r.field.plays.length,mode==='four-cards'?4:2);
  settleRound(m);settleRound(m);
  assert.deepEqual(marked(m,'keelhaul'),['manual','auto'].includes(mode)?[0]:[],mode);
 }
});

test('Keelhaul does not count a pair finish after a forced pass',()=>{
 const m=createMatch({players:3}), r=hand(m,['cup-7','coin-7'],['coin-14','sword-14']);
 r.players[2].hand=cards(['wand-3','coin-3','wand-10']);
 assert.ok(R.pass(r,0).ok);
 assert.equal(r.events.find(e=>e.type==='pass' && e.by===0)?.forced,true);
 if(r.turn===1) assert.ok(R.pass(r,1).ok);
 assert.ok(R.play(r,2,['wand-3','coin-3'],'normal').ok);
 r.field.plays.unshift({by:1,cards:cards(['cup-1','wand-1'])});
 assert.ok(R.play(r,0,['cup-7','coin-7'],'normal').ok);
 assert.equal(r.winner,0);
 settleRound(m);
 assert.deepEqual(marked(m,'keelhaul'),[]);
});

test('Feed the Fish counts a single clearing Death affecting two different opponents, not separate smaller effects',()=>{
 for(const both of [false,true]){
  const m=createMatch({players:3}),r=hand(m,['major-13','cup-7'],['sword-4']);
  r.judgement=false; // The fixture replaces the randomly flipped opening card.
  r.players[1].hand=cards(['coin-12','coin-8']);
  r.players[2].hand=cards(both?['wand-13','wand-5']:['wand-5']);
  assert.ok(R.play(r,0,['major-13'],'normal').ok);
  assert.ok(R.pass(r,1).ok);assert.ok(R.pass(r,2).ok);
  assert.ok(R.play(r,0,['cup-7'],'normal').ok);
  settleRound(m);settleRound(m);
  assert.deepEqual(marked(m,'feed-the-fish'),both?[0]:[]);
  assert.equal(r.events.filter(e=>e.type==='deathDecree').length,both?2:1);
 }
});

test('Marooned compares both ends with strict placements and waits for the real final settlement',()=>{
 for (const [start,balances,cap,expected] of [
  [[800,950,1250],[800,950,1250],true,true],
  [[800,950,1250],[800,950,1250],false,false],
  [[800,800,1400],[800,950,1250],true,false],
  [[800,950,1250],[800,870,1750],true,false],
 ]){
  const m=createMatch({players:3}),r=hand(m,['cup-7']);
  m.chips=balances.slice();m.played=cap?5:2;m.roundIndex=2;
  r.startingChips=start;r.dealer=cap?2:0;m.dealer=r.dealer;r.han[0]=cap?3:2;
  r.players[1].hand=Array(8).fill(cards(['coin-5'])[0]);r.players[2].hand=Array(6).fill(cards(['coin-6'])[0]);
  assert.ok(R.play(r,0,['cup-7'],'normal').ok);
  settlePoolRound(m);settlePoolRound(m);
  assert.deepEqual(marked(m,'marooned'),expected?[0]:[],JSON.stringify([start,balances,cap,m.chips]));
 }
});

test('Final Trump and Careening track only their original scoring events, with no extra Đ',()=>{
 const m=createMatch({players:3}),r=hand(m,['major-21','major-0'],['major-10']);
 assert.ok(R.play(r,0,['major-21'],'normal').ok);
 assert.ok(R.play(r,0,['major-0'],'normal').ok);
 const settled=settleRound(m);
 assert.equal(r.events.filter(e=>e.type==='careeningFlag').length,1);
 assert.equal(r.events.filter(e=>e.type==='finalTrumpFlag').length,1);
 assert.equal(settled.lastCardHan,1);
 assert.equal(r.han[0],1);
});

test('Keelhaul forced-pass classifier includes Call as a legal alternative',()=>{
 const m=createMatch({players:3}), r=hand(m,['major-2','major-3','major-4','major-21'],['major-10']);
 assert.ok(R.listMoves(r,0).some(move=>move.type==='call'));
 assert.ok(R.pass(r,0).ok);
 const recorded=r.events.find(e=>e.type==='pass'&&e.by===0);
 assert.equal(recorded.forced,undefined);
});
