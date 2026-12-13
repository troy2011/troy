import {christmasShipId, christmasShipWinGoal} from '../public/js/kingdomTable/christmasPrizes.js';
import {ShopError} from './avatar-shop.mjs';

// The entry hull is free for everyone and premium hulls at 5,000. Settled balance is shared with avatars;
// possessions, starter choice, and the equipped item are independent.
const STARTER='nameless';
const LEGACY_RANGER='starter-ranger-legacy-v1';
const PRICES=new Map(Object.entries({
  nameless:0,ranger:500,'mary-celeste':500,'cutty-sark':800,'golden-hind':1800,'queen-anne':3800,
  dutchman:5000,swallow:650,palatine:650,bounty:800,fancy:1050,
  caleuche:1300,constitution:1800,whydah:1800,beagle:1800,octavius:2600,
  victoria:2600,satisfaction:3200,deering:3200,naglfar:4300,'royal-fortune':5000,
  oseberg:1300,'adventure-galley':2600,'galera-real':3800,vasa:4300,
}));
// Hidden balance: starter is 100%, the strongest hulls are capped at 200%.
export const raidShipMultiplier=id=>100+Math.min(100,Math.floor((id===christmasShipId?5000:(PRICES.get(id)??0))/50));
const CATALOG=[...PRICES].map(([id,price])=>({id,price}));
export const cleanShipId=id=>PRICES.has(id)||id===christmasShipId?id:STARTER;
export function fleetCollectionMultiplier(ids){
  return 100+[...new Set(ids)].filter(id=>cleanShipId(id)===id)
    .reduce((sum,id)=>sum+raidShipMultiplier(id)-100,0);
}
const fail=(status,message)=>{throw new ShopError(status,message);};
// Shared by the match and leaderboard queries; p.user_id is always the profile being shown.
// Never use a pending/unowned ship. Legacy owners keep their original equipped Ranger.
export const EQUIPPED_SHIP_SQL = `COALESCE(
  (SELECT l.ship_id FROM ship_loadouts l WHERE l.user_id=p.user_id AND
    (l.ship_id='${STARTER}' OR EXISTS (SELECT 1 FROM ship_ownership o
      WHERE o.user_id=p.user_id AND o.ship_id=l.ship_id AND o.applied=1))),
  (SELECT 'ranger' FROM ship_ownership WHERE user_id=p.user_id AND ship_id='ranger'
    AND applied=1 AND mutation='${LEGACY_RANGER}'), '${STARTER}')`;
export async function shipIdFor(db,userId){
  const row=await db.prepare(`SELECT ${EQUIPPED_SHIP_SQL} AS id FROM (SELECT ? AS user_id) p`).bind(userId).first();
  return cleanShipId(row?.id);
}
export async function readShipShop(db,userId){
  const row=await db.prepare(`SELECT COALESCE((SELECT gold FROM avatar_wallets WHERE user_id=?1),0) AS gold,
    (SELECT json_group_array(ship_id) FROM ship_ownership WHERE user_id=?1 AND applied=1) AS owned,
    (SELECT ship_id FROM ship_loadouts WHERE user_id=?1) AS equipped,
    EXISTS(SELECT 1 FROM ship_ownership WHERE user_id=?1 AND ship_id='ranger' AND applied=1 AND mutation=?2) AS legacy`).bind(userId,LEGACY_RANGER).first();
  const ownedShipIds=[STARTER,...JSON.parse(row?.owned||'[]').filter(id=>id!==STARTER&&cleanShipId(id)===id)];
  return {gold:row?.gold??0,ownedShipIds,firepowerMultiplier:fleetCollectionMultiplier(ownedShipIds),equippedShipId:ownedShipIds.includes(row?.equipped)?row.equipped:row?.legacy?'ranger':STARTER,catalog:CATALOG};
}
export async function mutateShipShop(db,userId,{action,shipId,expectedPrice}){
  if(!['buy','equip'].includes(action)||cleanShipId(shipId)!==shipId)fail(400,'操作や船を確認してください。');
  if(action==='equip'){
    await db.prepare(`INSERT INTO ship_loadouts(user_id,ship_id)
      SELECT ?1,?2 WHERE ?2=?3 OR EXISTS (SELECT 1 FROM ship_ownership WHERE user_id=?1 AND ship_id=?2 AND applied=1)
      ON CONFLICT(user_id) DO UPDATE SET ship_id=excluded.ship_id`).bind(userId,shipId,STARTER).run();
    const state=await readShipShop(db,userId);
    if(!state.ownedShipIds.includes(shipId))fail(409,'まだこの船を持っていません。');
    return state;
  }
  if(shipId===christmasShipId)fail(403,`この船はサンタ卓で単独1位を${christmasShipWinGoal}回取ると解放されます。`);
  if(shipId===STARTER)return readShipShop(db,userId);
  const price=PRICES.get(shipId);
  if(expectedPrice!==price)fail(409,'価格を読み込み直してから購入してください。');
  const token=crypto.randomUUID();
  await db.batch([
    db.prepare(`INSERT INTO ship_ownership(user_id,ship_id,mutation)
      SELECT user_id,?,? FROM avatar_wallets WHERE user_id=? AND gold>=?
      ON CONFLICT(user_id,ship_id) DO NOTHING`).bind(shipId,token,userId,price),
    db.prepare(`UPDATE avatar_wallets SET gold=gold-? WHERE user_id=? AND EXISTS
      (SELECT 1 FROM ship_ownership WHERE user_id=? AND ship_id=? AND mutation=? AND applied=0)`).bind(price,userId,userId,shipId,token),
    db.prepare(`UPDATE ship_ownership SET applied=1 WHERE user_id=? AND ship_id=? AND mutation=? AND applied=0`).bind(userId,shipId,token),
  ]);
  const state=await readShipShop(db,userId);
  if(!state.ownedShipIds.includes(shipId))fail(409,'アバターポイントが足りません。');
  return state;
}
