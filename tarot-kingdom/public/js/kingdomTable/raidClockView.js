// Interpolate an authoritative ship-clock snapshot. Local animation never
// extends the persisted clock or sends time amounts back to the server.
export function anchorRaidClock(clock, localNow) {
  if (!clock || !Number.isFinite(clock.totalMs) || clock.totalMs <= 0 ||
      !Number.isFinite(clock.remainingMs)) return null;
  const delay = Number.isFinite(clock.resumeAtMs) && Number.isFinite(clock.serverNowMs)
    ? Math.max(0,clock.resumeAtMs-clock.serverNowMs) : null;
  const startsAt=clock.running ? localNow : delay===null ? null : localNow+delay;
  const holdMs=Number.isFinite(clock.distanceHoldMs)&&clock.distanceHoldMs>0 ? clock.distanceHoldMs : 0;
  return {
    jpPaused:clock.jpPaused===true,
    ...(clock.rushBudgetMs?{rushBudgetMs:clock.rushBudgetMs,rushRate:clock.rushRate??2}:{}),
    // A generic pause includes entrance, animation grace and CPU thinking.
    // Only a positive earned hold or JP changes the creature's expression.
    holdStartsAt:holdMs ? Math.max(localNow,(startsAt??localNow+holdMs)-holdMs) : null,
    totalMs:clock.totalMs, ...(Number.isFinite(clock.startDistanceM)&&clock.startDistanceM>0?{startDistanceM:clock.startDistanceM}:{}), remainingMs:Math.max(0,Math.min(clock.totalMs,clock.remainingMs)),
    startsAt,
    ...(Number.isFinite(clock.cpuUntilMs)?{stopsAt:localNow+Math.max(0,clock.cpuUntilMs-clock.serverNowMs)}:{}),
  };
}
export const RAID_START_DISTANCE_M=480;
export function raidClockDisplay(anchor, localNow, surge='') {
  const sampledAt=Math.min(localNow,anchor.stopsAt??Infinity);
  const paused=anchor.startsAt===null || anchor.startsAt>sampledAt || localNow>=(anchor.stopsAt??Infinity);
  const elapsed=anchor.startsAt===null?0:Math.max(0,sampledAt-anchor.startsAt);
  const leftMs=Math.max(0,anchor.remainingMs-elapsed-Math.min(elapsed,anchor.rushBudgetMs??0)*((anchor.rushRate??2)-1));
  const seconds=Math.ceil(leftMs/1000);
  const digits=String(Math.floor(seconds/60))+':'+String(seconds%60).padStart(2,'0');
  const start=anchor.startDistanceM??RAID_START_DISTANCE_M;
  const baseM=start*leftMs/anchor.totalMs;
  const approach=Math.max(0,1-baseM/RAID_START_DISTANCE_M);
  const distanceM=leftMs===0?0:Math.max(1,Math.ceil(baseM-(surge==='approaching'?80:surge==='held'?40:0)));
  const stopped=leftMs>0&&(anchor.jpPaused || (anchor.holdStartsAt!==null &&
    sampledAt>=anchor.holdStartsAt && (anchor.startsAt===null || sampledAt<anchor.startsAt)));
  return {leftMs,paused,stopped,approach,digits,distanceM,stage:Math.min(5,1+Math.floor(5*approach))};
}
