import {raidApproachWindow,raidRushRate} from './raid-approach-time.mjs';
import {levelTwoRushMs,spendLevelTwoRush,raidLv2OilRate,RAID_LV2_TUNING} from './raid-level-two.mjs';
import {applyCompetitionPenalties,competitionJackpotActive} from './raid-competition.mjs';
// The crew shares one authoritative pool, not a separate clock per player.
// Only the server records a new timing anchor after a real game transition.
import {oilDeparture, chargeOil, oilExpiry, raidSeatLeft} from './raid-oil.mjs';
import {raidCardChoice, TURN_MS} from './turn-clock.mjs';
import {deathSwapCanChoose,mustAutoPass} from '../public/js/kingdomTable/rules.js';

export const RAID_CLOCK_TOTAL_MS=4*60_000;
export const COMPETITIVE_CLOCK_TOTAL_MS=5*60_000;
const JP_RETREAT_MS=12_000;
const jpActive=room=>competitionJackpotActive(room.raid)&&room.match.round.phase!=='over';
export const competitiveApproachMs = humanCount => (Math.max(1,Math.min(4,humanCount))+1)*60_000;
const oilState=raid=>raidLv2OilRate(raid)===2?{oilRate:2}:{};
const rushState=rushMs=>rushMs?{rushMs,rushRate:RAID_LV2_TUNING.rushRate}:{};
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

// CPU thinking has a finite server-planned deadline. It never burns personal oil,
// and late polling must not turn one short CPU plan into an unbounded approach.
function anchorCpuTurn(room,now,graceUntil) {
  const q=room.match?.round,plan=room.cpuPlan;
  if(!room.raid.dealerCycle || room.status!=='playing' || !q || q.phase==='over' || q.phase==='deathSwap' ||
      room.members[q.turn]?.id || mustAutoPass(q) || !plan || plan.turnAt!==room.turnAt ||
      plan.turn!==q.turn || plan.phase!==q.phase || plan.eventCount!==q.events.length || !Number.isFinite(plan.delay))return;
  room.raid.clock.anchorMs=Math.max(now,graceUntil);
  room.raid.clock.cpuUntilMs=now+plan.delay;
}

export function startRaidClock(room,now) {
  if (!room.raid) return;
  const oilSeats=humanChoices(room);
  const heads=room.members.filter(m=>m.id).length;
  const competitiveMs=competitiveApproachMs(heads);
  const totalMs=room.raid.competitive
    ? (room.raid.voyageClockVersion===2 ? competitiveMs*1.05 : competitiveMs)
    : RAID_CLOCK_TOTAL_MS;
  const remainingMs=room.raid.oil?oilDeparture(room.raid.oil,totalMs):totalMs;
  room.raid.clock={totalMs,remainingMs,...oilState(room.raid),...(oilSeats.length?{anchorMs:now+USUAL_GRACE_MS,oilSeats}:{})};
  if(!oilSeats.length)anchorCpuTurn(room,now,now+USUAL_GRACE_MS);
}

const cappedRemaining = room => Math.max(0,Math.min(clockTotal(room),room.raid.clock.remainingMs));

export function raidClockSnapshot(room,now) {
  const c=room.raid?.clock;
  if(!c)return null;
  const hold=c.holdMs??0;
  const anchored=room.status==='playing'&&Number.isFinite(c.anchorMs);
  const sampledAt=Math.min(now,c.cpuUntilMs??Infinity);
  const elapsed=anchored?Math.max(0,sampledAt-c.anchorMs):0;
  const resumes=anchored?c.anchorMs+hold:undefined;
  const distanceHoldMs=Math.max(0,hold-elapsed);
  const frozen=c.jpPaused;
  const charging=frozen?0:Math.min(Math.max(0,elapsed-hold),c.rushMs??0);
  const remainingMs=frozen?cappedRemaining(room):Math.max(0,cappedRemaining(room)-Math.max(0,elapsed-hold)-charging*(raidRushRate(c)-1));
  const metres=480*clockTotal(room)/COMPETITIVE_CLOCK_TOTAL_MS;
  return {totalMs:clockTotal(room),...(room.raid.competitive?{startDistanceM:room.raid.voyageClockVersion===2?metres:Math.round(metres)}:{}),remainingMs,running:!frozen&&anchored&&now>=resumes&&now<(c.cpuUntilMs??Infinity)&&remainingMs>0,serverNowMs:now,
    ...(Number.isFinite(c.cpuUntilMs)?{cpuUntilMs:c.cpuUntilMs}:{}),
    ...(c.rushMs?{rushBudgetMs:Math.max(0,c.rushMs-charging),rushUsedMs:charging,...(c.rushRate?{rushRate:c.rushRate}:{})}:{}),
    ...(!frozen&&resumes>now&&now<(c.cpuUntilMs??Infinity)?{resumeAtMs:resumes}:{}),...(c.jpPaused?{jpPaused:true}:{}),...(distanceHoldMs?{distanceHoldMs}:{})};
}

