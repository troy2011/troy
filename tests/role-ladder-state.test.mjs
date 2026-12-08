import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDeck,createRound,play} from '../public/js/kingdomTable/rules.js';
import {replyGuide} from '../public/js/kingdomTable/roleLadder.js';

test('an actual 1 + 4 CALL offers only legal five-card replies to the active seat; field stays unchanged',()=>{
  const r=createRound({players:3});
  const deck=buildDeck(),cards=ids=>ids.map(id=>deck.find(c=>c.id===id));
  Object.assign(r,{phase:'play',turn:1,direction:1,last:0,drew:false,passed:[],winner:null,lock:null,back:false,cut:false,openingWin:null,
    field:{kind:'normal',count:1,role:null,plays:[{by:0,cards:cards(['wand-6'])}]}});
  r.players[1].hand=cards(['cup-6','sword-6','wand-9','coin-9','coin-7','cup-8']);
  r.players[2].hand=cards(['wand-11','cup-11','sword-11','coin-11','wand-4','cup-4']);
  assert.equal(play(r,1,['cup-6','sword-6','wand-9','coin-9'],'call').ok,true);
  assert.equal(r.turn,2);
  assert.deepEqual(r.field.plays.map(p=>p.cards.length),[1,4]);
  const saved=JSON.stringify(r),guide=replyGuide(r,2);
  assert.equal(guide.current,3);assert.deepEqual([...guide.playable].sort(),[3,4]);
  assert.equal(JSON.stringify(r),saved);assert.equal(replyGuide(r,1),null);
  r.players[2].hand=cards(['wand-3','cup-3','sword-3','coin-4','wand-4']);
  assert.deepEqual([...replyGuide(r,2).playable],[]); // lower full house cannot respond
  r.phase='over';assert.equal(replyGuide(r,2),null);r.phase='play';
  r.field.plays.shift();assert.equal(replyGuide(r,2),null);
});
