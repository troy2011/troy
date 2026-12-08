// Convert competitive raid state changes into one-shot sound cues.
export function createRaidSceneAudioTracker() {
    let voyage=null, round=null, lastEvent=null, lastPhase=null,lastBarrel=null,lastBarrelId=null;
    return (code, raid, number) => {
        if (!code||!number||!raid?.competitive) {
            voyage=round=lastEvent=lastPhase=lastBarrel=lastBarrelId=null;
            return [];
        }
        if (voyage!==code||round!==number) {
            if(voyage!==code)lastBarrel=lastBarrelId=null;
            voyage=code;round=number;lastEvent=lastPhase=null;
        }
        const cues=[];
        const event=raid.encounter?.round===number?raid.encounter:null;
        if (event) {
            const key=event.kind+':'+event.id;
            const phase=event.state==='pending'?(event.previewing?'hint':'reveal'):event.state;
            if (key!==lastEvent||phase!==lastPhase) {
                const same=key===lastEvent;
                if (phase==='hint'||phase==='reveal'||(same&&['great','missed'].includes(phase))) {
                    const cue=event.kind+'-'+phase;
                    // Wave forecast belongs on the actual card tap. Deck fish
                    // splashes once, and only on the observer's own deck.
                    if (cue!=='wave-hint'&&!(cue==='school-reveal'&&same&&lastPhase==='hint')) cues.push(cue);
                }
                lastEvent=key;lastPhase=phase;
            }
        }
        const barrel=raid.barrel?.round===number?raid.barrel.state:null;
        if(barrel==='great'&&lastBarrel==='pending')cues.push('barrel-great');
        else if(barrel==='pending'&&(lastBarrel!==barrel||lastBarrelId!==(raid.barrel.id??number)))cues.push('barrel-show');
        lastBarrel=barrel;lastBarrelId=barrel?(raid.barrel.id??number):null;
        // JP sounds belong to the chest/landing choreography, not polling.
        return cues;
    };
}
