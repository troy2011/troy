export const TURN_MS = 60_000;

const cardChoicePhases = new Set(['trash', 'retrieve', 'give', 'deathSwap', 'exchange', 'ferry']);

export function raidCardChoice(room) {
  return room.raid?.voyageClockVersion === 2 && cardChoicePhases.has(room.match?.round.phase);
}
