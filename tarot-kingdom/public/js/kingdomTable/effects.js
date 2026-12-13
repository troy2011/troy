import {cutinPortrait,ROLE_CUTIN_MS} from './roleCinematic.js?v=role-cutin-v1-cutin-chime-v1';
// Tarot Kingdom, table version: presentation on top of the table — card flights, stamps, chip showers.
// Presentation only: nothing here reads or changes the round, the chips or the deck.
// Everything is drawn in one fixed layer from screen boxes, so a re-render of the table never cuts an effect short.
// Movement uses transform and opacity only, for slow phones.

const layer = document.createElement('div');
layer.className = 'kt-fx';
layer.setAttribute('aria-hidden', 'true');
document.body.append(layer);

const timers = new Set();
const pendingSweeps = new Set();
const pendingPresentations = new Set();
let quiet = false;
let generation = 0;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

// Fast mode turns presentation off entirely; reduced motion keeps the words but drops the movement.
export function setQuiet(value) { quiet = !!value; }
export const active = () => !quiet;
export const moving = () => !quiet && !reducedMotion();

export function later(ms, run) {
    if (ms <= 0) { run(); return; }
    const id = setTimeout(() => { timers.delete(id); run(); }, ms);
    timers.add(id);
}

// Keep affected events in order even when one online response contains both a clear and a next play.
export function after(ms, ready, run) {
    const version = generation;
    later(ms, () => {
        if (!ready) { run(); return; }
        ready.then(() => { if (generation === version) run(); });
    });
}

// The hand is already fully visible. Hold only its presentation, not round state.
export function roleCutin(face, done, onGlint) {
    if(!moving()) { done(); return; }
    const overlay=document.createElement('div');
    overlay.className='kt-role-cutin';
    if(face?.src){
        const portrait=cutinPortrait(face);
        overlay.append(portrait);
        portrait.firstElementChild.addEventListener('error',()=>portrait.remove(),{once:true});
    }
    layer.append(overlay);
    // The eye glint peaks at 38% of the cut-in, not when cards reach the table.
    if (face?.src && onGlint) later(Math.round(ROLE_CUTIN_MS*.38), () => {
        if (!document.hidden && overlay.isConnected && overlay.querySelector('.kt-role-cutin-art')) onGlint();
    });
    later(ROLE_CUTIN_MS,()=>{overlay.remove(); done();});
}

