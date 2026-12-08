// Presentation only: reconstruct real lock transitions without changing rules or online messages.
export function releasedSuitLocks(history, from) {
    const released = new Set();
    let locked = false;
    for (let i = 0; i < history.length; i++) {
        const event = history[i];
        if (event.type === 'lock') { locked = !!event.suit; continue; }
        if (event.type === 'start' || event.type === 'deal') { locked = false; continue; }
        if (!locked) continue;
        if (event.type === 'play' && event.kind === 'call') {
            // A winning CALL settles immediately and skips the normal reset.
            let next = i + 1;
            while (['han','broadsideHan','fiveCardFinishHan'].includes(history[next]?.type)) next++;
            if (history[next]?.type === 'win' && history[next].by === event.by) continue;
        } else if (event.type !== 'clear' && event.type !== 'reset') continue;
        locked = false;
        if (i >= from) released.add(event);
    }
    return released;
}

export function specialRoleFoley(event) {
    if (event.type === 'broadsideHan') return event.add === 6 ? 'double-broadside' : event.add === 3 ? 'broadside' : null;
    if (event.type === 'fiveCardFinishHan') return 'full-sail';
    if (event.type === 'win' && (event.openingWin === 'odd' || event.openingWin === 'even')) return 'piece-of-eight';
    return null;
}
