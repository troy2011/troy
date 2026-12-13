import {raidDamageAt,raidAttackRating,RAID_CANNON_V2,RAID_CANNON_FIELD} from './raid-damage.mjs';
import {competitionJackpotActive,competitionView,finishCompetitionRound,recordCompetitionAction,recordCompetitionFieldClear,startCompetitionRound} from './raid-competition.mjs';
import {raidSeatLeft,oilAt} from './raid-oil.mjs';
import {activeEncounter,advanceRaidEncounter,advanceRaidJackpot,publicEncounter,publicRaidJackpot,publicRaidEnemyOmen,raidEnemyForecast,recordEncounterPlay,unveilRaidEncounter} from './raid-encounters.mjs';
import {raidClockSnapshot,startRaidClock} from './raid-clock.mjs';
import { CHRISTMAS_CREW } from './christmas-event.mjs';
import {visibleFlagId} from './flag-loadout.mjs';
import {cleanCardBackId} from './card-back-shop.mjs';
import {cleanShipId} from './ship-shop.mjs';
import { cleanAvatarId } from './avatar-shop.mjs';
import * as Rules from '../public/js/kingdomTable/rules.js';
import { createMatch, recordSecretMatchFinish } from '../public/js/kingdomTable/match.js';
import { arcanaTierForRating, startPoolRound, syncHanPool, settlePoolRound } from '../public/js/kingdomTable/roundPool.js';
import { chooseKrakenAction } from '../public/js/kingdomTable/krakenAI.js';
import { krakenArmForSeat, KRAKEN_ARMS } from '../public/js/kingdomTable/krakenEncounter.js';
import { cpuActionDelay, CPU_TURN_MS } from '../public/js/kingdomTable/ai.js';
import { calculateRating, calculateKrakenRating, makeOpponents } from '../public/js/kingdomTable/rating.js';
import { selectCpuRoster, getCpuRosterEntry } from '../public/js/kingdomTable/cpuRoster.js';
import { SOLO_CPU_POLICY } from './cpu-calibration.mjs';
import { chooseCrewAction } from './crew-ai.mjs';
import {raidCardChoice, TURN_MS} from './turn-clock.mjs';
export {TURN_MS};
const INVALID_PLAY_INTERVAL_MS = 1500;
const INVALID_PLAY_VISIBLE_MS = 3000;
export const CPU_MS = CPU_TURN_MS;
const cpuDecision = (room, seat) => room.kraken
  ? chooseKrakenAction(room.match.round, seat, {crimson:room.crimsonKraken === true})
  : chooseCrewAction(room.match.round, seat, room, random);
