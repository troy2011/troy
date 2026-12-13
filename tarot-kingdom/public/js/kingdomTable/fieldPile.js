// Only detached copies of the outgoing field enter this effect. The live field,
// seat marker and input follow the latest game snapshot throughout the withdrawal.
export function withdrawFieldPile(items, fx, at, ready) {
    if (!fx.moving()) return null;
    const layer=document.querySelector('.kt-fx');
    const held=[];
    for (const {node,rect,pending} of items) {
        if (pending || node.isConnected) continue;
        const box=rect.pose || rect;
        node.classList.add('kt-fx-card');
        Object.assign(node.style,{
            left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',
            transformOrigin:rect.pose?'0 0':'',transform:rect.pose?.matrix || ''
        });
        held.push(node);
    }
    layer.prepend(...held);
    return fx.untilPresentationReady(done=>fx.after(at,ready,()=>{
        // Every card has the same translation and clock; the fan keeps its original shape.
        const travel=Math.min(105,window.innerWidth*.24);
        const motions=[];
        for (const {node,rect} of items) {
            if (!node.isConnected) continue;
            if (!fx.moving() || document.hidden) {node.remove();continue;}
            const pose=rect.pose?.matrix || '';
            node.dataset.fieldSweep='true';
            const motion=node.animate([
                {transform:'translate(0,0) '+pose,opacity:1},
                {transform:'translate(-6px,-1px) '+pose,opacity:.9,offset:.23},
                {transform:'translate(-'+travel+'px,-7px) '+pose,opacity:0}
            ],{id:'kt-pile-withdraw',duration:215,easing:'cubic-bezier(.30,0,.52,1)',fill:'both'});
            motions.push(motion.finished.catch(()=>{}).then(()=>node.remove()));
        }
        Promise.all(motions).then(done);
    }));
}
