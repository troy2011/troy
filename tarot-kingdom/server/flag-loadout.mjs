import {christmasSlayerFlag} from '../public/js/kingdomTable/christmasPrizes.js';
import {countChristmasWins} from './christmas-prizes.mjs';
import {raidGyotakuFlag,matchFlagCount,collectibleFlags,krakenSlayerFlag,crimsonKrakenSlayerFlag} from '../public/js/kingdomTable/roleFlags.js';
import {troyFlag} from '../public/js/kingdomTable/privateFlags.js';
import {flagMatchRecords} from './flag-records.mjs';
import {countKrakenDefeats} from './kraken-records.mjs';
export const cleanFlagId = id => typeof id === 'string' && collectibleFlags.some(flag => flag.id === id) ? id : null;
export const hasTroyFlag = (userId, ownerId) => typeof ownerId === 'string' && ownerId.length > 0 && userId === ownerId;
export const visibleFlagId = (id, userId, ownerId) => id === troyFlag.id
  ? (hasTroyFlag(userId,ownerId) ? id : null) : cleanFlagId(id);
export async function flagIdFor(db, userId, ownerId) {
  const row = await db.prepare('SELECT flag_id AS flagId FROM flag_loadouts WHERE user_id=?').bind(userId).first();
  return visibleFlagId(row?.flagId,userId,ownerId);
}
export async function raidTopFinishes(db,userId) {
  // Keep previously earned ties. A verified final blow unlocks the same flag,
  // including the just-finished raid, without updating anyone's equipment.
  const row=await db.prepare(`SELECT COUNT(*) AS wins FROM (
    SELECT a.threshold FROM kraken_raid_top_finishes a JOIN kraken_raid_milestones m ON m.threshold=a.threshold
      WHERE a.user_id=?1 AND m.level<=(SELECT legacy_through_level FROM kraken_raid_victory_policy WHERE id=1)
    UNION
    SELECT threshold FROM kraken_raid_victory_claims WHERE user_id=?1 AND flag=1
    UNION
    SELECT m.threshold FROM kraken_raid_milestones m
    JOIN rooms r ON r.code=m.finishing_room
    JOIN json_each(r.state,'$.members') seat ON seat.key=json_extract(r.state,'$.raid.finale.hit.by')
    WHERE m.level<=(SELECT legacy_through_level FROM kraken_raid_victory_policy WHERE id=1)
      AND m.defeated_at IS NOT NULL AND json_extract(r.state,'$.raid.finale.kind')='victor'
      AND json_extract(r.state,'$.raid.finale.at')=m.defeated_at
      AND json_extract(r.state,'$.raid.day')='raid-'||m.threshold
      AND json_extract(seat.value,'$.id')=?1
  )`).bind(userId).first();
  return row.wins;
}
export async function equipFlag(db, userId, id, ownerId) {
  if (id === null) {
    await db.prepare('DELETE FROM flag_loadouts WHERE user_id=?').bind(userId).run();
    return {flagId:null};
  }
  if (id === troyFlag.id) {
    if (!hasTroyFlag(userId,ownerId)) return {error:403};
  } else if (id === raidGyotakuFlag.id) {
    if (await raidTopFinishes(db,userId) < raidGyotakuFlag.goal) return {error:409};
  } else if (id === christmasSlayerFlag.id) {
    if (await countChristmasWins(db,userId) < christmasSlayerFlag.goal) return {error:409};
  } else if (id === crimsonKrakenSlayerFlag.id) {
    if (await countKrakenDefeats(db,userId,true) < crimsonKrakenSlayerFlag.goal) return {error:409};
  } else if (id === krakenSlayerFlag.id) {
    if (await countKrakenDefeats(db,userId) < krakenSlayerFlag.goal) return {error:409};
  } else {
    const flag = collectibleFlags.find(f => f.id === cleanFlagId(id));
    if (!flag) return {error:400};
    if (matchFlagCount(flag,await flagMatchRecords(db,userId)) < flag.goal) return {error:409};
  }
  await db.prepare('INSERT INTO flag_loadouts(user_id,flag_id) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET flag_id=excluded.flag_id').bind(userId,id).run();
  return {flagId:id};
}

export async function ownedMatchFlagCount(db,userId,ownerId){
  const [roles,ordinary,crimson,christmas,raid]=await Promise.all([
    flagMatchRecords(db,userId),countKrakenDefeats(db,userId),countKrakenDefeats(db,userId,true),
    countChristmasWins(db,userId),raidTopFinishes(db,userId),
  ]);
  const boss=new Map([[krakenSlayerFlag.id,ordinary],[crimsonKrakenSlayerFlag.id,crimson],
    [christmasSlayerFlag.id,christmas],[raidGyotakuFlag.id,raid]]);
  return collectibleFlags.filter(f=>(boss.get(f.id)??matchFlagCount(f,roles))>=f.goal).length+Number(hasTroyFlag(userId,ownerId));
}
