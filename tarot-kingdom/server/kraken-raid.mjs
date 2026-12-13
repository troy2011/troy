import {raidCollectionLoadout,raidOilStock} from './raid-collection.mjs';
import {settleBroadsideDamage} from './raid-broadside.mjs';
import {startsRaidLv2,RAID_LV2_TUNING} from './raid-level-two.mjs';
import {availableFleetShip,fleetShotPercent,useFleetSkill} from './raid-fleet.mjs';
import {competitionJackpotActive,competitionReward,settleCrewPrize} from './raid-competition.mjs';
import {campaignEdge,raidStoryOutcome,raidVictoryNotice,readRaidVictoryPrize,stampWinningHit} from './raid-campaign.mjs';
import {RAID_OIL_MS,RAID_OIL_NOTICE,raidOilEnough,oilExpiry,raidSeatLeft,raidOilDay,chargeOil} from './raid-oil.mjs';
import {advanceRaidClock,raidClockExpiry,retreatForRaidClock,expirePersonalOil,raidClockSnapshot} from './raid-clock.mjs';
import {raidEncounterReward,raidJackpotReward} from './raid-encounters.mjs';
import { CHIP_RULES } from '../public/js/kingdomTable/match.js';
import { startVictoryJackpot, startGame, tick, viewRoom, skipDepartedRaidSeats, random } from './game.mjs';
import { raidDamage, raidDamageAt, raidHitDamage, RAID_CANNON_V2, RAID_LIGHT_DAMAGE, RAID_HEAVY_DAMAGE, raidComboBonus, RAID_CANNON_FIELD, raidFieldShots } from './raid-damage.mjs';
export {raidDamage} from './raid-damage.mjs';
import { shipIdFor, raidShipMultiplier } from './ship-shop.mjs';
import { avatarIdFor } from './avatar-shop.mjs';
import { flagIdFor } from './flag-loadout.mjs';
import { cardBackIdFor } from './card-back-shop.mjs';

const DAY_MS=86_400_000, RAID_OPEN_MS=7*DAY_MS, FIRST_NORMAL_WINS=10, RANKED_WINS_FACTOR=3;
const RECOVERY_DAYS=3;
export const RAID_ENTRY_PAUSED='新規出航を一時休止中です。出航中の対戦は続けられます。';
const LEGACY_BASE_HP=3000, LEGACY_HP_PER_LEVEL=500, BASE_HP=15000, HP_PER_LEVEL=5000, CRIMSON_WINS_PER_RAID=5;
// Keep existing ordinary scope IDs stable; disjoint IDs keep both raid ledgers isolated.
const CRIMSON_SCOPE=100_000_000;
const normalDefeats=`SELECT COUNT(DISTINCT k.code) AS n FROM kraken_encounters k
  WHERE k.defeated=1 AND NOT EXISTS (
    SELECT 1 FROM crimson_kraken_history c WHERE c.code=k.code AND c.user_id=k.user_id
  )`;
const crimsonDefeats='SELECT COUNT(DISTINCT code) AS n FROM crimson_kraken_history WHERE defeated=1';
const lastThreshold=`MAX(COALESCE((SELECT MAX(threshold) FROM kraken_raid_milestones WHERE threshold<${CRIMSON_SCOPE}),0),COALESCE((SELECT baseline_threshold FROM kraken_raid_launch WHERE id=1),0))`;
const normalTarget=`COALESCE(
  (SELECT next_threshold FROM kraken_raid_normal_targets WHERE previous_threshold=${lastThreshold}),
  CASE WHEN NOT EXISTS(SELECT 1 FROM kraken_raid_milestones WHERE threshold<${CRIMSON_SCOPE})
    THEN ${lastThreshold}+${FIRST_NORMAL_WINS} END)`;
const lastCrimsonThreshold=`MAX(COALESCE((SELECT MAX(threshold)-${CRIMSON_SCOPE} FROM kraken_raid_milestones WHERE threshold>${CRIMSON_SCOPE}),0),COALESCE((SELECT crimson_baseline_threshold FROM kraken_raid_launch WHERE id=1),0))`;
const milestoneOrder='opened_at DESC, level DESC, threshold DESC';
const lastLevel='(SELECT COALESCE(MAX(level),0) FROM kraken_raid_milestones)';
const outstandingRaid=`m.opened_at+?>?
  AND m.max_hp>(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day='raid-'||m.threshold)`;
const liveRaidConditions=`m.defeated_at IS NULL AND ${outstandingRaid}`;
export const ordinaryKrakenOpenGuard=`NOT EXISTS(SELECT 1 FROM kraken_raid_milestones m WHERE ${liveRaidConditions})`;
export const ordinaryKrakenGuardArgs=now=>[RAID_OPEN_MS,now];
export async function ordinaryKrakenCanAppear(db,now,hiddenProfileId=null){
  await refreshNextRaid(db,now,hiddenProfileId);
  return (await db.prepare(`SELECT ${ordinaryKrakenOpenGuard} AS allowed`).bind(...ordinaryKrakenGuardArgs(now)).first()).allowed===1;
}

