// Visual witnesses only: a snapshot creates the final, still marker. A live card
// reveal may play its cue without delaying the next move or changing game state.
const active = new WeakMap();
// The arrow is drawn by the positions alone; every silhouette faces left.
const formation = [
  [11,50],
  [24,34], [24,66],
  [37,17], [37,83],
  [40,50], [64,50], [87,50],
];

export function createRaidSchool() {
  const school = document.createElement('span');
  school.className = 'kt-raid-fish-school';
  school.setAttribute('aria-hidden', 'true');
  for (const [x,y] of formation) {
    const spot = document.createElement('span');
    spot.className = 'kt-raid-fish-spot';
    spot.style.left = x + '%';
    spot.style.top = y + '%';
    const fish = document.createElement('i');
    fish.className = 'kt-raid-school-fish';
    spot.append(fish);
    school.append(spot);
  }
  return school;
}

export function playRaidFishCue(node, kind) {
  if (!node || node.dataset.theme !== 'raid' ||
      !['back', 'lock'].includes(kind) || node.dataset.kind !== kind) return;
  const prior = active.get(node);
  prior?.forEach(animation => animation.cancel());
  active.delete(node);
  if (document.hidden || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const isLock = kind === 'lock';
  const fishes = node.querySelectorAll(isLock ? 'img' : '.kt-raid-school-fish');
  const runs = [];
  fishes.forEach((fish, i) => {
    if (typeof fish.animate !== 'function') return;
    const frames = isLock ? [
      {transform:'translate(12%,98%) rotate(-25deg) scale(.85)', opacity:0, offset:0},
      {transform:'translate(9%,14%) rotate(12deg)', opacity:1, offset:.16},
      {transform:'translate(2%,-75%) rotate(3deg)', offset:.43},
      {transform:'translate(0,-32%) rotate(-8deg)', offset:.66},
      {transform:'translate(0,5%) rotate(-3deg)', offset:.84},
      {transform:'none', opacity:1, offset:1},
    ] : [
      {transform:'translateX(calc(100vw + 24px))',offset:0},
      {transform:'translateX(0)',offset:1},
    ];
    runs.push(fish.animate(frames, {
      duration:isLock ? 610 : 740,
      delay:i * (isLock ? 72 : 25),
      easing:isLock ? 'linear' : 'cubic-bezier(.28,.6,.34,1)',
      fill:'backwards',
    }));
  });
  if (runs.length) {
    active.set(node, runs);
    Promise.allSettled(runs.map(animation => animation.finished)).then(() => {
      if (active.get(node) === runs) active.delete(node);
    });
  }
}
