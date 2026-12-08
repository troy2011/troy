// The original Tower art is reused exclusively for the legendary opponents.
export const KRAKEN_ART = '/assets/tarot-kingdom-table/legend-kraken/16-kraken-three-arms-battle.png?v=legend-v1';
const ARM_ROOT = '/assets/tarot-kingdom-table/legend-kraken/';
const arm = (key, ja, en, column, x, y, angle, outline) => Object.freeze({
    portrait: ARM_ROOT + key + '-arm.png?v=1', ja, en,
    x: (x-column*380)/380, y: y/380, angle, fanStep: 5, fanScale: .93, spacingRatio: .095,
    gripMask: Object.freeze(outline.map(([x,y])=>Object.freeze([(x-column*380)/380,y/380]))),
});
// Fan angles are board-relative. The main hook descends, but holds its cards upright.
export const KRAKEN_ARMS = Object.freeze({
    left: arm('left','左腕','Left Arm',0,253,175,176,[
        [223,135],[241,131],[256,135],[267,142],[276,152],[281,162],[279,171],
        [274,178],[267,182],[257,183],[249,178],[245,171],[248,165],[252,160],
        [252,151],[247,145],[238,144],[230,148],[224,153],[218,148],
    ]),
    main: arm('main','主腕','Main Arm',1,637,146,0,[
        [619,93],[632,88],[647,88],[660,91],[675,100],[684,110],[690,123],
        [688,136],[681,147],[669,154],[657,157],[643,155],[634,152],[628,147],
        [626,140],[630,136],[636,135],[643,138],[653,138],[662,133],[667,125],
        [667,115],[662,107],[652,102],[642,101],[632,103],[624,107],
    ]),
    right: arm('right','右腕','Right Arm',2,858,177,184,[
        [830,154],[833,144],[844,133],[855,128],[870,127],[887,130],[903,138],
        [914,152],[913,163],[905,168],[896,164],[886,154],[877,148],[869,146],
        [860,150],[855,156],[855,165],[860,171],[860,177],[855,182],[847,183],
        [840,179],[834,173],[831,165],
    ]),
});
export function krakenArmForSeat(seat, seats) {
    if (seat === 1) return 'right';
    if (seat === 2) return seats === 4 ? 'main' : 'left';
    return seat === 3 && seats === 4 ? 'left' : null;
}
export function krakenDefeated(match, humanSeat = 0) {
    const chips = match?.chips;
    return !!(match?.kraken && match.over && chips?.length > 1 &&
        Number.isFinite(chips[humanSeat]) &&
        chips.every((amount, seat) => seat === humanSeat || (Number.isFinite(amount) && chips[humanSeat] > amount)));
}
