const art = new URL('../../assets/tarot-kingdom-table/raid-jackpot-v1/',import.meta.url);
const raidArt = new URL('../../assets/tarot-kingdom-table/kraken-raid-v1/',import.meta.url);
const points = n => Number.isSafeInteger(n)&&n>=0 ? n : 0;

// Observed snapshots determine presentation only. No requests, timers or rewards
// are sent to the server. Never replay an already-running/settled JP on rejoin.
export function jackpotTransition(previous, frame) {
    const {code,number,raid} = frame;
    if(!code||!raid?.competitive||raid.departed||raid.clockExpired||raid.outcome||!Number.isInteger(number)||number<1) return null;
    const state=raid.jackpot?.state, same=previous?.code===code;
    const bonus=points(raid.roundAward?.bonus), winner=raid.roundAward?.winner;
    const jackpotRound=raid.jackpot?.round??4;
    const active=number===jackpotRound&&state==='active'&&!frame.over;
    const settled=number===jackpotRound&&state==='won'&&bonus>0&&Number.isInteger(winner)&&winner>=0;
    const open=active&&same&&previous.number===number-1&&frame.freshDeal;
    const claim=settled&&same&&previous.number===number&&previous.active;
    const total=active?points(raid.jackpot.points):settled?bonus:0;
    return {code,number,active,settled,open,claim,total,winner,
        delta:active&&same&&previous.active?Math.max(0,total-previous.total):0,
        near:active&&frame.near===true};
}