// Keep the target immutable once the last ordinary raid has ended. A win
// snapshots in its settlement batch; expiry snapshots on the first server check.
export function pinNextNormalRaid(db,now,hiddenProfileId=null){
  return db.prepare(`INSERT OR IGNORE INTO kraken_raid_normal_targets(previous_threshold,next_threshold)
    SELECT m.threshold,m.threshold+COALESCE(NULLIF(
      (SELECT MIN(100,COUNT(*)) FROM profiles p WHERE p.user_id IS NOT ?
        AND (p.games>0 OR EXISTS(SELECT 1 FROM rating_results rr WHERE rr.user_id=p.user_id)))
      * ${RANKED_WINS_FACTOR},0),${FIRST_NORMAL_WINS})
    FROM kraken_raid_milestones m
    WHERE m.threshold<${CRIMSON_SCOPE} AND m.threshold=${lastThreshold}
      AND (m.defeated_at IS NOT NULL OR NOT (${outstandingRaid}))
      AND NOT EXISTS(SELECT 1 FROM kraken_raid_normal_targets WHERE previous_threshold=m.threshold)`)
    .bind(hiddenProfileId,...ordinaryKrakenGuardArgs(now));
}
function refreshNextRaid(db,now,hiddenProfileId){
  return db.batch([pinNextNormalRaid(db,now,hiddenProfileId),openNextRaid(db,now)]);
}

// Count once per room and allocate a level and its HP atomically.
export function openNextRaid(db,now) {
  return db.prepare(`WITH candidates AS (
    SELECT ${normalTarget} AS next_id,0 AS priority
    WHERE (${normalDefeats})>=${normalTarget}
    UNION ALL
    SELECT ${CRIMSON_SCOPE}+${lastCrimsonThreshold}+${CRIMSON_WINS_PER_RAID},1
    WHERE (${crimsonDefeats})>=${lastCrimsonThreshold}+${CRIMSON_WINS_PER_RAID}
  )
    INSERT INTO kraken_raid_milestones(threshold,opened_at,level,max_hp)
    SELECT next_id, ?, ${lastLevel}+1, ?+?*${lastLevel} FROM candidates
    WHERE ${ordinaryKrakenOpenGuard} ORDER BY priority LIMIT 1`)
    .bind(now,BASE_HP,HP_PER_LEVEL,...ordinaryKrakenGuardArgs(now));
}
export async function raidWindow(db,now,scope=null,hiddenProfileId=null) {
  if(scope===null)await refreshNextRaid(db,now,hiddenProfileId);
  const key=/^raid-([1-9][0-9]{0,8})$/.exec(scope??'');
  if(scope!==null&&!key)return null;
  const row=key
    ? await db.prepare('SELECT threshold,opened_at,level,max_hp,defeated_at FROM kraken_raid_milestones WHERE threshold=?').bind(Number(key[1])).first()
    : await db.prepare(`SELECT threshold,opened_at,level,max_hp,defeated_at FROM kraken_raid_milestones ORDER BY ${milestoneOrder} LIMIT 1`).first();
  if(!row)return null;
  return {day:'raid-'+row.threshold,milestone:row.threshold,closesAt:row.opened_at+RAID_OPEN_MS,maxHp:row.max_hp,level:row.level,crimson:row.threshold>CRIMSON_SCOPE};
}

function assistedHitDamage(damage,percent){
  return raidHitDamage(damage+Math.max(1,Math.floor(damage*percent/100)));
}

function fleetCannonBonus(room,event,fieldAmount,shot,exact){
  const ship=availableFleetShip(room,event.by);
  const percent=ship && fleetShotPercent(ship,event,fieldAmount,shot,room.match.round.players?.[event.by]?.hand?.length);
  if(!percent || exact<=0)return 0;
  useFleetSkill(room,event.by);
  event.raidShipPerk=ship;
  return Math.max(1,Math.floor(exact*percent/100));
}

