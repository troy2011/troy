import {raidCollectionLoadout} from './raid-collection.mjs';
import {signedPlayer, incomingReferral, provisionReferralProfile, shareCode, lineShareResponse, recordReferralTurn, appendReferralRewards} from './referrals.mjs';
import {startCompetitionRound} from './raid-competition.mjs';
import {claimRaidVictoryPrize,stampWinningHit} from './raid-campaign.mjs';
import {RAID_OIL_NOTICE,raidOilDay,raidOilEnough,oilExpiry,raidSeatLeft} from './raid-oil.mjs';
import {advanceRaidClock,raidClockExpiry,raidClockSnapshot} from './raid-clock.mjs';
import { enterRaid, raidStatus, raidEntrance, publicRaidStatus, pinNextNormalRaid, openNextRaid, ordinaryKrakenCanAppear, ordinaryKrakenOpenGuard, ordinaryKrakenGuardArgs, creditRaidCannon, prepareFinishingHit, appendRaidProgress, appendRaidStart, raidMember, raidFinishGuard, settleExpiredRaid, availableRaidOil, raidEntryGuard, finishSupersededRaids, recordedOilSpentSql } from './kraken-raid.mjs';
import {appendChristmasShipGrant, countChristmasWins, ensureChristmasShip} from './christmas-prizes.mjs';
import {christmasSlayerFlag} from '../public/js/kingdomTable/christmasPrizes.js';
import { christmasPlayedDay, christmasStartDay, appendChristmasStart, christmasReward, appendChristmasClaim } from './christmas-event.mjs';
import { sitesMatchSpecialRoleKey } from '../public/js/kingdomTable/againstTide.js';
import { chooseRatedKrakenVariant, isCrimsonTier, KRAKEN_RATING } from './kraken-occurrence.mjs';
import { krakenHistory, hasKrakenEncounter, countKrakenDefeats, appendKrakenStartStatement, appendKrakenDefeatStatement } from './kraken-records.mjs';
import { krakenDefeated } from '../public/js/kingdomTable/krakenEncounter.js';
import {flagIdFor,equipFlag,hasTroyFlag,raidTopFinishes} from './flag-loadout.mjs';
import {troyFlag} from '../public/js/kingdomTable/privateFlags.js';
import {flagMatchRecords} from './flag-records.mjs';
import {cardBackIdFor,readCardBackShop,mutateCardBackShop} from './card-back-shop.mjs';
import {shipIdFor,raidShipMultiplier,readShipShop,mutateShipShop} from './ship-shop.mjs';
import { sitesIdentity } from './troy-auth.mjs';
import { readRatingLeaderboard } from './rating-leaderboard.mjs';
import { roleRecordKey, openingRoleKey, namedHanRoleKey, WEIGH_ANCHOR_KEY } from '../public/js/kingdomTable/roleRecordKey.js';
import { ranking } from '../public/js/kingdomTable/match.js';
import { startPoolRound } from '../public/js/kingdomTable/roundPool.js';
import {ShopError,avatarIdFor,readAvatarShop,mutateAvatarShop,completedCoinRewards,appendRewardStatements} from './avatar-shop.mjs';
import { random, startGame, applyAction, tick, viewRoom, forfeitCpuGame, finishRound, prepareTurn } from './game.mjs';

class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new ApiError(status, message); };
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const nameOf = (value, current) => (typeof value === 'string' ? value.trim().slice(0, 16) : '') || current || '旅人';
const CODE = /^(?:[0-9]{6}|[A-HJ-NP-Z2-9]{6})$/;
const ROOM_CODE_ATTEMPTS = 12;
const leaveResult = (room, seat) => ({ left: true, ...(room.forfeited ? { ratingResult: room.results?.[seat] ?? null } : {}) });
async function readBody(request) {
  if (!request.body) return '';
  const reader = request.body.getReader(), decoder = new TextDecoder();
  let size = 0, text = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) { await reader.cancel(); fail(413, '要求が大きすぎます。'); }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally { reader.releaseLock(); }
}

async function createRoom(db, userId, profile, body, privateFlagOwnerId, guestHost) {
  const [avatarId,shipId,cardBackId,flagId]=await Promise.all([avatarIdFor(db,userId),shipIdFor(db,userId),cardBackIdFor(db,userId),flagIdFor(db,userId,privateFlagOwnerId)]);
  for (let attempt = 0; attempt < ROOM_CODE_ATTEMPTS; attempt += 1) {
    const code = Array.from({ length: 6 }, () => String(Math.floor(random() * 10))).join('');
    if (await db.prepare('SELECT code FROM rooms WHERE code=?').bind(code).first()) continue;
    const room = { code, owner: userId, ...(body.inviteRoom === true && !body.ratedCpu ? {inviteRoom:true} : {}), ...(body.ratedCpu === true ? {ratedCpuEntry:true} : {deckRule:body.deckRule ?? 'full'}), seats: body.seats, status: 'waiting', turnAt: Date.now(), members: [{ id: userId, ...(guestHost && body.inviteRoom === true && !body.ratedCpu ? {guestNumber:0} : {}), name: nameOf(body.name, profile.name), rating: profile.rating, avatarId, shipId, cardBackId, flagId }], match: null };
    try {
      await db.batch([
        db.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,?)').bind(code, crypto.randomUUID(), JSON.stringify(room), Date.now()),
        db.prepare('INSERT INTO active_players(user_id,code) VALUES(?,?)').bind(userId, code),
        db.prepare('UPDATE profiles SET name=? WHERE user_id=?').bind(room.members[0].name, userId),
      ]);
      return room;
    } catch (error) {
      // Another creation may win the code or this account's active slot after our read.
      const active = await db.prepare('SELECT code FROM active_players WHERE user_id=?').bind(userId).first();
      if (active) fail(409, `参加中の部屋 ${active.code} に戻ってください。`);
      if (await db.prepare('SELECT code FROM rooms WHERE code=?').bind(code).first()) continue;
      throw error;
    }
  }
  fail(503, '部屋コードを発行できませんでした。もう一度お試しください。');
}

