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
    const rect=creature.getBoundingClientRect(),camera=cameras.get(app);
    if(!rect.width||!rect.height)return null;
    const index=(shot.index??0)+pulse,side=index%2?1:-1;
    // The camera moves both the mantle and FX plane. Return plane-local coordinates.
    const x=rect.left+rect.width*(.48+side*.15)-(camera?.x??0);
    const y=rect.top+rect.height*(.53+(index%3)*.065)-(camera?.y??0);
    return {app,side,x,y};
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
    ball.style.left=x+'px';ball.style.top=y+'px';
    layer.append(ball);
    const lift=Math.min(19,Math.hypot(dx,dy)*.085);
    const a=ball.animate([
        {transform:'translate(-50%,-50%) scale(1)'},
        {transform:`translate(calc(-50% + ${dx*.5}px),calc(-50% + ${dy*.5-lift}px)) scale(.82)`,offset:.5},
        {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.65)`},
    ],{duration:flightMs,easing:'linear',fill:'both'});
    a.finished.then(()=>ball.remove(),()=>ball.remove());
}
export function showRaidImpact({creature,layer,shot,pulse=0}) {
    const aim=raidAim(creature,layer,shot,pulse);
    if(!aim)return;
    const {app,x,y,side}=aim,profile=raidStrikeProfile(shot,pulse);
    addRaidCamera(app,layer,profile,-side);
    const smoke=document.createElement('div');smoke.className='kt-raid-hit-smoke';smoke.setAttribute('aria-hidden','true');
    smoke.style.left=x+'px';smoke.style.top=y+'px';
    smoke.style.setProperty('--raid-smoke-power',String(profile.smoke));
    for(let i=0;i<(profile.smoke>.92?5:3);i++){const puff=document.createElement('i');smoke.append(puff);}
    // Pulses overlap naturally, but cap live paint work for phones.
    const previous=layer.querySelectorAll('.kt-raid-hit-smoke');
    if(previous.length>=4)previous[0].remove();
    layer.append(smoke);
    const animations=smoke.getAnimations({subtree:true});
    if(animations.length)Promise.allSettled(animations.map(a=>a.finished)).then(()=>smoke.remove());
    else smoke.remove();
}
