// Canonical damage for the HUD, ranking, and stored damage receipts.
export const raidDamage=(base,ship,rating=1000)=>Math.floor(base*ship*rating/100_000);
export function raidDamageAt(raid,seat){
  return raid.cannonTotals?.[seat]??raidDamage(
    raid.cannonBases?.[seat]??(seat===0?raid.cannonBase??0:0),
    raid.multipliers?.[seat]??raid.multiplier,
    raid.cannonRatings?.[seat]??1000,
  );
}
export function varyRaidDamage(damage,random){
  // Integer hits use a symmetric one-point wobble where possible.
  // A one-point hit must not land for zero: keep it unchanged.
  if(damage<2)return damage;
  const roll=random();
  return damage+(roll<.15?-1:roll>=.85?1:0);
}


// Freeze the rules in each new voyage so reconnecting cannot change its damage.
// Bonuses are in base damage units, before the ship's existing multiplier.
export const RAID_CANNON_V2='combo-v1';
export const RAID_LIGHT_DAMAGE=21, RAID_HEAVY_DAMAGE=63;
export const raidComboBonus=streak=>streak===2?3:streak>=3?6:0;
export const raidAttackRating=rating=>Number.isFinite(rating)?Math.min(1400,Math.max(1000,Math.round(rating))):1000;
export const RAID_MAX_HIT_DAMAGE=999;
export const raidHitDamage=(exact,random=null)=>Math.min(RAID_MAX_HIT_DAMAGE,random?varyRaidDamage(exact,random):exact);

// Each physical card can fund at most one shot in the current field.
// On a Call the borrowed card is transferred from the clear to the role shot.
export const RAID_CANNON_FIELD='field-sum-v1';
export function* raidFieldShots(events,from,canFire,fleet=false) {
  const pending=new Map();
  let top=null, prior=null;
  const suits=fleet?new Map():null;
  const context=(play,cards,previous)=>fleet?{play,cards,prior:previous,minorSuitCount:suits.get(play?.by)?.size??0}:null;
  const value=c=>Number.isInteger(c?.num)&&c.num>=0&&c.num<=21?c.num:0;
  for(const [i,event] of events.entries()){
    if(event.type==='start'||event.type==='deal'){
      pending.clear();
      prior=null;suits?.clear();
      top=event.type==='start'?{cards:event.cards??[],opening:true}:null;
      continue;
    }
    if(event.type==='play'){
      // A successful counter that did not already clear or fire sends one intercept.
      // Its cards still contribute to a later ordinary field clear in the usual way.
      if(event.raidSubmerged){
        if(event.kind==='call'&&top?.cards[0])pending.delete(top.cards[0].id);
        top=event;
        continue;
      }
      if(event.raidLv2PursuitOnly){
        if(i>=from&&canFire(event.by))yield [event,Math.max(1,event.cards.reduce((sum,card)=>sum+value(card),0)),context(event,event.cards,top)];
        prior=top;top=event;
        continue;
      }
      if(event.raidInterceptOnly&&i>=from&&canFire(event.by))yield [event,0,null];
      const role=event.kind==='role'||event.kind==='call';
      const fired=role&&(i<from?event.raidDamage>0:canFire(event.by));
      const cards=event.cards??[];
      const borrowed=event.kind==='call'?top?.cards[0]:null;
      const addBorrowed=borrowed && !cards.some(card=>card.id===borrowed.id);
      if(fleet){
        if(!suits.has(event.by))suits.set(event.by,new Set());
        for(const card of cards)if(!card.major)suits.get(event.by).add(card.suit);
      }
      if(fired){
        let amount=cards.reduce((sum,card)=>sum+value(card),0);
        if(addBorrowed&&(pending.delete(borrowed.id)||top.opening))amount+=value(borrowed);
        for(const card of cards)pending.delete(card.id);
        if(i>=from&&amount>0){
          const all=addBorrowed?[...cards,borrowed]:cards;
          yield [event,amount,context(event,all,top)];
        }
      }else{
        for(const card of cards)pending.set(card.id,value(card));
      }
      prior=top;top=event;
    }else if(event.type==='clear'||event.type==='win'||event.type==='drawn'){
      if(event.type==='clear'&&i>=from&&canFire(event.by)){
        const amount=[...pending.values()].reduce((sum,n)=>sum+n,0);
        if(amount>0&&!event.raidSubmerged)yield [event,amount,context(top,top?.cards??[],prior)];
      }
      pending.clear();
      top=null;prior=null;
    }
  }
}
