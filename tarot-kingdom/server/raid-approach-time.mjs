// Distance can move faster than real time; personal oil still uses the real
// interval in which a human is allowed to act. Both clocks share this edge.
export const raidRushRate=clock=>clock.rushRate??2;
export function raidApproachWindow(clock,left=clock.remainingMs){
  const rate=raidRushRate(clock);
  const accelerated=Math.min(Math.max(0,left)/rate,clock.rushMs??0);
  return Math.ceil((clock.holdMs??0)+Math.max(0,left)-accelerated*(rate-1));
}
