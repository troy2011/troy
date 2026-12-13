import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectionGuide} from '../public/js/kingdomTable/selectionGuide.js';

const round={field:{count:1,plays:[{cards:[{num:10}]}]}};
const defaultPick={kind:'normal',cards:[{num:7}],res:{ok:false},round};
const hint=(pick={})=>selectionGuide({...defaultPick,...pick});
test('an invalid selection is distinguished from cards that need one more',()=>{
 assert.deepEqual(hint({res:{reason:'より強い数字で返します'}}),'中央の10より大きい数字を。');
 assert.deepEqual(hint({res:{reason:'11バック中は弱い数字で返します'},lang:'en'}),'Ranks are reversed. Pick a rank lower than 10.');
 assert.deepEqual(hint({cards:[{},{},{}],completions:[{type:'call',cards:[{},{},{},{}]}]}),'あと1枚選ぶと、中央の1枚を奪って出せます。');
});

import {cardSelectionCopy} from '../public/js/kingdomTable/cardSelectionCopy.js';
test('selecting an 8, 5, or last white card shows the card effect, not a play verdict',()=>{
 const c=(num,major=false)=>({num,major,suit:'wand'});
 assert.equal(cardSelectionCopy([c(8)]),'この8を奪い、手札4枚と合わせて5枚役を作るときだけ返せる。');
 assert.equal(cardSelectionCopy([c(5),c(5,true)]),'次の3人の番を飛ばす。');
 assert.equal(cardSelectionCopy([c(8),c(8,true)]),'誰も返せず、中央の札はすぐに片づく。');
 assert.equal(cardSelectionCopy([c(11)],{lang:'en'}),'Reverses card ranks.');
 assert.equal(cardSelectionCopy([c(21,true)],{last:true}),'この札1枚で上がると＋1Đ。');
});

test('selection tells apart the four white counters without previewing the reversed-rank restriction',()=>{
 const names={16:['黄','yellow'],17:['青','blue'],18:['緑','green'],19:['赤','red']};
 for(const [num,[ja,en]] of Object.entries(names)){
   const cards=[{num:Number(num),major:true}];
   assert.equal(cardSelectionCopy(cards),`白＋${ja}。${ja}の札にだけ返せる（A含む）。`);
   assert.equal(cardSelectionCopy(cards,{lang:'en'}),`White + ${en}. It only answers ${en} cards, including the ace.`);
 }
});

test('the Fool copy introduces it as a Joker without an ace restriction',()=>{
 const cards=[{num:0,major:true}];
 assert.match(cardSelectionCopy(cards),/ジョーカー。5枚役で足りない数字を補う/);
 assert.doesNotMatch(cardSelectionCopy(cards),/Aの代わりにはなりません/);
});

test('Judgement identifies who recovers, Devil explains the penalty, and Death includes white cards', () => {
 assert.match(cardSelectionCopy([{num:20,major:true}]),/次に中央の札を流した人/);
 assert.match(cardSelectionCopy([{num:20,major:true}],{lang:'en'}),/Whoever clears the center next/);
 assert.match(cardSelectionCopy([{num:15,major:true}]),/1Đ渡す/);
 assert.match(cardSelectionCopy([{num:13,major:true}]),/白札も対象。最後の1枚は残る/);
 assert.equal(cardSelectionCopy([{num:15,major:false}]),'小札で一番強い札（数字は15）。');
 assert.match(cardSelectionCopy([{num:21,major:true}]),/白札5枚で「ザ・ワールド」/);
});

import {buildDeck,checkCall} from '../public/js/kingdomTable/rules.js';
test('a rejected white-card flush explains what lets the player take the center card',()=>{
 const deck=buildDeck(), get=n=>deck.find(c=>c.id==='major-'+n);
 const cards=[2,3,4,6].map(get), center=get(10);
 const state={field:{kind:'normal',count:1,plays:[{cards:[center]}]},players:[{hand:cards}]};
 const res=checkCall(state,0,cards);
 assert.equal(res.ok,false);
 assert.equal(hint({kind:'call',cards,res,round:state}),'白札は奪えません。手札から21（世界）を含む白札4枚を選ぶと、ザ・ワールドになります。');
 assert.doesNotMatch(hint({kind:'call',cards,res,round:state,lang:'en'}),/call/i);
 const withWorld=[2,3,4,21].map(get);
 assert.equal(checkCall({...state,players:[{hand:withWorld}]},0,withWorld).ok,true);
});

test('rejected mixed selections get the short white-card message, without hiding a completed World or a certain clear',()=>{
 const deck=buildDeck(), get=id=>deck.find(c=>c.id===id), white=n=>get('major-'+n);
 const cards=['major-2','wand-4','cup-7','coin-11'].map(get);
 const state=(top,hand,cut=false)=>({cut,field:{kind:'normal',count:1,plays:[{cards:[top]}]},players:[{hand}]});
 const round=state(white(10),cards);
 const res=checkCall(round,0,cards);
 assert.equal(res.reason,'場札と合わせて5枚役になっていません');
 assert.equal(hint({kind:'call',cards,res,round,completions:[{type:'role',cards:[...cards,white(21)]}]}),'白札は奪えません。');
 assert.equal(hint({kind:'call',cards,res,round,lang:'en'}),'You cannot take this white card.');
 const fourWhite=[2,3,4,6].map(white);
 assert.equal(checkCall(state(white(21),fourWhite),0,fourWhite).role.rank,5);
 const withWorld=[2,3,4,21].map(white);
 const cutRound=state(white(8),withWorld,true);
 assert.match(hint({kind:'call',cards:withWorld,res:checkCall(cutRound,0,withWorld),round:cutRound}),/すぐ片づく/);
});

test('a first-move rejection explains the last-card exception without changing legality',()=>{
 const center={field:{kind:null,count:0,plays:[]}};
 const world=buildDeck().find(c=>c.id==='major-21');
 assert.match(hint({cards:[world],res:{reason:'この大札は初手に出せません'},round:center}),/手札がこの1枚だけなら中央が空でも出せます/);
});

test('white-card recovery text includes the hand limit and does not describe exile as a discard',()=>{
 assert.match(cardSelectionCopy([{num:20,major:true}]),/手札が7枚以下/);
 assert.match(cardSelectionCopy([{num:12,major:false}]),/除外できる/);
 assert.doesNotMatch(cardSelectionCopy([{num:12,major:false}]),/捨てる|白札/);
});

test('other failed takes use plain words instead of the move name',()=>{
 const reasons=['コールは手札4枚で行います','コールは1枚の場にだけできます','8のあとはコールかパスだけです','通常出しの場に手札だけの5枚役は重ねられません'];
 for(const reason of reasons){
   assert.match(hint({res:{reason}}),/奪/);
   assert.doesNotMatch(hint({res:{reason}}),/コール/);
   assert.doesNotMatch(hint({res:{reason},lang:'en'}),/\bcall\b/i);
 }
});

test('the rejected flush explains the Magician in each center suit',()=>{
 const reason='そのスートを5枚以上持っているとフラッシュのコールはできません';
 for(const [suit,color] of Object.entries({wand:'赤',cup:'青',sword:'黄',coin:'緑'})){
  const pick={round:{field:{count:1,plays:[{cards:[{num:7,suit}]}]}},
    res:{ok:false,reason},kind:'call',hand:[{major:true,num:1}]};
  assert.equal(hint(pick),`魔術師も${color}なので、手札に${color}が5枚以上あります。場の札は奪えません。`);
  assert.doesNotMatch(hint({...pick,hand:[]}),/魔術師/);
 }
});
