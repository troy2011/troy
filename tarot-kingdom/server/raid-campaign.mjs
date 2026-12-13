// A community campaign and an individual four-minute voyage are different clocks.
export const raidStoryOutcome=(hp,now,deadline)=>hp<=0?'saved':now>=deadline?'fallen':null;

export function stampWinningHit(db,raid,at,code,mutation){
  return db.prepare(`UPDATE kraken_raid_milestones SET defeated_at=?,finishing_room=?
    WHERE threshold=? AND defeated_at IS NULL AND ? < ?
    AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)
    AND ?<=(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day=?)`)
    .bind(at,raid.finale?.kind==='victor'?code:null,raid.milestone,at,raid.closesAt,code,mutation,raid.maxHp,raid.day);
}

export async function campaignEdge(db,raid,now){
  const row=await db.prepare('SELECT defeated_at,finishing_room FROM kraken_raid_milestones WHERE threshold=?').bind(raid.milestone).first();
  if(row?.defeated_at!=null)return {outcome:'saved',at:row.defeated_at,finishingRoom:row.finishing_room};
  return now>=raid.closesAt?{outcome:'fallen',at:raid.closesAt}:null;
}

// Expose only public game names, and never infer a final hitter from a rank.
// The milestone's guarded finishing-room/time pair identifies the exact shot.
export async function raidVictoryNotice(db,window,hiddenProfileId=null){
  const row=await db.prepare(`SELECT m.defeated_at,r.state FROM kraken_raid_milestones m
    LEFT JOIN rooms r ON r.code=m.finishing_room WHERE m.threshold=?`).bind(window.milestone).first();
  let room;
  try{room=row?.state?JSON.parse(row.state):null;}catch{}
  const finale=room?.raid?.finale, by=finale?.hit?.by;
  const shooter=row?.defeated_at!=null&&finale?.kind==='victor'&&finale.at===row.defeated_at&&
    room.raid.day===window.day&&Number.isInteger(by)&&by>=0 ? room.members?.[by] : null;
  const safeName=name=>typeof name==='string' ? name.trim().slice(0,16) : '';
  const finisher=shooter?.id&&shooter.id!==hiddenProfileId ? safeName(shooter.name) : '';
  const {results:leaders}=await db.prepare(`WITH scores AS (
    SELECT user_id,MAX(name) AS name,SUM(cannon_damage) AS damage
    FROM kraken_raid_runs WHERE jst_day=? AND user_id IS NOT ?
    GROUP BY user_id HAVING SUM(cannon_damage)>0
  )
  SELECT name,COUNT(*) OVER() AS tied FROM scores
    WHERE damage=(SELECT MAX(damage) FROM scores) ORDER BY user_id LIMIT 3`)
    .bind(window.day,hiddenProfileId).all();
  const topNames=leaders.map(l=>safeName(l.name)).filter(Boolean);
  return {level:window.level,crimson:window.crimson,
    ...(finisher?{finisher}:{}),
    ...(topNames.length?{topNames,topCount:leaders[0].tied}:{})};
}

// All amounts and eligible flag recipients are derived from the authoritative
// completion and damage ledger, never from values submitted by the client.
const prizeRows=`WITH campaign AS (
  SELECT m.threshold,m.level,m.max_hp,m.defeated_at,r.state
  FROM kraken_raid_milestones m LEFT JOIN rooms r ON r.code=m.finishing_room
  WHERE m.level=?1 AND m.defeated_at IS NOT NULL AND m.max_hp>0
), scores AS (
  SELECT a.user_id,SUM(a.cannon_damage) AS damage FROM kraken_raid_runs a JOIN campaign c
    ON a.jst_day='raid-'||c.threshold GROUP BY a.user_id HAVING SUM(a.cannon_damage)>0
), prize AS (
  SELECT c.threshold,?2 AS user_id,MAX(1,MIN(100,CAST(s.damage*100.0/c.max_hp AS INTEGER))) AS points,
    CASE WHEN ?2=(SELECT user_id FROM scores WHERE user_id IS NOT ?3 ORDER BY damage DESC,user_id LIMIT 1)
      OR (json_extract(c.state,'$.raid.finale.kind')='victor'
        AND json_extract(c.state,'$.raid.finale.at')=c.defeated_at
        AND json_extract(c.state,'$.raid.day')='raid-'||c.threshold
        AND EXISTS(SELECT 1 FROM json_each(c.state,'$.members') seat
          WHERE seat.key=json_extract(c.state,'$.raid.finale.hit.by') AND json_extract(seat.value,'$.id')=?2))
      THEN 1 ELSE 0 END AS flag
  FROM campaign c JOIN scores s ON s.user_id=?2 WHERE ?2 IS NOT ?3
)`;
export async function readRaidVictoryPrize(db,level,userId,hiddenProfileId=null){
  if(!userId)return null;
  const r=await db.prepare(prizeRows+` SELECT p.points,p.flag,c.points AS claimed
    FROM prize p LEFT JOIN kraken_raid_victory_claims c ON c.threshold=p.threshold AND c.user_id=p.user_id`)
    .bind(level,userId,hiddenProfileId).first();
  return r?{points:r.claimed??r.points,flag:r.flag===1,claimed:r.claimed!=null}:null;
}
export async function claimRaidVictoryPrize(db,level,userId,hiddenProfileId=null){
  if(!Number.isInteger(level)||level<1||level>999999999)return null;
  await db.prepare(prizeRows+` INSERT INTO kraken_raid_victory_claims(threshold,user_id,points,flag)
    SELECT threshold,user_id,points,flag FROM prize WHERE 1
    ON CONFLICT(threshold,user_id) DO NOTHING`).bind(level,userId,hiddenProfileId).run();
  const r=await db.prepare(`SELECT c.points,c.flag,w.gold FROM kraken_raid_victory_claims c
    JOIN kraken_raid_milestones m ON m.threshold=c.threshold JOIN avatar_wallets w ON w.user_id=c.user_id
    WHERE m.level=? AND c.user_id=?`).bind(level,userId).first();
  return r?{points:r.points,flag:r.flag===1,balance:r.gold}:null;
}
