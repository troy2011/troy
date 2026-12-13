import test from 'node:test';
import assert from 'node:assert/strict';
import { tableSeatCues } from '../public/js/kingdomTable/turnOrder.js';

const round = (n, data = {}) => ({ phase: 'play', players: Array(n).fill({}), turn: 0, field: { plays: [] }, ...data });
const play = (by, data = {}) => ({ by, cards: [{}], ...data });
test('the last field play owns the cue, not the next seat; passing does not change it', () => {
    for (const n of [3, 4]) {
        const field = { plays: [play(1), play(2)] };
        assert.deepEqual(tableSeatCues(round(n, { field })), { current: 0, owner: 2 });
        assert.deepEqual(tableSeatCues(round(n, { field, turn: 1, passed: [0] })), { current: 1, owner: 2 });
        assert.deepEqual(tableSeatCues(round(n, { field, turn: 2 })), { current: 2, owner: 2 });
    }
});
test('no owner for a flipped opening card or clear; calls and winning cards do have an owner', () => {
    assert.deepEqual(tableSeatCues(round(3, { field: { plays: [play(1, { start: true })] } })), { current: 0, owner: null });
    assert.deepEqual(tableSeatCues(round(3)), { current: 0, owner: null });
    assert.deepEqual(tableSeatCues(round(3, { field: { plays: [play(1), play(2, { call: true })] } })), { current: 0, owner: 2 });
    assert.deepEqual(tableSeatCues(round(3, { phase: 'over', field: { plays: [play(1)] } })), { current: null, owner: 1 });
    assert.deepEqual(tableSeatCues(null), { current: null, owner: null });
});
