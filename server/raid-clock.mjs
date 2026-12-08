import {applyCompetitionPenalties} from './raid-competition.mjs';
// The crew shares one authoritative pool, not a separate clock per player.
// Only the server records a new timing anchor after a real game transition.
import {oilDeparture, chargeOil, oilExpiry, raidSeatLeft} from './raid-oil.mjs';
import {deathSwapCanChoose,mustAutoPass} from '../public/js/kingdomTable/rules.js';

export const RAID_CLOCK_TOTAL_MS=4*60_000;
export const COMPETITIVE_CLOCK_TOTAL_MS=5*60_000;
const JP_RETREAT_MS=12_000;
const jpActive=room=>room.raid.competition?.round===4&&room.raid.competition.jp==='active'&&room.match.round.phase!=='over';
export const competitiveApproachMs = humanCount => (Math.max(1,Math.min(4,humanCount))+1)*60_000;
const clockTotal = room => room.raid.clock?.totalMs??(room.raid.competitive?COMPETITIVE_CLOCK_TOTAL_MS:RAID_CLOCK_TOTAL_MS);
// The role grace covers the reveal, card flight and standard multi-shot sequence.
// These are fixed server budgets; rendering or audio can never extend them.
const USUAL_GRACE_MS=700, ROLE_GRACE_MS=4600;

function humanChoices(room) {
  const q=room.match?.round;
  if (room.status!=='playing' || !q || q.phase==='over') return [];
  if(q.phase==='deathSwap')
    return room.members.flatMap((m,i)=>m.id && !raidSeatLeft(room,i) && deathSwapCanChoose(q,i)?[i]:[]);
  return room.members[q.turn]?.id && !raidSeatLeft(room,q.turn) && !mustAutoPass(q)?[q.turn]:[];
}

export function startRaidClock(room,now) {
  if (!room.raid) return;
  const oilSeats=humanChoices(room);
  const totalMs=room.raid.competitive?competitiveApproachMs(room.members.filter(m=>m.id).length):RAID_CLOCK_TOTAL_MS;
  const remainingMs=room.raid.oil?oilDeparture(room.raid.oil,totalMs):totalMs;
  room.raid.clock={totalMs,remainingMs,...(oilSeats.length?{anchorMs:now+USUAL_GRACE_MS,oilSeats}:{})};
}

const cappedRemaining = room => Math.max(0,Math.min(clockTotal(room),room.raid.clock.remainingMs));

export function raidClockSnapshot(room,now) {
  const c=room.raid?.clock;
  if(!c)return null;
  const hold=c.holdMs??0;
  const anchored=room.status==='playing'&&Number.isFinite(c.anchorMs);
  const elapsed=anchored?Math.max(0,now-c.anchorMs):0;
  const resumes=anchored?c.anchorMs+hold:undefined;
  const distanceHoldMs=Math.max(0,hold-elapsed);
  const remainingMs=c.jpPaused?cappedRemaining(room):Math.max(0,cappedRemaining(room)-Math.max(0,elapsed-hold));
  return {totalMs:clockTotal(room),...(room.raid.competitive?{startDistanceM:Math.round(480*clockTotal(room)/COMPETITIVE_CLOCK_TOTAL_MS)}:{}),remainingMs,running:!c.jpPaused&&anchored&&now>=resumes&&remainingMs>0,serverNowMs:now,
    ...(!c.jpPaused&&resumes>now?{resumeAtMs:resumes}:{}),...(c.jpPaused?{jpPaused:true}:{}),...(distanceHoldMs?{distanceHoldMs}:{})};
}

export function advanceRaidClock(room,now,prior,operation,events) {
  if (!prior) return;
  chargeOil(room,now);
  const grace=room.raid.clock?.anchorMs;
  const {distancePenalty,distanceHold,stackSalvo}=applyCompetitionPenalties(room);
  const jpPaused=jpActive(room);
  const retreat=jpPaused&&!prior.jpPaused?JP_RETREAT_MS:0;
  const remainingMs=Math.max(0,Math.min(clockTotal(room),prior.remainingMs+retreat-(jpPaused?0:distancePenalty)));
  const oldHold=prior.distanceHoldMs??0;
  const holdMs=jpPaused?0:stackSalvo?oldHold+distanceHold:Math.max(oldHold,distanceHold);
  if(room.status==='playing'&&room.raid.competitive&&(remainingMs===0||!room.members.some((m,i)=>m.id&&!raidSeatLeft(room,i)))){
    finishRaidByTime(room);return;
  }
  const c=room.raid.clock={totalMs:clockTotal(room),remainingMs,...(holdMs?{holdMs}:{}),...(jpPaused?{jpPaused:true}:{})};
  const oilSeats=humanChoices(room);
  if (!oilSeats.length) return;
  c.oilSeats=oilSeats;
  // Exchange choices are simultaneous. One person's click must not buy
  // grace for everyone else's still-pending choice.
  const hasRole=events.some(e=>e.type==='play' && (e.kind==='role'||e.kind==='call'));
  const choiceStillOpen=room.match.round.phase==='deathSwap' && !events.length && operation==='action';
  c.anchorMs=choiceStillOpen?Math.max(now,grace??now):now+(hasRole?ROLE_GRACE_MS:USUAL_GRACE_MS);
}

export function raidClockExpiry(room) {
  const c=room.raid?.clock;
  return room.status==='playing' && !c?.jpPaused && Number.isFinite(c?.anchorMs) ? c.anchorMs+(c.holdMs??0)+cappedRemaining(room):null;
}

export function retreatForRaidClock(room,now) {
  const expiry=raidClockExpiry(room);
  if (expiry===null || now<expiry || expiry>=room.raid.closesAt) return false;
  chargeOil(room,expiry);
  return finishRaidByTime(room);
}

export function finishRaidByTime(room){
  room.status='finished';
  room.raid.clock={totalMs:clockTotal(room),remainingMs:0};
  room.raid.clockExpired=true;
  room.match.over=true;
  room.match.lastResult=null;
  room.match.round.phase='over';
  room.match.round.winner=null;
  delete room.results;
  return true;
}

// Catch up only to a real exhaustion edge, then remove the exhausted
// seat(s) from the running clock before catching up further.
export function expirePersonalOil(room,now,skip){
  const expiry=oilExpiry(room);
  if(expiry===null || now<expiry || expiry>=room.raid.closesAt) return false;
  const prior=raidClockSnapshot(room,expiry);
  chargeOil(room,expiry);
  if(!room.raid.oil.some(ms=>ms>0))return finishRaidByTime(room);
  skip(room);
  const oilSeats=humanChoices(room);
  room.raid.clock={totalMs:prior.totalMs,remainingMs:prior.remainingMs,...(jpActive(room)?{jpPaused:true}:{}),...(prior.distanceHoldMs?{holdMs:prior.distanceHoldMs}:{}),...(oilSeats.length?{anchorMs:expiry,oilSeats}:{})};
  return true;
}
