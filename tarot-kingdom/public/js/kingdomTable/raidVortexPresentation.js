// Only synchronize the picture and sound. An early clear may resolve the
// rules immediately; a miss still lets the painted dive finish first.
export function installRaidVortexPresentation(scene, playCue) {
    const swirl=scene?.querySelector('.kt-raid-whirlpool');
    if(!swirl)return;
    const eligible=()=> !scene.hidden&&scene.dataset.encounter==='undertow'&&
        (scene.dataset.encounterState==='missed'||
        (scene.dataset.encounterState==='pending'&&scene.dataset.forecast!=='hint'));
    let heardSwallow=false;
    new MutationObserver(()=>{
        if(!eligible()){
            delete scene.dataset.vortexVisible;
            heardSwallow=false;
        }
    }).observe(scene,{attributes:true,attributeFilter:['hidden','data-encounter','data-encounter-state','data-forecast']});
    swirl.addEventListener('animationstart',({target,animationName})=>{
        if(!eligible())return; // no delayed sound after a counter or leaving the raid
        if(target===swirl&&(animationName==='kt-raid-vortex-emerge'||animationName==='kt-raid-soft-vortex')){
            if(Object.hasOwn(scene.dataset,'vortexVisible'))return; // reduced-motion toggles can replace the entrance
            scene.dataset.vortexVisible='';
            if(scene.dataset.encounterState==='pending')playCue('undertow-emerge');
        }
        if(!heardSwallow&&target===swirl.firstElementChild&&
            (animationName==='kt-raid-vortex-swallow'||animationName==='kt-raid-vortex-soft-swallow')&&
            scene.dataset.encounterState==='missed'){
            heardSwallow=true;
            playCue('undertow-swallow');
        }
    });
}
