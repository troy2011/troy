import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, EQUAL_NUMBER_COUNTER } from '../public/js/kingdomTable/rules.js';
import { sortByNumber, displayHand, moveCard } from '../public/js/kingdomTable/handOrder.js';

const deck = buildDeck();
const cards = ids => ids.map(id => deck.find(card => card.id === id));
const ids = hand => hand.map(card => card.id);

test('major and minor cards share ascending numeric order without mutating the hand', () => {
    const hand = cards(['major-16', 'wand-8', 'major-0', 'cup-2', 'major-2', 'sword-15', 'major-1']);
    const before = ids(hand);
    assert.deepEqual(ids(sortByNumber(hand)), ['major-0', 'major-1', 'cup-2', 'major-2', 'wand-8', 'sword-15', 'major-16']);
    assert.deepEqual(ids(hand), before);
});

test('manual order survives removed cards and adds new cards at the end', () => {
    const order = ['major-16', 'cup-2', 'wand-8'];
    const hand = cards(['wand-8', 'major-16', 'major-1', 'cup-4']);
    assert.deepEqual(ids(displayHand(hand, order)), ['major-16', 'wand-8', 'major-1', 'cup-4']);
    assert.deepEqual(order, ['major-16', 'cup-2', 'wand-8']);
});

test('moving a card works in both directions and keeps every other card in order', () => {
    const hand = cards(['major-1', 'cup-2', 'wand-8', 'major-16']);
    assert.deepEqual(moveCard(hand, 'major-16', 0), ['major-16', 'major-1', 'cup-2', 'wand-8']);
    assert.deepEqual(moveCard(hand, 'major-1', 3), ['cup-2', 'wand-8', 'major-16', 'major-1']);
    assert.deepEqual(ids(hand), ['major-1', 'cup-2', 'wand-8', 'major-16']);
});

test('movement stops at the ends and ignores a card no longer in the hand', () => {
    const hand = cards(['major-1', 'cup-2', 'major-16']);
    assert.deepEqual(moveCard(hand, 'major-16', -1), ['major-16', 'major-1', 'cup-2']);
    assert.deepEqual(moveCard(hand, 'major-1', 99), ['cup-2', 'major-16', 'major-1']);
    assert.deepEqual(moveCard(hand, 'wand-8', 1), ids(hand));
});

test('returning to numeric order and starting a new round discard the manual order', () => {
    assert.deepEqual(ids(displayHand(cards(['major-16', 'cup-2', 'major-1']), null)), ['major-1', 'cup-2', 'major-16']);
    assert.deepEqual(ids(displayHand(cards(['major-7', 'sword-3']), ['major-16'])), ['sword-3', 'major-7']);
});

test('automatic order puts Devil immediately before the Aces, without changing custom order', () => {
    const hand = cards(['wand-15','major-15','major-16','cup-14','sword-15','major-14']);
    assert.deepEqual(ids(sortByNumber(hand)), ['cup-14','major-14','major-15','wand-15','sword-15','major-16']);
    assert.deepEqual(ids(displayHand(hand, ['wand-15','major-15'])).slice(0,2), ['wand-15','major-15']);
});

test('equal ranks keep the opposed suits next to each other without grouping different ranks', () => {
    const hand = cards(['coin-7', 'sword-7', 'wand-8', 'cup-7', 'wand-7', 'coin-6']);
    const expected = ['coin-6', 'wand-7', 'cup-7', 'sword-7', 'coin-7', 'wand-8'];
    assert.deepEqual(ids(displayHand(hand, null)), expected);
    const suits = sortByNumber(hand).filter(card => card.num === 7).map(card => card.suit);
    for (let i = 0; i < suits.length; i += 2) {
        assert.equal(EQUAL_NUMBER_COUNTER[suits[i]], suits[i + 1]);
        assert.equal(EQUAL_NUMBER_COUNTER[suits[i + 1]], suits[i]);
    }
});
