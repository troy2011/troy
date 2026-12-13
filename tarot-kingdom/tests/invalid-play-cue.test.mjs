import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,viewRoom,TURN_MS} from '../server/game.mjs';
import {buildDeck} from '../public/js/kingdomTable/rules.js';
import {createMatch,startRound} from '../public/js/kingdomTable/match.js';

test('invalid play cues only report a human’s verified illegal selection to other viewers',()=>{
    const match=createMatch({players:3}); startRound(match);
    const deck=buildDeck();
    match.round.players[0].hand=['wand-3','cup-5'].map(id=>deck.find(card=>card.id===id));
    Object.assign(match.round,{phase:'play',turn:0,field:{kind:null,count:0,role:null,plays:[]}});
    const room={code:'SHAKE2',owner:'a',seats:3,status:'playing',turnAt:Date.now(),match,
        members:['a','b','c'].map(id=>({id,name:id,rating:1000}))};
    const report=(ids,seat=0)=>applyAction(room,seat,{type:'invalidPlayCue',ids});
    const before=JSON.stringify(match), turnAt=room.turnAt;
    assert.deepEqual(report(['wand-3']),{ok:true,ignored:true});
    assert.deepEqual(report(['wand-3','wand-3']),{ok:true,ignored:true});
    assert.deepEqual(report(['wand-3','unknown']),{ok:true,ignored:true});
    assert.equal(report(['wand-3','cup-5'],1).ok,false);
    assert.equal(viewRoom(room,'b',0).invalidPlayCue,undefined);
    assert.deepEqual(report(['wand-3','cup-5']),{ok:true});
    assert.deepEqual(viewRoom(room,'b',1).invalidPlayCue,{by:2,at:room.invalidPlayCue.at});
    assert.equal(viewRoom(room,'a',1).invalidPlayCue,undefined);
    assert.deepEqual(report(['wand-3','cup-5']),{ok:true,ignored:true});
    assert.equal(JSON.stringify(match),before);
    assert.equal(room.turnAt,turnAt);
    room.invalidPlayCue.at-=4000;
    assert.equal(viewRoom(room,'b',1).invalidPlayCue,undefined);
    room.turnAt-=TURN_MS;
    assert.deepEqual(report(['wand-3','cup-5']),{ok:true,ignored:true});
});