// Count only new authoritative events. A clear pays for its winning normal
// play, not for passing itself, an automatic opening card, or a role already fired.
// Read the other crews' ledger before preparing the deal. The returned predicate
// revalidates that decision inside the same batch that writes this room and pays it.
export async function prepareFinishingHit(db,room,events,at,actionAt=at){
  const raid=room.raid;
  if(!raid.competitive || !raid.competition)return {sql:'',args:[]};
  const shots=events.filter(e=>e.raidDamage>0);
  if(!shots.length)return {sql:'',args:[]};
  const total=room.members.reduce((sum,m,i)=>sum+(m.id?raidDamageAt(raid,i):0),0);
  const otherSql='SELECT COALESCE(SUM(cannon_damage),0) AS other FROM kraken_raid_runs WHERE jst_day=? AND code<>?';
  const args=[raid.day,room.code];
  const {other}=await db.prepare(otherSql).bind(...args).first();
  if(other+total<raid.maxHp)return {sql:' AND ('+otherSql+')+?<?',args:[...args,total,raid.maxHp]};
  let credited=other+total-shots.reduce((sum,e)=>sum+e.raidDamage,0),lethal;
  for(const shot of shots){
    if(lethal){raid.cannonTotals[shot.by]-=shot.raidDamage;continue;}
    credited+=shot.raidDamage;
    if(credited>=raid.maxHp)lethal=shot;
  }
  if(lethal){
    const prior=raidClockSnapshot(room,actionAt);
    // The prior action already accounted for its oil. An offline reader can
    // resolve it late; the new JP is first playable at the commit, not the timeout.
    raid.clock={totalMs:prior.totalMs,remainingMs:prior.remainingMs};
    const history=room.match.round.events;
    const play=lethal.type==='play'?lethal:history.slice(0,history.indexOf(lethal)).findLast(e=>e.type==='play'&&e.by===lethal.by);
    const card=play?.cards?.[0];
    const hit={by:lethal.by,damage:lethal.raidDamage,dedicated:Boolean(lethal.raidIntercept||lethal.raidShipPerk),
      ...(lethal.kind==='role'||lethal.kind==='call'?{roleImpact:true}:{}),
      ...(card?{impactCard:{suit:card.suit,major:!!card.major}}:{})};
    startVictoryJackpot(room,at,hit,credited);
    advanceRaidClock(room,at,prior,'next',[]);
  }
  return {sql:' AND ('+otherSql+')=?',args:[...args,other]};
}

export function creditRaidCannon(room,from,damageRoll=random) {
  if(room.raid.finale)return false;
  const events=room.match.round.events;
  const raid=room.raid;
  const bases=[...(raid.cannonBases??[raid.cannonBase??0])];
  const totals=room.members.map((_,i)=>raidDamageAt(raid,i));
  const tuned=raid.cannonRules===RAID_CANNON_V2;
  const streaks=tuned?[...(raid.cannonStreaks??[])]:null;
  const canFire=seat=>!!room.members[seat]?.id&&!raidSeatLeft(room,seat);
  const fleet=raid.competitive && raid.fleetVersion===1;
  if(raid.cannonRules===RAID_CANNON_FIELD){
    let hit=false;
    for(const [event,amount,shot] of raidFieldShots(events,from,canFire,fleet)){
      if(event.raidSubmerged || fleet && Object.hasOwn(event,'raidDamage'))continue;
      const seat=event.by,base=bases[seat]??0;
      const mult=raid.multipliers?.[seat]??raid.multiplier;
      const rating=raid.cannonRatings?.[seat]??1000;
      bases[seat]=base+amount;
      // Do not give a per-shot lucky roll to a sweep: partitioning the same
      // field into smaller clears must not generate extra damage or rerolls.
      const interceptOnly=raid.interceptCannon&&event.raidInterceptOnly;
      const exact=interceptOnly?raidDamage(12,mult,rating):raidDamage(bases[seat],mult,rating)-raidDamage(base,mult,rating);
      const bonus=fleet&&!interceptOnly?fleetCannonBonus(room,event,amount,shot,exact):0;
      event.raidDamage=raidHitDamage((exact+bonus)*(event.raidLv2Followup?RAID_LV2_TUNING.pursuitRate:1));
      const armed=raid.counterAssists&&raid.competition?.armedAfter;
      const useAlly=armed&&armed[seat]!==undefined&&events.indexOf(event)>armed[seat]&&event.raidDamage>0;
      if(useAlly)delete armed[seat];
      const partnerRate=useAlly?(raid.counterAssistPercent??25):0;
      const counterRate=raid.interceptCannon&&event.raidIntercept&&!interceptOnly?25:0;
      const strength=Math.max(partnerRate,counterRate);
      if(strength&&event.raidDamage>0){
        const stronger=assistedHitDamage((exact+bonus)*(event.raidLv2Followup?RAID_LV2_TUNING.pursuitRate:1),strength);
        const extra=stronger-event.raidDamage;
        if(extra>0){
          if(partnerRate>=counterRate)event.raidCrewBonus=extra;
          else event.raidCounterBonus=extra;
          event.raidDamage=stronger;
        }
      }
      event.raidDamage=raidHitDamage(settleBroadsideDamage(raid,event,event.raidDamage));
      totals[seat]+=event.raidDamage;
      hit=true;
    }
    if(hit){raid.cannonBases=bases;raid.cannonTotals=totals;}
    if(raid.counterAssists&&(room.status==='finished'||room.match.round.phase==='over'))delete raid.competition.armedAfter;
    return hit;
  }
  // Old campaigns keep their cannon base. New voyages use the same card context
  // as field-sum voyages solely to recognize the equipped ship's skill.
  const fleetShots=new Map();
  if(fleet)for(const [event,amount,shot] of raidFieldShots(events,from,canFire,true))
    fleetShots.set(event,{amount,shot});
  let top=null, hit=false;
  for(const [index,event] of events.entries()){
    let amount=0;
    if(event.type==='play'){
      top=event;
      if(event.kind==='role'||event.kind==='call')amount=tuned?RAID_HEAVY_DAMAGE:3;
    }else if(event.type==='clear'){
      if(top?.by===event.by && top.kind==='normal' && top.cards.length>=1 && top.cards.length<=3)amount=tuned?RAID_LIGHT_DAMAGE:1;
      top=null;
    }else if(event.type==='start'||event.type==='deal')top=null;
    if(event.raidSubmerged||!amount||index<from||!room.members[event.by]?.id || raidSeatLeft(room,event.by))continue;
    if(fleet && Object.hasOwn(event,'raidDamage'))continue;
    if(streaks){
      const count=(streaks[event.by]??0)+1;
      streaks[event.by]=count;
      amount+=raidComboBonus(count);
      if(count>=2)event.raidCombo=count;
    }
    const mult=raid.multipliers?.[event.by]??raid.multiplier;
    const base=bases[event.by]??0;
    bases[event.by]=base+amount;
    const rating=raid.cannonRatings?.[event.by]??1000;
    const exact=raidDamage(bases[event.by],mult,rating)-raidDamage(base,mult,rating);
    const context=fleetShots.get(event);
    const bonus=context?fleetCannonBonus(room,event,context.amount,context.shot,exact):0;
    event.raidDamage=raidHitDamage((exact+bonus)*(event.raidLv2Followup?RAID_LV2_TUNING.pursuitRate:1),raid.competitive?damageRoll:null);
    totals[event.by]+=event.raidDamage;
    hit=true;
  }
  if(hit){raid.cannonBases=bases;raid.cannonTotals=totals;if(streaks)raid.cannonStreaks=streaks;}
  return hit;
}

