// All writes travel in the same D1 batch as the accepted room mutation.
// A start records the encounter even if the player never wins it. The row
// is also the one-use receipt, so retries cannot increment a defeat twice.
// SQL identifiers never come from a request; only these two constants can be used.
const krakenLedger = crimson => crimson === true ? 'crimson_kraken_encounters' : 'kraken_encounters';
export const krakenHistory = crimson => crimson === true ? 'crimson_kraken_history' : 'kraken_encounters';
export async function hasKrakenEncounter(db, userId, crimson=false) {
  const row = await db.prepare(`SELECT 1 FROM ${krakenHistory(crimson)} WHERE user_id=? LIMIT 1`).bind(userId).first();
  return Boolean(row);
}

export async function countKrakenDefeats(db, userId, crimson=false) {
  try {
    const row = await db.prepare(`SELECT COUNT(*) AS count FROM ${krakenHistory(crimson)} WHERE user_id=? AND defeated=1`).bind(userId).first();
    return row?.count ?? 0;
  } catch (error) {
    // The account/read path remains available during a rolling migration.
    // Never treat any other storage failure as an empty, confirmed record.
    const missingLedger = new RegExp(String.raw`(?:^|:\s+)no such table:\s+(?:main\.)?${krakenHistory(crimson)}(?:$|:\s*SQLITE_ERROR\b)`,'u');
    if ([error?.message,error?.cause?.message].some(message => missingLedger.test(message ?? ''))) return 0;
    throw error;
  }
}

export function appendKrakenStartStatement(statements, db, {userId, code, mutation, crimson=false}) {
  statements.push(db.prepare(`
    INSERT INTO ${krakenLedger(crimson)}(user_id,code)
    SELECT ?,? WHERE EXISTS(
      SELECT 1 FROM rooms WHERE code=? AND mutation=?
        AND json_extract(state,'$.owner')=?
        AND json_extract(state,'$.kraken')=1
        AND COALESCE(json_extract(state,'$.crimsonKraken'),0)=?
        AND json_extract(state,'$.status') IN ('playing','finished')
    )
    ON CONFLICT(user_id,code) DO NOTHING
  `).bind(userId,code,code,mutation,userId,Number(crimson)));
}

export function appendKrakenDefeatStatement(statements, db, {userId, code, mutation, crimson=false}) {
  statements.push(db.prepare(`
    UPDATE ${krakenLedger(crimson)} SET defeated=1
    WHERE user_id=? AND code=? AND defeated=0
      AND EXISTS (
        SELECT 1 FROM rooms r
          JOIN json_each(r.state,'$.members') player
          JOIN json_each(r.state,'$.match.chips') own ON own.key=player.key
        WHERE r.code=? AND r.mutation=?
          AND json_extract(r.state,'$.owner')=?
          AND json_extract(player.value,'$.id')=?
          AND json_extract(r.state,'$.kraken')=1
          AND COALESCE(json_extract(r.state,'$.crimsonKraken'),0)=?
          AND json_extract(r.state,'$.status')='finished'
          AND json_extract(r.state,'$.match.over')=1
          AND COALESCE(json_extract(r.state,'$.forfeited'),0)=0
          AND NOT EXISTS (
            SELECT 1 FROM json_each(r.state,'$.match.chips') other
            WHERE other.key<>own.key AND other.value>=own.value
          )
      )
  `).bind(userId,code,code,mutation,userId,userId,Number(crimson)));
}
