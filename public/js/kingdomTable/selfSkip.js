// Presentation mirrors the existing clockwise skip rule without changing round data.
// All successful normal plays reset passed seats before applying the printed 5s.
// Public online snapshots preserve the clockwise seat order when they rotate it.
const boundaries = new Set(['deal','start','clear','win','drawn','pass','draw','cede']);

// Return unique seats in the order they lose a turn. A triple/mixed five can wrap
// the table, including the original actor; a snapshot already rotates play.by.
export function skippedSeats(events, index, seats) {
    const skip = events[index];
    if (skip?.type !== 'skip' || !Number.isInteger(skip.count) || skip.count < 1
        || !Number.isInteger(seats) || seats < 2) return [];
    for (let i = index - 1; i >= 0; i--) {
        const event = events[i];
        if (event.type === 'play') {
            const {by, kind} = event;
            if (kind !== 'normal' || !Number.isInteger(by) || by < 0 || by >= seats) return [];
            return Array.from({length: Math.min(skip.count, seats)}, (_, k) => (by + k + 1) % seats);
        }
        if (boundaries.has(event.type)) break;
    }
    return [];
}

// Keep the pre-existing personal sound/large cue for opponents' skips only.
export function skipsViewer(events, index, seats, viewer) {
    const targets = skippedSeats(events,index,seats);
    if (!targets.includes(viewer)) return false;
    const actor = (targets[0] + seats - 1) % seats;
    return viewer !== actor;
}

// A skip is one missed turn, not a permanent PASS. Keep it readable while the
// next player thinks (including a paused coach); retire it with their action.
export function nextSkipStamps(previous, events, start, seats) {
    let targets = previous;
    for (let i = start; i < events.length; i++) {
        const event = events[i];
        if (event.type === 'skip') targets = skippedSeats(events, i, seats);
        else if (event.type === 'pass' && event.auto) targets = targets.filter(seat => seat !== event.by);
        else if (event.type === 'play' || boundaries.has(event.type)) targets = [];
    }
    return targets;
}

export function showSelfSkip(hand, notice, label, display, later) {
    const box = hand.getBoundingClientRect();
    const layer = document.querySelector('.kt-fx');
    if (!layer || !box.width || !box.height) return false;
    layer.querySelector('.kt-self-skip')?.remove();
    const cue = document.createElement('div');
    cue.className = 'kt-self-skip';
    cue.style.left = Math.max(104, Math.min(innerWidth - 104, box.left + box.width / 2)) + 'px';
    cue.style.top = Math.max(26, Math.min(innerHeight - 52, box.top + Math.min(22, box.height / 4))) + 'px';
    const badge = document.createElement('span');
    badge.className = 'kt-self-skip-seal';
    badge.textContent = display;
    cue.append(badge);
    layer.append(cue);
    notice.textContent = label;
    later(850, () => {
        cue.remove();
        if (!layer.querySelector('.kt-self-skip')) notice.textContent = '';
    });
    return true;
}