// Plan once per turn so the shorter pass delay never rerolls the CPU's decision.
function currentCpuPlan(room) {
  const plan = room.cpuPlan, round = room.match.round;
  return plan && plan.turnAt === room.turnAt && plan.turn === round.turn && plan.phase === round.phase
    && plan.eventCount === round.events.length ? plan : null;
}
export function prepareTurn(room) {
  const round = room.match.round;
  if (room.status === 'playing' && round.phase === 'deathSwap') {
    if (!room.deathSwapWindow) {
      room.turnAt = Date.now();
      room.deathSwapWindow = crypto.randomUUID();
      delete room.cpuPlan;
      for (const seat of [...round.deathSwap.seats]) {
        const member = room.members[seat];
        if ((!member.id || raidSeatLeft(room,seat)) && Rules.deathSwapCanChoose(round,seat)) {
          const action = member.id ? {id:null} : cpuDecision(room,seat);
          if (!Rules.deathSwap(round,seat,action.id ?? null).ok) throw new Error('Illegal CPU exchange choice');
        }
      }
    }
    syncHanPool(room.match);
    if (round.phase === 'deathSwap') return;
  }
  delete room.deathSwapWindow;
  room.turnAt = Date.now();
  delete room.cpuPlan;
  if (room.status !== 'playing' || round.phase === 'over') return;
  const member = room.members[round.turn];
  if (!member.id) {
    const action = cpuDecision(room,round.turn);
    room.cpuPlan = { turnAt: room.turnAt, turn: round.turn, phase: round.phase, eventCount: round.events.length,
      action, delay: cpuActionDelay(action, round, round.turn, random) };
  }
}
// A started table with only its human owner and CPU opponents is a rated CPU match.
function soloCpuTable(room) {
  return room.members.length > 1 && room.members[0].id === room.owner && !!room.owner
    && room.members.slice(1).every(member => !member.id);
}
function turnDelay(room) {
  if (!room.match) return TURN_MS;
  const round=room.match.round;
  // A hazard can empty a lantern after prepareTurn has opened an exchange.
  // Give polling clients a due tick even if no living seat still owes a choice.
  if(round.phase==='deathSwap' && round.deathSwap?.seats.some(seat=>raidSeatLeft(room,seat)&&Rules.deathSwapCanChoose(round,seat)))return 0;
  if(raidSeatLeft(room,round.turn) && round.phase!=='deathSwap') return 0;
  if (Rules.mustAutoPass(room.match.round)) return 0; // A previously saved round may still be on an unanswerable turn.
  if (room.match.round.phase === 'deathSwap' || room.members[room.match.round.turn]?.id) {
    if (raidCardChoice(room)) return TURN_MS;
    return room.raid?.clock || soloCpuTable(room) ? null : TURN_MS;
  }
  return currentCpuPlan(room)?.delay ?? CPU_MS;
}
export function random() { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; }
function onlineDeckTier(room) {
  if (room.deckRule === 'full' || room.deckRule === 'standard' || room.deckRule == null) return 'standard';
  if (room.deckRule === 'beginner') return 'beginner';
  return arcanaTierForRating(Math.min(...room.members.filter(member => !!member.id)
    .map(member => Number.isFinite(member.rating) ? member.rating : 1000)));
}
export function startGame(room, raidNow=Date.now()) {
  const solo = room.members.length === 1 && Boolean(room.members[0].id);
  const playerRating = room.members[0].rating;
  // Only the departure fixes the roster. The waiting room still admits four.
  if (room.raid?.competitive && room.raid.coop && room.members.length === 3 && room.members.every(m => m.id)) room.seats = 3;
  if (solo && (room.crimsonKraken === true || room.christmasEvent === true)) room.seats = 4;
  if (solo && room.christmasEvent === true && !room.kraken) {
    room.cpuPolicy = SOLO_CPU_POLICY;
    CHRISTMAS_CREW.forEach((name,i)=>room.members.push({id:null,name,rating:playerRating,christmasSeat:i+1}));
  } else if (room.raid || (solo && room.kraken)) {
    for (let seat=room.members.length;seat<room.seats;seat++) room.members.push({
      id:null,name:KRAKEN_ARMS[krakenArmForSeat(seat,room.seats)].ja,rating:room.krakenRated === true ? playerRating : 1300});
  } else if (solo) {
    room.cpuPolicy = SOLO_CPU_POLICY;
    for (const { id: cpuRosterId, name, rating } of selectCpuRoster(playerRating, room.seats, random))
      room.members.push({ id: null, cpuRosterId, name, rating });
  } else {
    const ratings = makeOpponents(playerRating, room.seats, random);
    while (room.members.length < room.seats) {
      const index = room.members.length;
      room.members.push({ id: null, name: ['カイ', 'ミナ', 'ロウ'][index - 1],
        rating: ratings[index - 1] });
    }
  }
  room.match = createMatch({ players: room.seats, rng: random });
  // Freeze the rule at departure so already-running rated games keep their terms.
  if (!room.raid && !room.kraken && !room.christmasEvent) room.match.lastDealerTopOut = true;
  if(room.raid){
    // New competitive voyages use the ordinary table's dealer and settlement limits.
    // Existing voyages retain their saved match and continue under their original rules.
    if(room.raid.competitive){
      room.raid.voyageClockVersion=2;
      room.raid.chargeWake=true;
      room.raid.fleetVersion=1;
      if(room.raid.cannonRules===RAID_CANNON_FIELD){
        room.raid.interceptCannon=true;
        room.raid.counterAssists=true;
        room.raid.counterAssistPercent=60;
        room.raid.barrelAssists=true;
      }
      room.raid.dealerCycle=true;
      room.match.raidDealerLimit=true;
      room.raid.finalDealerJackpot=true;
      room.raid.sharedPrize=true;
    }else room.match.raidTimed=true;
    if(room.raid.cannonRules===RAID_CANNON_V2||room.raid.cannonRules===RAID_CANNON_FIELD)room.raid.cannonRatings=room.members.map(m=>raidAttackRating(m.rating));
    room.raid.heat={charge:0,cooldown:0,previous:null,sequence:0,bank:0};
  }
  // One human with CPU fill is a rated CPU game even when started through the friend lobby.
  // Freeze the deck once per match. CPUs never lower a friend room's deck tier.
  room.match.arcanaTier = solo ? (room.kraken ? 'standard' : arcanaTierForRating(playerRating)) : onlineDeckTier(room);
  if (room.match.arcanaTier === 'beginner') room.match.minorOnly = true;
  if (room.christmasEvent === true && !room.kraken) room.match.christmasEvent = true;
  if (room.kraken) {
    room.match.kraken = true;
    if (room.crimsonKraken === true) room.match.crimsonKraken = true;
    if (room.krakenRated === true) room.match.krakenRated = true;
  }
  startPoolRound(room.match);
  startCompetitionRound(room,random);
  room.status = 'playing';
  finishRound(room); prepareTurn(room);
  if(room.raid){
    startRaidClock(room,raidNow);
    room.raid.enemy={startMs:room.raid.clock.remainingMs,armMarks:0,used:0};
  }
}
// A rejected attempt is cosmetic. Validate it privately; it does not consume the turn.
function applyInvalidPlayCue(room, seat, ids, now = Date.now()) {
  const round = room.match.round;
  const ignored = { ok: true, ignored: true };
  if (room.status !== 'playing' || round.phase !== 'play' || !room.members[seat]?.id || (!room.raid?.clock && now >= room.turnAt + TURN_MS) ||
      !room.members.some((member, index) => index !== seat && member.id) ||
      !Array.isArray(ids) || !ids.length || ids.length > 5 || new Set(ids).size !== ids.length ||
      now - (room.invalidPlayCue?.at ?? 0) < INVALID_PLAY_INTERVAL_MS) return ignored;
  const chosen = new Set(ids);
  const cards = round.players[seat].hand.filter(card => chosen.has(card.id));
  if (cards.length !== ids.length) return ignored;
  const check = cards.length === 5 ? Rules.checkRole : cards.length === 4 ? Rules.checkCall : Rules.checkNormal;
  if (check(round, seat, cards).ok) return ignored;
  room.invalidPlayCue = { by: seat, at: now };
  return { ok: true };
}
export function applyAction(room, seat, action, automatic=false) {
  const round = room.match.round;
  if (!automatic && raidSeatLeft(room,seat))return {ok:false,reason:'ランタンの油が尽き、離脱しました。'};
  if ((round.turn !== seat && action.type !== 'deathSwap') || round.phase === 'over') return { ok: false, reason: '自分の手番を待ってください。' };
  const newEvents=round.events.length;
  const humanRaid=room.raid&&!automatic&&room.members[seat]?.id;
  const encounter=humanRaid&&activeEncounter(room);
  let result;
  switch (action.type) {
    case 'invalidPlayCue': return applyInvalidPlayCue(room, seat, action.ids);
    case 'play':
      if (!Array.isArray(action.ids) || action.ids.length > 5 || !['normal', 'role', 'call'].includes(action.kind)) return { ok: false, reason: '出し方を確認してください。' };
      result = Rules.play(round, seat, action.ids, action.kind); break;
    case 'pass': result = Rules.pass(round, seat); break;
    case 'draw': result = Rules.draw(round, seat); break;
    case 'cede': result = Rules.cede(round, seat); break;
    case 'deathSwap':
      if (!room.raid?.clock && !soloCpuTable(room) && Date.now() >= room.turnAt + TURN_MS) return {ok:false,reason:'交換の時間は終了しました。'};
      result = Rules.deathSwap(round, seat, action.id ?? null); break;
    case 'ferry': result = Rules.ferry(round, seat, action.id ?? null); break;
    case 'give': result = Rules.give(round, seat, action.id ?? null); break;
    case 'trash': result = Rules.trash(round, seat, action.id ?? null); break;
    case 'exchange': result = Rules.exchange(round, seat, action.id ?? null); break;
    case 'retrieve': result = Rules.retrieve(round, seat, action.id ?? null); break;
    default: return { ok: false, reason: '不明な操作です。' };
  }
  if (result.ok) {
    if(room.raid?.competitive){
      if(humanRaid)recordCompetitionAction(room,seat,round.events.slice(newEvents),random,action.type);
      else recordCompetitionFieldClear(room,round.events.slice(newEvents),random);
    }else if(room.raid){
      const events=round.events.slice(newEvents);
      const oldPlan=room.raid.encounterPlan;
      const oldHeat=room.raid.heat?.charge??0;
      const oldJp=room.raid.jackpot?.state;
      if(humanRaid){
        if(encounter&&encounter.state!=='great'&&encounter.state!=='missed')recordEncounterPlay(room,encounter,seat,events);
        unveilRaidEncounter(room,encounter,seat,action.type);
        advanceRaidEncounter(room,seat,events,random,oldPlan?.state===room.raid.encounterPlan?.state);
        advanceRaidJackpot(room,seat,events,random);
      }
      // Do not replace a just-resolved or just-created signal on the same move.
      if(oldPlan?.id===room.raid.encounterPlan?.id && oldPlan?.state===room.raid.encounterPlan?.state)
        raidEnemyForecast(room,seat,events,automatic,random);
      const played=events.find(e=>e.type==='play'&&e.by===seat);
      const incoming=room.raid.encounterPlan;
      const newCue=incoming?.id!==oldPlan?.id&&incoming;
      if(played&&(humanRaid||newCue?.enemy)){
        const freshJp=oldJp!=='pending'&&room.raid.jackpot?.state==='pending';
        const heat=room.raid.heat?.charge??0;
        if(newCue?.kind==='school'&&!freshJp){
          played.raidTone='signal';
          played.raidToneFor=incoming.targetSeat;
        }else if(freshJp)played.raidTone='jackpot';
        else if(newCue)played.raidTone='signal';
        else if((!incoming||['missed','great'].includes(incoming.state))&&heat>=3&&heat>oldHeat)
          played.raidTone=heat>=4?'deep':'drift';
      }
    }
    finishRound(room); prepareTurn(room);
  }
  return result;
}
// Opening wins can finish a round at start or next, without an action.
export function startVictoryJackpot(room,at,hit,totalDamage){
  const {match,raid}=room,c=raid.competition;
  raid.finale={kind:'victor',at,hit,totalDamage};
  if(!match.lastResult){
    // An interrupted deal has no winner. Release uncollected table stakes.
    const stakes=match.hanPool?.current;
    stakes?.forEach((chips,i)=>{match.chips[i]+=chips;});
    stakes?.fill(0);
    match.played++;
  }
  match.over=false;
  room.status='playing';
  delete room.results;
  delete raid.clockExpired;
  delete c.barrel;
  delete c.barrelRolled;
  delete c.armedAfter;
  c.jp='active';
  c.jpRound=match.played+1;
  startPoolRound(match);
  startCompetitionRound(room,random);
  finishRound(room);
  prepareTurn(room);
}

