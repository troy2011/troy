// Only the public discards immediately preceding a clear belong to that reaping.
export function deathReapBatches(events) {
    const batches = new Map();
    for (let index = 0; index < events.length; index++) {
        const clear = events[index];
        if (clear.type !== 'clear') continue;
        const targets = [];
        const last = events[index - 1];
        const achievement = last?.type === 'feedTheFish' && last.by === clear.by;
        for (let at = index - (achievement ? 2 : 1); at >= 0; at--) {
            const event = events[at];
            if (event.type !== 'deathDecree' || event.by !== clear.by) break;
            targets.unshift(event);
        }
        if (targets.length) batches.set(clear, targets);
    }
    return batches;
}

export const DEATH_REAP_MS = 1610;
export const DEATH_REAP_STRIKE_MS = 625;
export const DEATH_REAP_GRAVE_MS = 1390;
const titleText = 'THE REAPING';

const singleOmens = Object.freeze({15:'devil',16:'tower',17:'star',18:'moon',19:'sun',20:'judgement'});
export function fieldOmen(top, kind='normal', trashBy=null) {
    if (!top || top.start || kind!=='normal' || !top.cards?.length) return null;
    const cards=top.cards;
    if(trashBy!=null && top.by===trashBy) {
        if(cards.some(card=>card.major&&card.num===12))return 'hanged';
        if(cards.some(card=>!card.major&&card.num===12))return 'knight';
    }
    if (cards.some(card => card.major && card.num === 13)) return 'death';
    return cards.length===1 && cards[0].major===true ? singleOmens[cards[0].num] ?? null : null;
}

export const judgementOmen = round => Boolean(round?.judgement && round.phase!=='over');

const center = box => ({x:box.left+box.width/2,y:box.top+box.height/2});
const place = (node, x, y, w, h) => Object.assign(node.style,
    {left:x+'px',top:y+'px',width:w+'px',height:h+'px'});

export function showDeathReap({layer, table, field, grave, cards, later, moving, sound}) {
    if (!layer || !table || !grave) return;
    const frame = document.createElement('div');
    frame.className = 'kt-death-reap';
    place(frame,table.left,table.top,table.width,table.height);
    const title = document.createElement('span');
    title.className = 'kt-death-reap-title';
    title.textContent=titleText;
    frame.style.setProperty('--kt-reap-field-y',(field?.width && field.height ? Math.min(69,Math.max(47,(center(field).y-table.top)/table.height*100)) : 57)+'%');
    frame.append(title);
    const nodes = [frame];
    if (moving) {
        frame.classList.add('is-moving');
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 800 260');
        svg.setAttribute('preserveAspectRatio','none');
        svg.setAttribute('class','kt-death-reap-trail');
        const arc = document.createElementNS(svg.namespaceURI,'path');
        arc.setAttribute('d','M 25,214 C 168,126 411,70 684,77 Q 762,79 790,104 C 704,65 475,106 265,170 Q 97,218 25,214 Z');
        svg.append(arc);
        frame.append(svg);
    }
    layer.append(frame);
    if (moving) {
        const target = center(grave);
        const width = Math.min(76,Math.max(54,table.width*.15));
        const visible = cards.filter(({from,face,back})=>from && face && back);
        const spacing = Math.min(width * .86, table.width * .21);
        const gather = field?.width && field.height ? center(field) : {x:table.left+table.width/2,y:table.top+table.height*.56};
        for (const [index,{from,face,back}] of visible.entries()) {
            const source = center(from);
            const node = document.createElement('div');
            node.className = 'kt-death-reap-card';
            place(node,source.x-width/2,source.y-width*.73,width,width*1.46);
            const gatherX = gather.x + (index-(visible.length-1)/2)*spacing;
            node.style.setProperty('--kt-reap-gx',(gatherX-source.x)+'px');
            node.style.setProperty('--kt-reap-gy',(gather.y-source.y)+'px');
            node.style.setProperty('--kt-reap-dx',(target.x-source.x)+'px');
            node.style.setProperty('--kt-reap-dy',(target.y-source.y)+'px');
            node.style.setProperty('--kt-reap-initial',String(Math.max(.46,Math.min(.88,from.width/width))));
            const inner = document.createElement('div');
            inner.className = 'kt-death-reap-flip';
            face.classList.add('kt-death-reap-face');
            back.classList.add('kt-death-reap-back');
            inner.append(back,face);
            node.append(inner);
            layer.append(node);
            nodes.push(node);
        }
        later(DEATH_REAP_STRIKE_MS,()=>{if(frame.isConnected)sound('slash');});
        later(DEATH_REAP_GRAVE_MS,()=>{if(frame.isConnected)sound('snap');});
    }
    later(moving ? DEATH_REAP_MS : 650,()=>nodes.forEach(node=>node.remove()));
}
