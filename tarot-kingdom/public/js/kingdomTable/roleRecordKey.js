import { roleRank } from './rules.js?v=173-death-1';

export const JUSTICE_EXECUTION_KEY = 'justice-execution';
export const JUSTICE_EXECUTION_NAME = 'パイレーツ・コード';
export const TEMPERANCE_CLEAR_KEY = 'temperance-clear';
export const TEMPERANCE_CLEAR_NAME = 'クリスニング';
export const TRIPLET_KEY = 'triplet';
export const TRIPLET_NAME = 'スリーカード';
export const FIVE_CARD_FINISH_KEY = 'five-card-finish';
export const FIVE_CARD_FINISH_NAME = 'フルセイル';
export const NO_QUARTER_WIN_KEY = 'no-quarter-win';
export const MATCH_SPECIAL_NAMES = Object.freeze({
    'broadside':'ブロードサイド', 'double-broadside':'ダブルブロードサイド', [NO_QUARTER_WIN_KEY]:'ノー・クォーター', 'plunder-and-burn':'プランダー＆バーン'
});
export const WEIGH_ANCHOR_KEY = 'weigh-anchor';
export function matchSpecialRoleKey(event) {
    if (event?.type === 'secretAchievement' && ['sink-or-swim','no-prey-no-pay','davy-jones-locker',WEIGH_ANCHOR_KEY,'keelhaul','feed-the-fish','marooned'].includes(event.secretId)) return event.secretId;
    if (event?.type === 'finalTrumpFlag') return 'final-trump';
    if (event?.type === 'careeningFlag') return 'careening';
    if (event?.type === 'broadsideHan') return event.add === 6 ? 'double-broadside' : 'broadside';
    if (event?.type === 'noQuarterWin') return NO_QUARTER_WIN_KEY;
    if (event?.type === 'plunderAndBurn') return 'plunder-and-burn';
    return null;
}
export function namedHanRoleKey(event) {
    if (event?.type === 'justiceHan') return JUSTICE_EXECUTION_KEY;
    if (event?.type === 'temperanceHan') return TEMPERANCE_CLEAR_KEY;
    if (event?.type === 'tripletHan') return TRIPLET_KEY;
    if (event?.type === 'fiveCardFinishHan') return FIVE_CARD_FINISH_KEY;
    return null;
}

export const PIECE_OF_EIGHT_KEY = 'piece-of-eight';
export const PIECE_OF_EIGHT_NAME = 'ピース・オブ・エイト';

// Only trusted engine events may award the opening role.
export function openingRoleKey(event) {
    return event?.type === 'win' && (event.openingWin === 'odd' || event.openingWin === 'even')
        ? PIECE_OF_EIGHT_KEY : null;
}
export function openingRoleName(parity) {
    return PIECE_OF_EIGHT_NAME + (parity === 'odd' ? '（奇数揃い）' : parity === 'even' ? '（偶数揃い）' : '');
}

export const LEGACY_ROLE_RECORD = Object.freeze({straight:'1', flush:'2', fullHouse:'3', elemental:'4', five:'7', world:'5', highElemental:'2'});

// IDs are stable for practice saves and server history, independent of displayed names.
export function roleRecordKey(role) {
    if (!role || !Array.isArray(role.tb)) return null;
    const rank = roleRank(role);
    return Number.isInteger(rank) && rank >= 1 && rank <= 8 ? String(rank) : null;
}
