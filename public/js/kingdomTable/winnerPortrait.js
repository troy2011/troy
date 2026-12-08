const crownImage = '/assets/tarot-kingdom-table/victory-media/winner-crown.png';
// Same coordinate system as the normal avatar grips; offsets account for the
// crown's top/profile versus a fan whose origin is at the bottom of the cards.
export function winnerCrownPose(avatar) {
    if (!avatar) return null;
    if (avatar.id === 0) return {x:.622,y:.711,angle:-23,width:.226};
    return {x:avatar.localX??avatar.x,y:avatar.y-.025,angle:Math.max(-20,Math.min(20,avatar.angle??0)),width:.208};
}
export function appendWinnerPortrait(parent, avatar) {
    if (!avatar) return;
    const art=document.createElement('div');
    art.className='kt-winner-portrait-art';
    art.dataset.avatar=avatar.id;
    const image=(cls,src)=>{
        const element=document.createElement('img');element.className=cls;element.alt='';element.src=src;return element;
    };
    const pose=winnerCrownPose(avatar);
    const crown=image('kt-winner-crown',crownImage);
    crown.style.setProperty('--kt-crown-x',pose.x*100+'%');
    crown.style.setProperty('--kt-crown-y',pose.y*100+'%');
    crown.style.setProperty('--kt-crown-width',pose.width*100+'%');
    crown.style.setProperty('--kt-crown-angle',pose.angle+'deg');
    art.append(image('kt-captain-banner-portrait',avatar.portrait),crown);
    parent.append(art);
}
