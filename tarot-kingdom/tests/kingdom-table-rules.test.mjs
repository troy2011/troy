import { layoutRole } from '../public/js/kingdomTable/roleJuicePlan.js';
// Rules of the table version of Tarot Kingdom, checked against public/tarot-kingdom-table-rules.html.
// Run: node --test tests/kingdom-table-rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
import { applyAction } from '../server/game.mjs';

const SUIT = { W: 'wand', S: 'sword', C: 'cup', O: 'coin' };
const RANK = { P: 11, N: 12, Q: 13, K: 14, A: 15 };
// 'S7' = seven of swords, 'CA' = ace of cups, 'M21' = the World.
function card(code) {
    if (code[0] === 'M') return { id: `major-${Number(code.slice(1))}`, major: true, num: Number(code.slice(1)), suit: null };
    const num = RANK[code.slice(1)] || Number(code.slice(1));
    return { id: `${SUIT[code[0]]}-${num}`, major: false, num, suit: SUIT[code[0]] };
}
const cards = (text) => (text ? text.split(' ').map(card) : []);
const ids = (text) => cards(text).map((c) => c.id);

// A table in mid-round: hands per seat, and optionally a field already lying there.
function table(hands, { field = '', by = hands.length - 1, turn = 0, deck = '' } = {}) {
    const state = {
        players: hands.map((hand) => ({ hand: cards(hand), grave: [], exiled: [] })),
        deck: cards(deck), aside: [], dealer: 0,
        field: { kind: null, count: 0, role: null, plays: [] },
        back: false, lock: null, direction: 1, cut: false, passed: [], trashBy: null, judgement: false, han: hands.map(() => 0), lastCardHan: 0,
        last: by, turn, drew: false, ceded: 0, phase: 'play', winner: null, lastPlay: null, events: []
    };
    if (field) {
        const laid = cards(field);
        state.field = { kind: 'normal', count: laid.length, role: null, plays: [{ by, cards: laid }] };
    }
    return state;
}
const ok = (res) => assert.equal(res.ok, true, res.reason);
const refused = (res) => assert.equal(res.ok, false);
const passRemaining = state => {
    for (let i = 0; state.phase === 'play' && state.field.kind; i += 1) {
        assert.ok(i < state.players.length);
        ok(R.pass(state, state.turn));
    }
};

test('the deck has 56 minor and 22 major cards and a deal leaves 8 cards each', () => {
    const deck = R.buildDeck();
    assert.equal(deck.length, 78);
    assert.equal(deck.filter((c) => c.major).length, 22);
    assert.equal(new Set(deck.map((c) => c.id)).size, 78);
    for (const players of [3, 4]) {
        const state = R.createRound({ players });
        assert.ok(state.players.every((p) => p.hand.length === 8));
        assert.equal(state.deck.length, 78 - players * 8 - (state.openingWin ? 0 : 1));
    }
});

test('a stronger number of the same count answers the field', () => {
    const state = table(['S7 C5 W5', 'W2', 'W3'], { field: 'C6' });
    refused(R.play(state, 0, ids('C5')));
    refused(R.play(state, 0, ids('C5 W5')));
    ok(R.play(state, 0, ids('S7')));
    assert.equal(state.turn, 1);
});

test('an equal number follows the reciprocal suit counter or a major card', () => {
    refused(R.checkNormal(table(['W7', 'W2'], { field: 'S7' }), 0, cards('W7')));
    refused(R.checkNormal(table(['C7', 'W2'], { field: 'S7' }), 0, cards('C7')));
    ok(R.checkNormal(table(['C7', 'W2'], { field: 'W7' }), 0, cards('C7')));
    ok(R.checkNormal(table(['M7', 'W2'], { field: 'S7' }), 0, cards('M7')));
    refused(R.checkNormal(table(['S7', 'W2'], { field: 'M7' }), 0, cards('S7')));
});

test('the two suit pairs are reciprocal and stay the same during back', () => {
    const counter = { W: 'C', C: 'W', S: 'O', O: 'S' };
    for (const mine of ['W', 'S', 'C', 'O']) for (const field of ['W', 'S', 'C', 'O']) {
        if (mine === field) continue;
        const state = table([`${mine}7 W2`, 'W3'], { field: `${field}7` });
        assert.equal(R.checkNormal(state, 0, cards(`${mine}7`)).ok, counter[field] === mine, `${mine} answers ${field}`);
        state.back = true;
        assert.equal(R.checkNormal(state, 0, cards(`${mine}7`)).ok, counter[field] === mine, `back: ${mine} answers ${field}`);
    }
    for (const field of ['W', 'S', 'C', 'O']) {
        const major = table(['M7 W2', 'W3'], { field: `${field}7` });
        ok(R.checkNormal(major, 0, cards('M7')));
        major.back = true;
        ok(R.checkNormal(major, 0, cards('M7')));
    }
});

test('an equal-number pair needs at least one counter relationship or a major', () => {
    for (const [field, reply, expected] of [
        ['W7 C7', 'S7 O7', false],
        ['W7 S7', 'C7 O7', true],
        ['W7 O7', 'C7 S7', true],
    ]) for (const [a, b] of [[field, reply], [reply, field]]) for (const back of [false, true]) {
        const state = table([b + ' W2', 'W3'], { field: a });
        state.back = back;
        assert.equal(R.checkNormal(state, 0, cards(b)).ok, expected, a + ' vs ' + b + ', back=' + back);
    }
    refused(R.checkNormal(table(['W15 C15 W2', 'W3'], { field: 'S15 O15' }), 0, cards('W15 C15')));
    ok(R.checkNormal(table(['W9 C9 W2', 'W3'], { field: 'S7 O7' }), 0, cards('W9 C9')));
    ok(R.checkNormal(table(['C7 O7 W2', 'W3'], { field: 'W7 S7' }), 0, cards('C7 O7')));
    ok(R.checkNormal(table(['M7 W7 W2', 'W3'], { field: 'S7 C7' }), 0, cards('M7 W7')));
    refused(R.checkNormal(table(['W7 C7 W2', 'W3'], { field: 'M7 S7' }), 0, cards('W7 C7')));
    const state = table(['C7 S7 M7 W9', 'W2'], { field: 'W7' });
    const equal = R.listMoves(state, 0).filter(move => move.type === 'normal' && move.cards[0].num === 7);
    assert.deepEqual(equal.flatMap(move => move.cards.map(c => c.id)).sort(), ['cup-7', 'major-7']);
});

test('the suit counter does not override different numbers', () => {
    const state = table(['C6 S8 S6 C8 W2', 'W3'], { field: 'W7' });
    refused(R.checkNormal(state, 0, cards('C6')));
    ok(R.checkNormal(state, 0, cards('S8')));
    state.back = true;
    refused(R.checkNormal(state, 0, cards('C8')));
    ok(R.checkNormal(state, 0, cards('S6')));
});

test('the ace is the strongest minor and cannot be answered by an unrelated major', () => {
    ok(R.checkNormal(table(['CA', 'W2'], { field: 'SK' }), 0, cards('CA')));
    refused(R.checkNormal(table(['M20', 'W2'], { field: 'SA' }), 0, cards('M20')));
    refused(R.checkNormal(table(['SA M1', 'W2']), 0, cards('SA M1')));
});

test('five skips one seat per minor card and the major five skips two', () => {
    const one = table(['S5 W9', 'W2', 'W3', 'W4'], { field: 'C4' });
    ok(R.play(one, 0, ids('S5')));
    assert.equal(one.turn, 2);
    assert.deepEqual(one.passed, [1]);
    const three = table(['M5 W9', 'W2', 'W3'], { field: 'C4' });
    ok(R.play(three, 0, ids('M5')));
    assert.equal(three.turn, 0);
    assert.equal(three.field.kind, null);
    assert.deepEqual(three.passed, []);
    assert.equal(three.events.at(-1).type, 'clear');
});

test('a skipped seat counts as passed for a clear but may play again after any reply', () => {
    const hands = ['S5 W9', 'C10 C3', 'W7 W3', 'W8 W4'];
    const clear = table(hands, { field: 'C4' });
    ok(R.play(clear, 0, ids('S5')));
    refused(R.play(clear, 1, ids('C10')));
    ok(R.pass(clear, 2));
    assert.deepEqual(clear.passed, [1, 2]);
    ok(R.pass(clear, 3));
    assert.equal(clear.turn, 0);
    assert.equal(clear.field.kind, null);
    assert.equal(clear.declinedLegalPlay?.[1] ?? false, false);
    const reply = table(hands, { field: 'C4' });
    ok(R.play(reply, 0, ids('S5')));
    ok(R.play(reply, 2, ids('W7')));
    assert.deepEqual(reply.passed, []);
    ok(R.pass(reply, 3));
    ok(R.pass(reply, 0));
    assert.equal(reply.turn, 1);
    ok(R.play(reply, 1, ids('C10')));
});

test('a skipped player can come back to finish, but the skip does not qualify for Keelhaul', () => {
    const state = table(['C10', 'W6 W3', 'W7 W4', 'S5 S9 S3'], { field: 'C4', by:2, turn:3 });
    ok(R.play(state, 3, ids('S5')));
    assert.deepEqual(state.passed, [0]);
    ok(R.play(state, 1, ids('W6')));
    ok(R.play(state, 2, ids('W7')));
    ok(R.play(state, 3, ids('S9')));
    ok(R.play(state, 0, ids('C10')));
    assert.equal(state.winner, 0);
    assert.ok(state.field.plays.length >= 5);
    assert.equal(M.keelhaulFinish(state), false);
});

test('one eight leaves only a call or a pass; two eights clear the field at once', () => {
    const cut = table(['S8 W9', 'W9 CA O7 S6', 'W3'], { field: 'C4' });
    ok(R.play(cut, 0, ids('S8')));
    assert.equal(cut.cut, true);
    refused(R.play(cut, 1, ids('CA')));
    ok(R.pass(cut, 1));
    const clear = table(['S8 W8 W9', 'W2', 'W3'], { field: 'C4 O4' });
    ok(R.play(clear, 0, ids('S8 W8')));
    assert.equal(clear.field.kind, null);
    assert.equal(clear.turn, 0);
});

