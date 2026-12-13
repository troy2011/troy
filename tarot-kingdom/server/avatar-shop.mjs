// Standalone game-only coins; no deposit, transfer, cash or TROY integration.
// Starter selection is still complimentary; these are shop prices for all unowned avatars.
const PRICES=[100,100,100,100,100,100,100,200,250,250,300,350,400,500,450,600,750,700,700,800,900,1000];
const STARTER_COUNT=7;
const CATALOG=PRICES.map((price,id)=>Object.freeze({id,price}));
export const cleanAvatarId=id=>Number.isInteger(id)&&id>=0&&id<CATALOG.length?id:null;
export class ShopError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
const fail=(status,message)=>{throw new ShopError(status,message);};

export async function avatarIdFor(db,userId){
  const row=await db.prepare('SELECT w.equipped_avatar_id AS avatarId FROM avatar_wallets w '
    +'JOIN avatar_ownership o ON o.user_id=w.user_id AND o.avatar_id=w.equipped_avatar_id WHERE w.user_id=?').bind(userId).first();
  return cleanAvatarId(row?.avatarId);
}

async function snapshot(db,userId){
  const row=await db.prepare('SELECT w.gold,w.starter_avatar_id AS starterAvatarId,w.equipped_avatar_id AS equippedAvatarId, '
    +'(SELECT json_group_array(avatar_id) FROM avatar_ownership o WHERE o.user_id=w.user_id) AS owned '
    +'FROM avatar_wallets w WHERE w.user_id=?').bind(userId).first();
  const ownedAvatarIds=JSON.parse(row?.owned||'[]').map(cleanAvatarId).filter(x=>x!==null).sort((a,b)=>a-b);
  const equipped=cleanAvatarId(row?.equippedAvatarId);
  const starterAvatarId=cleanAvatarId(row?.starterAvatarId);
  return {gold:row?.gold??0, starterClaimed:starterAvatarId!==null&&starterAvatarId<STARTER_COUNT,
    ownedAvatarIds,equippedAvatarId:ownedAvatarIds.includes(equipped)?equipped:null,catalog:CATALOG,starterAvatarId};
}
const expose=({starterAvatarId,...result})=>result;
export const readAvatarShop=async(db,userId)=>expose(await snapshot(db,userId));

