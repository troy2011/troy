const middle = box => ({x:box.left+box.width/2,y:box.top+box.height/2});
export const ABILITY_TRANSFER_MS = 780;
const RESURRECTION_LIFT_MS = 85;
// Match when the card starts gliding and reaches the recipient (12% and 82% of 760ms).
const HANGED_LIFT_MS = 91;
const HANGED_ARRIVAL_MS = 623;
export function showAbilityTransfer({layer,table,from,to,card,kind,label,moving,later,fly,onResurrect,onHanged}) {
    if(!layer||!table)return;
    const cue=document.createElement('div');
    cue.className='kt-ability-transfer is-'+kind;
    Object.assign(cue.style,{left:table.left+table.width/2+'px',top:table.top+table.height*.59+'px'});
    cue.lang='en';
    cue.textContent=label;
    layer.append(cue);
    if(moving&&from&&to){
        if(kind==='hang'){
            const start=middle(from),end=middle(to),w=Math.min(47,Math.max(30,to.width));
            card.classList.add('kt-hanged-slip');
            Object.assign(card.style,{left:start.x-w/2+'px',top:start.y-w*.73+'px',width:w+'px',height:w*1.46+'px'});
            card.style.setProperty('--kt-hanged-x',(end.x-start.x)+'px');
            card.style.setProperty('--kt-hanged-y',(end.y-start.y)+'px');
            layer.append(card);
        } else fly(card,from,to,{duration:560,delay:RESURRECTION_LIFT_MS,spin:5});
    }
    if(kind==='hang'&&onHanged) {
        const call=()=>{if(cue.isConnected)onHanged('tug');};
        if(moving&&from&&to)later(HANGED_LIFT_MS,call);else call();
        later(moving&&from&&to?HANGED_ARRIVAL_MS:125,()=>{if(cue.isConnected)onHanged('land');});
    }
    if(kind==='resurrection'&&onResurrect){
        // Exactly when the recovered card starts to rise, or at the cue in reduced-motion mode.
        const sound=()=>{if(cue.isConnected)onResurrect();};
        if(moving&&from&&to)later(RESURRECTION_LIFT_MS,sound);else sound();
    }
    later(moving?ABILITY_TRANSFER_MS:650,()=>{cue.remove();if(kind==='hang')card.remove()});
}


export const KNIGHT_VANISH_MS=720;
// Suction starts where the card first moves, after its 24% hold.
const KNIGHT_SUCK_MS=Math.round(KNIGHT_VANISH_MS*.24);
export function showKnightVanish({layer,table,from,card,label,later,moving,onVanish}){
    if(!layer||!table)return;
    const title=document.createElement('div');
    title.className='kt-knight-vanish-title';
    title.lang='en';
    title.textContent=label;
    Object.assign(title.style,{left:table.left+table.width/2+'px',top:table.top+table.height*.64+'px'});
    layer.append(title);
    const visual=moving&&from?.width&&from.height;
    if(visual){
        const a=middle(from), w=Math.min(72,Math.max(36,from.width*.95));
        const ghost=document.createElement('div');
        ghost.className='kt-knight-vanish-card';
        card.className='kt-card';
        card.removeAttribute('tabindex');card.setAttribute('aria-hidden','true');
        Object.assign(ghost.style,{left:a.x-w/2+'px',top:a.y-w*.73+'px',width:w+'px',height:w*1.46+'px'});
        ghost.append(card);layer.append(ghost);
        later(KNIGHT_VANISH_MS,()=>ghost.remove());
    }
    if(onVanish)later(visual?KNIGHT_SUCK_MS:0,()=>{if(title.isConnected)onVanish();});
    later(KNIGHT_VANISH_MS,()=>title.remove());
}

export const elementalLanding = Object.freeze({
    16: ['tower',.55,.18], 17:['star',.365,.139], 18:['moon',.176,.166], 19:['sun',.815,.162],
});

export function showElementalLanding({layer, card, number, later}) {
    const data=elementalLanding[number];
    if(!layer||!card?.width||!card.height||!data)return;
    const [kind,x,y]=data;
    const cue=document.createElement('div');
    cue.className='kt-major-landing is-'+kind;
    cue.setAttribute('aria-hidden','true');
    Object.assign(cue.style,{left:card.left+card.width*x+'px',top:card.top+card.height*y+'px',width:Math.max(30,card.width*.76)+'px'});
    for(let i=0;i<(kind==='tower'?2:3);i++)cue.append(document.createElement('i'));
    layer.append(cue);
    later(760,()=>cue.remove());
}
