import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
import { cpuActionDelay } from '../public/js/kingdomTable/ai.js';
import { prepareTurn, tick, viewRoom, TURN_MS } from '../server/game.mjs';
function fixture(pass=false) {
 const all=R.buildDeck(),get=id=>all.find(card=>card.id===id),match=M.createMatch({players:3});M.startRound(match);
 const state=R.createRound({players:3});Object.assign(state,{players:[['wand-2','wand-7'],['cup-2','cup-4'],['coin-2','coin-4']].map(ids=>({hand:ids.map(get),grave:[],exiled:[]})),
 field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[get(pass?'sword-15':'sword-3')]}]},turn:0,last:2,phase:'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:[],events:[],judgement:false,trashBy:null});match.round=state;delete match.rng;
 return {code:'123456',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,members:[{id:null,name:'CPU',rating:1140},{id:'viewer',name:'自分',rating:1000},{id:'other',name:'相手',rating:1000}]};
}
test('CPU play and pass deadlines stay fixed once randomized in a private turn plan',()=>{
 for(const pass of [false,true]){const room=fixture(pass);prepareTurn(room);const before=structuredClone(room),delay=room.cpuPlan.delay;
 assert.equal(room.cpuPlan.action.type,pass?'pass':'play');assert.ok(delay >= (pass ? 180 : 360) && delay <= (pass ? 340 : 820));
 const view=viewRoom(room,'viewer',0);assert.equal(view.deadline,room.turnAt+delay);assert.equal('cpuPlan' in view,false);assert.equal(JSON.stringify(view).includes('wand-7'),false);
 for(const early of [0,50,delay-1]){assert.equal(tick(room,room.turnAt+early),false);assert.deepEqual(room,before);}
 assert.equal(tick(room,room.turnAt+delay),true);assert.equal(room.match.round.events[0].type,pass?'pass':'play');
 }
});
test('human timeout remains 60 seconds and a legacy CPU turn falls back to 500ms',()=>{
 const human=fixture();human.members[0].id='human';prepareTurn(human);assert.equal(human.cpuPlan,undefined);assert.equal(viewRoom(human,'viewer',0).deadline,human.turnAt+60000);assert.equal(tick(human,human.turnAt+TURN_MS-1),false);assert.equal(tick(human,human.turnAt+TURN_MS),true);
 const legacy=fixture(true);assert.equal(tick(legacy,legacy.turnAt+499),false);assert.equal(tick(legacy,legacy.turnAt+500),true);
});

test('opening response is 1 second even with an opening effect and is used once', () => {
 const room=fixture(); const round=room.match.round;
 round.events.push({type:'start'}, {type:'back'});
 prepareTurn(room); const start=room.turnAt;
 assert.equal(room.cpuPlan.delay,1000);
 assert.equal(tick(room,start+999),false);
 assert.equal(tick(room,start+1000),true);
 assert.equal(cpuActionDelay({type:'pass'},round,0,()=>0),180);
});

test('calls can be quick or have a non-fixed dramatic pause below two seconds', () => {
 const call={type:'play',kind:'call'};
 for(const [samples,expected] of [[[0.1,0],280],[[0.1,1],520],[[0.5,0],650],[[0.5,1],1750]]) {
  const sample=samples[Symbol.iterator]();
  assert.equal(cpuActionDelay(call,undefined,0,()=>sample.next().value),expected);
 }
});

test('effect cards permit a longer randomized pause but do not mutate game state', () => {
 const round=fixture().match.round;
 round.players[0].hand[0] = R.buildDeck().find(card => card.id === 'wand-5');
 const before=structuredClone(round);
 const move={type:'play',kind:'normal',ids:['wand-5']};
 assert.equal(cpuActionDelay(move,round,0,()=>0),360);
 assert.equal(cpuActionDelay(move,round,0,()=>1),1600);
 assert.deepEqual(round,before);
 assert.equal(cpuActionDelay({...move,ids:['wand-7']},round,0,()=>1),820);
});
