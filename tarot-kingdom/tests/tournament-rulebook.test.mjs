import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { chapters, output, readSharedChapters, renderTournamentRules } from '../scripts/export-tournament-rules.mjs';
import { ROLE_NAMES, ROLE_HAN, roleStrength } from '../public/js/kingdomTable/rules.js';

const app = readFileSync(new URL('../public/tarot-kingdom-table-rules.html', import.meta.url), 'utf8');
const qr = readFileSync(output, 'utf8');
const shared = readSharedChapters(app);

test('the offline QR export uses exactly the app gameplay chapters', () => {
    assert.equal(qr, renderTournamentRules());
    for (const {id} of chapters) assert.ok(qr.includes(shared.get(id).text), id);
    assert.doesNotMatch(qr, /<script\b|CPU戦を途中で終了|オンラインの対人戦|参考資料.*改訂1|10翻/);
    for (const id of ['preparation','turn','clear','roles','call','effects','major','rescue','reference','fool','chips','eight']) {
        assert.equal([...qr.matchAll(new RegExp(` id="${id}"`, 'g'))].length, 1, id);
    }
    for (const [, id] of qr.matchAll(/href="#([a-z]+)"/g)) assert.ok(qr.includes(` id="${id}"`), id);
});

test('editing app rule text changes the QR export; removing a shared chapter fails loudly', () => {
    const revised = app.replace('愚者はジョーカー。', '0はジョーカー。');
    assert.notEqual(revised, app);
    assert.match(renderTournamentRules(revised), /0はジョーカー。/);
    assert.throws(() => renderTournamentRules(app.replace('data-shared-rule="roles"', '')), /chapter lists/);
});

test('published handbook order and role rewards follow the app engine, including Royal', () => {
    const table = shared.get('chips').text;
    const rows = [...table.matchAll(/<th scope="row">([^<>]+)<\/th><td>(\d+)Đ<\/td>/g)]
        .map(([, name, han]) => [name, Number(han)]);
    const expected = ROLE_NAMES.slice(1).map((name, i) => {
        const rank = i + 1;
        return { name, han: ROLE_HAN[rank], strength: roleStrength({rank, tb: []}) };
    }).sort((a, b) => a.strength - b.strength).map(({ name, han }) => [name, han]);
    assert.deepEqual(rows, expected);
});
