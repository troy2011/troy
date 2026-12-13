// Server clock and stored room state exclusively determine the event.
import {CHRISTMAS_BEGIN, CHRISTMAS_END} from '../public/js/kingdomTable/christmasPrizes.js';
export {CHRISTMAS_BEGIN, CHRISTMAS_END};
export const CHRISTMAS_CHANCE = .50;
const LEGACY_ENCOUNTER_DAY = "2026-12-05";
export const CHRISTMAS_CREW = ['海賊サンタ','赤鼻','青鼻'];
export function christmasEncounter(now, random) {
  return now >= CHRISTMAS_BEGIN && now < CHRISTMAS_END && random() < CHRISTMAS_CHANCE;
}
export const japanDay = now => new Date(now + 9*60*60*1000).toISOString().slice(0,10);
export async function christmasPlayedDay(db, userId, now) {
  if (now < CHRISTMAS_BEGIN || now >= CHRISTMAS_END) return null;
  const day = japanDay(now);
  const played = await db.prepare('SELECT 1 FROM christmas_daily_encounters WHERE user_id=? AND jst_day=?')
    .bind(userId,day).first();
  return played ? day : null;
}
export async function christmasStartDay(db, userId, now, random) {
  if (now < CHRISTMAS_BEGIN || now >= CHRISTMAS_END) return null;
  return !(await christmasPlayedDay(db,userId,now)) && christmasEncounter(now,random) ? japanDay(now) : null;
}
export function appendChristmasStart(statements,db,userId,code,day,mutation) {
  statements.push(db.prepare('INSERT INTO christmas_daily_encounters(user_id,jst_day,code) SELECT ?,?,? '
    +'WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)')
    .bind(userId,day,code,code,mutation));
}
export async function christmasReward(db, room) {
  if (room.christmasEvent !== true || !room.ratedCpuEntry || room.forfeited || room.status !== 'finished' ||
      !room.match?.over || room.members.length !== 4 || !room.members[0]?.id ||
      room.members.slice(1).some(m => m.id)) return null;
  const [own,...opponents] = room.match.chips;
  if (opponents.some(chips => chips === own)) return null;
  const ahead = opponents.filter(chips => chips > own).length;
  const bonus = ahead === 0 ? 100 : ahead === 1 ? 50 : 0;
  if (!bonus) return null;
  // Award for the date the encounter started, even when play crosses midnight.
  const day = room.christmasEncounterDay ?? LEGACY_ENCOUNTER_DAY;
  const paid=await db.prepare('SELECT 1 FROM christmas_daily_bonuses WHERE user_id=? AND jst_day=?')
    .bind(room.members[0].id,day).first();
  return paid ? null : {day,bonus};
}
export function appendChristmasClaim(statements,db,room,day,mutation) {
  statements.push(db.prepare('INSERT INTO christmas_daily_bonuses(user_id,jst_day,code) SELECT ?,?,? '
    +'WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)')
    .bind(room.members[0].id,day,room.code,room.code,mutation));
}
