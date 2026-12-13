import {shipSizeFactor} from './shipScale.js?v=5-christmas-prizes-v1';
import {barrageFlashesMs} from './shipCannonPlan.js?v=5-christmas-prizes-v1';

// Sample the displayed sea distance at discharge. Party size changes the starting
// distance, not this scale: all crews firing from 240 m see the same flight.
export function raidFlightMs(distanceM) {
    const distance=Number.isFinite(distanceM)?Math.max(0,Math.min(480,distanceM)):0;
    return Math.round(90+380*distance/480);
}
// Preserve the recorded barrage's muzzle accents. All contacts are cosmetic.
export function raidImpactBeats(shot,distanceM) {
    const flight=raidFlightMs(distanceM);
    return [flight,...barrageFlashesMs(shot).slice(1).map(ms=>flight+ms)];
}

// The hull sizes are shared with the cannon's sound palette. The charge is
// per shot (not the payout or HP): two guns in the same salvo can feel different.
export function raidStrikeProfile(shot,pulse=0) {
    const hull=Math.max(0,Math.min(1,(shipSizeFactor(shot.shipId)-.52)/.48));
    const charge=({small:0,medium:.32,large:.70,grand:1})[shot.weight]??0;
    const force=(.57*hull+.43*charge)*(pulse>0?.72:1);
    return {amplitude:2.0+6.2*force, duration:185+180*force, smoke:.60+.85*force};
}

