import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
import { tick, CPU_MS } from '../server/game.mjs';
import { chooseCrewAction } from '../server/crew-ai.mjs';
import { SOLO_CPU_POLICY } from '../server/cpu-calibration.mjs';

const ratings = [undefined, 870, 1000, 1090, 1140, 1500];
function fixture(own, { phase = 'retrieve', grave = [], others = [['sword-8'], ['wand-9']] } = {}) {
    const all = R.buildDeck(), get = id => all.find(card => card.id === id);
    const used = new Set([...own, ...grave, ...others.flat(), ...(phase === 'retrieve' ? ['major-20'] : ['sword-12'])]);
    const state = R.createRound({ players: 3 });
    Object.assign(state, {
        players: [own, ...others].map((ids, seat) => ({ hand: ids.map(get), grave: seat === (phase === 'retrieve' ? 1 : 0) ? (phase === 'retrieve' ? grave : ['sword-12']).map(get) : [], exiled: [] })),
        deck: all.filter(card => !used.has(card.id)), aside: phase === 'retrieve' ? [get('major-20')] : [],
        field: { kind: null, count: 0, role: null, plays: [] }, turn: 0, last: 0, phase, winner: null, openingWin: null,
        back: false, lock: null, direction: 1, cut: false, passed: [], trashBy: null, judgement: false, drew: false, ceded: 0,
        han: [0, 0, 0], lastCardHan: 0, lastPlay: null, events: [],
    });
    return state;
}
const decide = (state, rating) => chooseAction(state, 0, { rating, random: () => 0.5 });

test('CPU declines retrieval when the empty-field lead can finish its current hand', () => {
    for (const own of [['cup-7'], ['major-7'], ['wand-7', 'cup-7'], ['sword-3', 'sword-4', 'sword-5', 'sword-6', 'sword-7']]) {
        const state = fixture(own, { grave: own[0] === 'major-7' ? ['coin-7'] : own.length === 5 ? ['sword-9'] : ['cup-5'] });
        for (const rating of ratings) {
            const before = structuredClone(state);
            assert.deepEqual(decide(state, rating), { type: 'retrieve', id: null });
            assert.deepEqual(state, before, 'planning does not mutate the live round');
        }
    }
});

test('higher CPU levels reject a retrieval that adds a future play but still recover useful groups and roles', () => {
    for (const rating of [1090, 1115, 1140, 1500]) {
        assert.deepEqual(decide(fixture(['cup-7', 'wand-2'], { grave: ['cup-5'] }), rating), { type: 'retrieve', id: null });
        for (const [own, grave, expected] of [
            [['cup-7', 'wand-2'], ['cup-2'], 'cup-2'],
            [['sword-3', 'sword-4', 'sword-5', 'sword-6'], ['sword-7'], 'sword-7'],
        ]) {
            const state = fixture(own, { grave });
            assert.deepEqual(decide(state, rating), { type: 'retrieve', id: expected });
            assert.equal(R.retrieve(state, 0, expected).ok, true);
        }
        const state = fixture(['cup-7', 'wand-2'], { grave: ['cup-2'] });
        const hidden = structuredClone(state);
        hidden.players.slice(1).forEach(player => { player.hand = player.hand.map(() => ({})); });
        assert.deepEqual(decide(state, rating), decide(hidden, rating));
    }
});

test('every CPU level discards the minor from a final major/minor pair and earns kirifuda', () => {
    for (let num = 0; num <= 21; num++) for (const rating of ratings) {
        const state = fixture(['major-' + num, 'cup-7'], { phase: 'trash' });
        assert.deepEqual(decide(state, rating), { type: 'trash', id: 'cup-7' });
        assert.equal(R.trash(state, 0, 'cup-7').ok, true);
        const play = decide(state, rating);
        assert.equal(play.type, 'play'); assert.deepEqual(play.ids, ['major-' + num]);
        assert.equal(R.play(state, 0, play.ids, play.kind).ok, true);
        assert.equal(state.winner, 0); assert.equal(state.lastCardHan, 1);
    }
});

