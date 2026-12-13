// A successful counter opens one aimed broadside per sailor. Off-target rounds
// build a personal reserve instead of paying the full shot through armor.
export const BROADSIDE=Object.freeze({guard:.22,capacity:550,releaseRate:1.6,openingDeals:1});
export function openBroadside(state,round,room){
  if(room.raid.levelTwoTactics!==1)return;
  state.opening={through:round+BROADSIDE.openingDeals,used:[]};
}
export const broadsideOpeningAt=(state,round)=>state?.opening?.through>=round?state.opening:null;

export function markBroadside(room,state,round,play,events,submerged,white){
  if(room.raid.levelTwoTactics!==1||submerged)return;
  const opening=broadsideOpeningAt(state,round);
  if(play&&white&&opening&&!opening.used.includes(play.by)){
    opening.used.push(play.by);
    play.raidBroadside=true;
    play.raidLv2Followup=true;
    if(play.kind==='normal')play.raidLv2PursuitOnly=true;
  }
  if(!opening)for(const event of events)event.raidArmored=true;
}
export function settleBroadsideDamage(raid,event,power){
  if(raid.levelTwoTactics!==1||raid.competition?.jp==='active')return power;
  const stock=raid.competition.lv2.stock??={};
  const seat=event.by;
  if(event.raidBroadside){
    const saved=stock[seat]??0;
    const recoverable=Math.min(saved,Math.max(0,Math.floor((999-power)/BROADSIDE.releaseRate)));
    stock[seat]=saved-recoverable;
    event.raidBroadsideReserve=recoverable;
    return power+Math.floor(recoverable*BROADSIDE.releaseRate);
  }
  if(event.raidArmored){
    const hit=power>0?Math.max(1,Math.floor(power*BROADSIDE.guard)):0;
    stock[seat]=Math.min(BROADSIDE.capacity,(stock[seat]??0)+Math.max(0,power-hit));
    return hit;
  }
  return power;
}