// A new match or a seat change: drop everything still in the air.
export function cancelAll() {
    generation++;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    layer.replaceChildren();
    for (const finish of pendingSweeps) finish();
    for (const finish of pendingPresentations) finish();
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const centre = (rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

// Measure the four corners, not the axis-aligned box of a perspective card.
export function fieldCardPose(node) {
    if (!node) return null;
    const box = node.getBoundingClientRect();
    const width = node.offsetWidth, height = node.offsetHeight;
    if (!width || !height) return box;
    const style = getComputedStyle(node);
    const probes = [[false,false],[true,false],[true,true],[false,true]].map(([right,bottom])=>{
        const point = document.createElement('span');
        point.setAttribute('aria-hidden','true');
        Object.assign(point.style, {position:'absolute', pointerEvents:'none', width:'0', height:'0',
            left:right ? `calc(100% + ${style.borderRightWidth})` : '-' + style.borderLeftWidth,
            top:bottom ? `calc(100% + ${style.borderBottomWidth})` : '-' + style.borderTopWidth});
        return point;
    });
    node.append(...probes);
    const x0 = box.left + (box.width-width)/2, y0 = box.top + (box.height-height)/2;
    const [p,q,r,s] = probes.map(probe=>{const v=probe.getBoundingClientRect();return [v.left-x0,v.top-y0];});
    probes.forEach(probe=>probe.remove());
    const dx1=q[0]-r[0], dx2=s[0]-r[0], dx3=p[0]-q[0]+r[0]-s[0];
    const dy1=q[1]-r[1], dy2=s[1]-r[1], dy3=p[1]-q[1]+r[1]-s[1];
    const den=dx1*dy2-dx2*dy1;
    if (Math.abs(den)<1e-6) return box;
    const g=(dx3*dy2-dx2*dy3)/den, h=(dx1*dy3-dx3*dy1)/den;
    const matrix=[(q[0]-p[0]+g*q[0])/width,(q[1]-p[1]+g*q[1])/width,0,g/width,
        (s[0]-p[0]+h*s[0])/height,(s[1]-p[1]+h*s[1])/height,0,h/height,0,0,1,0,p[0],p[1],0,1];
    return {left:box.left,top:box.top,right:box.right,bottom:box.bottom,width:box.width,height:box.height,
        pose:{left:x0,top:y0,width,height,matrix:'matrix3d('+matrix.join(',')+')'}};
}

const poseTransform = rect => rect.pose?.matrix || '';
function cardTransform(rect,x,y,scale=1,spin=0) {
    const c=rect.pose && {x:rect.pose.width/2,y:rect.pose.height/2};
    const shift=c ? ` translate(${c.x}px, ${c.y}px)` : '';
    const unshift=c ? ` translate(${-c.x}px, ${-c.y}px)` : '';
    const zoom=`scale(${scale})`;
    return `translate(${x}px, ${y}px)${shift} ${zoom} rotate(${spin}deg)${unshift}`;
}
function sourceTransform(from,to,dx,dy,scale,spin) {
    if (from.pose && to.pose)
        return `translate(${from.pose.left-to.pose.left}px,${from.pose.top-to.pose.top}px) ${from.pose.matrix} scale(${from.pose.width/to.pose.width},${from.pose.height/to.pose.height})`;
    return cardTransform(to,dx,dy,scale,spin);
}
function fieldPlace(node, rect) {
    if (rect.pose) {
        node.style.transformOrigin='0 0';
        node.style.transform=poseTransform(rect);
    }
    return place(node,rect.pose || rect);
}

function place(node, rect) {
    node.style.left = `${rect.left}px`;
    node.style.top = `${rect.top}px`;
    if (rect.width !== undefined) node.style.width = `${rect.width}px`;
    if (rect.height !== undefined) node.style.height = `${rect.height}px`;
    layer.append(node);
    return node;
}

function settle(animation, node) {
    return animation.finished.catch(() => {}).then(() => node.remove());
}

// A centred box of the given size around a point, for the effects that are not tied to an element.
export function boxAt(point, width, height) {
    return { left: point.x - width / 2, top: point.y - height / 2, width, height };
}

// Moves a card face or back from one screen box to another along a short arc.
// With `keep`, the card stays where it landed until `sweep` or `cancelAll` takes it away.
export function fly(node, from, to, { duration = 300, delay = 0, keep = false, spin = 0, readable = false, landingBack = null, landingNode = null, sourceBack = null, emerge = false } = {}) {
    if (!moving() || !from || !to) return Promise.resolve(node);
    if (readable && (landingBack || sourceBack || emerge)) return flyThroughCardZones(node,{landingBack,landingNode,sourceBack,emerge,from,to,duration,delay});
    node.classList.add('kt-fx-card');
    if (readable) {
        // A steady, full-size face: show both endpoints instead of shrinking into a pile.
        node.classList.add('kt-readable-card-flight');
        const w = Math.round(Math.max(44, Math.min(57, innerWidth * .14))), h = Math.round(w * 1.5);
        const visible = box => {
            const {x,y} = centre(box);
            return boxAt({x:Math.max(w/2+4,Math.min(innerWidth-w/2-4,x)),
                y:Math.max(h/2+4,Math.min(innerHeight-h/2-4,y))},w,h);
        };
        from = visible(from); to = visible(to);
    }
    fieldPlace(node, to);
    const a = centre(from);
    const b = centre(to);
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const width = to.pose?.width || to.width;
    const scale = from.width && width ? from.width / width : 1;
    const lift = Math.min(70, 18 + Math.hypot(dx, dy) * 0.14);
    const animation = node.animate(readable ? [
        { transform: `translate(${dx}px,${dy}px)`, opacity:1, offset:0 },
        { transform: `translate(${dx}px,${dy}px)`, opacity:1, offset:.16, easing:'cubic-bezier(.35,0,.22,1)' },
        { transform:'translate(0,0)', opacity:1, offset:.76 },
        { transform:'translate(0,0)', opacity:1, offset:.93 },
        { transform:'translate(0,0)', opacity:0, offset:1 }
    ] : [
        { transform: sourceTransform(from,to,dx,dy,scale,spin), opacity: delay ? 0 : 0.7 },
        { transform: cardTransform(to,dx/2,dy/2-lift,((scale+1)/2)*1.1,spin/2), opacity: 1, offset: 0.55 },
        { transform: poseTransform(to) || 'none', opacity: 1 }
    ], { duration, delay, easing: readable ? 'linear' : 'cubic-bezier(.25,.8,.3,1)', fill: 'backwards' });
    return animation.finished.catch(() => {}).then(() => {
        if (!keep) node.remove();
        return node;
    });
}

// Keep the face readable between the smaller exit and entry poses.
function flyThroughCardZones(face,{landingBack,landingNode,sourceBack,emerge,from,to,duration,delay}) {
    const w=Math.round(Math.max(44,Math.min(57,innerWidth*.14))), h=Math.round(w*1.5);
    const clamp=({x,y})=>({x:Math.max(w/2+4,Math.min(innerWidth-w/2-4,x)),
        y:Math.max(h/2+4,Math.min(innerHeight-h/2-4,y))});
    const source=centre(from), end=landingBack?centre(to):clamp(centre(to));
    const start=clamp(source), length=Math.hypot(source.x-end.x,source.y-end.y);
    const n=Math.min(42,length*.24)/Math.max(1,length);
    const ahead=clamp({x:source.x+(end.x-source.x)*n,y:source.y+(end.y-source.y)*n});
    const near=clamp({x:end.x+(source.x-end.x)*n,y:end.y+(source.y-end.y)*n});
    const midway=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    const scale=width=>Math.max(.24,Math.min(.7,width/w));
    const a=scale(from.width), b=scale(landingNode?.offsetWidth||to.width);
    const turn=Number.parseFloat(landingNode?.style.getPropertyValue('--kt-fan-angle'))||0;
    const pose=(p,x=1,y=1,angle=0)=>`translate(${p.x-end.x}px,${p.y-end.y}px) rotate(${angle}deg) scale(${x},${y})`;
    const point=(transform,opacity,offset,easing)=>({transform,opacity,offset,easing});
    const ease='cubic-bezier(.3,0,.25,1)';
    const open=pose(midway(source,ahead),.045,(1+a)/2);
    const close=pose(midway(near,end),.045,(1+b)/2,turn/2);
    const landed=pose(end,b,b,turn);
    const timing={duration,delay,fill:'backwards'};
    for (const card of [face,sourceBack,landingBack].filter(Boolean)) {
        card.classList.add('kt-fx-card','kt-readable-card-flight');
        card.setAttribute('aria-hidden','true');
        fieldPlace(card,boxAt(end,w,h));
    }
    const beginning=sourceBack?[
        point(open,0,0),point(open,0,.139),point(open,1,.14),
        point(pose(ahead),1,.24),point(pose(ahead),1,.32,ease)
    ]:emerge?[
        point(pose(source,a,a),1,0),point(pose(ahead),1,.23),point(pose(ahead),1,.32,ease)
    ]:[point(pose(start),1,0),point(pose(start),1,.14,ease)];
    const tail=landingBack?[
        point(pose(near),1,.64),point(pose(near),1,.72),point(close,1,.81),
        point(close,0,.811),point(close,0,1)
    ]:[point(pose(end),1,.76),point(pose(end),1,.93),point(pose(end),0,1)];
    const flights=[settle(face.animate([...beginning,...tail],timing),face)];
    if(sourceBack){
        sourceBack.classList.add('kt-flight-source-back');
        flights.push(settle(sourceBack.animate([
            point(pose(source,a,a),1,0),point(open,1,.14),point(open,0,.141),point(open,0,1)
        ],timing),sourceBack));
    }
    if(landingBack){
        landingBack.classList.add('kt-flight-landing-back');
        flights.push(settle(landingBack.animate([
            point(close,0,0),point(close,0,.809),point(close,1,.81),
            point(landed,1,.95),point(landed,1,.975),point(landed,0,1)
        ],timing),landingBack));
    }
    const reveal=landingNode?.animate([{opacity:0,offset:0},{opacity:0,offset:.95},{opacity:1,offset:1}],timing);
    return Promise.all(flights).then(()=>{reveal?.cancel();return face;});
}

const SWEEP_MS = 420;
const SWEEP_STAGGER_MS = 35;
const RETRIEVE_SWEEP_MS = 260;
export const sweepDuration = (count, quick = false) => moving() && count > 0 ? (quick ? RETRIEVE_SWEEP_MS : SWEEP_MS + (count - 1) * SWEEP_STAGGER_MS) : 0;

// The CPU waits for the final outgoing card, not for adjoining sounds, chips, or banners.
export function queueSweep(items, at, ready = null, quick = false) {
    if (!sweepDuration(items.length, quick)) return null;
    // Keep previously visible cards on the table while the new play lands.
    // Transient plays are mounted by their own flight, not by this hold.
    const held = [];
    for (const {node,rect,pending} of items) if (!pending && !node.isConnected) {
        node.classList.add('kt-fx-card');
        held.push(fieldPlace(node,rect));
    }
    layer.prepend(...held);
    return new Promise(resolve => {
        const finish = () => {
            pendingSweeps.delete(finish);
            resolve();
        };
        pendingSweeps.add(finish);
        after(at, ready, () => sweep(items, quick).then(finish));
    });
}

// The field is cleared: the cards slide off the table like a wave carrying them away.
function sweep(items, quick) {
    if (!moving()) return Promise.resolve();
    return Promise.all(items.map(({ node, rect }, index) => {
        node.classList.add('kt-fx-card');
        if (!node.isConnected) fieldPlace(node, rect);
        const pose = poseTransform(rect);
        node.dataset.fieldSweep = 'true';
        const animation = node.animate([
            { transform: pose || 'none', opacity: 1 },
            { transform: `translate(${-rect.width * 0.4}px, -8px) rotate(-6deg) ${pose}`, opacity: 1, offset: 0.25 },
            { transform: `translate(${-window.innerWidth * 0.75}px, 18px) rotate(-24deg) ${pose}`, opacity: 0 }
        ], { duration: quick ? RETRIEVE_SWEEP_MS : SWEEP_MS, delay: quick ? 0 : index * SWEEP_STAGGER_MS, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'both' });
        return settle(animation, node);
    }));
}

// A card lands: a ring spreads over the felt and a few sparks fly. `strong` for roles and the World.
export function impact(rect, { strong = false } = {}) {
    if (!moving() || !rect) return;
    const point = centre(rect);
    const size = Math.max(60, rect.width * 1.2);
    const ring = place(el('span', strong ? 'kt-fx-ring is-strong' : 'kt-fx-ring'), boxAt(point, size, size));
    settle(ring.animate([
        { transform: 'scale(.35)', opacity: 0.95 },
        { transform: `scale(${strong ? 2.6 : 1.7})`, opacity: 0 }
    ], { duration: strong ? 560 : 400, easing: 'cubic-bezier(.2,.7,.3,1)' }), ring);
    const sparks = strong ? 14 : 7;
    for (let i = 0; i < sparks; i += 1) {
        const angle = (i / sparks) * Math.PI * 2 + Math.random() * 0.5;
        const distance = (strong ? 70 : 40) + Math.random() * 30;
        const spark = place(el('span', 'kt-fx-spark'), boxAt(point, 6, 6));
        settle(spark.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) scale(0.2)`, opacity: 0 }
        ], { duration: 420 + Math.random() * 160, easing: 'cubic-bezier(.1,.7,.3,1)' }), spark);
    }
}

export function shake(target, strength = 6) {
    if (!target || !moving()) return;
    const s = strength;
    target.animate([
        { transform: 'none' },
        { transform: `translate(${-s}px, ${s * 0.4}px)` },
        { transform: `translate(${s * 0.8}px, ${-s * 0.5}px)` },
        { transform: `translate(${-s * 0.5}px, ${s * 0.3}px)` },
        { transform: `translate(${s * 0.3}px, 0)` },
        { transform: 'none' }
    ], { duration: 340, easing: 'ease-out' });
}

export function flash(kind = 'gold') {
    if (!moving()) return;
    const veil = place(el('span', `kt-fx-flash is-${kind}`), { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
    settle(veil.animate([{ opacity: 0 }, { opacity: 0.75, offset: 0.2 }, { opacity: 0 }], { duration: 360, easing: 'ease-out' }), veil);
}

// A word stamped on the table: "8カット", "上がり" and so on. Returns how long it stays.
export function stamp(text, point, kind = 'gold', { compact = false, ruleCue = false, onDone, big = false, title = false } = {}) {
    const node = place(el('span', `kt-fx-stamp is-${kind}${compact ? ' is-win' : ''}${big ? ' is-big is-win' : ''}`, text), { left: point.x, top: point.y });
    if(title){node.classList.add('kt-effect-title');node.lang='en';}
    if (big && /^[A-Za-z]+！$/.test(text)) {
        node.lang = 'en';
        const punctuation = el('span', 'kt-fx-display-bang', '！');
        node.replaceChildren(text.slice(0, -1), punctuation);
    }
    // Keep the whole word on screen when it belongs to a seat at the edge.
    const half = node.offsetWidth / 2 + 8;
    node.style.left = `${Math.min(Math.max(point.x, half), window.innerWidth - half)}px`;
    const duration = ruleCue ? (moving() ? 380 : 180) : big ? 1100 : compact ? 950 : 760;
    const frames = ruleCue ? [
        { transform: 'translate(-50%, -50%)', opacity: 0.5 },
        { transform: 'translate(-50%, -50%)', opacity: 1, offset: 0.12 },
        { transform: 'translate(-50%, -50%)', opacity: 1, offset: 0.83 },
        { transform: 'translate(-50%, -50%)', opacity: 0 }
    ] : moving() && !compact
        ? [
            { transform: 'translate(-50%, -50%) scale(2.4) rotate(-8deg)', opacity: 0 },
            { transform: 'translate(-50%, -50%) scale(.92) rotate(-4deg)', opacity: 1, offset: 0.2 },
            { transform: 'translate(-50%, -50%) scale(1) rotate(-4deg)', opacity: 1, offset: 0.3 },
            { transform: 'translate(-50%, -50%) scale(1) rotate(-4deg)', opacity: 1, offset: 0.8 },
            { transform: 'translate(-50%, -80%) scale(1) rotate(-4deg)', opacity: 0 }
        ]
        : [
            { transform: 'translate(-50%, -50%)', opacity: 1 },
            { transform: 'translate(-50%, -50%)', opacity: 1, offset: 0.85 },
            { transform: 'translate(-50%, -50%)', opacity: 0 }
        ];
    settle(node.animate(frames, { duration, easing: 'ease-out', fill: 'both' }), node).then(()=>onDone?.());
    return duration;
}

// Kept above the card faces, separate from the floating Đ and the ship's role title.
export function specialRoleCaption(text, field, table, onShow) {
    const width=Math.min(420, table.width - 10, innerWidth - 16);
    if (width < 100) return Promise.resolve();
    const x=Math.max(width/2 + 8, Math.min(innerWidth - width/2 - 8, field.left + field.width/2));
    const node=place(el('strong','kt-special-role-title kt-effect-title',text),
        {left:x, top:Math.max(28, field.top - 2), width});
    node.lang='en';
    onShow?.();
    const motion=moving(), duration=motion?800:700;
    const base='translate(-50%, -100%)';
    const keyframes=motion?[
        {opacity:0, transform:base+' translateY(6px)'},
        {opacity:1, transform:base, offset:0.15},
        {opacity:1, transform:base, offset:0.82},
        {opacity:0, transform:base+' translateY(-3px)'},
    ]:[{opacity:1, transform:base},{opacity:1, transform:base}];
    return settle(node.animate(keyframes,{duration,easing:'ease-out',fill:'both'}),node);
}

// A band across the table for a five-card role. `tier` 'legend' adds light rays behind the name.
function fitBannerTitle(label, band, textNode) {
    if(!label.isConnected) return;
    label.style.fontSize = '';
    const range = document.createRange();
    range.selectNode(textNode);
    const width = range.getBoundingClientRect().width;
    // Keep side room for the slide and the lettering's glow.
    const available = band.clientWidth * .90 - 12;
    if(width > available && available > 0){
        const base = parseFloat(getComputedStyle(label).fontSize);
        label.style.fontSize = Math.floor(base * available / width * 10) / 10 + 'px';
    }
}
export function banner(text, rect, tier = 'normal', sub = '', {title = false} = {}) {
    const band = place(el('div', `kt-fx-banner is-${tier}`), { left: rect.left, top: centre(rect).y - 38, width: rect.width, height: 76 });
    if (tier === 'legend') band.append(el('span', 'kt-fx-rays'));
    const label = el('strong', 'kt-fx-banner-text', text);
    if(title){label.classList.add('kt-effect-title');label.lang='en';}
    if (sub) label.append(el('small', '', sub));
    band.append(label);
    if(title){
        const textNode = label.firstChild;
        fitBannerTitle(label,band,textNode);
        const font = getComputedStyle(label).fontFamily;
        if(document.fonts && !document.fonts.check('700 30px ' + font,text)){
            void document.fonts.load('700 30px ' + font,text)
                .then(()=>fitBannerTitle(label,band,textNode)).catch(()=>{});
        }
    }
    const duration = tier === 'legend' ? 1300 : 950;
    if (!moving()) {
        settle(band.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration, fill: 'both' }), band);
        return duration;
    }
    band.animate([
        { transform: 'scaleY(0)' },
        { transform: 'scaleY(1)', offset: 0.14 },
        { transform: 'scaleY(1)', offset: 0.86 },
        { transform: 'scaleY(0)' }
    ], { duration, easing: 'ease-in-out', fill: 'both' });
    settle(label.animate([
        { transform: 'translateX(70%) skewX(-12deg)', opacity: 0 },
        { transform: 'translateX(0) skewX(-12deg)', opacity: 1, offset: 0.2 },
        { transform: 'translateX(0) skewX(0)', opacity: 1, offset: 0.3 },
        { transform: 'translateX(-4%) skewX(0)', opacity: 1, offset: 0.82 },
        { transform: 'translateX(-70%) skewX(12deg)', opacity: 0 }
    ], { duration, easing: 'ease-in-out', fill: 'both' }), band);
    return duration;
}

// A speech bubble over a seat: "パス", "親を渡す".
export function bubble(text, rect, { treatment } = {}) {
    const pass = treatment === 'pass';
    const node = place(el('span', pass ? 'kt-fx-bubble is-pass' : 'kt-fx-bubble', text), { left: centre(rect).x, top: rect.top });
    if (pass) node.lang = 'en';
    const rise = moving() ? -14 : 0;
    settle(node.animate([
        { transform: 'translate(-50%, -60%) scale(.6)', opacity: 0 },
        { transform: 'translate(-50%, -100%) scale(1)', opacity: 1, offset: 0.15 },
        { transform: 'translate(-50%, -100%)', opacity: 1, offset: 0.75 },
        { transform: `translate(-50%, calc(-100% + ${rise}px))`, opacity: 0 }
    ], { duration: 900, easing: 'ease-out', fill: 'both' }), node);
}

// The han a role earned flies to the seat that holds it, and the seat's han pill jumps.
export function orb(text, from, target, tier = 'gold', {title = false} = {}) {
    const start = centre(from);
    const node = place(el('span', `kt-fx-orb is-${tier}`, text), { left: start.x, top: start.y });
    if(title){node.classList.add('kt-effect-title');node.lang='en';}
    const to = target?.getBoundingClientRect();
    if (!to || !moving()) {
        settle(node.animate([{ transform: 'translate(-50%, -50%)', opacity: 1 }, { transform: 'translate(-50%, -50%)', opacity: 0 }], { duration: 700, fill: 'both' }), node);
        return 700;
    }
    const end = centre(to);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    settle(node.animate([
        { transform: 'translate(-50%, -50%) scale(.4)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(1.3)', opacity: 1, offset: 0.18 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.3 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.5 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.45)`, opacity: 0.9 }
    ], { duration: 900, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' }), node);
    later(880, () => pop(target));
    return 1000;
}

export function pop(node) {
    if (!node?.isConnected || !moving()) return;
    node.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
}

// Coins arc from one box to another. Returns when the last coin lands.
export function coins(from, to, count, delay = 0) {
    if (!moving() || count <= 0) return 0;
    const a = centre(from);
    const b = centre(to);
    for (let i = 0; i < count; i += 1) {
        const coin = place(el('span', 'kt-fx-coin'), boxAt({ x: a.x + (Math.random() - 0.5) * from.width * 0.5, y: a.y }, 16, 16));
        const dx = b.x - a.x + (Math.random() - 0.5) * 18;
        const dy = b.y - a.y + (Math.random() - 0.5) * 10;
        const lift = 50 + Math.random() * 40;
        settle(coin.animate([
            { transform: 'translate(0, 0) scale(.6)', opacity: 0 },
            { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - lift}px) scale(1.15)`, opacity: 1, offset: 0.45 },
            { transform: `translate(${dx}px, ${dy}px) scale(.8)`, opacity: 1, offset: 0.92 },
            { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0 }
        ], { duration: 560, delay: delay + i * 55, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }), coin);
    }
    return delay + (count - 1) * 55 + 560;
}

// Counts a number up or down on screen; the final text is always the exact value.
export function countUp(node, from, to, duration = 700, format = (value) => String(value)) {
    if (!node) return;
    if (!moving() || from === to) { node.textContent = format(to); return; }
    const start = performance.now();
    const tick = (now) => {
        if (!node.isConnected) return;
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - progress) ** 3;
        node.textContent = format(Math.round(from + (to - from) * eased));
        if (progress < 1) requestAnimationFrame(tick);
    };
    node.textContent = format(from);
    requestAnimationFrame(tick);
}

// Hand cards come off the deck one after another. The animation ends on each card's own fan position.
export function deal(nodes, from) {
    if (!moving() || !from || !nodes.length) return {ms:0,ready:null};
    const start = centre(from);
    const duration=300, lead=120, stride=22;
    const jobs=nodes.map((node, index) => {
        const rect = node.getBoundingClientRect();
        const end = centre(rect);
        const resting = getComputedStyle(node).transform;
        return node.animate([
            { transform: `translate(${start.x - end.x}px, ${start.y - end.y}px) scale(.45) rotate(-30deg)`, opacity: 0 },
            { transform: resting === 'none' ? 'none' : resting, opacity: 1 }
        ], { id:'kt-opening-hand-deal', duration, delay: lead + index * stride, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }).finished.catch(()=>{});
    });
    return {ms:lead+(nodes.length-1)*stride+duration,ready:untilPresentationReady(done=>Promise.all(jobs).then(done))};
}

// A light passes over the hand: your turn.
export function sweepLight(rect) {
    if (!moving()) return;
    const node = place(el('span', 'kt-fx-light'), rect);
    settle(node.animate([
        { transform: 'translateX(-60%)', opacity: 0 },
        { transform: 'translateX(-10%)', opacity: 1, offset: 0.4 },
        { transform: 'translateX(60%)', opacity: 0 }
    ], { duration: 700, easing: 'ease-in-out' }), node);
}

// Gold and coloured paper falls over the whole screen when you win the match.
export function confetti(count = 54) {
    if (!moving()) return;
    const colours = ['#ffe08a', '#efc66d', '#e86b4f', '#62c3b4', '#fff6dc', '#b86fd4'];
    for (let i = 0; i < count; i += 1) {
        const piece = place(el('span', 'kt-fx-confetti'), { left: Math.random() * window.innerWidth, top: -20, width: 7 + Math.random() * 5, height: 10 + Math.random() * 8 });
        piece.style.background = colours[i % colours.length];
        const drift = (Math.random() - 0.5) * 160;
        const turn = (Math.random() - 0.5) * 900;
        settle(piece.animate([
            { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
            { transform: `translate(${drift}px, ${window.innerHeight + 40}px) rotate(${turn}deg)`, opacity: 0.9 }
        ], { duration: 1500 + Math.random() * 1300, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'backwards' }), piece);
    }
}

export function slam(node, from, to, { duration = 380, delay = 0, keep = false, spin = 0, endSpin = 0, thrown = false, peak = 1.6, rise = 46 } = {}) {
    if (!moving() || !from || !to) return Promise.resolve(node);
    node.classList.add('kt-fx-card');
    fieldPlace(node, to);
    const a = centre(from);
    const b = centre(to);
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const width = to.pose?.width || to.width;
    const scale = from.width && width ? from.width / width : 1;
    const finish = poseTransform(to) || cardTransform(to,0,0,1,endSpin);
    const skid = 10 / Math.max(10, Math.hypot(dx, dy));
    const frames = thrown
        ? [
            { transform: sourceTransform(from,to,dx,dy,scale,spin), opacity: delay ? 0 : 0.6, easing: 'cubic-bezier(.3,.6,.5,1)' },
            { transform: cardTransform(to,dx*.35,dy*.35-rise*.6,peak*.82,spin*.4), opacity: 1, offset: 0.55, easing: 'cubic-bezier(.6,0,.9,.5)' },
            { transform: poseTransform(to) ? `translate(${-dx*skid}px,${-dy*skid}px) ${finish}` : cardTransform(to,-dx*skid,-dy*skid,1.03,endSpin+(spin>0?8:-8)), opacity: 1, offset: 0.84, easing: 'ease-out' },
            { transform: finish, opacity: 1 }
        ]
        : [
            { transform: sourceTransform(from,to,dx,dy,scale,spin), opacity: delay ? 0 : 0.85, easing: 'cubic-bezier(.2,.7,.4,1)' },
            { transform: cardTransform(to,dx*.22,dy*.22-rise,peak,endSpin-12), opacity: 1, offset: 0.64, easing: 'cubic-bezier(.8,0,1,.6)' },
            { transform: finish, opacity: 1 }
        ];
    const animation = node.animate(frames, { duration, delay, fill: 'both' });
    return animation.finished.catch(() => {}).then(() => {
        if (!keep) node.remove();
        return node;
    });
}

export function streak(rect, colour = '#ffe9a8') {
    if (!moving() || !rect) return;
    const node = place(el('span', 'kt-fx-streak'), { left: rect.left - 20, top: rect.top - 8, width: rect.width + 40, height: rect.height + 16 });
    node.style.background = `linear-gradient(100deg, transparent 20%, ${colour} 45%, #fff 50%, ${colour} 55%, transparent 80%)`;
    settle(node.animate([
        { transform: 'translateX(-100%) skewX(-14deg)', opacity: 0 },
        { transform: 'translateX(-30%) skewX(-14deg)', opacity: 0.85, offset: 0.3 },
        { transform: 'translateX(100%) skewX(-14deg)', opacity: 0 }
    ], { duration: 420, easing: 'cubic-bezier(.4,0,.6,1)' }), node);
}

export function burst(point, count, colours, distance = 150) {
    if (!moving() || !point) return;
    for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
        const reach = distance * (0.45 + Math.random() * 0.7);
        const size = 5 + Math.random() * 7;
        const shard = place(el('span', 'kt-fx-shard'), boxAt(point, size, size * 1.6));
        shard.style.background = colours[i % colours.length];
        settle(shard.animate([
            { transform: 'translate(0, 0) rotate(0deg) scale(1.2)', opacity: 1 },
            { transform: `translate(${Math.cos(angle) * reach * 0.8}px, ${Math.sin(angle) * reach * 0.8 - 20}px) rotate(${(Math.random() - 0.5) * 500}deg) scale(1)`, opacity: 1, offset: 0.6 },
            { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach + 40}px) rotate(${(Math.random() - 0.5) * 900}deg) scale(.3)`, opacity: 0 }
        ], { duration: 620 + Math.random() * 380, easing: 'cubic-bezier(.1,.7,.4,1)' }), shard);
    }
}

export function take(node, from, to, { liftAt = 0, hold = 400, duration = 220, endSpin = 0, keep = false } = {}) {
    if (!moving() || !from || !to) return Promise.resolve(node);
    node.classList.add('kt-fx-card', 'is-taken');
    fieldPlace(node, to);
    const a = centre(from);
    const b = centre(to);
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const total = hold + duration;
    const slide = hold / total;
    const up = Math.max(0.02, Math.min(slide - 0.02, (liftAt + 150) / total));
    const start = Math.max(0.01, Math.min(up - 0.01, liftAt / total));
    const animation = node.animate([
        { transform: sourceTransform(from,to,dx,dy,1,0), offset: 0 },
        { transform: sourceTransform(from,to,dx,dy,1,0), offset: start, easing: 'cubic-bezier(.2,.9,.3,1.3)' },
        { transform: cardTransform(to,dx,dy-20,1.24,-8), offset: up, easing: 'ease-in-out' },
        { transform: cardTransform(to,dx+4,dy-26,1.24,-5), offset: slide, easing: 'cubic-bezier(.7,0,.25,1)' },
        { transform: poseTransform(to) || cardTransform(to,0,0,1,endSpin) }
    ], { duration: total, fill: 'both' });
    return animation.finished.catch(() => {}).then(() => {
        if(!keep) node.remove();
        return node;
    });
}

export function roleFlash(colour) {
    if (!moving()) return;
    const node=place(el('span','kt-fx-flash is-role-tint'),{left:0,top:0,width:window.innerWidth,height:window.innerHeight});
    node.style.setProperty('--kt-role-tint',colour);
    settle(node.animate([{opacity:0},{opacity:.75,offset:.20},{opacity:0}],{duration:360,easing:'ease-out'}),node);
}

// A cancellable visual gate for the actual five-card landing and final cue, not for the decorative tail.
export function untilPresentationReady(start) {
    return new Promise(resolve=>{
        const finish=()=>{pendingPresentations.delete(finish);resolve();};
        pendingPresentations.add(finish);
        start(finish);
    });
}

// Role flights and short board-state cues use the same cancellable presentation gate.
export const untilRoleReady=untilPresentationReady;

// The original win impact/toss, isolated from v23 ordinary effects and CPU gates.
export function agariImpact(rect, { power = 1, colour = '#fff2c2' } = {}) {
    if (!moving() || !rect) return;
    const point = centre(rect);
    const strong = power >= 3;
    const hit = place(el('span', 'kt-fx-hit'), rect);
    settle(hit.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 110 + power * 40, easing: 'ease-out' }), hit);
    const size = Math.max(60, rect.width * 1.2);
    const ring = place(el('span', strong ? 'kt-fx-ring is-strong' : 'kt-fx-ring'), boxAt(point, size, size));
    settle(ring.animate([
        { transform: 'scale(.35)', opacity: 0.95 },
        { transform: `scale(${1.3 + power * 0.45})`, opacity: 0 }
    ], { duration: 340 + power * 70, easing: 'cubic-bezier(.2,.7,.3,1)' }), ring);
    const sparks = 3 + power * 4;
    for (let i = 0; i < sparks; i += 1) {
        const angle = (i / sparks) * Math.PI * 2 + Math.random() * 0.5;
        const distance = 26 + power * 16 + Math.random() * 30;
        const spark = place(el('span', 'kt-fx-spark'), boxAt(point, 6, 6));
        spark.style.background = colour;
        settle(spark.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) scale(0.2)`, opacity: 0 }
        ], { duration: 420 + Math.random() * 160, easing: 'cubic-bezier(.1,.7,.3,1)' }), spark);
    }
    // Dust rolls out low to both sides.
    const puffs = 2 + power * 2;
    for (let i = 0; i < puffs; i += 1) {
        const side = i % 2 ? 1 : -1;
        const puff = place(el('span', 'kt-fx-dust'), boxAt({ x: point.x + side * rect.width * 0.3, y: rect.top + rect.height * 0.8 }, 26, 26));
        const reach = side * (24 + power * 14 + Math.random() * 30);
        settle(puff.animate([
            { transform: 'translate(0, 0) scale(.4)', opacity: 0.7 },
            { transform: `translate(${reach}px, ${-6 - Math.random() * 16}px) scale(${1.3 + power * 0.3})`, opacity: 0 }
        ], { duration: 460 + Math.random() * 180, easing: 'cubic-bezier(.1,.6,.3,1)' }), puff);
    }
}

export function toss(items) {
    if (!moving() || !items.length) return 0;
    let longest = 0;
    items.forEach(({ node, rect }, index) => {
        node.inert=true;
        node.classList.add('kt-fx-card','kt-fx-agari-toss');
        place(node, rect);
        const side = (index % 2 ? 1 : -1) * (40 + Math.random() * 130);
        const up = 90 + Math.random() * 150;
        const turn = (Math.random() - 0.5) * 1100;
        const duration = 900 + Math.random() * 500;
        const delay = index * 14 + Math.random() * 40;
        // Already askew in the hand that throws them.
        const lean = (Math.random() - 0.5) * 50;
        settle(node.animate([
            { transform: `translate(0, 0) rotate(${lean}deg) scale(1)`, opacity: 1, easing: 'cubic-bezier(.2,.8,.4,1)' },
            { transform: `translate(${side * 0.6}px, ${-up}px) rotate(${turn * 0.5}deg) scale(1.25)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.5,0,.9,.6)' },
            { transform: `translate(${side * 1.3}px, ${window.innerHeight * 0.45}px) rotate(${turn}deg) scale(.9)`, opacity: 0 }
        ], { duration, delay, fill: 'both' }), node);
        longest = Math.max(longest, delay + duration);
    });
    return longest;
}


export const AGARI_SLAM_MS=620;
export const AGARI_PAUSE_MS=160;
export const AGARI_FLIGHT={thrown:false,peak:2.3,rise:120};
export function agariStrike(rect,table,app,mine,colour,tableOnly=false) {
    if(!rect||!moving())return;
    agariImpact(rect,{power:3,colour});
    shake(table,18);
    burst(centre(rect),tableOnly ? 14 : 30,['#d9a86a','#8a5a2c','#ffe08a','#fff6dc'],tableOnly ? 105 : 200);
    if (tableOnly) return;
    flash(mine?'white':'gold');
    shake(app,8);
    later(110,()=>agariImpact(rect,{power:3}));
}
