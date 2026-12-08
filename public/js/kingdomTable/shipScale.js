// This is an on-screen size cue, not a shared historical drawing scale.
// Use comparable hull/deck lengths, not the total length with bowsprit.
const hullMetres=Object.freeze({
    'mary-celeste':30.3, 'cutty-sark':64.8, 'golden-hind':31.1, 'queen-anne':29.0,
    'bounty':25.9, 'constitution':63.1, 'whydah':33.5, 'beagle':27.4, 'victoria':26,
    oseberg:21.5, vasa:47.5, 'galera-real':60,
});
// For unmeasured vessels and legends: art/ship class, not invented metre figures.
const visualClass=Object.freeze({
    ranger:.84, dutchman:.98, swallow:.93, palatine:.87, fancy:.91, caleuche:.94,
    octavius:.88, satisfaction:.87, deering:1, naglfar:.98, 'royal-fortune':.93,
    // Adventure Galley (287 tons burden) is a mid-sized oared frigate, not assigned an unverified hull length.
    'adventure-galley':.88, 'pirate-santa-ship':.96,
});
// Refs: RMG Cutty_Sark_Facts_Pack.pdf & Bounty object 68763; U.S. Navy
// USS Constitution Fact File; NUMA Mary Celeste; QAR project recovery plan (90–100 ft);
// Golden Hinde reconstruction by Norgaard (Panama Canal Review); ECU Whydah study;
// Cambridge Darwin exhibition HMS Beagle; Fundación Nao Victoria replica (26 m);
// Museum of the Viking Age (Oseberg); Vrak/Vasa Museum (Vasa hull without bowsprit);
// Museu Marítim de Barcelona (Galera Real); Historic England Royal Anne Galley assessment (Adventure Galley class).
export function shipSizeFactor(id) {
    if(id==='nameless')return .52;
    if(id==='oseberg')return .62; // 21.5 m: below the usual 26 m baseline, but visibly larger than the starter.
    if (!Object.hasOwn(hullMetres,id)) {
        const legacy=Object.hasOwn(visualClass,id)?visualClass[id]:.88;
        return .69+.31*((legacy-.82)/.18);
    }
    const t=Math.max(0,Math.min(1,(hullMetres[id]-26)/39));
    return .69+.31*t;
}

// The sprites include a narrow transparent margin.
export function shipPeakScale(id,{width,height,renderedWidth,renderedHeight}) {
    const visibleFraction = .986;
    const referenceWidth=Math.min(.92*width,height*1.02);
    const historicalScale=referenceWidth*shipSizeFactor(id)/(renderedWidth*visibleFraction);
    const frameLimit=Math.min(1.055,height/renderedHeight,.98*width/renderedWidth);
    return Math.min(historicalScale,frameLimit);
}
