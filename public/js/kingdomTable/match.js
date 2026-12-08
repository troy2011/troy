// Tarot Kingdom, table version: a match of several rounds played for chips.
// Chips are match-local points. Online matches and ratings are authoritative on the server.
import { localizedLabel, formatScoreHan } from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import { openingRoleName, TEMPERANCE_CLEAR_NAME } from './roleRecordKey.js?v=173-death-1';
import { createRound, lastCardHan, roleName } from './rules.js?v=173-death-1';

export const CHIP_RULES = {
    startChips: 1000,
    cardRate: 10,      // chips per card left in hand, per han
    baseHan: 1,        // going out is worth one han before any role
    openingWinHan: 5,  // total for an opening win, before the dealer bonus
    aceHan: 1,         // a loser pays this many extra han for each minor ace left in hand
    dealerHan: 1,      // the dealer wins one han more, and pays one han more
    maxRoundsFactor: 2 // a match never runs longer than this many times its round count, however often dealers repeat
};

export function createMatch({ players = 4, rng = Math.random, rules = CHIP_RULES } = {}) {
    if (players !== 3 && players !== 4) throw new Error('players must be 3 or 4');
    return {
        seats: players, rng, rules,
        chips: Array.from({ length: players }, () => rules.startChips),
        dealer: 0, roundIndex: 0, rounds: players, repeats: 0, played: 0,
        round: null, lastResult: null, over: false, fiveCardPlayed: Array(players).fill(false)
    };
}

export function startRound(match, deck = null) {
    if (match.over) return null;
    match.lastResult = null;
    match.round = createRound({ players: match.seats, dealer: match.dealer, rng: match.rng, deck });
    match.round.startingChips = match.chips.slice();
    match.round.priorBroadsides = match.broadsides?.slice() ?? match.chips.map(() => 0);
    return match.round;
}

// Only preview a hidden last card for the player's own seat. Public counters must
// not reveal an opponent's conditional card before it is played.
export function seatHan(match, p, { preview = false } = {}) {
    if (match.round.openingWin && match.round.winner === p) {
        // Settled results keep their original score; older active matches use the new default.
        if (match.lastResult?.winner === p) return match.lastResult.winnerHan;
        return (match.rules.openingWinHan ?? CHIP_RULES.openingWinHan) + extraHan(match, p);
    }
    const bonus = preview || match.round.phase === 'over' ? lastCardHan(match.round, p) : 0;
    return match.rules.baseHan + match.round.han[p] + extraHan(match, p) + bonus;
}

// Han a seat carries whether it wins or loses: the dealer's seat.
function extraHan(match, p) {
    return match.round.dealer === p ? match.rules.dealerHan : 0;
}

export function raidRoundProgress(match) {
    if(!match.raidTimed&&!Number.isInteger(match.raidRoundLimit))return null;
    const played=Number.isInteger(match.played)?match.played:0;
    return {number:Math.max(1,played+(match.lastResult?0:1))};
}

export function matchRoundLimitReached(match) {
    if(raidRoundProgress(match))return false;
    return match.roundIndex>=match.rounds || match.played>=match.rounds*match.rules.maxRoundsFactor;
}

// "Round 2", or "Round 2, repeat 1" while the dealer keeps the seat.
export function roundLabel(match, language = 'ja') {
    const raid=raidRoundProgress(match);
    if(raid)return language==='en'?'Round '+raid.number:`第${raid.number}局`;
    const number = Math.min(match.roundIndex + 1, match.rounds);
    if (language === 'en') return 'Round ' + number + (match.repeats ? ' · repeat ' + match.repeats : '');
    const round = `第${number}局`;
    return match.repeats ? `${round} ${match.repeats}本場` : round;
}