const raidCaller=(db,window)=>db.prepare('SELECT display_name FROM kraken_raid_callers WHERE threshold=?').bind(window.milestone);
async function harborRecovery(db,now){
  const row=await db.prepare(`SELECT opened_at+? AS fallen_at FROM kraken_raid_milestones m
    WHERE defeated_at IS NULL AND opened_at+?<=? AND opened_at+?>?
      AND m.max_hp>(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day='raid-'||m.threshold)
    ORDER BY opened_at DESC LIMIT 1`).bind(RAID_OPEN_MS,RAID_OPEN_MS,now,RAID_OPEN_MS+RECOVERY_DAYS*DAY_MS,now).first();
  return row?{phase:now<row.fallen_at+DAY_MS?'damaged':'repairing'}:null;
}
export async function raidEntrance(db,now,entryPaused=false,hiddenProfileId=null,userId=null){
  const window=await raidWindow(db,now,null,hiddenProfileId);
  const recovery=await harborRecovery(db,now);
  const extras={...(recovery?{recovery}:{}),...(entryPaused?{entryPaused:true}:{})};
  if(!window)return {open:false,...extras};
  const row=await db.prepare(`SELECT c.display_name,
    (SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day=?) AS damage
    FROM kraken_raid_milestones m LEFT JOIN kraken_raid_callers c ON c.threshold=m.threshold
    WHERE m.threshold=?`).bind(window.day,window.milestone).first();
  if(!row)return {open:false,...extras};
  if(row.damage>=window.maxHp){
    const reward=await readRaidVictoryPrize(db,window.level,userId,hiddenProfileId);
    return {open:false,awaitingNextRaid:true,...extras,...(!reward?.claimed?{victoryNotice:await raidVictoryNotice(db,window,hiddenProfileId)}:{})};
  }
  if(now>=window.closesAt)return {open:false,...extras};
  return {open:true,closesAt:window.closesAt,level:window.level,crimson:window.crimson,...extras,...(row.display_name?{callerName:row.display_name}:{})};
}
export async function raidStatus(db,userId,now,scope=null,entryPaused=false,hiddenProfileId=null) {
  const window=typeof scope==='object'&&scope!==null?scope:await raidWindow(db,now,scope,hiddenProfileId);
  const recovery=scope===null?await harborRecovery(db,now):null;
  const extras={...(recovery?{recovery}:{}),...(entryPaused?{entryPaused:true}:{})};
  if(!window)return {...extras,day:null,closesAt:null,maxHp:BASE_HP,hp:0,totalDamage:0,defeated:false,closed:true,waiting:true,leaderboard:[],mine:null};
  const [total,board,mine,caller]=await db.batch([
    db.prepare('SELECT COALESCE(SUM(cannon_damage),0) AS damage FROM kraken_raid_runs WHERE jst_day=?').bind(window.day),
    db.prepare('SELECT MAX(name) AS name,SUM(cannon_damage) AS damage,user_id=? AS mine FROM kraken_raid_runs WHERE jst_day=? GROUP BY user_id HAVING SUM(cannon_damage)>0 ORDER BY damage DESC, user_id LIMIT 20').bind(userId,window.day),
    db.prepare('SELECT MAX(CASE WHEN settled_at IS NULL THEN code END) AS code, SUM(cannon_damage) AS damage, SUM(oil_spent_ms+oil_spent_extra_ms) AS spent, CASE WHEN SUM(settled_at IS NULL)=0 THEN MAX(settled_at) END AS settled_at FROM kraken_raid_runs WHERE jst_day=? AND user_id=? HAVING COUNT(*)>0').bind(window.day,userId),
    raidCaller(db,window),
  ]);
  const totalDamage=total.results[0].damage;
  const hp=Math.max(0,window.maxHp-totalDamage);
  const outcome=raidStoryOutcome(hp,now,window.closesAt);
  // Opening a queued milestone must not erase the old kingdom's fate from the lobby.
  const previous=scope===null ? await db.prepare(`SELECT m.opened_at,m.defeated_at,m.max_hp,
    (SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day='raid-'||m.threshold) AS damage
    FROM kraken_raid_milestones m WHERE threshold<>? ORDER BY ${milestoneOrder} LIMIT 1`).bind(window.milestone).first():null;
  const previousOutcome=previous && (previous.defeated_at!=null?'saved':raidStoryOutcome(previous.max_hp-previous.damage,now,previous.opened_at+RAID_OPEN_MS));
  const {ms:oilMs}=await availableRaidOil(db,raidOilDay(now),userId);
  if(outcome==='saved'){
    const reward=await readRaidVictoryPrize(db,window.level,userId,hiddenProfileId);
    if(reward)extras.victoryReward=reward;
    if(!reward?.claimed)extras.victoryNotice=await raidVictoryNotice(db,window,hiddenProfileId);
  }
  return {...window,...extras,...(outcome===null&&caller.results[0]?.display_name?{callerName:caller.results[0].display_name}:{}),waiting:false,hp,totalDamage,defeated:hp===0,closed:outcome!==null,outcome,...(previousOutcome?{previousOutcome}:{}),leaderboard:board.results,mine:mine.results[0]??null,oilMl:Math.floor(oilMs/1000),oilCanSail:raidOilEnough(oilMs)};
}