for (const phase of ['retrieve', 'trash']) test(`server CPU ticks preserve the finish after ${phase}`, () => {
    const match = M.createMatch({ players: 3 }); M.startRound(match);
    match.round = fixture(phase === 'retrieve' ? ['cup-7'] : ['major-16', 'cup-7'], { phase, grave: phase === 'retrieve' ? ['cup-5'] : [] });
    const room = { status: 'playing', turnAt: Date.now(), match,
        members: [{ id: null, rating: 1140 }, { id: 'viewer', rating: 1000 }, { id: 'other', rating: 1000 }] };
    assert.equal(tick(room, room.turnAt + CPU_MS - 1), false);
    assert.equal(tick(room, room.turnAt + CPU_MS), true);
    assert.equal(match.round.players[0].hand.length, 1);
    assert.equal(tick(room, room.turnAt + room.cpuPlan.delay), true);
    assert.equal(match.round.winner, 0); assert.equal(match.lastResult.lastCardHan, phase === 'trash' ? 1 : 0);
    assert.equal(match.chips.reduce((sum, chips) => sum + chips, 0), 3000);
});


test('every CPU level exiles a last minor immediately and preserves a final major bonus', () => {
    for (const rating of ratings) for (const id of ['cup-7', 'major-17']) {
        const state = fixture([id], { phase: 'trash' }); const action = decide(state, rating);
        assert.deepEqual(action, { type: 'trash', id: id.startsWith('major-') ? null : id });
        assert.equal(R.trash(state, 0, action.id).ok, true);
        if (id.startsWith('major-')) { assert.equal(state.phase, 'play'); const next = decide(state, rating); assert.equal(R.play(state, 0, next.ids, next.kind).ok, true); assert.equal(state.lastCardHan, 1); }
        else { assert.equal(state.phase, 'over'); assert.equal(state.lastCardHan, 0); }
        assert.equal(state.winner, 0);
    }
});

test('server CPU settles a final minor exile once', () => {
    const match = M.createMatch({ players: 3 }); M.startRound(match); match.round = fixture(['cup-7'], { phase: 'trash' });
    const room = { status: 'playing', turnAt: Date.now(), match, members: [{ id: null, rating: 1140 }, { id: 'one', rating: 1000 }, { id: 'two', rating: 1000 }] };
    assert.equal(tick(room, room.turnAt + CPU_MS), true); assert.equal(match.round.winner, 0); assert.equal(match.lastResult.lastCardHan, 0);
    const chips = [...match.chips]; assert.equal(tick(room, room.turnAt + CPU_MS), false); assert.deepEqual(match.chips, chips);
});


test('legacy pending Death choices at every CPU level limit exile to courts and resumes the next seat', () => {
    const all = R.buildDeck();
    for (const rating of ratings) for (const own of [['cup-11'], ['cup-11','wand-2','major-17'], ['sword-14','cup-11','major-11','wand-2']]) {
        const state = fixture(own, { phase: 'trash' }); state.trashKind = 'death'; state.field = { kind: 'normal', count: 1, role: null, plays: [{ by: 0, cards: [all.find(card => card.id === 'major-13')] }] };
        const action = decide(state, rating); assert.equal(action.type, 'trash'); assert.ok(R.trashCandidates(state, 0).some(card => card.id === action.id));
        assert.equal(R.trash(state, 0, action.id).ok, true);
        if (own.length === 1) { assert.equal(state.phase, 'over'); assert.equal(state.lastCardHan, 0); } else { assert.equal(state.phase, 'play'); assert.equal(state.turn, 1); }
        assert.equal(state.field.plays[0].cards[0].id, 'major-13');
    }
});


