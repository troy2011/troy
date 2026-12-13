// One strategy for every tentacle, independent of seat, rating and RNG.
// "Best" means the maximum of this public-information evaluation; this is
// an imperfect-information card game, not a claim to know the next deal.
import {
    buildDeck, cede, checkCall, checkNormal, evaluateRole, ferryCandidates, HAND_LIMIT, listMoves,
    numberKey, pass, play, rolePlayHan, roleStrength, trashCandidates,
} from './rules.js?v=180-fool-after-number';

const DECK = buildDeck();
const HIDDEN = Object.freeze({});
const barred = c => c.major && [16, 17, 18, 19, 21].includes(c.num);
const byID = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const sorted = list => [...list].sort(byID);
const playAction = m => ({ type: 'play', ids: m.cards.map(c => c.id), kind: m.type });

// An allowlist, not a clone of the authoritative state: the deck faces,
// pending exchange choices, private gifts, events and all other hands are
// deliberately inaccessible. Only the NUMBER of unknown cards is copied.
function visible(s, p) {
    return {
        phase: s.phase, turn: s.turn, last: s.last, dealer: s.dealer, winner: s.winner,
        drew: s.drew, back: s.back, lock: s.lock, cut: s.cut, direction: s.direction,
        passed: [...(s.passed || [])], ceded: s.ceded || 0, trashKind: s.trashKind,
        trashBy: s.trashBy, judgement: s.judgement, giveTo: s.giveTo,
        field: { ...s.field, plays: [...s.field.plays] }, han: [...s.han], events: [],
        aside: [...(s.aside || [])], deck: Array(s.deck.length).fill(HIDDEN),
        players: s.players.map((v, i) => ({
            hand: i === p ? sorted(v.hand) : Array(v.hand.length).fill(HIDDEN),
            grave: [...(v.grave || [])], exiled: [...(v.exiled || [])],
        })),
    };
}

function branches(s, p) {
    const seen = new Set(s.players[p].hand.map(c => c.id));
    for (const pl of s.players) for (const c of [...pl.grave, ...pl.exiled]) seen.add(c.id);
    for (const c of s.aside) seen.add(c.id);
    for (const move of s.field.plays) for (const c of move.cards) seen.add(c.id);
    return DECK.filter(c => !seen.has(c.id));
}

// Partition the actual remaining hand into leads; subset DP is shared by all
// candidate actions. Normal hands have <=8 cards (a Hanged Man gift can add 1).
// Reserve an otherwise unleadable final major for the legal single-card finish.
function planner(hand) {
    // Each round has one Hanged Man and a Major can never be retrieved. Fail
    // closed on a corrupt snapshot rather than allocating an unbounded 2^N table.
    if (hand.length > HAND_LIMIT + 1) throw new RangeError('Invalid Kraken hand size');
    const full = (1 << hand.length) - 1, groups = [], memo = new Float64Array(full + 1);
    memo.fill(NaN); memo[0] = 0;
    const bits = new Map(hand.map((c, i) => [c.id, 1 << i]));
    const maskOf = cards => cards.reduce((m, c) => m | bits.get(c.id), 0);
    for (let m = 1; m <= full; m++) {
        const cards = hand.filter((_, i) => (m & (1 << i)) !== 0);
        let value = 0;
        if (cards.length <= 3 && cards.every(c => numberKey(c) === numberKey(cards[0]))) {
            if (cards.length === 3) value = 3;
        } else if (cards.length === 5) {
            const role = evaluateRole(cards);
            if (!role) continue;
            value = Math.min(14, rolePlayHan(role)) * 1.8;
        } else continue;
        groups.push({ m, barred: cards.length === 1 && barred(cards[0]),
            majorFinish: cards.length === 1 && cards[0].major, value });
    }
    function cost(m) {
        if (!Number.isNaN(memo[m])) return memo[m];
        let best = Infinity;
        for (const g of groups) if ((m & g.m) === g.m) {
            const rest = m ^ g.m;
            const total = 85 - g.value + (g.barred && rest ? 45 : 0)
                - (!rest && g.majorFinish ? 3 : 0) + cost(rest);
            if (total < best) best = total;
        }
        return (memo[m] = best);
    }
    return { full, cost, maskOf };
}

function oneMoveFinish(s, p) {
    return listMoves(s, p).some(m => m.cards.length === s.players[p].hand.length);
}

