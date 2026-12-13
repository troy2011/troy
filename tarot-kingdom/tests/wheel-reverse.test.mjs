import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
import { handsFor, deckForHands } from './helpers/openingHands.mjs';
const all=R.buildDeck(),get=id=>all.find(card=>card.id===id),cards=text=>text?text.split(' ').map(get):[];
const ok=result=>assert.equal(result.ok,true,result.reason);
function fixture(seats,own,field='') {
 const hand=cards(own),top=cards(field),used=new Set([...hand,...top].map(card=>card.id));
 const players=[{hand,grave:[],exiled:[]}];
 for(let seat=1;seat<seats;seat++){const held=[];for(let k=0;k<5;k++){const card=all.find(c=>!c.major&&c.num<7&&!used.has(c.id));used.add(card.id);held.push(card);}players.push({hand:held,grave:[],exiled:[]});}
 const s=R.createRound({players:seats});Object.assign(s,{players,deck:all.filter(c=>!used.has(c.id)),aside:[],field:{kind:top.length?'normal':null,count:top.length,role:null,plays:top.length?[{by:seats-1,cards:top}]:[]},direction:1,turn:0,last:top.length?seats-1:0,phase:'play',winner:null,openingWin:null,back:false,lock:null,cut:false,passed:[],events:[],judgement:false,trashBy:null,trashKind:null,ceded:0,drew:false});return s;
}
function passAll(s){for(let n=0;s.field.kind;n++){assert.ok(n<4);ok(R.pass(s,s.turn));}}
test('major11 toggles rank without reversing single and grouped normal plays at three and four seats',()=>{
 for(const seats of [3,4])for(const ids of ['major-11','major-11 wand-11','major-11 wand-11 cup-11']){
  const field=['sword-9','coin-9','wand-9'].slice(0,cards(ids).length).join(' '),s=fixture(seats,ids+' wand-2 cup-7',field);
  ok(R.play(s,0,ids.split(' '),'normal'));assert.equal(s.direction,1);assert.equal(s.turn,1);assert.equal(s.back,true);assert.equal(s.events.filter(e=>e.type==='reverse').length,0);
  passAll(s);assert.equal(s.direction,1);assert.equal(s.turn,0);assert.equal(s.field.kind,null);ok(R.play(s,0,['wand-2'],'normal'));assert.equal(s.turn,1);
 }
});
test('skips, passed seats and ceding ignore legacy reversed direction',()=>{
 for(const seats of [3,4])for(const [ids,skip]of [['wand-5',1],['major-5',2],['wand-5 cup-5',2]]){
  const s=fixture(seats,ids+' wand-7');s.direction=-1;ok(R.play(s,0,ids.split(' '),'normal'));assert.equal(s.turn,(skip+1)%seats);
 }
 const passed=fixture(4,'wand-7','sword-6');passed.direction=-1;passed.last=1;passed.field.plays[0].by=1;passed.passed=[1];ok(R.pass(passed,0));assert.equal(passed.turn,2);
 const cede=fixture(4,'major-16 major-17');cede.direction=-1;cede.deck=[];ok(R.cede(cede,0));assert.equal(cede.turn,1);
});
test('clears, calls and Temperance retain their effects without reversing turns',()=>{
 const back=fixture(3,'major-11 wand-2','wand-11');back.back=true;ok(R.play(back,0,['major-11'],'normal'));assert.equal(back.back,false);assert.equal(back.direction,1);passAll(back);assert.equal(back.back,false);assert.equal(back.direction,1);
 const eight=fixture(4,'major-8 wand-8 wand-2','cup-7 sword-7');eight.direction=-1;ok(R.play(eight,0,['major-8','wand-8'],'normal'));assert.equal(eight.field.kind,null);assert.equal(eight.turn,0);
 const world=fixture(4,'major-21 wand-2','major-7');world.direction=-1;ok(R.play(world,0,['major-21'],'normal'));assert.equal(world.field.kind,null);assert.equal(world.turn,0);
 const temperance=fixture(4,'major-14 wand-2','wand-13');temperance.direction=-1;temperance.lock='wand';ok(R.play(temperance,0,['major-14'],'normal'));assert.equal(temperance.lock,null);assert.equal(temperance.turn,1);
 const called=fixture(4,'major-11 cup-10 sword-12 coin-13 wand-2','wand-9');called.direction=-1;ok(R.play(called,0,['major-11','cup-10','sword-12','coin-13'],'call'));assert.equal(called.turn,1);passAll(called);assert.equal(called.turn,0);
});
test('an initial major11 reverses ranks but not the first turn',()=>{
 for(const seats of [3,4])for(let dealer=0;dealer<seats;dealer++){
  const deck=deckForHands(handsFor(seats),dealer,'major-11'),s=R.createRound({players:seats,dealer,deck});assert.equal(s.direction,1);assert.equal(s.turn,dealer);assert.equal(s.back,true);assert.equal(s.events.filter(e=>e.type==='reverse').length,0);
  const match=M.createMatch({players:seats});match.round=s;M.startRound(match,deckForHands(handsFor(seats),0,'cup-9'));assert.equal(match.round.direction,1);
 }
});
test('a neutral deal reveal leaves the dealer first for ordinary and special starting cards', () => {
 for (const seats of [3,4]) for (let dealer=0;dealer<seats;dealer++) {
  for (const first of ['wand-5','major-5','major-21','major-20','major-8','major-13','major-15','wand-12','cup-15']) {
   const base=R.buildDeck(), hands=handsFor(seats);
   // Ensure the exact opening card is not also in a dealt hand.
   const used=new Set([first,...hands.flat()]);
   for(const hand of hands){const i=hand.indexOf(first);if(i>=0){const replacement=base.find(c=>!used.has(c.id)&&!c.major);hand[i]=replacement.id;used.add(replacement.id);}}
   const s=R.createRound({players:seats,dealer,deck:deckForHands(hands,dealer,first)});
   assert.equal(s.turn,dealer,first);
   assert.equal(s.deck.length,78-seats*8-1);assert.ok(s.players.every(p=>p.hand.length===8));
   assert.equal(s.events.some(e=>e.type==='skip'),false,first);
   if (first === 'major-8') {
    assert.equal(s.field.kind,null);assert.deepEqual(s.aside.map(c=>c.id),[first]);
    assert.deepEqual(s.events.map(e=>e.type),['start','clear']);
    assert.equal(R.options(s,dealer).canPass,false);
    continue;
   }
   assert.equal(s.field.plays.at(-1).cards[0].id,first);
   assert.equal(s.events.some(e=>e.type==='clear'),false,first);
   assert.equal(s.trashBy,null);
   assert.equal(R.options(s,(dealer+1)%seats).canPass,false);
   ok(R.pass(s,dealer));
   assert.equal(s.turn,(dealer+1)%seats);
  }
 }
});
test('Wheel, minor11 and role/call ingredients do not reverse; direct wins retain kirifuda',()=>{
 const minor=fixture(3,'wand-11 wand-2','sword-9');ok(R.play(minor,0,['wand-11'],'normal'));assert.equal(minor.direction,1);assert.equal(minor.turn,1);assert.equal(minor.back,true);
 const wheel=fixture(3,'major-10 wand-2','sword-9');ok(R.play(wheel,0,['major-10'],'normal'));assert.equal(wheel.direction,1);assert.equal(wheel.turn,1);assert.equal(wheel.back,false);
 for(const call of [false,true]){const ids=(call?'':'wand-9 ')+'major-11 cup-10 sword-12 coin-13';const s=fixture(3,ids+' wand-2',call?'wand-9':'');ok(R.play(s,0,ids.split(' '),call?'call':'role'));assert.equal(s.direction,1);assert.equal(s.turn,1);assert.equal(s.events.some(e=>e.type==='reverse'),false);}
 const final=fixture(3,'major-11','cup-9');ok(R.play(final,0,['major-11'],'normal'));assert.equal(final.winner,0);assert.equal(final.lastCardHan,1);assert.equal(final.events.some(e=>e.type==='reverse'),false);
 const legacy=fixture(3,'wand-7 wand-2','sword-6');delete legacy.direction;ok(R.play(legacy,0,['wand-7'],'normal'));assert.equal(legacy.turn,1);
});
test('Temperance resolves active effects without sweeping cards or scores',()=>{
 const s=fixture(4,'major-14 wand-2','major-20');
 Object.assign(s,{back:true,lock:'cup',direction:-1,judgement:true,judgementTriggerCard:get('major-20')});
 s.han[0]=3; s.players[2].grave=[get('cup-7')];
 ok(R.play(s,0,['major-14'],'normal'));
 assert.deepEqual([s.back,s.lock,s.judgement,s.judgementTriggerCard,s.turn],[false,null,false,undefined,1]);
 assert.equal(s.events.filter(e=>e.type==='reset').length,1);
 assert.deepEqual(s.field.plays.flatMap(p=>p.cards.map(c=>c.id)),['major-20','major-14']);
 assert.equal(s.han[0],4);
 assert.deepEqual(s.temperanceHan,[1,0,0,0]);
 passAll(s);
 assert.equal(s.phase,'play');
 assert.deepEqual(s.players[2].grave.map(c=>c.id),['cup-7']);
});
test('Temperance is not exempt from either eight cut, nor reverses its own entry-strength check',()=>{
 for(const cut of ['wand-8','major-8']){
  const s=fixture(3,'major-14 wand-2',cut);
  s.cut=true;
  assert.match(R.play(s,0,['major-14'],'normal').reason,/8のあと/);
  assert.equal(s.cut,true);
  assert.equal(s.turn,0);
 }
 const s=fixture(4,'major-14 wand-2','wand-13');
 s.back=true;
 assert.match(R.play(s,0,['major-14'],'normal').reason,/弱い数字/);
 assert.equal(s.back,true);
});