// Client keys use the visible level, never the internal win milestone.
export async function publicRaidStatus(db,userId,now,key=null,entryPaused=false,hiddenProfileId=null){
  let scope=null;
  if(key!==null){
    const match=/^raid-lv-([1-9][0-9]{0,8})$/.exec(key);
    if(!match)return null;
    const row=await db.prepare('SELECT threshold FROM kraken_raid_milestones WHERE level=?').bind(Number(match[1])).first();
    if(!row)return null;
    scope='raid-'+row.threshold;
  }
  const {milestone,day,...state}=await raidStatus(db,userId,now,scope,entryPaused,hiddenProfileId);
  return {...state,day:day===null?null:'raid-lv-'+state.level};
}

// Boss scope still owns HP and standings. The independent UTC+9 date owns
// the oil receipt and is pinned at departure, never recalculated on a turn.
export const recordedOilSpentSql='SELECT COALESCE(SUM(oil_spent_ms+oil_spent_extra_ms),0) FROM kraken_raid_runs WHERE user_id=?';
export async function availableRaidOil(db,oilDay,userId){
  const readPolicy=db.prepare('SELECT start_day FROM raid_collection_policy WHERE id=1');
  let policy=await readPolicy.first();
  if(!policy){
    await db.prepare('INSERT OR IGNORE INTO raid_collection_policy(id) VALUES(1)').run();
    policy=await readPolicy.first();
  }
  const [avatars,usage,guard]=await db.batch([
    db.prepare('SELECT avatar_id,raid_oil_earned_day FROM avatar_ownership WHERE user_id=? AND applied=1').bind(userId),
    db.prepare(`SELECT oil_day AS day,SUM(oil_spent_ms+oil_spent_extra_ms) AS spent FROM kraken_raid_runs
      WHERE user_id=? AND oil_day<=? AND oil_day>=MIN(?,(SELECT start_day FROM raid_collection_policy WHERE id=1))
      GROUP BY oil_day`).bind(userId,oilDay,oilDay),
    db.prepare(`SELECT COALESCE(SUM(oil_spent_ms+oil_spent_extra_ms),0) AS spent,
      MAX(CASE WHEN settled_at IS NULL THEN code END) AS active FROM kraken_raid_runs WHERE user_id=?`).bind(userId),
  ]);
  return {...raidOilStock(oilDay,policy?.start_day,avatars.results,usage.results),...guard.results[0]};
}
export const raidEntryGuard=(slots)=>`NOT EXISTS(SELECT 1 FROM kraken_raid_runs WHERE user_id IN (${slots}) AND settled_at IS NULL)`;
// Release previous-boss receipts before allocating another voyage: a player
// may have gone offline on a CPU turn with no running decision clock.
export async function finishSupersededRaids(db,userId,window,now,hiddenProfileId=null){
  const {results}=await db.prepare(`SELECT r.code,r.state,r.revision FROM kraken_raid_runs q JOIN rooms r ON r.code=q.code
    WHERE q.user_id=? AND q.settled_at IS NULL AND q.jst_day<>? AND
    EXISTS(SELECT 1 FROM kraken_raid_milestones old JOIN kraken_raid_milestones current ON current.threshold=?
      WHERE 'raid-'||old.threshold=q.jst_day
        AND (old.opened_at,old.level,old.threshold)<(current.opened_at,current.level,current.threshold))`)
    .bind(userId,window.day,window.milestone).all();
  for(const record of results){
    const raid=JSON.parse(record.state).raid;
    const next=await db.prepare(`SELECT MIN(new.opened_at) AS at FROM kraken_raid_milestones new JOIN kraken_raid_milestones old ON old.threshold=?
      WHERE (new.opened_at,new.level,new.threshold)>(old.opened_at,old.level,old.threshold)`).bind(raid.milestone??0).first();
    const end=Math.min(raid.closesAt,next.at??now);
    await settleExpiredRaid(db,record,end,true,hiddenProfileId);
  }
}
export async function raidMember(db,userId,profile,privateFlagOwnerId) {
  const [shipId,avatarId,flagId,cardBackId]=await Promise.all([
    shipIdFor(db,userId),avatarIdFor(db,userId),flagIdFor(db,userId,privateFlagOwnerId),cardBackIdFor(db,userId),
  ]);
  return {id:userId,name:profile.name,rating:profile.rating,shipId,avatarId,flagId,cardBackId};
}
function raidCode() {
  const range=1_000_000;
  const limit=Math.floor(2**32/range)*range;
  const sample=new Uint32Array(1);
  // Discard the incomplete final block so each six-digit string is equally likely.
  do { crypto.getRandomValues(sample); } while(sample[0]>=limit);
  return String(sample[0]%range).padStart(6,'0');
}
export async function enterRaid(db,userId,profile,privateFlagOwnerId,now=Date.now,coop=false,competitive=true,entryPaused=false,hiddenProfileId=null) {
  const window=await raidWindow(db,now(),null,hiddenProfileId);
  if(!window)return {error:'現在、出航できる襲来はありません。'};
  await finishSupersededRaids(db,userId,window,now(),hiddenProfileId);
  const resume=async()=>{
    const row=await db.prepare('SELECT r.code,r.state,r.revision FROM kraken_raid_runs q JOIN rooms r ON r.code=q.code WHERE q.jst_day=? AND q.user_id=? AND q.settled_at IS NULL').bind(window.day,userId).first();
    if(!row)return null;
    const latest=await settleExpiredRaid(db,row,now(),false,hiddenProfileId);
    return latest.room.status==='playing'?viewRoom(latest.room,userId,latest.record.revision,privateFlagOwnerId,now()):null;
  };
  const existing=await resume();
  if(existing) return {view:existing};
  if(entryPaused)return {error:RAID_ENTRY_PAUSED};
  const member=await raidMember(db,userId,profile,privateFlagOwnerId), shipId=member.shipId;
  const collection=competitive&&!coop?await raidCollectionLoadout(db,userId,privateFlagOwnerId):null;
  const multiplier=collection?.multiplier??raidShipMultiplier(shipId);
  for(let attempt=0;attempt<5;attempt++){
    const at=now();
    if(at>=window.closesAt) return {error:'今回のレイドは終了しました。'};
    const oilDay=raidOilDay(at),oil=await availableRaidOil(db,oilDay,userId);
    if(!raidOilEnough(oil.ms))return {error:RAID_OIL_NOTICE};
    const code=raidCode(), token=crypto.randomUUID();
    const room={code,owner:userId,seats:4,status:'waiting',kraken:true,match:null,
      raid:{...window,coop,competitive,...(startsRaidLv2({...window,competitive})?{levelTwoRules:1,levelTwoTactics:1}:{}),shipId,multiplier,cannonBases:[0],// v184 assigned this exact HP to every campaign; its ranking keeps that version's cannon rules.
        ...(competitive&&(startsRaidLv2({...window,competitive})||window.maxHp!==LEGACY_BASE_HP+LEGACY_HP_PER_LEVEL*(window.level-1))?{cannonRules:RAID_CANNON_FIELD}:{}),...(!coop?{oilDay,oil:[oil.ms],initialOil:[oil.ms],oilCapacity:[oil.capacity],...(collection?{collectionFlags:[collection.flags]}:{})}:{})},
      members:[member]};
    if(!coop)startGame(room,at);
    try{
      if(coop){
        const result=await db.prepare(`INSERT OR IGNORE INTO rooms(code,revision,mutation,state,updated_at)
          SELECT ?,0,?,?,? WHERE ?>(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day=?)
          AND ${raidEntryGuard('?')}`)
          .bind(code,token,JSON.stringify(room),at,window.maxHp,window.day,userId).run();
        if(result.meta?.changes??result.changes)return {view:viewRoom(room,userId,0,privateFlagOwnerId,at)};
      }else{
        const results=await db.batch([
          db.prepare(`INSERT OR IGNORE INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,oil_day,collection_multiplier)
            SELECT ?,?,?,?,?,?,?,?,? WHERE ?>(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day=?)
              AND NOT EXISTS(SELECT 1 FROM rooms WHERE code=?) AND ${raidEntryGuard('?')}
              AND (${recordedOilSpentSql})=?`)
            .bind(window.day,userId,code,member.name,shipId,raidShipMultiplier(shipId),CHIP_RULES.startChips,oilDay,collection?.multiplier??null,window.maxHp,window.day,code,userId,userId,oil.spent),
          db.prepare(`INSERT INTO rooms(code,revision,mutation,state,updated_at)
            SELECT ?,0,?,?,? WHERE EXISTS(SELECT 1 FROM kraken_raid_runs WHERE code=? AND jst_day=? AND user_id=?)
            AND NOT EXISTS(SELECT 1 FROM rooms WHERE code=?)`).bind(code,token,JSON.stringify(room),at,code,window.day,userId,code),
        ]);
        if(results[1].meta.changes) return {view:{...viewRoom(room,userId,0,privateFlagOwnerId,at),raidStarted:true}};
      }
    }catch(error){
      const resumed=await resume();
      if(resumed) return {view:resumed};
      if(!await db.prepare('SELECT 1 FROM rooms WHERE code=?').bind(code).first()) throw error;
    }
    const resumed=await resume();
    if(resumed) return {view:resumed};
    if((await raidStatus(db,userId,now(),window)).defeated) return {error:'今回のクラーケンは撃退されました。'};
  }
  return {error:'出航できませんでした。もう一度お試しください。'};
}

