import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch } from '../public/js/kingdomTable/match.js';
import { poolAmounts, startPoolRound, syncHanPool, settlePoolRound } from '../public/js/kingdomTable/roundPool.js';
import { viewRoom } from '../server/game.mjs';

const deck = () => Array.from({length:46}, (_, i) => ({id:'test-' + i, num:2 + i % 10, major:false, suit:'wand'}));
function setup(seats = 3) {
    const match = createMatch({players:seats});
    startPoolRound(match, deck());
    Object.assign(match.round, {phase:'play', winner:null, openingWin:null, events:[]});
    return match;
}
function end(match, winner) {
    Object.assign(match.round, {phase:'over', winner});
    return settlePoolRound(match);
}

test('earned han stakes ten points, normal payout is unchanged, and settlement does not repeat', () => {
    const m = setup();
    m.round.han = [2,1,0];
    syncHanPool(m); syncHanPool(m);
    assert.deepEqual(poolAmounts(m), [20,10,0]);
    assert.deepEqual(m.chips, [980,990,1000]);
    m.round.players.forEach(player => { player.hand = []; });
    m.round.players[1].hand = [{num:4}];
    const r = end(m,0);
    assert.equal(r.winnerHan,4);
    assert.equal(r.payments[0].paid,40);
    assert.deepEqual(r.hanPool,{bySeat:[20,10,0],collected:30});
    assert.deepEqual(m.chips,[1050,950,1000]);
    assert.equal(settlePoolRound(m),r);
    assert.deepEqual(m.chips,[1050,950,1000]);
});

test('Devil transfer reassigns reservations, and hidden finishing card does not stake', () => {
    const m = setup(4);
    m.round.han = [0,1,0,0];
    m.round.lastCardHan = 1;
    syncHanPool(m);
    assert.deepEqual(m.chips, [1000,990,1000,1000]);
    m.round.han = [1,0,0,0];
    syncHanPool(m);
    assert.deepEqual(poolAmounts(m),[10,0,0,0]);
    assert.deepEqual(m.chips, [990,1000,1000,1000]);
    const r = end(m,0);
    assert.equal(r.hanPool.collected,20);
});

test('draw roles carry forward, terminal draw refunds, and lack of chips does not end a carry-only draw', () => {
    const m = setup();
    m.chips = [20,8,1000];
    m.round.han = [3,1,0];
    assert.equal(end(m,null).hanPool.carried,20);
    assert.equal(m.over,false);
    assert.deepEqual(m.chips,[0,8,1000]);
    startPoolRound(m,deck());
    Object.assign(m.round,{phase:'play', winner:null, openingWin:null, events:[]});
    assert.deepEqual(poolAmounts(m),[20,0,0]);
    m.roundIndex = m.rounds - 1;
    assert.equal(end(m,null).hanPool.refunded,20);
    assert.equal(m.over,true);
    assert.deepEqual(m.chips,[20,8,1000]);
});

test('an all-in winner collecting their own stake does not end the match prematurely', () => {
    const m = setup();
    m.chips = [10,1000,1000];
    m.round.han = [1,0,0];
    m.round.players.forEach(p => { p.hand = []; });
    assert.equal(end(m,0).hanPool.collected,10);
    assert.equal(m.chips[0],10);
    assert.equal(m.over,false);
});

test('server snapshots rotate public chip stacks and their settlement with seats', () => {
    const m = setup();
    m.round.han = [2,1,3];
    syncHanPool(m);
    const room = {code:'TEST', owner:'a', members:['a','b','c'].map(id => ({id,name:id,rating:1500})), match:m, seats:3, status:'playing', turnAt:0};
    assert.deepEqual(viewRoom(room,'b',1).match.hanPool.current,[10,30,20]);
    end(m,2);
    const result = viewRoom(room,'b',2).match.lastResult;
    assert.equal(result.winner,1);
    assert.deepEqual(result.hanPool.bySeat,[10,30,20]);
});
