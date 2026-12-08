// Provisional tuning for the unreleased, competitive raid. No ordinary-table rules change.
import {raidRoundProgress} from '../public/js/kingdomTable/match.js';
import {roleStrength,SUITS} from '../public/js/kingdomTable/rules.js';
import {chanceAt,raidSmallActionValue} from './raid-encounters.mjs';
import {RAID_OIL_MS,raidSeatLeft} from './raid-oil.mjs';

export const COMPETITIVE_TUNING=Object.freeze({
  normalMax:150, arcana:5, counter:20, jackpotPerCard:5, waveOilMs:6000, rushMs:8000, eightHoldMs:3000, eightRushMs:6000, salvoRushExtraMs:4000,  fishOilMs:12000,
  fishHandMax:5, fishAfterWaveChance:.25, barrelChance:.35, barrelOilMs:12000, barrelPot:15,
});
const {normalMax,arcana,counter,jackpotPerCard,waveOilMs,rushMs,eightHoldMs,eightRushMs,salvoRushExtraMs,fishOilMs,fishHandMax,fishAfterWaveChance,barrelChance,barrelOilMs,barrelPot}=COMPETITIVE_TUNING;
// Follow the actual hand comparator, including the Royal and Five Card ordering.
export const salvoHoldMs=role=>[0,5000,6000,7000,8000,9000,10000,11000,12000][role?roleStrength(role):0]??0;
const kinds=['wave','rush','undertow'];
const number=room=>raidRoundProgress(room.match)?.number;
const live=(room,i)=>Boolean(room.members[i]?.id)&&!raidSeatLeft(room,i);
const liveSeats=room=>room.members.flatMap((_,i)=>live(room,i)?[i]:[]);
const active=p=>p?.state==='pending';
export const jackpotChance=(count,humans=1)=>count>0?Math.min(18,2+2*count+2*(Math.max(1,humans)-1))/100:0;

export function startCompetitionRound(room,random){
  const raid=room.raid;
  if(!raid?.competitive)return;
  const c=raid.competition??={heat:0,sequence:0,roles:0,normal:room.members.map(()=>0),bonus:room.members.map(()=>0)};
  const n=number(room);
  c.round=n;c.pot=0;c.jpPot=0;delete c.event;delete c.deckFish;delete c.roundAward;
  if(!active(c.barrel)){delete c.barrel;delete c.barrelRolled;}
  if(n===4&&!c.jp){
    const chance=jackpotChance(c.roles,liveSeats(room).length);
    c.jp=chance>0&&random()<chance?'active':'missed';
  }
}

const playedEightCut=(play,events)=>play?.kind==='normal'&&play.cards.every(c=>c.num===8)&&events.some(e=>e.type==='cut'||e.type==='clear'&&e.by===play.by);
function isCounter(p,play,events){
  if(p.kind==='rush')return playedEightCut(play,events)||Boolean(play&&['role','call'].includes(play.kind)&&salvoHoldMs(play.role));
  if(!play||play.kind!=='normal')return false;
  const has=type=>events.some(e=>e.type===type);
  if(p.kind==='school')return events.some(e=>e.type==='lock');
  if(p.kind==='wave')return play.cards.some(c=>c.num===5)&&has('skip');
  if(p.kind==='undertow')return play.cards.every(c=>c.num===11)&&has('back');
  return false;
}
function fishAfterWave(room, wave, random){
  const c=room.raid.competition, round=room.match.round;
  if(c.deckFish||round.lock)return;
  const targets=liveSeats(room).filter(i=>round.players[i].hand.length<=fishHandMax);
  if(!targets.length||random()>=fishAfterWaveChance)return;
  c.deckFish={kind:'school',sequence:++c.sequence,state:'pending',previewing:false,waveId:wave.sequence,
    targetSeat:targets[Math.floor(random()*targets.length)],suit:SUITS[Math.floor(random()*SUITS.length)]};
}
function resolve(room,p,successful,events=[],random=Math.random){
  const c=room.raid.competition;
  p.early=successful&&p.previewing;
  p.previewing=false;
  p.state=successful?'great':'missed';
  if(successful){
    if(p.kind==='school'){
      p.matching=events.some(e=>e.type==='lock'&&e.suit===p.suit);
      c.oilDelta=(c.oilDelta??0)+(p.matching?fishOilMs:fishOilMs/2);
    }
    else c.pot=Math.min(normalMax,c.pot+counter);
    if(p.kind==='rush'){
      const play=events.find(e=>e.type==='play');
      p.holdMs=playedEightCut(play,events)?eightRushMs:salvoHoldMs(play.role)+salvoRushExtraMs;
      c.distanceHold=Math.max(c.distanceHold??0,p.holdMs);
    }
  }
  if(!successful&&p.kind==='wave')c.oilDelta=(c.oilDelta??0)-waveOilMs;
  if(!successful&&p.kind==='rush')c.distancePenalty=rushMs;
  if(!successful&&p.kind==='undertow')c.pot=0;
  if(!successful&&(p.kind==='wave'||p.kind==='rush'))fishAfterWave(room,p,random);
  if(!successful&&active(c.barrel)&&kinds.includes(p.kind)){
    c.barrel={...c.barrel,state:'swept',sweptBy:p.kind};
  }
}