// Move the chips for a finished round and step to the next dealer.
// Each loser pays: cards left x (winner's han + own aces + one if dealer) x card rate.
// A dealer who wins keeps the seat and the round is played again (renchan).
export function settleRound(match, {deferSecretFinish = false} = {}) {
    const round = match.round;
    if (!round || round.phase !== 'over' || match.lastResult) return match.lastResult;
    const result = { winner: round.winner, winnerHan: 0, lastCardHan: 0, payments: [], delta: match.chips.map(() => 0), label: roundLabel(match), repeat: false };
    if (round.winner !== null) {
        const w = round.winner;
        result.lastCardHan = lastCardHan(round, w);
        result.winnerHan = seatHan(match, w);
        for (let p = 0; p < match.seats; p += 1) {
            if (p === w) continue;
            const hand = round.players[p].hand;
            const aces = hand.filter((c) => !c.major && c.num === 15).length;
            const noQuarter = !round.openingWin && !!round.declinedLegalPlay?.[p]
                && !round.events.some(event => event.by === p && event.type === 'play');
            const han = result.winnerHan + aces * match.rules.aceHan + extraHan(match, p) + Number(noQuarter);
            const owed = hand.length * han * match.rules.cardRate;
            const paid = Math.min(match.chips[p], owed);
            match.chips[p] -= paid;
            match.chips[w] += paid;
            result.delta[p] -= paid;
            result.delta[w] += paid;
            result.payments.push({ from: p, cards: hand.length, aces, han, owed, paid, ...(noQuarter ? {noQuarter: true} : {}) });
        }
        // This is one victory achievement per round, even with several liable opponents.
        const chargedSeats = result.payments.filter(payment => payment.noQuarter).map(payment => payment.from);
        if (chargedSeats.length) round.events.push({ type: 'noQuarterWin', by: w, chargedSeats });
    }
    // The whole round log is available at settlement, including roles beaten before a clear.
    // A match continued from an old save has no trustworthy history of earlier rounds.
    if (!match.fiveCardPlayed && match.played === 0) match.fiveCardPlayed = Array(match.seats).fill(false);
    if (match.fiveCardPlayed) for (const e of round.events || [])
        if (e.type === 'play' && (e.kind === 'role' || e.kind === 'call')) match.fiveCardPlayed[e.by] = true;
    if (Number.isInteger(round.winner) && round.sinkOrSwimWinner === round.winner)
        round.events.push({type:'secretAchievement', by:round.winner, secretId:'sink-or-swim'});
    if (Number.isInteger(round.winner) && round.banishFinish && round.lastPlay?.type === 'trash' && round.lastPlay.by === round.winner)
        round.events.push({type:'secretAchievement', by:round.winner, secretId:'davy-jones-locker'});
    recordRoundFlags(round, result);
    match.broadsides ??= match.chips.map(() => 0);
    for (const event of round.events || []) if (event.type === 'broadsideHan') match.broadsides[event.by]++;
    if (round.winner !== null && match.chips.every((balance, p) => p === round.winner || balance === 0)) {
        round.events.push({ type: 'plunderAndBurn', by: round.winner });
    }
    match.lastResult = result;
    match.played += 1;
    result.repeat = round.winner !== null && round.winner === round.dealer;
    if (result.repeat) {
        match.repeats += 1;
    } else {
        match.repeats = 0;
        match.roundIndex += 1;
        match.dealer = (match.dealer + 1) % match.seats;
    }
    // Compatibility only: settle already committed balances from older saved matches.
    const legacyBalance = Number.isSafeInteger(match.pot) && match.pot > 0 ? match.pot : 0;
    if (legacyBalance && round.winner !== null) {
        match.chips[round.winner] += legacyBalance;
        result.delta[round.winner] += legacyBalance;
    }
    match.over = matchRoundLimitReached(match) || match.chips.some((c) => c <= 0);
    if (legacyBalance && round.winner === null && match.over) {
        // Historical snapshots stored only the total, not an itemized ledger.
        for (let p = 0; p < match.seats; p += 1) {
            const share = Math.floor(legacyBalance / match.seats) + Number(p < legacyBalance % match.seats);
            match.chips[p] += share;
            result.delta[p] += share;
        }
    }
    // An active draw retains only the existing balance for later one-time settlement.
    if (!legacyBalance || round.winner !== null || match.over) delete match.pot;
    if (!deferSecretFinish) recordSecretMatchFinish(match);
    return result;
}

// The finishing field must contain at least five cards, including the final card.
// field.plays resets on a clear. The preceding forced pass may be in the prior field.
// Legacy manual-pass logs lack evidence for a forced pass.
export function keelhaulFinish(round) {
    const w = round.winner, events = round.events ?? [];
    if (!Number.isInteger(w) || round.openingWin || round.lastPlay?.by !== w ||
        round.lastPlay.type !== 'normal') return false;
    const fieldCardCount = (round.field?.plays ?? []).reduce((n,p)=>n+(p.cards?.length ?? 0),0);
    if (fieldCardCount < 5) return false;
    const win = events.findLastIndex(e=>e.type==='win' && e.by===w && !e.method);
    if (win < 0) return false;
    const finish = events.findLastIndex((e,i)=>i<win && e.type==='play');
    if (finish < 0 || events[finish].by!==w || events[finish].cards?.length!==1) return false;
    let intervening = false;
    for (let i=finish-1; i>=0; i--) {
        const e=events[i];
        if (e.type==='play') {
            if (e.by===w) return false;
            intervening=true;
        } else if (e.type==='pass' && e.by===w) {
            return intervening && (e.forced===true || e.auto===true);
        }
    }
    return false;
}