// Probability proxy ONLY for a seat that has exactly one unknown card: count
// every publicly possible face with the real rules, including locks and 8-cuts.
function lastCardThreat(s, p, unseen) {
    const q = s.turn;
    if (s.phase !== 'play' || q === p || s.players[q].hand.length !== 1) return 0;
    if (!s.field.kind) return 1;
    if (s.field.kind !== 'normal' || s.field.count !== 1 || !unseen.length) return 0;
    const players = s.players.slice(), trial = { ...s, players };
    players[q] = { ...players[q], hand: [] };
    let hits = 0;
    for (const card of unseen) {
        players[q].hand[0] = card;
        if (checkNormal(trial, q, players[q].hand).ok) hits++;
    }
    return hits / unseen.length;
}

function special(s, p, plan) {
    const hand = s.players[p].hand, phase = s.phase;
    const reply = id => ({ type: phase, id });
    const open = { ...s, phase: 'play', turn: p };
    const openingWin = () => oneMoveFinish(open, p);
    const power = c => s.back ? 21 - c.num : c.num;
    const discardScore = c => -plan.cost(plan.full ^ plan.maskOf([c])) - power(c) * 0.18
        + Number(!c.major && c.num === 15) * 2;
    const bestOf = cards => cards.reduce((best, c) => !best || discardScore(c) > discardScore(best) ? c : best, null);
    if (phase === 'retrieve') {
        if (hand.length >= HAND_LIMIT || openingWin()) return reply(null);
        // Compare EVERY public grave candidate, not just the weakest matching card.
        let gain = 0, id = null;
        const graves = sorted(s.players.flatMap((v, q) => q === p ? [] : v.grave.filter(c => !c.major)));
        for (const c of graves) {
            const combined = [...hand, c], next = planner(combined);
            const delta = plan.cost(plan.full) - next.cost(next.full);
            // A new legal pair can stop one-card opponents even with equal lead count.
            const pair = hand.some(x => numberKey(x) === numberKey(c));
            const benefit = delta + (pair ? 2 : 0) - 1;
            if (benefit > gain) { gain = benefit; id = c.id; }
        }
        return reply(id);
    }
    if (phase === 'exchange' || phase === 'deathSwap') {
        if ((phase === 'exchange' && !s.deck.length) || openingWin()) return reply(null);
        const best = bestOf(hand);
        // A secret replacement is not assumed to be useful. Don't dismantle a
        // complete set/role unless actually discarding an isolated card.
        const loose = best && plan.cost(plan.full) - plan.cost(plan.full ^ plan.maskOf([best])) > 60;
        return reply(loose ? best.id : null);
    }
    if (phase === 'ferry') return reply(bestOf(ferryCandidates(s, p))?.id ?? null);
    if (phase === 'give' || phase === 'trash') {
        if (phase === 'trash' && s.trashKind !== 'death' && hand.length === 1 && hand[0].major) return reply(null);
        const best = bestOf(phase === 'give' ? hand : trashCandidates(s, p));
        if (!best) return reply(null);
        // Only legacy Death resumes with an opponent rather than retaining the lead.
        if (phase === 'trash' && s.trashKind === 'death'
            && plan.cost(plan.full ^ plan.maskOf([best])) > plan.cost(plan.full) + 20) return reply(null);
        return reply(best.id);
    }
    throw new RangeError('No Kraken decision in phase: ' + phase);
}

export function chooseKrakenAction(state, seat, { crimson = false } = {}) {
    return plannedAction(state, seat, crimson ? 'crimson' : 'normal');
}

// The undead duelist models all other seats as rivals, NEVER as allied arms.
export function chooseDuelistAction(state, seat) {
    return plannedAction(state, seat, 'duelist');
}

