// Presentation names only. Engine events and recorded role IDs stay unchanged.
const names = Object.freeze({
    justiceHan: 'PIRATE CODE',
    temperanceHan: 'CHRISTENING',
    tripletHan: 'THREE OF A KIND',
    fiveCardFinishHan: 'FULL SAIL',
    noQuarterWin: 'NO QUARTER',
    plunderAndBurn: 'PLUNDER & BURN',
});
export function specialRoleTitle(event) {
    if (event?.type === 'win') return ['odd','even'].includes(event.openingWin) ? 'PIECE OF EIGHT' : null;
    if (event?.type === 'broadsideHan') return event.add === 6 ? 'DOUBLE BROADSIDE' : 'BROADSIDE';
    return Object.hasOwn(names, event?.type) ? names[event.type] : null;
}
