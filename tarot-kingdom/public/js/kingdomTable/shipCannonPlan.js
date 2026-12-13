import {shipSizeFactor} from './shipScale.js?v=5-christmas-prizes-v1';

// Sound Dictionary cues are used as part of the voyage, never as a standalone player.
export const fleetCannonFiles=Object.freeze({
    'ship-cannon-light':'fleet-light-v1.ogg',
    'ship-cannon-crisp':'fleet-crisp-v1.ogg',
    'ship-cannon-heavy':'fleet-heavy-v1.ogg',
    'ship-cannon-flagship':'fleet-flagship-v1.ogg',
    'ship-cannon-impact':'fleet-impact-v1.ogg',
    'ship-cannon-chain':'fleet-chain-v1.ogg',
});
// Prominent impact onsets measured in fleet-chain-v1.ogg, on its source clock.
const barrageImpactsMs=[0,90,190,370,460,550,665,780];
export function barrageFlashesMs(shot){
    if(!(shot.burstMs>0))return [];
    const {rate}=fleetCannonPlan(shot);
    return barrageImpactsMs.filter(ms=>ms<shot.burstMs).map(ms=>ms/rate);
}
const salvos={
    small:[1.055,.86,.38],medium:[1,.95,.50],large:[.96,1.05,.62],grand:[.91,1.12,.76],
};
export function fleetCannonPlan({shipId,weight,index=0,finale,remainingMs=0,burstMs=0}) {
    const size=shipSizeFactor(shipId);
    // Keep the sustained barrage recognisable, but scale its weight with the hull.
    if(burstMs>0){
        const rate=1+.42*(.74-size);
        return {cue:'ship-cannon-chain',rate,volume:1.18+1.30*(size-.74),
            tail:burstMs>=940?Infinity:burstMs/1000/rate,release:burstMs>=940?0:.045};
    }
    const family=size<.70?'light':size<.83?'crisp':size<.95?'heavy':'flagship';
    const scale=Math.max(0,Math.min(1,(size-.52)/.48));
    const [rate,gain,tail]=salvos[weight]??salvos.small;
    const volume=gain*(.75+.58*scale);
    const shot={cue:'ship-cannon-'+family,rate:rate*(1.035-.07*scale)*(1+((index%3)-1)*.014),volume,tail};
    const gap=finale==='chain'?.09:.055;
    if(finale&&remainingMs>300)shot.finale={
        cue:finale==='chain'?'ship-cannon-chain':'ship-cannon-impact',
        delay:gap,gain:volume*(finale==='chain'?.46:.44),
        tail:Math.min(.94,remainingMs/1000-gap-.075),
    };
    return shot;
}