// A short camera kick and smaller return. The scene, table, and impact layer
// move together, so the creature never pulls away from the surrounding water.
export function raidHitPose(hits,now) {
    let x=0,y=0;
    for(const {at,side,amplitude:a,duration} of hits){
        const t=(now-at)/duration;
        if(t<=0||t>=1)continue;
        const damp=(1-t)**2;
        const kick=Math.sin(t*Math.PI*3)*damp;
        x+=side*a*kick;
        y+=a*.33*kick;
    }
    return {x:7*Math.tanh(x/7),y:3*Math.tanh(y/3)};
}
const cameras=new WeakMap();
function addRaidCamera(app,layer,profile,side) {
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    if(reduced.matches)return;
    let state=cameras.get(app);
    if(!state){state={hits:[],frame:null,x:0,y:0};cameras.set(app,state);}
    state.hits.push({at:performance.now(),side,...profile});
    if(state.frame!==null)return;
    const step=now=>{
        state.hits=state.hits.filter(hit=>now-hit.at<hit.duration);
        if(!state.hits.length||document.hidden||!app.isConnected||!layer.isConnected||
            !app.matches('.kt-sea-raid:has(> #ktTable:not([hidden]))')||reduced.matches){
            app.style.removeProperty('--raid-camera-x');
            app.style.removeProperty('--raid-camera-y');
            layer.style.removeProperty('translate');
            cameras.delete(app);
            return;
        }
        const pose=raidHitPose(state.hits,now);
        state.x=pose.x;state.y=pose.y;
        app.style.setProperty('--raid-camera-x',pose.x.toFixed(2)+'px');
        app.style.setProperty('--raid-camera-y',pose.y.toFixed(2)+'px');
        layer.style.translate=`${pose.x.toFixed(2)}px ${pose.y.toFixed(2)}px`;
        state.frame=requestAnimationFrame(step);
    };
    state.frame=requestAnimationFrame(step);
}
function raidAim(creature,layer,shot,pulse) {
    if(!creature?.isConnected||!layer||document.hidden||creature.closest('[hidden]'))return null;
    const app=creature.closest('.kt-app.kt-sea-raid');
    if(!app)return null;
    const mantle=creature.querySelector('.kt-raid-mantle')??creature;
    const dedicated=shot.deck&&shot.side===1, index=(shot.index??0)+pulse;
    const side=dedicated?1:index%2?1:-1;
    const cards=shot.targetCards, card=cards?.length?cards[index%cards.length]:null;
    const kind=dedicated||shot.heavyImpact||card?.major?'forehead':
        (creature.dataset.raidLevelTwo==='true'?{wand:'rightEye',sword:'leftEye',cup:'rightArm',coin:'leftArm',arcana:'forehead'}:{wand:'rightEye',cup:'leftEye',sword:'rightArm',coin:'leftArm',arcana:'forehead'})[card?.suit]??'center';
    const arm=creature.querySelector('[data-raid-arm="'+kind+'"] .kt-raid-arm-contact');
    const rect=(arm??mantle).getBoundingClientRect(),camera=cameras.get(app);
    if(!rect.width||!rect.height)return null;
    const [nx,ny]=arm?[.5,.5]:({rightEye:[.3235,.546],leftEye:[.678,.546],forehead:[.5,.35],center:[.5,.5]})[kind]??[.5,.5];
    return {app,side,kind,x:rect.left+rect.width*nx-(camera?.x??0),y:rect.top+rect.height*ny-(camera?.y??0),screenX:rect.left+rect.width*nx,screenY:rect.top+rect.height*ny};
}
// Deck shots follow a straight line. Reveal each puff as the ball crosses it.
function dedicatedTrail(layer,x,y,dx,dy,flightMs){
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const length=Math.hypot(dx,dy);
    if(length<10)return;
    const trail=document.createElement('span');
    trail.className='kt-raid-dedicated-trail';trail.setAttribute('aria-hidden','true');
    trail.style.left=x+'px';trail.style.top=y+'px';
    trail.style.width=length+'px';trail.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
    const count=Math.max(4,Math.min(8,Math.ceil(length/28)));
    for(let i=0;i<count;i++){
        const fraction=(i+.5)/count;
        const puff=document.createElement('i');
        puff.style.left=(fraction*100)+'%';
        puff.style.width=(length/count*1.65)+'px';
        puff.style.height=(15+10*(1-fraction))+'px';
        puff.style.setProperty('--smoke-shear',(i%2?2:-2)+'px');
        puff.style.animationDelay=Math.round(fraction*flightMs)+'ms';
        trail.append(puff);
    }
    const older=layer.querySelectorAll('.kt-raid-dedicated-trail');
    if(older.length>=2)older[older.length-1].remove();
    layer.prepend(trail);
    const last=trail.lastElementChild;
    last.addEventListener('animationend',()=>trail.remove(),{once:true});
    setTimeout(()=>trail.remove(),flightMs+1900);
}
export function showRaidFlight({creature,layer,shot,pulse,flightMs}) {
    const aim=raidAim(creature,layer,shot,pulse);
    if(!aim)return;
    // With no loaded ship/port there is nothing to trail; the sound and hit still play.
    const port=shot.deck ? shot.muzzle
        : layer.querySelector('.kt-role-ship .kt-ship-cannon[data-shot="'+(shot.index+pulse)+'"]')
          ??layer.querySelector('.kt-role-ship-art');
    const rect=port?.getBoundingClientRect();
    if(!rect?.width||!rect.height)return;
    const camera=cameras.get(aim.app);
    const x=rect.left+rect.width*.5-(camera?.x??0), y=rect.top+rect.height*.5-(camera?.y??0);
    const dx=aim.x-x,dy=aim.y-y;
    const ball=document.createElement('i');ball.className='kt-raid-flying-shot';
    if(shot.deck){
        ball.dataset.gun=shot.side===1?'dedicated':'normal';
        ball.style.setProperty('--trail-angle',Math.atan2(-dy,-dx)+'rad');
        ball.style.setProperty('--flight-time',flightMs+'ms');
    }
    ball.dataset.impactPart=aim.kind;
    ball.setAttribute('aria-hidden','true');
    ball.style.left=x+'px';ball.style.top=y+'px';
    if(shot.deck&&shot.side===1)dedicatedTrail(layer,x,y,dx,dy,flightMs);
    layer.append(ball);
    const lift=shot.deck?0:Math.min(19,Math.hypot(dx,dy)*.085);
    const a=ball.animate([
        {transform:'translate(-50%,-50%) scale(1)'},
        {transform:`translate(calc(-50% + ${dx*.5}px),calc(-50% + ${dy*.5-lift}px)) scale(.82)`,offset:.5},
        {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.65)`},
    ],{duration:flightMs,easing:'linear',fill:'both'});
    a.finished.then(()=>ball.remove(),()=>ball.remove());
}
const deckReactions=new WeakMap(),eyeReactions=new WeakMap();
function blinkAtContact(creature,kind){
    if(kind!=='rightEye'&&kind!=='leftEye')return;
    const mantle=creature.querySelector('.kt-raid-mantle');
    const eyelid=mantle?.querySelector('[data-raid-eye="'+kind+'"]');
    if(!eyelid)return;
    clearTimeout(eyeReactions.get(eyelid));
    eyelid.classList.add('is-hit');mantle.classList.add('is-hit-'+kind);
    eyeReactions.set(eyelid,setTimeout(()=>{
        eyelid.classList.remove('is-hit');mantle.classList.remove('is-hit-'+kind);
    },320));
}
function reactAtContact(creature,dedicated){
    const mantle=creature.querySelector('.kt-raid-mantle');
    if(!mantle)return;
    deckReactions.get(mantle)?.cancel();
    const reaction=mantle.animate([
        {scale:'1',offset:0},
        {scale:dedicated?'1.018 .974':'1.006 .992',offset:.2},
        {scale:'1',offset:1}
    ],{duration:dedicated?155:105,easing:'ease-out'});
    deckReactions.set(mantle,reaction);
}
export function showRaidImpact({creature,layer,shot,pulse=0,moving=true}) {
    const aim=raidAim(creature,layer,shot,pulse);
    if(!aim || !moving)return aim;
    const {app,x,y,side,kind}=aim,profile=raidStrikeProfile(shot,pulse);
    // Deck hits read through the gun recoil and contact on the creature.
    if(shot.deck)reactAtContact(creature,shot.side===1);
    else addRaidCamera(app,layer,profile,-side);
    const smoke=document.createElement('div');smoke.className='kt-raid-hit-smoke';smoke.setAttribute('aria-hidden','true');
    if(shot.deck)smoke.dataset.deck='';
    const heavy=Boolean((shot.deck&&shot.side===1)||shot.heavyImpact);
    if(heavy)smoke.dataset.heavyImpact='';
    smoke.dataset.impactPart=kind;
    blinkAtContact(creature,kind);
    smoke.style.left=x+'px';smoke.style.top=y+'px';
    smoke.style.setProperty('--raid-smoke-power',String(heavy?1.7:profile.smoke));
    const puffs=heavy?5:shot.deck?2:profile.smoke>.92?5:3;
    for(let i=0;i<puffs;i++){const puff=document.createElement('i');smoke.append(puff);}
    // Pulses overlap naturally, but cap live paint work for phones.
    const previous=layer.querySelectorAll('.kt-raid-hit-smoke');
    if(previous.length>=4)previous[0].remove();
    layer.append(smoke);
    // Individual puffs finish at slightly different times. Avoid a synchronous
    // animation/style query in the contact beat; the fallback covers motion changes.
    let remaining=puffs;
    smoke.addEventListener('animationend',e=>{
        if(e.animationName==='kt-raid-smoke-rise'&&--remaining===0)smoke.remove();
    });
    setTimeout(()=>smoke.remove(),heavy?1100:shot.deck?510:1050);
    return aim;
}

export function showRaidDamageNumber({creature,target,point,damage,label,enhanced,moving}) {
    if(!Number.isInteger(damage)||damage<=0||document.hidden)return;
    const r=target??(creature?.querySelector('.kt-raid-mantle')??creature)?.getBoundingClientRect();
    if(!point&&(!r?.width||!r.height))return;
    const n=document.createElement('span');
    n.className='kt-raid-damage-number';
    n.setAttribute('aria-hidden','true');
    n.toggleAttribute('data-enhanced',enhanced);
    n.toggleAttribute('data-moving',moving);
    const anchorX=point?.screenX??(r.left+r.width*.5);
    const anchorY=point?.screenY??(r.top+r.height*.5);
    const dx=point?(anchorX>window.innerWidth*.78?-24:24):0;
    n.style.left=Math.max(25,Math.min(window.innerWidth-25,anchorX+dx))+'px';
    n.style.top=Math.max(23,Math.min(window.innerHeight-23,anchorY-(point?17:0)))+'px';
    if(point)n.dataset.impactPart=point.kind;
    n.textContent=String(damage);
    if(label){
        const cue=document.createElement('small');
        cue.className='kt-raid-assist-label';cue.textContent=label;n.prepend(cue);
    }
    // Each new hit starts at the contact point. Keep two previous numbers
    // legible on separate sides without replaying or summing them.
    const visible=[...document.querySelectorAll('.kt-raid-damage-number')];
    if(visible.length>=3)visible.shift().remove();
    const previous=visible.at(-1);
    if(previous&&!previous.dataset.lane){
        previous.dataset.lane=visible.some(number=>number.dataset.lane==='left')?'right':'left';
    }
    document.body.append(n);
    if(!moving){
        setTimeout(()=>n.remove(),720);
        return;
    }
    const peak=enhanced?1.2:1.1;
    const animation=n.animate([
        {transform:'translate(-50%,-50%) scale(.95)',opacity:1,easing:'cubic-bezier(.14,.88,.26,1)'},
        {transform:`translate(-50%,-50%) scale(${peak})`,opacity:1,offset:.09,easing:'ease-out'},
        {transform:'translate(-50%,calc(-50% - 2px)) scale(1)',opacity:1,offset:.24},
        {transform:'translate(-50%,calc(-50% - 5px)) scale(1)',opacity:1,offset:.65},
        {transform:'translate(-50%,calc(-50% - 13px)) scale(.98)',opacity:0}
    ],{duration:720,fill:'both'});
    animation.finished.then(()=>n.remove(),()=>n.remove());
}
