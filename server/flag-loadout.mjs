import {christmasSlayerFlag} from '../public/js/kingdomTable/christmasPrizes.js';
import {countChristmasWins} from './christmas-prizes.mjs';
import {collectibleFlags,krakenSlayerFlag,crimsonKrakenSlayerFlag} from '../public/js/kingdomTable/roleFlags.js';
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
export async function equipFlag(db, userId, id, ownerId) {
  if (id === null) {
    await db.prepare('DELETE FROM flag_loadouts WHERE user_id=?').bind(userId).run();
    return {flagId:null};
  }
  if (id === troyFlag.id) {
    if (!hasTroyFlag(userId,ownerId)) return {error:403};
  } else if (id === christmasSlayerFlag.id) {
    if (await countChristmasWins(db,userId) < christmasSlayerFlag.goal) return {error:409};
  } else if (id === crimsonKrakenSlayerFlag.id) {
    if (await countKrakenDefeats(db,userId,true) < crimsonKrakenSlayerFlag.goal) return {error:409};
  } else if (id === krakenSlayerFlag.id) {
    if (await countKrakenDefeats(db,userId) < krakenSlayerFlag.goal) return {error:409};
  } else {
    const flag = collectibleFlags.find(f => f.id === cleanFlagId(id));
    if (!flag) return {error:400};
    const {cpu,online} = await flagMatchRecords(db, userId);
    const count = flag.pvpOnly ? (online[id] ?? 0) : (cpu[id] ?? 0) + (flag.secret ? (online[id] ?? 0) : 0);
    if (count < flag.goal) return {error:409};
  }
  await db.prepare('INSERT INTO flag_loadouts(user_id,flag_id) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET flag_id=excluded.flag_id').bind(userId,id).run();
  return {flagId:id};
}
