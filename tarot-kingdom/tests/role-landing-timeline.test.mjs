import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {roleAccentKey} from '../public/js/kingdomTable/roleAccents.js';
import { ROLE_CUTIN_MS, startRoleLanding } from '../public/js/kingdomTable/roleCinematic.js';

// Exercise the production animator with controllable flight/portrait promises and spies.
test('call hides all five until cut-in ends; borrowed card lands before the final impact and sound', async () => {
    const events = [];
    const release = new Map();
    let wait, closeCutin;
    const Fx = {
        moving: () => true,
        fieldCardPose: node => node.getBoundingClientRect(),
        untilRoleReady: start => new Promise(start),
        after(ms, barrier, run) {
            if (ms) { assert.equal(ms, 300); wait = run; }
            else if (barrier) barrier.then(run);
            else run();
        },
        roleCutin(_face, done) { events.push('cut-in'); closeCutin = done; },
        later: (_ms, run) => run(),
        slam(card) { events.push('launch:' + card.id); return new Promise(resolve => release.set(card.id, resolve)); },
        take(card) { events.push('borrow:' + card.id); return new Promise(resolve => release.set(card.id, resolve)); },
        impact: (_box, flag) => { if (flag.strong) events.push('hard impact'); },
        flash: () => events.push('final flash'),
        shake() {}, burst() {}
    };
    const Sfx = { roleSound: name => events.push(name), completeRole: (role, impact) => events.push(roleAccentKey(role) + ':' + impact) };
    const source = readFileSync(new URL('../public/js/kingdomTable/roleJuice.js', import.meta.url), 'utf8')
        .replace(/^import .*;$/gm, '').replace('export function animateRole','function animateRole');
    const animateRole = runInNewContext(source + '\nanimateRole;', {
        roleAccentKey, preloadRoleShips:()=>{}, showRoleShip:()=>false, ROLE_CUTIN_MS, ROLE_SETTLE_MS:60, ROLE_SLAM_MS:380, ROLE_TAKE_MS:220,
        roleAnticipationMs: () => 300, startRoleLanding
    });
    const rect = { left:0, top:0, right:50, bottom:75, width:50, height:75 };
    const cards = Array.from({length:5},(_,i) => ({ id:String(i) }));
    const classLists = cards.map(() => new Set());
    const nodes = new Map(cards.map((card,i) => [card.id, {
        isConnected:true, dataset:{card:card.id}, getBoundingClientRect:()=>rect,
        classList:{ add:v=>classLists[i].add(v), remove:v=>classLists[i].delete(v) }
    }]));
    const beats = cards.map((card,index) => ({ card,index,delay:index*100,power:2 }));
    const result = animateRole({ rank:4, kind:'four', role:{rank:4,tb:[10]}, beats, own:beats.slice(0,4), borrowed:beats[4], span:800 },
        { fx:Fx, sound:Sfx, nodes, cardNode:card=>card, origin:()=>rect, borrowedFrom:rect, at:0, table:{}, mine:true });
    assert.ok(classLists.every(classes => classes.has('is-arriving')));
    assert.deepEqual(events,[]);
    wait();
    assert.deepEqual(events,['cut-in']);
    closeCutin();
    assert.ok(events.includes('launch:0'));
    assert.ok(events.includes('borrow:4'));
    assert.ok(!events.includes('four:null'));
    for (const card of cards.slice(0,4)) release.get(card.id)();
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(!events.includes('four:null'));
    assert.ok(classLists[4].has('is-arriving'));
    release.get('4')();
    await result.ready;
    assert.ok(classLists.every(classes => classes.has('is-landed')));
    assert.deepEqual(events.slice(-3),['final flash','hard impact','four:null']);
});

test('the five-card animator uses the exact table mixer that receives unlock and mute', () => {
    const ui = readFileSync(new URL('../public/js/kingdomTable/ui.js', import.meta.url), 'utf8');
    const animator = readFileSync(new URL('../public/js/kingdomTable/roleJuice.js', import.meta.url), 'utf8');
    // URL-versioned ES modules with different query strings have different mixer state.
    assert.doesNotMatch(animator, /^import .+from ['"]\.\/(?:sfx|effects)\.js\b/m);
    assert.match(ui, /animateRole\(plan,\{fx:Fx,sound:Sfx,\s*nodes/);
    assert.match(ui, /Sfx\.unlock\(\)/);
    assert.match(ui, /Sfx\.setOn\(on\)/);
});