// A full new field is the response window. Even a forced/CPU sweep is
// a real table boundary, but it never counts as a human forecast move.
export function recordCompetitionFieldClear(room,events,random=Math.random){
  const p=room.raid?.competition?.event;
  if(!active(p)||room.match.round.phase==='over'||!events.some(e=>e.type==='clear'))return;
  if(p.previewing){
    p.previewing=false;
    p.untilClear=true;
  }else if(p.untilClear&&p.kind!=='school')resolve(room,p,false,events,random);
}

export function recordCompetitionAction(room,seat,events,random,action){
  const c=room.raid.competition;
  if(!c||!live(room,seat))return;
  const play=events.find(e=>e.by===seat&&e.type==='play');
  // A pair already laid down wins the race with a wave caused by that
  // same play. Later pairs cannot get a barrel already washed away.
  if(active(c.barrel))claimBarrel(room,c,play,seat);
  recordCompetitiveHazards(room,seat,events,random,action,c,play);
  if(!c.barrel)rollBarrel(room,c,play,random);
}

function recordCompetitiveHazards(room,seat,events,random,action,c,play){
  if(play){
    if(playedEightCut(play,events))c.distanceHold=Math.max(c.distanceHold??0,eightHoldMs);
    c.pot=Math.min(normalMax,c.pot+arcana*play.cards.filter(card=>card.major).length);
    if(['role','call'].includes(play.kind)){
      const salvo=salvoHoldMs(play.role);
      c.distanceHold=Math.max(c.distanceHold??0,salvo);
      if(salvo)c.stackSalvo=true;
      if(c.round<=3)c.roles++;
    }
    if(c.round===4&&c.jp==='active')c.jpPot+=jackpotPerCard*play.cards.length;
  }
  const p=c.event, changed=!!play||(action==='pass'&&events.some(e=>e.type==='pass'&&e.by===seat&&!e.auto));
  const gained=raidSmallActionValue(seat,events);
  c.heat=Math.min(5,c.heat+gained);
  if(active(c.deckFish)&&isCounter(c.deckFish,play,events))resolve(room,c.deckFish,true,events,random);
  if(active(p)){
    if(isCounter(p,play,events))resolve(room,p,true,events,random);
    else if(room.match.round.phase!=='over'){
      if(p.previewing||p.untilClear){
        recordCompetitionFieldClear(room,events,random);
      }else if(changed&&--p.moves<=0)resolve(room,p,false,events,random); // already-running saved encounter
    }
    return;
  }
  // An ambient wave cue is tied to the accepted card, never a pass, choice, or CPU turn.
  if(!play||!gained||room.match.round.phase==='over')return;
  if(p&&!p.closedOnce){p.closedOnce=true;return;}
  if(!chanceAt(c.heat)||random()>=chanceAt(c.heat))return;
  const options=kinds.filter(kind=>kind!==c.previous&&(kind!=='undertow'||c.pot>0)&&(kind!=='rush'||c.jp!=='active'));
  if(!options.length)return;
  const kind=options[Math.floor(random()*options.length)];
  c.event={kind,sequence:++c.sequence,state:'pending',previewing:true};
  if(kind==='wave')play.raidTone='wave';
  c.previous=kind;c.heat=0;
}

// One optional draw per deal, independent from the hazard sequence and JP.
function claimBarrel(room,c,play,seat){
  if(play?.kind==='normal'&&play.cards.length===2){
    const points=Math.max(0,Math.min(barrelPot,normalMax-c.pot));
    c.pot+=points;
    c.barrel={...c.barrel,state:'great',seat,oilMs:0,points};
    if(Number.isFinite(room.raid.oil?.[seat]))c.barrelOil={seat,ms:barrelOilMs};
  }
}
function rollBarrel(room,c,play,random){
  if(!play||c.barrelRolled||room.match.round.phase!=='play'||active(c.event)||(c.event?.state==='missed'&&!c.event.closedOnce)||c.jp==='active')return;
  c.barrelRolled=true;
  if(random()<barrelChance)c.barrel={state:'pending',born:c.round};
}

