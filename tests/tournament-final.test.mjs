import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
const deck=R.buildDeck(), cards=s=>s.split(' ').filter(Boolean).map(id=>deck.find(c=>c.id===id));
const put=(hand,base='',r=R.createRound({players:3}))=>Object.assign(r,{events:[],openingWin:null,phase:'play',winner:null,turn:0,last:2,back:false,cut:false,lock:null,judgement:false,passed:[],han:[0,0,0],players:[hand,'cup-2 coin-2','cup-3 coin-3'].map(s=>({hand:cards(s),grave:[],exiled:[]})),field:{kind:base?'normal':null,count:base?1:0,plays:base?[{by:2,start:true,cards:cards(base)}]:[],role:null}});
function act(state,ids,type){const r=R.play(state,0,ids.split(' '),type);assert.equal(r.ok,true,r.reason);}
test('The Fool, The Magician, and The Devil upgrade four Aces to Five; old High cases are ordinary',()=>{
 const aces=cards('wand-15 cup-15 sword-15 coin-15');
 for(const x of deck.filter(c=>!aces.includes(c))){
   const upgrades=['major-0','major-1','major-15'].includes(x.id);
   const role=R.evaluateRole([...aces,x]);
   assert.equal(R.roleRank(role),upgrades?7:4,x.id);
   assert.equal(R.roleHan(role),upgrades?8:4,x.id);
 }
 const forms=['wand-3 cup-4 sword-5 coin-6 wand-7','cup-2 cup-4 cup-6 cup-9 cup-12','wand-7 cup-7 coin-7 wand-9 sword-9','wand-9 cup-9 coin-9 sword-9 cup-3','major-16 major-17 major-18 major-19 major-21','wand-7 cup-7 sword-7 coin-7 major-7','sword-3 sword-4 sword-5 sword-6 sword-7','cup-11 cup-12 cup-13 cup-14 cup-15'].map(s=>R.evaluateRole(cards(s)));
 assert.deepEqual(forms.map(R.roleHan),[2,2,3,4,5,8,8,12]);
 for(let i=1;i<forms.length;i++)assert.ok(R.compareRoles(forms[i],forms[i-1])>0);
 const own='major-16 major-17 major-18 major-19';
 assert.equal(R.checkCall(put(own,'major-20'),0,cards(own)).ok,false);
 assert.equal(R.checkCall(put(own,'major-21'),0,cards(own)).ok,true);
});
test('Aces plus The Devil go out for 8 base han without triggering a swap',()=>{
 const ids='wand-15 cup-15 sword-15 coin-15 major-15';
 const r=put(ids);
 act(r,ids,'role');
 assert.equal(r.winner,0);
 assert.equal(r.han[0],9); // Five of a Kind plus Full Sail.
 assert.ok(!r.events.some(e=>e.type==='exchange'));
 const hand='wand-15 cup-15 sword-15 coin-15';
 const denied=R.checkCall(put(hand,'major-15'),0,cards(hand));
 assert.equal(denied.ok,false);
 assert.match(denied.reason,/大札の場はザ・ワールドだけ/);
 const recipe=ids.split(' ');
 for(const base of hand.split(' ')){
   const remaining=recipe.filter(id=>id!==base).join(' ');
   const call=put(remaining,base);
   const accepted=R.checkCall(call,0,cards(remaining));
   assert.equal(accepted.ok,true,base);
   assert.equal(R.roleRank(accepted.role),7);
   assert.equal(R.rolePlayHan(accepted.role,true),7);
   act(call,remaining,'call');
   assert.equal(call.han[0],8); // 7 for the role, 1 for Full Sail.
 }
 assert.equal(R.checkNormal(put('major-0'),0,cards('major-0')).ok,true);
 assert.equal(R.checkNormal(put('major-0','cup-2'),0,cards('major-0')).ok,false);
});
test('Full House Call counts only the four selected cards, including Fool shapes',()=>{
 for(const [ids,base,waits,han] of [
  ['wand-7 cup-7 wand-9 cup-9','sword-7',2,1],
  ['wand-7 cup-7 sword-7 cup-9','sword-9',1,2],
  ['major-0 cup-7 sword-7 cup-9','sword-9',1,2],
 ]) {
   const s=put(ids+' coin-9',base);
   const res=R.checkCall(s,0,cards(ids));assert.ok(res.ok);assert.equal(res.role.callWaits,waits);
   act(s,ids,'call');assert.equal(s.events.find(e=>e.type==='han').add,han);
 }
});
test('second played role awards +3 then +6 in the next qualifying round, once each',()=>{
 const ids='wand-3 cup-4 sword-5 coin-6 wand-7';
 const m=M.createMatch({players:3});
 for(const expected of [3,6]){
   const s=put(ids,'',M.startRound(m));
   s.events.push({type:'play',by:0,kind:'role',cards:cards(ids),role:R.evaluateRole(cards(ids))},
       {type:'han',by:0,add:2,role:R.evaluateRole(cards(ids))});
   s.han[0]=2;
   act(s,ids,'role');
   assert.equal(s.han[0],5+expected);
   const result=M.settleRound(m);
   assert.ok(M.settlementHanBreakdown(m,result).some(e=>e.label===(expected===3?'ブロードサイド':'ダブルブロードサイド')&&e.han===expected));
   const n=m.broadsides[0];M.settleRound(m);assert.equal(m.broadsides[0],n);
   m.over=false;m.chips=[1000,1000,1000];
 }
});
test('a beaten Call counts toward Broadside; a surviving Call still scores its own Đ',()=>{
 const own='wand-3 cup-4 sword-5 coin-6 wand-4 cup-5 sword-6 coin-7';
 const s=put(own,'cup-2');
 s.players[1].hand=cards('sword-3 sword-4 sword-7 sword-9 sword-11 wand-8 cup-14');
 s.players[2].hand=cards('coin-2 coin-3 coin-4 coin-5 coin-8 coin-9 coin-10 coin-11');
 act(s,'wand-3 cup-4 sword-5 coin-6','call');
 assert.equal(s.han[0],0);
 assert.equal(R.play(s,1,cards('sword-3 sword-4 sword-7 sword-9 sword-11').map(c=>c.id),'role').ok,true);
 assert.ok(R.pass(s,2).ok); assert.ok(s.events.some(e=>e.type==='pass'&&e.by===0&&e.auto));
 assert.equal(s.turn,1); assert.equal(s.han[0],0);
 assert.equal(R.play(s,1,['wand-8'],'normal').ok,true);
 assert.ok(R.pass(s,2).ok);
 act(s,'wand-4 cup-5 sword-6 coin-7','call');
 assert.equal(s.winner,0);
 assert.deepEqual(s.events.filter(e=>e.type==='broadsideHan').map(e=>[e.by,e.add]),[[0,3]]);
 assert.deepEqual(s.events.filter(e=>e.type==='han'&&e.by===0).map(e=>e.add),[1]);
 assert.equal(s.han[0],5);
});
test('No Quarter bills only a losing seat who passed on a legal move and records the winner',()=>{
 const m=M.createMatch({players:3});
 const s=put('cup-5 wand-6','',M.startRound(m));
 s.players[1].hand=cards('cup-10 coin-2');
 s.players[2].hand=cards('cup-3 coin-3');
 // Use a six to avoid 5's skip; one opponent can reply, the other cannot.
 act(s,'wand-6','normal');
 assert.ok(R.pass(s,1).ok);assert.ok(R.pass(s,2).ok);
 act(s,'cup-5','normal');
 const res=M.settleRound(m);
 assert.equal(res.payments[0].noQuarter,true);
 assert.equal(res.payments[1].noQuarter,undefined);
 assert.equal(res.payments[0].owed-res.payments[1].owed,20);
 assert.deepEqual(s.events.filter(e=>e.type==='noQuarterWin'),[{type:'noQuarterWin',by:0,chargedSeats:[1]}]);
});