export function advanceRaidClock(room,now,prior,operation,events) {
  if (!prior) return;
  const firing=operation==='action'?events.find(e=>e.type==='play'&&room.members[e.by]?.id):null;
  chargeOil(room,now,{firedSeat:firing?.by});
  const previous=room.raid.clock;
  const grace=previous?.anchorMs;
  const previousRoleGrace=room.raid.clock?.roleGraceUntilMs??0;
  const {distancePenalty,distanceHold,stackSalvo,tacticalRetreat=0}=applyCompetitionPenalties(room);
  const jpPaused=jpActive(room);
  const rushMs=jpPaused?0:spendLevelTwoRush(room.raid,prior.rushUsedMs);
  const retreat=jpPaused&&!room.raid.finale&&!prior.jpPaused?JP_RETREAT_MS:0;
  const remainingMs=Math.max(0,Math.min(clockTotal(room),prior.remainingMs+retreat+(jpPaused?0:tacticalRetreat)-(jpPaused?0:distancePenalty)));
  const oldHold=prior.distanceHoldMs??0;
  const holdMs=jpPaused?0:stackSalvo?oldHold+distanceHold:Math.max(oldHold,distanceHold);
  if(room.status==='playing'&&room.raid.competitive&&(remainingMs===0||!room.members.some((m,i)=>m.id&&!raidSeatLeft(room,i)))){
    finishRaidByTime(room);return;
  }
  const c=room.raid.clock={totalMs:clockTotal(room),remainingMs,...(holdMs?{holdMs}:{}),...(jpPaused?{jpPaused:true}:{}),...rushState(rushMs),...oilState(room.raid)};
  const oilSeats=humanChoices(room);

  const hasRole=events.some(e=>e.type==='play' && (e.kind==='role'||e.kind==='call'));
  const roleGraceUntil=hasRole?now+ROLE_GRACE_MS:previousRoleGrace;
  if(room.raid.dealerCycle && roleGraceUntil>now)c.roleGraceUntilMs=roleGraceUntil;
  if (raidCardChoice(room)) {
    // A partial simultaneous swap has the same deadline for everyone.
    // Absolute deadlines persist across polls, retries and reconnects.
    const round=room.match.round;
    const stillOpen=round.phase==='deathSwap' && previous?.choicePhase==='deathSwap' && !events.length;
    const delay=oilSeats.length ? TURN_MS : (room.cpuPlan?.delay ?? 0);
    c.choicePhase=round.phase;
    c.choiceUntilMs=stillOpen ? previous.choiceUntilMs : now+delay;
    return;
  }
  if(!oilSeats.length){
    anchorCpuTurn(room,now,Math.max(now+USUAL_GRACE_MS,roleGraceUntil));
    return;
  }
  c.oilSeats=oilSeats;
  // Exchange choices are simultaneous. One person's click must not buy
  // grace for everyone else's still-pending choice.
  const choiceStillOpen=room.match.round.phase==='deathSwap' && !events.length && operation==='action';
  c.anchorMs=choiceStillOpen?Math.max(now,grace??now):now+(hasRole?ROLE_GRACE_MS:USUAL_GRACE_MS);
}

export function raidClockExpiry(room) {
  const c=room.raid?.clock;
  if(room.status!=='playing' || c?.jpPaused || !Number.isFinite(c?.anchorMs))return null;
  const left=cappedRemaining(room);
  const edge=c.anchorMs+raidApproachWindow(c,left);
  return edge<=(c.cpuUntilMs??Infinity)?edge:null;
}

export function retreatForRaidClock(room,now) {
  const expiry=raidClockExpiry(room);
  if (expiry===null || now<expiry || expiry>=room.raid.closesAt) return false;
  chargeOil(room,expiry);
  return finishRaidByTime(room);
}

export function finishRaidByTime(room){
  if(room.raid.competition?.event?.afterRush)delete room.raid.competition.event;
  room.status='finished';
  room.raid.clock={totalMs:clockTotal(room),remainingMs:0};
  room.raid.clockExpired=true;
  if(room.raid.competition?.event?.afterRush)delete room.raid.competition.event;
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
  if(expiry===null || now<expiry || (!room.raid.finale&&expiry>=room.raid.closesAt)) return false;
  const prior=raidClockSnapshot(room,expiry);
  const roleGrace=room.raid.clock.roleGraceUntilMs??0;
  chargeOil(room,expiry);
  if(!room.raid.oil.some(ms=>ms>0))return finishRaidByTime(room);
  skip(room);
  const oilSeats=humanChoices(room);
  const rushMs=levelTwoRushMs(room.raid)?spendLevelTwoRush(room.raid,prior.rushUsedMs):0;
  room.raid.clock={...rushState(rushMs),...oilState(room.raid),totalMs:prior.totalMs,remainingMs:prior.remainingMs,...(jpActive(room)?{jpPaused:true}:{}),...(prior.distanceHoldMs?{holdMs:prior.distanceHoldMs}:{}),...(oilSeats.length?{anchorMs:expiry,oilSeats}:{}),...(roleGrace>expiry?{roleGraceUntilMs:roleGrace}:{})};
  // A newly planned CPU turn starts when the exhausted human seat is actually skipped.
  if(!oilSeats.length)anchorCpuTurn(room,now,roleGrace);
  return true;
}
