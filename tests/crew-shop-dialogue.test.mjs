import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crewLore } from '../public/js/kingdomTable/shopLore.js';
import { avatars } from '../public/js/kingdomTable/avatarArt.js';

test('every shop avatar has its own short localized line of dialogue', () => {
    assert.equal(crewLore.length, avatars.length);
    for (const { id, name } of avatars) {
        const [ja, en] = crewLore[id] ?? [];
        assert.match(ja, /^「[^」]{5,64}」$/u, name);
        assert.match(en, /^“[^”]{5,132}”$/u, name);
    }
    for (const language of [0, 1]) assert.equal(new Set(crewLore.map(line => line[language])).size, avatars.length);
});
