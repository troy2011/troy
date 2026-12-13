import { roleRecordDetails } from '../public/js/kingdomTable/roleRecordDetails.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import { addPracticeRecords, readPracticeRecords, recordRows } from '../public/js/kingdomTable/roleRecords.js';

const cards = ids => ids.split(' ').map(id => R.buildDeck().find(c => c.id === id));
function store(initial = null) {
    const data = new Map([['tarot-kingdom-table:practice-role-records:v1', initial]]);
    return { getItem: key => data.get(key) ?? null, setItem: (key, entry) => { data.set(key, entry); } };
}
function roundWith(own, field) {
    const s = R.createRound({players: 3});
    Object.assign(s, {
        players: [own, 'wand-2', 'cup-3'].map(ids => ({hand: cards(ids), grave: [], exiled: []})),
        field: {kind: field ? 'normal' : null, count: field ? 1 : 0, role: null,
            plays: field ? [{by: 2, cards: cards(field), start: true}] : []},
        events: [], phase: 'play', turn: 0, last: 2, direction: 1, back: false, cut: false, lock: null
    });
    return s;
}
test('practice records count accepted engine plays and calls, once each, without needing a win', () => {
    const device = store();
    for (const call of [false, true]) {
        const played = call ? 'major-16 major-17 major-18 major-19' : 'major-21 major-16 major-17 major-18 major-19';
        const state = roundWith(played + ' coin-2', call ? 'major-21' : null);
        const start = state.events.length;
        assert.ok(R.play(state, 0, played.split(' '), call ? 'call' : 'role').ok);
        assert.notEqual(state.phase, 'over');
        assert.equal(addPracticeRecords(state.events.slice(start), 0, device), true);
        assert.equal(addPracticeRecords(state.events.slice(state.events.length), 0, device), false);
    }
    assert.deepEqual(readPracticeRecords(device), {'5': 2});
});
test('invalid actions, other players, and one-card plays do not raise the local count', () => {
    const device = store('{"9":"1","elemental":-1,"not-a-role":20}');
    const state = roundWith('major-1 coin-2', null);
    assert.equal(R.play(state, 0, ['cup-3'], 'normal').ok, false);
    assert.equal(addPracticeRecords(state.events, 0, device), false);
    assert.ok(R.play(state, 0, ['major-1'], 'normal').ok);
    assert.equal(addPracticeRecords(state.events, 0, device), false);
    assert.equal(addPracticeRecords([{type: 'play', kind: 'role', by: 1, role: {rank: 4, tb: [15], high: 'elemental'}}], 0, device), false);
    assert.deepEqual(readPracticeRecords(device), {});
});
test('all roles are named uniquely, including special records and royal', () => {
    assert.equal(recordRows.length, 19);
    assert.deepEqual(Object.keys(roleRecordDetails).sort(), recordRows.map(row=>row.key).sort());
    for(const row of recordRows) assert.ok(roleRecordDetails[row.key].every(text=>!!text));
    assert.equal(new Set(recordRows.map(row => row.key)).size, 19);
    assert.equal(new Set(recordRows.map(row => row.label)).size, 19);
    assert.ok(recordRows.some(row => row.key === '4' && row.label === 'フォーカード'));
    assert.ok(recordRows.some(row => row.key === 'double-broadside' && row.label === 'ダブルブロードサイド'));
    assert.ok(recordRows.some(row => row.key === '8' && row.label === 'ロイヤルストレートフラッシュ'));
});

test('piece of eight combines odd and even exactly for the own engine opening winner', async () => {
    const {handsFor,deckForHands,EVEN_HAND,ODD_HAND}=await import('./helpers/openingHands.mjs');
    const device=store('{"elemental":2}');
    for (const hand of [EVEN_HAND,ODD_HAND]) {
        const round=R.createRound({ players:3, deck:deckForHands(handsFor(3,{1:hand})) });
        assert.equal(addPracticeRecords(round.events,0,device),false);
        assert.equal(addPracticeRecords(round.events,1,device),true);
    }
    assert.equal(addPracticeRecords([{type:'win',by:1}],1,device),false);
    assert.deepEqual(readPracticeRecords(device),{'4':2,'piece-of-eight':2});
    // Simulate old v55 tab recording an ordinary role with the same legacy storage key.
    device.setItem('tarot-kingdom-table:practice-role-records:v1','{"elemental":3}');
    assert.deepEqual(readPracticeRecords(device),{'4':3,'piece-of-eight':2});
});

test('old No Quarter losses stay separate and only the winner earns the new practice record', () => {
    const key='tarot-kingdom-table:practice-role-records:v1';
    const device=store('{"no-quarter":9,"1":2}');
    assert.deepEqual(readPracticeRecords(device),{'1':2});
    assert.equal(addPracticeRecords([{type:'noQuarter',by:1}],1,device),false);
    const event={type:'noQuarterWin',by:0,chargedSeats:[1,2]};
    assert.equal(addPracticeRecords([event],1,device),false);
    assert.equal(addPracticeRecords([event],0,device),true);
    assert.equal(addPracticeRecords([{type:'tripletHan',by:0}],0,device),true);
    assert.equal(JSON.parse(device.getItem(key))['no-quarter'],9);
    assert.deepEqual(readPracticeRecords(device),{'1':2,triplet:1,'no-quarter-win':1});
    device.setItem(key,'{"1":3,"no-quarter":10}');
    assert.deepEqual(readPracticeRecords(device),{'1':3,'no-quarter-win':1});
});

test('hidden achievement events only credit the correct seat and never appear as zero-count roles',()=>{
 const device=store();
 const events=[
  {type:'secretAchievement',by:1,secretId:'sink-or-swim'},
  {type:'secretAchievement',by:1,secretId:'unknown'},
  {type:'secretAchievement',by:2,secretId:'no-prey-no-pay'}
 ];
 assert.equal(addPracticeRecords(events,0,device),false);
 assert.equal(addPracticeRecords(events,1,device),true);
 assert.equal(addPracticeRecords(events,2,device),true);
 assert.deepEqual(readPracticeRecords(device),{'sink-or-swim':1,'no-prey-no-pay':1});
 assert.equal(recordRows.some(row=>['sink-or-swim','no-prey-no-pay'].includes(row.key)),false);
});
