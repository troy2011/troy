import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch } from '../public/js/kingdomTable/match.js';
import { poolAmounts, startPoolRound, syncHanPool, settlePoolRound } from '../public/js/kingdomTable/roundPool.js';
import { finishRound, viewRoom } from '../server/game.mjs';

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

test('ordinary 3/4-player matches continue past the old deal cap until every dealer passes', () => {
    for(const seats of [3,4]){
        const m=createMatch({players:seats});
        function deal(winner){
            startPoolRound(m,deck());
            Object.assign(m.round,{phase:'play',winner:null,openingWin:null,events:[],han:Array(seats).fill(0)});
            m.round.players.forEach(player=>{player.hand=[];});
            return end(m,winner);
        }
        for (let i=0;i<2*seats+1;i++){
            assert.equal(deal(0).repeat,true);
            assert.equal(m.over,false);
            assert.equal(m.dealer,0);
        }
        for(let i=0;i<seats;i++){
            assert.equal(deal((i+1)%seats).repeat,false);
            assert.equal(m.over,i===seats-1);
        }
        assert.equal(m.roundIndex,seats);
    }
});

for (const seats of [3,4]) {
    test(`final dealer in a ${seats}-seat ordinary match ends only with the sole lead after pool settlement`, () => {
        const m = createMatch({players:seats});
        m.lastDealerTopOut = true;
        m.roundIndex = seats - 1;
        m.dealer = seats - 1;
        m.repeats = 1;
        m.chips = [1100,...Array(seats-2).fill(1050),1000];
        startPoolRound(m,deck());
        Object.assign(m.round,{phase:'play',winner:null,openingWin:null,events:[]});
        m.round.players.forEach(p=>{p.hand=[];});
        m.round.players[0].hand = [{num:4}];
        m.round.han = [8,...Array(seats-1).fill(0)];
        const result = end(m,m.dealer);
        // Payout brings the dealer to 1020, still behind 1050 until collecting the pool.
        assert.equal(result.hanPool.collected,80);
        assert.equal(m.chips[m.dealer],1100);
        assert.equal(m.chips[0],1000);
        assert.equal(m.over,true);
        assert.equal(result.lastDealerTopOut,true);
        assert.equal(result.repeat,false);
        assert.equal(result.label,`第${seats}局 1本場`);
        assert.equal(m.repeats,1);
        assert.equal(startPoolRound(m,deck()),null);
        assert.equal(settlePoolRound(m),result);
    });
}

test('final dealer tied or behind keeps playing; scope is frozen for matches already running', () => {
    for(const [enabled, chips] of [[true,[1100,1000,1100]],[true,[1100,1000,1099]],[false,[1000,1000,1100]]]){
        const m = createMatch({players:3});
        if(enabled) m.lastDealerTopOut=true;
        Object.assign(m,{roundIndex:2,dealer:2,chips});
        startPoolRound(m,deck());
        Object.assign(m.round,{phase:'play',winner:null,openingWin:null,events:[]});
        m.round.players.forEach(p=>{p.hand=[];});
        assert.equal(end(m,2).repeat,true);
        assert.equal(m.over,false);
    }
});

test('a sole-leading dealer still repeats before the final scheduled deal, even beyond the old cap', () => {
    const m = setup();
    Object.assign(m,{lastDealerTopOut:true,played:13,chips:[1500,1000,1000]});
    assert.equal(end(m,0).repeat,true);
    assert.equal(m.over,false);
});

test('rated server settlement and all seat views agree on the normal-match ending', () => {
    const m = createMatch({players:3});
    Object.assign(m,{lastDealerTopOut:true,roundIndex:2,dealer:2,chips:[1000,1000,1300]});
    startPoolRound(m,deck());
    Object.assign(m.round,{phase:'over',winner:2,openingWin:null,events:[]});
    const room = {code:'TEST', owner:'a', members:['a','b','c'].map(id => ({id,name:id,rating:1500})), match:m, seats:3, status:'playing', turnAt:0};
    finishRound(room);
    assert.equal(room.status,'finished');
    assert.equal(room.results.length,3);
    for(let i=0;i<3;i++){
        const view=viewRoom(room,room.members[i].id,i);
        assert.equal(view.match.lastResult.lastDealerTopOut,true);
        assert.equal(view.match.lastResult.winner,(2-i+3)%3);
        assert.equal(view.match.over,true);
    }
});