export function finishRound(room) {
  if (room.status !== 'playing') return;
  syncHanPool(room.match);
  if (room.match.round.phase !== 'over') return;
  const match=room.match;
  const finalJackpot=(room.raid?.finalDealerJackpot || room.raid?.finale) && competitionJackpotActive(room.raid);
  finishCompetitionRound(room);
  // Preserve the existing cap for competitive raid rooms saved before this release.
  if(room.raid?.dealerCycle)match.raidDealerLimit=true;
  const result=settlePoolRound(match);
  // Dealer scoring and the chip pool settle normally before the last dealer leaves.
  // Non-dealer wins and draws already advance the final dealer in settlePoolRound.
  if(finalJackpot && result.repeat){
    result.repeat=false;
    match.repeats=0;
    match.roundIndex++;
    match.dealer=(match.dealer+1)%match.seats;
    if(!match.over){
      match.over=true;
      recordSecretMatchFinish(match);
    }
  }
  if(room.raid?.finale && finalJackpot && !match.over){
    match.over=true;
    recordSecretMatchFinish(match);
  }
  if (!room.match.over) return;
  room.status = 'finished';
  if (room.kraken) {
    // Legacy battles that started before rated Kraken keep their original terms.
    if (room.krakenRated === true) room.results = room.members.map((member,index) => index === 0
      ? calculateKrakenRating(member.rating,room.match.chips[0],room.match.chips.slice(1)) : null);
    return;
  }
  room.results = room.members.map((member, index) => calculateRating({
    playerRating: member.rating,
    opponentRatings: room.members.filter((_, k) => k !== index).map(m => m.rating),
    playerChips: room.match.chips[index], opponentChips: room.match.chips.filter((_, k) => k !== index),
  }));
}

