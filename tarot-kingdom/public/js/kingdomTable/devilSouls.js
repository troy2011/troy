// Presentation only: paths are created solely from actual devilHanTransfer events.
export const DEVIL_SOUL_MS = 1200;
const svgNS = 'http://www.w3.org/2000/svg';
const chestArt = '<svg viewBox="0 0 100 78" focusable="false"><path d="M9 30Q16 12 33 9L73 7Q86 9 92 24L88 45 12 49Z" fill="#280c1a" stroke="#ca8262" stroke-width="3"/><path d="m17 28 61-7 12 15-77 8Z" fill="#763154" stroke="#eaa2a4" stroke-width="2"/><path class="kt-devil-chest-mouth" d="m17 34 64-6 5 9-72 7Z" fill="#f7c4e1"/><path d="m12 42 77-7-5 27-64 9Z" fill="#3e1d29" stroke="#d38a64" stroke-width="3"/><path d="m27 41 5 27m35-31-2 28" stroke="#a15a49" stroke-width="6"/><path d="m43 40 15-2-1 12q-6 7-13 1Z" fill="#f5b379"/><path d="m50 43 1 6" stroke="#44202b" stroke-width="2" stroke-linecap="round"/></svg>';
const soulArt = '<svg viewBox="0 0 56 72" focusable="false"><path d="M30 3C10 1 5 15 10 29c4 10 15 13 12 26-2 8-10 12-10 14 25-2 25-23 32-33C57 18 48 6 30 3Z" class="kt-devil-soul-body"/><path d="M21 17c-6-1-8 6-4 9 4 3 10-1 8-6-1-2-2-3-4-3Zm15 1c5-2 9 3 7 7-2 5-10 4-11-1-1-2 1-5 4-6Zm-10 13 5 1-2 4Z" fill="#54203e"/></svg>';
const boxCenter = b => b?.width > 0 && b?.height > 0 ? {x:b.left+b.width/2,y:b.top+b.height/2} : null;
export function devilSoulRoute(from, to, index = 0) {
    const origin = boxCenter(from);
    if (!origin || !Number.isFinite(to?.x) || !Number.isFinite(to?.y)) return null;
    const x = to.x - origin.x, y = to.y - origin.y;
    const bend = Math.min(45, 20 + Math.abs(x)*.15);
    const bias = (index%2===0 ? -1 : 1)*bend;
    return {origin, x, y, lurchX:x*.31+bias*.64, lurchY:y*.31-22, delay:index*65};
}

export function showDevilSouls({layer, target, losses, later, fallback, moving}) {
    if (!layer || !losses.length) return;
    const routes = losses.map(({portrait,pill},i) => devilSoulRoute(portrait,target,i) || devilSoulRoute(pill,target,i));
    if (!moving || !routes.some(Boolean)) {
        for (const {pill,portrait} of losses) if (boxCenter(pill) || boxCenter(portrait)) fallback(boxCenter(pill) ? pill : portrait);
        return;
    }
    const doc = layer.ownerDocument;
    const append = (cls, p, art) => {
        const node = doc.createElement('div');
        node.className = cls;
        node.setAttribute('aria-hidden','true');
        node.style.left = p.x+'px'; node.style.top = p.y+'px';
        node.innerHTML = art; // static integral SVG artwork, no player content
        layer.append(node);
        return node;
    };
    const chest = append('kt-devil-soul-chest',target,chestArt);
    const ribbon = doc.createElementNS(svgNS,'svg');
    ribbon.setAttribute('class','kt-devil-soul-trail');
    ribbon.setAttribute('aria-hidden','true');
    layer.append(ribbon);
    losses.forEach(({pill,portrait},index) => {
        const route = routes[index];
        if (!route) return;
        const mark = boxCenter(pill) || boxCenter(portrait);
        const label = append('kt-devil-soul-loss',mark,'−1Đ');
        const soul = append('kt-devil-soul-wisp',route.origin,soulArt);
        for (const name of ['x','y','lurchX','lurchY','delay']){
            soul.style.setProperty('--kt-soul-'+name,route[name]+(name==='delay'?'ms':'px'));
        }
        label.style.animationDelay = route.delay+'ms';
        const path=doc.createElementNS(svgNS,'path');
        const {origin,x,lurchX,lurchY}=route;
        path.setAttribute('d', 'M '+origin.x+' '+(origin.y-10)+' Q '+(origin.x+lurchX)+' '+(origin.y+lurchY-14)+' '+(origin.x+lurchX)+' '+(origin.y+lurchY)+' T '+(target.x+Math.sign(x)*2)+' '+target.y);
        path.style.animationDelay = (route.delay+140)+'ms';
        ribbon.append(path);
        later(DEVIL_SOUL_MS,()=>{label.remove();soul.remove();});
    });
    later(DEVIL_SOUL_MS,()=>{ribbon.remove();chest.remove();});
}
