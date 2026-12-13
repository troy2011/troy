import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
import { calculateRating, makeOpponents, cpuLevel, normalizeRating, CPU_RATING_ANCHORS } from '../public/js/kingdomTable/rating.js';

const rngFor = initial => {
    let seed = initial >>> 0;
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
};

test('equal-rated opponents give the same scale at three and four seats, with ties shared', () => {
    for (const opponents of [2, 3]) {
        const base = { playerRating: 1000, opponentRatings: Array(opponents).fill(1000) };
        assert.equal(calculateRating({ ...base, playerChips: 1500, opponentChips: Array(opponents).fill(500) }).change, 16);
        assert.equal(calculateRating({ ...base, playerChips: 500, opponentChips: Array(opponents).fill(1500) }).change, -16);
        assert.equal(calculateRating({ ...base, playerChips: 1000, opponentChips: Array(opponents).fill(1000) }).change, 0);
    }
    assert.equal(calculateRating({ playerRating: 1000, opponentRatings: [1000, 1000], playerChips: 1000, opponentChips: [1200, 800] }).change, 0);
    assert.equal(calculateRating({ playerRating: 1000, opponentRatings: [1000, 1000, 1000], playerChips: 1100, opponentChips: [1300, 900, 700] }).change, 5);
});

test('stronger opponents increase gains, weaker opponents increase losses, and ratings stay bounded', () => {
    const outcome = { playerRating: 1000, playerChips: 1500, opponentChips: [800, 700] };
    assert.ok(calculateRating({ ...outcome, opponentRatings: [1300, 1300] }).change > calculateRating({ ...outcome, opponentRatings: [700, 700] }).change);
    assert.equal(normalizeRating(-1000), 100);
    assert.equal(normalizeRating(4000), 3000);
    assert.throws(() => normalizeRating(NaN), RangeError);
    assert.throws(() => calculateRating({ ...outcome, opponentRatings: [1000] }), RangeError);
    assert.throws(() => calculateRating({ ...outcome, opponentRatings: [1000, 1000], playerChips: -1 }), RangeError);
});

test('opponents are reproducible, close to the player rating and confined to calibrated CPU anchors', () => {
    for (const seats of [3, 4]) {
        assert.deepEqual(makeOpponents(1000, seats, rngFor(20)), makeOpponents(1000, seats, rngFor(20)));
        assert.equal(makeOpponents(1000, seats, rngFor(20)).length, seats - 1);
        assert.ok(makeOpponents(1000, seats, rngFor(20)).every(rating => Math.abs(rating - 1000) <= 120));
        assert.ok(makeOpponents(100, seats, rngFor(20)).every(rating => rating >= CPU_RATING_ANCHORS[0]));
        assert.ok(makeOpponents(3000, seats, rngFor(20)).every(rating => rating <= CPU_RATING_ANCHORS.at(-1)));
    }
    assert.deepEqual(cpuLevel(1000), { lower: 1, upper: 2, blend: 0 });
    assert.deepEqual(cpuLevel(1045), { lower: 1, upper: 2, blend: 0.5 });
});

test('every difficulty uses only public opponent hand counts, not their hidden cards', () => {
    for (const rating of [600, ...CPU_RATING_ANCHORS, 1045, 1115, 1500]) {
        for (let seed = 0; seed < 20; seed += 1) {
            const state = R.createRound({ players: 4, rng: rngFor(seed + 100) });
            const changed = structuredClone(state);
            [changed.players[1].hand, changed.players[2].hand] = [changed.players[2].hand, changed.players[1].hand];
            assert.deepEqual(chooseAction(state, 0, { rating, random: rngFor(seed) }), chooseAction(changed, 0, { rating, random: rngFor(seed) }));
        }
    }
});

test('rated computers finish legal matches, conserve every card and chip, and keep last-card conditions', () => {
    for (let seed = 0; seed < 60; seed += 1) {
        const random = rngFor(seed + 9000), match = M.createMatch({ players: seed % 2 ? 3 : 4, rng: random });
        const ratings = CPU_RATING_ANCHORS.map((rating, seat) => rating + (seed % 3) * 20 - seat * 5);
        while (!match.over) {
            const state = M.startRound(match);
            for (let step = 0; state.phase !== 'over'; step += 1) {
                assert.ok(step < 3000);
                const p = state.turn, action = chooseAction(state, p, { rating: ratings[p], random });
                const result = action.type === 'play' ? R.play(state, p, action.ids, action.kind) : action.type === 'pass' ? R.pass(state, p)
                    : action.type === 'draw' ? R.draw(state, p) : action.type === 'cede' ? R.cede(state, p)
                        : action.type === 'deathSwap' ? R.deathSwap(state, p, action.id) : action.type === 'give' ? R.give(state, p, action.id) : action.type === 'trash' ? R.trash(state, p, action.id) : action.type === 'exchange' ? R.exchange(state, p, action.id) : action.type === 'ferry' ? R.ferry(state, p, action.id) : R.retrieve(state, p, action.id);
                assert.equal(result.ok, true, result.reason);
            }
            const cards = [...state.deck, ...state.aside, ...state.field.plays.flatMap(play => play.cards),
                ...state.players.flatMap(player => [...player.hand, ...player.grave, ...player.exiled])];
            assert.equal(cards.length, 78);
            assert.equal(new Set(cards.map(card => card.id)).size, 78);
            M.settleRound(match);
            assert.equal(match.chips.reduce((sum, chips) => sum + chips, 0), match.seats * 1000);
        }
    }
});
