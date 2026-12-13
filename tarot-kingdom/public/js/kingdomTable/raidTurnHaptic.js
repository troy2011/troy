import { deathSwapCanChoose, mustAutoPass, options } from './rules.js?v=180-fool-after-number';

function canAct(view, round) {
    const viewer = view.members?.[0];
    if (!round || view.status !== 'playing' || viewer?.cpu !== false || viewer.departed ||
        view.raid.departed || view.raid.outcome || view.raid.clockExpired || view.forfeited) return false;
    if (round.phase === 'deathSwap') return deathSwapCanChoose(round, 0);
    if (round.turn !== 0 || round.phase === 'over') return false;
    return round.phase !== 'play' || (!mustAutoPass(round) && !options(round, 0).mustCede);
}

export function createRaidTurnHaptic() {
    let previous;
    return function observe(view, silent = false) {
        if (!view?.raid) { previous = undefined; return false; }
        const round = view.match?.round;
        const current = {
            room: view.code, played: view.match?.played, phase: round?.phase,
            events: round?.events.length ?? 0, own: canAct(view, round)
        };
        const before = previous;
        previous = current;
        if (silent || !current.own) return false;
        if (before?.room !== current.room) return view.raidStarted === true;
        if (!before.own || before.played !== current.played) return true;
        // A legal cut can hand the lead straight back to the same seat in one response.
        // A draw or an optional card-selection step continues the current turn.
        return current.phase === 'play' && round.events.slice(before.events).some(event =>
            event.by === 0 && ['play', 'pass', 'cede'].includes(event.type));
    };
}

export function pulseRaidTurn(device, visibility) {
    if (visibility !== 'visible' || typeof device?.vibrate !== 'function' ||
        device.userActivation?.hasBeenActive === false) return;
    try { device.vibrate(35); } catch { /* Some embedded browsers disallow vibration. */ }
}
