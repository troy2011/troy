import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
import { chooseKrakenAction as decide } from '../public/js/kingdomTable/krakenAI.js';

const deck = R.buildDeck(), face = id => deck.find(c => c.id === id);
function fixture(own, other = [['sword-9'], ['cup-7','wand-5']]) {
    const s = R.createRound({ players: other.length + 1, deck });
    Object.assign(s, { turn: 0, last: 0, phase: 'play', winner: null, events: [], cut: false,
        field: { kind: null, count: 0, role: null, plays: [] }, back: false,
        judgement: false, lock: null, deck: [], aside: [], passed: [], drew: false });
    s.players = [own,...other].map(ids => ({ hand: ids.map(face), grave: [], exiled: [] }));
    return s;
}
function field(s, id, last = 1) {
    s.last = last;
    s.field = { kind: 'normal', count: 1, role: null, plays: [{ by: last, cards: [face(id)] }] };
    return s;
}
const apply = (s, p, a) => a.type === 'play' ? R.play(s, p, a.ids, a.kind) : R[a.type](s, p, a.id);
function rng(seed) { return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32); }
const onlyLength = list => new Proxy(list, { get(target, key) {
    if (key !== 'length') throw Error('Attempt to inspect hidden card: ' + String(key));
    return target.length;
} });

test('all tentacles compare full legal plays, finish immediately, including a four-card Call', () => {
    const s = field(fixture(['cup-11','cup-12','cup-13','cup-14']), 'cup-10');
    for (let seat = 0; seat < s.players.length; seat++) {
        const trial = structuredClone(s);
        [trial.players[0], trial.players[seat]] = [trial.players[seat], trial.players[0]];
        trial.turn = seat;
        const a = decide(trial, seat);
        assert.equal(a.kind, 'call'); assert.equal(apply(trial, seat, a).ok, true); assert.equal(trial.winner, seat);
    }
});

test('uses a certain two-step finish before a merely plausible hand plan', () => {
    const s = field(fixture(['major-21','cup-3','sword-3']), 'major-6');
    const a = decide(s, 0);
    assert.deepEqual(a, { type: 'play', ids: ['major-21'], kind: 'normal' });
    assert.equal(apply(s, 0, a).ok, true); assert.equal(s.turn, 0);
    assert.equal(apply(s, 0, decide(s, 0)).ok, true); assert.equal(s.winner, 0);
});

test('defends a one-card next seat with a skip rather than offering a low single', () => {
    const s = field(fixture(['wand-4','major-5','cup-13']), 'wand-2', 2);
    assert.deepEqual(decide(s, 0), { type: 'play', ids: ['major-5'], kind: 'normal' });
});

test('partitions a remaining five-card role rather than breaking it on a two-card field', () => {
    const s = fixture(['cup-3','cup-4','cup-5','cup-6','cup-7','wand-6','sword-6']);
    s.field = {kind:'normal',count:2,role:null,plays:[{by:2,cards:[face('coin-2'),face('wand-2')]}]};
    const a = decide(s,0);
    assert.deepEqual([...a.ids].sort(), ['sword-6','wand-6']);
    assert.equal(apply(s,0,a).ok, true);
    assert.ok(R.evaluateRole(s.players[0].hand));
});

test('forced pass, draw and cede respect rule availability', () => {
    const s = field(fixture(['cup-2']), 'sword-15');
    assert.deepEqual(decide(s,0), {type:'pass'});
    const b = fixture(['major-16','major-17']); b.deck = [face('cup-5')];
    assert.deepEqual(decide(b,0), {type:'draw'});
    b.drew = true; assert.deepEqual(decide(b,0), {type:'cede'});
});

test('special phases evaluate all public grave candidates and refuse a needless extra card', () => {
    const s = fixture(['sword-3','sword-4','sword-5','sword-6']);
    s.phase = 'retrieve';
    s.players[1].grave = ['sword-10','sword-7','major-20'].map(face);
    assert.deepEqual(decide(s,0), {type:'retrieve', id:'sword-7'});
    assert.equal(apply(s,0,decide(s,0)).ok,true);
    assert.deepEqual(decide({...s, phase:'retrieve'},0), {type:'retrieve', id:null});
    const g = fixture(['major-17','cup-7']); g.phase = 'trash'; g.trashKind = 'knight';
    assert.deepEqual(decide(g,0), {type:'trash',id:'cup-7'});
    g.phase = 'give'; assert.deepEqual(decide(g,0), {type:'give',id:'cup-7'});
    g.phase = 'deathSwap'; g.players[0].hand = [face('wand-9')];
    assert.deepEqual(decide(g,0), {type:'deathSwap',id:null});
});

