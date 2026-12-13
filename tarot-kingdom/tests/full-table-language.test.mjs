import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateTable, translateTableTemplate, setTableLanguage } from '../public/js/kingdomTable/tableLocale.js?v=english-audit-v1';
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

test('static table text, titles and accessibility copy have an English rendering', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('../public/tarot-kingdom-table.html', import.meta.url), 'utf8');
    const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
    const markup = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
    const candidates = markup.split(/(<[^<>]+>)/).flatMap(part => part.startsWith('<')
        ? [...part.matchAll(/\b(?:aria-label|title|alt|placeholder)=(?:"([^"]*)"|'([^']*)')/g)].map(m => m[1] ?? m[2])
        : [part.trim()]);
    assert.ok(candidates.filter(s => japanese.test(s)).length > 100);
    for (const source of new Set(candidates.filter(s => japanese.test(s)))) {
        assert.doesNotMatch(translateTable(source, 'en'), japanese, 'English missing for: ' + source);
    }
    assert.equal(translateTable('出航にはランタンの油が20以上必要です。', 'en'), 'You need at least 20 mL of lantern oil to set sail.');
    assert.equal(translateTable('参加中の部屋 FNLT22 に戻ってください。', 'en'), 'Return to room FNLT22, which you already joined.');
});

test('English install metadata keeps one application identity and selects English on launch', async () => {
    const { readFileSync } = await import('node:fs');
    const read = file => JSON.parse(readFileSync(new URL('../public/' + file, import.meta.url), 'utf8'));
    const ja = read('tabletop.webmanifest'), en = read('tabletop-en.webmanifest');
    assert.equal(en.id, ja.id);
    assert.equal(en.lang, 'en');
    assert.equal(en.name, 'Tarot Kingdom');
    assert.equal(en.start_url, '/tarot-kingdom-table.html?lang=en');
    assert.deepEqual(en.icons, ja.icons);
});