export async function mutateAvatarShop(db,userId,{action,avatarId,expectedPrice},{starterName=null}={}){
  if(!['starter','buy','equip'].includes(action)||cleanAvatarId(avatarId)===null)fail(400,'操作やキャラクターを確認してください。');
  if(action==='equip'){
    await db.prepare('UPDATE avatar_wallets SET equipped_avatar_id=? '
      +'WHERE user_id=? AND EXISTS(SELECT 1 FROM avatar_ownership WHERE user_id=? AND avatar_id=?)').bind(avatarId,userId,userId,avatarId).run();
    const state=await snapshot(db,userId);
    if(!state.ownedAvatarIds.includes(avatarId))fail(409,'まだこのキャラクターを持っていません。');
    return expose(state);
  }
  const starter=action==='starter';
  const price=CATALOG[avatarId].price;
  // Stale pages may still show the old price. Never charge without a matching quote.
  if(!starter&&expectedPrice!==price)fail(409,'価格が更新されました。ページを再読み込みして価格をご確認ください。');
  if(starter&&avatarId>=STARTER_COUNT)fail(400,'最初の仲間は大札0〜6から選んでください。');
  const token=crypto.randomUUID();
  const createWallet=db.prepare('INSERT INTO avatar_wallets(user_id) VALUES(?) ON CONFLICT(user_id) DO NOTHING').bind(userId);
  const insert=starter?db.prepare('INSERT INTO avatar_ownership(user_id,avatar_id,mutation) '
      +'SELECT user_id,?,? FROM avatar_wallets WHERE user_id=? AND starter_avatar_id IS NULL '
      +'ON CONFLICT(user_id,avatar_id) DO NOTHING').bind(avatarId,token,userId):
    db.prepare('INSERT INTO avatar_ownership(user_id,avatar_id,mutation) '
      +'SELECT user_id,?,? FROM avatar_wallets WHERE user_id=? AND starter_avatar_id IS NOT NULL AND gold>=? '
      +'ON CONFLICT(user_id,avatar_id) DO NOTHING').bind(avatarId,token,userId,price);
  // The mutation token is a receipt for this batch; a concurrent duplicate never deducts again.
  const apply=starter?db.prepare('UPDATE avatar_wallets SET starter_avatar_id=?, equipped_avatar_id=? '
       +'WHERE user_id=? AND starter_avatar_id IS NULL '
       +'AND EXISTS(SELECT 1 FROM avatar_ownership WHERE user_id=? AND avatar_id=? AND mutation=? AND applied=0)').bind(avatarId,avatarId,userId,userId,avatarId,token):
    db.prepare('UPDATE avatar_wallets SET gold=gold-? WHERE user_id=? '
         +'AND EXISTS(SELECT 1 FROM avatar_ownership WHERE user_id=? AND avatar_id=? AND mutation=? AND applied=0)').bind(price,userId,userId,avatarId,token);
  // Mark the receipt consumed in the same transaction, even if the transport retries this exact batch.
  const consume=db.prepare('UPDATE avatar_ownership SET applied=1 WHERE user_id=? AND avatar_id=? AND mutation=? AND applied=0').bind(userId,avatarId,token);
  const saveName=starter&&starterName!==null ? [db.prepare('UPDATE profiles SET name=? WHERE user_id=? '
    +'AND EXISTS(SELECT 1 FROM avatar_ownership WHERE user_id=? AND avatar_id=? AND mutation=? AND applied=0)')
    .bind(starterName,userId,userId,avatarId,token)] : [];
  const results=await db.batch([createWallet,insert,apply,...saveName,consume]);
  const state=await snapshot(db,userId);
  if(starter&&state.starterAvatarId!==avatarId)fail(409,'最初の仲間はすでに選んでいます。');
  if(!starter&&!state.starterClaimed)fail(409,'先に最初の仲間を選んでください。');
  if(!starter&&!results[1].meta.changes&&!state.ownedAvatarIds.includes(avatarId))fail(409,'コインが足りません。');
  return expose(state);
}

export function completedCoinRewards(room){
  if(room.status!=='finished'||room.forfeited===true||!room.match?.over||!room.results)return [];
  return room.members.map((member,seat)=>{
    if(!member.id)return null;
    const finalChips=room.match.chips?.[seat];
    return Number.isSafeInteger(finalChips)&&finalChips>0 ? Math.floor(finalChips/100) : 0;
  });
}

export function appendRewardStatements(statements,db,room,mutation){
  for(const [seat,gold] of (room.coinRewards||[]).entries()){
    const userId=room.members[seat]?.id;
    if(!userId||!Number.isSafeInteger(gold)||gold<=0)continue;
    const code=room.code;
    statements.push(db.prepare('INSERT INTO avatar_chip_rewards(code,user_id,gold,mutation) '
      +'SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?) '
      +'AND NOT EXISTS(SELECT 1 FROM avatar_match_rewards WHERE code=? AND user_id=?) '
      +'ON CONFLICT(code,user_id) DO NOTHING').bind(code,userId,gold,mutation,code,mutation,code,userId));
    statements.push(db.prepare('INSERT INTO avatar_wallets(user_id,gold) '
      +'SELECT user_id,gold FROM avatar_chip_rewards WHERE code=? AND user_id=? AND mutation=? AND credited=0 '
      +'ON CONFLICT(user_id) DO UPDATE SET gold=avatar_wallets.gold+excluded.gold').bind(code,userId,mutation));
    statements.push(db.prepare('UPDATE avatar_chip_rewards SET credited=1 WHERE code=? AND user_id=? AND mutation=? AND credited=0')
      .bind(code,userId,mutation));
  }
}
