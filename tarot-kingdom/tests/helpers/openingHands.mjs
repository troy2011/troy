import assert from 'node:assert/strict';
import * as R from '../../public/js/kingdomTable/rules.js';
export const EVEN_HAND = ['wand-2','wand-4','wand-6','wand-8','wand-10','wand-12','wand-14','major-16'];
export const ODD_HAND = ['wand-3','wand-5','wand-7','wand-9','wand-11','wand-13','wand-15','major-17'];
export function handsFor(players, overrides = {}) {
    const all = R.buildDeck(), used = new Set(['major-20', ...Object.values(overrides).flat()]);
    return Array.from({ length: players }, (_, seat) => {
        if (overrides[seat]) return [...overrides[seat]];
        const hand = [];
        for (const parity of [0, 1]) { const card = all.find(c => !used.has(c.id) && c.num % 2 === parity); hand.push(card.id); used.add(card.id); }
        for (const card of all) { if (hand.length === 8) break; if (!used.has(card.id)) { hand.push(card.id); used.add(card.id); } }
        return hand;
    });
}
export function deckForHands(hands, dealer = 0, first = 'major-20') {
    const all = R.buildDeck(), get = id => all.find(card => card.id === id);
    assert.ok(hands.every(hand => hand.length === 8));
    const used = new Set(hands.flat()); assert.equal(used.size, hands.length * 8);
    const rest = all.filter(card => !used.has(card.id) && card.id !== first);
    const firstCard = get(first); assert.ok(firstCard && !used.has(first)); rest.push(firstCard);
    const deal = [];
    for (let n = 0; n < 8; n++) for (let k = 0; k < hands.length; k++) deal.push(get(hands[(dealer + k) % hands.length][n]));
    assert.ok(deal.every(Boolean)); return [...rest, ...deal.reverse()];
}
// Test-only crypto control: no deck/randomness override is added to the production API.
export async function withDeckRandom(deck, run, prefix = 0, suffix = 0) {
    const list = R.buildDeck(), values = Array(prefix).fill(0x80000000);
    for (let i = list.length - 1; i > 0; i--) {
        const j = list.findIndex(card => card.id === deck[i].id); assert.ok(j >= 0 && j <= i);
        values.push(Math.floor((j + 0.5) * 4294967296 / (i + 1))); [list[i], list[j]] = [list[j], list[i]];
    }
    values.push(...Array(suffix).fill(0x80000000));
    return withRandomValues(values, run);
}
export async function withRandomValues(values, run) {
    const target = globalThis.crypto, original = Object.getOwnPropertyDescriptor(target, 'getRandomValues'); let index = 0;
    Object.defineProperty(target, 'getRandomValues', { configurable: true, value(array) { assert.equal(array.length, 1); assert.ok(index < values.length, 'unexpected random draw'); array[0] = values[index++]; return array; } });
    try { return await run(); } finally { if (original) Object.defineProperty(target, 'getRandomValues', original); else delete target.getRandomValues; }
}

export function withRoomCodes(codes, run) {
    const values = codes.flatMap(code => { assert.match(code, /^[0-9]{6}$/); return [...code].map(digit => Math.floor((Number(digit) + 0.5) * 4294967296 / 10)); });
    return withRandomValues(values, run);
}