test('CPU exchanges isolated awkward cards but preserves a complete role or immediate win', () => {
    for(const rating of ratings) for(const own of [['major-17','cup-7'], ['cup-11','cup-12','cup-13','cup-14','cup-15'], ['cup-7']]) {
        const state=fixture(own,{phase:'exchange'}),before=structuredClone(state),action=decide(state,rating);
        assert.deepEqual(state,before);assert.equal(action.type,'exchange');
        assert.equal(action.id,own.length===2?'major-17':null);assert.equal(R.exchange(state,0,action.id).ok,true);assert.equal(state.players[0].hand.length,own.length);
        const hidden=structuredClone(before);hidden.players.slice(1).forEach(player=>player.hand=player.hand.map(()=>({})));hidden.deck.reverse();assert.deepEqual(decide(before,rating),decide(hidden,rating));
    }
});

test('1100 and below spend stronger cards in short hands, without missing an immediate finish', () => {
    const start = own => fixture(own, { phase: 'play', others: [['sword-8'], ['coin-6']] });
    for (const rating of [870, 1000, 1099, 1100]) {
        const state = start(['cup-3', 'wand-9']);
        const action = decide(state, rating);
        assert.deepEqual(action.ids, ['wand-9']);
        assert.equal(R.play(state, 0, action.ids, action.kind).ok, true);
        assert.deepEqual(state.players[0].hand.map(card => card.id), ['cup-3']);
        const reverse = start(['cup-3', 'wand-9']); reverse.back = true;
        assert.deepEqual(decide(reverse, rating).ids, ['cup-3']);
        const pair = start(['cup-3', 'wand-3', 'wand-9']);
        assert.deepEqual(new Set(decide(pair, rating).ids), new Set(['cup-3', 'wand-3']));
        const finish = start(['cup-3', 'wand-3']);
        assert.equal(decide(finish, rating).ids.length, 2);
        const reply = start(['cup-3', 'wand-9', 'coin-10']);
        const fieldIndex = reply.deck.findIndex(card => card.id === 'cup-7');
        reply.field = { kind: 'normal', count: 1, role: null, plays: [{ by: 2, cards: reply.deck.splice(fieldIndex, 1) }] };
        assert.deepEqual(decide(reply, rating).ids, ['coin-10']);
    }
    assert.deepEqual(decide(start(['cup-3', 'wand-9']), 1101).ids, ['cup-3']);
});

test('solo server applies the cutoff to displayed CPU rating, not the calibrated anchor', () => {
    const state = fixture(['cup-3', 'wand-9'], { phase: 'play', others: [['sword-8'], ['coin-6']] });
    const room = rating => ({ cpuPolicy: SOLO_CPU_POLICY, members: [{ id: null, rating }] });
    const random = () => 0.01;
    assert.deepEqual(chooseCrewAction(state, 0, room(1100), random).ids, ['wand-9']);
    assert.deepEqual(chooseCrewAction(state, 0, room(1101), random).ids, ['cup-3']);
    assert.deepEqual(chooseCrewAction(state, 0, { ...room(1100), christmasEvent: true }, random).ids, ['cup-3']);
});

test('in a rated CPU round, the server plays the stronger card and leaves the weaker one', () => {
    const match = M.createMatch({ players: 3 }); M.startRound(match);
    match.round = fixture(['cup-3', 'wand-9'], { phase: 'play', others: [['sword-8'], ['coin-6']] });
    const room = { cpuPolicy: SOLO_CPU_POLICY, status: 'playing', turnAt: Date.now(), match,
        members: [{ id: null, rating: 1100 }, { id: 'viewer', rating: 1100 }, { id: null, rating: 1150 }] };
    assert.equal(tick(room, room.turnAt + 2000), true);
    assert.deepEqual(match.round.field.plays.at(-1).cards.map(card => card.id), ['wand-9']);
    assert.deepEqual(match.round.players[0].hand.map(card => card.id), ['cup-3']);
});