function plannedAction(state, seat, mode) {
    const s = visible(state, seat), hand = s.players[seat].hand, plan = planner(hand);
    if (s.phase !== 'play') return special(s, seat, plan);
    const moves = listMoves(s, seat), onField = !!s.field.kind;
    const canDraw = !onField && !s.drew && s.deck.length > 0 && hand.length < HAND_LIMIT;
    if (!moves.length) return { type: onField ? 'pass' : canDraw ? 'draw' : 'cede' };
    // A winning move dominates passing, drawing or merely preparing another play.
    const wins = moves.filter(m => m.cards.length === hand.length);
    if (wins.length) {
        const gain = m => m.role ? rolePlayHan(m.role, m.type === 'call') : Number(hand.length === 3);
        return playAction(wins.reduce((a, b) => gain(b) > gain(a) ? b : a));
    }
    const unseen = branches(s, seat);
    let best = null, high = -Infinity;
    const candidates = [];
    const callValues = mode === 'duelist' ? new Map() : null;
    // Four cards are not just four future singles: on another seat's single
    // they can win immediately through a Call. Count legal public outs rather
    // than assuming any particular player holds or will play one.
    function finishCallValue(t, remain) {
        if (remain.length !== 4 || !unseen.length) return 0;
        const key = plan.maskOf(remain);
        if (callValues.has(key)) return callValues.get(key);
        const top = {cards:[]}, probe = {...t,field:{kind:'normal',count:1,plays:[top]}};
        let outs=0;
        for(const c of unseen){
            top.cards=[c];probe.cut=c.num===8;
            if(checkCall(probe,seat,remain).ok) outs++;
        }
        const bonus=Math.min(130, 720*outs/unseen.length);
        callValues.set(key,bonus);return bonus;
    }
    function consider(action, move) {
        const t = visible(s, seat);  // independent simulation of real effects and next seat
        if (move) play(t, seat, action.ids, action.kind);
        else pass(t, seat);
        const remain = t.players[seat].hand;
        let score = -plan.cost(plan.maskOf(remain)) - remain.length * 8;
        if (callValues) score += finishCallValue(t,remain);
        score -= remain.filter(c => !c.major && c.num === 15).length * 3;
        score += (t.han[seat] - s.han[seat]) * 3;
        score -= 170 * lastCardThreat(t, seat, unseen);
        if (t.turn === seat && t.phase === 'play') {
            // The next action is ours, with no intervening unknown replies.
            if (oneMoveFinish(t, seat)) score += 5000;
            else if (!t.field.kind) score += 32;
        } else if (t.turn === seat && ['give','trash'].includes(t.phase)) {
            if (remain.length === 1) score += 5000;
            else score += 42;
        }
        if (!move) score -= 16;
        else if (move.role) score += roleStrength(move.role) * 1.6 + rolePlayHan(move.role, move.type === 'call') * 2;
        else {
            const c = move.cards[0], pressure = s.players.some((pl, q) => q !== seat && pl.hand.length <= 2);
            const power = s.back ? 21 - c.num : c.num;
            score += pressure ? power * 0.5 : -power * 0.25;
            if (c.num === 8) score += 24;
            if (c.num === 12) score += 14;
            if (c.num === 5) score += move.cards.reduce((a, x) => a + (x.major ? 2 : 1), 0) * (pressure ? 9 : 5);
        }
        if (mode !== 'normal') candidates.push({action,score});
        if (score > high) { high = score; best = action; }
    }
    for (const move of moves) consider(playAction(move), move);
    if (onField) consider({ type: 'pass' }, null);
    // On an empty field, an optional draw spends no turn. Consider it only if
    // real unseen cards can improve our expected partition after the extra card.
    if (canDraw && unseen.length && hand.length >= 2) {
        let total = 0;
        for (const c of unseen) {
            const other = planner([...hand, c]);
            total += other.cost(other.full);
        }
        if (total / unseen.length + 8 < plan.cost(plan.full) && high < 1000) return { type: 'draw' };
    }
    if (candidates.length <= 1 || high >= 1000) return best;
    if (mode === 'crimson') return crimsonLookahead(s, seat, unseen, candidates);
    if (mode === 'duelist' && s.players.some(pl => pl.hand.length <= 3))
        return duelLookahead(s, seat, unseen, candidates);
    return best;
}