test('eleven turns the order round until the field is cleared', () => {
    const state = table(['SP W9', 'W2 CK', 'W3'], { field: 'C4' });
    ok(R.play(state, 0, ids('SP')));
    assert.equal(state.back, true);
    refused(R.play(state, 1, ids('CK')));
    ok(R.play(state, 1, ids('W2')));
    ok(R.pass(state, 2));
    ok(R.pass(state, 0));
    assert.equal(state.back, false);
    assert.equal(state.turn, 1);
});

test('a lone knight passed round lets its player remove one card, including the last', () => {
    const state = table(['SN W9 W2', 'W2', 'W3'], { field: 'C4' });
    ok(R.play(state, 0, ids('SN')));
    ok(R.pass(state, 1));
    ok(R.pass(state, 2));
    assert.equal(state.phase, 'trash');
    ok(R.trash(state, 0, 'wand-2'));
    assert.ok(state.players[0].grave.some(c=>c.id==='wand-2'));
    assert.equal(state.players[0].exiled.length,0);
    assert.equal(state.phase, 'play');
    const last = table(['SN W9', 'W2', 'W3'], { field: 'C4' });
    ok(R.play(last, 0, ids('SN')));
    ok(R.pass(last, 1));
    ok(R.pass(last, 2));
    assert.equal(last.phase, 'trash');
    ok(R.trash(last, 0, 'wand-9')); assert.equal(last.phase, 'over'); assert.equal(last.winner, 0);
});

test('a queen or king on its own suit locks the suit until Temperance or a clear', () => {
    const state = table(['SQ W9', 'CK SK M14', 'W3'], { field: 'S4' });
    ok(R.play(state, 0, ids('SQ')));
    assert.equal(state.lock, 'sword');
    refused(R.checkNormal(state, 1, cards('CK')));
    ok(R.checkNormal(state, 1, cards('SK')));
    ok(R.play(state, 1, ids('M14')));
    assert.equal(state.lock, null);
});

test('the Devil follows numerical strength; tower to sun need their suit', () => {
    const back = table(['M15 W2', 'W3'], { field: 'SK' });
    back.back = true;
    refused(R.checkNormal(back, 0, cards('M15')));
    ok(R.checkNormal(table(['M15 W2', 'W3'], { field: 'S9' }), 0, cards('M15')));
    ok(R.checkNormal(table(['M16 W2', 'W3'], { field: 'S9' }), 0, cards('M16')));
    refused(R.checkNormal(table(['M16 W2', 'W3'], { field: 'C9' }), 0, cards('M16')));
    refused(R.checkNormal(table(['M16 W2', 'W3']), 0, cards('M16')));
});

test('the World answers a lone major card, clears the field, and is refused during back', () => {
    const state = table(['M21 W2', 'W3', 'W4'], { field: 'M10' });
    refused(R.checkNormal(table(['M21 W2', 'W3'], { field: 'S7' }), 0, cards('M21')));
    ok(R.play(state, 0, ids('M21')));
    assert.equal(state.field.kind, null);
    assert.equal(state.turn, 0);
    assert.equal(state.aside.length, 2);
    const back = table(['M21 W2', 'W3'], { field: 'M10' });
    back.back = true;
    refused(R.checkNormal(back, 0, cards('M21')));
    const cut = table(['M21 W2', 'W3'], { field: 'M8' });
    cut.cut = true; // a saved round from the old rules
    refused(R.checkNormal(cut, 0, cards('M21')));
});

test('Judgement flips the order and lets whoever clears that field take a minor card from another graveyard', () => {
    const state = table(['M20 W9', 'W2', 'W3'], { field: 'C4', by: 1 });
    state.players[1].grave.push(card('S6'));
    ok(R.play(state, 0, ids('M20')));
    assert.equal(state.back, true);
    ok(R.pass(state, 1));
    ok(R.pass(state, 2));
    assert.equal(state.phase, 'retrieve');
    refused(R.retrieve(state, 0, 'wand-2'));
    ok(R.retrieve(state, 0, 'sword-6'));
    assert.ok(state.players[0].hand.some((c) => c.id === 'sword-6'));
    assert.equal(state.phase, 'play');
});

test('Judgement recovery goes to the player who beats it and then clears the field', () => {
    const state = table(['M20 W9', 'W7 C2', 'W3'], { field: 'C4', by: 2 });
    ok(R.play(state, 0, ids('M20')));
    ok(R.play(state, 1, ids('W7')));
    ok(R.pass(state, 2));
    ok(R.pass(state, 0));
    assert.equal(state.phase, 'retrieve');
    assert.equal(state.turn, 1);
    refused(R.retrieve(state, 0, 'cup-4'));
    ok(R.retrieve(state, 1, 'cup-4'));
    assert.equal(state.events.at(-1).card.id,'cup-4');
    assert.ok(state.players[1].hand.some((c) => c.id === 'cup-4'));
});

test('going out comes before the effect of the cards, the World included', () => {
    const eight = table(['S8', 'W2', 'W3'], { field: 'C4' });
    ok(R.play(eight, 0, ids('S8')));
    assert.equal(eight.phase, 'over');
    assert.equal(eight.winner, 0);
    const world = table(['M21', 'W2', 'W3']);
    ok(R.play(world, 0, ids('M21')));
    assert.equal(world.winner, 0);
});

test('a final conditional major still needs its dedicated target condition on an occupied field', () => {
    for (const [last, field] of [['M16', 'C9'], ['M17', 'S9'], ['M18', 'W9'], ['M19', 'O9'], ['M21', 'C9']]) {
        refused(R.checkNormal(table([`${last} W2`, 'W3', 'W4'], { field }), 0, cards(last)));
        const state = table([last, 'W3', 'W4'], { field });
        refused(R.checkNormal(state, 0, cards(last)));
        refused(R.play(state, 0, ids(last)));
        assert.equal(state.winner, null);
        assert.equal(state.lastCardHan, 0);
        assert.equal(R.lastCardHan(state, 0), 0);
    }
    const world = table(['M21', 'W2', 'W3'], { field: 'M10' });
    world.back = true;
    refused(R.play(world, 0, ids('M21')));
    const tower = table(['M16', 'W2', 'W3'], { field: 'M20' });
    tower.back = true;
    refused(R.play(tower, 0, ids('M16')));
});

test('a final conditional major still respects count, role, cut, lock, ace and numeric rules', () => {
    refused(R.play(table(['M21', 'W2', 'W3'], { field: 'S7 C7' }), 0, ids('M21')));
    const role = table(['M21', 'W2', 'W3'], { field: 'W3 W4 W5 W6 W7' });
    role.field.kind = 'role';
    role.field.role = R.evaluateRole(role.field.plays[0].cards);
    refused(R.play(role, 0, ids('M21')));
    const cut = table(['M21', 'W2', 'W3'], { field: 'S8' });
    cut.cut = true;
    refused(R.play(cut, 0, ids('M21')));
    const lock = table(['M17', 'W2', 'W3'], { field: 'S9' });
    lock.lock = 'sword';
    refused(R.play(lock, 0, ids('M17')));
    refused(R.play(table(['M21', 'W2', 'W3'], { field: 'SA' }), 0, ids('M21')));
    refused(R.play(table(['M16', 'W2', 'W3'], { field: 'M20' }), 0, ids('M16')));
    const unowned = table(['M16', 'W2', 'W3'], { field: 'C9' });
    refused(R.play(unowned, 0, ids('M21')));
    assert.equal(unowned.lastCardHan, 0);
});

test('restricted openings and legal final majors earn the correct last-card bonus', () => {
    for (const last of ['M15', 'M16', 'M17', 'M18', 'M19', 'M21']) {
        const state = table([last, last === 'M17' ? 'M16' : 'M17', 'W3']);
        assert.equal(R.lastCardHan(state, 0), 1);
        const spare = table([`${last} W2`, 'W3', 'W4']);
        if (last === 'M15') ok(R.checkNormal(spare, 0, cards(last)));
        else refused(R.checkNormal(spare, 0, cards(last)));
        assert.equal(R.lastCardHan(spare, 0), 0);
        ok(R.play(state, 0, ids(last)));
        assert.equal(R.lastCardHan(state, 0), 1);
        assert.equal(R.lastCardHan(state, 1), 0);
        assert.equal(state.events.at(-1).lastCardHan, 1);
    }
    for (const [last, field] of [['M15', 'S11'], ['M16', 'S9'], ['M17', 'C9'], ['M18', 'O9'], ['M19', 'W9'], ['M21', 'M10']]) {
        const matching = table([last, 'W2', 'W3'], { field });
        const expected = 1;
        assert.equal(R.lastCardHan(matching, 0), expected);
        ok(R.play(matching, 0, ids(last)));
        assert.equal(matching.winner, 0);
        assert.equal(matching.lastCardHan, expected);
    }
    const normal = table(['M7', 'W2', 'W3'], { field: 'C4' });
    ok(R.play(normal, 0, ids('M7')));
    assert.equal(normal.lastCardHan, 1);
    const role = table(['M21 M3 M9 M10 M13', 'W2', 'W3']);
    ok(R.play(role, 0, ids('M21 M3 M9 M10 M13'), 'role'));
    assert.equal(role.han[0], 6);
    assert.equal(role.lastCardHan, 0);
});

test('the computer takes a final opening win but does not bypass a field target condition', () => {
    assert.equal(chooseAction(table(['M16', 'W2', 'W3'], { field: 'C9' }), 0).type, 'pass');
    const state = table(['M16', 'W2', 'W3']);
    const action = chooseAction(state, 0);
    assert.equal(action.type, 'play');
    assert.deepEqual(action.ids, ['major-16']);
    ok(R.play(state, 0, action.ids, action.kind));
    assert.equal(state.winner, 0);
    assert.equal(state.lastCardHan, 1);
});

test('last-card han is private until played, adds once to payments, and resets on the next round', () => {
    const match = M.createMatch({ players: 3 });
    M.startRound(match);
    match.round = table(['M16', 'M17', 'W3 CA SA']);
    match.round.han[0] = 2;
    assert.equal(M.seatHan(match, 0), 4);
    assert.equal(M.seatHan(match, 0, { preview: true }), 5);
    assert.equal(M.seatHan(match, 1), 1);
    ok(R.play(match.round, 0, ids('M16')));
    const result = M.settleRound(match);
    assert.equal(result.lastCardHan, 1);
    assert.equal(result.winnerHan, 5);
    assert.equal(match.round.han[0], 2);
    assert.deepEqual(result.payments.map(pay => [pay.cards, pay.han, pay.paid]), [[1, 5, 50], [3, 7, 210]]);
    assert.equal(match.chips.reduce((sum, value) => sum + value, 0), 3000);
    const balances = [...match.chips];
    refused(R.play(match.round, 0, ids('M16')));
    assert.equal(M.settleRound(match), result);
    assert.deepEqual(match.chips, balances);
    M.startRound(match);
    assert.equal(match.round.lastCardHan, 0);
    assert.equal(R.lastCardHan(match.round, 0), 0);
});