export function finishCompetitionRound(room){
  const c=room.raid?.competition;
  if(!c||c.lastSettled===c.round)return;
  c.lastSettled=c.round;
  const winner=room.match.round.winner;
  // Ending the deal before a cue expires is not a failed response.
  if(active(c.event))delete c.event;
  if(active(c.deckFish))delete c.deckFish;
  const normal=live(room,winner)?Math.min(c.pot,Math.max(0,normalMax-c.normal[winner])):0;
  const bonus=live(room,winner)&&c.round===4&&c.jp==='active'?c.jpPot:0;
  if(normal||bonus){
    c.normal[winner]+=normal;c.bonus[winner]+=bonus;
  }
  if(c.round===4&&c.jp==='active')c.jp=bonus?'won':'missed';
  c.roundAward={winner,normal,bonus};
  c.pot=0;c.jpPot=0;
}

export function applyCompetitionPenalties(room){
  const raid=room.raid,c=raid.competition;
  if(!c)return {distancePenalty:0,distanceHold:0};
  const {oilDelta=0,distancePenalty=0,distanceHold=0,stackSalvo=false,barrelOil}=c;
  delete c.oilDelta;delete c.distancePenalty;delete c.distanceHold;delete c.stackSalvo;delete c.barrelOil;
  if((oilDelta||barrelOil)&&raid.oil)for(const i of liveSeats(room)){
    // Recover oil spent on this sortie. The persisted daily ledger records net usage.
    const capacity=raid.initialOil?.[i]??RAID_OIL_MS;
    const personal=barrelOil?.seat===i?barrelOil.ms:0;
    const afterHazard=Math.max(0,Math.min(capacity,raid.oil[i]+oilDelta));
    raid.oil[i]=Math.min(capacity,afterHazard+personal);
    if(personal&&c.barrel?.state==='great')c.barrel.oilMs=raid.oil[i]-afterHazard;
  }
  return {distancePenalty,distanceHold,...(stackSalvo?{stackSalvo:true}:{})};
}
export function competitionReward(room,seat){
  const c=room.raid?.competition;
  if(!c||!live(room,seat))return {normal:0,bonus:0,total:0};
  const normal=c.normal[seat]??0, bonus=c.bonus[seat]??0;
  return {normal,bonus,total:normal+bonus};
}
export function competitionView(room,offset,toSeat){
  const c=room.raid.competition;
  if(!c)return {};
  const p=c.event;
  const encounter=p&&(p.kind!=='school'||p.targetSeat===offset)?{
    kind:p.kind,round:c.round,id:p.sequence,state:p.state,previewing:p.previewing,early:p.early,...(p.holdMs?{holdMs:p.holdMs}:{}),
    ...(p.kind==='school'?{suit:p.suit,privateDeck:true,matching:p.matching===true}:{}),
  }:null;
  const fish=c.deckFish?.targetSeat===offset?c.deckFish:null;
  const deckFish=fish?{kind:'school',state:fish.state,round:c.round,id:fish.sequence,suit:fish.suit,
    waveId:fish.waveId,privateDeck:true,matching:fish.matching===true}:null;
  const barrel=c.barrel&&((room.status!=='finished'&&!room.raid.clockExpired)||c.barrel.state==='great')?{
    state:c.barrel.state,round:c.round,id:c.barrel.born??c.round,
    ...(c.barrel.state==='swept'?{sweptBy:c.barrel.sweptBy}:{}),
    ...(c.barrel.state==='great'?{points:c.barrel.points,own:c.barrel.seat===offset,
      ...(c.barrel.seat===offset?{oilMl:Math.floor(c.barrel.oilMs/1000)}:{})}:{}),
  }:null;
  const award=c.roundAward;
  const reward=competitionReward(room,offset);
  // Only one JP is payable per voyage. The existing bonus ledger retains its
  // recipient past the round transition, even if the client missed the win poll.
  const jpWinner=c.jp==='won'?c.bonus.findIndex(value=>value>0):-1;
  const jackpotResult=jpWinner<0?null:{round:4,winner:toSeat(jpWinner),points:c.bonus[jpWinner]};
  return {
    competitive:true,roundPot:c.pot, ...(barrel?{barrel}:{}), ...(encounter?{encounter}:{}), ...(deckFish?{deckFish}:{}),
    ...(c.round===4&&['active','won','missed'].includes(c.jp)?{jackpot:{state:c.jp,points:jackpotResult?.points??c.jpPot}}:{}),
    ...(jackpotResult?{jackpotResult}:{}),
    ...(award?{roundAward:{...award,winner:toSeat(award.winner)}}:{}),
    ...(room.status==='finished'?{rewardPoints:reward.total,normalRewardPoints:reward.normal,jackpotPoints:reward.bonus}:{}),
  };
}
