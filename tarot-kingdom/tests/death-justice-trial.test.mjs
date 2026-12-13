import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import {chooseAction} from '../public/js/kingdomTable/ai.js';
import {startRound,createMatch} from '../public/js/kingdomTable/match.js';
import {applyAction,tick,viewRoom,prepareTurn} from '../server/game.mjs';
const deck=R.buildDeck(), card=id=>deck.find(x=>x.id===id);
function round(own, top=[], patch={}){
 const s=R.createRound({players:3}); const hands=[own,['cup-4','sword-8'],['wand-3','coin-4']];
 const field=top.map(card);
 Object.assign(s,{players:hands.map(ids=>({hand:ids.map(card),grave:[],exiled:[]})),deck:[card('cup-2')],aside:[],
  field:{kind:top.length?'normal':null,count:top.length,role:null,plays:top.length?[{by:2,cards:field}]:[]},
  dealer:1,turn:0,last:2,events:[],direction:1,back:false,cut:false,lock:null,passed:[],phase:'play',...patch});
 return s;
}
const play=(s,id)=>R.play(s,0,Array.isArray(id)?id:[id],'normal');
const top=s=>s.field.plays.at(-1)?.cards[0].id;
const death=s=>assert.equal(play(s,'major-13').ok,true);
const devil=s=>assert.equal(play(s,'major-15').ok,true);
function legacyDeathSwap(s) {
 death(s); Object.assign(s, {phase:'deathSwap',turn:0,deathSwap:{seats:s.direction===-1?[0,2,1]:[0,1,2],choices:{}},effectTriggerCard:card('major-13')});
}
function clearDevil(room) {
 assert.equal(applyAction(room,0,{type:'play',kind:'normal',ids:['major-15']}).ok,true);
 assert.equal(applyAction(room,1,{type:'pass'}).ok,true);
 assert.equal(applyAction(room,2,{type:'pass'}).ok,true);
}
test('Legacy pending Death rotates hand cards using saved seats, then resumes normal turns',()=>{
 const s=round(['major-13','wand-4'],['sword-9'],{direction:-1,back:true});
 // A rank of 13 cannot answer 9 under back; use a legally stronger target in that direction.
 s.field.plays[0].cards=[card('sword-14')];
 legacyDeathSwap(s); assert.equal(s.phase,'deathSwap'); assert.equal(s.turn,0); assert.equal(s.effectTriggerCard.id,'major-13');
 const before=structuredClone(s);
 assert.equal(R.deathSwap(s,0,'cup-4').ok,false);assert.equal(R.deathSwap(s,0,['wand-4']).ok,false);assert.deepEqual(s,before);
 assert.equal(R.deathSwapCanChoose(s,1),true);
 assert.equal(R.deathSwap(s,1,'cup-4').ok,true);assert.equal(s.turn,0);assert.equal(s.players[1].hand[0].id,'cup-4');
 assert.equal(R.deathSwap(s,1,null).ok,false);
 assert.equal(R.deathSwap(s,2,'wand-3').ok,true);assert.equal(s.turn,0);assert.equal(s.players[2].hand[0].id,'wand-3');
 assert.equal(R.deathSwap(s,0,'wand-4').ok,true);
 assert.equal(s.turn,1);assert.equal(s.phase,'play');assert.equal(s.back,true);assert.equal(top(s),'major-13');
 assert.deepEqual(s.players.map(p=>p.hand.at(-1).id),['cup-4','wand-3','wand-4']);
 assert.equal(s.effectTriggerCard,undefined); assert.equal(s.deathSwap,undefined);
 assert.equal(R.deathSwap(s,0,'cup-4').ok,false);
 assert.deepEqual(s.events.map(e=>e.type),['play','deathSwapComplete']);
});
test('Legacy pending Death skips decliners and leaves a lone choice or all declines untouched',()=>{
 for(const first of [null,'wand-4']) for (const second of [null,'coin-4']) {
  const s=round(['major-13','wand-4']);legacyDeathSwap(s);
  assert.equal(R.deathSwap(s,0,first).ok,true);
  assert.equal(R.deathSwap(s,1,null).ok,true);
  assert.equal(R.deathSwap(s,2,second).ok,true);
  assert.equal(top(s),'major-13');assert.equal(s.turn,1);
  assert.deepEqual(s.players.map(p=>p.hand.length),[1,2,2]);
  assert.equal(s.players[0].hand[0].id,first&&second?'coin-4':'wand-4');
 }
 const group=round(['major-13','wand-13','major-5']);
 assert.equal(play(group,['major-13','wand-13']).ok,true);assert.equal(group.phase,'play');assert.equal(group.turn,1);
});
test('legacy pending ferry actions keep effects and direct Death wins without exchange',()=>{
 const s=round(['major-13','major-11']);death(s);s.phase='ferry';s.turn=0;delete s.deathSwap;
 assert.equal(R.ferry(s,0,'major-11').ok,true);
 assert.equal(s.winner,0);assert.equal(s.direction,1);assert.equal(s.lastCardHan,1);assert.equal(s.back,false);
 assert.equal(top(s),'major-11');
 const d=round(['major-13']);death(d);assert.equal(d.winner,0);assert.equal(d.events.some(e=>e.type==='deathSwapStart'),false);
});
test('the Wheel does not reverse; Justice and minor XI only toggle rank',()=>{
 const w=round(['major-10','wand-4']);assert.equal(play(w,'major-10').ok,true);assert.equal(w.direction,1);
 const j=round(['major-11','wand-4'],[],{back:true});assert.equal(play(j,'major-11').ok,true);
 assert.equal(j.direction,1);assert.equal(j.back,false);assert.equal(j.turn,1);
 assert.deepEqual(j.events.map(e=>e.type),['play','back','justiceHan']);
 const next=round(['wand-11','wand-4'],['cup-12'],{direction:-1,back:true});assert.equal(play(next,'wand-11').ok,true);
 assert.equal(next.turn,1);assert.equal(next.back,false);
});
test('Justice in a normal pair activates once, not in a role, and round creates reset direction',()=>{
 const s=round(['major-11','wand-11','wand-4']);assert.equal(play(s,['major-11','wand-11']).ok,true);
 assert.equal(s.direction,1);assert.equal(s.back,true);assert.equal(s.events.filter(e=>e.type==='back').length,1);
 const role=round(['wand-9','cup-10','major-11','wand-12','coin-13','wand-4']);
 assert.equal(R.play(role,0,role.players[0].hand.slice(0,5).map(c=>c.id),'role').ok,true);assert.equal(role.direction,1);assert.equal(role.back,false);
 const stack=R.buildDeck().filter(c=>c.id!=='major-11').slice(0,25);stack.splice(1,0,card('major-11'));
 const initial=R.createRound({players:3,deck:stack});assert.equal(initial.direction,1);assert.equal(initial.back,true);
 stack[1]=card('major-13');const reset=R.createRound({players:3,deck:stack});assert.equal(reset.direction,1);assert.equal(reset.phase,'play');assert.equal(reset.events.some(e=>e.type==='deathSwapStart'),false);
});
test('major 5 and 8 keep behavior when played as extra; major 0 is optional with no special effect',()=>{
 for(const [id,typ] of [['major-5','skip'],['major-8','clear'],['major-0',null]]){
  const s=round(['major-13',id,'wand-4']);death(s);s.phase='ferry';s.turn=0;delete s.deathSwap;assert.equal(R.ferry(s,0,id).ok,true);
  if (['major-5','major-8'].includes(id)) {
   assert.equal(s.field.kind,null);assert.equal(s.turn,0);
   assert.ok(s.aside.some(c=>c.id===id));
  } else assert.equal(top(s),id);
  assert.equal(s.cut,false);
  assert.equal(s.events.find(e=>e.type==='skip')?.count,id==='major-5'?2:undefined);
  if(typ)assert.equal(s.events.some(e=>e.type===typ),true);
 }
});

