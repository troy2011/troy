import {raidApproachWindow} from './raid-approach-time.mjs';
// Personal lantern budget follows the account for one Japan calendar day; the departure day owns the entire voyage.
// No browser timestamps or client-supplied quantities participate.
export const raidOilDay = at => new Date(at + 9*60*60*1000).toISOString().slice(0,10);
export const RAID_OIL_MS=360_000;
export const RAID_SAIL_MIN_MS=20_000;
export const raidOilEnough=ms=>ms>=RAID_SAIL_MIN_MS;
export const RAID_OIL_NOTICE='出航にはランタンの油が20以上必要です。';
export const oilRemaining=(limit=RAID_OIL_MS,elapsed=0)=>Math.max(0,limit-Math.max(0,elapsed));
export const oilMl=ms=>Math.ceil(Math.max(0,ms)/1000);
export const raidSeatLeft=(room,seat)=>room.raid?.oil?.[seat]===0;
export const oilDeparture=(seats,cap=240_000)=>Math.min(cap,seats.reduce((sum,ms)=>sum+(ms??0),0));

function elapsedOil(clock,now){
  const until=clock.jpPaused?Infinity:raidApproachWindow(clock);
  const elapsed=Math.min(until,Math.max(0,now-clock.anchorMs));
  return elapsed*(clock.oilRate===2?2:1);
}
export function oilAt(room,now,seat) {
  const ms=room.raid?.oil?.[seat];
  if(!Number.isFinite(ms))return null;
  const clock=room.raid.clock;
  const burning=room.status==='playing' && Number.isFinite(clock?.anchorMs) && clock.oilSeats?.includes(seat);
  const elapsed=burning?elapsedOil(clock,now):0;
  return {...(burning?{anchorMs:clock.anchorMs}:{}),...(burning&&clock.oilRate===2?{burnRate:2}:{}),capacityMs:room.raid.oilCapacity?.[seat]??RAID_OIL_MS,remainingMs:oilRemaining(ms,elapsed),running:!!burning,serverNowMs:now};
}
export function oilExpiry(room){
  const clock=room.raid?.clock;
  if(room.status!=='playing'||!Number.isFinite(clock?.anchorMs))return null;
  const ms=(clock.oilSeats??[]).map(i=>room.raid.oil?.[i]).filter(v=>Number.isFinite(v)&&v>0);
  return ms.length?clock.anchorMs+Math.ceil(Math.min(...ms)/(clock.oilRate===2?2:1)):null;
}
export function chargeOil(room,now,{firedSeat}={}) {
  if (!room.raid?.oil) return;
  const prior=room.raid.clock;
  if(!Number.isFinite(prior?.anchorMs))return;
  const elapsed=elapsedOil(prior,now);
  for (const i of prior.oilSeats??[]) {
    // Experiment: immediate plays do not waive the oil needed to light a volley.
    const minimum=room.raid.levelTwoTactics===1&&!prior.jpPaused&&i===firedSeat
      ?3500*(prior.oilRate===2?2:1):0;
    room.raid.oil[i]=oilRemaining(room.raid.oil[i],Math.max(elapsed,minimum));
  }
}