// Only the sole human owner of a CPU table can forfeit it. Rating remains server-owned.
export function forfeitCpuGame(room, seat) {
  const member = room.members[seat];
  if (room.status !== 'playing' || !room.match || !member?.id || member.id !== room.owner
      || room.members.some((other, index) => index !== seat && other.id)) {
    return { ok: false, reason: '途中終了できるのは、自分とCPUだけの対戦です。' };
  }
  const opponents = room.members.filter((_, index) => index !== seat);
  const result = room.kraken ? (room.krakenRated === true ? calculateKrakenRating(member.rating, 0, opponents.map(() => 1)) : null) : calculateRating({ playerRating: member.rating, opponentRatings: opponents.map(other => other.rating),
    playerChips: 0, opponentChips: opponents.map(() => 1) });
  room.results = room.members.map((_, index) => index === seat ? result : null);
  room.forfeited = true;
  room.match.over = true;
  // Existing clients already return to the lobby when a room is cancelled.
  room.status = 'cancelled';
  return { ok: true };
}

export function skipDepartedRaidSeats(room) {
  const round=room.match.round;
  let moved=false;
  if(round.phase==='deathSwap'){
    for(const i of [...round.deathSwap.seats]){
      if(raidSeatLeft(room,i)&&Rules.deathSwapCanChoose(round,i)){
        if(!Rules.deathSwap(round,i,null).ok)throw new Error('Departed exchange could not decline');
        moved=true;
      }
    }
    if(moved){finishRound(room);prepareTurn(room);}
    if(round.phase==='deathSwap')return moved;
  }
  for(let n=0;n<room.seats*4 && room.status==='playing' && round.phase!=='over' && raidSeatLeft(room,round.turn);n++){
    const seat=round.turn;
    if(round.phase==='deathSwap'){skipDepartedRaidSeats(room);return true;}
    if(round.phase==='play'&&!round.field.kind){
      round.events.push({type:'pass',by:seat,auto:true,raidLeft:true});
      round.turn=(seat+1)%room.seats;
      round.drew=false;
      finishRound(room);prepareTurn(room);
    }else if(!applyAction(room,seat,round.phase==='play'?{type:'pass'}:{type:round.phase,id:null},true).ok){
      throw new Error('Departed raid seat could not pass');
    }
    moved=true;
  }
  return moved;
}

