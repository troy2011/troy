// Ten match points per earned han are placed in front of its owner.
// The round score and the points collected from the table are separate.
import { startRound as deal, settleRound as settle, recordSecretMatchFinish, matchRoundLimitReached } from './match.js?v=one-dealer-cycle-v1';

import { rememberAgainstTideOpening, awardAgainstTide } from './againstTide.js?v=173-death-1';
import {buildDeck, shuffle} from './rules.js?v=173-death-1';

export const MAJOR_ARCANA_MIN_RATING = 1100;
export const FULL_ARCANA_MIN_RATING = 1200;
export function arcanaTierForRating(rating) {
    return !Number.isFinite(rating) || rating < MAJOR_ARCANA_MIN_RATING ? 'beginner'
        : rating < FULL_ARCANA_MIN_RATING ? 'limited' : 'standard';
}
export const HAN_CHIP = 10;

export function startPoolRound(match, deck) {
    const restricted = match.minorOnly || match.arcanaTier === 'beginner' || match.arcanaTier === 'limited';
    const cards = deck ?? (restricted ? shuffle(buildDeck().filter(card => !card.major ||
        (!match.minorOnly && match.arcanaTier === 'limited' && card.num >= 2 && card.num <= 15)), match.rng) : null);
    const round = deal(match, cards);
    if (round) {
        rememberAgainstTideOpening(round);
        match.hanPool ??= { current: match.chips.map(() => 0), carry: match.chips.map(() => 0) };
        syncHanPool(match);
    }
    return round;
}

export function syncHanPool(match) {
    const { round, hanPool: pool } = match;
    if (!pool || !round || match.lastResult) return;
    for (let p = 0; p < match.seats; p++) {
        const won = round.phase === 'over' && round.winner === p;
        // Dealer and base win han are not on-table bonuses. An opening role is a fixed award.
        const earnedHan = won && round.openingWin ? (match.rules.openingWinHan ?? 5)
            : (round.han[p] ?? 0) + (won ? (round.lastCardHan ?? 0) : 0);
        const available = match.chips[p] + pool.current[p];
        const next = Math.min(Math.max(0, earnedHan) * HAN_CHIP, Math.floor(available / HAN_CHIP) * HAN_CHIP);
        // Devil may transfer earned han. Free the previous commitment before replacing it.
        match.chips[p] = available - next;
        pool.current[p] = next;
    }
}

export function poolAmounts(match) {
    if (match.lastResult?.hanPool?.collected) return match.lastResult.hanPool.bySeat;
    if (!match.hanPool) return [];
    return match.hanPool.current.map((amount, seat) => amount + match.hanPool.carry[seat]);
}

// Apply only after all payments and the pooled chips are credited.
function finishLastDealerTopOut(match, result) {
    const { winner } = result;
    if (match.lastDealerTopOut !== true || match.over || !result.repeat ||
        match.roundIndex !== match.rounds - 1 ||
        !match.chips.every((chips, seat) => seat === winner || match.chips[winner] > chips)) return;
    match.over = true;
    match.repeats -= 1; // The settled round is not followed by a repeat.
    result.repeat = false;
    result.lastDealerTopOut = true;
}

export function settlePoolRound(match) {
    if (match.round?.phase !== 'over' || match.lastResult) return match.lastResult;
    awardAgainstTide(match.round);
    const pool = match.hanPool;
    if (!pool) return settle(match); // Legacy matches never opt in to this rule.
    syncHanPool(match);
    const bySeat = poolAmounts(match);
    const total = bySeat.reduce((sum, amount) => sum + amount, 0);
    const result = settle(match, {deferSecretFinish:true});
    pool.current.fill(0);
    if (Number.isInteger(result.winner)) {
        match.chips[result.winner] += total;
        result.delta[result.winner] += total;
        result.hanPool = { bySeat, collected: total };
        pool.carry.fill(0);
        match.over = matchRoundLimitReached(match) || match.chips.some(amount => amount <= 0);
        finishLastDealerTopOut(match, result);
    } else {
        // A draw keeps the stakes for the next winner. Being all-in without a winner
        // is not bankruptcy; return each stake if the match ends without a recipient.
        match.over = matchRoundLimitReached(match)
            || match.chips.some((balance, seat) => balance + bySeat[seat] <= 0);
        if (match.over) {
            bySeat.forEach((amount, seat) => { match.chips[seat] += amount; result.delta[seat] += amount; });
            result.hanPool = { bySeat, refunded: total };
            pool.carry.fill(0);
        } else {
            result.hanPool = { bySeat, carried: total };
            pool.carry = bySeat.slice();
        }
    }
    recordSecretMatchFinish(match);
    return result;
}