test('never reads opponent/deck faces or secret choices and never uses RNG, even during effects', () => {
    const s = field(fixture(['major-0','cup-4','cup-5','wand-7','cup-13','coin-12']), 'coin-2', 2);
    s.players[1].grave = [face('sword-7')];
    s.deck = [face('major-17'),face('sword-5'),face('wand-2')];
    const orig = Math.random;
    try {
        Math.random = () => { throw Error('unexpected random decision'); };
        for (const phase of ['play','give','exchange','ferry','deathSwap','trash','retrieve']) {
            const r = structuredClone(s); r.phase = phase;
            const before = structuredClone(r), action = decide(r,0);
            assert.deepEqual(r,before);
            r.players[0].hand.reverse(); r.deck = onlyLength(r.deck);
            r.players.slice(1).forEach(pl => {pl.hand = onlyLength(pl.hand);});
            Object.defineProperty(r,'deathSwap',{get(){ throw Error('secret choices'); }});
            assert.deepEqual(decide(r,0),action,phase);
        }
    } finally { Math.random = orig; }
});

test('real 3/4-seat seeded rounds terminate with legal deterministic actions for all seats', () => {
    for (let seed = 1; seed <= 24; seed++) {
        const s = R.createRound({players:seed % 2 ? 3 : 4,rng:rng(seed)});
        let i = 0;
        while (s.phase !== 'over' && i++ < 400) {
            const seat = s.turn, a = decide(s,seat);
            const result = apply(s,seat,a);
            assert.equal(result.ok,true,JSON.stringify({seed,seat,a,result}));
        }
        assert.equal(s.phase,'over','stuck seed ' + seed);
    }
});

test('an eight-card hand plus a public Hanged Man gift is supported; malformed oversized saves fail closed', () => {
    const s = fixture(['major-0','major-5','major-12','major-17','wand-5','cup-3','cup-6','sword-9','coin-13']);
    assert.equal(apply(s,0,decide(s,0)).ok,true);
    const bad = fixture(deck.slice(0, 10).map(c=>c.id));
    assert.throws(()=>decide(bad,0), /Invalid Kraken hand size/);
});

test('full matches, including automatic clears and settlement, need no hidden faces or swap choices', () => {
    for (const count of [3,4]) {
        const match = M.createMatch({players:count,rng:rng(443313)});
        let clear = 0;
        while (!match.over) {
            const r = M.startRound(match);
            let i = 0;
            while (r.phase !== 'over' && i++ < 400) {
                const p = r.turn;
                const v = {...r,deck:onlyLength(r.deck),players:r.players.map((pl,q)=>p===q ? pl : {...pl,hand:onlyLength(pl.hand)})};
                Object.defineProperty(v,'deathSwap',{get(){throw Error('secret choices');}});
                assert.equal(apply(r,p,decide(v,p)).ok,true);
            }
            assert.equal(r.phase,'over');
            clear += r.events.filter(e=>e.type==='clear').length;
            M.settleRound(match);
        }
        assert.ok(clear > 0);
        assert.equal(match.chips.reduce((a,b)=>a+b), count*1000);
    }
});

test('crimson samples public possibilities: replacing the captain’s concealed last card does not affect the decision',()=>{
    const r = field(fixture(['cup-4','wand-5','cup-10','sword-13'], [['sword-9'],['cup-7','wand-6'],['coin-3','coin-4']]),'wand-3',3);
    [r.players[0],r.players[3]]=[r.players[3],r.players[0]];
    [r.players[0],r.players[1]]=[r.players[1],r.players[0]];
    r.turn=3;
    r.deck=[face('wand-8'),face('major-5')];
    const options={crimson:true};
    const action=decide(r,3,options), same=structuredClone(r);
    [same.players[0].hand[0],same.deck[0]]=[same.deck[0],same.players[0].hand[0]];
    assert.deepEqual(decide(same,3,options),action);
    same.deck=onlyLength(same.deck);
    for(let i=0;i<3;i++)same.players[i].hand=onlyLength(same.players[i].hand);
    assert.deepEqual(decide(same,3,options),action);
    assert.equal(apply(r,3,action).ok,true);
});
