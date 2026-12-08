import {shipFlagLayout} from './shipFlagLayout.js?v=1-christmas-prizes-v1';

export const DOCK_CONTACT_MS = 2840;
export const DOCK_TOTAL_MS = 4350;

export function humanDockWinner(order, members, self, forfeited = false) {
    if (forfeited || !order[0] || order[0].chips <= (order[1]?.chips ?? -Infinity)) return null;
    const seat = order[0].seat;
    return (members ? members[seat]?.cpu === false : seat === self) ? seat : null;
}

const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => {x=clamp(x);return x*x*(3-2*x);};
const div = className => Object.assign(document.createElement('div'),{className});

function loadShip(ship) {
    const img = new Image();
    img.src = ship.image;
    if (img.complete && img.naturalWidth) return Promise.resolve(img);
    return new Promise(resolve=>{
        const settle=loaded=>{clearTimeout(timer); img.onload=img.onerror=null; resolve(loaded);};
        const timer=setTimeout(()=>settle(null),450);
        img.onload=()=>settle(img.naturalWidth?img:null);
        img.onerror=()=>settle(null);
    });
}

// Presentation only. The caller owns score settlement, toss, audio and the normal result dialog.
export function playFinalDock({ ship, flag, table, name, heading, shipCaption, onStart, onContact, stillCurrent, done }) {
    let root, raf=0, completed=false, shown=false;
    const finish=(notify=true)=>{
        if(completed)return;
        completed=true;
        cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange',visibility);
        root?.remove();
        table.style.removeProperty('--dock-tremor');
        table.classList.remove('kt-final-dock-shaking');
        if(notify)done(shown);
    };
    const visibility=()=>{if(document.hidden)finish();};
    document.addEventListener('visibilitychange',visibility);
    void loadShip(ship).then(art=>{
        if(completed)return;
        const layer=document.querySelector('.kt-fx'), bounds=table.getBoundingClientRect();
        if(!art||!stillCurrent()||document.hidden||!layer||bounds.width<160){finish();return;}
        const w=Math.min(bounds.width*.98,innerWidth*.96,760,innerHeight*.46*art.naturalWidth/art.naturalHeight);
        const h=w*art.naturalHeight/art.naturalWidth;
        const cx=bounds.x+bounds.width/2;
        const y=Math.min(innerHeight*.72, bounds.bottom+36);
        const startX=-w-(cx-w/2);
        root=div('kt-final-dock');
        root.dataset.ship=ship.id;
        root.setAttribute('aria-hidden','true');
        const sea=div('kt-final-dock-sea'); sea.style.top=(y-34)+'px';
        const water=div('kt-final-dock-water'); water.style.top=y+'px';
        const deck=div('kt-final-dock-vessel');
        Object.assign(deck.style,{left:(cx-w/2)+'px',top:(y-h)+'px',width:w+'px',height:h+'px'});
        art.alt='';art.draggable=false;deck.append(art);
        const mast=flag&&shipFlagLayout(ship.id,{width:w,height:h+60,renderedWidth:w,renderedHeight:h,peak:1,fixed:true});
        if(mast) {
            const pole=div('kt-final-dock-mast');
            const bw=Math.min(126,w*.24),bh=bw/2, x=mast.hoistX, tip=mast.hoistY-60;
            Object.assign(pole.style,{left:x+'px',top:(tip-bh*.72)+'px',height:(bh*.75+5)+'px'});
            const cloth=new Image();cloth.alt='';cloth.src=flag.image;cloth.className='kt-final-dock-flag';
            Object.assign(cloth.style,{left:(x-bw*.963)+'px',top:(tip-bh*.94)+'px',width:bw+'px',height:bh+'px'});
            deck.append(pole,cloth);
        }
        const title=div('kt-final-dock-title');title.textContent='VICTORY';title.lang='en';
        title.style.top=Math.max(29,y-h-108)+'px';
        const plate=div('kt-final-dock-plaque');
        plate.style.setProperty('--dock-plaque-anchor',(y+40)+'px');
        const tag=div('kt-final-dock-label');tag.textContent=heading;
        const captain=document.createElement('strong');captain.className='kt-final-dock-name';captain.textContent=name;
        const caption=div('kt-final-dock-ship-name');caption.textContent=shipCaption;
        plate.append(tag,captain,caption);
        root.append(sea,deck,water,title,plate);
        layer.append(root);
        table.classList.add('kt-final-dock-shaking');
        const began=performance.now();
        let contact=false;
        const animate=now=>{
            if(completed)return;
            if(!stillCurrent()||document.hidden||!root.isConnected){finish();return;}
            const t=now-began, u=t-DOCK_CONTACT_MS;
            const elapsed=Math.max(0,t);
            const progress=clamp((t-130)/(DOCK_CONTACT_MS-130));
            const sway=t<DOCK_CONTACT_MS
                ? Math.sin(t/188)*Math.min(6,h*.017)*smooth(t/300)*smooth((DOCK_CONTACT_MS-t)/600)
                : Math.sin(Math.max(0,u-130)/382)*Math.min(4,h*.012)*smooth((u-130)/370);
            const x=startX*Math.pow(1-progress,1.65);
            deck.style.transform=`translate3d(${x}px,${sway}px,0)`;
            if(!contact && u>=0) {
                contact=true; shown=true;
                root.classList.add('has-landed');
                splash(water,cx,w);
                onContact();
            }
            // The small floor tremor starts with the ship, not halfway through the arrival.
            const buildup=.46*smooth(elapsed/460)+.54*smooth((elapsed-380)/(DOCK_CONTACT_MS-380));
            const max=clamp(innerWidth/720);
            const dx=(u<0 ? 1.25*buildup*Math.sin(u*.0478) : 8.5*Math.exp(-u/120)*Math.sin(u*.073))*max;
            const dy=(u<0 ? .55*buildup*Math.sin(u*.0514) : 5.7*Math.exp(-u/120)*Math.cos(u*.070))*max;
            table.style.setProperty('--dock-tremor',`${dx}px ${dy}px`);
            if(t>=DOCK_TOTAL_MS){finish();return;}
            raf=requestAnimationFrame(animate);
        };
        onStart();
        raf=requestAnimationFrame(animate);
    }).catch(()=>finish());
    return ()=>finish(false);
}

function splash(water,cx,w) {
    for(let i=0;i<60;i++){
        const j=i%30, side=i<30?-1:1, seed=((i*29)%43)/43;
        const item=div('kt-final-dock-drop');
        const spread=(.25+seed*.21)*w;
        item.style.left=(cx+side*spread)+'px';
        item.style.width=(1.5+(i%4)*.9)+'px';
        item.style.height=(1+(i%3)*.8)+'px';
        water.append(item);
        const dx=side*(26+seed*62), dy=-(10+(j%9)*5);
        item.animate([
            {transform:'translate(0,0)',opacity:0},
            {transform:`translate(${dx*.38}px,${dy}px)`,opacity:.76,offset:.32},
            {transform:`translate(${dx}px,${16+seed*25}px)`,opacity:0},
        ],{duration:470+(i%9)*45,delay:(i%11)*11,easing:'ease-out',fill:'both'});
    }
}
