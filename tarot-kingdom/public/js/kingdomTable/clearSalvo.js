// Presentation only: follow the real payout events, not a hand's advertised value.
export function roleClearPayouts(events) {
    const clears = new Map();
    for (let i = 0; i < events.length; i++) {
        const clear = events[i];
        if (clear.type !== 'clear') continue;
        let j = i - 1;
        const bonus = events[j]?.type === 'broadsideHan' ? events[j--] : null;
        const payout = events[j];
        if (payout?.type !== 'han' || payout.by !== clear.by || !payout.role || payout.add <= 0) continue;
        const included = bonus?.by === clear.by && bonus.add > 0;
        clears.set(clear, { by: payout.by, role: payout.role, amount: payout.add + (included ? bonus.add : 0), bonus: included ? bonus : null });
    }
    return clears;
}

export function doubloonSalvo(amount) {
    if (!Number.isSafeInteger(amount) || amount < 1) return null;
    if (amount >= 6) {
        // The recorded barrage has overlapping impacts at roughly 0, 105, 208,
        // 386, 486, 569, 683 and 798 ms. Keep its texture, not an exact hit count.
        const burstMs = [443,542,638,750,940][Math.min(10,amount)-6];
        const lead = 2 + Math.min(3, Math.max(0,amount-10));
        return {motionRank:8,shots:[
            ...Array.from({length:lead},(_,i)=>[510+i*(lead>2?235:330),i===lead-1?'large':'medium','gold']),
            [510+(lead-1)*(lead>2?235:330)+400,'grand','gold',burstMs],
        ]};
    }
    // The former Full House cut-in becomes the two-doubloon cue for any role.
    if (amount === 2) return {motionRank:3, shots:[[595,'small','amber'],[1020,'large','amber']]};
    const beats = [[740],null,[540,790,1110],[470,665,910,1150],[500,700,1000,1250,1510]];
    const motionRank=[1,2,3,4,7][amount-1];
    return { motionRank, shots:beats[amount-1].map((at,i)=>[
        at, amount >= 2 && i === amount-1 ? (amount >= 4 ? 'large' : 'medium') : 'small', 'amber',
    ]) };
}
