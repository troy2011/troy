// Sites-only hidden flag; the shared card and score rules are unchanged.
import { HAND_LIMIT } from './rules.js?v=173-death-1';
import { matchSpecialRoleKey } from './roleRecordKey.js?v=173-death-1';

export const AGAINST_TIDE_KEY = 'against-the-tide';

export function rememberAgainstTideOpening(round) {
    // Use game ranks: Major Arcana 0–10 qualify; minor A is rank 15.
    round.againstTideOpening = round.players.map(({hand}) =>
        hand.length === HAND_LIMIT && hand.every(card => Number.isInteger(card?.num) && card.num >= 0 && card.num <= 10));
}

export function awardAgainstTide(round) {
    if (Number.isInteger(round.winner) && round.againstTideOpening?.[round.winner] === true)
        round.events.push({type:'secretAchievement', by:round.winner, secretId:AGAINST_TIDE_KEY});
}

export function sitesMatchSpecialRoleKey(event) {
    return event?.type === 'secretAchievement' && event.secretId === AGAINST_TIDE_KEY
        ? AGAINST_TIDE_KEY : matchSpecialRoleKey(event);
}