// All sample worlds are constructed from the same public snapshot. The real
// identities of cards in other hands and in the deck cannot enter this code.
function sampledWorld(s, seat, cards, sample) {
    let seed = (0x9e3779b9 ^ Math.imul(sample + 1, 0x85ebca6b)) >>> 0;
    const pool = [...cards];
    for (let i = pool.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let at = 0;
    const world = visible(s, seat);
    for (const [index, player] of world.players.entries()) {
        if (index === seat) continue;
        const count = player.hand.length;
        player.hand = sorted(pool.slice(at, at + count));
        at += count;
    }
    world.deck = pool.slice(at, at + world.deck.length);
    return world;
}

function executeTrial(s, action) {
    const seat = s.turn;
    return action.type === 'play' ? play(s, seat, action.ids, action.kind).ok
        : (action.type === 'pass' ? pass(s, seat) : cede(s, seat)).ok;
}

function predictedReply(s) {
    const p = s.turn, count = s.players[p].hand.length;
    const moves = listMoves(s, p);
    if (!moves.length) return {type:s.field.kind ? 'pass' : 'cede'};
    const finish = moves.find(m => m.cards.length === count);
    if (finish) return playAction(finish);
    const strength = m => m.cards.length * 32 + (m.role ? roleStrength(m.role) * 2 : 0)
        + (m.cards[0].num === 8 ? 7 : 0) + (m.cards[0].num === 5 ? 4 : 0)
        - (s.back ? 21 - m.cards[0].num : m.cards[0].num) / 4;
    return playAction(moves.reduce((a,b)=>strength(b)>strength(a)?b:a));
}

function trialValue(s, action, seat) {
    if (!executeTrial(s, action)) return 0;
    for (let i = 0; i < 4 && s.phase === 'play'; i++) {
        if (!executeTrial(s, predictedReply(s))) break;
    }
    if (s.phase === 'over' && s.winner != null) {
        if (s.winner === 0) return -220 - s.han[0] * 5;
        return 180 + s.han[s.winner] * 6 + (s.winner === seat ? 12 : 0);
    }
    let v = s.players[0].hand.length * 10 - s.han[0] * 5;
    v -= s.players[seat].hand.length * 6;
    if (s.phase === 'play' && s.turn === 0 && !s.field.kind) v -= 18;
    if (s.phase === 'play' && s.turn === seat && !s.field.kind) v += 12;
    return v;
}

function crimsonLookahead(s, seat, unseen, candidates) {
    // Use a strict cap: this runs inside a live turn mutation, not an offline solver.
    const shortlist = candidates.sort((a,b)=>b.score-a.score).slice(0,4);
    const fallback = shortlist[0].action;
    const needed = s.deck.length + s.players.reduce((n,p,i)=>n+(i===seat?0:p.hand.length),0);
    if (unseen.length < needed) return fallback;
    const worlds = Array.from({length:7},(_,i)=>sampledWorld(s,seat,unseen,i));
    let best = fallback, high = -Infinity;
    for (const {action,score} of shortlist) {
        const v = score * .48 + worlds.reduce((n,w)=>n+trialValue(structuredClone(w),action,seat),0)/worlds.length;
        if (v > high) {high=v;best=action;}
    }
    return best;
}


// Small separate endgame search for an ordinary free-for-all CPU. Do not use
// Crimson's shared victory / human-targeted utility. Compare all candidate
// actions against the SAME four plausible worlds and up to eight more plays.
function duelLookahead(s, seat, unseen, candidates) {
    const shortlist = candidates.sort((a,b)=>b.score-a.score).slice(0,3);
    const needed = s.deck.length + s.players.reduce((n,p,i)=>n+(i===seat?0:p.hand.length),0);
    if (needed > unseen.length) return shortlist[0].action;
    const worlds = Array.from({length:4},(_,i)=>sampledWorld(s,seat,unseen,i));
    let best = shortlist[0].action, high = -Infinity;
    for (const {action,score} of shortlist) {
        let utility = 0;
        for (const w of worlds) {
            const t = structuredClone(w);
            if (!executeTrial(t,action)) continue;
            for (let i=0; i<8 && t.phase==='play'; i++) {
                if (!executeTrial(t,predictedReply(t))) break;
            }
            if (t.phase==='over' && t.winner != null) {
                utility += t.winner===seat ? 220 : -200;
            } else {
                const rivals = t.players.filter((_,i)=>i!==seat);
                utility += 9*Math.min(...rivals.map(pl=>pl.hand.length))
                    - 8*t.players[seat].hand.length + 4*t.han[seat];
                if (t.phase==='play' && !t.field.kind) utility += t.turn===seat ? 18 : -8;
            }
        }
        const v = score*.65 + utility/worlds.length;
        if(v>high){high=v;best=action;}
    }
    return best;
}