test('No Quarter is counted once with two liable seats and never adds to the winner multiplier',()=>{
 const m=M.createMatch({players:3});
 const s=put('cup-5 wand-6','',M.startRound(m));
 s.players[1].hand=cards('cup-10 coin-2');
 s.players[2].hand=cards('cup-11 coin-3');
 act(s,'wand-6','normal');
 assert.ok(R.pass(s,1).ok); assert.ok(R.pass(s,2).ok);
 act(s,'cup-5','normal');
 const winnerHan=M.seatHan(m,0);
 const first=M.settleRound(m);
 assert.equal(first.winnerHan,winnerHan);
 assert.deepEqual(first.payments.map(p=>[p.from,p.noQuarter]),[[1,true],[2,true]]);
 assert.equal(M.settleRound(m),first);
 assert.deepEqual(s.events.filter(e=>e.type==='noQuarterWin'),[{type:'noQuarterWin',by:0,chargedSeats:[1,2]}]);
});

test('No Quarter neither charges nor credits when the round is an opening win or the opponent played',()=>{
 for(const [openingWin, alreadyPlayed] of [['even',false],[null,true]]) {
   const m=M.createMatch({players:3});
   const s=put('cup-5','',M.startRound(m));
   Object.assign(s,{phase:'over',winner:0,openingWin,declinedLegalPlay:[false,true,false]});
   if(alreadyPlayed) s.events.push({type:'play',by:1,kind:'normal'});
   const settled=M.settleRound(m);
   assert.ok(settled.payments.every(p=>!p.noQuarter));
   assert.ok(s.events.every(e=>e.type!=='noQuarterWin'));
 }
});

