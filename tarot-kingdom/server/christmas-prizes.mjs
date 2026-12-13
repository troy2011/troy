import { christmasShipId, christmasShipWinGoal } from '../public/js/kingdomTable/christmasPrizes.js';
export const CHRISTMAS_SHIP_RECEIPT = 'christmas-2026-ten-wins';
// Settled results also include early wins without a bonus receipt. Require a
// genuine, outright first place, never 2nd place or a shared win.
const WIN_COUNT = `
    SELECT COUNT(*) AS n FROM rating_results rr JOIN rooms r ON r.code=rr.code
    WHERE rr.user_id=?1 AND json_extract(r.state,'$.members[0].id')=?1
      AND json_type(r.state,'$.christmasEvent')='true'
      AND json_type(r.state,'$.ratedCpuEntry')='true'
      AND json_extract(r.state,'$.status')='finished'
      AND COALESCE(json_extract(r.state,'$.forfeited'),0)=0
      AND json_type(r.state,'$.match.over')='true'
      AND json_array_length(r.state,'$.members')=4
      AND json_type(r.state,'$.members[1].id')='null'
      AND json_type(r.state,'$.members[2].id')='null'
      AND json_type(r.state,'$.members[3].id')='null'
      AND json_extract(r.state,'$.match.chips[0]') > json_extract(r.state,'$.match.chips[1]')
      AND json_extract(r.state,'$.match.chips[0]') > json_extract(r.state,'$.match.chips[2]')
      AND json_extract(r.state,'$.match.chips[0]') > json_extract(r.state,'$.match.chips[3]')
`;
export async function countChristmasWins(db,userId) {
  const row=await db.prepare(WIN_COUNT).bind(userId).first();
  return row?.n??0;
}
// Use the same authoritative win query for legacy backfill and the atomic
// finish batch. A stale mutation must not be able to award a ship.
function shipGrant(db,userId,guard=[]){
  return db.prepare(`
    INSERT INTO ship_ownership(user_id,ship_id,mutation,applied)
    SELECT ?1,?2,?3,1
    WHERE NOT EXISTS(SELECT 1 FROM ship_ownership WHERE user_id=?1 AND ship_id=?2)
      AND (${WIN_COUNT}) >= ?4
      ${guard.length ? 'AND EXISTS(SELECT 1 FROM rooms WHERE code=?5 AND mutation=?6)' : ''}
    ON CONFLICT(user_id,ship_id) DO NOTHING
  `).bind(userId,christmasShipId,CHRISTMAS_SHIP_RECEIPT,christmasShipWinGoal,...guard);
}
export function appendChristmasShipGrant(statements,db,userId,code,mutation){
  statements.push(shipGrant(db,userId,[code,mutation]));
}
export async function ensureChristmasShip(db,userId){
  await shipGrant(db,userId).run();
}