test('a parent on an empty field cannot pass, may draw once, and hands the lead on when unable to open', () => {
    const state = table(['M16 M17', 'W2', 'W3'], { deck: 'M18' });
    assert.deepEqual(R.options(state, 0), { canPlay: false, canPass: false, canDraw: true, mustCede: false });
    ok(R.draw(state, 0));
    assert.equal(R.options(state, 0).mustCede, true);
    ok(R.cede(state, 0));
    assert.equal(state.turn, 1);
    // Synthetic three-seat fixture repeats M16: only five cards now bar opening.
    const stuck = table(['M16 M17', 'M18 M19', 'M16 M21']);
    ok(R.cede(stuck, 0));
    ok(R.cede(stuck, 1));
    ok(R.cede(stuck, 2));
    assert.equal(stuck.phase, 'over');
    assert.equal(stuck.winner, null);
});

test('a pass is forgotten once someone plays, and the field clears when all others have passed', () => {
    const state = table(['S9 W2', 'W3 CK', 'W4 CA'], { field: 'C4' });
    ok(R.pass(state, 0));
    ok(R.play(state, 1, ids('CK')));
    assert.deepEqual(state.passed, []);
    ok(R.play(state, 2, ids('CA')));
    ok(R.pass(state, 0));
    ok(R.pass(state, 1));
    assert.equal(state.field.kind, null);
    assert.equal(state.turn, 2);
    assert.deepEqual(state.players[1].grave.map((c) => c.id), ['cup-14']);
});

test('five-card roles are ranked as in the manual', () => {
    const rank = (text) => R.evaluateRole(cards(text))?.rank;
    assert.equal(rank('S3 C4 W5 O6 S7'), 1);
    assert.equal(rank('SA C2 W3 O4 S5'), 1);
    assert.equal(rank('SQ CK WA O2 S3'), undefined);
    assert.equal(rank('S3 S9 S5 SK S7'), 2);
    assert.equal(rank('M2 M3 M9 M10 M13'), 2);
    assert.equal(rank('S3 C3 W3 O6 S6'), 3);
    assert.equal(rank('S3 C3 W3 O3 S6'), 4);
    assert.equal(rank('M21 M3 M9 M10 M13'), 5);
    assert.equal(rank('S3 S4 S5 S6 S7'), 6);
    assert.equal(rank('S3 C3 W3 O3 M3'), 7);
    assert.equal(rank('S3 C3 W3 O3 M0'), 7);
    assert.equal(rank('S3 C4 M0 O6 S7'), 1);
    assert.equal(rank('S3 S4 M0 S6 S7'), 1);
    assert.equal(rank('S3 C3 M0 O6 S6'), 3);
    assert.equal(rank('S3 C4 W9 O6 S7'), undefined);
    assert.ok(R.compareRoles(R.evaluateRole(cards('S3 C4 W5 O6 S7')), R.evaluateRole(cards('S4 C5 W6 O7 S8'))) < 0);
    assert.ok(R.compareRoles(R.evaluateRole(cards('S3 C3 W3 O6 S6')), R.evaluateRole(cards('S9 S2 S5 SK S7'))) > 0);
});

test('a role is led or laid on a weaker role, never on a normal field', () => {
    const lead = table(['S3 C4 W5 O6 S7 W9', 'W2 C2 S2 O2 M2', 'W3']);
    ok(R.play(lead, 0, ids('S3 C4 W5 O6 S7')));
    assert.equal(lead.field.kind, 'role');
    refused(R.play(lead, 1, ids('W2')));
    const over = table(['S3 C4 W5 O6 S7 W9', 'W2', 'W3'], { field: 'C2' });
    refused(R.play(over, 0, ids('S3 C4 W5 O6 S7'), 'role'));
});

test('a tied straight compares only the high card, in either direction', () => {
    const f = 'W3 S4 W5 S6 W7';
    const good = 'O3 C4 O5 C6 C7';
    const lowerRankOnly = 'C3 C4 O5 C6 O7';
    const crossRankOnly = 'O3 C4 O5 C6 O7';
    for (const [field, reply] of [[f, good], [good, f], ['W3 W4 W5 W6 W7','C3 C4 C5 C6 C7']]) {
        const state = table([field + ' W9', reply + ' C8', 'S2']);
        ok(R.play(state, 0, ids(field)));
        ok(R.checkRole(state, 1, cards(reply)));
        assert.ok(R.listMoves(state, 1).some(move => move.type === 'role' &&
            move.cards.map(card => card.id).sort().join() === ids(reply).sort().join()));
        ok(R.play(state, 1, ids(reply)));
    }
    for (const reply of [lowerRankOnly, crossRankOnly, 'M3 C4 O5 C6 O7', 'C2 O3 C4 C5 O6']) {
        const state = table([f + ' W9', reply + ' C8', 'S2']);
        ok(R.play(state, 0, ids(f)));
        refused(R.checkRole(state, 1, cards(reply)));
    }
    const state = table(['W3 W4 W5 W6 W7 W9', 'S3 S4 S5 S6 S7 C4 C8', 'O2']);
    ok(R.play(state, 0, ids('W3 W4 W5 W6 W7')));
    refused(R.checkRole(state, 1, cards('S3 S4 S5 S6 S7')));
});

test('4–7 plus the Fool chooses eight; numeric strength precedes the Fool tie-break', () => {
    const wild = 'O4 S5 O6 C7 M0';
    const lowerNatural = 'W3 S4 W5 S6 W7';
    const tiedNatural = 'S4 W5 S6 W7 W8';
    assert.deepEqual(R.evaluateRole(cards(wild)), { rank: 1, tb: [8], fool: true });
    for (const [field, reply, expected] of [
        [lowerNatural, wild, true],
        [wild, lowerNatural, false],
        [tiedNatural, wild, false],
        [wild, tiedNatural, true],
    ]) {
        const state = table([field + ' WK', reply + ' CK', 'S2']);
        ok(R.play(state,0,ids(field),'role'));
        assert.equal(R.listMoves(state,1).some(m => m.type === 'role'),expected);
        assert.equal(R.checkRole(state,1,cards(reply)).ok,expected);
        const room={status:'playing',match:{round:state},members:[{id:'a'},{id:'b'},{id:'c'}]};
        const result=applyAction(room,1,{type:'play',kind:'role',ids:ids(reply)});
        assert.equal(result.ok,expected);
        if (field === tiedNatural) assert.equal(result.reason,'同じ役・同じ数字なら、愚者なしの役が勝ちます');
    }
});

test('both low-ace Fool completions use the highest legal straight and matching table order', () => {
    for (const [input, top, display] of [
        ['M0 O5 S4 C3 W2', 6, 'W2 C3 S4 O5 M0'],
        ['M0 O4 S3 C2 WA', 5, 'WA C2 S3 O4 M0'],
    ]) {
        const hand = cards(input), role = R.evaluateRole(hand);
        assert.deepEqual(role, { rank: 1, tb: [top], fool: true });
        assert.deepEqual(layoutRole(hand, role).map(c => c.id), ids(display));
    }
});

test('five-card high-card suit ties use the 5 of an ace-low straight or the top of a flush', () => {
    for (const [field, reply, expected] of [
        ['SA S2 W3 S4 W5', 'OA C2 O3 C4 C5', true],
        ['SA S2 W3 S4 W5', 'OA O2 C3 O4 S5', false],
        ['W3 W5 W7 W9 WN', 'C3 C5 C7 C9 CN', true],
        ['W3 W5 W7 W9 WN', 'S3 S5 S7 S9 SN', false],
    ]) {
        const state = table([field + ' W8', reply + ' C8', 'S8']);
        ok(R.play(state, 0, ids(field)));
        assert.equal(R.checkRole(state, 1, cards(reply)).ok, expected);
    }
});

test('the borrowed high card in a Call counts for a straight suit tie', () => {
    const hand = 'W3 S4 W5 S6';
    const reply = 'O3 C4 O5 C6 C7';
    const state = table([hand + ' W9', reply + ' C8', 'S2'], { field: 'W7' });
    ok(R.play(state, 0, ids(hand), 'call'));
    assert.equal(state.field.plays.at(-1).cards.length, 4);
    ok(R.play(state, 1, ids(reply), 'role'));
});

test('the online room accepts only the same high-card suit counter as the tabletop', () => {
    const field = 'W3 S4 W5 S6 W7';
    for (const [reply, expected] of [
        ['O3 C4 O5 C6 C7', true],
        ['C3 C4 O5 C6 O7', false],
        ['O3 C4 M0 C6 C7', false],
    ]) {
        const round = table([field + ' W9', reply + ' C8', 'S2']);
        ok(R.play(round, 0, ids(field), 'role'));
        const room = { status: 'playing', match: { round }, members: [{id:'a'}, {id:'b'}, {id:'c'}] };
        const result = applyAction(room, 1, { type:'play', ids:ids(reply), kind:'role' });
        assert.equal(result.ok, expected);
        assert.deepEqual(round.events.filter(e => e.type === 'play').at(-1).cards.map(c => c.id), expected ? ids(reply) : ids(field));
        assert.equal(round.players[1].hand.length, expected ? 1 : 6);
    }
});