test('Justice Execution adds one han only to the player removing active back with Justice',()=>{
 for (const cards of ['major-11','major-11 wand-11','wand-11']) {
  const field=cards.includes(' ')?'cup-12 sword-12':'cup-12';
  const s=fixture(3,cards+' wand-3',field);s.back=true;
  ok(R.play(s,0,cards.split(' '),'normal'));
  const earned=cards.includes('major-11')?1:0;
  assert.equal(s.back,false);assert.equal(s.turn,1);
  assert.deepEqual(s.han,[earned,0,0]);
  assert.equal(s.events.filter(e=>e.type==='justiceHan').length,earned);
  passAll(s);
  ok(R.play(s,0,['wand-3'],'normal'));
  const match=M.createMatch({players:3});match.round=s;
  assert.equal(M.settleRound(match).winnerHan,1+earned+(s.dealer===0?1:0));
 }
 const start=fixture(3,'major-11 wand-2','cup-9');ok(R.play(start,0,['major-11'],'normal'));
 assert.equal(start.back,true);assert.equal(start.han[0],0);
 const final=fixture(3,'major-11','cup-12');final.back=true;ok(R.play(final,0,['major-11'],'normal'));
 assert.equal(final.lastCardHan,1);assert.equal(final.han[0],0);
 const reset=fixture(3,'major-14 wand-2','sword-15');reset.back=true;
 // Temperance's reset never grants Justice Execution.
 reset.field.plays[0].cards=[get('major-20')];ok(R.play(reset,0,['major-14'],'normal'));
 assert.equal(reset.back,false);assert.equal(reset.justiceHan,undefined);assert.equal(reset.han[0],1);
});

