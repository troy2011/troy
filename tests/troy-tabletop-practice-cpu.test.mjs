import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePracticeLineup } from '../public/tabletop-v65/js/kingdomTable/practiceCpu.js';

for (const [seats, expected] of [[3, [880, 1040]], [4, [870, 960, 1060]]]) {
    test(seats + '-seat practice retains the calibrated entry roster in every shuffle', () => {
        const deal = r => makePracticeLineup(seats, r);
        const orderings = new Set();
        for (let i = 0; i < expected.length; i++) {
            for (let j = 0; j < expected.length - 1; j++) {
                const rolls = [(i + 0.5) / expected.length, (j + 0.5) / (expected.length - 1)];
                const lineup = deal(() => rolls.shift());
                orderings.add(lineup.join(','));
                assert.deepEqual([...lineup].sort((a, b) => a - b), expected);
                lineup.fill(1); // A previous match never mutates the next roster.
            }
        }
        assert.equal(orderings.size, seats === 3 ? 2 : 6);
    });
}
test('unexpected seat counts cannot silently create empty practice tables', () => {
    assert.throws(() => makePracticeLineup(2), RangeError);
});
