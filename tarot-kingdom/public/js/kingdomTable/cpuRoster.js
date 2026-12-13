// Stable character identities for rated solo battles, in ascending strength.
// The ordinary roster deliberately excludes the Kraken special encounter.
import { normalizeRating } from './rating.js';

export const CPU_ROSTER = Object.freeze([
  ['harbor-thug', 'チンピラ', 'Thug', 1000],
  ['goby-lookout', 'ハゼ番', 'Goby', 1020],
  ['hermit-crab-porter', 'ヤドカリ', 'Hermit', 1045],
  ['navy-apprentice', '海軍見習い', 'Cadet', 1065],
  ['rogue', 'カイ', 'Kai', 1085],
  ['princess', '王女', 'Princess', 1105],
  ['king', '王様', 'King', 1130],
  ['captain', 'ミナ', 'Mina', 1150],
  ['sailor', 'ロウ', 'Row', 1170],
  ['moray-smuggler', 'ウツボ', 'Moray', 1195],
  ['traitor-first-mate', '副船長', 'Rebel', 1215],
  ['reef-mermaid', '人魚船長', 'Siren', 1235],
  ['blackfang', '黒牙の船長', 'Fang', 1255],
  ['hammerhead-commodore', 'サメ船団長', 'Shark', 1280],
  ['admiral', '提督', 'Admiral', 1300],
  ['fishman-veteran', '魚人の老兵', 'Veteran', 1400],
  ['skeleton-zombie', '骸骨ゾンビ', 'Zombie', 1475],
].map(([id, name, nameEn, rating]) => Object.freeze({id, name, nameEn, rating})));

function shuffle(array, random) {
  for (let i = array.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

const byId = new Map(CPU_ROSTER.map(entry => [entry.id, entry]));
export function getCpuRosterEntry(id) { return byId.get(id) ?? null; }

// Fill seats once at room creation. Sample (without replacement) toward weaker,
// even and stronger opponents; for 3-seat tables use a random two of those targets.
// The hard window prevents novices drawing a veteran, even at a very unlucky roll.
export function selectCpuRoster(playerRating, seats, random = Math.random) {
  if (seats !== 3 && seats !== 4) throw new RangeError('Expected three or four seats');
  const center = Math.max(CPU_ROSTER[0].rating, Math.min(CPU_ROSTER.at(-1).rating, normalizeRating(playerRating)));
  const pool = CPU_ROSTER.filter(({rating}) => Math.abs(rating - center) <= 75);
  // Beyond the Admiral the points are deliberately farther apart. Top up only
  // from BELOW the window: four distinct candidates for three opponents, no
  // premature encounters with harder profiles, no change to the novice pool.
  if (center > 1300 && pool.length < 4) {
    pool.push(...CPU_ROSTER.filter(c => c.rating < center - 75).reverse().slice(0, 4 - pool.length));
  }
  const offsets = shuffle([-35, 0, 35], random);
  const selected = offsets.slice(0, seats - 1).map(offset => {
    const target = center + offset;
    const weights = pool.map(({rating}) => (center > 1300 ? 0.12 : 0.04) + Math.exp(-0.5 * ((rating - target) / 28) ** 2));
    let point = random() * weights.reduce((sum, weight) => sum + weight, 0);
    let i = 0;
    while (i < weights.length - 1 && point >= weights[i]) point -= weights[i++];
    return pool.splice(i, 1)[0];
  });
  // Separate draw priority from seating, especially near the ends of the roster.
  return shuffle(selected, random);
}