function recordRoundFlags(round, result) {
    const events=round.events;
    const achievements=[];
    const award=(by,secretId)=>achievements.push({type:'secretAchievement',by,secretId});
    if (keelhaulFinish(round)) award(round.winner,'keelhaul');
    if (result.lastCardHan>0 && !round.openingWin) events.push({type:'finalTrumpFlag',by:round.winner});
    for (const [index,e] of events.slice().entries()) {
        if (e.type==='feedTheFish') achievements.push({type:'secretAchievement',by:e.by,secretId:'feed-the-fish',occurrence:index});
        if (e.type==='majorClear') events.push({type:'careeningFlag',by:e.by,occurrence:index});
    }
    events.push(...achievements);
}

// Apply only after the final pool is awarded/refunded, not at an intermediate chip rank.
export function recordSecretMatchFinish(match) {
    if (!match.over || !match.lastResult) return;
    const [first, second] = ranking(match);
    if (first.chips <= second.chips) return;
    const events = match.round.events;
    const award=secretId=>{
        if (!events.some(e=>e.type==='secretAchievement' && e.secretId===secretId))
            events.push({type:'secretAchievement', by:first.seat, secretId});
    };
    if (match.fiveCardPlayed?.[first.seat]===false) award('no-prey-no-pay');
    const start=match.round.startingChips;
    if (Array.isArray(start) && start.length===match.seats && start.every(Number.isFinite)
        && start.every((chips,seat)=>seat===first.seat || chips>start[first.seat])) award('marooned');
}

// Seats from first place to last. Equal chips keep seat order.
export function ranking(match) {
    return match.chips.map((chips, seat) => ({ seat, chips })).sort((a, b) => b.chips - a.chips || a.seat - b.seat);
}


// Use actual awarded events, not the last visible cards: a round can score several different roles.
export function settlementHanBreakdown(match, result) {
    const w = result?.winner;
    if (!Number.isInteger(w)) return [];
    const { round, rules } = match;
    const lines = [];
    const push = (label, han, count = 1) => { if (han) lines.push({ label, han, count }); };
    const parent = round.dealer === w ? rules.dealerHan : 0;
    if (round.openingWin) {
        push(openingRoleName(round.openingWin), result.winnerHan - parent);
    } else {
        const roles = new Map();
        for (const event of (round.events || [])) {
            if (event.type !== 'han' || event.by !== w || !Array.isArray(event.role?.tb) || event.add <= 0) continue;
            const label = roleName(event.role), key = `${label}:${event.call ? event.add : 'hand'}`;
            const entry = roles.get(key) || { label, han: 0, count: 0, ...(event.call ? { call: true } : {}) };
            entry.han += event.add;
            entry.count++;
            roles.set(key, entry);
        }
        lines.push(...roles.values());
        const clear = (round.majorClearHan || round.devilHan)?.[w] || 0;
        const justice = round.justiceHan?.[w] || 0;
        const devil = round.devilTransferHan?.[w] || 0;
        push('パイレーツ・コード', justice, justice);
        const purification = round.temperanceHan?.[w] || 0;
        push(TEMPERANCE_CLEAR_NAME, purification, purification);
        const triplets = round.tripletHan?.[w] || 0;
        push('スリーカード', triplets, triplets);
        push('フルセイル', round.fiveCardFinishHan?.[w] || 0);
        for (const event of round.events || []) if (event.by === w && event.type === 'broadsideHan') {
            push(event.add === 6 ? 'ダブルブロードサイド' : 'ブロードサイド', event.add);
        }
        push('カリーニング', clear);
        const counted = lines.reduce((sum, item) => sum + item.han, 0);
        push('役の加点', (round.han[w] || 0) - counted - devil);
        push('切札', result.lastCardHan || 0);
        push('上がり', rules.baseHan);
        push('悪魔', devil);
    }
    push('親', parent);
    return lines;
}

export function formatHanEntry({ label, han, count, call }, language = 'ja') {
    const name = localizedLabel(label, language);
    const shown = call ? (language === 'en' ? 'Call: ' + name : 'コール' + name) : name;
    const points = formatScoreHan(Math.abs(han), language);
    return shown + ' ' + (count > 1 && han % count === 0 ? count + ' × ' + formatScoreHan(Math.abs(han / count), language) : (han < 0 ? '−' : '') + points);
}