test('a call joins four hand cards to a single field card and lifts cut, back and lock', () => {
    const state = table(['S3 C4 W5 O7 W9', 'W2 C2 S2 O2 M2', 'W3'], { field: 'C6' });
    state.cut = true;
    state.back = true;
    ok(R.play(state, 0, ids('S3 C4 W5 O7')));
    assert.equal(state.field.kind, 'role');
    assert.equal(state.field.role.rank, 1);
    assert.equal(state.cut, false);
    assert.equal(state.back, false);
    const holding = table(['S3 C4 W5 O7 W6', 'W2', 'W3'], { field: 'C6' });
    refused(R.checkCall(holding, 0, cards('S3 C4 W5 O7')));
    const strongest = table(['S3 S4 S5 S7 W9', 'W2', 'W3'], { field: 'SK' });
    refused(R.checkCall(strongest, 0, cards('S3 S4 S5 S7')));
    const major = table(['M2 M3 M4 M6 W9', 'W2', 'W3'], { field: 'M10' });
    refused(R.checkCall(major, 0, cards('M2 M3 M4 M6')));
    const worldCall = table(['M2 M3 M4 M21 W9', 'W2', 'W3'], { field: 'M10' });
    ok(R.checkCall(worldCall, 0, cards('M2 M3 M4 M21')));
});

test('a call with the last four cards wins', () => {
    const state = table(['S3 C4 W5 O7', 'W2', 'W3'], { field: 'C6' });
    ok(R.play(state, 0, ids('S3 C4 W5 O7')));
    assert.equal(state.winner, 0);
});

// Lead five cards as a role (or call on `field`), let the others pass, and report the han earned.
function hanFor(five, field = '') {
    const state = table([`${five} W9`, 'W2', 'W3'], { field });
    ok(R.play(state, 0, ids(five)));
    passRemaining(state);
    assert.equal(state.field.kind, null);
    return state.han[0];
}

test('clearing a role awards five han for the World and eight for five of a kind', () => {
    assert.equal(hanFor('S3 C4 W5 O6 S7'), 2);
    assert.equal(hanFor('S3 S9 S5 SK S7'), 2);
    assert.equal(hanFor('S3 C3 W3 O6 S6'), 3);
    assert.equal(hanFor('S3 C3 W3 O3 S6'), 4);
    assert.equal(hanFor('S3 S4 S5 S6 S7'), 8);
    assert.equal(hanFor('M21 M3 M9 M10 M13'), 5);
    assert.equal(hanFor('S3 C3 W3 O3 M3'), 8);
});

test('a role made by a call earns one han less, and a beaten role earns nothing', () => {
    assert.equal(hanFor('S3 C4 W5 O7', 'C6'), 1);
    assert.equal(hanFor('S3 C3 W3 O6', 'S6'), 2);
    assert.equal(hanFor('M2 M3 M4 M21', 'M10'), 4);
    const state = table(['S3 C4 W5 O6 S7 W9', 'S4 C5 W6 O7 S8 W2', 'W3']);
    ok(R.play(state, 0, ids('S3 C4 W5 O6 S7')));
    ok(R.play(state, 1, ids('S4 C5 W6 O7 S8')));
    assert.equal(state.field.kind, null);
    assert.deepEqual(state.han, [0, 2, 0]);
    const normal = table(['S9 W9', 'W2', 'W3'], { field: 'C4' });
    ok(R.play(normal, 0, ids('S9')));
    ok(R.pass(normal, 1));
    ok(R.pass(normal, 2));
    assert.deepEqual(normal.han, [0, 0, 0]);
});

test('going out with a role counts its han plus a separate Five-Card Finish', () => {
    const state = table(['S3 C3 W3 O6 S6', 'W2', 'W3']);
    ok(R.play(state, 0, ids('S3 C3 W3 O6 S6')));
    assert.equal(state.winner, 0);
    assert.equal(state.han[0], 4);
    assert.equal(state.fiveCardFinishHan[0], 1);
});

test('a World win settles with five role han, or four when made by a call', () => {
    for (const called of [false, true]) {
        const match = M.createMatch({ players: 3 });
        M.startRound(match);
        const hand = called ? 'M21 M3 M9 M13' : 'M21 M3 M9 M10 M13';
        match.round = table([hand, 'W2 M5', 'W3 CA SA'], { field: called ? 'M10' : '' });
        ok(R.play(match.round, 0, ids(hand)));
        const roleHan = called ? 4 : 5;
        const winnerHan = roleHan + 3; // Going out, Five-Card Finish, and dealer each add one.
        assert.equal(match.round.han[0], roleHan + 1);
        const result = M.settleRound(match);
        assert.equal(result.winnerHan, winnerHan);
        assert.equal(result.lastCardHan, 0);
        assert.deepEqual(result.payments.map(pay => [pay.cards, pay.han, pay.paid]),
            [[2, winnerHan, 2 * winnerHan * 10], [3, winnerHan + 2, 3 * (winnerHan + 2) * 10]]);
        assert.equal(match.chips.reduce((sum, value) => sum + value, 0), 3000);
        assert.equal(M.settleRound(match), result);
    }
});

test('chips: losers pay cards left x the winner han, plus one han per ace they still hold', () => {
    const match = M.createMatch({ players: 3 });
    const start = match.rules.startChips;
    M.startRound(match);
    assert.equal(Object.hasOwn(match, 'pot'), false);
    match.round = table(['S9', 'W2 M3', 'W3 CA SA'], { field: 'C4' });
    match.round.han[0] = 2;
    ok(R.play(match.round, 0, ids('S9')));
    const result = M.settleRound(match);
    // Seat 0 is the dealer: one han more.
    assert.equal(result.winnerHan, 4);
    assert.deepEqual(result.payments.map((p) => [p.cards, p.han, p.paid]), [[2, 4, 80], [3, 6, 180]]);
    assert.equal(match.chips[0], start + 80 + 180);
    assert.equal(match.chips.reduce((a, b) => a + b, 0), start * 3);
    assert.equal(M.settleRound(match), result);
});

test('chips: a dealer who wins keeps the seat and replays the round; otherwise the seat moves on', () => {
    const match = M.createMatch({ players: 3 });
    M.startRound(match);
    match.round = table(['S9', 'W2', 'W3'], { field: 'C4' });
    ok(R.play(match.round, 0, ids('S9')));
    const kept = M.settleRound(match);
    assert.equal(kept.repeat, true);
    assert.deepEqual([match.dealer, match.roundIndex, match.repeats], [0, 0, 1]);
    assert.equal(M.roundLabel(match), '第1局 1本場');
    M.startRound(match);
    match.round = table(['S9 W9', 'CK', 'W3'], { field: 'C4' });
    ok(R.play(match.round, 0, ids('S9')));
    ok(R.play(match.round, 1, ids('CK')));
    const moved = M.settleRound(match);
    assert.equal(moved.repeat, false);
    assert.deepEqual([match.dealer, match.roundIndex, match.repeats], [1, 1, 0]);
    // Dealer repeats do not use up the normal match.
    const long = M.createMatch({ players: 3 });
    for (let n = 0; n < 6; n += 1) {
        assert.equal(long.over, false);
        M.startRound(long);
        long.round = table(['S9', 'W2', 'W3'], { field: 'C4' });
        ok(R.play(long.round, 0, ids('S9')));
        M.settleRound(long);
    }
    assert.equal(long.over, false);
    assert.equal(long.roundIndex, 0);
});

test('chips: a drawn round transfers nothing and a seat never pays more than it holds', () => {
    const match = M.createMatch({ players: 3 });
    M.startRound(match);
    match.round = table(['M16 M17', 'M18 M19', 'M16 M21']);
    R.cede(match.round, 0);
    R.cede(match.round, 1);
    R.cede(match.round, 2);
    assert.equal(M.settleRound(match).winner, null);
    assert.equal(Object.hasOwn(match, 'pot'), false);
    M.startRound(match);
    assert.equal(match.chips.reduce((sum, chips) => sum + chips, 0), 3000);
    match.chips[1] = 5;
    match.round = table(['S9', 'W2 M3 M4 M5', 'W3'], { field: 'C4' });
    ok(R.play(match.round, 0, ids('S9')));
    M.settleRound(match);
    assert.equal(match.chips[1], 0);
    assert.equal(match.over, true);
    assert.equal(M.ranking(match)[0].seat, 0);
});

test('computer-only matches always end, keep all 78 cards and all chips, and never make an illegal move', () => {
    let seed = 11;
    const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let n = 0; n < 60; n += 1) {
        const match = M.createMatch({ players: n % 2 ? 3 : 4, rng });
        while (!match.over) {
            const state = M.startRound(match);
            for (let step = 0; state.phase !== 'over'; step += 1) {
                assert.ok(step < 2000, 'round did not end');
                const p = state.turn;
                const a = chooseAction(state, p);
                const res = a.type === 'play' ? R.play(state, p, a.ids, a.kind) : a.type === 'pass' ? R.pass(state, p)
                    : a.type === 'draw' ? R.draw(state, p) : a.type === 'cede' ? R.cede(state, p)
                        : a.type === 'deathSwap' ? R.deathSwap(state, p, a.id) : a.type === 'give' ? R.give(state, p, a.id) : a.type === 'trash' ? R.trash(state, p, a.id) : a.type === 'exchange' ? R.exchange(state, p, a.id) : a.type === 'ferry' ? R.ferry(state, p, a.id) : R.retrieve(state, p, a.id);
                ok(res);
            }
            const count = state.players.reduce((sum, pl) => sum + pl.hand.length + pl.grave.length + pl.exiled.length, 0)
                + state.deck.length + state.aside.length + state.field.plays.reduce((sum, pl) => sum + pl.cards.length, 0);
            assert.equal(count, 78);
            M.settleRound(match);
            assert.equal(match.chips.reduce((a, b) => a + b, 0), match.seats * match.rules.startChips);
        }
    }
});


test('royal straight flush means the five highest minor ranks in one suit', () => {
    for (const suit of ['S', 'W', 'C', 'O']) {
        const role = R.evaluateRole(cards(['P', 'N', 'Q', 'K', 'A'].map(rank => suit + rank).join(' ')));
        assert.equal(R.roleRank(role), 8);
        assert.equal(R.roleName(role), 'ロイヤルストレートフラッシュ');
        assert.equal(R.roleHan(role), 12);
    }
    for (const hand of ['S10 SP SN SQ SK', 'SA S2 S3 S4 S5', 'SP CN SQ SK SA', 'M0 SN SQ SK SA', 'SP SN SQ SK M15']) {
        assert.notEqual(R.roleRank(R.evaluateRole(cards(hand))), 8, hand);
    }
});