export async function handleApi(request, db, { identity = sitesIdentity(request), lineAvailable = false, guestAvailable = false, referralMode, readReferralGuest, referralNow = Date.now, privateFlagOwnerId, hiddenLeaderboardProfileId, readTroyFlagArt, krakenRandom = random, christmasRandom = random, christmasNow = Date.now, raidPreview = false, raidEntryPaused = false, raidCompetition = true, raidNow = Date.now, raidDamageRandom = random } = {}) {
  try {
    const url = new URL(request.url), userId = identity?.id;
    const referralActive = referralMode === 'on' || referralMode === 'drain';
    const importingLine = identity?.provider === 'line' && !identity.linkedBrowser
      && url.pathname === '/api/me' && url.searchParams.get('line-import') === '1';
    const bridgeInfo = { ...(referralMode === 'on' && signedPlayer(identity) && !importingLine ? {referralSharing:true} : {}), ...(raidPreview ? {raidPreview:true} : {}), ...(lineAvailable ? { lineAvailable:true } : {}), ...((lineAvailable || guestAvailable) ? { authProvider: identity?.provider ?? null } : {}), ...(guestAvailable ? { guestAvailable: true } : {}) };
    if (request.method !== 'GET' && request.headers.get('origin') !== url.origin) fail(403, 'このサイトから操作してください。');
    if (['/api/kraken-raid','/api/kraken-raid/claim'].includes(url.pathname) && !raidPreview) fail(404, 'レイドは準備中です。');
    if (url.pathname === '/api/referrals/share' && request.method === 'GET') {
      const inviter = referralMode === 'on' && signedPlayer(identity) ? userId : null;
      return lineShareResponse(db,inviter,referralNow(),url.searchParams.get('lang')==='en');
    }
    if (!userId) {
      if (url.pathname === '/api/me' && request.method === 'GET') return json({ user: null, ...bridgeInfo });
      fail(401, guestAvailable ? 'このブラウザで保存を有効にして、もう一度お試しください。' : 'オンライン対戦はログインが必要です。');
    }
    if (url.pathname === '/api/rating-leaderboard' && request.method === 'GET') {
      return json(await readRatingLeaderboard(db, hiddenLeaderboardProfileId, privateFlagOwnerId));
    }
    const readProfile = () => db.prepare('SELECT name,rating,games FROM profiles WHERE user_id=?').bind(userId).first();
    let profile = await readProfile();
    if (!importingLine && !identity.linkedBrowser && identity.provider !== 'guest' && (!profile || (referralActive && signedPlayer(identity) && url.pathname === '/api/me'))) {
      const insert = db.prepare('INSERT INTO profiles(user_id,name) VALUES(?,?) ON CONFLICT(user_id) DO NOTHING').bind(userId, '旅人');
      if (referralActive && signedPlayer(identity)) {
        const guest = await readReferralGuest?.();
        if (!profile || guest) await provisionReferralProfile(db,userId,insert,referralMode==='on' ? incomingReferral(request) : null,guest?.id);
      } else await insert.run();
      profile ??= await readProfile();
    }
    if (url.pathname === '/api/referrals/code' && ['POST','GET'].includes(request.method)) {
      if (referralMode !== 'on' || !signedPlayer(identity)) fail(403,'紹介リンクを作成できません。');
      return json(await shareCode(db,userId,referralNow(),request.method === 'POST'));
    }
    if (url.pathname === '/api/me' && request.method === 'GET') {
      if(importingLine && !profile)profile={name:'旅人',rating:1000,games:0};
      const active = await db.prepare('SELECT code FROM active_players WHERE user_id=?').bind(userId).first();
      const christmasWins=await countChristmasWins(db,userId);
      const santaPlayedDay=profile && await christmasPlayedDay(db,userId,christmasNow());
      return json({ user: {...profile,...(santaPlayedDay?{santaPlayedDay}:{}),...(christmasWins>0?{christmasWins}:{}),krakenDefeats:await countKrakenDefeats(db,userId),crimsonKrakenDefeats:await countKrakenDefeats(db,userId,true),avatarId:await avatarIdFor(db,userId),shipId:await shipIdFor(db,userId),cardBackId:await cardBackIdFor(db,userId)}, activeRoom: active?.code ?? null, ...bridgeInfo });
    }
    if (url.pathname === '/api/troy-flag-art' && request.method === 'GET') {
      if (url.searchParams.get('leaderboard') === '1') {
        const ranking = privateFlagOwnerId && await readRatingLeaderboard(db,hiddenLeaderboardProfileId,privateFlagOwnerId);
        if (!ranking?.entries.some(entry=>entry.publicTroyFlag === true)) fail(404,'旗が見つかりません。');
      } else if (!hasTroyFlag(userId,privateFlagOwnerId)) {
        const code=url.searchParams.get('room');
        if (!privateFlagOwnerId || !CODE.test(code??'')) fail(404,'旗が見つかりません。');
        const record=await db.prepare('SELECT state FROM rooms WHERE code=?').bind(code).first();
        const room=record ? JSON.parse(record.state) : null;
        if (!room || !['waiting','playing','finished'].includes(room.status) ||
            !room.members.some(m=>m.id===userId) ||
            !room.members.some(m=>hasTroyFlag(m.id,privateFlagOwnerId)&&m.flagId===troyFlag.id))
          fail(404,'旗が見つかりません。');
      }
      if (!readTroyFlagArt) fail(404,'旗が見つかりません。');
      return new Response(readTroyFlagArt(), {
        headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'},
      });
    }
    if (url.pathname === '/api/kraken-raid' && request.method === 'GET') {
      if(url.searchParams.get('entrance')==='1')return json(await raidEntrance(db,raidNow(),raidEntryPaused,hiddenLeaderboardProfileId,userId));
      const status=await publicRaidStatus(db,userId,raidNow(),url.searchParams.get('day'),raidEntryPaused,hiddenLeaderboardProfileId);
      if(!status)fail(404,'この襲来は見つかりません。');
      return json(status);
    }
    if (url.pathname === '/api/flag-loadout' && request.method === 'GET') {
      const flags=url.searchParams.get('raidFlags')==='1' ? {raidTopFinishes:await raidTopFinishes(db,userId)} : {};
      return json({flagId:await flagIdFor(db,userId,privateFlagOwnerId), ...flags, ...(hasTroyFlag(userId,privateFlagOwnerId) ? {hasTroyFlag:true} : {})});
    }
    if (url.pathname === '/api/flag-role-records' && request.method === 'GET') {
      const code=url.searchParams.get('room');
      return json(await flagMatchRecords(db,userId,CODE.test(code??'')?code:null));
    }
    if (url.pathname === '/api/role-records' && request.method === 'GET') {
      const { results } = await db.prepare('SELECT role_key, count(*) AS count FROM played_roles WHERE user_id=? GROUP BY role_key').bind(userId).all();
      return json({ counts: Object.fromEntries(results.map(row => [row.role_key, row.count])) });
    }
    if(url.pathname==='/api/card-back-shop'&&request.method==='GET')return json(await readCardBackShop(db,userId));
    if(url.pathname==='/api/ship-shop'&&request.method==='GET'){
      await ensureChristmasShip(db,userId);
      return json(await readShipShop(db,userId));
    }
    if(url.pathname==='/api/avatar-shop'&&request.method==='GET')return json(await readAvatarShop(db,userId));
    if (request.method === 'POST' && Number(request.headers.get('content-length') || 0) > 16384) fail(413, '要求が大きすぎます。');
    const raw = request.method === 'POST' ? await readBody(request) : '';
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch { fail(400, '要求を読み取れません。'); } }
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, '要求の形式を確認してください。');
    if(url.pathname==='/api/card-back-shop'&&request.method==='POST')return json(await mutateCardBackShop(db,userId,body));
    if(url.pathname==='/api/ship-shop'&&request.method==='POST')return json(await mutateShipShop(db,userId,body));
    if(url.pathname==='/api/avatar-shop'&&request.method==='POST')return json(await mutateAvatarShop(db,userId,body));
    if (url.pathname === '/api/profile' && request.method === 'POST') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if ((body.name !== undefined && (!name || name.length > 16 || /[\u0000-\u001f\u007f]/u.test(name))) ||
          (!name && body.starterAvatarId === undefined)) fail(400, '対戦名は1〜16文字で入力してください。');
      if (body.starterAvatarId !== undefined) {
        const shop = await readAvatarShop(db,userId);
        if (shop.starterClaimed) fail(409, '最初の仲間はすでに選んでいます。');
        await mutateAvatarShop(db,userId,{action:'starter',avatarId:body.starterAvatarId},{starterName:name || null});
      } else {
        await db.prepare('UPDATE profiles SET name=? WHERE user_id=?').bind(name,userId).run();
      }
      const saved = await db.prepare('SELECT name FROM profiles WHERE user_id=?').bind(userId).first();
      return json({name:saved.name,avatarId:await avatarIdFor(db,userId)});
    }
    if (url.pathname === '/api/flag-loadout' && request.method === 'POST') {
      const choice = await equipFlag(db,userId,body.flagId,privateFlagOwnerId);
      if (choice.error) fail(choice.error, choice.error===409 ? 'この旗の対戦用の解放条件を達成してください。' : choice.error===403 ? 'この旗は装備できません。' : '旗を確認してください。');
      return json(choice);
    }
    if (url.pathname === '/api/kraken-raid/claim' && request.method === 'POST') {
      const reward=await claimRaidVictoryPrize(db,body.level,userId,hiddenLeaderboardProfileId);
      if(!reward)fail(409,'受け取れる討伐報酬はありません。');
      return json(reward);
    }
    if (url.pathname === '/api/kraken-raid' && request.method === 'POST') {
      const result=await enterRaid(db,userId,profile,privateFlagOwnerId,raidNow,body.mode==='coop',raidCompetition,raidEntryPaused,hiddenLeaderboardProfileId);
      if(!result.view) fail(409,result.error);
      return json(result.view);
    }
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      if (Object.hasOwn(body, 'deckRule') && (body.ratedCpu === true || !['auto','full','standard','beginner'].includes(body.deckRule)))
        fail(400, '部屋のルールを確認してください。');
      if (![3, 4].includes(body.seats)) fail(400, '人数は3人または4人です。');
      const active = await db.prepare('SELECT code FROM active_players WHERE user_id=?').bind(userId).first();
      if (active) fail(409, `参加中の部屋 ${active.code} に戻ってください。`);
      const room = await createRoom(db, userId, profile, body, privateFlagOwnerId, identity.provider==='guest');
      return json(viewRoom(room, userId, 0, privateFlagOwnerId), 201);
    }
    const match = url.pathname.match(/^\/api\/rooms\/([^/]+)(?:\/(join|start|action|next|tick|leave|rematch))?$/);
    if (!match || !CODE.test(match[1])) fail(404, '部屋が見つかりません。');
    const code = match[1], operation = match[2];
    let record = await db.prepare('SELECT * FROM rooms WHERE code=?').bind(code).first();
    if (!record) fail(404, '部屋が見つかりません。');
    let room = JSON.parse(record.state);
    if (room.raid && !raidPreview) fail(404, '部屋が見つかりません。');
    let seat = room.members.findIndex(m => m.id === userId);
    const roomNow=room.raid?raidNow():undefined;
    if(room.raid && seat>=0 && (request.method==='GET'&&!operation || request.method==='POST'&&operation&&operation!=='leave')) {
      ({room,record}=await settleExpiredRaid(db,record,roomNow,false,hiddenLeaderboardProfileId));
      seat=room.members.findIndex(m=>m.id===userId);
      if ((room.raid.clockExpired||room.raid.outcome) && ['action','tick','next'].includes(operation))
        return json(viewRoom(room,userId,record.revision,privateFlagOwnerId,roomNow));
      // An inconsistent ledger must fail closed; no late move can spend a
      // ship clock that could not be settled.
      const expiry=Math.min(raidClockExpiry(room)??Infinity,oilExpiry(room)??Infinity);
      if (roomNow>=expiry && roomNow<room.raid.closesAt) fail(409,'レイドの結果をもう一度確認してください。');
    }
    const priorRaidClock=room.raid?raidClockSnapshot(room,roomNow):null;
    if (request.method === 'GET' && !operation) {
      if (seat < 0) fail(403, 'この部屋には参加していません。');
      return json(viewRoom(room, userId, record.revision, privateFlagOwnerId, roomNow));
    }
    if (request.method !== 'POST' || !operation) fail(405, '未対応の操作です。');
    if (Object.hasOwn(body,'deckRule')) fail(400, '部屋のルールは作成時に決まります。');
    const actionId = body.actionId;
    if (typeof actionId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(actionId)) fail(400, '操作IDが必要です。');
    const duplicate = await db.prepare('SELECT 1 FROM actions WHERE code=? AND user_id=? AND action_id=?').bind(code, userId, actionId).first();
    if (duplicate) {
      const left = seat < 0 || (operation === 'leave' && ['cancelled', 'finished'].includes(room.status));
      return json(left ? leaveResult(room, seat) : viewRoom(room, userId, record.revision, privateFlagOwnerId, roomNow));
    }
    if (operation !== 'join' && seat < 0) fail(403, 'この部屋には参加していません。');
    if (room.raid) {
      if (operation==='leave'&&room.status!=='waiting') return json({left:true});
      if (!room.raid.finale && raidNow()>=room.raid.closesAt && operation!=='leave') fail(410,'今回のレイドは終了しました。');
      if(raidSeatLeft(room,seat)&&['action','next'].includes(operation))return json(viewRoom(room,userId,record.revision,privateFlagOwnerId,roomNow));
      const allowed=room.status==='waiting'?['join','start','leave']:['action','tick','next'];
      if (operation==='join'&&seat>=0) return json(viewRoom(room,userId,record.revision,privateFlagOwnerId,roomNow));
      if (!allowed.includes(operation)) fail(409,'このレイドでは操作できません。');
    }
    const deathChoice = operation === 'action' && body.action?.type === 'deathSwap';
    if (deathChoice && (room.match?.round.phase !== 'deathSwap' || !room.deathSwapWindow || body.action.window !== room.deathSwapWindow))
      fail(409, 'この交換は終了しました。');
    if (operation !== 'join' && body.revision !== record.revision && !deathChoice) fail(409, '状態が更新されました。もう一度操作してください。');
    const extras = [];
    let cpuForfeit = false, continuation = null, krakenStart = null, soloStartRating = null, seenInTier = null, holidayStart = null;
    const playedRoleKeys = [];
    const raidEventStart=room.raid ? room.match?.round.events.length??0 : 0;
    const startingRaid=room.raid&&operation==='start';
    let raidStockSnapshot=null;
    if (operation === 'join') {
      if (seat >= 0) return json(viewRoom(room, userId, record.revision, privateFlagOwnerId, roomNow));
      if (room.ratedCpuEntry || room.status !== 'waiting' || room.members.length >= room.seats) fail(409, 'この部屋には参加できません。');
      if (room.raid) {
        await finishSupersededRaids(db,userId,room.raid,roomNow,hiddenLeaderboardProfileId);
        const oil=await availableRaidOil(db,raidOilDay(roomNow),userId);
        if(oil.active||!raidOilEnough(oil.ms))fail(409,oil.active?'出航中のレイドに戻ってください。':RAID_OIL_NOTICE);
        room.members.push(await raidMember(db,userId,profile,privateFlagOwnerId));
      } else {
        const active = await db.prepare('SELECT code FROM active_players WHERE user_id=?').bind(userId).first();
        if (active) fail(409, `参加中の部屋 ${active.code} に戻ってください。`);
        const invitedGuest = identity.provider==='guest' && (room.inviteRoom || body.invitation===true);
        const guestNumber = invitedGuest ? [1,2,3].find(n=>!room.members.some(m=>m.guestNumber===n)) : undefined;
        const name = body.invitation===true ? profile.name : nameOf(body.name,profile.name);
        room.members.push({ id: userId, ...(invitedGuest ? {guestNumber} : {}), name, rating: profile.rating, avatarId:await avatarIdFor(db,userId), shipId:await shipIdFor(db,userId), cardBackId:await cardBackIdFor(db,userId), flagId:await flagIdFor(db,userId,privateFlagOwnerId) });
        extras.push(['INSERT INTO active_players(user_id,code) SELECT ?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)', [userId, code]]);
        if (body.invitation !== true) extras.push(['UPDATE profiles SET name=? WHERE user_id=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)', [room.members.at(-1).name, userId]]);
      }
    } else if (operation === 'start') {
      if (room.owner !== userId || room.status !== 'waiting') fail(403, '部屋を作った人が開始してください。');
      if (room.raid) {
        if (room.members.length<2) fail(409,'仲間が1人以上そろうまで待ってください。');
        await Promise.all(room.members.map(m=>finishSupersededRaids(db,m.id,room.raid,roomNow,hiddenLeaderboardProfileId)));
        room.raid.oilDay=raidOilDay(roomNow);
        const stocks=await Promise.all(room.members.map(m=>availableRaidOil(db,room.raid.oilDay,m.id)));
        if(stocks.some(oil=>oil.active))fail(409,'すでに出航中の仲間がいます。');
        const low=stocks.findIndex(oil=>!raidOilEnough(oil.ms));
        if(low!==-1)fail(409,room.members[low].name+'：'+RAID_OIL_NOTICE);
        room.raid.oil=stocks.map(oil=>oil.ms);room.raid.initialOil=[...room.raid.oil];
        room.raid.oilCapacity=stocks.map(oil=>oil.capacity);
        raidStockSnapshot=stocks.map(oil=>oil.spent);
        if(room.raid.competitive){
          const collection=await Promise.all(room.members.map(m=>raidCollectionLoadout(db,m.id,privateFlagOwnerId)));
          room.raid.multipliers=collection.map(x=>x.multiplier);room.raid.collectionFlags=collection.map(x=>x.flags);
        }else room.raid.multipliers=room.members.map(m=>raidShipMultiplier(m.shipId));
      }
      if (!room.raid && !body.fillCpu && room.members.length !== room.seats) fail(409, '参加者を待つか、CPUを追加してください。');
      if (!room.raid && body.fillCpu === true && room.members.length === 1) {
        // Eligibility comes from the persisted account, never from a client-supplied rating.
        room.members[0].rating = profile.rating;
        if (room.ratedCpuEntry) soloStartRating = profile.rating;
        if (soloStartRating !== null) holidayStart = await christmasStartDay(db,userId,christmasNow(),christmasRandom);
        if (holidayStart) {
          room.christmasEvent = true;
          room.christmasEncounterDay = holidayStart;
        } else if (soloStartRating !== null && soloStartRating >= KRAKEN_RATING &&
          (!raidPreview || isCrimsonTier(soloStartRating) || await ordinaryKrakenCanAppear(db,raidNow(),hiddenLeaderboardProfileId))) {
          seenInTier = await hasKrakenEncounter(db,userId,isCrimsonTier(soloStartRating));
          const variant = chooseRatedKrakenVariant({rating:soloStartRating,seen:seenInTier},krakenRandom);
          if (variant) {
            krakenStart = variant.encounter;
            room.kraken = true;
            room.krakenRated = true;
            if (variant.crimson) room.crimsonKraken = true;
          }
        }
      }
      if (room.raid || room.members.length > 1 && room.deckRule === 'auto') {
        await Promise.all(room.members.filter(member => !!member.id).map(async member => {
          const current = await db.prepare('SELECT rating FROM profiles WHERE user_id=?').bind(member.id).first();
          if (Number.isFinite(current?.rating)) member.rating = current.rating;
        }));
      }
      startGame(room,roomNow);
    } else if (operation === 'action') {
      if (room.status !== 'playing') fail(409, '対戦中ではありません。');
      const eventCount = room.match.round.events.length;
      const outcome = applyAction(room, seat, body.action || {});
      if (!outcome.ok) fail(422, outcome.reason || 'この操作はできません。');
      if (outcome.ignored) return json(viewRoom(room, userId, record.revision, privateFlagOwnerId, roomNow));
      if (referralActive && body.action.type !== 'invalidPlayCue') recordReferralTurn(room,seat,true);
      // The accepted move and its classification come from the authoritative engine, not the request.
      const played = room.match.round.lastPlay;
      if (body.action?.type === 'play' && played?.by === seat && (played.type === 'role' || played.type === 'call')) {
        const key = roleRecordKey(played.role);
        if (key && !room.kraken) playedRoleKeys.push(key);
      }
      if (body.action?.type === 'play' && !room.kraken) {
        playedRoleKeys.push(...new Set(room.match.round.events.slice(eventCount).filter(event => event.by === seat).map(namedHanRoleKey).filter(Boolean)));
      }
    } else if (operation === 'tick') {
      const onTimeout = referralActive ? seat => recordReferralTurn(room,seat,false) : undefined;
      if (!tick(room,Date.now(),onTimeout)) return json(viewRoom(room, userId, record.revision, privateFlagOwnerId, roomNow));
    } else if (operation === 'next') {
      if (room.status !== 'playing' || room.match.round.phase !== 'over') fail(409, '局が終わるまで待ってください。');
      if(room.raid)delete room.raid.cannonStreaks;
      room.match.rng = random; startPoolRound(room.match); startCompetitionRound(room,random); finishRound(room); prepareTurn(room);
    } else if (operation === 'rematch') {
      const humans = room.members.filter(member => member.id);
      if (room.status !== 'finished' || humans.length < 2 || room.rematchClosed) fail(409, 'この対戦は連戦できません。');
      if (room.nextMatchCode) return json(viewRoom(room, userId, record.revision, privateFlagOwnerId, roomNow));
      if (await db.prepare('SELECT code FROM active_players WHERE user_id=?').bind(userId).first()) fail(409, '別の部屋に参加中です。');
      room.rematchReady = Array.from(new Set([...(room.rematchReady ?? []), userId]));
      if (humans.every(member => room.rematchReady.includes(member.id))) {
        // Keep each result, reward and action keyed to its own match code.
        // The old lobby is a redirect for these members only, never rewritten as a match.
        let nextCode;
        for (let attempt = 0; attempt < ROOM_CODE_ATTEMPTS; attempt++) {
          const candidate = Array.from({length:6},()=>String(Math.floor(random()*10))).join('');
          if (!await db.prepare('SELECT code FROM rooms WHERE code=?').bind(candidate).first()) { nextCode = candidate; break; }
        }
        if (!nextCode) fail(503, '部屋コードを発行できませんでした。もう一度お試しください。');
        const members = await Promise.all(humans.map(async member => {
          const active = await db.prepare('SELECT code FROM active_players WHERE user_id=?').bind(member.id).first();
          if (active) fail(409, '別の部屋に参加中の人がいるため、連戦を開始できません。');
          const nextProfile = await db.prepare('SELECT rating FROM profiles WHERE user_id=?').bind(member.id).first();
          return {...member, rating: nextProfile.rating, flagId:await flagIdFor(db,member.id,privateFlagOwnerId)};
        }));
        continuation = {code:nextCode,owner:room.owner,seats:room.seats,members,...(room.inviteRoom ? {inviteRoom:true} : {}),deckRule:room.deckRule ?? 'standard',status:'waiting'};
        startGame(continuation);
        room.nextMatchCode = nextCode;
      }
    } else if (operation === 'leave') {
      if (room.status === 'finished' && room.members.filter(member => member.id).length >= 2) {
        if (room.nextMatchCode) return json(viewRoom(room, userId, record.revision, privateFlagOwnerId, roomNow));
        room.rematchClosed = true;
      }
      if (room.status === 'playing') {
        const outcome = forfeitCpuGame(room, seat);
        if (!outcome.ok) fail(409, '対人戦は対戦中の席を保持します。離席中は60秒後にCPUが代行します。');
        cpuForfeit = true;
      }
      if (room.owner === userId && room.status === 'waiting') {
        room.status = 'cancelled';
        extras.push(['DELETE FROM active_players WHERE code=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)', [code]]);
      } else if (room.status === 'waiting') {
        room.members = room.members.filter(m => m.id !== userId);
        extras.push(['DELETE FROM active_players WHERE user_id=? AND code=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)', [userId, code]]);
      }
    }
    const newRaidEvents=room.raid && ['action','tick'].includes(operation) ? room.match.round.events.slice(raidEventStart):[];
    if(room.raid && ['action','tick','next'].includes(operation) && !(operation==='action' && body.action?.type==='invalidPlayCue'))
      advanceRaidClock(room,roomNow,priorRaidClock,operation,newRaidEvents);
    let genuineFinish=room.status==='finished'&&JSON.parse(record.state).status!=='finished'&&!cpuForfeit;
    if (genuineFinish && !room.forfeited && !room.kraken && room.members.filter(m=>m.id).length>=2) {
      const [leader,second]=ranking(room.match);
      const winnerId=room.members[leader.seat]?.id;
      if (winnerId && leader.chips>second.chips && !await db.prepare('SELECT 1 FROM played_roles WHERE user_id=? AND role_key=? LIMIT 1').bind(winnerId,WEIGH_ANCHOR_KEY).first())
        room.match.round.events.push({type:'secretAchievement',by:leader.seat,secretId:WEIGH_ANCHOR_KEY});
    }
    const defeated = room.kraken && !room.raid && genuineFinish && krakenDefeated(room.match);
    const crimson = room.crimsonKraken === true;
    if (defeated) {
      const key = crimson ? 'crimsonKrakenDefeats' : 'krakenDefeats';
      room[key] = 1 + await countKrakenDefeats(db,userId,crimson);
    }
    if (genuineFinish && !room.kraken) room.coinRewards=completedCoinRewards(room);
    const holidayReward = genuineFinish ? await christmasReward(db,room) : null;
    if (holidayReward) {
      room.christmasBonus=holidayReward.bonus;
      room.coinRewards[0] += holidayReward.bonus;
    }
    if (genuineFinish && room.christmasEvent === true && room.match.chips.slice(1).every(chips=>room.match.chips[0]>chips)) {
      if (1 + await countChristmasWins(db,room.members[0].id) === christmasSlayerFlag.goal) room.christmasFlagUnlocked = true;
    }
    const mutation = crypto.randomUUID();
    // Pin the profile and the selected tier's first/seen status in the same
    // write as the room. This covers missed rolls as well as boss rolls.
    let startGuard = '';
    const guards = [];
    if (soloStartRating !== null) {
      startGuard = ' AND EXISTS(SELECT 1 FROM profiles WHERE user_id=? AND rating=?)';
      guards.push(userId,soloStartRating);
      if (seenInTier !== null) {
        startGuard += ` AND ${seenInTier ? '' : 'NOT '}EXISTS(SELECT 1 FROM ${krakenHistory(isCrimsonTier(soloStartRating))} WHERE user_id=?)`;
        guards.push(userId);
      }
    }
    if (krakenStart && raidPreview && room.crimsonKraken !== true) {
      // A concurrent tenth win may have opened the raid since the encounter roll.
      startGuard += ' AND '+ordinaryKrakenOpenGuard;
      guards.push(...ordinaryKrakenGuardArgs(raidNow()));
    }
    if (holidayStart) {
      startGuard += ' AND NOT EXISTS(SELECT 1 FROM christmas_daily_encounters WHERE user_id=? AND jst_day=?)';
      guards.push(userId,holidayStart);
    }
    if (holidayReward) {
      startGuard += ' AND NOT EXISTS(SELECT 1 FROM christmas_daily_bonuses WHERE user_id=? AND jst_day=?)';
      guards.push(room.members[0].id,holidayReward.day);
    }
    const raidSavedAt=room.raid ? raidNow() : null;
    if(room.raid && !room.raid.finale && operation!=='leave' && raidSavedAt>=room.raid.closesAt) fail(410,'今回のレイドは終了しました。');
    const raidHit=room.raid && ['action','tick'].includes(operation) && creditRaidCannon(room,raidEventStart,raidDamageRandom);
    const savedFinale=JSON.parse(record.state).raid?.finale;
    if(raidHit){
      const frontier=await prepareFinishingHit(db,room,newRaidEvents,raidSavedAt,roomNow);
      startGuard+=frontier.sql;
      guards.push(...frontier.args);
      genuineFinish=room.status==='finished';
    }
    if (genuineFinish && room.raid && !room.forfeited) {
      const guard=raidFinishGuard(room);
      startGuard+=guard.sql;guards.push(...guard.args);
    }
    if(startingRaid){
      const ids=room.members.filter(m=>m.id).map(m=>m.id);
      startGuard+=` AND ${raidEntryGuard(ids.map(()=>'?').join(','))} AND ?>(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day=?)`;
      guards.push(...ids,room.raid.maxHp,room.raid.day);
      for(const [i,id] of ids.entries()){
        startGuard+=` AND (${recordedOilSpentSql})=?`;
        guards.push(id,raidStockSnapshot[i]);
      }
    }
    if(room.raid&&operation!=='leave'&&!savedFinale){
      // A finishing cannon in a different room can win between our read and batch.
      startGuard+=' AND NOT EXISTS(SELECT 1 FROM kraken_raid_milestones WHERE threshold=? AND defeated_at IS NOT NULL)';
      guards.push(room.raid.milestone);
    }
    const statements = [db.prepare('UPDATE rooms SET state=?,revision=revision+1,mutation=?,updated_at=? WHERE code=? AND revision=?'+startGuard)
      .bind(JSON.stringify(room), mutation, Date.now(), code, record.revision, ...guards)];
    if (startingRaid) appendRaidStart(statements,db,room,mutation,raidSavedAt,genuineFinish);
    else if (room.raid && (raidHit || genuineFinish || room.raid.oil)) appendRaidProgress(statements,db,room,mutation,genuineFinish,raidSavedAt);
    if (holidayStart) appendChristmasStart(statements,db,userId,code,holidayStart,mutation);
    if (krakenStart) appendKrakenStartStatement(statements,db,{userId,code,mutation,crimson});
    if (defeated) {
      const at=raidNow();
      if(raidPreview)statements.push(pinNextNormalRaid(db,at,hiddenLeaderboardProfileId));
      appendKrakenDefeatStatement(statements,db,{userId,code,mutation,crimson});
      if(raidPreview)statements.push(openNextRaid(db,at));
    }
    statements.push(db.prepare('INSERT INTO actions(code,user_id,action_id) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)').bind(code, userId, actionId, code, mutation));
    if (continuation) {
      const next = continuation;
      const guard = ' WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)';
      statements.push(db.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) SELECT ?,0,?,?,?' + guard)
        .bind(next.code, crypto.randomUUID(), JSON.stringify(next), Date.now(), code, mutation));
      for (const member of next.members.filter(m => m.id)) {
        statements.push(db.prepare('INSERT INTO active_players(user_id,code) SELECT ?,?' + guard).bind(member.id,next.code,code,mutation));
      }
      const winner = next.match.round.winner;
      const key = openingRoleKey(next.match.round.events.find(event=>event.type==='win' && event.by===winner));
      if (key && next.members[winner]?.id) {
        statements.push(db.prepare('INSERT INTO played_roles(user_id,code,action_id,role_key) SELECT ?,?,?,?' + guard)
          .bind(next.members[winner].id,next.code,'opening:1',key,code,mutation));
      }
    }
    for (const [index, roleKey] of playedRoleKeys.entries()) {
      // Additional roles from the same action need distinct storage keys. Clients cannot use a colon.
      const recordId = index ? actionId + ':' + roleKey : actionId;
      statements.push(db.prepare('INSERT OR IGNORE INTO played_roles(user_id,code,action_id,role_key) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)').bind(userId, code, recordId, roleKey, code, mutation));
    }
    // Opening roles are resolved on the deal, not attributed to the starter or the next-button user.
    if (!room.kraken && (operation === 'start' || operation === 'next')) {
      const round = room.match?.round;
      const winner = round?.winner;
      const winnerId = room.members[winner]?.id;
      const openingKey = openingRoleKey(round?.events.find(event => event.type === 'win' && event.by === winner));
      if (winnerId && openingKey) {
        // A colon cannot appear in a client action ID. Match.played is the completed-round ordinal.
        const dealId = `opening:${room.match.played}`;
        statements.push(db.prepare('INSERT OR IGNORE INTO played_roles(user_id,code,action_id,role_key) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)').bind(winnerId, code, dealId, openingKey, code, mutation));
      }
    }
    const before = JSON.parse(record.state);
    const settledNow = room.match?.lastResult && (room.match.played > (before.match?.played || 0));
    if (settledNow && !cpuForfeit && !room.kraken) {
      for (const event of room.match.round.events) {
        const key = sitesMatchSpecialRoleKey(event), member = room.members[event.by];
        if (!key || !member?.id) continue;
        const id = `special:${room.match.played}:${event.by}:${key}` + (Number.isSafeInteger(event.occurrence) ? `:${event.occurrence}` : '');
        const firstOnly = key===WEIGH_ANCHOR_KEY ? ' AND NOT EXISTS(SELECT 1 FROM played_roles WHERE user_id=? AND role_key=?)' : '';
        const guard = firstOnly ? [member.id,key] : [];
        statements.push(db.prepare('INSERT OR IGNORE INTO played_roles(user_id,code,action_id,role_key) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)'+firstOnly).bind(member.id, code, id, key, code, mutation,...guard));
      }
    }
    for (const [sql, values] of extras) statements.push(db.prepare(sql).bind(...values, code, mutation));
    if (cpuForfeit || genuineFinish) {
      for (let index = 0; index < room.members.length; index++) {
        const member = room.members[index]; const rating = room.results?.[index];
        if (!member.id || !rating) continue;
        statements.push(db.prepare('INSERT INTO rating_results(code,user_id,previous,rating) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)').bind(code, member.id, rating.previous, rating.rating, code, mutation));
        statements.push(db.prepare('UPDATE profiles SET rating=?,games=games+1 WHERE user_id=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)').bind(rating.rating, member.id, code, mutation));
        if (genuineFinish && room.christmasEvent === true && index === 0) appendChristmasShipGrant(statements,db,member.id,code,mutation);
      }
      statements.push(db.prepare('DELETE FROM active_players WHERE code=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)').bind(code, code, mutation));
    }
    if(holidayReward)appendChristmasClaim(statements,db,room,holidayReward.day,mutation);
    if(genuineFinish&&!room.kraken)appendRewardStatements(statements,db,room,mutation);
    if (referralActive && genuineFinish) appendReferralRewards(statements,db,room,mutation,referralNow());
    if (raidHit){
      statements.push(stampWinningHit(db,room.raid,raidSavedAt,code,mutation));
      statements.push(pinNextNormalRaid(db,raidSavedAt,hiddenLeaderboardProfileId));
      if(genuineFinish&&!room.raid.finale)statements.push(db.prepare(`UPDATE rooms SET state=json_set(state,'$.raid.outcome','saved')
        WHERE code=? AND mutation=? AND EXISTS(SELECT 1 FROM kraken_raid_milestones WHERE threshold=? AND defeated_at=?)`)
        .bind(code,mutation,room.raid.milestone,raidSavedAt));
      statements.push(db.prepare("SELECT COALESCE(SUM(cannon_damage),0) AS damage FROM kraken_raid_runs WHERE jst_day=?").bind(room.raid.day));
    }
    const saved = await db.batch(statements);
    if(room.raid && seat>=0 && ['action','tick','next'].includes(operation) && (!saved[0].meta.changes || raidHit && saved.at(-1).results[0].damage>=room.raid.maxHp)){
      const row=await db.prepare('SELECT * FROM rooms WHERE code=?').bind(code).first();
      const end=await settleExpiredRaid(db,row,raidNow(),false,hiddenLeaderboardProfileId);
      if(saved[0].meta.changes && end.room.raid.finale || end.room.raid.outcome || (raidHit&&saved[0].meta.changes&&end.room.status==='finished'&&saved.at(-1).results[0].damage>=room.raid.maxHp)){
        const winView=viewRoom(end.room,userId,end.record.revision,privateFlagOwnerId,raidNow());
        if(raidHit&&saved[0].meta.changes){winView.raid.totalDamage=saved.at(-1).results[0].damage;if(!end.room.raid.finale)winView.raid.outcome??='saved';}
        return json(winView);
      }
    }
    if (!saved[0].meta.changes&&startingRaid) {
      const status=await raidStatus(db,userId,raidNow(),room.raid.day);
      if(status.defeated)fail(409,'今回のクラーケンは撃退されました。');
      for(const member of room.members.filter(m=>m.id)){
        if(await db.prepare('SELECT code FROM kraken_raid_runs WHERE jst_day=? AND user_id=? AND code<>? AND settled_at IS NULL').bind(room.raid.day,member.id,room.code).first())
          fail(409,member.name+'は今回すでに出航しています。');
      }
    }
    if (!saved[0].meta.changes) fail(409, '状態が更新されました。もう一度操作してください。');
    const view = operation === 'leave' ? leaveResult(room,seat) : viewRoom(room,userId,record.revision+1,privateFlagOwnerId,room.raid?raidNow():undefined);
    if (raidHit) view.raid.totalDamage=saved.at(-1).results[0].damage;
    return json(view);
  } catch (error) {
    if (error instanceof ApiError || error instanceof ShopError) return json({ error: error.message }, error.status);
    console.error('Game API request failed', error?.name);
    return json({ error: '保存できませんでした。状態を確認して、同じ操作を再試行してください。' }, 503);
  }
}
