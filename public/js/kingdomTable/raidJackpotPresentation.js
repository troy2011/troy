// Read-only choreography. The server's settled bonus, never the pot, owns the payout.
export const JP_OPEN_BEAT_MS = 240;
export function createJackpotPresentation() {
    let voyage, observed=false, seenActive=false, settled=false, pot=0;
    return (code,raid,round) => {
        if(voyage!==code) {
            voyage=code;
            observed=seenActive=settled=false;
            pot=0;
        }
        if(!code||!raid?.competitive)return {mode:'none'};
        const fresh=observed;
        observed=true;
        const payout=raid.jackpotResult;
        if(payout?.round===4&&Number.isInteger(payout.winner)&&payout.winner>=0
            &&Number.isSafeInteger(payout.points)&&payout.points>0) {
            const celebrate=!settled&&fresh&&seenActive;
            settled=true;
            return {mode:'settled',key:code+':4',payout,celebrate};
        }
        if(!settled&&round===4&&raid.jackpot?.state==='active'&&!raid.clockExpired&&!raid.departed) {
            const points=Math.max(0,raid.jackpot.points??0);
            const entered=!seenActive&&fresh;
            const added=seenActive?Math.max(0,points-pot):0;
            seenActive=true;
            pot=points;
            return {mode:'active',points,entered,added};
        }
        return {mode:'none'};
    };
}