test('royal outranks ordinary and major-assisted straight flushes and five of a kind', () => {
    const royal = R.evaluateRole(cards('SP SN SQ SK SA'));
    const otherRoyal = R.evaluateRole(cards('CP CN CQ CK CA'));
    const majorFlush = R.evaluateRole(cards('SN SQ SK SA M16'));
    const five = R.evaluateRole(cards('S3 C3 W3 O3 M3'));
    assert.ok(R.compareRoles(royal, majorFlush) > 0);
    assert.ok(R.compareRoles(five, royal) < 0);
    assert.equal(R.compareRoles(royal, otherRoyal), 0);
    const state = table(['SP SN SQ SK SA W2', 'CP CN CQ CK CA C2', 'O2']);
    ok(R.play(state, 0, ids('SP SN SQ SK SA')));
    refused(R.checkRole(state, 1, cards('CP CN CQ CK CA')));
    // Existing serialized ranks are preserved and old 15-high flushes gain the new role.
    assert.equal(five.rank, 7);
    assert.equal(R.roleName({ rank: 6, tb: [15] }), R.roleName(royal));
    assert.equal(R.roleHan({ rank: 6, tb: [15] }), 12);
    assert.equal(R.roleHan({ rank: 6, tb: [14] }), 8);
    assert.equal(R.roleHan({ rank: 7, tb: [3] }), 8);
});

test('royal calls retain every straight and flush call restriction', () => {
    const legal = table(['SN SQ SK SA W2', 'C2', 'O2'], { field: 'SP' });
    ok(R.checkCall(legal, 0, cards('SN SQ SK SA')));
    const sameNumber = table(['SN SQ SK SA CP', 'C2', 'O2'], { field: 'SP' });
    refused(R.checkCall(sameNumber, 0, cards('SN SQ SK SA')));
    const fiveInSuit = table(['SN SQ SK SA S2', 'C2', 'O2'], { field: 'SP' });
    refused(R.checkCall(fiveInSuit, 0, cards('SN SQ SK SA')));
    const strongest = table(['SP SN SQ SK W2', 'C2', 'O2'], { field: 'SA' });
    refused(R.checkCall(strongest, 0, cards('SP SN SQ SK')));
});

test('royal clears add twelve han, or eleven from a call, and computer players recognize the role', () => {
    for (const call of [false, true]) {
        const hand = call ? 'SN SQ SK SA' : 'SP SN SQ SK SA';
        const state = table([hand + ' W2', 'C2', 'O2'], call ? { field: 'SP' } : {});
        ok(R.play(state, 0, ids(hand), call ? 'call' : 'role'));
        passRemaining(state);
        assert.equal(state.han[0], call ? 11 : 12);
        const winning = table([hand, 'C2', 'O2'], call ? { field: 'SP' } : {});
        const action = chooseAction(winning, 0, { rating: 1140, random: () => 0 });
        assert.equal(action.type, 'play');
        assert.equal(action.kind, call ? 'call' : 'role');
        ok(R.play(winning, 0, action.ids, action.kind));
        assert.equal(winning.winner, 0);
        assert.equal(winning.han[0], call ? 12 : 13);
    }
});

test('a royal win settles twelve role han, or eleven on a call, only once', () => {
    for (const call of [false, true]) {
        const match = M.createMatch({ players: 3 }); M.startRound(match);
        const hand = call ? 'SN SQ SK SA' : 'SP SN SQ SK SA';
        match.round = table([hand, 'W2 W3', 'C2 C3'], call ? { field: 'SP' } : {});
        ok(R.play(match.round, 0, ids(hand), call ? 'call' : 'role'));
        const result = M.settleRound(match);
        assert.equal(result.winnerHan, (call ? 11 : 12) + 3);
        assert.deepEqual(result.payments.map(payment => payment.paid), [2 * result.winnerHan * 10, 2 * result.winnerHan * 10]);
        const chips = [...match.chips];
        assert.equal(chips.reduce((a, b) => a + b, 0), 3000);
        assert.equal(M.settleRound(match), result); assert.deepEqual(match.chips, chips);
    }
});


test('two or three minor twelves allow exactly one discard after all opponents pass', () => {
    for (const group of ['SN CN', 'SN CN ON']) {
        const state = table([group + ' W9 W2', 'C2', 'C3']);
        ok(R.play(state, 0, ids(group)));
        assert.equal(state.phase, 'trash');
        ok(R.trash(state, 0, 'wand-2'));
        assert.equal(state.phase, 'play');
        assert.deepEqual(state.players[0].hand.map(c => c.id), ['wand-9']);
        assert.ok(state.players[0].grave.some(c=>c.id==='wand-2'));
        refused(R.trash(state, 0, 'wand-9'));
        assert.equal(state.players[0].exiled.length, 0);
    }
});

test('multiple twelves can discard a final card and can decline the optional discard', () => {
    for (const group of ['SN CN', 'SN CN ON']) {
        const last = table([group + ' W9', 'C2', 'C3']);
        ok(R.play(last, 0, ids(group))); passRemaining(last);
        assert.equal(last.phase, 'trash'); ok(R.trash(last, 0, 'wand-9'));
        assert.equal(last.players[0].hand.length, 0); assert.equal(last.phase, 'over'); assert.equal(last.winner, 0);
        const decline = table([group + ' W9 W2', 'C2', 'C3']);
        ok(R.play(decline, 0, ids(group))); passRemaining(decline);
        ok(R.trash(decline, 0, null)); assert.equal(decline.players[0].exiled.length, 0);
        assert.equal(decline.players[0].hand.length, 2); assert.equal(decline.phase, 'play');
        refused(R.trash(decline, 0, 'wand-2'));
    }
});

test('major twelve alone or in a mixed set gifts once instead of exiling', () => {
    for (const group of ['M12 SN', 'M12 SN CN', 'M12']) {
        const state = table([group + ' W9 W2', 'C2', 'C3']);
        ok(R.play(state, 0, ids(group))); passRemaining(state);
        assert.equal(state.phase, 'give'); assert.equal(state.giveTo, 1);
        refused(R.trash(state, 0, 'wand-2')); ok(R.give(state, 0, 'wand-2'));
        assert.equal(state.players[0].exiled.length, 0);
        assert.equal(state.players[1].hand.at(-1).id, 'wand-2');
        assert.equal(state.turn, 0); assert.equal(state.giveTo, null);
        refused(R.give(state, 0, 'wand-9'));
    }
});

test('a beaten set of twelves and twelves inside roles or calls do not activate the discard', () => {
    const beaten = table(['SN CN W9 W2', 'SQ CQ C9', 'W3']);
    ok(R.play(beaten, 0, ids('SN CN'))); ok(R.play(beaten, 1, ids('SQ CQ')));
    assert.equal(beaten.turn, 0); ok(R.pass(beaten, 0));
    assert.equal(beaten.phase, 'play'); assert.equal(beaten.turn, 1);
    assert.ok(beaten.players.every(p => p.exiled.length === 0));
    for (const call of [false, true]) {
        const group = call ? 'S9 SP SN SQ' : 'S10 SP SN SQ SK';
        const state = table([group + ' W9 W2', 'C2', 'C3'], call ? { field: 'S10' } : {});
        ok(R.play(state, 0, ids(group), call ? 'call' : 'role'));
        passRemaining(state);
        assert.equal(state.phase, 'play'); assert.equal(state.players[0].exiled.length, 0);
    }
});

test('the initial turned twelve stays ineligible and going out with multiple twelves wins immediately', () => {
    const deck = R.buildDeck(), index = deck.findIndex(c => c.id === 'sword-12'), fieldIndex = deck.length - 3 * R.HAND_LIMIT - 1;
    [deck[index], deck[fieldIndex]] = [deck[fieldIndex], deck[index]];
    const initial = R.createRound({ players: 3, deck });
    assert.equal(initial.trashBy, null);
    ok(R.pass(initial, 0)); ok(R.pass(initial, 1)); ok(R.pass(initial, 2)); assert.equal(initial.phase, 'play');
    for (const group of ['SN CN', 'SN CN ON']) {
        const winning = table([group, 'C2', 'C3']);
        ok(R.play(winning, 0, ids(group)));
        assert.equal(winning.phase, 'over'); assert.equal(winning.winner, 0);
        assert.equal(winning.players[0].exiled.length, 0);
    }
});


test('majors sixteen through twenty earn one final-card han on empty or matching fields', () => {
    for (const [last, field] of [['M16', 'S9'], ['M17', 'C9'], ['M18', 'O9'], ['M19', 'W9'], ['M20', 'C9']]) {
        for (const empty of [false, true]) {
            const state = table([last, 'W2', 'W3'], empty ? {} : { field });
            assert.equal(R.lastCardHan(state, 0), 1);
            ok(R.play(state, 0, ids(last)));
            assert.equal(state.phase, 'over'); assert.equal(state.winner, 0);
            assert.equal(state.lastCardHan, 1); assert.equal(R.lastCardHan(state, 0), 1);
            assert.equal(R.lastCardHan(state, 1), 0); assert.equal(state.events.at(-1).lastCardHan, 1);
            refused(R.play(state, 0, ids(last))); assert.equal(state.lastCardHan, 1);
            if (last === 'M20') { assert.equal(state.back, false); assert.equal(state.judgement, false); }
        }
        const spare = table([last + ' W2', 'C2', 'C3'], { field });
        assert.equal(R.lastCardHan(spare, 0), 0);
        ok(R.play(spare, 0, ids(last))); assert.equal(spare.winner, null); assert.equal(spare.lastCardHan, 0);
    }
});

test('final-major bonuses never bypass unmatched aces, back, cut, lock, count or role restrictions', () => {
    for (const last of ['M16', 'M17', 'M18', 'M19', 'M20']) {
        const ace = table([last, 'W2', 'W3'], { field: last === 'M16' ? 'CA' : 'SA' });
        const pair = table([last, 'W2', 'W3'], { field: 'S9 C9' });
        const role = table([last, 'W2', 'W3'], { field: 'S3 S4 S5 S6 S7' });
        role.field.kind = 'role'; role.field.role = R.evaluateRole(role.field.plays[0].cards);
        const cut = table([last, 'W2', 'W3'], { field: 'S8' }); cut.cut = true;
        const back = table([last, 'W2', 'W3'], { field: last === 'M17' ? 'C9' : last === 'M18' ? 'O9' : last === 'M19' ? 'W9' : 'S9' }); back.back = true;
        const lock = table([last, 'W2', 'W3'], { field: 'S9' }); lock.lock = 'cup';
        for (const state of [ace, pair, role, cut, back, lock]) {
            assert.equal(R.lastCardHan(state, 0), 0);
            refused(R.play(state, 0, ids(last))); assert.equal(state.lastCardHan, 0);
        }
    }
    const judgementSpare = table(['M20 W2', 'C2', 'C3']);
    ok(R.checkNormal(judgementSpare, 0, cards('M20')));
    assert.equal(R.lastCardHan(judgementSpare, 0), 0);
});

