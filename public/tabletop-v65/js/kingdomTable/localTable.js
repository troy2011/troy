// Local TROY tabletop has no connected transport or account; shared renderer never receives a room view.
export const kind = 'troy';
export const online = { get view() { return null; }, paused: false, busy: false };
export const send = () => {};
export const sendAction = () => {};
export const returnToLobby = () => {};
export const waitForCpuPresentation = () => {};

// TROY practice settles chips locally rather than through the Sites pool.
export function finishPracticeLastDealer(match, result) {
    const winner = result?.winner;
    if (!Number.isInteger(winner) || match.over || !result.repeat ||
        match.roundIndex !== match.rounds - 1 || !match.chips.every((chips, seat) => seat === winner || match.chips[winner] > chips)) return;
    match.over = true;
    match.repeats -= 1;
    result.repeat = false;
    result.lastDealerTopOut = true;
}
