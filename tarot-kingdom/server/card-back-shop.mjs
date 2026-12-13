import {ShopError} from './avatar-shop.mjs';

// Permanent cosmetic ownership. Buying uses only earned avatar points.
const STARTER='skull';
const PRICES=new Map(Object.entries({skull:0,compass:100,kraken:150,chart:200,waves:250,moon:300}));
const CATALOG=[...PRICES].map(([id,price])=>({id,price}));
export const cleanCardBackId=id=>PRICES.has(id)?id:STARTER;
const fail=(status,message)=>{throw new ShopError(status,message);};
export async function cardBackIdFor(db,userId){
  const row=await db.prepare(`SELECT l.card_back_id AS id FROM card_back_loadouts l WHERE l.user_id=? AND
    (l.card_back_id='skull' OR EXISTS (SELECT 1 FROM card_back_ownership o WHERE o.user_id=l.user_id AND o.card_back_id=l.card_back_id AND o.applied=1))`).bind(userId).first();
  return cleanCardBackId(row?.id);
}
export async function readCardBackShop(db,userId){
  const row=await db.prepare(`SELECT COALESCE((SELECT gold FROM avatar_wallets WHERE user_id=?),0) AS gold,
    (SELECT json_group_array(card_back_id) FROM card_back_ownership WHERE user_id=? AND applied=1) AS owned,
    (SELECT card_back_id FROM card_back_loadouts WHERE user_id=?) AS equipped`).bind(userId,userId,userId).first();
  const ownedCardBackIds=[STARTER,...JSON.parse(row?.owned||'[]').filter(id=>id!==STARTER&&PRICES.has(id))];
  return {gold:row?.gold??0,ownedCardBackIds,equippedCardBackId:ownedCardBackIds.includes(row?.equipped)?row.equipped:STARTER,catalog:CATALOG};
}
export async function mutateCardBackShop(db,userId,{action,cardBackId,expectedPrice}){
  if(!['buy','equip'].includes(action)||!PRICES.has(cardBackId))fail(400,'操作やカード裏面を確認してください。');
  if(action==='equip'){
    await db.prepare(`INSERT INTO card_back_loadouts(user_id,card_back_id)
      SELECT ?,? WHERE ?='skull' OR EXISTS (SELECT 1 FROM card_back_ownership WHERE user_id=? AND card_back_id=? AND applied=1)
      ON CONFLICT(user_id) DO UPDATE SET card_back_id=excluded.card_back_id`).bind(userId,cardBackId,cardBackId,userId,cardBackId).run();
    const state=await readCardBackShop(db,userId);
    if(!state.ownedCardBackIds.includes(cardBackId))fail(409,'まだこのカード裏面を持っていません。');
    return state;
  }
  if(cardBackId===STARTER)return readCardBackShop(db,userId);
  const price=PRICES.get(cardBackId);
  if(expectedPrice!==price)fail(409,'価格を読み込み直してから購入してください。');
  const token=crypto.randomUUID();
  await db.batch([
    db.prepare(`INSERT INTO card_back_ownership(user_id,card_back_id,mutation)
      SELECT user_id,?,? FROM avatar_wallets WHERE user_id=? AND gold>=?
      ON CONFLICT(user_id,card_back_id) DO NOTHING`).bind(cardBackId,token,userId,price),
    db.prepare(`UPDATE avatar_wallets SET gold=gold-? WHERE user_id=? AND EXISTS
      (SELECT 1 FROM card_back_ownership WHERE user_id=? AND card_back_id=? AND mutation=? AND applied=0)`).bind(price,userId,userId,cardBackId,token),
    db.prepare(`UPDATE card_back_ownership SET applied=1 WHERE user_id=? AND card_back_id=? AND mutation=? AND applied=0`).bind(userId,cardBackId,token),
  ]);
  const state=await readCardBackShop(db,userId);
  if(!state.ownedCardBackIds.includes(cardBackId))fail(409,'アバターポイントが足りません。');
  return state;
}