test('four Aces plus Fool score Five both from the hand and via Call on an Ace',()=>{
 const all='wand-15 cup-15 sword-15 coin-15 major-0';
 const r=put(all);
 act(r,all,'role');
 assert.equal(r.han[0],9);
 assert.equal(r.lastPlay.role.fool,true);
 const four='cup-15 sword-15 coin-15 major-0';
 const call=put(four,'wand-15');
 act(call,four,'call');
 assert.equal(call.lastPlay.role.rank,7);
 assert.equal(call.han[0],8);
 assert.equal(R.checkCall(put('wand-15 cup-15 sword-15 coin-15','major-0'),0,cards('wand-15 cup-15 sword-15 coin-15')).ok,false);
});

test('four 8s and the Fool still make Five without the single-card Eight effect',()=>{
 const ids='wand-8 cup-8 sword-8 coin-8 major-0';
 const shape=R.evaluateRole(cards(ids));
 assert.equal(R.roleRank(shape),7); assert.equal(R.roleHan(shape),8); assert.equal(shape.fool,true);
 const r=put(ids+' cup-7');
 act(r,ids,'role');
 assert.equal(r.lastPlay.role.rank,7); assert.equal(r.cut,false); assert.ok(!r.events.some(e=>e.type==='cut'));
});

test('the Magician makes five ones with all four Aces, only in that five-card pattern',()=>{
 const all='wand-15 cup-15 sword-15 coin-15 major-1';
 const round=put(all);
 act(round,all,'role');
 assert.deepEqual(round.lastPlay.role,{rank:7,tb:[1]});
 assert.equal(round.han[0],9);
 const hand='cup-15 sword-15 coin-15 major-1';
 const call=put(hand,'wand-15');
 act(call,hand,'call');
 assert.deepEqual(call.lastPlay.role,{rank:7,tb:[1]});
 assert.equal(call.han[0],8);
 assert.equal(R.checkNormal(put('major-1 wand-15'),0,cards('major-1 wand-15')).ok,false);
 assert(R.compareRoles(R.evaluateRole(cards('wand-2 cup-2 sword-2 coin-2 major-2')), R.evaluateRole(cards(all)))>0);
});
