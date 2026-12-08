// One reel per live transition; no gameplay timer, payout, or game state here.
export const JP_ENTRY_MS=2230, JP_SETTLE_MS=2810, JP_REVEAL_MS=410;
const dir='/assets/tarot-kingdom-table/kraken-raid-v1/jackpot/';
const images={sea:dir+'moonwake.webp',unchained:dir+'unchained.webp',water:dir+'open-water.webp',open:dir+'royal-cache.webp',
    closed:'/assets/tarot-kingdom-table/kraken-raid-v1/crew-chest-closed.webp'};
export function installJackpotCinema(root,{motion,sound,onChange}){
    root.ownerDocument.body.append(root); // Above independent card FX and coin orbs.
    const q=id=>root.querySelector('[data-jp="'+id+'"]');
    let timer, revealTimer, token=0, mode='', end=0, primed=false, scope=null;
    const hide=()=>{
        clearTimeout(timer);clearTimeout(revealTimer);token++;end=0;
        if(!mode)return;
        mode='';root.hidden=true;delete root.dataset.mode;delete root.dataset.reveal;onChange('');
    };
    function start(next,duration,key){
        hide();scope=key;mode=next;end=performance.now()+duration;
        root.dataset.mode=next;root.hidden=false;onChange(next);
        const current=token;
        timer=setTimeout(()=>{if(current===token)hide()},duration);
        return current;
    }
    function prime(){
        if(primed)return;primed=true;
        for(const k of ['sea','unchained','water','open','closed'])q(k).src=images[k];
    }
    function entry({label,subtitle,key}){
        if(document.hidden)return;
        prime();
        if(!motion()){sound('jp-open-short');return;}
        q('round').textContent=label;q('rule').textContent=subtitle;
        start('entry',JP_ENTRY_MS,key);sound('jp-open');
    }
    function settlement({name,flag,points,unit,title,key}){
        if(document.hidden)return;
        prime();
        if(!motion()){sound('jp-win');return;}
        q('name').textContent=name;q('claim').textContent=title;
        q('amount').textContent='+'+points.toLocaleString();
        q('unit').textContent=unit;
        const pennant=q('flag');
        pennant.hidden=!flag;
        if(flag&&pennant.getAttribute('src')!==flag)pennant.src=flag;
        const current=start('settlement',JP_SETTLE_MS,key);
        revealTimer=setTimeout(()=>{
            if(current!==token||document.hidden)return;
            root.dataset.reveal='true';sound('jp-win');
        },JP_REVEAL_MS);
    }
    // This is a non-interactive cutscene. Tapping the real game can bypass
    // the entry cut instantly, while the seat still receives the same action.
    root.ownerDocument.addEventListener('pointerdown',()=>{if(mode==='entry'){sound('jp-interrupt');hide()}},true);
    root.ownerDocument.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});
    return {entry,settlement,prime,
        syncKey(key){if(mode&&scope!==key)hide()},
        mode:()=>mode,remaining:()=> Math.max(0,end-performance.now())};
}
