// The wave's visual start, foley and washed-fish reveal share one lead-in.
export function raidRushWaveDelayMs(reducedMotion) {
    return reducedMotion ? 400 : 1050;
}