test('server hides pending selections, retains cards until final choice, and human timeout declines',()=>{
 const match=createMatch({players:3});startRound(match);match.round=round(['major-15','major-5','wand-4']);
 const room={status:'playing',code:'RFTY23',owner:'a',seats:3,members:[{id:'a',rating:1000},{id:'b',rating:1000},{id:'c',rating:1000}],match};
 clearDevil(room);
 const startedAt=room.turnAt, window=room.deathSwapWindow;
 const initial=viewRoom(room,'c',0);
 assert.equal(initial.deathSwapWindow,window);assert.equal(initial.match.round.deathSwapCanChoose,true);
 assert.equal(applyAction(room,2,{type:'deathSwap',id:'wand-3',to:1}).ok,true);
 assert.equal(viewRoom(room,'c',1).match.round.deathSwapCanChoose,false);
 assert.equal(applyAction(room,0,{type:'deathSwap',id:'major-5'}).ok,true);
 const view=viewRoom(room,'b',2); assert.deepEqual(view.match.round.players[2].hand,[{},{}]);
 assert.equal(view.match.round.deathSwap,undefined);assert.equal(view.match.round.effectTriggerCard.id,'major-15');assert.equal(view.match.round.deathSwapCanChoose,true);
 assert.equal(JSON.stringify(view).includes('major-5'),false);
 assert.equal(room.turnAt,startedAt);assert.equal(view.deadline,startedAt+60000);
 assert.equal(tick(room,startedAt+59999),false);
 assert.equal(tick(room,startedAt+60000),true); // a shared deadline declines every unresolved seat
 assert.equal(top(match.round),undefined);assert.equal(match.round.turn,0);
 assert.equal(viewRoom(room,'c',0).match.round.players[0].hand.at(-1).id,'major-5');
 assert.equal(JSON.stringify(viewRoom(room,'b',0)).includes('major-5'),false);
});
test('CPU plans a private legal selection and leaves the next seat to decide',()=>{
 const match=createMatch({players:3});startRound(match);match.round=round(['major-15','major-5','wand-4']);
 const room={status:'playing',code:'RFTY23',owner:'b',seats:3,members:[{id:null,rating:1000},{id:'b',rating:1000},{id:'c',rating:1000}],match};
 clearDevil(room);
 const plan=chooseAction(match.round,0,{rating:1100});
 assert.equal(plan.type,'deathSwap');assert.ok(['major-5','wand-4'].includes(plan.id));
 assert.equal(R.deathSwapCanChoose(match.round,0),false);
 assert.equal(viewRoom(room,'c',0).match.round.deathSwapCanChoose,true);
 assert.equal(top(match.round),undefined);assert.equal(match.round.phase,'deathSwap');assert.equal(match.round.turn,1);
});