export function appendRaidStart(statements,db,room,mutation,at,finished) {
  for(const [i,m] of room.members.entries())if(m.id)statements.push(db.prepare(`
    INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,settled_at,oil_day,collection_multiplier)
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)`)
    .bind(room.raid.day,m.id,room.code,m.name,m.shipId,raidShipMultiplier(m.shipId),CHIP_RULES.startChips,finished?at:null,room.raid.oilDay,room.raid.collectionFlags?room.raid.multipliers[i]:null,room.code,mutation));
}

export function appendRaidProgress(statements,db,room,mutation,finished,at) {
  for(const [i,m] of room.members.entries())if(m.id){
    const damage=raidDamageAt(room.raid,i);
    // The unique milestone enrollment doubles as the payment receipt. Pay BEFORE
    // stamping it settled, inside the same guarded D1 batch. Duplicate calls,
    // expired rooms, stale revisions and rollbacks cannot mint extra points.
    const points=room.raid.competitive?competitionReward(room,i).total:room.raid.rewardPoints;
    if (finished && points>0 && !raidSeatLeft(room,i)) statements.push(db.prepare(`
      INSERT INTO avatar_wallets(user_id,gold)
      SELECT user_id,? FROM kraken_raid_runs WHERE jst_day=? AND code=? AND user_id=? AND settled_at IS NULL
      AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)
      ON CONFLICT(user_id) DO UPDATE SET gold=avatar_wallets.gold+excluded.gold`)
      .bind(points,room.raid.day,room.code,m.id,room.code,mutation));
    const oilUsed=Math.max(0,(room.raid.initialOil?.[i]??0)-(room.raid.oil?.[i]??0));
    statements.push(db.prepare(`UPDATE kraken_raid_runs SET cannon_damage=?,oil_spent_ms=?,oil_spent_extra_ms=?,settled_at=CASE WHEN ? THEN ? ELSE settled_at END WHERE code=? AND user_id=?
      AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)`)
      .bind(damage,Math.min(RAID_OIL_MS,oilUsed),Math.max(0,oilUsed-RAID_OIL_MS),finished?1:0,at,room.code,m.id,room.code,mutation));
  }
}

