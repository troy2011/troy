import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateTable, translateTableTemplate, setTableLanguage } from '../public/js/kingdomTable/tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import { roundLabel } from '../public/js/kingdomTable/match.js';

test('supports Japanese and English table copy, preserving dynamic values', () => {
    setTableLanguage('ja');
    assert.equal(translateTable('歓声'), '歓声');
    assert.equal(translateTableTemplate`部屋 ${123456}`, '部屋 123456');
    setTableLanguage('en');
    assert.equal(translateTable('歓声'), 'Crowd cheers');
    assert.equal(translateTableTemplate`部屋 ${123456}`, 'Room 123456');
    assert.equal(translateTableTemplate`${'銀の海賊'} はパス`, '銀の海賊 passed');
    assert.equal(translateTable('場と同じ3枚で出してください'), 'Match the 3 cards on the table.');
    assert.equal(translateTable('参加中の部屋 123456 に戻ってください。'), 'Return to room 123456, which you already joined.');
    assert.equal(translateTable('第2局 1本場'), 'Round 2 · repeat 1');
    assert.equal(roundLabel({roundIndex:1,rounds:5,repeats:1},'en'), 'Round 2 · repeat 1');
    assert.equal(roundLabel({roundIndex:1,rounds:5,repeats:1},'ja'), '第2局 1本場');
    setTableLanguage('auto');
});