test('Temperance earns Purification for each kind of actual reset, never on an empty effect',()=>{
 for(const flags of [{lock:'cup'},{back:true},{judgement:true},{lock:'cup',back:true,judgement:true},{}]){
  const s=fixture(3,'major-14 wand-2',flags.back?'major-20':'cup-13');Object.assign(s,flags);
  ok(R.play(s,0,['major-14'],'normal'));
  const earned=Object.keys(flags).length?1:0;
  assert.equal(s.han[0],earned);assert.equal(s.events.filter(e=>e.type==='temperanceHan').length,earned);
  assert.equal(s.events.filter(e=>e.type==='reset').length,earned);
 }
 const last=fixture(3,'major-14','major-20');last.back=true;
 ok(R.play(last,0,['major-14'],'normal'));assert.equal(last.han[0],0);assert.equal(last.lastCardHan,1);
});

test('ordinary three of a kind scores immediately, including a direct win',()=>{
 for(const spare of ['', ' wand-3']){
  const s=fixture(3,'wand-7 cup-7 coin-7'+spare,'');
  ok(R.play(s,0,['wand-7','cup-7','coin-7'],'normal'));
  assert.deepEqual(s.tripletHan,[1,0,0]);assert.deepEqual(s.han,[1,0,0]);
  assert.equal(s.events.filter(e=>e.type==='tripletHan').length,1);
  if(!spare){
   assert.equal(s.winner,0);
   const match=M.createMatch({players:3});match.round=s;
   assert.equal(M.settleRound(match).winnerHan,2+(s.dealer===0?1:0));
  }
 }
 const pair=fixture(3,'wand-7 cup-7 wand-3');
 ok(R.play(pair,0,['wand-7','cup-7'],'normal'));assert.equal(pair.han[0],0);
});