const fragments=[
    [-30,-16,-23,-31,210,3],[32,-16,24,-25,-235,3],[-12,5,-31,8,265,3],[15,6,30,11,-241,3],
    [-6,-5,-14,-35,340,2],[9,-4,17,-35,-274,2],[-2,0,-20,21,425,1],[5,-1,20,16,-371,1]
];
export function createRaidJackpotPresentation({table,scene,field,header,copy,moving,sound,onMusic}) {
    const node=(tag,cls,text)=>{
        const el=document.createElement(tag);el.className=cls;
        if(text!=null)el.textContent=text;return el;
    };
    const img=(name,base=art)=>{
        const picture=node('img','');picture.alt='';picture.src=new URL(name,base);return picture;
    };
    const mark=node('span','kt-jp-mark');mark.hidden=true;
    const label=node('span','kt-jp-mark-label'), compactCount=node('strong','kt-jp-compact-count');
    mark.append(label,compactCount);header.append(mark);
    const pot=node('div','kt-jp-pot');pot.hidden=true;
    const coin=img('compass-doubloon.webp',raidArt);coin.className='kt-jp-pot-coin';
    const caption=node('span','kt-jp-caption'), number=node('strong','kt-jp-number'), plus=node('span','kt-jp-plus');
    plus.setAttribute('aria-hidden','true');
    pot.append(coin,caption,number,plus);field.append(pot);
    const layer=node('div','kt-jp-layer');layer.setAttribute('aria-hidden','true');document.body.append(layer);
    const status=node('span','kt-jp-reader');status.setAttribute('role','status');table.append(status);
    let observed=null, pending=null, overlay=null, mode=null, timers=new Set(), countFrame=0;
    let prepared=false, closedArt, openArt, count=0;
    function preload() {
        if(prepared)return;prepared=true;
        closedArt=img('chest-closed.webp?v=captain-art-1');
        openArt=img('chest-open.webp?v=captain-art-1');
        for(const asset of [closedArt,openArt,img('chain-link.webp'),img('gold-sea.jpg')])asset.decode?.().catch(()=>{});
    }
    function later(action,ms){
        const id=setTimeout(()=>{timers.delete(id);action();},ms);timers.add(id);return id;
    }
    function stopCount(){if(countFrame)cancelAnimationFrame(countFrame);countFrame=0;}
    function clearOverlay(){
        for(const t of timers)clearTimeout(t);timers.clear();
        overlay?.remove();overlay=null;mode=null;
        delete table.dataset.jpBeat;onMusic();
    }
    function reset(){
        observed=pending=null;pot.hidden=mark.hidden=true;status.textContent='';plus.textContent='';
        delete scene.dataset.jpSea;delete table.dataset.jpNear;delete table.dataset.jpPhase;
        stopCount();clearOverlay();
    }
    function setCount(n){
        count=n;number.textContent=n.toLocaleString();compactCount.textContent='JP '+n.toLocaleString()+' pt';
    }
    function roll(from,to,paint,ms){
        stopCount();
        if(!moving()||document.hidden||from===to){paint(to);return;}
        const start=performance.now();
        const draw=at=>{
            const p=Math.min(1,(at-start)/ms);
            paint(Math.round(from+(to-from)*(1-(1-p)**3)));
            countFrame=p<1?requestAnimationFrame(draw):0;
        };
        countFrame=requestAnimationFrame(draw);
    }
    function layerCard(kind){
        clearOverlay();
        mode=kind;table.dataset.jpBeat=kind;
        overlay=node('div','kt-jp-cinematic');overlay.dataset.kind=kind;layer.append(overlay);
        return overlay;
    }
    function open(finalDealer) {
        preload();
        const full=moving()&&!document.hidden;
        if(document.hidden){scene.dataset.jpSea='gold';return;}
        const view=layerCard('opening');onMusic();
        const heading=node('div','kt-jp-title');heading.append(node('b','','JACKPOT'),
            node('span','',finalDealer?copy('オーラス　先に上がれば総取り','FINAL DEALER · WINNER TAKES THE POT'):copy('第4局　先に上がれば総取り','ROUND FOUR · WINNER TAKES THE POT')));
        if(!full){
            view.dataset.stage='title';view.append(heading);
            scene.dataset.jpSea='gold';later(clearOverlay,1000);return;
        }
        view.dataset.stage='locked';
        const chest=node('div','kt-jp-chest'), flare=node('div','kt-jp-flare');
        const compass=img('royal-compass.webp',raidArt);compass.className='kt-jp-compass';
        const closed=closedArt.cloneNode(), unlocked=openArt.cloneNode();
        closed.className='kt-jp-closed';unlocked.className='kt-jp-open';
        chest.append(closed,unlocked);
        view.append(compass,chest,flare,heading);
        later(()=>{
            view.dataset.stage='opened';
            scene.dataset.jpSea='gold';
            sound('open');
            for(const [x,y,dx,dy,turn,len] of fragments){
                const piece=node('span','kt-jp-chain');
                piece.style.left=(50+x)+'%';piece.style.top=(56+y)+'%';
                for(let i=0;i<len;i++){const link=img('chain-link.webp');link.style.setProperty('--link-spin',i%2?'38deg':'-12deg');piece.append(link);}
                chest.append(piece);
                piece.animate([
                    {transform:'translate(-50%,-50%) rotate(0deg)',opacity:1},
                    {transform:`translate(calc(-50% + ${dx*.62}vmin),calc(-50% + ${dy*.80}vmin)) rotate(${turn*.56}deg)`,offset:.56,opacity:1},
                    {transform:`translate(calc(-50% + ${dx}vmin),calc(-50% + ${dy*.95+18}vmin)) rotate(${turn}deg)`,opacity:0}
                ],{duration:760,easing:'cubic-bezier(.24,.5,.58,1)',fill:'forwards'});
            }
        },780);
        later(()=>{view.dataset.stage='title';},1440);
        later(clearOverlay,2700);
    }
    function prepareFinishing(isFreshWin){
        if(!pending||!isFreshWin||document.hidden)return;
        clearOverlay();
        mode='waiting';table.dataset.jpBeat=mode;onMusic();
    }
    function land({winner,name,target,strike}) {
        if(!pending||pending.winner!==winner)return;
        const {total}=pending;pending=null;
        if(document.hidden){clearOverlay();pot.hidden=true;return;}
        const full=moving();
        const view=layerCard('claim');onMusic();
        strike?.();
        const box=field.getBoundingClientRect(), bounds=view.getBoundingClientRect();
        view.style.setProperty('--jp-claim-x',(box.left+box.width/2-bounds.left)+'px');
        view.style.setProperty('--jp-claim-y',(box.top+box.height/2-bounds.top)+'px');
        const title=winner===0?copy('あなたが総取り！','You take the jackpot!'):
            copy(`${name}が総取り！`,`${name} takes the jackpot!`);
        const claim=node('div','kt-jp-title kt-jp-claim');
        const value=node('strong','',full?'+0':`+${total.toLocaleString()}`);
        claim.append(node('span','','JACKPOT'),node('b','',title),value,
            node('small','',copy('アバターポイント','AVATAR POINTS')));
        view.append(claim);
        // Only presentation pauses. The room and its controls have already accepted the result.
        const pause=full?230:0;
        later(()=>{
            const seat=target?.getBoundingClientRect();
            if(!full || !seat?.width || !seat.height)return;
            const large=pot.getBoundingClientRect(), origin=large.width?large:mark.getBoundingClientRect();
            const x=origin.left+origin.width/2-bounds.left, y=origin.top+origin.height/2-bounds.top;
            const dx=seat.left+seat.width/2-bounds.left-x, dy=seat.top+seat.height/2-bounds.top-y;
            sound('coin');
            for(let i=0;i<7;i++){
                const c=img('compass-doubloon.webp',raidArt);c.className='kt-jp-flight';
                c.style.left=x+'px';c.style.top=y+'px';c.style.width=(12+i%3*2)+'px';
                view.append(c);
                const bend=(i%3-1)*8;
                c.animate([
                    {transform:'translate(-50%,-50%) scale(.68)',opacity:0},
                    {transform:`translate(calc(-50% + ${dx*.38+bend}px),calc(-50% + ${dy*.36-13}px))`,opacity:1,offset:.38},
                    {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.50)`,opacity:1,offset:.94},
                    {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.43)`,opacity:0}
                ],{id:'kt-jp-to-winner',duration:300,delay:i*26,fill:'both',easing:'ease-in-out'});
            }
        },pause);
        later(()=>{
            view.dataset.stage='paid';pot.hidden=true;
            sound('coin');
            status.textContent=title+' +'+total.toLocaleString()+' '+copy('アバターポイント','avatar points');
            setCount(total);value.textContent='+'+total.toLocaleString();
        },full?pause+430:0);
        later(clearOverlay,full?1610:1050);
    }
    function sync(frame) {
        const next=jackpotTransition(observed,frame);
        if(!next){if(observed)reset();return;}
        if(observed&&next.code!==observed.code)reset();
        const before=observed;observed=next;
        if(next.number===3)preload();
        if(!next.active&&!next.settled){
            if(mode)clearOverlay();
            mark.hidden=pot.hidden=true;pending=null;
            delete scene.dataset.jpSea;delete table.dataset.jpPhase;delete table.dataset.jpNear;
            return;
        }
        label.textContent=copy('JP中','JACKPOT');
        caption.textContent=copy('JPの宝','JACKPOT POT');
        mark.hidden=false;
        table.dataset.jpPhase=next.active?'active':'settled';
        table.toggleAttribute('data-jp-near',next.near);
        if(!scene.dataset.jpSea)scene.dataset.jpSea=next.open?'primed':'gold';
        if(frame.raid.victory && next.active){
            if(mode==='opening')clearOverlay();
            scene.dataset.jpSea='gold';
            if(next.open)status.textContent=copy('ジャックポット突入。','Jackpot.');
        }else if(next.open){
            const finalDealer=Number.isInteger(frame.raid.jackpot?.round);
            status.textContent=finalDealer?copy('オーラス、ジャックポット突入。','Final dealer. Jackpot.'):copy('ジャックポット突入。第4局。','Jackpot. Round four.');
            open(finalDealer);
        }
        if(next.claim)pending=next;
        if(!next.active&&!pending&&mode!=='claim'){pot.hidden=true;return;}
        pot.hidden=mode==='claim'&&overlay?.dataset.stage==='paid';
        if(next.claim){
            stopCount();setCount(next.total);plus.textContent='';
        }else if(next.delta){
            plus.textContent='+'+next.delta.toLocaleString();
            if(moving()&&!document.hidden)plus.animate([{opacity:0,translate:'0 5px'},{opacity:1,offset:.20},{opacity:0,translate:'0 -9px'}],{duration:680,fill:'both'});
            roll(count,next.total,setCount,410);
            sound('coin');
        }else if(!before||!before.active&&next.active||next.total!==before.total||!countFrame)setCount(next.total);
    }
    function hide(){
        if(!mode)return;
        if(observed?.active)scene.dataset.jpSea='gold';
        if(observed?.settled){pending=null;pot.hidden=true;}
        clearOverlay();
    }
    return {sync,reset,preload,prepareFinishing,land,hide,beat:()=>mode};
}