test('final-major settlement adds the bonus once, keeps previews private and resets next round', () => {
    for (const [last, field] of [['M16', 'S9'], ['M17', 'C9'], ['M18', 'O9'], ['M19', 'W9'], ['M20', 'C9']]) {
        const match = M.createMatch({ players: 3 }); M.startRound(match);
        match.round = table([last, 'W2 W3', 'C2 C3'], { field }); match.round.han[0] = 2;
        assert.equal(M.seatHan(match, 0), 4); assert.equal(M.seatHan(match, 0, { preview: true }), 5);
        ok(R.play(match.round, 0, ids(last)));
        const result = M.settleRound(match); assert.equal(result.lastCardHan, 1); assert.equal(result.winnerHan, 5);
        assert.deepEqual(result.payments.map(p => p.paid), [100, 100]);
        const balances = [...match.chips]; assert.equal(balances.reduce((a, b) => a + b, 0), 3000);
        assert.equal(M.settleRound(match), result); assert.deepEqual(match.chips, balances);
        M.startRound(match); assert.equal(match.round.lastCardHan, 0);
    }
    const privateMatch = M.createMatch({ players: 3 });
    privateMatch.round = table(['W2 W3', 'M20', 'C2'], { field: 'C9' });
    assert.equal(M.seatHan(privateMatch, 1), 1);
    assert.equal(M.seatHan(privateMatch, 1, { preview: true }), 2);
    privateMatch.round.phase = 'over'; privateMatch.round.winner = 1; privateMatch.round.lastCardHan = 0;
    assert.equal(R.lastCardHan(privateMatch.round, 1), 0, 'completed rounds retain the recorded bonus');
});


test('every major earns one final-card han on an empty or legal occupied field', async () => {
    const Game = await import('../server/game.mjs');
    for (let num = 0; num <= 21; num += 1) {
        const last = 'M' + num;
        const targets = { 0: 'S2', 1: 'M0', 15: 'S11', 16: 'S9', 17: 'C9', 18: 'O9', 19: 'W9', 20: 'C9', 21: 'M10' };
        for (const occupied of [false, true]) {
            const state = table([last, 'C3 C4', 'W3 W4'], occupied ? { field: targets[num] || 'S2' } : {});
            if (num === 0 && occupied) state.back = true;
            assert.equal(R.lastCardHan(state, 0), 1, last);
            const match = M.createMatch({ players: 3 }); M.startRound(match); match.round = state;
            const room = { code: 'MAJR22', owner: 'viewer', seats: 3, status: 'playing', turnAt: Date.now(), match,
                members: ['viewer', 'second', 'third'].map(id => ({ id, name: id, rating: 1000 })) };
            const before = Game.viewRoom(room, 'second', 0);
            assert.equal(M.seatHan(before.match, 2), 2, 'the other viewer cannot preview the final major');
            ok(Game.applyAction(room, 0, { type: 'play', ids: ids(last), kind: 'normal' }));
            assert.equal(state.lastCardHan, 1); assert.equal(match.lastResult.winnerHan, 3);
            assert.deepEqual(match.lastResult.payments.map(pay => pay.paid), [60, 60]);
            const balances = [...match.chips];
            refused(Game.applyAction(room, 0, { type: 'play', ids: ids(last), kind: 'normal' }));
            assert.equal(M.settleRound(match).lastCardHan, 1); assert.deepEqual(match.chips, balances);
            assert.equal(balances.reduce((a, b) => a + b, 0), 3000);
            const after = Game.viewRoom(room, 'second', 1);
            assert.equal(after.match.lastResult.lastCardHan, 1);
            assert.equal(after.match.round.winner, 2); assert.equal(R.lastCardHan(after.match.round, 2), 1);
        }
    }
});

test('minor final cards, groups containing majors and non-final majors do not earn kirifuda', () => {
    for (const last of ['S7', 'SA', 'M7 W7']) {
        const state = table([last, 'C3', 'W3']);
        assert.equal(R.lastCardHan(state, 0), 0);
        ok(R.play(state, 0, ids(last))); assert.equal(state.winner, 0); assert.equal(state.lastCardHan, 0);
    }
    for (let num = 0; num <= 21; num += 1) {
        const state = table(['M' + num + ' C2', 'C3', 'W3']);
        assert.equal(R.lastCardHan(state, 0), 0);
    }
});

test('single Minor Aces take their matching Major normally and lower Majors or the Devil during Eleven Back', () => {
    const matching = { S: 16, C: 17, O: 18, W: 19 };
    for (const [suit, counter] of Object.entries(matching)) for (const back of [false, true]) {
        for (let num = 0; num <= 21; num++) {
            const hand = 'M' + num;
            const state = table([hand + ' W2', 'W3', 'W4'], { field: suit + 'A' });
            state.back = back;
            const expected = back ? num <= 15 : num === counter;
            const label = `${suit}A / M${num}, back=${back}`;
            assert.equal(R.checkNormal(state, 0, cards(hand)).ok, expected, label);
            assert.equal(R.listMoves(state, 0).some(move => move.type === 'normal'
                && move.cards.some(card => card.id === 'major-' + num)), expected, label);
        }
    }
});

test('Eleven Back replies to Aces still respect suit locks, the Eight Cut and groups of Aces', () => {
    const state = table(['M1 M2 M14', 'C3', 'W4'], { field: 'SA' });
    state.back = true;
    state.lock = 'sword';
    for (const hand of ['M1', 'M14']) ok(R.checkNormal(state, 0, cards(hand)));
    refused(R.checkNormal(state, 0, cards('M2')));
    state.cut = true;
    refused(R.checkNormal(state, 0, cards('M1')));
    for (const [field, reply] of [['SA CA', 'M2 W2'], ['SA CA OA', 'M2 W2 C2']]) {
        for (const back of [false, true]) {
            const group = table([reply, 'C3', 'W4'], { field });
            group.back = back;
            assert.match(R.checkNormal(group, 0, cards(reply)).reason, /小札Aの複数枚/);
        }
    }
});

test('matching ace replies retain back, lock, cut and card-count restrictions', () => {
    for (const [suit, num] of [['S', 16], ['C', 17], ['O', 18], ['W', 19]]) {
        const make = () => table(['M' + num, 'W2', 'W3'], { field: suit + 'A' });
        const normal = make(); ok(R.checkNormal(normal, 0, cards('M' + num)));
        const locked = make(); locked.lock = SUIT[suit]; ok(R.checkNormal(locked, 0, cards('M' + num)));
        for (const change of [s => { s.back = true; }, s => { s.cut = true; }, s => { s.lock = suit === 'S' ? 'cup' : 'sword'; }]) {
            const state = make(); change(state); refused(R.play(state, 0, ids('M' + num))); assert.equal(state.winner, null);
        }
        const pair = make(); pair.field.count = 2; pair.field.plays[0].cards.push(card(suit === 'S' ? 'CA' : 'SA'));
        refused(R.play(pair, 0, ids('M' + num)));
    }
});

test('server CPU can finish on an Ace in normal or reversed play and settles kirifuda once', async () => {
    const Game = await import('../server/game.mjs');
    const replies = [['S', 16], ['C', 17], ['O', 18], ['W', 19], ['S', 1, true]];
    for (const [suit, num, back = false] of replies) {
        const match = M.createMatch({ players: 3 }); M.startRound(match);
        match.round = table(['M' + num, 'C2 C3', 'W2 W3'], { field: suit + 'A' });
        match.round.back = back;
        assert.equal(R.lastCardHan(match.round, 0), 1);
        const room = { code: 'ACEF22', owner: 'viewer', seats: 3, status: 'playing', turnAt: Date.now(), match,
            members: [{ id: null, name: 'CPU', rating: 1140 }, { id: 'viewer', name: 'あなた', rating: 1000 }, { id: 'third', name: '相手', rating: 1000 }] };
        const before = Game.viewRoom(room, 'viewer', 0);
        assert.equal(M.seatHan(before.match, 2), 2, 'the final card bonus stays private until played');
        assert.equal(Game.tick(room, room.turnAt + Game.CPU_MS), true);
        assert.equal(match.round.winner, 0); assert.equal(match.round.lastCardHan, 1);
        assert.equal(match.lastResult.winnerHan, 3); assert.deepEqual(match.lastResult.payments.map(pay => pay.paid), [60, 60]);
        const chips = [...match.chips];
        assert.equal(Game.tick(room, room.turnAt + Game.CPU_MS), false);
        refused(Game.applyAction(room, 0, { type: 'play', ids: ids('M' + num), kind: 'normal' }));
        assert.deepEqual(match.chips, chips); assert.equal(chips.reduce((a, b) => a + b, 0), 3000);
    }
});

test('opening wins require eight different number keys of one parity', () => {
    for (const [hand, expected] of [
        ['W2 W4 W6 W8 W10 WN WK M16', 'even'],
        ['W3 W5 W7 W9 WP WQ WA M17', 'odd'],
        ['M0 W2 W4 W6 W8 W10 WN WK', 'even'],
        ['W2 C2 W4 W6 W8 W10 WN WK', null],
        ['W2 M4 W4 W6 W8 W10 WN WK', null],
        ['W2 W3 W4 W5 W6 W7 W8 W9', null],
        ['W2 W4 W6 W8 W10 WN WK', null],
        ['M0 W2 W4 W6 W8 W10 WN WK M16', null],
        ['M1 W3 W5 W7 W9 WP WQ WA', 'odd'],
        ['M15 W3 W5 W7 W9 WP WQ WA', 'odd'],
    ]) assert.equal(R.openingHandParity(cards(hand)), expected, hand);
});

