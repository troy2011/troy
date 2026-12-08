// One soft arrival, no focus changes, no timers that affect the game.
export function guideFirefly(mark, {side=false, delay=0, from=null}={}) {
    if (!mark?.animate || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return null;
    if (from) {
        const begin=from.getBoundingClientRect(), end=mark.getBoundingClientRect();
        if (begin.width && begin.height && end.width && end.height) {
            const dx=(begin.left+begin.width*.5)-(end.left+end.width*.5);
            const dy=(begin.top+begin.height*.54)-(end.top+end.height*.5);
            const translate=(x,y,scale)=>`translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale})`;
            return mark.animate([
                {opacity:0,transform:translate(dx,dy,.75)},
                {opacity:1,transform:translate(dx*.82+9,dy*.82-7,.96),offset:.2},
                {opacity:.97,transform:translate(dx*.3+15,dy*.33-12,1),offset:.52},
                {opacity:1,transform:translate(0,0,1),offset:.76},
                {opacity:0,transform:translate(0,0,.82)}
            ],{duration:1100,delay,easing:'ease-out'});
        }
    }
    return mark.animate([
        {opacity:0, transform:side?'translate(26px, 5px) scale(.8)':'translate(-2px, -14px) scale(.8)'},
        {opacity:.8, transform:side?'translate(11px, -3px) scale(.94)':'translate(1px, -8px) scale(.94)',offset:.3},
        {opacity:1, transform:'translate(0, 0) scale(1)',offset:.68},
        {opacity:0, transform:'translate(0, 0) scale(.82)'}
    ], {duration:1100,delay,easing:'ease-out'});
}


// A brighter guide exclusive to this cue. The small resting mark sits at the
// outer corner, away from the rank printed on the other side of the card.
export function lastCardGuide(layer, from, card, later, seat) {
    if (!layer || !card?.isConnected) return;
    const box = card.getBoundingClientRect(), origin = from?.getBoundingClientRect();
    if (!box.width || !box.height || !origin) return;
    layer.querySelector(`.kt-last-card-guide[data-seat="${seat}"]`)?.remove();
    const mark = document.createElement('span');
    mark.className = 'kt-guide-firefly kt-last-card-guide';
    mark.dataset.seat = String(seat);
    const x = Math.min(innerWidth - 15, Math.max(15, box.left + box.width * .76));
    const y = Math.min(innerHeight - 15, Math.max(15, box.top + 5));
    mark.style.left = x + 'px';
    mark.style.top = y + 'px';
    layer.append(mark);
    if (!mark.animate || !matchMedia('(prefers-reduced-motion: no-preference)').matches) {
        later(1500, () => mark.remove());
        return;
    }
    const dx = origin.left + origin.width * .5 - x;
    const dy = origin.top + origin.height * .54 - y;
    const tail = document.createElement('i');
    tail.className = 'kt-last-card-guide-tail';
    tail.style.setProperty('--kt-guide-heading', Math.atan2(-dy, -dx) + 'rad');
    mark.append(tail);
    const pose = (x, y, scale) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale})`;
    const arrival = 780, settled = 1270, duration = 2520;
    const frame = (at, opacity, transform) => ({offset: at / duration, opacity, transform});
    // Landing is the bottom of the circle; return to the same point after one lap.
    const circle = Array.from({length: 8}, (_, index) => {
        const lap = (index + 1) / 8;
        const angle = Math.PI / 2 + Math.PI * 2 * lap;
        return frame(arrival + (settled - arrival) * lap, .95,
            pose(10 * Math.cos(angle), 10 * Math.sin(angle) - 10, 1 - .12 * lap));
    });
    const anim = mark.animate([
        frame(0, .9, pose(dx, dy, .82)),
        frame(230, 1, pose(dx * .75 + 8, dy * .74 - 10, 1)),
        frame(525, 1, pose(dx * .28 + 10, dy * .30 - 12, 1)),
        frame(arrival, 1, pose(0, 0, 1)),
        ...circle,
        frame(2270, .92, pose(0, 0, .88)),
        frame(duration, 0, pose(0, 0, .78))
    ], {duration, easing: 'linear', fill: 'both'});
    later(arrival, () => mark.classList.add('is-arrived'));
    later(settled, () => mark.classList.add('is-settled'));
    anim.finished.then(() => mark.remove(), () => mark.remove());
}
