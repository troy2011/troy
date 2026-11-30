// Offline practice has no account rating. Start with the same mix as a new
// rated player (1000); keep these strategy inputs separate from Elo/results.
const ENTRY_LINEUPS = { 3: [880, 1040], 4: [870, 960, 1060] };
export function makePracticeLineup(seats, random = Math.random) {
    if (!Object.hasOwn(ENTRY_LINEUPS, seats)) throw new RangeError('Expected three or four seats');
    const lineup = [...ENTRY_LINEUPS[seats]];
    for (let i = lineup.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [lineup[i], lineup[j]] = [lineup[j], lineup[i]];
    }
    return lineup;
}
