import { CPU_RATING_ANCHORS, normalizeRating } from '../public/js/kingdomTable/rating.js';

// Only newly started solo rated rooms get the version tag. Never reclassify
// untagged active rooms, including old saves without a separate strategyRating.
export const SOLO_CPU_POLICY = 'solo-own-rating-v1';
const MIX = Object.freeze([0, .20, .35, .55, .85, 1.40, 3]); // level index at 1000, 1050, ... 1300
const BANDS = [[-60, -25], [-20, 20], [25, 60]];

// Continuous between the seven reference points; clamp difficulty, not the
// rating shown on screen or used by the existing settlement calculation.
export function soloCpuLevelIndex(rating) {
  const x = Math.min(6, Math.max(0, (normalizeRating(rating) - 1000) / 50));
  const lower = Math.floor(x), upper = Math.min(6, lower + 1);
  return MIX[lower] + (MIX[upper] - MIX[lower]) * (x - lower);
}

export function soloCpuRatings(playerRating, seats, random) {
  if (seats !== 3 && seats !== 4) throw new RangeError('Expected three or four seats');
  const center = normalizeRating(playerRating), bands = BANDS.slice();
  // A full uniform permutation randomises seats AND chooses distinct bands
  // without replacement. With two CPUs each of the three pairs is equiprobable.
  for (let i = bands.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [bands[i], bands[j]] = [bands[j], bands[i]];
  }
  return bands.slice(0, seats - 1).map(([min, max]) =>
    normalizeRating(center + min + Math.floor(random() * (max - min + 1))));
}

// The existing engine exposes four policies via its anchor IDs. Select one per
// decision; don't manufacture a hidden Elo score. Exact anchors need no draw.
export function cpuActionRating(room, member, random) {
  if (member.id) return member.rating;
  if (room.cpuPolicy !== SOLO_CPU_POLICY) return member.strategyRating ?? member.rating;
  const index = soloCpuLevelIndex(member.rating);
  const lower = Math.floor(index), fraction = index - lower;
  return CPU_RATING_ANCHORS[lower + Number(fraction > 0 && random() < fraction)];
}
