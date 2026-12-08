import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js?v=sites-elemental-v1';
import * as T from '../public/js/kingdomTable/tutorialScript.js';

// Every rule the tutorial promises, with the engine evidence that it really happened.
const REQUIRED = Object.keys(T.RULE_LABELS);
const EVIDENCE = {
    skip: e => e.type === 'skip', back: e => e.type === 'back' && e.on, cut8: e => e.type === 'cut',
    lock: e => e.type === 'lock', unlock: e => e.type === 'reset',
    majorClear: e => e.type === 'majorClear', roleHan: e => e.type === 'han', clear: e => e.type === 'clear',
    pass: e => e.type === 'pass' && e.by === T.ME, win: e => e.type === 'win' && e.by === T.ME && !e.openingWin,
    lastCard: e => e.type === 'win' && e.lastCardHan === 1,
    call: e => e.type === 'play' && e.kind === 'call' && e.by === T.ME,
    roleOver: e => e.type === 'play' && e.kind === 'role' && e.by === T.ME,
    role: e => e.type === 'play' && e.kind === 'role'
};

function runChapter(index) {
    const session = T.startChapter(index);
    const round = session.match.round;
    assert.equal(round.turn, round.dealer);
    assert.equal(round.openingWin, null, `chapter ${index + 1} must not deal an opening win`);
    assert.equal(round.players.flatMap(p => p.hand).length, T.SEATS * R.HAND_LIMIT);
    while (!T.chapterDone(session)) {
        const step = T.currentStep(session);
        assert.equal(round.turn, step.seat, `chapter ${index + 1} step ${session.step}: wrong seat to move`);
        if (step.seat === T.ME && step.type === 'play') {
            // The legal move is one the engine itself lists.
            assert.ok(R.listMoves(round, T.ME).some(m => m.cards.length === step.cards.length && m.cards.every(c => step.cards.includes(c.id))),
                `chapter ${index + 1} step ${session.step}: not a legal move`);
        }
        const res = T.perform(session, { seat: step.seat, type: step.type, ids: step.cards });
        assert.equal(res.ok, true, `chapter ${index + 1} step ${session.step}: ${res.reason}`);
    }
    return session;
}

test('every chapter plays to the end on the real rule engine', () => {
    for (let i = 0; i < T.CHAPTERS.length; i += 1) runChapter(i);
});

test('each scripted step is a real game action', () => {
    for (let i = 0; i < T.CHAPTERS.length; i += 1) {
        const session = T.startChapter(i);
        const round = session.match.round;
        while (!T.chapterDone(session)) {
            const step = T.currentStep(session);
            const before = round.events.length;
            T.perform(session, { seat: step.seat, type: step.type, ids: step.cards });
            const event = round.events.slice(before).find(e => e.type === step.type);
            assert.ok(event && event.by === step.seat, `chapter ${i + 1}: step must record a ${step.type} event`);
        }
    }
});

test('the whole tutorial covers every listed rule, with engine evidence', () => {
    const seen = new Set();
    const events = [];
    for (let i = 0; i < T.CHAPTERS.length; i += 1) {
        const session = runChapter(i);
        for (const rule of session.seen) seen.add(rule);
        events.push(...session.match.round.events);
    }
    assert.deepEqual(REQUIRED.filter(rule => !seen.has(rule)), []);
    for (const [rule, found] of Object.entries(EVIDENCE)) assert.ok(events.some(found), `no engine event for ${rule}`);
});

test('the same-number lesson plays both opposing pairs before the major example', () => {
    const plays = runChapter(0).match.round.events.filter(e => e.type === 'play');
    const nines = plays.filter(e => e.cards.every(c => c.num === 9)).map(e => e.cards[0]);
    assert.deepEqual(nines.map(c => c.id), ['cup-9', 'wand-9', 'sword-9', 'coin-9', 'major-9']);
    for (const [a,b] of [[nines[0], nines[1]], [nines[2], nines[3]]]) {
        assert.equal(R.EQUAL_NUMBER_COUNTER[a.suit], b.suit);
        assert.equal(R.EQUAL_NUMBER_COUNTER[b.suit], a.suit);
    }
    const s = T.startChapter(0), round = s.match.round;
    T.perform(s, { seat: 0, type: 'play', ids: ['cup-9'] });
    assert.equal(R.checkNormal(round, 1, [T.card('wand-9')]).ok, true);
    assert.equal(R.checkNormal(round, 1, [T.card('sword-9')]).ok, false);
    round.field.plays.at(-1).cards = [T.card('major-9')];
    assert.equal(R.checkNormal(round, 1, [T.card('wand-9')]).ok, false);
});

test('a player action that differs from the script is refused without changing the round', () => {
    const session = T.startChapter(0);
    const snapshot = JSON.stringify(session.match.round);
    for (const action of [
        { seat: 0, type: 'pass' },
        { seat: 0, type: 'play', ids: ['coin-9'] },
        { seat: 0, type: 'play', ids: ['cup-9', 'coin-9'] },
        { seat: 1, type: 'play', ids: ['sword-9'] }
    ]) {
        assert.equal(T.perform(session, action).ok, false);
        assert.equal(JSON.stringify(session.match.round), snapshot);
        assert.equal(session.step, 0);
    }
});

test('the final chapter settles the round with the real chip rules', () => {
    const session = runChapter(T.CHAPTERS.length - 1);
    const { result } = session;
    assert.equal(result.winner, T.ME);
    assert.equal(result.lastCardHan, 1);
    // Going out 1 + two-wait full-house call 1 + three of a kind 1 + trump 1 + dealer 1.
    assert.equal(result.winnerHan, 5);
    const kai = result.payments.find(p => p.from === 1), mina = result.payments.find(p => p.from === 2);
    assert.equal(kai.aces, 1);
    assert.equal(kai.han, 6);
    assert.equal(mina.han, 5);
    assert.equal(Object.hasOwn(result, 'pot'), false);
    assert.equal(result.delta[T.ME], result.payments.reduce((total, payment) => total + payment.paid, 0));
});

test('taking a card for a Full House awards 2Đ for one completing rank and 1Đ for two',()=>{
    const deck = R.buildDeck();
    for(const [center,hand,expected] of [
        ['sword-9',['wand-4','cup-4','coin-4','wand-9'],2],
        ['sword-4',['wand-4','cup-4','wand-9','coin-9'],1],
    ]){
        const cards = hand.map(id=>deck.find(card=>card.id===id));
        const top = deck.find(card=>card.id===center);
        const players = [{hand:[...cards,deck.find(card=>card.id==='wand-10')]}];
        const result = R.checkCall({players,field:{kind:'normal',count:1,plays:[{cards:[top]}]}},0,cards);
        assert.ok(result.ok,result.reason);
        assert.equal(R.rolePlayHan(result.role,true),expected);
    }
});
