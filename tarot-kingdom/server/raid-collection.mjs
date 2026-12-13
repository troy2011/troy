import {cleanAvatarId} from './avatar-shop.mjs';
import {fleetCollectionMultiplier} from './ship-shop.mjs';
import {ownedMatchFlagCount} from './flag-loadout.mjs';

const DAILY=360_000, DAY=86_400_000;
export async function raidCollectionLoadout(db,userId,ownerId){
  const [ships,flags]=await Promise.all([
    db.prepare('SELECT ship_id FROM ship_ownership WHERE user_id=? AND applied=1').bind(userId).all(),
    ownedMatchFlagCount(db,userId,ownerId)
  ]);
  return {multiplier:fleetCollectionMultiplier(ships.results.map(row=>row.ship_id)),flags};
}

// First day keeps the pre-existing daily 360 mL. New ownership increases the
// capacity now, but can fill that new space only on later daily replenishments.
export function raidOilStock(day,start,avatars,history){
  const millis=value=>Date.parse(value+'T00:00:00Z');
  const target=millis(day),initial=millis(start),spent=new Map(history.map(x=>[x.day,x.spent]));
  if(!Number.isFinite(initial)||target<initial){
    return {ms:Math.max(0,DAILY-(spent.get(day)??0)),capacity:DAILY};
  }
  const supported=avatars.filter(a=>cleanAvatarId(a.avatar_id)!==null);
  const capacity=DAILY+supported.reduce((sum,a)=>sum+a.avatar_id*1000,0);
  let left=DAILY;
  for(let at=initial;at<=target;at+=DAY){
    const date=new Date(at).toISOString().slice(0,10);
    if(at!==initial){
      const refillCap=DAILY+supported.reduce((sum,a)=>sum+((a.raid_oil_earned_day??start)<date?a.avatar_id*1000:0),0);
      left=Math.min(refillCap,left+DAILY);
    }
    left=Math.max(0,left-(spent.get(date)??0));
  }
  return {ms:left,capacity};
}
