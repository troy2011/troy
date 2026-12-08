import {cleanShipId,EQUIPPED_SHIP_SQL} from './ship-shop.mjs';
import {troyFlag} from '../public/js/kingdomTable/privateFlags.js';
import {cleanFlagId,hasTroyFlag} from './flag-loadout.mjs';

export async function readRatingLeaderboard(db, hiddenProfileId = null, troyFlagOwnerId = null) {
  const { results } = await db.prepare(`
    WITH peaks AS (
      SELECT user_id, MAX(MAX(previous, rating)) AS high FROM rating_results GROUP BY user_id
    ), scored AS (
      SELECT p.user_id,p.name,p.rating AS currentRating,p.games,MAX(p.rating,COALESCE(peaks.high,p.rating)) AS peakRating,
        (SELECT w.equipped_avatar_id FROM avatar_wallets w
         JOIN avatar_ownership o ON o.user_id=w.user_id AND o.avatar_id=w.equipped_avatar_id
         WHERE w.user_id=p.user_id) AS avatarId,
        ${EQUIPPED_SHIP_SQL} AS shipId,
        (SELECT f.flag_id FROM flag_loadouts f WHERE f.user_id=p.user_id) AS flagId
      FROM profiles p LEFT JOIN peaks ON peaks.user_id=p.user_id
      WHERE (p.games > 0 OR peaks.user_id IS NOT NULL) AND (?1 IS NULL OR p.user_id <> ?1)
    )
    SELECT user_id AS userId,name,avatarId,shipId,flagId,currentRating,games,peakRating,RANK() OVER (ORDER BY peakRating DESC) AS rank
    FROM scored ORDER BY peakRating DESC,user_id LIMIT 100
  `).bind(hiddenProfileId || null).all();
  return { entries: results.map(({userId,name,avatarId,shipId,flagId,currentRating,games,peakRating,rank}) => ({
    name: name && !name.includes('@') ? name : '旅人',
    avatarId: Number.isInteger(avatarId) && avatarId >= 0 && avatarId <= 21 ? avatarId : null,
    shipId: cleanShipId(shipId),
    flagId: cleanFlagId(flagId),
    // An equipped flag is public; account identity and the right to equip stay private.
    ...(flagId===troyFlag.id && hasTroyFlag(userId,troyFlagOwnerId) ? {publicTroyFlag:true} : {}),
    currentRating,games,peakRating,rank
  })) };
}