test('opening wins resolve immediately before the field card and keep all 78 cards', async () => {
    const { handsFor, deckForHands, EVEN_HAND, ODD_HAND } = await import('./helpers/openingHands.mjs');
    for (const players of [3, 4]) for (const dealer of Array.from({ length: players }, (_, i) => i)) for (const parity of ['even', 'odd']) {
        const winner = (dealer + 1) % players, hand = parity === 'even' ? EVEN_HAND : ODD_HAND;
        const deck = deckForHands(handsFor(players, { [winner]: hand }), dealer);
        const state = R.createRound({ players, dealer, deck });
        assert.equal(state.phase, 'over'); assert.equal(state.winner, winner); assert.equal(state.openingWin, parity);
        assert.equal(state.players[winner].hand.length, 8); assert.equal(state.deck.length, 78 - players * 8);
        assert.equal(state.deck.at(-1).id, 'major-20'); assert.equal(state.field.plays.length, 0);
        assert.equal(state.back, false); assert.equal(state.judgement, false); assert.equal(state.lastCardHan, 0);
        assert.deepEqual(state.events.map(event => event.type), ['deal', 'win']);
        const all = [...state.deck, ...state.players.flatMap(player => player.hand)];
        assert.equal(all.length, 78); assert.equal(new Set(all.map(card => card.id)).size, 78);
        const match = M.createMatch({ players }); M.startRound(match); match.round = state;
        const result = M.settleRound(match); assert.equal(result.winnerHan, 5); assert.equal(result.lastCardHan, 0);
        for (const payment of result.payments) {
            const aces = state.players[payment.from].hand.filter(card => !card.major && card.num === 15).length;
            const expectedHan = 5 + aces + (payment.from === dealer ? 1 : 0);
            assert.equal(payment.han, expectedHan); assert.equal(payment.owed, 8 * expectedHan * 10);
        }
        const chips = [...match.chips]; assert.equal(M.settleRound(match), result); assert.deepEqual(match.chips, chips);
        assert.equal(match.chips.reduce((sum, value) => sum + value, 0), players * 1000);
    }
});

test('simultaneous opening hands prefer the dealer then the next seat in turn order', async () => {
    const { handsFor, deckForHands, EVEN_HAND, ODD_HAND } = await import('./helpers/openingHands.mjs');
    for (const dealer of [0, 1, 2]) {
        const other = (dealer + 1) % 3;
        const state = R.createRound({ players: 3, dealer, deck: deckForHands(handsFor(3, { [dealer]: EVEN_HAND, [other]: ODD_HAND }), dealer) });
        assert.equal(state.winner, dealer); assert.equal(state.openingWin, 'even');
        const match = M.createMatch({ players: 3 }); M.startRound(match); match.round = state;
        assert.equal(M.settleRound(match).winnerHan, 6); assert.equal(match.lastResult.repeat, true);
        assert.equal(M.seatHan(match, dealer), 6);
        for (const payment of match.lastResult.payments) assert.equal(payment.owed, 8 * (6 + payment.aces) * 10);
    }
    const state = R.createRound({ players: 3, dealer: 1, deck: deckForHands(handsFor(3, { 0: EVEN_HAND, 2: ODD_HAND }), 1) });
    assert.equal(state.winner, 2, 'seat order is relative to the dealer rather than the lowest index');
});

test('normal mixed deals start normally and later draws or retrieval do not become opening wins', async () => {
    const { handsFor, deckForHands } = await import('./helpers/openingHands.mjs');
    const dealt = R.createRound({ players: 3, deck: deckForHands(handsFor(3)) });
    assert.equal(dealt.phase, 'play'); assert.equal(dealt.openingWin, null); assert.equal(dealt.field.plays[0].cards[0].id, 'major-20');
    assert.equal(dealt.back, true); assert.equal(dealt.judgement, true);
    const drawn = table(['W2 W4 W6 W8 W10 WN WK', 'C2', 'C3'], { deck: 'M16' });
    ok(R.draw(drawn, 0)); assert.equal(R.openingHandParity(drawn.players[0].hand), 'even'); assert.equal(drawn.phase, 'play'); assert.equal(drawn.winner, null);
    const recovered = table(['M17 W3 W5 W7 W9 WP WQ', 'C2', 'C3']); recovered.phase = 'retrieve'; recovered.players[1].grave = cards('CA');
    ok(R.retrieve(recovered, 0, 'cup-15')); assert.equal(R.openingHandParity(recovered.players[0].hand), 'odd'); assert.equal(recovered.winner, null);
});


test('older active matches use five opening han and settled legacy scores remain unchanged', async () => {
    const { handsFor, deckForHands, ODD_HAND } = await import('./helpers/openingHands.mjs');
    const deck = deckForHands(handsFor(3, { 1: ODD_HAND }));
    const oldRules = { ...M.CHIP_RULES }; delete oldRules.openingWinHan;
    const active = M.createMatch({ players: 3, rules: oldRules }); M.startRound(active, deck);
    assert.equal(M.seatHan(active, 1), 5); assert.equal(M.seatHan(active, 0), 2); assert.equal(M.seatHan(active, 2), 1);
    assert.equal(M.settleRound(active).winnerHan, 5);
    const legacy = M.createMatch({ players: 3, rules: { ...M.CHIP_RULES, openingWinHan: 1 } }); M.startRound(legacy, deck);
    const result = M.settleRound(legacy); delete legacy.rules.openingWinHan;
    const chips = [...legacy.chips];
    assert.equal(result.winnerHan, 1); assert.equal(M.seatHan(legacy, 1), 1);
    assert.equal(M.settleRound(legacy), result); assert.deepEqual(legacy.chips, chips); assert.equal(legacy.played, 1);
});


test('one to three knights discard a final Minor or exile a final Major without kirifuda', () => {
    for (const players of [3, 4]) for (const group of ['SN', 'SN CN', 'SN CN ON']) for (const final of ['W2', 'M17']) {
        const state = table([group + ' ' + final, ...Array.from({ length: players - 1 }, (_, i) => 'C' + (i + 2))]);
        ok(R.play(state, 0, ids(group))); passRemaining(state);
        assert.equal(state.phase, 'trash'); assert.equal(state.field.plays.length, 0);
        const before = structuredClone(state); refused(R.trash(state, 1, card(final).id)); refused(R.trash(state, 0, 'major-21')); assert.deepEqual(state, before);
        state.judgement = true; state.players[1].grave.push(card('S4'));
        ok(R.trash(state, 0, card(final).id));
        assert.equal(state.phase, 'over'); assert.equal(state.winner, 0); assert.equal(state.players[0].hand.length, 0);
        assert.equal(state.lastCardHan, 0); assert.equal(R.lastCardHan(state, 0), 0); assert.equal(state.judgement, false);
        assert.deepEqual(state.lastPlay, { by: 0, type: 'trash', role: null, cards: cards(final), ...(final==='W2'?{toGrave:true}:{}) });
        assert.equal(state.players[0].exiled.length,final==='W2'?0:1);
        assert.ok((final==='W2'?state.players[0].grave:state.players[0].exiled).some(c=>c.id===card(final).id));
        assert.equal(state.events.at(-1).method, 'trash');
        refused(R.trash(state, 0, card(final).id));
        const match = M.createMatch({ players }); M.startRound(match); match.round = state;
        const result = M.settleRound(match); assert.equal(result.winnerHan, 2 + (group.split(' ').length === 3 ? 1 : 0)); assert.equal(result.lastCardHan, 0);
        const chips = [...match.chips]; assert.equal(M.settleRound(match), result); assert.deepEqual(match.chips, chips);
    }
});

test('Death discards one strongest card, respects back and tie order, and protects a final hand card', () => {
 for (const back of [false,true]) {
  const state=table(['M13 W2','C14 S14 C11 W3','W14'],{field:back?'M16':'S7'});
  state.back=back;
  ok(R.play(state,0,ids('M13')));
  assert.equal(state.phase,'play');assert.equal(state.turn,1);assert.equal(state.lock,null);assert.deepEqual(state.players[1].grave,[]);
  ok(R.pass(state,1));ok(R.pass(state,2));
  const discarded=back?'wand-3':'cup-14';
  assert.deepEqual(state.players[1].grave.map(c=>c.id),[discarded]);
  assert.deepEqual(state.players[2].hand.map(c=>c.id),['wand-14']);
  assert.equal(state.players[0].hand[0].id,'wand-2');
  assert.deepEqual(state.events.filter(e=>e.type==='deathDecree').map(e=>[e.from,e.card.id]),[[1,discarded]]);
  assert.equal(state.back,false);assert.equal(state.turn,0);
 }
 for (const [hold,top,play] of [
   ['M13 WQ W2','S7 C7','M13 WQ'],
   ['M13 WQ SQ W2','S7 C7 W7','WQ M13 SQ'],
 ]) {
   const group=table([hold,'C14 W3 S4','C11 W4 C5'],{field:top});
   ok(R.play(group,0,ids(play)));ok(R.pass(group,1));ok(R.pass(group,2));
   assert.deepEqual(group.events.filter(e=>e.type==='deathDecree').map(e=>e.card.id),['cup-14','cup-11']);
   assert.equal(group.events.filter(e=>e.type==='feedTheFish').length,1);
 }
 const lastGroup=table(['M13 WQ','C14 W3','C11 W4'],{field:'S7 C7'});
 ok(R.play(lastGroup,0,ids('M13 WQ')));
 assert.equal(lastGroup.winner,0);
 assert.equal(lastGroup.events.some(e=>e.type==='deathDecree'),false);
 const beaten=table(['M13 W2','M14 C14 W3','C11 W4'],{field:'S7'});
 ok(R.play(beaten,0,ids('M13')));ok(R.play(beaten,1,ids('M14')));ok(R.pass(beaten,2));ok(R.pass(beaten,0));
 assert.equal(beaten.events.some(e=>e.type==='deathDecree'),false);
});

test('Death includes white and low cards, preserves last cards, and respects reversed strength', () => {
 for (const back of [false,true]) {
  const state=table(['M13 W2','M17 C14 M1','M15 CA','M20'],{field:back?'M16':'S7'});
  state.back=back;
  ok(R.play(state,0,ids('M13')));
  passRemaining(state);
  assert.deepEqual(state.players[1].grave.map(c=>c.id),[back?'major-1':'major-17']);
  assert.deepEqual(state.players[2].grave.map(c=>c.id),[back?'major-15':'cup-15']);
  assert.deepEqual(state.players[3].hand.map(c=>c.id),['major-20']);
 }
});

