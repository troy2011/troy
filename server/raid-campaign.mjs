// A community campaign and an individual four-minute voyage are different clocks.
export const raidStoryOutcome=(hp,now,deadline)=>hp<=0?'saved':now>=deadline?'fallen':null;

export function stampWinningHit(db,raid,at,code,mutation){
  return db.prepare(`UPDATE kraken_raid_milestones SET defeated_at=?
    WHERE threshold=? AND defeated_at IS NULL AND ? < ?
    AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)
    AND ?<=(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day=?)`)
    .bind(at,raid.milestone,at,raid.closesAt,code,mutation,raid.maxHp,raid.day);
}

export async function campaignEdge(db,raid,now){
  const row=await db.prepare('SELECT defeated_at FROM kraken_raid_milestones WHERE threshold=?').bind(raid.milestone).first();
  if(row?.defeated_at!=null)return {outcome:'saved',at:row.defeated_at};
  return now>=raid.closesAt?{outcome:'fallen',at:raid.closesAt}:null;
}
