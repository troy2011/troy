// A rated solo start belongs to exactly one tier, based on the saved player rating.
export const KRAKEN_RATING = 1300;
export const CRIMSON_KRAKEN_RATING = 1500;
export const isCrimsonTier = rating => rating >= CRIMSON_KRAKEN_RATING;

function curveAt(rating) {
  if (rating <= 1350) return (490 + (rating - 1301) * 15) / 4900;
  // Keep early appearances and the guaranteed first encounter, but flatten
  // repeats in the upper brackets for both tiers (the Crimson tier is offset).
  return Math.min(30, 25 + (rating - 1350) / 20) / 100;
}

export function krakenRareChance(rating) {
  if (rating <= KRAKEN_RATING || isCrimsonTier(rating)) return 0;
  return curveAt(rating);
}
export function crimsonKrakenRareChance(rating) {
  if (!isCrimsonTier(rating)) return 0;
  // Keep normal's historical 1300 exception out of Crimson: 1500 itself rolls 10%.
  return curveAt(Math.max(1301, rating - (CRIMSON_KRAKEN_RATING - KRAKEN_RATING)));
}

function choose({rating,seen}, eligible, chance, random) {
  if (!Number.isSafeInteger(rating) || rating < 0) throw new RangeError('Expected a nonnegative integer rating');
  if (typeof seen !== 'boolean') throw new TypeError('Expected a boolean Kraken history');
  if (typeof random !== 'function') throw new TypeError('Expected a random source');
  if (!eligible) return null;
  if (!seen) return 'first';
  if (!chance) return null;
  const roll=random();
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new RangeError('Expected a random draw in [0, 1)');
  return roll < chance ? 'rare' : null;
}

export function chooseKrakenEncounter(profile, random = Math.random) {
  const {rating} = profile;
  return choose(profile,rating >= KRAKEN_RATING && !isCrimsonTier(rating),krakenRareChance(rating),random);
}

// "seen" must be read from this tier's own ledger, never the other tier's.
export function chooseRatedKrakenVariant(profile, random = Math.random) {
  const crimson=isCrimsonTier(profile.rating);
  const encounter = crimson ? choose(profile,true,crimsonKrakenRareChance(profile.rating),random)
    : chooseKrakenEncounter(profile,random);
  return encounter ? {encounter,crimson} : null;
}
