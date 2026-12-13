import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';

const byId = new Map(R.buildDeck().map(card => [card.id,card]));
const cards = ids => ids.split(' ').filter(Boolean).map(id => byId.get(id));
function game(hands, laid = '') {
    const state = R.createRound({ players: hands.length });
    Object.assign(state, {
        players: hands.map(ids => ({ hand: cards(ids), grave: [], exiled: [] })),
        phase: 'play', turn: 0, last: hands.length - 1, winner: null, openingWin: null,
        back: false, lock: null, cut: false, trashBy: null, passed: [], events: [],
        field: { kind: laid ? 'normal' : null, count: cards(laid).length, role: null,
            plays: laid ? [{ by: hands.length - 1, cards: cards(laid) }] : [] }
    });
    return state;
}
const autoPasses = s => s.events.filter(e => e.type === 'pass' && e.auto).map(e => e.by);

test('one or more short hands pass immediately; an equal hand retains the turn', () => {
    const s = game(['wand-7 cup-7 sword-2','wand-3','wand-4','wand-9 cup-9']);
    assert.equal(R.play(s,0,['wand-7','cup-7'],'normal').ok,true);
    assert.deepEqual(autoPasses(s),[1,2]);
    assert.equal(s.turn,3); assert.equal(s.field.count,2);
    assert.equal(R.resolveForcedPasses(s),false);
    assert.equal(R.play(s,3,['wand-9','cup-9'],'normal').ok,true);
    assert.equal(s.winner,3);
});

test('equal-size hand without matching numbers is not forced to pass', () => {
    const s = game(['wand-7 cup-7 sword-2','wand-3 cup-4','wand-9']);
    assert.equal(R.play(s,0,['wand-7','cup-7'],'normal').ok,true);
    assert.equal(s.turn,1); assert.deepEqual(autoPasses(s),[]);
    assert.equal(R.options(s,1).canPlay,false);
    assert.equal(R.pass(s,1).ok,true);
    assert.deepEqual(autoPasses(s),[2]);
    assert.equal(s.field.kind,null); assert.equal(s.turn,0);
});

test('four-card call on a single field still works; resulting five-card role auto-passes short hands', () => {
    const s = game(['sword-3 cup-4 wand-5 coin-7 wand-9','wand-2 cup-2 sword-2 coin-2','wand-3 cup-3 coin-3'],
        'cup-6');
    assert.equal(R.resolveForcedPasses(s),false);
    assert.equal(R.play(s,0,['sword-3','cup-4','wand-5','coin-7'],'call').ok,true);
    assert.deepEqual(autoPasses(s),[1,2]);
    assert.equal(s.field.kind,null); assert.equal(s.turn,0);
    assert.equal(s.han[0],1); assert.equal(R.resolveForcedPasses(s),false);
    assert.equal(s.events.filter(e => e.type === 'clear').length,1);
});

test('auto-pass never skips an empty field or a special-choice phase', () => {
    const s = game(['major-21','cup-2','cup-7']);
    assert.equal(R.resolveForcedPasses(s),false);
    const special = game(['wand-3','cup-2','cup-7'],'cup-3 coin-3');
    special.phase='give';
    assert.equal(R.resolveForcedPasses(special),false);
    assert.deepEqual(special.events,[]);
});

test('online server advances a saved short-hand human turn without waiting for the timer', async () => {
    const { tick, viewRoom } = await import('../server/game.mjs');
    const { createMatch } = await import('../public/js/kingdomTable/match.js');
    const round = game(['wand-3','wand-9 cup-9','wand-7 cup-7'],'coin-7 sword-7');
    const match = createMatch({ players:3 }); match.round=round;
    const room={ status:'playing', seats:3, owner:'one', turnAt:Date.now(), match,
        members:[{id:'one',name:'One'},{id:'two',name:'Two'},{id:'three',name:'Three'}] };
    assert.equal(viewRoom(room,'one',0).turnDurationMs,0);
    assert.equal(tick(room,room.turnAt),true);
    assert.equal(round.turn,1); assert.deepEqual(autoPasses(round),[0]);
    assert.equal(tick(room,room.turnAt),false);
    assert.equal(viewRoom(room,'two',1).match.round.events.at(-1).by,2);
    assert.equal(viewRoom(room,'two',1).match.round.players[2].hand[0].id,undefined);
});

test('a lone minor 8 automatically passes hands at one, two and three cards',()=>{
    const s=game(['wand-8 sword-4','coin-3','cup-7 coin-7','wand-11 cup-12 coin-13']);
    assert.ok(R.play(s,0,['wand-8'],'normal').ok);
    assert.deepEqual(autoPasses(s),[1,2,3]);
    assert.equal(s.field.kind,null);
    assert.equal(s.turn,0);
});
test('a lone minor 8 keeps the turn when four cards can CALL',()=>{
    const s=game(['wand-8 sword-3','coin-2','sword-5 cup-6 coin-7 sword-9']);
    assert.ok(R.play(s,0,['wand-8'],'normal').ok);
    assert.deepEqual(autoPasses(s),[1]);assert.equal(s.turn,2);
    assert.ok(R.play(s,2,['sword-5','cup-6','coin-7','sword-9'],'call').ok);
    assert.equal(s.winner,2);
});
test('Strength clears immediately before any response, even when opponents have The World or a possible World CALL',()=>{
    for (const hands of [
        ['major-8 sword-4','major-21','coin-7'],
        ['major-8 sword-4','major-21 major-2 major-3 major-9','coin-7','cup-14'],
    ]) {
        const s=game(hands,'wand-7');
        assert.ok(R.play(s,0,['major-8'],'normal').ok);
        assert.equal(s.field.kind,null); assert.equal(s.turn,0);
        assert.deepEqual(autoPasses(s),[]); assert.deepEqual(s.events.map(e=>e.type),['play','clear']);
        assert.ok(s.aside.some(c=>c.id==='major-8'));
        assert.equal(R.play(s,1,['major-21'],'normal').ok,false);
    }
});
test('old unresolved Strength snapshots cannot retain the World interception',()=>{
    const s=game(['major-21 major-2 major-3 major-9','coin-7','cup-14'],'major-8');
    s.cut=true; s.last=2;
    assert.equal(R.checkNormal(s,0,[s.players[0].hand[0]]).ok,false);
    assert.equal(R.checkCall(s,0,s.players[0].hand).ok,false);
    assert.ok(R.resolveForcedPasses(s));
    assert.equal(s.turn,2); assert.equal(s.field.kind,null);
});

test('online recovery skips the short hand on 8-cut but leaves any four-card hand a turn',async()=>{
    const {tick,viewRoom}=await import('../server/game.mjs');
    const {createMatch}=await import('../public/js/kingdomTable/match.js');
    const round=game(['wand-2 cup-2 coin-2','cup-3 coin-3 wand-3 sword-3','sword-4'],'wand-8');
    round.cut=true;
    const match=createMatch({players:3});match.round=round;
    const now=Date.now(),room={status:'playing',seats:3,owner:'one',turnAt:now,match,
      members:[{id:'one',name:'One'},{id:'two',name:'Two'},{id:'three',name:'Three'}]};
    assert.equal(viewRoom(room,'one',0).turnDurationMs,0);
    assert.ok(tick(room,now));
    assert.deepEqual(autoPasses(round),[0]);
    assert.equal(round.turn,1);
    assert.equal(tick(room,now),false);
});