// Check the settlement proof before writing a result that advertises a credit.
// Called both for a normal completion and for a clock retreat.
export function raidFinishGuard(room) {
  const raid=room.raid;
  if(raid.counterAssists&&raid.competition)delete raid.competition.armedAfter;
  if(raid.competitive)settleCrewPrize(room);
  else {
    raid.jackpotPoints=raidJackpotReward(room);
    raid.rewardPoints=raidEncounterReward(room)+raid.jackpotPoints;
  }
  if(raid.competitive?!room.members.some((_,i)=>competitionReward(room,i).total>0):!raid.rewardPoints)return {sql:'',args:[]};
  const ids=room.members.filter(m=>m.id).map(m=>m.id);
  const slots=ids.map(()=>'?').join(',');
  return {sql:' AND (SELECT COUNT(*) FROM kraken_raid_runs WHERE jst_day=? AND code=? AND settled_at IS NULL AND user_id IN ('+slots+'))=?',
    args:[room.raid.day,room.code,...ids,ids.length]};
}

// Polling and a late action converge on the same final room without taking
// the action itself. A revision race can be caused by an on-time move, so
// reload its new anchor before attempting another settlement.
export async function settleExpiredRaid(db,record,now,superseded=false,hiddenProfileId=null) {
  for(let attempt=0;attempt<8;attempt++){
    const room=JSON.parse(record.state);
    const shipEdge=raidClockExpiry(room), oilEdge=oilExpiry(room), priorCount=room.match?.round.events.length??0;
    const oilFirst=oilEdge!==null&&(shipEdge===null||oilEdge<shipEdge);
    if(!['playing','waiting'].includes(room.status))return {room,record};
    const edge=(await campaignEdge(db,room.raid,now))??(superseded?{at:now,outcome:'saved'}:null);
    const choiceEdge=room.raid.clock?.choiceUntilMs;
    const choiceDue=Number.isFinite(choiceEdge) && choiceEdge<=now;
    let progressAt=oilFirst?oilEdge:shipEdge;
    // Only a JP already saved when this campaign was won may continue.
    const campaignFirst=edge && edge.at<=Math.min(shipEdge??Infinity,oilEdge??Infinity,
      edge.finishingRoom?Infinity:(choiceEdge??Infinity));
    const protectedJP=edge?.finishingRoom && room.status==='playing' && room.match.round.phase!=='over' &&
      competitionJackpotActive(room.raid) && (room.raid.finale || campaignFirst);
    const worldFirst=!protectedJP && campaignFirst;
    let changed=false;
    if(protectedJP&&!room.raid.finale){
      room.raid.finale={kind:'protected',at:edge.at};
      delete room.raid.competition.event;
      delete room.raid.competition.deckFish;
      changed=true;
    }else if(worldFirst){
      room.raid.outcome=edge.outcome;
      if(room.status==='waiting')room.status='cancelled';
      else {
        chargeOil(room,edge.at);
        const atEdge=raidClockSnapshot(room,edge.at);
        room.status='finished';room.match.over=true;room.match.round.phase='over';room.match.round.winner=null;
        room.match.lastResult=null;delete room.results;
        const c=room.raid.clock;
        if(c)room.raid.clock={totalMs:atEdge.totalMs,remainingMs:atEdge.remainingMs};
      }
      changed=true;
    }else if(choiceDue){
      // Resolve at the persisted edge even when the first reader returns much later.
      // The next ordinary turn can then consume the elapsed time after that edge.
      const prior=raidClockSnapshot(room,choiceEdge);
      changed=tick(room,choiceEdge);
      if(changed){
        room.turnAt=choiceEdge;
        if(room.cpuPlan)room.cpuPlan.turnAt=choiceEdge;
        advanceRaidClock(room,choiceEdge,prior,'tick',room.match.round.events.slice(priorCount));
        progressAt=choiceEdge;
      }
    }else changed=oilFirst?expirePersonalOil(room,now,skipDepartedRaidSeats):retreatForRaidClock(room,now);
    if(!changed)return {room,record};
    const damageEvents=room.match?.round.events.slice(priorCount)??[];
    const hit=room.match && !edge && creditRaidCannon(room,priorCount);
    // A late poll may resolve a card choice, clear its field and score the
    // winning shot. Use the same frontier and guarded ledger as a direct play.
    const frontier=hit?await prepareFinishingHit(db,room,damageEvents,now,progressAt??now):{sql:'',args:[]};
    const finished=room.status==='finished';
    const lost=worldFirst&&edge.outcome==='fallen'&&!room.raid.competitive;
    if(lost&&finished){room.raid.rewardPoints=0;room.raid.jackpotPoints=0;}
    const mutation=crypto.randomUUID(),guard=finished&&!lost?raidFinishGuard(room):{sql:'',args:[]};
    guard.sql+=frontier.sql;guard.args.push(...frontier.args);
    if(!edge){
      guard.sql+=' AND NOT EXISTS(SELECT 1 FROM kraken_raid_milestones WHERE threshold=? AND defeated_at IS NOT NULL)';
      guard.args.push(room.raid.milestone);
    }
    const statements=[db.prepare('UPDATE rooms SET state=?,revision=revision+1,mutation=?,updated_at=? WHERE code=? AND revision=?'+guard.sql)
      .bind(JSON.stringify(room),mutation,now,room.code,record.revision,...guard.args)];
    if(room.match)appendRaidProgress(statements,db,room,mutation,finished,worldFirst?edge.at:(progressAt??now));
    if(hit){
      statements.push(stampWinningHit(db,room.raid,now,room.code,mutation));
      statements.push(pinNextNormalRaid(db,now,hiddenProfileId));
    }
    const result=await db.batch(statements);
    if(result[0].meta.changes){
      record={...record,state:JSON.stringify(room),revision:record.revision+1,mutation};
      if(finished||worldFirst)return {room,record};
      continue;
    }
    record=await db.prepare('SELECT * FROM rooms WHERE code=?').bind(room.code).first();
  }
  // Never return an unpersisted reward. A concurrent client can retry the poll.
  return {room:JSON.parse(record.state),record};
}