test('legacy pending Death court choices can still complete after the suit-lock deployment', () => {
    for (const decline of [false,true]) { const state=table(['CP W2 M17','C3','C4'],{field:'M13',by:0}); state.phase='trash';state.trashKind='death';
        refused(R.trash(state,0,'major-17'));ok(R.trash(state,0,decline?null:'cup-11'));assert.equal(state.turn,1);assert.equal(state.players[0].exiled.length,decline?0:1);
    }
});

test('Death does not offer exchange for a role or the initial field; direct wins keep kirifuda', async () => {
    for (const remaining of ['W2 M17', 'M14 CA W10', 'M17']) {
        const state = table(['M13 ' + remaining, 'C3', 'C4']); ok(R.play(state, 0, ids('M13')));
        assert.equal(state.phase, 'play'); assert.equal(state.trashBy, null);
        assert.equal(state.phase, 'play'); assert.equal(state.turn, 1);
        ok(R.pass(state, 1)); ok(R.pass(state, 2)); assert.equal(state.phase, 'play'); assert.equal(state.turn, 0);
    }
    for (const call of [false, true]) {
        const group = call ? 'SP SN M13 SK' : 'S10 SP SN M13 SK';
        const state = table([group + ' CP W2', 'C3 WQ', 'C4 CN'], call ? { field: 'S10' } : {});
        ok(R.play(state, 0, ids(group), call ? 'call' : 'role')); assert.equal(state.phase, 'play'); assert.equal(state.turn, 0);
        assert.equal(state.field.kind, null); assert.equal(state.players[0].exiled.length, 0);
        assert.equal(state.events.some(e=>e.type==='deathDecree'), false);
    }
    const final = table(['M13', 'C3', 'C4']); ok(R.play(final, 0, ids('M13'))); assert.equal(final.phase, 'over'); assert.equal(final.lastCardHan, 1);
    const { handsFor, deckForHands } = await import('./helpers/openingHands.mjs');
    const initial = R.createRound({ players: 3, deck: deckForHands(handsFor(3, { 0: ['cup-11','wand-2','cup-3','coin-4','sword-5','wand-6','cup-7','coin-8'] }), 0, 'major-13') });
    assert.equal(initial.phase, 'play'); assert.equal(initial.trashKind, null);
});

test('Devil grants no clear han, and still permits the next play', async () => {
    const Game = await import('../server/game.mjs');
    const state = table(['M15 W2', 'C3', 'C4'], { field: 'SN' });
    ok(R.play(state, 0, ids('M15'))); assert.equal(state.han[0], 0); ok(R.pass(state, 1)); assert.equal(state.han[0], 0); ok(R.pass(state, 2));
    assert.equal(state.han[0], 0); assert.equal(state.devilHan, undefined); assert.equal(state.events.filter(e => e.type === 'majorClear').length, 0);
    refused(R.pass(state, 1)); assert.equal(state.han[0], 0);
    const match = M.createMatch({ players: 3 }); M.startRound(match); match.round = state;
    const room = { code: '123456', owner: 'p0', seats: 3, status: 'playing', turnAt: Date.now(), match,
      members: [0, 1, 2].map(i => ({ id: 'p' + i, name: 'P' + i, rating: 1000 })) };
    for (const seat of state.deathSwap.seats) ok(R.deathSwap(state,seat,null));
    const rotated = Game.viewRoom(room, 'p1', 0); assert.equal(rotated.match.round.devilHan, undefined); assert.deepEqual(rotated.match.round.han, [0, 0, 0]);
    ok(Game.applyAction(room, 0, { type: 'play', ids: ids('W2'), kind: 'normal' }));
    assert.equal(match.lastResult.winnerHan, 2); assert.equal(match.lastResult.lastCardHan, 0);
    const chips = [...match.chips]; refused(Game.applyAction(room, 0, { type: 'play', ids: ids('W2'), kind: 'normal' })); assert.deepEqual(match.chips, chips);
});

test('beaten, initial, role and directly winning Devils do not award a clear bonus', () => {
    const beaten = table(['M15 W2', 'M21 C3', 'C4'], { field: 'SN' }); ok(R.play(beaten, 0, ids('M15'))); ok(R.play(beaten, 1, ids('M21')));
    assert.equal(beaten.han[0], 0); assert.equal(beaten.events.some(e => e.type === 'majorClear' && e.by === 0), false);
    for (const call of [false, true]) {
        const group = call ? 'M2 M3 M15 M21' : 'M2 M3 M4 M15 M21';
        const state = table([group + ' W2', 'C2', 'C3'], call ? { field: 'M4' } : {});
        ok(R.play(state, 0, ids(group), call ? 'call' : 'role')); passRemaining(state);
        assert.equal(state.han[0], call ? 4 : 5); assert.equal(state.events.some(e => e.type === 'majorClear'), false);
    }
    const final = table(['M15', 'C2', 'C3'], { field: 'SN' }); ok(R.play(final, 0, ids('M15')));
    assert.equal(final.winner, 0); assert.equal(final.lastCardHan, 1); assert.equal(final.han[0], 0);
    for (const number of [13, 15]) {
        const deck = R.buildDeck(), index = deck.findIndex(c => c.id === 'major-' + number), fieldIndex = deck.length - 3 * R.HAND_LIMIT - 1;
        [deck[index], deck[fieldIndex]] = [deck[fieldIndex], deck[index]];
        const initial = R.createRound({ players: 3, deck }); assert.equal(initial.trashBy, null);
        ok(R.pass(initial, 0)); ok(R.pass(initial, 1)); ok(R.pass(initial, 2)); assert.equal(initial.phase, 'play'); assert.deepEqual(initial.han, [0, 0, 0]);
    }
});


test('Legacy pending Devil exchange discards any single owned card without playing its effects', () => {
    for (const target of ['SP','SN','SQ','SK','SA','W2','M17','M21']) for (const decline of [false,true]) {
        const state=table(['M15 '+target+' W3','C4','C5'],{field:'CN',deck:'O9'});
        state.players[0].hand.shift();state.phase='exchange';state.last=0;assert.equal(state.phase,'exchange');assert.equal(state.han[0],0);
        const before=structuredClone(state); refused(R.exchange(state,1,card(target).id));refused(R.exchange(state,0,'major-0'));refused(R.exchange(state,0,[card(target).id,'wand-3']));assert.deepEqual(state,before);
        ok(R.exchange(state,0,decline?null:card(target).id));assert.equal(state.phase,'play');assert.equal(state.turn,0);assert.equal(state.players[0].hand.length,2);assert.equal(state.players[0].exiled.length,0);
        assert.equal(state.back,false);assert.equal(state.lock,null);assert.equal(state.trashBy,null);assert.equal(state.players[0].grave.some(c=>c.id===card(target).id),!decline);assert.equal(state.deck.length,decline?1:0);
        refused(R.exchange(state,0,null));assert.equal(state.han[0],0);
    }
    const last=table(['M15 SK','C3','C4'],{field:'CN',deck:'M21'});last.players[0].hand.shift();last.phase='exchange';last.last=0;ok(R.exchange(last,0,'sword-14'));assert.equal(last.winner,null);assert.equal(last.players[0].hand[0].id,'major-21');
    const empty=table(['M15 W2','C3','C4'],{field:'CN'});ok(R.play(empty,0,ids('M15')));ok(R.pass(empty,1));ok(R.pass(empty,2));assert.equal(empty.phase,'deathSwap');assert.equal(empty.han[0],0);
    const recovery=table(['W2','C3','C4']);recovery.phase='retrieve';recovery.players[1].grave=cards('M17 C7');refused(R.retrieve(recovery,0,'major-17'));ok(R.retrieve(recovery,0,'cup-7'));
});


test('Major XII chooses fewest cards, follows normal seat order on tied counts and locks the recipient', () => {
    for (const direction of [1, -1]) {
        const recipient = 1;
        const state = table(['M12 W9 W2', 'C2', 'C3 C4', 'C5']);
        state.direction = direction;
        ok(R.play(state, 0, ids('M12')));
        for (const seat of [1,2,3]) ok(R.pass(state, seat));
        assert.equal(state.giveTo, recipient);
        const pending=structuredClone(state);
        refused(R.give(state, 1, 'wand-2')); refused(R.give(state,0,['wand-2']));
        refused(R.give(state,0,'cup-2')); assert.deepEqual(state, pending);
        state.direction *= -1;
        ok(R.give(state, 0, 'wand-2'));
        assert.equal(state.players[recipient].hand.at(-1).id, 'wand-2');
        assert.deepEqual(state.events.find(e=>e.type==='give'), {type:'give',by:0,to:recipient,card:card('W2')});
    }
});

test('Major XII skips finished/empty seats and permits declining', () => {
    const state = table(['M12 W9 W2', 'C2', 'C3 C4', 'C5']);
    state.players[1].hand.splice(0); state.passed=[];
    ok(R.play(state, 0, ids('M12')));
    assert.deepEqual(state.events.at(-1), { type: 'pass', by: 1, auto: true });
    for (const seat of [2,3]) ok(R.pass(state, seat));
    assert.equal(state.giveTo, 3); ok(R.give(state,0,null)); assert.equal(state.giveTo,null);
    assert.equal(state.players[0].hand.length,2); assert.equal(state.players[3].hand.length,1);
});

test('Devil still cannot make a normal pair or triple with Minor Aces',()=>{
    for (const group of ['M15 WA','WA M15','M15 WA CA']) {
        const state=table(['M15 WA CA W2','C14 W3','C11 W4']);
        const before=structuredClone(state);
        refused(R.play(state,0,ids(group),'normal'));
        assert.deepEqual(state,before);
    }
});

test('the four dual-color white cards can join a white hand or their own colored flush', () => {
 for (const [rank, suit] of [[16,'S'],[17,'C'],[18,'O'],[19,'W']]) {
  assert.equal(R.evaluateRole(cards(`M2 M4 M6 M9 M${rank}`)).rank,2);
  assert.equal(R.evaluateRole(cards(`${suit}2 ${suit}4 ${suit}6 ${suit}9 M${rank}`)).rank,2);
  const other=suit==='W'?'C':'W';
  assert.equal(R.evaluateRole(cards(`${other}2 ${other}4 ${other}6 ${other}9 M${rank}`)),null);
 }
});
