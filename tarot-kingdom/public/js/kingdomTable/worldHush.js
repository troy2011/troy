// A wave of desaturation, timed to the falling tail of the World wind cue.
// Pure presentation: no field/timer changes, and no effect on input.
export function showWorldHush({layer,point,moving}) {
    if (!layer || !point || !Element.prototype.animate
        || !(CSS.supports('backdrop-filter','grayscale(1)') || CSS.supports('-webkit-backdrop-filter','grayscale(1)'))) return;
    const box = layer.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = Math.max(0,Math.min(box.width,point.x-box.left));
    const y = Math.max(0,Math.min(box.height,point.y-box.top));
    const radius = Math.ceil(Math.hypot(Math.max(x,box.width-x),Math.max(y,box.height-y)))+1;
    const mask = r => 'circle('+r+'px at '+x+'px '+y+'px)';
    const veil = document.createElement('div');
    veil.className = 'kt-world-hush';
    veil.setAttribute('aria-hidden','true');
    layer.append(veil);
    const end = mask(radius);
    const frames = moving ? [
        {clipPath:mask(0),opacity:0,offset:0,easing:'cubic-bezier(.42,0,.58,1)'},
        {clipPath:end,opacity:1,offset:.39},
        {clipPath:end,opacity:1,offset:.56},
        {clipPath:end,opacity:0,offset:1},
    ] : [
        {clipPath:end,opacity:0,offset:0},
        {clipPath:end,opacity:.7,offset:.28},
        {clipPath:end,opacity:.7,offset:.46},
        {clipPath:end,opacity:0,offset:1},
    ];
    const effect = veil.animate(frames,{id:'kt-world-hush',duration:moving ? 1420 : 820,fill:'both'});
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const stop = () => effect.cancel();
    if (moving) motion.addEventListener('change',stop,{once:true});
    const retire = () => { motion.removeEventListener('change',stop); veil.remove(); };
    effect.finished.then(retire,retire);
}
