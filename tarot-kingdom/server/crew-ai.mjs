// Only fixed identities in an ordinary solo room opt into these policies. Old
// saves, multiplayer fill-ins, training and boss tables keep their own paths.
import { chooseAction, BEGINNER_CPU_MAX_RATING } from '../public/js/kingdomTable/ai.js';
import { chooseKrakenAction, chooseDuelistAction } from '../public/js/kingdomTable/krakenAI.js';
import { cpuActionRating, SOLO_CPU_POLICY } from './cpu-calibration.mjs';

export function chooseCrewAction(round, seat, room, random) {
    const m = room.members[seat];
    if (room.cpuPolicy === SOLO_CPU_POLICY && !m.id) {
        const endgame = round.phase !== 'play' || round.players.some(pl => pl.hand.length <= 3);
        if (m.cpuRosterId === 'skeleton-zombie' && (endgame || round.players[seat].hand.length <= 5)) return chooseDuelistAction(round,seat);
        // The veteran conserves groups like the Admiral, but reacts to public
        // endgame danger and resolves special effects with the tactical planner.
        if (m.cpuRosterId === 'fishman-veteran' && endgame) return chooseKrakenAction(round,seat);
    }
    // Calibrated strategy ratings can be below 1100 even for a stronger
    // opponent. The cutoff is the CPU seat's displayed rating, not that mix.
    const beginnerEndgame = !m.id && room.christmasEvent !== true
        && Number.isFinite(m.rating) && m.rating <= BEGINNER_CPU_MAX_RATING;
    return chooseAction(round,seat,{rating:cpuActionRating(room,m,random),random,beginnerEndgame});
}