export function tick(room, now = Date.now(), onTimeout) {
  if (room.status !== 'playing' || room.match.round.phase === 'over') return false;
  if(skipDepartedRaidSeats(room))return true;
  const forceStart=room.match.round.events.length;
  if (Rules.resolveForcedPasses(room.match.round)) {
    if(room.raid?.competitive)recordCompetitionFieldClear(room,room.match.round.events.slice(forceStart),random);
    finishRound(room); prepareTurn(room);
    return true;
  }
  const seat = room.match.round.turn, member = room.members[seat];
  const duration = turnDelay(room);
  if (duration === null || now < (room.raid?.clock?.choiceUntilMs ?? room.turnAt + duration)) return false;
  if (room.match.round.phase === 'deathSwap') {
    const round = room.match.round;
    for (const p of [...round.deathSwap.seats]) {
      if (!Rules.deathSwapCanChoose(round,p)) continue;
      if (!Rules.deathSwap(round,p,null).ok) throw new Error('Exchange timeout could not advance');
      onTimeout?.(p);
    }
    finishRound(room); prepareTurn(room);
    return true;
  }
  const auto = member.id && room.match.round.phase === 'ferry' ? {type:'ferry',id:null} : (!member.id && currentCpuPlan(room)?.action) || cpuDecision(room,seat);
  const result = applyAction(room, seat, auto, true);
  if (!result.ok) throw new Error('Automatic player produced an illegal action');
  onTimeout?.(seat);
  return true;
}
// A viewer always sits at zero. Hidden cards and randomness never cross this boundary.
export function viewRoom(room, userId, revision, privateFlagOwnerId, raidNow=Date.now()) {
  const offset = room.members.findIndex(m => m.id === userId);
  if (offset < 0) throw new Error('Room membership required');
  const count = room.members.length;
  const seat = value => value == null ? value : (value - offset + count) % count;
  const rotate = values => values.slice(offset).concat(values.slice(0, offset));
  const turnDurationMs = (room.raid?.clockExpired===true || room.raid?.outcome) ? null : turnDelay(room);
  const raid=room.raid;
  const forecast=raid && !raid.competitive && publicEncounter(room);
  // A private-deck forecast is never sent to teammates; they hear it from the captain.
  const encounter=forecast?.kind==='school'
    ? (forecast.targetSeat===offset ? {kind:forecast.kind,round:forecast.round,state:forecast.state,id:forecast.id,
       points:forecast.points,suit:forecast.suit,privateDeck:true,
       ...(forecast.previewing?{previewing:true}:{}),...(forecast.early?{early:true}:{})} : null)
    : forecast?.kind==='lamps' && raid.encounterPlan?.lit?.includes(offset) ? {...forecast,myLampLit:true}
    : forecast;
  const clock=raid && raidClockSnapshot(room,raidNow);
  const enemyOmen=raid && !raid.competitive && publicRaidEnemyOmen(room);
  const jackpot=raid && !raid.competitive && publicRaidJackpot(room);
  const damageAt=i=>raidDamageAt(raid,i);
  const raidView=raid && {
    day:'raid-lv-'+(raid.level??1), closesAt:raid.closesAt, maxHp:raid.maxHp, level:raid.level??1, crimson:raid.crimson===true, coop:raid.coop===true,
    ...(raid.outcome?{outcome:raid.outcome}:{}),
    ...(raid.finale?.kind==='victor'?{totalDamage:raid.finale.totalDamage,victory:{at:raid.finale.at,hit:{...raid.finale.hit,by:seat(raid.finale.hit.by)}}}:{}),
    ...(clock?{clock}:{}), ...(raid.oil?{oil:oilAt(room,raidNow,offset),departed:raidSeatLeft(room,offset)}:{}), ...(raid.clockExpired===true?{clockExpired:true}:{}),
    ...(encounter?{encounter}:{}),
    ...(enemyOmen?{enemyOmen}:{}),
    ...(jackpot?{jackpot}:{}),
    ...(raid.heat?.charge>=3&&(!forecast||['great','missed'].includes(forecast.state))?{omen:raid.heat.charge>=4?'high':'rising'}:{}),
    ...(encounter?.kind==='surge'&&!encounter.previewing&&activeEncounter(room)?{surge:encounter.state==='great'?'stopped':encounter.state==='partial'?'held':'approaching'}:{}),
    ...(room.status==='finished'&&Number.isInteger(raid.rewardPoints)?{rewardPoints:raidSeatLeft(room,offset)?0:raid.rewardPoints,
      ...(Number.isInteger(raid.jackpotPoints)?{normalRewardPoints:raidSeatLeft(room,offset)?0:raid.rewardPoints-raid.jackpotPoints,
        jackpotPoints:raidSeatLeft(room,offset)?0:raid.jackpotPoints}:{})}:{}),
    shipId:room.members[offset].shipId,
    ...competitionView(room,offset,seat),
    damage:damageAt(offset), teamDamage:room.members.reduce((sum,m,i)=>sum+(m.id?damageAt(i):0),0),
  };
  const result = {
    code: room.code, revision, status: room.status, seats: room.seats, ...(room.inviteRoom ? {inviteRoom:true} : {}), owner: room.owner === userId, forfeited: room.forfeited === true,
    members: rotate(room.members).map(m => {
      // Old saved rooms retain their roster ID; resolve the current official name without rewriting the match.
      const cpu = !m.id ? getCpuRosterEntry(m.cpuRosterId) : null;
      return {
        name: m.guestNumber>0 ? 'ゲスト'+m.guestNumber : cpu?.name ?? m.name, rating:m.rating, cpu:!m.id,
        ...(Number.isInteger(m.guestNumber) && m.id ? {guestNumber:m.guestNumber} : {}),
        ...(!m.id && room.christmasEvent === true && m.christmasSeat ? {christmasSeat:m.christmasSeat} : {}),
        ...(cpu ? {cpuRosterId:cpu.id} : {}),
        ...(raidSeatLeft(room,room.members.indexOf(m))?{departed:true}:{}),
        avatarId:m.id?cleanAvatarId(m.avatarId):null, shipId:m.id?cleanShipId(m.shipId):null,
        cardBackId:m.id?cleanCardBackId(m.cardBackId):null, flagId:m.id?visibleFlagId(m.flagId,m.id,privateFlagOwnerId):null,
      };
    }),
    deckPreference: room.deckRule === 'auto' || room.deckRule === 'beginner' ? 'apprentice' : 'standard',
    deckRule: room.match ? (room.match.arcanaTier ?? (room.match.minorOnly ? 'beginner' : 'standard')) : onlineDeckTier(room),
    ...(room.status === 'waiting' && room.members.length === 1 && !room.ratedCpuEntry
      ? { soloDeckRule: arcanaTierForRating(room.members[0].rating) } : {}),
    ...(raidView ? {raid:raidView} : {}),
    deadline: turnDurationMs === null ? null : (room.raid?.clock?.choiceUntilMs ?? room.turnAt + turnDurationMs), turnDurationMs, match: null,
  };
  if (room.status === 'finished') {
    const humans = room.members.filter(m => m.id);
    if (!raid && humans.length >= 2) result.rematch = {
      total: humans.length,
      ready: humans.filter(m => room.rematchReady?.includes(m.id)).length,
      mine: room.rematchReady?.includes(userId) ?? false,
      closed: room.rematchClosed === true,
      nextCode: room.nextMatchCode ?? null,
    };
  }
  if (!room.match) return result;
  const cue = room.invalidPlayCue;
  if (room.status === 'playing' && cue && cue.by !== offset && Date.now() - cue.at < INVALID_PLAY_VISIBLE_MS) {
    result.invalidPlayCue = { by: seat(cue.by), at: cue.at };
  }
  const match = JSON.parse(JSON.stringify(room.match)); delete match.rng; delete match.pot; delete match.rules?.ante;
  // Raid visuals and cues count actual deals, including dealer repeats.
  if(raid?.dealerCycle)match.raidTimed=true;
  const round = match.round;
  const privateGifts = new Set(round.privateGifts ?? []);
  delete round.privateGifts;
  delete round.declinedLegalPlay;
  delete round.priorBroadsides;
  delete round.scoredFiveRoles;
  delete match.broadsides;
  delete match.fiveCardPlayed;
  delete round.sinkOrSwimWinner;
  delete round.againstTideOpening;
  delete round.banishFinish;
  if (round.phase === 'deathSwap') {
    round.deathSwapCanChoose = !raidSeatLeft(room,offset) && Rules.deathSwapCanChoose(room.match.round,offset);
    result.deathSwapWindow = room.deathSwapWindow;
  }
  delete round.deathSwap;
  round.players = rotate(round.players).map((player, index) => ({ ...player,
    hand: index === 0 ? player.hand : player.hand.map(card => round.phase === 'over' && !room.raid?.clockExpired && !room.raid?.outcome && !privateGifts.has(card.id) ? card : {}),
  }));
  round.deck = round.deck.map(() => ({}));
  for (const key of ['dealer', 'last', 'turn', 'trashBy', 'giveTo', 'winner']) round[key] = seat(round[key]);
  round.han = rotate(round.han); round.passed = round.passed.map(seat);
  if (round.fiveCardFinishHan) round.fiveCardFinishHan = rotate(round.fiveCardFinishHan);
  if (round.tripletHan) round.tripletHan = rotate(round.tripletHan);
  if (round.temperanceHan) round.temperanceHan = rotate(round.temperanceHan);
  if (round.justiceHan) round.justiceHan = rotate(round.justiceHan);
  delete round.startingChips;
  if (round.majorClearHan) round.majorClearHan = rotate(round.majorClearHan);
  if (round.devilHan) round.devilHan = rotate(round.devilHan);
  if (round.devilTransferHan) round.devilTransferHan = rotate(round.devilTransferHan);
  for (const play of round.field.plays) play.by = seat(play.by);
  if (round.lastPlay) round.lastPlay.by = seat(round.lastPlay.by);
  // Winning a secret is private to its recipient; a later equipped flag is public.
  round.events = round.events.filter(e => e.type !== 'feedTheFish' && (e.type !== 'secretAchievement' || e.by === offset))
    .map(e => { if (e.type !== 'pass' || !e.forced) return e; const {forced,...visible}=e; return visible; });
  for (const event of round.events) {
    if ('raidToneFor' in event) {
      if (event.raidToneFor!==offset) delete event.raidTone;
      delete event.raidToneFor;
    }
    const privateFrom=event.type==='give'?event.by:event.type==='devilCardTransfer'?event.from:null;
    if(privateFrom!==null && privateFrom!==offset && event.to!==offset)delete event.card;
    if ('by' in event) event.by = seat(event.by);
    if ('from' in event) event.from = seat(event.from);
    if ('to' in event) event.to = seat(event.to);
  }
  if (match.hanPool) {
    match.hanPool.current = rotate(match.hanPool.current);
    match.hanPool.carry = rotate(match.hanPool.carry);
  }
  match.chips = rotate(match.chips); match.dealer = seat(match.dealer);
  if (match.lastResult) {
    const settlement = match.lastResult;
    delete settlement.pot;
    if (settlement.hanPool) settlement.hanPool.bySeat = rotate(settlement.hanPool.bySeat);
    settlement.winner = seat(settlement.winner); settlement.delta = rotate(settlement.delta);
    for (const payment of settlement.payments) payment.from = seat(payment.from);
  }
  match.startRating = room.members[offset].rating;
  match.opponentRatings = result.members.slice(1).map(m => m.rating);
  match.ratingResult = room.results?.[offset] ?? null;
  if (room.kraken && Number.isInteger(room.krakenDefeats)) match.krakenDefeats = room.krakenDefeats;
  if (room.crimsonKraken === true && Number.isInteger(room.crimsonKrakenDefeats)) match.crimsonKrakenDefeats = room.crimsonKrakenDefeats;
  if(room.status==='finished'&&!room.forfeited&&room.coinRewards?.[offset]>0)match.earnedCoins=room.coinRewards[offset];
  if(room.christmasEvent === true && offset===0 && room.status==='finished' && !room.forfeited && room.christmasBonus) match.christmasBonus=room.christmasBonus;
  if (room.christmasEvent === true && offset===0 && room.status==='finished' && !room.forfeited && room.christmasFlagUnlocked)
    match.christmasFlagUnlocked=true;
  result.match = match; return result;
}
