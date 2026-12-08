// A read-only annotation for five-card hand strength. Only this annotation
// moves: it never resizes, shifts or covers the cards or action controls.
import {ROLE_NAMES,listMoves,roleRank,roleStrength} from './rules.js?v=180-fool-after-number';

const namesEn={8:'Royal',6:'StrFlush',7:'5Card',5:'World',4:'4Card',3:'FullHouse',2:'Flush',1:'Straight'};
const namesJa={8:'ロイヤル',6:'ストフラ',7:'5カード',5:'ワールド',4:'4カード',3:'フルハウス',2:'フラッシュ',1:'ストレート'};
const nameFor=(rank,lang)=>(lang==='en'?namesEn:namesJa)[rank];
const order=ROLE_NAMES.slice(1).map((_,i)=>i+1)
    .sort((a,b)=>roleStrength({rank:b,tb:[]})-roleStrength({rank:a,tb:[]}));
const obstacles='#ktFieldCards .kt-card, .kt-seat-panel, .kt-opponent-hand img, .kt-field-owner, #ktFieldConditions, .kt-suit-guide, #ktMe, #ktGrave, #ktHand .kt-card, #ktSelection, .kt-message-wrap, #ktActions, #ktTurnOrder';
const overlap=(a,b,gap=0)=>a.x<b.right+gap && a.right+gap>b.x && a.y<b.bottom+gap && a.bottom+gap>b.y;
function visibleRects(root,selector) {
    return [...root.querySelectorAll(selector)].filter(node=>!node.closest('[hidden]'))
        .map(node=>node.getBoundingClientRect()).filter(box=>box.width>0 && box.height>0);
}

// A CALL's fourth hand card is not the fifth table card: that comes from
// the single previous play. Do not guess from the announced rank or count.
export function replyGuide(round,seat) {
    const field=round?.field, plays=field?.plays;
    if(round?.phase!=='play' || round.turn!==seat || field?.kind!=='role' || field.count!==5 || !field.role) return null;
    const top=plays?.at(-1);
    if(!top || (top.call ? top.cards.length!==4 || plays.at(-2)?.cards?.length!==1 : top.cards.length!==5)) return null;
    return {current:roleRank(field.role), playable:new Set(listMoves(round,seat)
        .filter(move=>move.type==='role').map(move=>roleRank(move.role)))};
}

export function createRoleLadder(ladder,felt,table,label) {
    const list=ladder.querySelector('ol');
    let language='', scheduled=0, rows=new Map();
    function configure(mode) {
        if(ladder.dataset.layout!==mode) ladder.dataset.layout=mode;
    }
    function place() {
        scheduled=0;
        if (ladder.hidden || table.hidden) return;
        const area=felt.getBoundingClientRect(), me=table.querySelector('#ktMe').getBoundingClientRect();
        const safe=visibleRects(table,obstacles);
        const seats=visibleRects(felt,'.kt-seat-panel');
        // Stay on the player's side. Prefer the lowest safe point above the
        // nameplate; do not jump up beside opponents on short displays.
        const hasGutter=getComputedStyle(table.querySelector('#ktLocalPlayer')).getPropertyValue('--kt-role-gutter').trim()!=='';
        const floor=hasGutter ? me.bottom : me.top-3, ceiling=Math.max(area.top+2,...seats.map(r=>r.bottom+2));
        const x=area.left+2;
        let best=null;
        for(const mode of ['regular','compact','tight']) {
            configure(mode);
            const {width,height}=ladder.getBoundingClientRect();
            if (!width || !height) continue;
            for(const edge of mode==='tight' ? [x,Math.max(1,area.left-7)] : [x]) {
              for(let y=Math.floor(floor-height); y>=ceiling; y-=1) {
                const trial={x:edge,y,right:edge+width,bottom:y+height};
                if(safe.some(node=>overlap(trial,node,1))) continue;
                if(!best || y+height>best.bottom+12) best={x:edge,y,mode,bottom:y+height};
                break;
              }
            }
            if(best && best.bottom>=floor-3) break;
        }
        if(!best) { ladder.style.visibility='hidden'; return; }
        configure(best.mode);
        ladder.style.left=(best.x-area.left)+'px';
        ladder.style.top=(best.y-area.top)+'px';
        ladder.style.visibility='';
    }
    function schedule() {
        if(!ladder.hidden && !scheduled) scheduled=requestAnimationFrame(place);
    }
    new ResizeObserver(schedule).observe(table);
    new ResizeObserver(schedule).observe(felt);
    window.addEventListener('resize',schedule,{passive:true});
    felt.addEventListener('load',schedule,true);
    document.fonts?.ready.then(schedule);
    return(guide,lang)=>{
        if(!guide) { ladder.hidden=true; return; }
        const {current,playable}=guide;
        if(language!==lang) {
            language=lang;
            ladder.dataset.language=lang;
            ladder.setAttribute('aria-label',lang==='en'?'Five-card hands, strongest first':'5枚役、強い順');
            rows=new Map(order.map(rank=>{
                const row=document.createElement('li'), full=label(ROLE_NAMES[rank],lang);
                row.dataset.rank=rank;
                row.setAttribute('aria-label',full);
                row.title=full;
                row.textContent=nameFor(rank,lang);
                return [rank,row];
            }));
            list.replaceChildren(...rows.values());
        }
        for(const [rank,row] of rows) {
            row.toggleAttribute('data-playable',playable.has(rank));
            row.toggleAttribute('data-unavailable',!playable.has(rank));
            const description = [rank===current ? (lang==='en'?'On table':'場の役') : '',
                playable.has(rank) ? (lang==='en'?'Playable':'手札から出せる') : ''].filter(Boolean).join(' · ');
            if(description)row.setAttribute('aria-description',description);
            else row.removeAttribute('aria-description');
            if(rank===current) row.setAttribute('aria-current','true');
            else row.removeAttribute('aria-current');
        }
        if(ladder.hidden)ladder.style.visibility='hidden';
        ladder.hidden=false;
        schedule();
    };
}