test('Devil rotates selected cards simultaneously and moves exactly one banked han from each declining opponent',()=>{
 for(const direction of [1,-1]) {
  const s=round(['major-15','wand-4'],[],{han:[2,3,0],direction,deck:[]});
  devil(s); assert.equal(s.phase,'play');
  for(const seat of [1,2]) assert.equal(R.pass(s,seat).ok,true);
  assert.equal(s.phase,'deathSwap');assert.equal(s.effectTriggerCard.id,'major-15');
  assert.deepEqual(s.deathSwap.seats,[0,1,2]);
  assert.equal(R.deathSwap(s,0,'wand-4').ok,true);
  assert.equal(R.deathSwap(s,1,null).ok,true);
  assert.deepEqual(s.han,[2,3,0]); // no choices or points leak before the last choice
  assert.equal(R.deathSwap(s,2,'coin-4').ok,true);
  assert.deepEqual(s.han,[3,2,0]);assert.deepEqual(s.devilTransferHan,[1,-1,0]);
  assert.equal(s.players[0].hand[0].id,'coin-4');assert.equal(s.players[2].hand.at(-1).id,'wand-4');
  assert.equal(s.turn,0);assert.equal(s.phase,'play');assert.equal(s.effectTriggerCard,undefined);
 }
 const s=round(['major-15','wand-4'],[],{han:[2,0,0]});
 devil(s);R.pass(s,1);R.pass(s,2);
 for(const seat of [0,1,2]) assert.equal(R.deathSwap(s,seat,null).ok,true);
 assert.deepEqual(s.han,[2,0,0]);assert.equal(s.devilTransferHan,undefined);assert.equal(s.players[0].hand[0].id,'wand-4');
});


test('rated CPU swap stays pending after 60 seconds and accepts the human choice',()=>{
 const match=createMatch({players:3});startRound(match);match.round=round(['major-15','major-5','wand-4']);
 const room={status:'playing',code:'RFTY24',owner:'a',seats:3,members:[{id:'a',rating:1000},{id:null,rating:1000},{id:null,rating:1000}],match};
 clearDevil(room);
 room.turnAt=Date.now()-120000;
 assert.equal(match.round.phase,'deathSwap');
 assert.equal(viewRoom(room,'a',1).deadline,null);
 assert.equal(tick(room),false);
 assert.equal(applyAction(room,0,{type:'deathSwap',id:'major-5'}).ok,true);
 assert.notEqual(match.round.phase,'deathSwap');
});

test('server clears a pair with Death and publishes just one discard per eligible opponent',()=>{
 const match=createMatch({players:3});startRound(match);
 match.round=round(['wand-13','major-13','wand-4'],['sword-7','cup-7']);
 match.round.players[1].hand=[card('major-17'),card('sword-8')];
 match.round.players[2].hand=[card('coin-11'),card('wand-3')];
 const room={status:'playing',code:'RFGD23',owner:'a',seats:3,
   members:['a','b','c'].map(id=>({id,rating:1000})),match};
 assert.equal(applyAction(room,0,{type:'play',kind:'normal',ids:['wand-13','major-13']}).ok,true);
 assert.equal(applyAction(room,1,{type:'pass'}).ok,true);
 assert.deepEqual(match.round.players.map(p=>p.hand.length),[1,2,2]);
 assert.equal(applyAction(room,2,{type:'pass'}).ok,true);
 assert.deepEqual(match.round.players.map(p=>p.hand.length),[1,1,1]);
 const events=viewRoom(room,'b',0).match.round.events.filter(e=>e.type==='deathDecree');
 assert.deepEqual(events.map(e=>[e.from,e.card.id]),[[0,'major-17'],[1,'coin-11']]);
});
