import test from 'node:test';
import assert from 'node:assert/strict';
import { installHandInspect } from '../public/js/kingdomTable/handInspect.js';

class ListenerTarget {
    handlers = new Map();
    addEventListener(name, fn) { this.handlers.set(name, fn); }
    emit(name, e) { this.handlers.get(name)?.(e); }
}

function fixture(t) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const doc = new ListenerTarget();
    const host = new ListenerTarget();
    host.ownerDocument = doc;
    const card = { dataset: { card: 'own' }, parentElement: host };
    const inspected = [];
    let enabled = true;
    installHandInspect(host, { enabled: () => enabled, inspect: id => { inspected.push(id); return true; } });
    const event = opts => ({
        target: { closest: () => card }, isPrimary: true, button: 0, pointerId: 1,
        clientX: 0, clientY: 0, detail: 1,
        preventDefault() { this.prevented = true; },
        stopImmediatePropagation() { this.stopped = true; },
        ...opts
    });
    return { host, doc, card, inspected, event, disable: () => { enabled = false; },
        down() { doc.emit('pointerdown', event()); host.emit('pointerdown', event()); } };
}

test('long press opens at 480 ms; its click is consumed, next gesture works normally', t => {
    const f = fixture(t);
    f.down();
    t.mock.timers.tick(479);
    assert.deepEqual(f.inspected, []);
    t.mock.timers.tick(1);
    assert.deepEqual(f.inspected, ['own']);
    f.doc.emit('pointerup', f.event());
    const terminalClick = f.event();
    f.doc.emit('click', terminalClick);
    assert.equal(terminalClick.stopped, true);
    f.down();
    const ordinaryClick = f.event();
    f.doc.emit('click', ordinaryClick);
    assert.equal(ordinaryClick.stopped, undefined);
});

test('release, move, cancellation, detached cards and arrange mode never trigger a preview', t => {
    const f = fixture(t);
    for (const event of ['pointerup', 'pointermove', 'pointercancel', 'lostpointercapture']) {
        f.down();
        f.doc.emit(event, f.event({ clientX: 10 }));
        t.mock.timers.tick(480);
        assert.deepEqual(f.inspected, []);
    }
    f.down();
    f.card.parentElement = null;
    t.mock.timers.tick(480);
    f.card.parentElement = f.host;
    f.down();
    f.disable();
    t.mock.timers.tick(480);
    assert.deepEqual(f.inspected, []);
});

test('Shift+Enter inspects without selecting; unshifted keyboard activation is unchanged', t => {
    const f = fixture(t);
    const ordinary = f.event({ key: 'Enter' });
    f.host.emit('keydown', ordinary);
    assert.deepEqual(f.inspected, []);
    assert.equal(ordinary.prevented, undefined);
    const shortcut = f.event({ key: 'Enter', shiftKey: true });
    f.host.emit('keydown', shortcut);
    assert.deepEqual(f.inspected, ['own']);
    assert.equal(shortcut.prevented, true);
});
