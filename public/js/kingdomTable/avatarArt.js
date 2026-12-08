import { arcanaGrips } from './portraitGrips.js?v=wrist-v2';

export function avatarGripClip(points, {x = 0, y = 0, width = 1, height = 1, unit = '%'} = {}) {
    return 'polygon(' + points.map(([px, py]) => {
        const scale = unit === '%' ? 100 : 1;
        return (x + px * width) * scale + unit + ' ' + (y + py * height) * scale + unit;
    }).join(',') + ')';
}

const entries = [
    ['fool','愚者'],
    ['magician','魔術師'],
    ['high-priestess','女教皇'],
    ['empress','女帝'],
    ['emperor','皇帝'],
    ['hierophant','教皇'],
    ['lovers','恋人'],
    ['chariot','戦車'],
    ['strength','力'],
    ['hermit','隠者'],
    ['wheel-of-fortune','運命の輪'],
    ['justice','正義'],
    ['hanged-man','吊るされた男'],
    ['death','死神'],
    ['temperance','節制'],
    ['devil','悪魔'],
    ['tower','塔'],
    ['star','星'],
    ['moon','月'],
    ['sun','太陽'],
    ['judgement','審判'],
    ['world','世界'],
];

export const avatars = Object.freeze(entries.map(([slug, name], id) => {
    const folder = '/assets/tarot-kingdom-table/avatars-v1/' + String(id).padStart(2, '0') + '-' + slug;
    const tower = id === 16, star = id === 17;
    const still = folder + '/table-portrait.png?v=standing-v31';
    const portrait = tower ? folder + '/shipwreck-captain-portrait.png'
        : star ? '/assets/tarot-kingdom-table/roster-preview/17-original-upper.png?v=original-wet-v1'
        : id === 0 ? still
        : '/assets/tarot-kingdom-table/roster-preview/' + String(id).padStart(2,'0') + '.png?v=grips-v1';
    const pose = arcanaGrips[id];
    return Object.freeze({id, name, redrawn:true, ...pose, localX:pose.x, portrait,
        icon:tower ? folder + '/shipwreck-captain-icon.png' : folder + '/player-icon.png' + ([6,19].includes(id) ? '?v=face-icons-v36' : ''),
        ...(tower || star ? {victoryStill:tower ? portrait : still} : {}),
        victory:tower ? portrait : folder + '/victory.gif'});
}));
export const getAvatar = id => Number.isInteger(id) && id >= 0 && id < avatars.length ? avatars[id] : null;

export function avatarImage(src, className, alt = '', lazy = false) {
    const image = document.createElement('img');
    image.className = className;
    image.alt = alt;
    image.decoding = 'async';
    image.draggable = false;
    if (lazy) image.loading = 'lazy';
    image.src = src;
    return image;
}

// Right extent of the rotated fan; the grip is the origin and stays fixed when fitting.
export function opponentFanRightEdge(count, angle, angleStep, spacing) {
    const radians = Math.PI / 180;
    const fanAngle = angle * radians;
    const fanCos = Math.cos(fanAngle), fanSin = Math.sin(fanAngle);
    let extent = 0;
    for (let index = 0; index < count; index += 1) {
        const offset = index - (count - 1) / 2;
        const turn = fanAngle + offset * angleStep * radians;
        // A card is 1 wide × 1.5 tall, turning about its bottom center.
        const edge = offset * spacing * fanCos + Math.abs(Math.cos(turn)) / 2 +
            1.5 * Math.max(0, Math.sin(turn));
        extent = Math.max(extent, edge);
    }
    return extent;
}

export function fitOpponentFanWidth(width, available, count, angle, angleStep, spacing) {
    const extent = opponentFanRightEdge(count, angle, angleStep, spacing);
    return extent ? Math.min(width, Math.max(0, available) / extent) : width;
}

export function createLocalAvatar(back) {
    const seat = document.getElementById('ktAvatarSeat');
    const stage = seat.firstElementChild;
    let previous = null, previousCount = -1, previousRaid = false;
    return {
        paint(avatar, count, raid = false) {
            seat.hidden = !avatar;
            if (!avatar) { if (previous) stage.replaceChildren(); previous = null; return; }
            if (previous !== avatar || previousRaid !== raid) {
                previous = avatar;
                previousRaid = raid;
                previousCount = -1;
                stage.style.setProperty('--kt-avatar-x', (avatar.localX ?? avatar.x) * 100 + '%');
                stage.style.setProperty('--kt-avatar-y', avatar.y * 100 + '%');
                stage.style.setProperty('--kt-avatar-clip', avatarGripClip(avatar.gripMask));
                const fan = document.createElement('div');
                fan.className = avatar.registeredGrip ? 'kt-avatar-fan kt-avatar-fan-registered' : 'kt-avatar-fan';
                const portrait = avatarImage(avatar.portrait, 'kt-avatar-portrait');
                const fingers = avatarImage(avatar.portrait, 'kt-avatar-fingers');
                if (raid) {
                    portrait.decoding = fingers.decoding = 'sync';
                    portrait.decode().then(() => portrait.classList.add('is-raid-portrait-ready'), () => {});
                }
                stage.replaceChildren(portrait, fan, fingers);
            }
            if (previousCount === count) return;
            previousCount = count;
            stage.children[1].replaceChildren(...Array.from({length:count}, (_, index) => {
                const card = avatarImage(back, 'kt-avatar-back');
                const step = (index - (count - 1) / 2) * Math.min(1, 10 / count);
                card.style.setProperty('--kt-avatar-angle', (avatar.angle + step * avatar.fanStep) + 'deg');
                card.style.setProperty('--kt-avatar-offset', (step * (12 * avatar.spacingRatio)) + 'px');
                card.style.setProperty('--kt-avatar-back-scale', String(avatar.fanScale));
                return card;
            }));
        }
    };
}
