import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleApi } from '../server/api.mjs';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
import {appendRewardStatements,completedCoinRewards} from '../server/avatar-shop.mjs';

function database({legacyChristmas=false}={}) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../drizzle/0000_zippy_whirlwind.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0001_avatar_shop.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0002_played_roles.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0003_avatar_chip_rewards.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0005_ship_shop.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0009_flag_loadouts.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0006_card_back_shop.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0010_kraken_encounters.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0011_crimson_kraken_encounters.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0012_christmas_daily_bonuses.sql', import.meta.url), 'utf8'));
  if (!legacyChristmas) sql.exec(readFileSync(new URL('../drizzle/0013_christmas_daily_encounters.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0014_christmas_leaderboard_peaks.sql',import.meta.url),'utf8'));
  let failAt = -1, replayNext = false;
  const db = { sql, failBatch: (index=0) => { failAt=index; }, replayBatch:()=>{replayNext=true;}, prepare(query) {
    return { values: [], bind(...values) { this.values = values; return this; },
      args() { return query.includes('?1')?[Object.fromEntries(this.values.map((value,index)=>['?'+(index+1),value]))]:this.values; },
      first() { return Promise.resolve(sql.prepare(query).get(...this.args()) ?? null); },
      all() { return Promise.resolve({ results: sql.prepare(query).all(...this.args()) }); },
      run() { const r = sql.prepare(query).run(...this.args()); return { meta: { changes: Number(r.changes) } }; },
    };
  }, async batch(statements) {
    const replay=replayNext; replayNext=false;
    const apply=()=>{
      sql.exec('BEGIN');
      try {
        const results=[];
        for(const [index,statement] of statements.entries()){
          results.push(statement.run());
          if(failAt===index){failAt=-1;throw new Error('Injected storage failure');}
        }
        sql.exec('COMMIT');return results;
      }catch(error){sql.exec('ROLLBACK');throw error;}
    };
    const result=apply();
    if(replay)apply();
    return result;
  } };
  return db;
}
function client(db, id, apiOptions) {
  return async (path, body, origin = 'https://game.test') => {
    const headers = { Origin: origin };
    if (id) { headers['oai-authenticated-user-id'] = id; headers['oai-authenticated-user-email'] = `${id}@example.test`; }
    const response = await handleApi(new Request(`https://game.test/api${path}`, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers }), db, {christmasRandom:()=>.99, ...apiOptions});
    return { status: response.status, ...await response.json() };
  };
}
const envelope = view => ({ revision: view.revision, actionId: crypto.randomUUID() });
async function setup(db, seats = 3) {
  const players = Array.from({ length: seats }, (_, index) => client(db, `player-${index}`));
  let room = await players[0]('/rooms', { seats, name: '船長' });
  assert.equal(room.status, 'waiting');
  for (let index = 1; index < seats; index++) assert.equal((await players[index](`/rooms/${room.code}/join`, { actionId: crypto.randomUUID(), name: `仲間${index}` })).status, 'waiting');
  room = await players[0](`/rooms/${room.code}`);
  room = await players[0](`/rooms/${room.code}/start`, { ...envelope(room), fillCpu: false });
  assert.equal(room.status, 'playing'); return { players, code: room.code, room };
}
test('identity, membership, origin, own turn and private hand boundaries', async () => {
  const db = database(), { players, room, code } = await setup(db);
  assert.equal((await client(db, null)(`/rooms/${code}`)).status, 401);
  assert.equal((await client(db, 'outsider')(`/rooms/${code}`)).status, 403);
  assert.equal((await players[0](`/rooms/${code}/action`, { ...envelope(room), action: { type: 'pass' } }, 'https://evil.test')).status, 403);
  assert.equal((await players[0]('/rooms', { seats: 3 })).status, 409);
  const serialized = JSON.stringify(room);
  const state = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  for (let index = 1; index < 3; index++) for (const card of state.match.round.players[index].hand) assert.ok(!serialized.includes(`"id":"${card.id}"`));
  for (const card of state.match.round.deck) assert.ok(!serialized.includes(`"id":"${card.id}"`));
  assert.ok(!serialized.includes('player-0')); assert.ok(!serialized.includes('@example.test'));
  const outOfTurn = (state.match.round.turn + 1) % 3;
  const view = await players[outOfTurn](`/rooms/${code}`);
  assert.equal((await players[outOfTurn](`/rooms/${code}/action`, { ...envelope(view), action: { type: 'pass' } })).status, 422);
  db.sql.close();
});
test('a complete 4-human match settles once, survives duplicate/stale requests and storage rollback', async () => {
  const db = database(), { players, code } = await setup(db, 4);
  let lastPayload, lastPlayer, count = 0, rolledBack = false, duplicate = false;
  while (true) {
    const state = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
    if (state.status === 'finished') break;
    assert.ok(count++ < 3000, 'match must terminate');
    const player = players[state.match.round.turn];
    const view = await player(`/rooms/${code}`);
    const operation = view.match.round.phase === 'over' ? 'next' : 'action';
    const action = operation === 'action' ? chooseAction(view.match.round, 0, { rating: 1000 }) : null;
    if (action?.type === 'deathSwap') action.window = view.deathSwapWindow;
    const payload = { ...envelope(view), action };
    if (!rolledBack) {
      db.failBatch();
      assert.equal((await player(`/rooms/${code}/${operation}`, payload)).status, 503);
      assert.equal((await player(`/rooms/${code}`)).revision, view.revision);
      rolledBack = true;
    }
    const result = await player(`/rooms/${code}/${operation}`, payload);
    assert.ok(!result.error, result.error);
    if (!duplicate) {
      assert.equal((await player(`/rooms/${code}/${operation}`, payload)).revision, result.revision);
      assert.equal((await player(`/rooms/${code}/${operation}`, { ...payload, actionId: crypto.randomUUID() })).status, 409);
      duplicate = true;
    }
    lastPayload = payload; lastPlayer = player;
  }
  const before = db.sql.prepare('SELECT * FROM profiles ORDER BY user_id').all();
  assert.ok(before.every(profile => profile.games === 1));
  assert.equal(db.sql.prepare('SELECT count(*) AS count FROM rating_results').get().count, 4);
  assert.equal(db.sql.prepare('SELECT count(*) AS count FROM active_players').get().count, 0);
  await lastPlayer(`/rooms/${code}/action`, lastPayload);
  assert.deepEqual(db.sql.prepare('SELECT * FROM profiles ORDER BY user_id').all(), before);
  db.sql.close();
});
test('CPU seats adapt to the player rating, timeout ticks are server timed, and lobby cancellation releases seats', async () => {
  const db = database(), owner = client(db, 'owner'), guest = client(db, 'guest');
  let room = await owner('/rooms', { seats: 3 });
  await guest(`/rooms/${room.code}/join`, { actionId: crypto.randomUUID() });
  room = await owner(`/rooms/${room.code}`);
  assert.equal((await guest(`/rooms/${room.code}/start`, { ...envelope(room), fillCpu: true })).status, 403);
  await owner(`/rooms/${room.code}/leave`, envelope(room));
  assert.equal(db.sql.prepare('SELECT count(*) AS count FROM active_players').get().count, 0);
  room = await owner('/rooms', { seats: 3 });
  room = await owner(`/rooms/${room.code}/start`, { ...envelope(room), fillCpu: true });
  assert.equal(room.members.filter(member => member.cpu).length, 2);
  const before = room.revision;
  const ticked = await owner(`/rooms/${room.code}/tick`, envelope(room));
  assert.equal(ticked.revision, before);
  db.sql.close();
});

test('rated CPU lobby starts and resumes with a single frozen lineup for strength, display and settlement', async () => {
  for (const seats of [3, 4]) for (const rating of [100, 1000, 1200, 1299, 1300, 3000]) {
    const db = database();
    try {
      const { owner, view } = await cpuTable(db, seats, rating);
      const {getCpuRosterEntry,CPU_ROSTER}=await import('../public/js/kingdomTable/cpuRoster.js');
      const lineup = view => view.members.slice(1).map(m => [m.cpuRosterId,m.rating,m.name]);
      const snapshot = lineup(view);
      const center=Math.max(1000,Math.min(1475,rating));
      const window=CPU_ROSTER.filter(c=>Math.abs(c.rating-center)<=75);
      const eligible=window.length>=4?window:[...window,...CPU_ROSTER.filter(c=>c.rating<center-75).reverse().slice(0,4-window.length)];
      assert.equal(snapshot.length,seats-1);
      assert.equal(new Set(snapshot.map(([id])=>id)).size,seats-1);
      for(const [id,value,name] of snapshot){
        const entry=getCpuRosterEntry(id);
        assert.equal(value,entry?.rating); assert.equal(name,entry?.name);
        assert.ok(eligible.includes(entry));
      }
      assert.equal('cpuPolicy' in view, false);
      const saved = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(view.code).state);
      assert.equal(saved.cpuPolicy, 'solo-own-rating-v1');
      assert.ok(saved.members.every(m => !('strategyRating' in m)));
      assert.deepEqual(lineup(saved), snapshot); assert.equal(view.match.startRating, rating);
      assert.equal((await owner('/me')).user.rating, rating);
      assert.deepEqual(lineup(await owner(`/rooms/${view.code}`)), snapshot);
    } finally { db.sql.close(); }
  }
});

test('friendly rooms with two people keep the old CPU backfill ratings', async () => {
  const db = database();
  try {
    const owner = client(db, 'owner'), guest = client(db, 'guest');
    let room = await owner('/rooms', { seats: 3 });
    await guest(`/rooms/${room.code}/join`, { actionId: crypto.randomUUID() });
    room = await owner(`/rooms/${room.code}`);
    room = await owner(`/rooms/${room.code}/start`, { ...envelope(room), fillCpu: true });
    const bot = room.members.filter(member => member.cpu);
    assert.equal(bot.length, 1);
    assert.ok([920, 1080].includes(bot[0].rating));
  } finally { db.sql.close(); }
});

for (const seats of [3, 4]) test(`a full ${seats}-seat CPU match persists a shared account rating exactly once`, async () => {
  const db = database(), owner = client(db, 'cpu-owner');
  await owner('/me');
  db.sql.prepare('UPDATE profiles SET rating=1080 WHERE user_id=?').run('cpu-owner');
  let room = await owner('/rooms', { seats });
  room = await owner(`/rooms/${room.code}/start`, { ...envelope(room), fillCpu: true });
  assert.equal(room.match.startRating, 1080);
  assert.equal(room.members.filter(member => member.cpu).length, seats - 1);
  let count = 0, lastOperation, lastPayload;
  while (room.status !== 'finished') {
    assert.ok(count++ < 3000, 'CPU match must terminate');
    let operation, action;
    if (room.match.round.phase === 'over') operation = 'next';
    else if (room.match.round.turn === 0) {
      operation = 'action'; action = chooseAction(room.match.round, 0);
    } else {
      // Advance only the local fixture's server clock; no client clock/cheat path exists.
      const stored = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
      stored.turnAt = Date.now() - 2000;
      db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored), room.code);
      operation = 'tick';
    }
    if (action?.type === 'deathSwap') action.window = room.deathSwapWindow;
    const payload = { ...envelope(room), action };
    room = await owner(`/rooms/${room.code}/${operation}`, payload);
    assert.ok(!room.error, room.error);
    lastOperation = operation; lastPayload = payload;
  }
  const profile = await owner('/me');
  assert.equal(profile.user.games, 1);
  assert.equal(profile.user.rating, room.match.ratingResult.rating);
  assert.equal(room.match.ratingResult.previous, 1080);
  assert.equal(profile.activeRoom, null);
  await owner(`/rooms/${room.code}/${lastOperation}`, lastPayload);
  assert.equal((await owner('/me')).user.games, 1);
  assert.equal(db.sql.prepare('SELECT count(*) AS count FROM rating_results').get().count, 1);
  assert.equal((await owner(`/rooms/${room.code}/leave`, envelope(room))).left, true);
  assert.equal((await owner('/me')).user.games, 1, 'leaving a completed game does not add a forfeit');
  const nextRoom = await owner('/rooms', { seats });
  assert.equal(nextRoom.members[0].rating, profile.user.rating);
  db.sql.close();
});

async function cpuTable(db, seats = 3, rating = 1000) {
  const owner = client(db, 'forfeit-owner');
  await owner('/me'); db.sql.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(rating, 'forfeit-owner');
  let view = await owner('/rooms', { seats });
  const start = envelope(view);
  view = await owner(`/rooms/${view.code}/start`, { ...start, fillCpu: true });
  return { owner, view, start };
}

for (const seats of [3, 4]) test(`forfeiting a ${seats}-seat CPU table settles one loss and lets its owner join a friend`, async () => {
  const { calculateRating } = await import('../public/js/kingdomTable/rating.js');
  const db = database(), { owner, view } = await cpuTable(db, seats);
  const friend = client(db, 'friend'); const invitation = await friend('/rooms', { seats });
  const expected = calculateRating({ playerRating: 1000, opponentRatings: view.members.slice(1).map(member => member.rating), playerChips: 0, opponentChips: Array(seats - 1).fill(1) });
  const payload = { ...envelope(view), winner: true, rating: 3000 };
  const ended = await owner(`/rooms/${view.code}/leave`, payload);
  assert.equal(ended.left, true); assert.deepEqual(ended.ratingResult, expected);
  const stored = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(view.code).state);
  assert.equal(stored.status, 'cancelled'); assert.equal(stored.forfeited, true); assert.equal(stored.match.over, true);
  let profile = await owner('/me'); assert.equal(profile.activeRoom, null); assert.equal(profile.user.games, 1); assert.equal(profile.user.rating, expected.rating);
  assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results WHERE code=?').get(view.code).n, 1);
  const joined = await owner(`/rooms/${invitation.code}/join`, { actionId: crypto.randomUUID() });
  assert.equal(joined.status, 'waiting');
  const retry = await owner(`/rooms/${view.code}/leave`, payload); assert.equal(retry.left, true);
  const cancelledView = await owner(`/rooms/${view.code}`);
  assert.equal((await owner(`/rooms/${view.code}/leave`, envelope(cancelledView))).left, true);
  profile = await owner('/me'); assert.equal(profile.activeRoom, invitation.code); assert.equal(profile.user.games, 1); assert.equal(profile.user.rating, expected.rating);
  db.sql.close();
});

test('CPU forfeiture keeps identity, origin, membership and revision boundaries', async () => {
  const db = database(), { owner, view, start } = await cpuTable(db);
  assert.equal((await client(db, null)(`/rooms/${view.code}/leave`, envelope(view))).status, 401);
  assert.equal((await client(db, 'outsider')(`/rooms/${view.code}/leave`, envelope(view))).status, 403);
  assert.equal((await owner(`/rooms/${view.code}/leave`, envelope(view), 'https://evil.test')).status, 403);
  assert.equal((await owner(`/rooms/${view.code}/leave`, { ...envelope(view), revision: view.revision - 1 })).status, 409);
  // Reusing an earlier start action ID must not falsely acknowledge a successful exit.
  const reused = await owner(`/rooms/${view.code}/leave`, { ...envelope(view), actionId: start.actionId });
  assert.equal(reused.left, undefined); assert.equal(reused.status, 'playing');
  const profile = await owner('/me'); assert.equal(profile.activeRoom, view.code); assert.equal(profile.user.games, 0); assert.equal(profile.user.rating, 1000);
  db.sql.close();
});

test('human and mixed tables still keep their seats when leave is requested', async () => {
  const db = database(), humans = await setup(db);
  for (const player of humans.players) {
    const view = await player(`/rooms/${humans.code}`);
    assert.equal((await player(`/rooms/${humans.code}/leave`, envelope(view))).status, 409);
  }
  const owner = client(db, 'mixed-owner'), guest = client(db, 'mixed-guest');
  let view = await owner('/rooms', { seats: 3 });
  await guest(`/rooms/${view.code}/join`, { actionId: crypto.randomUUID() }); view = await owner(`/rooms/${view.code}`);
  view = await owner(`/rooms/${view.code}/start`, { ...envelope(view), fillCpu: true });
  assert.equal(view.members.filter(member => member.cpu).length, 1);
  for (const player of [owner, guest]) {
    const own = await player(`/rooms/${view.code}`); assert.equal((await player(`/rooms/${view.code}/leave`, envelope(own))).status, 409);
  }
  assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results').get().n, 0); db.sql.close();
});

test('forfeiture rolls back on storage failure and retries without double settlement', async () => {
  const db = database(), { owner, view } = await cpuTable(db);
  const payload = envelope(view); db.failBatch();
  assert.equal((await owner(`/rooms/${view.code}/leave`, payload)).status, 503);
  const unchanged = await owner(`/rooms/${view.code}`); assert.equal(unchanged.revision, view.revision); assert.equal(unchanged.status, 'playing');
  assert.equal((await owner('/me')).activeRoom, view.code); assert.equal((await owner('/me')).user.games, 0);
  assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results').get().n, 0);
  assert.equal((await owner(`/rooms/${view.code}/leave`, payload)).left, true);
  assert.equal((await owner(`/rooms/${view.code}/leave`, payload)).left, true); assert.equal((await owner('/me')).user.games, 1); db.sql.close();
});

test('a forfeiture CAS conflict cannot charge a rating or release a seat', async () => {
  const db = database(), { owner, view } = await cpuTable(db);
  const original = db.batch.bind(db); db.batch = async statements => {
    db.batch = original; db.sql.prepare('UPDATE rooms SET revision=revision+1, mutation=? WHERE code=?').run('other-tab-update', view.code);
    return original(statements);
  };
  const payload = envelope(view);
  assert.equal((await owner(`/rooms/${view.code}/leave`, payload)).status, 409);
  assert.equal((await owner('/me')).activeRoom, view.code); assert.equal((await owner('/me')).user.games, 0);
  assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results').get().n, 0);
  const fresh = await owner(`/rooms/${view.code}`);
  assert.equal((await owner(`/rooms/${view.code}/leave`, { ...payload, revision: fresh.revision })).left, true);
  assert.equal((await owner('/me')).user.games, 1); db.sql.close();
});

test('CPU forfeiture stays a loss even between rounds or while ahead and respects the rating floor', async () => {
  for (const rating of [1000, 100]) {
    const db = database(), { owner, view } = await cpuTable(db, 3, rating);
    const stored = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(view.code).state);
    stored.match.round.phase = 'over'; stored.match.chips = [2400, 200, 340];
    db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored), view.code);
    const result = await owner(`/rooms/${view.code}/leave`, envelope(view));
    assert.equal(result.left, true); assert.equal(result.ratingResult.actual, 0); assert.ok(result.ratingResult.rating >= 100);
    assert.equal((await owner('/me')).activeRoom, null); assert.equal((await owner('/me')).user.games, 1); db.sql.close();
  }
});

test('a server opening win settles at start and a next-deal win can finish the rated match exactly once', async () => {
  const { handsFor, deckForHands, EVEN_HAND, ODD_HAND, withDeckRandom } = await import('./helpers/openingHands.mjs');
  for (const seats of [3, 4]) {
    const db = database(), owner = client(db, 'opening-owner');
    let room = await owner('/rooms', { seats });
    db.sql.prepare('UPDATE profiles SET rating=1200 WHERE user_id=?').run('opening-owner');
    const firstDeck = deckForHands(handsFor(seats, { 1: ODD_HAND }));
    const payload = { ...envelope(room), fillCpu: true };
    room = await withDeckRandom(firstDeck, () => owner(`/rooms/${room.code}/start`, payload), 2 * seats - 1);
    assert.equal(room.match.round.phase, 'over'); assert.equal(room.match.round.winner, 1); assert.equal(room.match.round.openingWin, 'odd');
    assert.equal(room.match.lastResult.winner, 1); assert.equal(room.match.lastResult.winnerHan, 5); assert.equal(room.match.played, 1); assert.equal(room.match.round.players[1].hand.length, 8);
    assert.deepEqual((await owner('/role-records')).counts, {}); // CPU opener is not a human record.
    const chips = [...room.match.chips]; const repeated = await owner(`/rooms/${room.code}/start`, payload);
    assert.deepEqual(repeated.match.chips, chips); assert.equal(repeated.match.played, 1);
    const stored = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
    stored.match.chips = seats === 3 ? [200, 100, 2700] : [200, 100, 1000, 2700];
    stored.match.dealer = 0; stored.match.pot = 0; delete stored.match.rules.openingWinHan; // An active match created before this scoring rule.
    db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored), room.code);
    const nextPayload = envelope(room), winningDeck = deckForHands(handsFor(seats, { 0: EVEN_HAND }));
    db.failBatch();
    const failed = await withDeckRandom(winningDeck, () => owner(`/rooms/${room.code}/next`, nextPayload));
    assert.equal(failed.status, 503); assert.equal((await owner('/me')).user.games, 0); assert.equal((await owner('/me')).activeRoom, room.code);
    room = await withDeckRandom(winningDeck, () => owner(`/rooms/${room.code}/next`, nextPayload));
    assert.equal(room.status, 'finished'); assert.equal(room.match.round.openingWin, 'even'); assert.equal(room.match.round.winner, 0);
    assert.equal(room.match.lastResult.winnerHan, 6); assert.equal(room.match.lastResult.lastCardHan, 0);
    assert.deepEqual((await owner('/role-records')).counts, {'piece-of-eight':1});
    let profile = await owner('/me'); assert.equal(profile.user.games, 1); assert.equal(profile.activeRoom, null);
    assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results').get().n, 1);
    await owner(`/rooms/${room.code}/next`, nextPayload); profile = await owner('/me'); assert.equal(profile.user.games, 1);
    await owner(`/rooms/${room.code}`);
    assert.deepEqual((await owner('/role-records')).counts, {'piece-of-eight':1});
    assert.equal((await owner(`/rooms/${room.code}/leave`, envelope(room))).left, true); assert.equal((await owner('/me')).user.games, 1);
    db.sql.close();
  }
});

test('new rated CPU tables expose the deck card and give the first move to the actual dealer', async () => {
  const {handsFor, deckForHands, withDeckRandom}=await import('./helpers/openingHands.mjs');
  for (const seats of [3,4]) {
    const db=database();
    try {
      const owner=client(db,'first-dealer');
      let view=await owner('/rooms',{seats});
      const path='/rooms/'+view.code;
      db.sql.prepare('UPDATE profiles SET rating=1200 WHERE user_id=?').run('first-dealer');
      const deck=deckForHands(handsFor(seats),0,'major-5');
      view=await withDeckRandom(deck,()=>owner(path+'/start',{...envelope(view),fillCpu:true}),2*seats-1);
      assert.equal(view.status,'playing');
      assert.equal(view.match.round.turn,0);
      assert.equal(view.match.round.dealer,0);
      assert.equal(view.match.round.field.plays[0].cards[0].id,'major-5');
      assert.equal(view.match.round.events.some(event=>event.type==='skip'),false);
      const passive=await owner(path+'/tick',envelope(view));
      assert.equal(passive.revision,view.revision);
      const pass=await owner(path+'/action',{...envelope(view),action:{type:'pass'}});
      assert.equal(pass.match.round.turn,1);
    } finally {db.sql.close();}
  }
});

test('a client cannot claim an opening win later by sending its own parity or hand', async () => {
  const { handsFor, deckForHands, withDeckRandom } = await import('./helpers/openingHands.mjs');
  const db = database(), owner = client(db, 'false-opening'); let room = await owner('/rooms', { seats: 3 });
  const payload = { ...envelope(room), fillCpu: true, openingWin: 'even', winner: 0 };
  room = await withDeckRandom(deckForHands(handsFor(3)), () => owner(`/rooms/${room.code}/start`, payload), 4, 4);
  assert.equal(room.match.round.phase, 'play'); assert.equal(room.match.round.openingWin, null);
  const raw = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
  raw.match.round.turn = 0; db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw), room.code);
  const response = await owner(`/rooms/${room.code}/action`, { ...envelope(room), action: { type: 'openingWin', parity: 'even', ids: ['major-0'] } });
  assert.equal(response.status, 422); assert.equal((await owner('/me')).user.games, 0); db.sql.close();
});

test('new rooms use six numeric characters, retain leading zeroes and accept numeric invitations', async () => {
  const { withRoomCodes } = await import('./helpers/openingHands.mjs');
  const db = database(), owner = client(db, 'numeric-owner'), guest = client(db, 'numeric-guest');
  const room = await withRoomCodes(['000123'], () => owner('/rooms', { seats: 3, code: '999999' }));
  assert.equal(room.code, '000123'); assert.equal(typeof room.code, 'string'); assert.match(room.code, /^[0-9]{6}$/);
  assert.equal((await owner('/me')).activeRoom, '000123');
  assert.equal((await guest('/rooms/000123')).status, 403);
  assert.equal((await guest('/rooms/000123/join', { actionId: crypto.randomUUID() })).code, '000123');
  assert.equal((await guest('/rooms/000123')).status, 'waiting');
  for (const code of ['12345', '1234567', 'AB01CD']) assert.equal((await owner('/rooms/' + code)).status, 404);
  db.sql.close();
});

test('old alphanumeric rooms remain readable and joinable', async () => {
  const db = database(), owner = client(db, 'legacy-owner'), guest = client(db, 'legacy-guest');
  await owner('/me');
  const room = { code: 'ABCD22', owner: 'legacy-owner', seats: 3, status: 'waiting', turnAt: Date.now(), members: [{ id: 'legacy-owner', name: '旧部屋', rating: 1000 }], match: null };
  db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,?)').run(room.code, 'legacy', JSON.stringify(room), Date.now());
  db.sql.prepare('INSERT INTO active_players(user_id,code) VALUES(?,?)').run('legacy-owner', room.code);
  assert.equal((await owner('/rooms/ABCD22')).code, room.code);
  assert.equal((await guest('/rooms/ABCD22/join', { actionId: crypto.randomUUID() })).status, 'waiting'); db.sql.close();
});

test('numeric code collisions are retried without overwriting historical rooms', async () => {
  const { withRoomCodes } = await import('./helpers/openingHands.mjs');
  const db = database();
  const first = await withRoomCodes(['000123'], () => client(db, 'first-code')('/rooms', { seats: 3 }));
  const saved = db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(first.code).state;
  const next = await withRoomCodes(['000123', '000124'], () => client(db, 'next-code')('/rooms', { seats: 4 }));
  assert.equal(next.code, '000124'); assert.equal(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(first.code).state, saved);
  const blocked = await withRoomCodes(Array(12).fill('000123'), () => client(db, 'exhausted-code')('/rooms', { seats: 3 }));
  assert.equal(blocked.status, 503); assert.match(blocked.error, /部屋コードを発行できません/);
  assert.equal((await client(db, 'exhausted-code')('/me')).activeRoom, null); db.sql.close();
});

test('a code collision after the availability check is retried atomically', async () => {
  const { withRoomCodes } = await import('./helpers/openingHands.mjs');
  const db = database(), original = db.batch.bind(db);
  db.batch = async statements => {
    db.batch = original;
    const racing = { code: '222222', owner: 'racer', seats: 3, status: 'waiting', turnAt: Date.now(), members: [{ id: 'racer', name: '先着', rating: 1000 }], match: null };
    db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,?)').run(racing.code, 'racer', JSON.stringify(racing), Date.now());
    return original(statements);
  };
  const response = await withRoomCodes(['222222', '333333'], () => client(db, 'race-loser')('/rooms', { seats: 3 }));
  assert.equal(response.code, '333333'); assert.equal(JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get('222222').state).owner, 'racer');
  assert.equal((await client(db, 'race-loser')('/me')).activeRoom, '333333'); db.sql.close();
});

test('room creation storage failures do not leave orphaned numeric codes', async () => {
  const { withRoomCodes } = await import('./helpers/openingHands.mjs');
  const db = database(), owner = client(db, 'creation-failure'); db.failBatch();
  const failed = await withRoomCodes(['111111'], () => owner('/rooms', { seats: 3 }));
  assert.equal(failed.status, 503); assert.equal(db.sql.prepare('SELECT code FROM rooms WHERE code=?').get('111111'), undefined);
  assert.equal((await owner('/me')).activeRoom, null);
  const retried = await withRoomCodes(['111111'], () => owner('/rooms', { seats: 3 })); assert.equal(retried.code, '111111'); db.sql.close();
});


async function installEffectRound(db, code, { actor = 0, death = false, final = 'wand-2', extra = [], seats = 3, endMatch = false }) {
  const R = await import('../public/js/kingdomTable/rules.js');
  const all = R.buildDeck(), get = id => all.find(card => card.id === id);
  const hands = Array.from({ length: seats }, (_, seat) => seat === actor ? [death ? 'major-12' : 'major-15', final, ...extra] : ['cup-' + (seat + 2), 'coin-' + (seat + 2)]).map(ids => ids.map(get));
  const first = death ? null : get('sword-12'), used = new Set([...hands.flat(), ...(first ? [first] : [])].map(card => card.id));
  const round = R.createRound({ players: seats }); Object.assign(round, {
    players: hands.map(hand => ({ hand, grave: [], exiled: [] })), deck: all.filter(card => !used.has(card.id)), aside: [],
    field: { kind: first ? 'normal' : null, count: first ? 1 : 0, role: null, plays: first ? [{ by: 0, cards: [first], start: true }] : [] },
    back: false, lock: null, direction: 1, cut: false, passed: [], trashBy: null, judgement: false, han: hands.map(() => 0), devilHan: hands.map(() => 0), lastCardHan: 0,
    dealer: 0, last: 0, turn: actor, drew: false, ceded: 0, phase: 'play', winner: null, openingWin: null, lastPlay: null, events: [],
  });
  const stored = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  stored.status = 'playing'; stored.results = null; stored.match.round = round; stored.match.lastResult = null; stored.match.over = false;
  if(endMatch) stored.match.chips[(actor+1)%seats]=10;
  db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored), code);
}

test('a final Hanged Man gift enforces identity and turn boundaries, rolls back and settles ratings once', async () => {
  for (const seats of [3, 4]) {
    const db = database(), { players, code } = await setup(db, seats), path = '/rooms/' + code;
    const final = seats === 3 ? 'sword-11' : 'sword-14'; await installEffectRound(db, code, { death: true, final, seats, endMatch:true });
    let view = await players[0](path);
    view = await players[0](path + '/action', { ...envelope(view), action: { type: 'play', ids: ['major-12'], kind: 'normal' } });
    for(let seat=1;seat<seats;seat++) { const own=await players[seat](path); await players[seat](path+'/action',{...envelope(own),action:{type:'pass'}}); }
    view=await players[0](path);assert.equal(view.match.round.phase,'give');assert.equal(view.match.round.giveTo,1);assert.equal(view.match.round.field.plays.length,0);
    const next = await players[1](path); assert.equal((await players[1](path + '/action', { ...envelope(next), action: { type: 'pass' } })).status, 422);
    view = await players[0](path);
    const bad = { ...envelope(view), action: { type: 'give', id: final } };
    assert.equal((await client(db, null)(path + '/action', bad)).status, 401);
    assert.equal((await client(db, 'unrelated')(path + '/action', bad)).status, 403);
    assert.equal((await players[1](path + '/action', bad)).status, 422);
    assert.equal((await players[0](path + '/action', bad, 'https://evil.test')).status, 403);
    assert.equal((await players[0](path + '/action', { ...envelope(view), action: { type: 'give', id: 'major-21' } })).status, 422);
    const payload = { ...envelope(view), lastCardHan: 99, action: { type: 'give', id: final, to: 2 } };
    db.failBatch(); assert.equal((await players[0](path + '/action', payload)).status, 503);
    assert.equal((await players[0](path)).match.round.phase, 'give'); assert.equal((await players[0]('/me')).user.games, 0);
    view = await players[0](path + '/action', payload);
    assert.equal(view.status, 'finished'); assert.equal(view.match.round.players[0].hand.length, 0); assert.equal(view.match.round.players[0].exiled.length,0); assert.deepEqual(view.match.round.players[1].hand.at(-1),{}); assert.equal(view.match.round.privateGifts,undefined);
    assert.equal(view.match.round.lastPlay.type, 'give'); assert.equal(view.match.lastResult.winnerHan, 2); assert.equal(view.match.lastResult.lastCardHan, 0);
    const chips = [...view.match.chips]; const repeated = await players[0](path + '/action', payload); assert.deepEqual(repeated.match.chips, chips);
    assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results').get().n, seats);
    for (const player of players) { const profile = await player('/me'); assert.equal(profile.user.games, 1); assert.equal(profile.activeRoom, null); }
    const rotated = await players[1](path); assert.equal(rotated.match.round.winner, seats - 1); assert.equal(rotated.match.round.lastPlay.by, seats - 1); assert.equal(rotated.match.round.lastPlay.cards,undefined); assert.equal(rotated.match.round.players[0].hand.at(-1).id,final);
    assert.equal(view.match.round.events.find(e=>e.type==='give').card.id,final);
    assert.deepEqual(rotated.match.round.events.find(e=>e.type==='give'),{type:'give',by:seats-1,to:0,card:rotated.match.round.players[0].hand.at(-1)});
    const other=await players[2](path); assert.deepEqual(other.match.round.players[(seats-1)%seats].hand.at(-1), {});
    assert.equal(other.match.round.events.find(e=>e.type==='give').card,undefined);
    assert.equal((await players[0](path+'/action',{...envelope(view),action:{type:'give',id:final}})).status,409);
    const raw = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state).match.round;
    const cards = [...raw.deck, ...raw.aside, ...raw.field.plays.flatMap(play => play.cards), ...raw.players.flatMap(player => [...player.hand, ...player.grave, ...player.exiled])];
    assert.equal(cards.length, 78); assert.equal(new Set(cards.map(card => card.id)).size, 78); db.sql.close();
  }
});

test('Devil clear grants no han; retry and client claims cannot add any', async () => {
  for (const seats of [3, 4]) {
    const db = database(), { players, code } = await setup(db, seats), path = '/rooms/' + code, actor = 1;
    await installEffectRound(db, code, { actor, seats, endMatch:true }); let view = await players[actor](path);
    view = await players[actor](path + '/action', { ...envelope(view), action: { type: 'play', ids: ['major-15'], kind: 'normal' } });
    for (let step = 1; step < seats; step++) {
      const seat = (actor + step) % seats, own = await players[seat](path), payload = { ...envelope(own), action: { type: 'pass' } };
      if (step === seats - 1) { db.failBatch(); assert.equal((await players[seat](path + '/action', payload)).status, 503); assert.equal((await players[actor](path)).match.round.han[0], 0); }
      await players[seat](path + '/action', payload); if (step === seats - 1) await players[seat](path + '/action', payload);
    }
    const observer = await players[0](path); assert.equal(observer.match.round.han[actor], 0); assert.equal(observer.match.round.devilHan[actor], 0);
    view = await players[actor](path); assert.equal(view.match.round.han[0], 0); assert.equal(view.match.round.devilHan[0], 0); assert.equal(view.match.round.events.filter(e => e.type === 'majorClear').length, 0);
    assert.equal((await players[actor](path + '/action', { ...envelope(view), action: { type: 'devil', add: 99 } })).status, 422);
    for (let p=0;p<seats;p++) {
      const pending=await players[p](path);
      await players[p](path+'/action',{...envelope(pending),action:{type:'deathSwap',id:null,window:pending.deathSwapWindow}});
    }
    view=await players[actor](path);
    const payload = { ...envelope(view), devilHan: 99, action: { type: 'play', ids: ['wand-2'], kind: 'normal' } };
    view = await players[actor](path + '/action', payload); assert.equal(view.status, 'finished'); assert.equal(view.match.lastResult.winnerHan, 1);
    await players[actor](path + '/action', payload); assert.equal((await players[actor]('/me')).user.games, 1); assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results').get().n, seats); db.sql.close();
  }
});


test('legacy pending Devil exchange validates ownership, rolls back and resumes its owner exactly once', async () => {
  for (const seats of [3,4]) for (const id of [null,'major-17','wand-2','sword-11']) {
    const db=database(),{players,code}=await setup(db,seats),path='/rooms/'+code,actor=seats-1;
    await installEffectRound(db,code,{actor,seats,final:'sword-11',extra:['major-17','wand-2']});
    let view=await players[actor](path);view=await players[actor](path+'/action',{...envelope(view),action:{type:'play',ids:['major-15'],kind:'normal'}});
    // Seed an exchange already pending under the old Devil rules.
    const old=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
    const legacy=old.match.round, card=legacy.field.plays.at(-1).cards[0];
    legacy.aside.push(card);
    for (const laid of legacy.field.plays.slice(0,-1)) legacy.players[laid.by].grave.push(...laid.cards);
    Object.assign(legacy,{phase:'exchange',last:actor,turn:actor,effectTriggerCard:card,field:{kind:null,count:0,role:null,plays:[]}});
    db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(old),code);
    view=await players[actor](path);assert.equal(view.match.round.phase,'exchange');assert.equal(view.match.round.turn,0);assert.equal(view.match.round.majorClearHan[0],0);
    const payload={...envelope(view),action:{type:'exchange',id}};
    assert.equal((await client(db,null)(path+'/action',payload)).status,401);assert.equal((await client(db,'unrelated')(path+'/action',payload)).status,403);
    assert.equal((await players[0](path+'/action',payload)).status,422);
    for(const invalid of ['major-0',['wand-2','major-17']]) assert.equal((await players[actor](path+'/action',{...envelope(view),action:{type:'exchange',id:invalid}})).status,422);
    const stored=()=>JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state).match.round;
    const before=stored();db.failBatch();assert.equal((await players[actor](path+'/action',payload)).status,503);assert.deepEqual(stored(),before);
    view=await players[actor](path+'/action',payload);const completed=stored();assert.equal(view.match.round.phase,'play');assert.equal(view.match.round.turn,0);assert.equal(view.match.round.players[0].hand.length,3);assert.equal(view.match.round.players[0].exiled.length,0);
    if(id) assert.ok(view.match.round.players[0].grave.some(card=>card.id===id));assert.equal(view.match.round.han[0],0);
    await players[actor](path+'/action',payload);assert.deepEqual(stored(),completed);assert.equal((await players[actor]('/me')).user.games,0);
    const physical=[...completed.deck,...completed.aside,...completed.field.plays.flatMap(play=>play.cards),...completed.players.flatMap(player=>[...player.hand,...player.grave,...player.exiled])];assert.equal(physical.length,78);assert.equal(new Set(physical.map(card=>card.id)).size,78);
    const observer=await players[0](path);assert.equal(observer.match.round.turn,actor);assert.equal(observer.match.round.majorClearHan[actor],0);assert.ok(observer.match.round.players[actor].hand.every(card=>!card.id));db.sql.close();
  }
});

test('planned CPU deadlines reject early or forged ticks, roll back and commit once', async()=>{
 const R=await import('../public/js/kingdomTable/rules.js'),Game=await import('../server/game.mjs');
 const originalNow=Date.now;
 try {for(const pass of [false,true]){
  const db=database();let {owner,view}=await cpuTable(db,3);const code=view.code,path='/rooms/'+code;
  const room=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state),all=R.buildDeck(),get=id=>all.find(card=>card.id===id);
  const hands=[['cup-2','cup-4'],['wand-2','wand-7'],['coin-2','coin-4']].map(ids=>ids.map(get)),field=get(pass?'sword-15':'sword-3');const used=new Set([...hands.flat(),field].map(card=>card.id));
  const round=R.createRound({players:3});Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:all.filter(card=>!used.has(card.id)),aside:[],field:{kind:'normal',count:1,role:null,plays:[{by:0,cards:[field]}]},turn:1,last:0,phase:'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:[],events:[],judgement:false,trashBy:null});
  room.match.round=round;room.match.lastResult=null;room.status='playing';room.members[1].rating=1300;
  let now=originalNow();Date.now=()=>now;Game.prepareTurn(room);db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(room),code);
  view=await owner(path);const delay=room.cpuPlan.delay;assert.equal(view.deadline,now+delay);assert.equal(JSON.stringify(view).includes('wand-7'),false);assert.equal('cpuPlan' in view,false);
  const initial=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);const payload={...envelope(view),deadline:0,cpuPlan:{action:{type:'play',ids:['wand-7'],kind:'normal'}},action:{type:'play',ids:['wand-7'],kind:'normal'}};
  now+=delay-1;const early=await owner(path+'/tick',payload);assert.equal(early.revision,view.revision);assert.deepEqual(JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state),initial);
  now++;const batch=db.batch.bind(db);db.batch=async statements=>{db.batch=batch;db.sql.prepare('UPDATE rooms SET revision=revision+1 WHERE code=?').run(code);return batch(statements);};
  assert.equal((await owner(path+'/tick',payload)).status,409);assert.deepEqual(JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state),initial);view=await owner(path);payload.revision=view.revision;
  db.failBatch();assert.equal((await owner(path+'/tick',payload)).status,503);assert.deepEqual(JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state),initial);
  view=await owner(path+'/tick',payload);assert.equal(view.revision,payload.revision+1);assert.equal(view.match.round.events[0].type,pass?'pass':'play');const saved=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  await owner(path+'/tick',payload);assert.deepEqual(JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state),saved);assert.equal((await owner('/me')).user.games,0);db.sql.close();Date.now=originalNow;
 }}finally{Date.now=originalNow;}
});

test('Justice rank reversal survives reload and retries while seat order stays fixed', async()=>{
 const R=await import('../public/js/kingdomTable/rules.js');
 const {handsFor,deckForHands,withDeckRandom}=await import('./helpers/openingHands.mjs');
 for(const seats of [3,4]){
  const db=database(),{players,code}=await setup(db,seats),path='/rooms/'+code,all=R.buildDeck(),get=id=>all.find(c=>c.id===id);
  const own=['major-11','wand-2','cup-7'],hands=[own,...Array.from({length:seats-1},(_,i)=>['cup-'+(i+2),'coin-'+(i+2)])].map(ids=>ids.map(get)),field=get('sword-9');
  const used=new Set([...hands.flat(),field].map(c=>c.id)),round=R.createRound({players:seats});Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:all.filter(c=>!used.has(c.id)),aside:[],field:{kind:'normal',count:1,role:null,plays:[{by:1,cards:[field]}]},turn:0,last:1,phase:'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:[],events:[],judgement:false,trashBy:null});delete round.direction;
  const stored=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);stored.match.round=round;stored.match.lastResult=null;stored.match.over=false;stored.status='playing';db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored),code);
  let view=await players[0](path);const payload={...envelope(view),direction:1,action:{type:'play',ids:['major-11'],kind:'normal'}};
  assert.equal((await client(db,null)(path+'/action',payload)).status,401);assert.equal((await client(db,'stranger')(path+'/action',payload)).status,403);assert.equal((await players[1](path+'/action',payload)).status,422);
  assert.equal((await players[0](path+'/action',{...envelope(view),action:{type:'reverse',direction:-1}})).status,422);
  db.failBatch();assert.equal((await players[0](path+'/action',payload)).status,503);view=await players[0](path);assert.equal(view.match.round.direction,undefined);assert.ok(view.match.round.players[0].hand.some(c=>c.id==='major-11'));
  view=await players[0](path+'/action',payload);assert.equal(view.match.round.direction,undefined);assert.equal(view.match.round.back,true);assert.equal(view.match.round.turn,1);assert.equal(view.match.round.events.filter(e=>e.type==='back').length,1);
  const repeated=await players[0](path+'/action',payload);assert.equal(repeated.revision,view.revision);assert.equal(repeated.match.round.events.filter(e=>e.type==='back').length,1);
  const rotated=await players[1](path);assert.equal(rotated.match.round.direction,undefined);assert.equal(rotated.match.round.turn,0);
  const passAll=async()=>{for(let seat=1;seat<seats;seat++){const own=await players[seat](path);assert.equal(own.match.round.turn,0);await players[seat](path+'/action',{...envelope(own),action:{type:'pass'}});}};
  await passAll();view=await players[0](path);assert.equal(view.match.round.direction,undefined);assert.equal(view.match.round.field.kind,null);assert.equal(view.match.round.back,false);assert.equal(view.match.round.turn,0);
  view=await players[0](path+'/action',{...envelope(view),direction:1,action:{type:'play',ids:['wand-2'],kind:'normal'}});assert.equal(view.match.round.direction,undefined);assert.equal(view.match.round.turn,1);
  await passAll();view=await players[0](path);view=await players[0](path+'/action',{...envelope(view),action:{type:'play',ids:['cup-7'],kind:'normal'}});assert.equal(view.match.round.phase,'over');assert.equal(view.match.round.direction,undefined);
  view=await withDeckRandom(deckForHands(handsFor(seats),0,'cup-9'),()=>players[0](path+'/next',envelope(view)));assert.equal(view.match.round.direction,1);assert.equal(view.match.round.events.some(e=>e.type==='reverse'),false);db.sql.close();
 }
});

test('cosmetic coin wallet is auth-bound, new users start at zero, starter is exactly once',async()=>{
 const db=database(),a=client(db,'alice'),b=client(db,'bob');
 assert.equal((await client(db,null)('/avatar-shop')).status,401);
 assert.equal((await a('/avatar-shop',{action:'starter',avatarId:0},'https://other.test')).status,403);
 const fresh=await a('/avatar-shop');
 assert.deepEqual([fresh.gold,fresh.starterClaimed,fresh.ownedAvatarIds,fresh.equippedAvatarId],[0,false,[],null]);
 assert.deepEqual(fresh.catalog.map(row=>row.id),Array.from({length:22},(_,i)=>i));
 assert.deepEqual(fresh.catalog.map(row=>row.price),[100,100,100,100,100,100,100,200,250,250,300,350,400,500,450,600,750,700,700,800,900,1000]);
 for(const body of [{action:'starter',avatarId:'2'},{action:'starter',avatarId:7},{action:'equip',avatarId:true},
     {action:'credit',avatarId:1,gold:999},{action:'buy',avatarId:22}])assert.equal((await a('/avatar-shop',body)).status,400);
 assert.equal((await a('/avatar-shop',{action:'buy',avatarId:9,price:0})).status,409);
 const racing=await Promise.all([a('/avatar-shop',{action:'starter',avatarId:0,userId:'bob'}),a('/avatar-shop',{action:'starter',avatarId:1})]);
 assert.deepEqual(racing.map(x=>x.status).sort(),[200,409]);
 const owned=(await a('/avatar-shop')).ownedAvatarIds;
 assert.equal(owned.length,1);
 assert.equal((await a('/avatar-shop',{action:'starter',avatarId:owned[0]})).equippedAvatarId,owned[0]);
 assert.equal((await a('/avatar-shop',{action:'equip',avatarId:20})).status,409);
 assert.deepEqual((await b('/avatar-shop')).ownedAvatarIds,[]);
 assert.equal((await a('/me')).user.avatarId,owned[0]);assert.equal((await b('/me')).user.avatarId,null);
 assert.equal((await a('/avatar-shop')).gold,0);
 db.sql.close();
});
test('coin-only purchase serializes competing balances and repeated SQL batches cannot charge twice',async()=>{
 const db=database(),a=client(db,'buyer');
 await a('/avatar-shop',{action:'starter',avatarId:3});
 db.sql.prepare('UPDATE avatar_wallets SET gold=900 WHERE user_id=?').run('buyer'); // Fixture credits only.
 for(const body of [{action:'buy',avatarId:11},{action:'buy',avatarId:11,expectedPrice:30},{action:'buy',avatarId:11,expectedPrice:0}])
  assert.equal((await a('/avatar-shop',body)).status,409);
 assert.equal((await a('/avatar-shop')).gold,900);
 db.failBatch(2);
 assert.equal((await a('/avatar-shop',{action:'buy',avatarId:11,expectedPrice:350,price:0})).status,503);
 assert.deepEqual((await a('/avatar-shop')).ownedAvatarIds,[3]);assert.equal((await a('/avatar-shop')).gold,900);
 db.replayBatch();
 const buy=await a('/avatar-shop',{action:'buy',avatarId:11,expectedPrice:350,price:0});
 assert.equal(buy.gold,550);assert.equal(buy.equippedAvatarId,3);
 const race=await Promise.all([a('/avatar-shop',{action:'buy',avatarId:11,expectedPrice:350}),a('/avatar-shop',{action:'buy',avatarId:12,expectedPrice:400}),a('/avatar-shop',{action:'buy',avatarId:13,expectedPrice:500})]);
 assert.equal(race.filter(x=>x.status===200).length,2);assert.equal(race.filter(x=>x.status===409).length,1);
 const after=await a('/avatar-shop');assert.equal(after.gold,after.ownedAvatarIds.includes(12)?150:50);assert.equal(after.ownedAvatarIds.length,3);
 assert.equal((await a('/avatar-shop',{action:'equip',avatarId:11})).equippedAvatarId,11);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM avatar_ownership WHERE applied=1').get().n,3);
 db.sql.close();
});
test('shop charges the advertised minimum and maximum and preserves prior ownership',async()=>{
 const db=database(),a=client(db,'collector');
 await a('/avatar-shop',{action:'starter',avatarId:0});
 db.sql.prepare('UPDATE avatar_wallets SET gold=1099 WHERE user_id=?').run('collector');
 assert.equal((await a('/avatar-shop',{action:'buy',avatarId:1,expectedPrice:100})).gold,999);
 assert.equal((await a('/avatar-shop',{action:'buy',avatarId:21,expectedPrice:1000})).status,409);
 db.sql.prepare('UPDATE avatar_wallets SET gold=1000 WHERE user_id=?').run('collector');
 assert.equal((await a('/avatar-shop',{action:'buy',avatarId:21,expectedPrice:1000})).gold,0);
 assert.deepEqual((await a('/avatar-shop')).ownedAvatarIds,[0,1,21]);
 db.sql.close();
});
test('equipped avatars freeze at join/create and CPU seats never get a private avatar',async()=>{
 const db=database(),a=client(db,'alice'),b=client(db,'bob');
 await a('/avatar-shop',{action:'starter',avatarId:0});await b('/avatar-shop',{action:'starter',avatarId:6});
 const room=await a('/rooms',{seats:3,avatarId:13});
 assert.equal(room.members[0].avatarId,0);
 const join=await b('/rooms/'+room.code+'/join',{actionId:crypto.randomUUID(),avatarId:20});
 assert.equal(join.members[0].avatarId,6);
 db.sql.prepare('UPDATE avatar_wallets SET gold=350 WHERE user_id=?').run('alice');
 await a('/avatar-shop',{action:'buy',avatarId:11,expectedPrice:350});assert.equal((await a('/avatar-shop',{action:'equip',avatarId:11})).equippedAvatarId,11);
 const pending=await a('/rooms/'+room.code);
 const start=await a('/rooms/'+room.code+'/start',{...envelope(pending),fillCpu:true});
 assert.deepEqual(start.members.map(m=>m.avatarId),[0,6,null]);assert.deepEqual(start.members.map(m=>m.shipId),['nameless','nameless',null]);assert.equal((await a('/me')).user.avatarId,11);
 db.sql.close();
});
async function forceDeterministicFinish(db,room,seats,initial=[1300,1000,900],pot=0){
 const rules=await import('../public/js/kingdomTable/rules.js');
 const deck=rules.buildDeck(),card=id=>deck.find(c=>c.id===id);
 const stored=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
 const g=stored.match,r=g.round;
 for(let p=0;p<seats;p++)r.players[p]={hand:p===0?[card('cup-9')]:[],grave:[],exiled:[]};
 Object.assign(r,{phase:'play',turn:0,last:0,dealer:1,openingWin:null,winner:null,back:false,lock:null,cut:false,passed:[],
   field:{kind:null,count:0,role:null,plays:[]},han:Array(seats).fill(0),events:[]});
 Object.assign(g,{dealer:1,played:seats-1,roundIndex:seats-1,over:false,pot,chips:[...initial],lastResult:null});
 stored.status='playing';
 db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored),room.code);
}
for(const tie of [false,true])test('a legitimate finish rewards each signed-in seat once and never retroactively: tie='+tie,async()=>{
 const db=database(),{players,room}=await setup(db,3),path='/rooms/'+room.code;
 const chips=tie?[1200,1200,900]:[2580,321,199], expected=tie?[12,12,9]:[25,3,1];
 await forceDeterministicFinish(db,room,3,tie?[1190,1200,900]:[2570,321,199],10);
 const begin=await players[0](path), action={...envelope(begin),action:{type:'play',kind:'normal',ids:['cup-9'],earnedCoins:999}};
 // Inject an error after the first wallet credit, not just before settlement.
 db.failBatch(10);
 assert.equal((await players[0](path+'/action',action)).status,503);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM avatar_chip_rewards').get().n,0);
 assert.equal((await players[0]('/avatar-shop')).gold,0);
 assert.equal((await players[0](path)).revision,begin.revision);
 const outcomes=await Promise.all([players[0](path+'/action',action),players[0](path+'/action',{...action,actionId:crypto.randomUUID()})]);
 assert.deepEqual(outcomes.map(x=>x.status).sort(),[409,'finished']);
 const finished=await players[0](path);
 assert.deepEqual(finished.match.chips,chips);
 assert.equal(finished.match.earnedCoins,expected[0]);
 assert.equal((await players[0](path+'/action',action)).match.earnedCoins,expected[0]);
 for (let p=0;p<3;p++){
   const v=await players[p]('/avatar-shop');assert.equal(v.gold,expected[p]);
   const view=await players[p](path);assert.equal(view.match.earnedCoins,expected[p]);
   assert.equal((await players[p]('/me')).user.games,1);
 }
 const rewards=db.sql.prepare('SELECT count(*) n,sum(credited) processed FROM avatar_chip_rewards').get();
 assert.deepEqual({...rewards},{n:3,processed:3});
 const record=db.sql.prepare('SELECT state,mutation FROM rooms WHERE code=?').get(room.code), retry=[];
 appendRewardStatements(retry,db,JSON.parse(record.state),record.mutation);
 db.replayBatch();await db.batch(retry);
 assert.equal((await players[0]('/avatar-shop')).gold,expected[0]);
 // A previously completed room without a receipt does not generate one on view/replay.
 const stored=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
 delete stored.coinRewards;
 db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored),room.code);
 assert.equal('earnedCoins' in (await players[0](path)).match,false);
 assert.equal((await players[0]('/avatar-shop')).gold,expected[0]);
 db.sql.close();
});
test('a rated CPU finish rewards only its human, and explicit forfeits never create wallet receipts',async()=>{
 const db=database(),a=client(db,'single'),other=client(db,'leaver');
 let room=await a('/rooms',{seats:3});
 room=await a('/rooms/'+room.code+'/start',{...envelope(room),fillCpu:true});
 await forceDeterministicFinish(db,room,3,[1000,1350,950]);
 const done=await a('/rooms/'+room.code+'/action',{...envelope(room),action:{type:'play',kind:'normal',ids:['cup-9']}});
 assert.equal(done.match.earnedCoins,10);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM avatar_chip_rewards').get().n,1);
 let exit=await other('/rooms',{seats:3});exit=await other('/rooms/'+exit.code+'/start',{...envelope(exit),fillCpu:true});
 assert.equal((await other('/rooms/'+exit.code+'/leave',envelope(exit))).left,true);
 assert.equal((await other('/avatar-shop')).gold,0);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM avatar_chip_rewards').get().n,1);
 db.sql.close();
});


test('chip conversion truncates fractions and ignores CPUs and invalid balances',()=>{
 const members=[{id:'one'},{id:'two'},{id:'three'},{id:null}];
 const room={status:'finished',members,match:{over:true,chips:[2580,99,100,4000]},results:[]};
 assert.deepEqual(completedCoinRewards(room),[25,0,1,null]);
 assert.deepEqual(completedCoinRewards({...room,match:{over:true,chips:[0,-100,1.5,4000]}}),[0,0,0,null]);
 assert.deepEqual(completedCoinRewards({...room,match:{over:true,chips:[NaN,'500',Infinity,4000]}}),[0,0,0,null]);
 assert.deepEqual(completedCoinRewards({...room,status:'playing'}),[]);
 assert.deepEqual(completedCoinRewards({...room,forfeited:true}),[]);
});

test('final round pot crosses the threshold and sub-100 result stays uncredited',async()=>{
 const db=database(),{players,room}=await setup(db,3),path='/rooms/'+room.code;
 await forceDeterministicFinish(db,room,3,[99,2580,99],1);
 const begin=await players[0](path);
 const req={...envelope(begin),action:{type:'play',kind:'normal',ids:['cup-9']}};
 const done=await players[0](path+'/action',req);
 assert.deepEqual(done.match.chips,[100,2580,99]);
 assert.equal(done.match.earnedCoins,1);
 assert.equal('earnedCoins' in (await players[2](path)).match,false);
 assert.equal((await players[0]('/avatar-shop')).gold,1);
 assert.equal((await players[1]('/avatar-shop')).gold,25);
 assert.equal((await players[2]('/avatar-shop')).gold,0);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM avatar_chip_rewards').get().n,2);
 assert.equal((await players[0](path+'/action',req)).match.earnedCoins,1);
 db.sql.close();
});

test('a legacy receipt remains intact and is never duplicated on reward retry',async()=>{
 const db=database(), code='123456', mutation='existing-finish', userId='legacy-human';
 db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,0)').run(code,mutation,'{}');
 db.sql.prepare('INSERT INTO avatar_match_rewards(code,user_id,gold,mutation,credited) VALUES(?,?,?,?,1)').run(code,userId,15,mutation);
 db.sql.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES(?,15)').run(userId);
 const statements=[];
 appendRewardStatements(statements,db,{code,coinRewards:[25],members:[{id:userId}]},mutation);
 db.replayBatch();
 await db.batch(statements);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM avatar_chip_rewards').get().n,0);
 assert.equal(db.sql.prepare('SELECT gold FROM avatar_match_rewards WHERE code=? AND user_id=?').get(code,userId).gold,15);
 assert.equal((await client(db,userId)('/avatar-shop')).gold,15);
 db.sql.close();
});

test('Devil window binds concurrent private choices to the same immutable event and settles them once', async () => {
  const db = database(), { players, room, code } = await setup(db);
  const {buildDeck} = await import('../public/js/kingdomTable/rules.js');
  const cards=buildDeck(), card=id=>cards.find(c=>c.id===id);
  const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  Object.assign(raw.match.round,{turn:0,last:0,phase:'play',lock:null,cut:false,back:false,direction:1,passed:[],han:[0,2,0],field:{plays:[]},events:[]});
  raw.match.round.players.forEach((p,i)=>{p.hand=[['major-15','wand-2'],['cup-3'],['coin-4']][i].map(card);p.grave=[];p.exiled=[];});
  db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
  const path=`/rooms/${code}/action`;
  await players[0](path,{...envelope(room),action:{type:'play',kind:'normal',ids:['major-15']}});
  const snapshot=async p=>players[p](`/rooms/${code}`);
  const pass=async p=>players[p](path,{...envelope(await snapshot(p)),action:{type:'pass'}});
  await pass(1);
  const started=await pass(2);
  assert.equal(started.status,'playing');assert.ok(started.deathSwapWindow);
  const select=id=>({ ...envelope(started),action:{type:'deathSwap',id,window:started.deathSwapWindow} });
  assert.equal((await players[2](path,{...select('coin-4'),action:{type:'deathSwap',id:'coin-4',window:'other'}})).status,409);
  const pick2=select('coin-4'),first=await players[2](path,pick2);
  assert.equal(first.status,'playing');assert.equal(first.match.round.deathSwapCanChoose,false);
  assert.equal((await players[2](path,pick2)).revision,first.revision);
  assert.equal((await players[2](path,select(null))).status,422);
  const second=await players[0](path,select('wand-2')); // stale revision, same shared window
  assert.equal(second.status,'playing');assert.equal(second.deadline,started.deadline);
  const wait=await players[1](`/rooms/${code}`);
  assert.equal(wait.match.round.deathSwapCanChoose,true);assert.equal(wait.match.round.deathSwap,undefined);
  assert.equal(JSON.stringify(wait).includes('coin-4'),false);
  const final=await players[1](path,select(null));
  assert.equal(final.status,'playing');assert.equal(final.match.round.phase,'play');assert.deepEqual(final.match.round.han,[1,0,1]);assert.deepEqual(final.match.round.devilTransferHan,[-1,0,1]);assert.equal(final.deathSwapWindow,undefined);
  assert.deepEqual(final.match.round.events.filter(e=>e.type==='devilCardTransfer'), [
    {type:'devilCardTransfer',by:2,from:2,to:1},
    {type:'devilCardTransfer',by:2,from:1,to:2},
  ]);
  const sender=await players[0](`/rooms/${code}`);
  assert.equal(sender.match.round.players[0].hand[0].id,'coin-4');
  assert.equal(sender.match.round.events.find(e=>e.type==='devilCardTransfer'&&e.from===0).card.id,'wand-2');
  assert.equal((await players[2](`/rooms/${code}`)).match.round.players[0].hand[0].id,'wand-2');
  assert.equal((await players[0](path,select('coin-4'))).status,409);
  db.sql.close();
});

test('online Temperance resets active effects before the next seat and does not clear the table', async () => {
  const db=database(), {players,room,code}=await setup(db);
  const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
  const cards=buildDeck(), card=id=>cards.find(c=>c.id===id);
  const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  const round=raw.match.round, top=card('major-20');
  Object.assign(round,{turn:0,last:2,phase:'play',lock:'cup',cut:false,back:true,direction:-1,judgement:true,
    judgementTriggerCard:top,passed:[],field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[top]}]},events:[]});
  round.players.forEach((p,i)=>{p.hand=[['major-14','wand-2'],['cup-3'],['coin-4']][i].map(card);});
  db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
  const next=await players[0](`/rooms/${code}/action`,{...envelope(room),action:{type:'play',kind:'normal',ids:['major-14']}});
  assert.equal(next.status,'playing');
  const after=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state).match.round;
  assert.deepEqual([after.turn,after.back,after.lock,after.judgement,after.judgementTriggerCard],
    [1,false,null,false,undefined]);
  assert.deepEqual(after.field.plays.flatMap(p=>p.cards.map(c=>c.id)),['major-20','major-14']);
  assert.equal(next.match.round.events.some(e=>e.type==='reset'),true);
  assert.deepEqual(next.match.round.temperanceHan,[1,0,0]);
  assert.equal(db.sql.prepare("SELECT COUNT(*) AS n FROM played_roles WHERE role_key='temperance-clear'").get().n,1);
  db.sql.close();
});

async function forceRolePosition(db, code, handIds, fieldId = null, oldTurn = false) {
  const {buildDeck} = await import('../public/js/kingdomTable/rules.js');
  const cards = buildDeck(), card = id => cards.find(c => c.id === id);
  const raw = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  const round = raw.match.round;
  const plays = fieldId ? [{by:2,cards:[card(fieldId)]}] : [];
  Object.assign(round, {
    turn:0, last:2, phase:'play', lock:null, cut:false, back:false, direction:1, passed:[], events:[],
    field:{kind:fieldId ? 'normal' : null,count:plays.length,role:null,plays}, lastPlay:null, openingWin:null,
  });
  // Synthetic mid-round positions do not have a trustworthy original hand.
  delete round.againstTideOpening;
  round.players[0].hand = handIds.map(card);
  raw.match.lastResult = null;
  if (oldTurn) raw.turnAt = Date.now() - 61_000;
  db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
}

test('role records count accepted human plays and calls immediately, privately, and once despite retries', async () => {
  const db = database(), {players,room,code} = await setup(db);
  const route = `/rooms/${code}/action`;
  const aces = ['wand-15','sword-15','cup-15','coin-15','major-0'];
  assert.equal((await client(db,null)('/role-records')).status,401);
  assert.deepEqual((await players[0]('/role-records')).counts,{});
  assert.equal((await players[0]('/role-records',{roleKey:'world',count:999})).status,404);
  await forceRolePosition(db,code,[...aces,'sword-3']);
  const played = { ...envelope(room), action: {type:'play',kind:'role',ids:aces,roleKey:'world',userId:'player-1'} };
  const invalid = {...played,action:{...played.action,ids:aces.slice(0,4)}};
  assert.equal((await players[0](route,invalid)).status,422);
  assert.deepEqual((await players[0]('/role-records')).counts,{});
  db.failBatch(2); // The ledger insert and game mutation must roll back together.
  assert.equal((await players[0](route,played)).status,503);
  assert.deepEqual((await players[0]('/role-records')).counts,{});
  assert.equal((await players[0](`/rooms/${code}`)).revision,room.revision);
  const won = await players[0](route,played);
  assert.ok(!won.error, won.error);
  assert.deepEqual((await players[0]('/role-records')).counts,{'7':1});
  assert.deepEqual((await players[1]('/role-records?userId=player-0')).counts,{});
  assert.equal((await players[0](route,played)).revision,won.revision);
  assert.equal((await players[0](route,{...played,actionId:crypto.randomUUID()})).status,409);
  assert.deepEqual((await players[0]('/role-records')).counts,{'7':1});

  const callCards = ['major-16','major-17','major-18','major-19'];
  await forceRolePosition(db,code,[...callCards,'wand-7'],'major-21');
  const called = {...envelope(won),action:{type:'play',kind:'call',ids:callCards}};
  const race = await Promise.all([players[0](route,called),players[0](route,{...called,actionId:crypto.randomUUID()})]);
  assert.equal(race.filter(r => !r.error).length,1);
  assert.deepEqual((await players[0]('/role-records')).counts,{'7':1,'5':1});
  db.sql.close();
});

test('server scores four Minor Aces plus The Devil as Five of a Kind', async () => {
  const db = database(), {players,room,code} = await setup(db);
  const ids = ['wand-15','sword-15','cup-15','coin-15','major-15'];
  await forceRolePosition(db,code,ids);
  // Keep this role-scoring fixture away from match-end bonuses even when a random
  // opponent hand includes several Aces. Match-end scoring has its own tests.
  const scoreFixture = JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  scoreFixture.match.chips = [2000,2000,2000];
  db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(scoreFixture),code);
  const result = await players[0](`/rooms/${code}/action`, {
    ...envelope(room), action:{type:'play',kind:'role',ids}
  });
  assert.ok(!result.error,result.error);
  assert.equal(result.match.round.lastPlay.role.rank,7);
  assert.deepEqual((await players[0]('/role-records')).counts,{'7':1,'five-card-finish':1});
  db.sql.close();
});
test('rated CPU plays count and an expired legacy turn remains playable without automatic moves', async () => {
  const db=database(), owner=client(db,'owner');
  let room = await owner('/rooms',{seats:3});
  room = await owner(`/rooms/${room.code}/start`,{...envelope(room),fillCpu:true});
  const {code} = room;
  const aces = ['wand-15','sword-15','cup-15','coin-15','major-0'];
  await forceRolePosition(db,code,[...aces,'sword-3']);
  const played = await owner(`/rooms/${code}/action`,{...envelope(room),action:{type:'play',kind:'role',ids:aces}});
  assert.equal(played.match.round.lastPlay.type,'role');
  assert.deepEqual((await owner('/role-records')).counts,{'7':1});
  await forceRolePosition(db,code,aces,null,true);
  const ticked = await owner(`/rooms/${code}/tick`,envelope(played));
  assert.equal(ticked.revision,played.revision);
  assert.equal(ticked.deadline,null);
  assert.equal(ticked.turnDurationMs,null);
  assert.equal(ticked.match.round.turn,0);
  assert.equal(ticked.match.round.lastPlay,null);
  const resumed = await owner(`/rooms/${code}`);
  assert.equal(resumed.deadline,null);
  const latePlay = await owner(`/rooms/${code}/action`,{...envelope(resumed),action:{type:'play',kind:'role',ids:aces}});
  assert.equal(latePlay.match.round.lastPlay.type,'role');
  assert.deepEqual((await owner('/role-records')).counts,{'7':2,'five-card-finish':1});
  db.sql.close();
});

test('a human opening winner other than the room starter receives the single Piece of Eight', async () => {
  const {handsFor,deckForHands,ODD_HAND,EVEN_HAND,withDeckRandom}=await import('./helpers/openingHands.mjs');
  const db=database(),owner=client(db,'start-human'),winner=client(db,'opening-human'),other=client(db,'other-human');
  let room=await owner('/rooms',{seats:3});
  await winner(`/rooms/${room.code}/join`,envelope(room));
  room=await owner(`/rooms/${room.code}`);
  await other(`/rooms/${room.code}/join`,envelope(room));
  room=await owner(`/rooms/${room.code}`);
  const payload={...envelope(room),fillCpu:false},url=`/rooms/${room.code}/start`;
  const deck=deckForHands(handsFor(3,{1:ODD_HAND,2:EVEN_HAND}));
  const started=await withDeckRandom(deck,()=>owner(url,payload),1);
  assert.equal(started.match.round.openingWin,'odd');assert.equal(started.match.round.winner,1);
  const replay=await owner(url,payload);assert.equal(replay.revision,started.revision);
  await winner(`/rooms/${room.code}`);
  assert.deepEqual((await winner('/role-records')).counts,{'piece-of-eight':1});
  assert.deepEqual((await owner('/role-records')).counts,{});
  assert.deepEqual((await other('/role-records')).counts,{});
  db.sql.close();
});


test('peak rating leaderboard uses retained pre/post ratings and rejects signed-out access', async () => {
  const db = database();
  const profile = db.sql.prepare('INSERT INTO profiles(user_id,name,rating,games) VALUES(?,?,?,?)');
  const result = db.sql.prepare('INSERT INTO rating_results(code,user_id,previous,rating) VALUES(?,?,?,?)');
  profile.run('private-alpha', '船長', 1020, 3);
  profile.run('private-bravo', '航海士', 1100, 1);
  profile.run('private-charlie', '案内人', 1090, 1);
  profile.run('private-legacy', 'さかのぼれない人', 1050, 1);
  profile.run('private-newcomer', '未対戦', 9999, 0);
  profile.run('private-email', 'x@sample.test', 1000, 1);
  for (const row of [
    ['old-a','private-alpha',994,1100],
    ['old-b','private-alpha',1100,1060],
    ['old-c','private-alpha',1060,1020],
    ['old-d','private-bravo',1000,1100],
    ['old-e','private-charlie',1091,1090],
  ]) result.run(...row);
  db.sql.prepare('INSERT INTO avatar_wallets(user_id,equipped_avatar_id) VALUES(?,?)').run('private-alpha', 17);
  db.sql.prepare('INSERT INTO avatar_ownership(user_id,avatar_id,mutation,applied) VALUES(?,?,?,?)').run('private-alpha',17,'unit',1);
  const owned = db.sql.prepare('INSERT INTO ship_ownership(user_id,ship_id,mutation,applied) VALUES(?,?,?,?)');
  const equipped = db.sql.prepare('INSERT INTO ship_loadouts(user_id,ship_id) VALUES(?,?)');
  const flag = db.sql.prepare('INSERT INTO flag_loadouts(user_id,flag_id) VALUES(?,?)');
  owned.run('private-alpha','dutchman','unit',1);
  equipped.run('private-alpha','dutchman');
  flag.run('private-alpha','4');
  owned.run('private-bravo','ranger','starter-ranger-legacy-v1',1);
  flag.run('private-bravo','troy-private');
  equipped.run('private-charlie','vasa'); // equipped but not owned
  flag.run('private-charlie','retired-flag');
  owned.run('private-legacy','retired-ship','unit',1);
  equipped.run('private-legacy','retired-ship');
  owned.run('private-email','vasa','unit',0); // pending purchase
  equipped.run('private-email','vasa');
  assert.equal((await client(db, null)('/rating-leaderboard')).status, 401);
  const board = await client(db, 'viewer')('/rating-leaderboard');
  assert.deepEqual(board, {status:200,entries:[
    {name:'船長', avatarId:17,shipId:'dutchman',flagId:'4',currentRating:1020,games:3,peakRating:1100,rank:1},
    {name:'航海士',avatarId:null,shipId:'ranger',flagId:null,currentRating:1100,games:1,peakRating:1100,rank:1},
    {name:'案内人',avatarId:null,shipId:'nameless',flagId:null,currentRating:1090,games:1,peakRating:1091,rank:3},
    {name:'さかのぼれない人',avatarId:null,shipId:'nameless',flagId:null,currentRating:1050,games:1,peakRating:1050,rank:4},
    {name:'旅人',avatarId:null,shipId:'nameless',flagId:null,currentRating:1000,games:1,peakRating:1000,rank:5},
  ]});
  const ownBoard = await client(db,'private-bravo')('/rating-leaderboard');
  assert.deepEqual(ownBoard,board); // private flag is indistinguishable from no flag, even to the owner
  assert.equal(db.sql.prepare('SELECT count(*) AS cnt FROM profiles').get().cnt, 6);
  result.run('old-f','private-charlie',1090,1120);
  const next = await client(db, 'viewer')('/rating-leaderboard');
  assert.deepEqual(next.entries[0], {name:'案内人',avatarId:null,shipId:'nameless',flagId:null,currentRating:1090,games:1,peakRating:1120,rank:1});
  db.sql.close();
});


test('online actions allow reciprocal equal ranks and reject the old cup-to-sword reply', async () => {
  const R=await import('../public/js/kingdomTable/rules.js');
  const db=database(),{players,code}=await setup(db,3),path='/rooms/'+code,all=R.buildDeck(),get=id=>all.find(c=>c.id===id);
  const hands=[['wand-7','sword-7'],['wand-2','coin-2'],['cup-3','sword-3']].map(ids=>ids.map(get)),field=get('cup-7');
  const used=new Set([...hands.flat(),field].map(c=>c.id)),round=R.createRound({players:3});
  Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:all.filter(c=>!used.has(c.id)),aside:[],field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[field]}]},turn:0,last:2,phase:'play',winner:null,openingWin:null,back:false,lock:null,direction:1,cut:false,passed:[],events:[],judgement:false,trashBy:null});
  const stored=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);stored.match.round=round;stored.match.lastResult=null;stored.match.over=false;stored.status='playing';db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored),code);
  const view=await players[0](path);
  const submit=id=>players[0](path+'/action',{...envelope(view),action:{type:'play',ids:[id],kind:'normal'}});
  assert.equal((await submit('sword-7')).status,422);
  const after=await submit('wand-7');
  assert.equal(after.match.round.field.plays.at(-1).cards[0].id,'wand-7');
  db.sql.close();
});

test('Justice Execution is scored, rotates to the viewer, and is recorded once across retries', async()=>{
 const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
 const all=buildDeck(), get=id=>all.find(c=>c.id===id);
 const db=database(),{players,code}=await setup(db,3),path='/rooms/'+code;
 const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state), round=raw.match.round;
 Object.assign(round,{phase:'play',turn:0,last:2,back:true,lock:null,cut:false,passed:[],events:[],field:{kind:'normal',count:1,role:null,plays:[{by:2,cards:[get('cup-12')]}]}});
 round.players[0].hand=['major-11','wand-3'].map(get);
 db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
 const view=await players[0](path), payload={...envelope(view),action:{type:'play',kind:'normal',ids:['major-11']}};
 const next=await players[0](path+'/action',payload);
 assert.equal(next.match.round.back,false);
 assert.deepEqual(next.match.round.justiceHan,[1,0,0]);
 const opponent=await players[1](path);
 assert.deepEqual(opponent.match.round.justiceHan,[0,0,1]);
 assert.equal(opponent.match.round.events.find(e=>e.type==='justiceHan').by,2);
 await players[0](path+'/action',payload);
 assert.equal(db.sql.prepare("SELECT COUNT(*) AS n FROM played_roles WHERE role_key='justice-execution'").get().n,1);
 db.sql.close();
});

test('a legal triplet which lifts 11-back records both roles atomically and only once', async()=>{
 const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
 const cards=buildDeck(), get=id=>cards.find(c=>c.id===id);
 const db=database(),{players,code}=await setup(db,3),path='/rooms/'+code;
 const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state), round=raw.match.round;
 const ids=['major-11','wand-11','cup-11'];
 Object.assign(round,{phase:'play',turn:0,last:2,back:true,lock:null,cut:false,passed:[],events:[],field:{kind:'normal',count:3,role:null,plays:[{by:2,cards:['cup-12','sword-12','coin-12'].map(get)}]}});
 round.players[0].hand=[...ids,'wand-3'].map(get);
 db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
 const view=await players[0](path), payload={...envelope(view),action:{type:'play',kind:'normal',ids}};
 const next=await players[0](path+'/action',payload);
 assert.equal(next.match.round.back,false);
 assert.deepEqual(next.match.round.han,[2,0,0]);
 assert.deepEqual(next.match.round.tripletHan,[1,0,0]);
 assert.deepEqual(next.match.round.justiceHan,[1,0,0]);
 assert.deepEqual((await players[1](path)).match.round.tripletHan,[0,0,1]);
 await players[0](path+'/action',payload);
 assert.deepEqual(db.sql.prepare("SELECT role_key FROM played_roles ORDER BY role_key").all().map(row=>row.role_key),['justice-execution','triplet']);
 db.sql.close();
});

test('ships start with free Nameless; authenticated purchases share the wallet, cannot double-charge, and equip is free',async()=>{
  const db=database(),a=client(db,'captain'),b=client(db,'rival');
  assert.equal((await client(db,null)('/ship-shop')).status,401);
  const fresh=await a('/ship-shop');
  assert.deepEqual(fresh.ownedShipIds,['nameless']);
  assert.equal(fresh.equippedShipId,'nameless');
  assert.equal(fresh.firepowerMultiplier,100);
  assert.equal(fresh.catalog.length,25);
  const {shipStock}=await import('../public/js/kingdomTable/roleShip.js');
  assert.deepEqual(fresh.catalog,shipStock().filter(x=>!x.eventPrize).map(({id,price})=>({id,price})));
  assert.equal(fresh.catalog.find(x=>x.id==='mary-celeste').price,500);
  assert.equal(Math.max(...fresh.catalog.map(x=>x.price)),5000);
  assert.equal(Math.min(...fresh.catalog.filter(x=>x.id!=='nameless').map(x=>x.price)),500);
  assert.equal((await a('/ship-shop',{action:'equip',shipId:'dutchman'})).status,409);
  assert.equal((await a('/ship-shop',{action:'buy',shipId:'dutchman',expectedPrice:5000})).status,409);
  await a('/avatar-shop',{action:'starter',avatarId:0});
  db.sql.prepare('UPDATE avatar_wallets SET gold=? WHERE user_id=?').run(12000,'captain');
  const buy={action:'buy',shipId:'dutchman',expectedPrice:5000};
  assert.equal((await a('/ship-shop',{...buy,expectedPrice:9999})).status,409);
  assert.equal((await a('/ship-shop',buy,'https://other.test')).status,403);
  db.replayBatch();
  const results=await Promise.all([a('/ship-shop',buy),a('/ship-shop',buy)]);
  assert(results.every(s=>s.status===200&&s.gold===7000&&s.firepowerMultiplier===200));
  assert.equal((await a('/avatar-shop')).gold,7000);
  assert.equal((await b('/ship-shop')).equippedShipId,'nameless');
  const equipped=await a('/ship-shop',{action:'equip',shipId:'dutchman'});
  assert.equal(equipped.gold,7000);assert.equal(equipped.equippedShipId,'dutchman');assert.equal(equipped.firepowerMultiplier,200);
  const created=await a('/rooms',{seats:3,shipId:'nameless'});
  const joined=await b('/rooms/'+created.code+'/join',{actionId:crypto.randomUUID(),shipId:'dutchman'});
  assert.deepEqual(joined.members.map(m=>m.shipId),['nameless','dutchman']);
  const back=await a('/ship-shop',{action:'equip',shipId:'nameless'});
  assert.equal(back.firepowerMultiplier,200);
  assert.equal((await a('/me')).user.shipId,'nameless');
  const live=await a('/rooms/'+created.code);
  assert.deepEqual(live.members.map(m=>m.shipId),['dutchman','nameless']);
  db.sql.close();
});

test('the four extra ships are priced, purchased, equipped and reported by the local shop API',async()=>{
  const db=database(), captain=client(db,'expanded-fleet');
  try {
    const newShips=Object.entries({oseberg:1300,'adventure-galley':2600,'galera-real':3800,vasa:4300});
    const {shipLore}=await import('../public/js/kingdomTable/shopLore.js');
    const {shipStock}=await import('../public/js/kingdomTable/roleShip.js');
    await captain('/avatar-shop',{action:'starter',avatarId:0});
    let gold=12000;
    db.sql.prepare('UPDATE avatar_wallets SET gold=? WHERE user_id=?').run(gold,'expanded-fleet');
    for(const [shipId,price] of newShips) {
      assert.equal(shipStock().find(s=>s.id===shipId)?.price,price);
      assert.ok(shipLore[shipId]?.every(text=>text.length>25),shipId);
      assert.equal((await captain('/ship-shop',{action:'equip',shipId})).status,409);
      const buy={action:'buy',shipId,expectedPrice:price};
      assert.equal((await captain('/ship-shop',{...buy,expectedPrice:price+1})).status,409);
      const bought=await captain('/ship-shop',buy);
      assert.equal(bought.status,200);
      assert.equal(bought.gold,gold-=price);
      assert.ok(bought.ownedShipIds.includes(shipId));
      const equip=await captain('/ship-shop',{action:'equip',shipId});
      assert.equal(equip.equippedShipId,shipId);
      assert.equal(equip.gold,gold);
      assert.equal((await captain('/me')).user.shipId,shipId);
    }
    assert.equal(gold,0);
  } finally { db.sql.close(); }
});

test('existing players retain Ranger; everyone can equip Nameless; new buyers can buy Ranger',async()=>{
  const db=database(),old=client(db,'legacy'),already=client(db,'already-equipped'),fresh=client(db,'new');
  for(const id of ['legacy','already-equipped'])db.sql.prepare('INSERT INTO profiles(user_id,name) VALUES(?,?)').run(id,'旅人');
  db.sql.prepare('INSERT INTO ship_ownership(user_id,ship_id,mutation,applied) VALUES(?,?,?,1)').run('already-equipped','dutchman','prior-buy');
  db.sql.prepare('INSERT INTO ship_loadouts(user_id,ship_id) VALUES(?,?)').run('already-equipped','dutchman');
  const migration=readFileSync(new URL('../drizzle/0008_nameless_starter.sql',import.meta.url),'utf8');
  db.sql.exec(migration); db.sql.exec(migration);
  assert.deepEqual((await old('/ship-shop')).ownedShipIds,['nameless','ranger']);
  assert.equal((await old('/me')).user.shipId,'ranger');
  assert.equal((await already('/me')).user.shipId,'dutchman');
  assert.equal((await old('/ship-shop',{action:'equip',shipId:'nameless'})).equippedShipId,'nameless');
  assert.equal((await old('/me')).user.shipId,'nameless');
  assert.equal((await old('/ship-shop',{action:'equip',shipId:'ranger'})).equippedShipId,'ranger');
  assert.deepEqual((await fresh('/ship-shop')).ownedShipIds,['nameless']);
  assert.equal((await fresh('/me')).user.shipId,'nameless');
  assert.equal((await fresh('/ship-shop',{action:'equip',shipId:'ranger'})).status,409);
  await fresh('/avatar-shop',{action:'starter',avatarId:0});
  db.sql.prepare('UPDATE avatar_wallets SET gold=500 WHERE user_id=?').run('new');
  const bought=await fresh('/ship-shop',{action:'buy',shipId:'ranger',expectedPrice:500});
  assert.deepEqual(bought.ownedShipIds,['nameless','ranger']);
  assert.equal(bought.gold,0);
  assert.equal(bought.equippedShipId,'nameless');
  assert.equal((await fresh('/ship-shop',{action:'equip',shipId:'ranger'})).equippedShipId,'ranger');
  db.sql.close();
});

test('the entry ship uses the new 500-point quote and rejects the old price without a charge',async()=>{
  const db=database(),a=client(db,'entry-captain');
  await a('/avatar-shop',{action:'starter',avatarId:0});
  db.sql.prepare('UPDATE avatar_wallets SET gold=? WHERE user_id=?').run(500,'entry-captain');
  const body={action:'buy',shipId:'mary-celeste'};
  assert.equal((await a('/ship-shop',{...body,expectedPrice:1200})).status,409);
  assert.equal((await a('/ship-shop')).gold,500);
  const bought=await a('/ship-shop',{...body,expectedPrice:500});
  assert.equal(bought.gold,0);
  assert(bought.ownedShipIds.includes('mary-celeste'));
  db.sql.close();
});

test('NPC ship sentinel returns before creating or sounding an overlay',async()=>{
  const {showRoleShip}=await import('../public/js/kingdomTable/roleShip.js');
  assert.equal(showRoleShip({rank:8,shipId:null,fx:{moving(){throw new Error('NPC must bypass ship effects');}}}),false);
});

test('card backs: earned balance only, scoped ownership and one purchase across retries', async () => {
  const db=database(), first=client(db,'first'), second=client(db,'second');
  db.sql.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES(?,?)').run('first',425);
  assert.equal((await client(db,null)('/card-back-shop')).status,401);
  assert.equal((await first('/card-back-shop',{action:'equip',cardBackId:'moon'},'https://other.test')).status,403);
  const initial=await first('/card-back-shop');
  assert.deepEqual(initial.ownedCardBackIds,['skull']);
  assert.equal(initial.equippedCardBackId,'skull');
  assert.deepEqual(initial.catalog.map(x=>x.price),[0,100,150,200,250,300]);
  assert.equal((await first('/card-back-shop',{action:'equip',cardBackId:'moon'})).status,409);
  assert.equal((await first('/card-back-shop',{action:'buy',cardBackId:'moon',expectedPrice:1})).status,409);
  const buy={action:'buy',cardBackId:'moon',expectedPrice:300};
  db.replayBatch();
  assert.equal((await first('/card-back-shop',buy)).gold,125);
  assert.equal((await first('/card-back-shop',buy)).gold,125);
  assert.equal((await first('/card-back-shop',{action:'buy',cardBackId:'waves',expectedPrice:250})).status,409);
  assert.equal((await first('/card-back-shop',{action:'equip',cardBackId:'moon'})).equippedCardBackId,'moon');
  assert.equal((await second('/card-back-shop',{action:'equip',cardBackId:'moon',userId:'first'})).status,409);
  assert.equal((await first('/me')).user.cardBackId,'moon');
  const room=await first('/rooms',{seats:3,name:'船長'});
  const joined=await second('/rooms/'+room.code+'/join',{name:'客',actionId:crypto.randomUUID()});
  assert.equal(joined.members[1].cardBackId,'moon');
  const view=await first('/rooms/'+room.code);
  const started=await first('/rooms/'+room.code+'/start',{...envelope(view),fillCpu:true});
  assert.equal(started.members[2].cardBackId,null);
  const persisted=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
  for(const player of persisted.match.round.players.slice(1))for(const card of player.hand)assert.ok(!JSON.stringify(started).includes(`"id":"${card.id}"`));
  assert.equal((await first('/ship-shop')).gold,125);
  assert.equal((await first('/avatar-shop')).gold,125);
});

async function finishForRematch(db, room, owner, seats) {
  await forceDeterministicFinish(db,room,seats,seats===3?[1300,1000,700]:[1300,1100,900,700]);
  const path='/rooms/'+room.code;
  const response=await owner(path+'/action',{...envelope(await owner(path)),action:{type:'play',kind:'normal',ids:['cup-9']}});
  assert.equal(response.match.over,true); assert.equal(response.status,'finished');
  return response;
}

for (const seats of [3,4]) test('online rematch waits for every human, preserves prior settlement and supports another rematch: '+seats,async()=>{
  const db=database();
  try {
    let {players,room}=await setup(db,seats);
    for (let index=0;index<2;index++) {
      const finished=await finishForRematch(db,room,players[0],seats);
      const path='/rooms/'+room.code, active='/me';
      assert.deepEqual(finished.rematch,{total:seats,ready:0,mine:false,closed:false,nextCode:null});
      assert.equal((await client(db,'stranger')(path+'/rematch',envelope(finished))).status,403);
      const ratings=await Promise.all(players.map(async p=>(await p(active)).user.rating));
      for (let i=0;i<seats-1;i++){
        const p=players[i], payload=envelope(await p(path));
        const vote=await p(path+'/rematch',payload);
        assert.equal(vote.rematch.ready,i+1);assert.equal(vote.rematch.mine,true);
        assert.equal(vote.rematch.nextCode,null);
        assert.equal((await p(path+'/rematch',payload)).rematch.ready,i+1);
        assert.equal((await p(active)).activeRoom,null);
      }
      const final=players.at(-1), payload=envelope(await final(path));
      db.failBatch(3);assert.equal((await final(path+'/rematch',payload)).status,503);
      assert.equal((await final(path)).rematch.ready,seats-1);
      const outcomes=await Promise.all([final(path+'/rematch',payload),final(path+'/rematch',payload)]);
      const next=outcomes.find(o=>o.rematch?.nextCode)?.rematch.nextCode;
      assert.ok(next && next!==room.code);
      assert.equal((await final(path+'/rematch',payload)).rematch.nextCode,next);
      assert.equal((await client(db,'stranger')('/rooms/'+next)).status,403);
      for (let i=0;i<seats;i++){
        const p=players[i], newView=await p('/rooms/'+next);
        assert.equal(newView.status,'playing');assert.equal(newView.match.startRating,ratings[i]);
        assert.equal(newView.members.filter(m=>m.cpu).length,0);
        assert.equal(newView.match.chips.reduce((a,b)=>a+b,0),seats*1000);
        assert.equal((await p(active)).activeRoom,next);
        assert.equal((await p(active)).user.games,index+1);
      }
      const rematchOld=await players[0](path);
      assert.deepEqual(rematchOld.match.ratingResult,finished.match.ratingResult);
      assert.equal(rematchOld.match.earnedCoins,finished.match.earnedCoins);
      assert.equal(db.sql.prepare('SELECT count(*) n FROM rooms').get().n,index+2);
      assert.equal(db.sql.prepare('SELECT count(*) n FROM rating_results').get().n,(index+1)*seats);
      room=await players[0]('/rooms/'+next);
    }
  } finally{db.sql.close();}
});

test('abandoning a result stops rematch, while choosing another room never moves that player',async()=>{
 const db=database();
 try{
  const {players,room}=await setup(db,3),path='/rooms/'+room.code;
  const finished=await finishForRematch(db,room,players[0],3);
  assert.equal((await players[0](path+'/rematch',envelope(finished))).rematch.mine,true);
  const other=await players[0]('/rooms',{seats:3});
  assert.equal(other.status,'waiting');
  assert.equal((await players[1](path+'/rematch',envelope(await players[1](path)))).rematch.ready,2);
  assert.equal((await players[2](path+'/rematch',envelope(await players[2](path)))).status,409);
  assert.equal((await players[0]('/me')).activeRoom,other.code);
  assert.equal((await players[2](path+'/leave',envelope(await players[2](path)))).left,true);
  const left=await players[1](path);
  assert.equal(left.rematch.closed,true);
  assert.equal((await players[1](path+'/rematch',envelope(left))).status,409);
 } finally {db.sql.close();}
});

test('a two-human mixed table retains its CPU fill and only the humans vote',async()=>{
 const db=database();
 try{
  const host=client(db,'host'),guest=client(db,'friend');
  const orig=await host('/rooms',{seats:3}),path='/rooms/'+orig.code;
  await guest(path+'/join',{actionId:crypto.randomUUID()});
  let room=await host(path+'/start',{...envelope(await host(path)),fillCpu:true});
  const end=await finishForRematch(db,room,host,3);
  assert.equal(end.rematch.total,2);
  assert.equal((await host(path+'/rematch',envelope(end))).rematch.nextCode,null);
  const linked=await guest(path+'/rematch',envelope(await guest(path)));
  assert.ok(linked.rematch.nextCode);
  room=await host('/rooms/'+linked.rematch.nextCode);
  assert.equal(room.members.filter(m=>m.cpu).length,1);
  const solo=await cpuTable(db,3,1000);
  const terminal=await finishForRematch(db,solo.view,solo.owner,3);
  assert.equal(terminal.rematch,undefined);
  assert.equal((await solo.owner('/rooms/'+solo.view.code+'/rematch',envelope(terminal))).status,409);
 }finally{db.sql.close();}
});

test('online No Quarter settlement records the true round winner once, not the two charged seats',async()=>{
 const db=database(), {players,code}=await setup(db);
 await forceRolePosition(db,code,['cup-5']);
 const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
 const r=raw.match.round;
 r.declinedLegalPlay=[false,true,true]; r.winner=null; r.han=[0,0,0]; r.dealer=0;
 raw.match.chips=[1000,1000,1000];
 db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
 const view=await players[0](`/rooms/${code}`);
 const req={...envelope(view),action:{type:'play',kind:'normal',ids:['cup-5']}};
 const result=await players[0](`/rooms/${code}/action`,req);
 assert.notEqual(result.status,422,JSON.stringify(result));
 const settled=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state).match;
 assert.equal(settled.round.winner,0);
 assert.deepEqual(settled.lastResult.payments.map(p=>[p.from,p.noQuarter]),[[1,true],[2,true]]);
 await players[0](`/rooms/${code}/action`,req);
 assert.deepEqual((await players[0]('/role-records')).counts,{'no-quarter-win':1});
 assert.deepEqual((await players[1]('/role-records')).counts,{});
 assert.deepEqual((await players[2]('/role-records')).counts,{});
});

test('flag progress partitions finished solo, mixed tables and rematches; missing or ambiguous rooms never unlock',async()=>{
  const db=database(),who='player-0',read=client(db,who);
  const room=(code,ids,fields={})=>db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,0)').run(code,'old',JSON.stringify({seats:3,status:'finished',members:ids.map(id=>({id})),...fields}));
  const play=(code,key,user=who)=>db.sql.prepare('INSERT INTO played_roles(user_id,code,action_id,role_key) VALUES(?,?,?,?)').run(user,code,crypto.randomUUID(),key);
  room('111111',[who,null,null]);room('222222',[who,'other',null],{rematchClosed:true,rematchReady:[who],nextMatchCode:'333333'});room('333333',[who,'other',null],{status:'playing'});
  room('555555',[who,null]);room('666666',[who,null,null],{status:'waiting'});room('777777',['other',null,null]);
  room('888888',[who,null,null],{status:'cancelled',forfeited:true});
  room('999999',[who,null,null],{status:'cancelled'});
  play('888888','2');
  play('111111','flush');play('111111','2');play('111111','no-quarter');play('111111','no-quarter-win');play('111111','plunder-and-burn','other');play('222222','fullHouse');play('333333','3');
  for(const code of ['444444','555555','666666','777777','999999'])play(code,'8');
  const counts=await read('/flag-role-records');assert.deepEqual(counts,{status:200,cpu:{'2':3,'no-quarter-win':1},online:{'3':2},unclassified:5});
  assert.equal((await client(db,null)('/flag-role-records')).status,401);
  db.sql.close();
});

test('equipped flags are authorized by combined rated CPU and online counts and travel with the correctly rotated avatar, not submitted cosmetics',async()=>{
  const db=database();
  try {
    const winner='winner', owner=client(db,'owner'), player=client(db,winner);
    assert.equal((await player('/flag-loadout',{flagId:'5',cpu:{'5':999}})).status,409);
    assert.equal((await player('/flag-loadout',{flagId:'toString'})).status,400);
    const room=(code,ids)=>db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,0)').run(code,'old',JSON.stringify({seats:3,status:'finished',members:ids.map(id=>({id}))}));
    const record=(code)=>db.sql.prepare('INSERT INTO played_roles VALUES(?,?,?,?)').run(winner,code,crypto.randomUUID(),'5');
    room('111112',[winner,null,null]);room('111113',[winner,'someone',null]);room('111114',[winner,null,null]);
    for(let i=0;i<9;i++)record('111112');
    assert.equal((await player('/flag-loadout',{flagId:'5'})).status,409);
    record('111113');
    assert.equal((await player('/flag-loadout',{flagId:'5'})).flagId,'5');
    record('111114');
    assert.deepEqual(await player('/flag-role-records?room=111114'),{status:200,cpu:{'5':10},online:{'5':1},unclassified:0,cpuBeforeRoom:{'5':9},onlineBeforeRoom:{'5':1}});
    assert.deepEqual(await player('/flag-loadout',{flagId:'5'}),{status:200,flagId:'5'});
    const lobby=await owner('/rooms',{name:'First',seats:3,flagId:'8'});
    await player('/rooms/'+lobby.code+'/join',{name:'Winner',flagId:'8',actionId:crypto.randomUUID()});
    const spectatorsView=await owner('/rooms/'+lobby.code);
    assert.deepEqual(spectatorsView.members.map(m=>[m.name,m.flagId]),[['First',null],['Winner','5']]);
    const playersView=await player('/rooms/'+lobby.code);
    assert.deepEqual(playersView.members.map(m=>m.flagId),['5',null]);
    assert.deepEqual(await player('/flag-loadout',{flagId:null}),{status:200,flagId:null});
    assert.equal((await owner('/rooms/'+lobby.code)).members[1].flagId,'5','do not change a match snapshot retroactively');
    assert.equal((await player('/flag-loadout')).flagId,null);
  } finally {db.sql.close();}
});

test('TROY flag belongs to the configured profile even with a duplicate name; only its room can see the equipped art',async()=>{
  const db=database();
  try {
    const privateFlagOwnerId='original-profile', id='troy-private', art=new Uint8Array(readFileSync(new URL('../server/assets/troy-flag.webp', import.meta.url)));
    const call=async (userId,path,body,grant=privateFlagOwnerId)=>{
      const url='https://game.test/api'+path;
      const response=await handleApi(new Request(url,body ? {method:'POST',headers:{Origin:'https://game.test'},body:JSON.stringify(body)} : {}),
        db,{identity:userId?{id:userId}:null,privateFlagOwnerId:grant,readTroyFlagArt:()=>art});
      const type=response.headers.get('content-type');
      return {status:response.status,cache:response.headers.get('cache-control'),data:type==='image/webp'?new Uint8Array(await response.arrayBuffer()):await response.json()};
    };
    const owner=(path,body)=>call(privateFlagOwnerId,path,body);
    const other=(path,body)=>call('same-display-name',path,body);
    assert.deepEqual((await owner('/flag-loadout')).data,{flagId:null,hasTroyFlag:true});
    assert.deepEqual((await other('/flag-loadout')).data,{flagId:null});
    assert.equal((await call(null,'/troy-flag-art')).status,401);
    assert.equal((await other('/troy-flag-art')).status,404);
    assert.equal((await call(privateFlagOwnerId,'/flag-loadout',{flagId:id},'')).status,403);
    assert.equal((await owner('/troy-flag-art')).cache,'private, no-store');
    assert.deepEqual((await owner('/troy-flag-art')).data,art);
    const lobby=(await other('/rooms',{name:'いけだ',seats:3,flagId:id})).data;
    const room='/rooms/'+lobby.code, imagePath='/troy-flag-art?room='+lobby.code;
    assert.deepEqual(lobby.members.map(m=>m.flagId),[null]);
    assert.equal((await other('/flag-loadout',{flagId:id,name:'いけだ',hasTroyFlag:true})).status,403);
    assert.equal((await other(imagePath)).status,404);
    assert.deepEqual((await owner('/flag-loadout',{flagId:id})).data,{flagId:id});
    assert.deepEqual((await owner('/flag-loadout')).data,{flagId:id,hasTroyFlag:true});
    assert.equal((await owner(room+'/join',{name:'別の名前',actionId:crypto.randomUUID()})).status,200);
    assert.deepEqual((await other(room)).data.members.map(m=>[m.name,m.flagId]),[['いけだ',null],['別の名前',id]]);
    assert.equal((await call('unrelated',imagePath)).status,404);
    assert.deepEqual((await other(imagePath)).data,art);
    assert.deepEqual((await call('same-display-name',room,null,'')).data.members.map(m=>m.flagId),[null,null]);
    assert.equal((await call('same-display-name',imagePath,null,'')).status,404);
    assert.deepEqual((await owner('/flag-loadout',{flagId:null})).data,{flagId:null});
    assert.equal((await owner('/flag-loadout')).data.hasTroyFlag,true);
  } finally {db.sql.close();}
});


test('first CPU entry at 1300 starts Kraken once, later draws only above 1300, and reload is stable', async () => {
  const db=database(), id='kraken-pilot'; let dice=.1, rolls=0;
  const owner=client(db,id,{krakenRandom:()=>{rolls++;return dice;}});
  await owner('/me');
  const setRating = value=>db.sql.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(value,id);
  const seen=()=>db.sql.prepare('SELECT COUNT(*) AS n FROM kraken_encounters WHERE user_id=?').get(id).n;
  const entered=async (rating,ratedCpu=true) => {
    setRating(rating);
    let view=await owner('/rooms',{seats:4,ratedCpu});
    const payload={...envelope(view),fillCpu:true};
    return {view:await owner(`/rooms/${view.code}/start`,payload),payload};
  };
  const leave=async v=>owner(`/rooms/${v.code}/leave`,envelope(v));
  let v=(await entered(1299)).view;
  assert.equal(v.status,'playing'); assert.equal(v.match.kraken,undefined); assert.equal(seen(),0); await leave(v);
  v=(await entered(1300,false)).view;
  assert.equal(v.match.kraken,undefined); assert.equal(seen(),0); await leave(v);
  setRating(1300);
  const pending=await owner('/rooms',{seats:4,ratedCpu:true}), request={...envelope(pending),fillCpu:true};
  db.failBatch(1);
  assert.equal((await owner(`/rooms/${pending.code}/start`,request)).status,503); assert.equal(seen(),0);
  v=await owner(`/rooms/${pending.code}/start`,request);
  assert.equal(v.match.kraken,true); assert.equal(rolls,0); assert.equal(seen(),1);
  assert.deepEqual(v.members.slice(1).map(m=>m.name),['右腕','主腕','左腕']);
  assert.equal((await owner(`/rooms/${v.code}/start`,request)).match.kraken,true);
  assert.equal((await owner(`/rooms/${v.code}`)).match.kraken,true); assert.equal(seen(),1);
  const before=await owner('/me');
  assert.equal((await leave(v)).ratingResult.change,-16);
  assert.equal((await owner('/me')).user.rating,1284);
  assert.equal((await owner('/me')).user.games,before.user.games+1);
  assert.equal((await owner('/me')).user.krakenDefeats,0);
  v=(await entered(1300)).view;
  assert.equal(v.match.kraken,undefined); assert.equal(rolls,0); await leave(v);
  v=(await entered(1301)).view;
  assert.equal(v.match.kraken,undefined); assert.equal(rolls,1); await leave(v);
  dice=.49;
  v=(await entered(1400)).view;
  assert.equal(v.match.kraken,undefined); assert.equal(rolls,2); assert.equal(seen(),1); await leave(v);
  dice=.274;
  v=(await entered(1400)).view;
  assert.equal(v.match.kraken,true); assert.equal(rolls,3); assert.equal(seen(),2);
  assert.deepEqual(v.match.opponentRatings,[1400,1400,1400]);
  assert.equal((await leave(v)).ratingResult.change,-16);
  assert.equal((await owner('/me')).user.krakenDefeats,0);
  db.sql.close();
});

test('one genuine Kraken victory records exactly one defeat and unlocks the ship flag and adds rating once',async()=>{
  const db=database(),id='kraken-victor', owner=client(db,id);
  await owner('/me');
  db.sql.prepare('UPDATE profiles SET rating=1300 WHERE user_id=?').run(id);
  const waiting=await owner('/rooms',{seats:3,ratedCpu:true});
  const start=await owner(`/rooms/${waiting.code}/start`,{...envelope(waiting),fillCpu:true});
  assert.equal(start.match.kraken,true);
  assert.equal((await owner('/flag-loadout',{flagId:'kraken-slayer'})).status,409);
  const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
  const stored=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(start.code).state);
  const round=stored.match.round;
  const deck=buildDeck(), cards=['wand-3','cup-4','coin-5'].map(id=>deck.find(c=>c.id===id));
  round.players.forEach((player,seat)=>{player.hand=[cards[seat]];});
  Object.assign(round,{phase:'play',winner:null,openingWin:null,turn:0,drew:false,back:false,direction:1,passed:[],field:{kind:null,count:0,role:null,plays:[]},deck:deck.filter(c=>!cards.includes(c)),events:[]});
  Object.assign(stored.match,{roundIndex:stored.match.rounds-1,dealer:1,over:false,lastResult:null,chips:[1000,1000,1000]});
  round.dealer=1;
  db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored),start.code);
  const before=await owner(`/rooms/${start.code}`);
  const finish={...envelope(before),action:{type:'play',kind:'normal',ids:['wand-3']}};
  const result=await owner(`/rooms/${start.code}/action`,finish);
  assert.equal(result.status,'finished'); assert.equal(result.match.krakenDefeats,1);
  assert.equal(result.match.ratingResult.change,16);
  assert.equal((await owner(`/rooms/${start.code}/action`,finish)).match.krakenDefeats,1);
  assert.equal((await owner('/me')).user.krakenDefeats,1);
  assert.equal((await owner('/me')).user.rating,1316);
  assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rating_results WHERE code=? AND user_id=?').get(start.code,id).n,1);
  assert.equal((await owner('/flag-loadout',{flagId:'kraken-slayer'})).flagId,'kraken-slayer');
  db.sql.close();
});

for (const mode of ['cpu','online']) test('secret flags: awards for the correct seat, first earned '+mode+' unlock, replay-safe and private',async()=>{
  const db=database();
  try{
    let owner, other, view;
    if(mode==='online'){const table=await setup(db);owner=table.players[0];other=table.players[1];view=table.room;}
    else {const table=await cpuTable(db,3);owner=table.owner;view=table.view;}
    const code=view.code;
    const ids=['against-the-tide','sink-or-swim','no-prey-no-pay',...(mode==='online'?['weigh-anchor']:[])];
    for(const id of ids)assert.equal((await owner('/flag-loadout',{flagId:id,cpu:{[id]:99},online:{[id]:99}})).status,409);
    await forceRolePosition(db,code,['cup-2'],'wand-2');
    const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
    raw.match.round.againstTideOpening=[true,false,false];
    raw.match.played=5;raw.match.roundIndex=2;raw.match.dealer=2;raw.match.round.dealer=2;raw.match.chips=[2000,600,400];
    db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
    const start=await owner('/rooms/'+code);
    assert.equal(start.match.fiveCardPlayed,undefined);
    assert.equal(start.match.round.againstTideOpening,undefined);
    assert.equal((await owner('/flag-loadout',{flagId:'weigh-anchor'})).status,409);
    const req={...envelope(start),action:{type:'play',kind:'normal',ids:['cup-2']}};
    const result=await owner('/rooms/'+code+'/action',req);
    assert.equal(result.status,'finished');assert.equal(result.match.round.sinkOrSwimWinner,undefined);
    assert.deepEqual(result.match.round.events.filter(e=>e.type==='secretAchievement').map(e=>[e.by,e.secretId]),ids.map(id=>[0,id]));
    await owner('/rooms/'+code+'/action',req);
    const data=await owner('/flag-role-records?room='+code);
    for(const id of ids){
      assert.equal(data[mode][id],1);assert.equal(data[mode+'BeforeRoom'][id]??0,0);
      assert.equal((await owner('/flag-loadout',{flagId:id})).flagId,id);
    }
    if(!other){
      assert.equal(data.cpu['weigh-anchor'],undefined);
      assert.equal((await owner('/flag-loadout',{flagId:'weigh-anchor'})).status,409);
    }
    if(other){
      const theirs=await other('/rooms/'+code);
      assert.equal(theirs.match.round.againstTideOpening,undefined);
      assert.ok(!theirs.match.round.events.some(e=>e.type==='secretAchievement'));
      assert.deepEqual((await other('/role-records')).counts,{});
      assert.equal((await other('/flag-loadout',{flagId:ids[0]})).status,409);
    }
  }finally{db.sql.close();}
});

test('Davy Jones’ Locker is awarded once to the Banish winner and equips for that account only',async()=>{
  const db=database();
  try{
    const {players,room}=await setup(db);
    const [owner,other]=players, code=room.code, id='davy-jones-locker';
    await forceRolePosition(db,code,['wand-2'],'cup-7');
    const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
    const r=raw.match.round;
    Object.assign(r,{phase:'trash',trashKind:'knight',turn:0,last:0,
      field:{kind:null,count:0,plays:[],role:null}});
    db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
    assert.equal((await owner('/flag-loadout',{flagId:id})).status,409);
    const before=await owner('/rooms/'+code);
    const req={...envelope(before),action:{type:'trash',id:'wand-2'}};
    const after=await owner('/rooms/'+code+'/action',req);
    assert.equal(after.match.round.banishFinish,undefined);
    assert.deepEqual(after.match.round.events.filter(e=>e.type==='secretAchievement'&&e.secretId===id).map(e=>e.by),[0]);
    await owner('/rooms/'+code+'/action',req);
    assert.equal((await owner('/flag-role-records?room='+code)).online[id],1);
    assert.equal((await owner('/flag-loadout',{flagId:id})).flagId,id);
    assert.ok(!(await other('/rooms/'+code)).match.round.events.some(e=>e.type==='secretAchievement'&&e.secretId===id));
    assert.equal((await other('/flag-loadout',{flagId:id})).status,409);
  }finally{db.sql.close();}
});

test('Weigh Anchor skips a top tie, records the first sole PvP winner only once across rooms',async()=>{
  const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
  const get=id=>buildDeck().find(c=>c.id===id);
  const db=database();
  try{
    for(const [chips,unlocks] of [[[1000,1050,550],false],[[1000,1000,550],true],[[1000,1000,550],false]]){
      const {players,code}=await setup(db);
      await forceRolePosition(db,code,['wand-3']);
      const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
      Object.assign(raw.match,{chips,played:5,roundIndex:2,dealer:1,hanPool:{current:[0,0,0],carry:[0,0,0]}});
      Object.assign(raw.match.round,{dealer:1,han:[0,0,0]});
      raw.match.round.players[1].hand=[get('cup-7')];raw.match.round.players[2].hand=[get('coin-9')];
      db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
      const before=await players[0]('/rooms/'+code);
      const action={...envelope(before),action:{type:'play',kind:'normal',ids:['wand-3']}};
      const after=await players[0]('/rooms/'+code+'/action',action);
      assert.equal(after.status,'finished');
      assert.equal(after.match.chips[0],1030);
      assert.equal(after.match.chips[1],chips[1]-20);
      assert.equal(after.match.round.events.some(e=>e.secretId==='weigh-anchor'),unlocks);
      await players[0]('/rooms/'+code+'/action',action);
    }
    assert.equal((await client(db,'player-0')('/role-records')).counts['weigh-anchor'],1);
  }finally{db.sql.close();}
});

test('new flag settlement stores same-round Careening occurrences and locks account flags at their boundary',async()=>{
 const db=database();
 try{
   const {owner,view}=await cpuTable(db,3),code=view.code;
   assert.equal((await owner('/flag-loadout',{flagId:'careening'})).status,409);
   await forceRolePosition(db,code,['major-21'],'major-10');
   const raw=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
   Object.assign(raw.match,{played:5,roundIndex:2,dealer:2,chips:[2000,600,400]});
   raw.match.round.dealer=2;
   const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
   const cards=buildDeck();
   raw.match.round.field.plays.unshift(...['coin-2','sword-3','wand-4'].map(id=>({by:2,cards:[cards.find(c=>c.id===id)]})));
   raw.match.round.events.push(
     ...Array.from({length:5},()=>({type:'majorClear',by:0,num:21,add:1})),
     {type:'feedTheFish',by:0},{type:'pass',by:0,forced:true},{type:'play',by:2,kind:'normal'}
   );
   db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(raw),code);
   const fresh=await owner('/rooms/'+code);
   assert.equal(fresh.match.round.events.some(e=>e.forced||e.type==='feedTheFish'),false);
   const req={...envelope(fresh),action:{type:'play',kind:'normal',ids:['major-21']}};
   const result=await owner('/rooms/'+code+'/action',req);
   assert.equal(result.status,'finished');
   await owner('/rooms/'+code+'/action',req);
   assert.equal((await owner('/flag-role-records')).cpu.careening,5);
   assert.equal((await owner('/flag-role-records')).cpu['final-trump'],1);
   assert.equal((await owner('/flag-role-records')).cpu.keelhaul,1);
   assert.equal((await owner('/flag-role-records')).cpu['feed-the-fish'],1);
   assert.equal((await owner('/flag-loadout',{flagId:'careening'})).status,409);
   assert.equal((await owner('/flag-loadout',{flagId:'final-trump'})).status,409);
 }finally{db.sql.close();}
});

test('CPU rated minor-only boundary uses current server rating at start and persists into later rounds',async()=>{
  for(const [rating,seats,majors] of [[1099,3,0],[1100,4,14],[1199,3,14],[1200,4,22]]){
    const db=database(), user='minor-boundary', owner=client(db,user);
    try {
      const waiting=await owner('/rooms',{seats,ratedCpu:true});
      db.sql.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(rating,user);
      const path='/rooms/'+waiting.code;
      const read=()=>JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(waiting.code).state);
      const started=await owner(path+'/start',{...envelope(waiting),fillCpu:true,rating:rating===1099?1300:1000});
      assert.equal(started.members[0].rating,rating);
      function checkDeck(state) {
        const r=state.match.round;
        const cards=[...r.deck,...r.players.flatMap(p=>p.hand),...r.field.plays.flatMap(p=>p.cards),...r.aside];
        assert.equal(cards.length,56+majors);
        assert.equal(cards.filter(c=>c.major).length,majors);
      }
      const state=read();
      checkDeck(state);
      db.sql.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(rating===1099?1100:1099,user);
      Object.assign(state.match.round,{phase:'over',winner:null});
      state.status='playing';
      db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(state),waiting.code);
      assert.equal((await owner(path+'/next',envelope(started))).status,'playing');
      checkDeck(read());
    } finally {db.sql.close();}
  }
});

test('low-rated online players still receive a full deck when playing other people',async()=>{
  const db=database();
  try {
    const {code,room}=await setup(db,3);
    assert.ok(room.members.every(m=>m.rating<1100));
    const {match:{round:r}}=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
    assert.equal([...r.deck,...r.players.flatMap(p=>p.hand),...r.field.plays.flatMap(p=>p.cards),...r.aside].filter(c=>c.major).length,22);
  } finally {db.sql.close();}
});

test('leaderboard hides only the configured profile without deleting ratings or records', async () => {
  const db = database();
  const add = db.sql.prepare('INSERT INTO profiles(user_id,name,rating,games) VALUES(?,?,?,?)');
  add.run('hidden-example','ほり',889,16);
  add.run('same-name','ほり',950,1);
  add.run('other-example','ほりさん',1028,12);
  db.sql.prepare('INSERT INTO rating_results(code,user_id,previous,rating) VALUES(?,?,?,?)').run('example','hidden-example',1000,889);
  const request = new Request('https://game.test/api/rating-leaderboard');
  const read = options => handleApi(request, db, { identity:{id:'viewer'}, ...options }).then(r=>r.json());
  assert.deepEqual((await read()).entries.map(e=>e.currentRating), [1028,889,950]);
  assert.deepEqual((await read({hiddenLeaderboardProfileId:'hidden-example'})).entries.map(e=>[e.name,e.currentRating,e.rank]), [
    ['ほりさん',1028,1],['ほり',950,2],
  ]);
  assert.equal(db.sql.prepare('SELECT games FROM profiles WHERE user_id=?').get('hidden-example').games,16);
  assert.equal(db.sql.prepare('SELECT rating FROM rating_results WHERE user_id=?').get('hidden-example').rating,889);
});

test('each tier guarantees its own first rated solo start; ordinary CPUs on a red miss; only red expands three seats', async t=>{
  const db=database(),id='crimson-captain';t.after(()=>db.sql.close());
  let roll=.99, rolls=0;
  const owner=client(db,id,{krakenRandom:()=>{rolls++;return roll;}});
  await owner('/me');
  async function lobby(rating,ratedCpu=true){
    db.sql.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(rating,id);
    return owner('/rooms',{seats:3,ratedCpu});
  }
  async function start(rating,ratedCpu=true){
    const v=await lobby(rating,ratedCpu);
    return owner('/rooms/'+v.code+'/start',{...envelope(v),fillCpu:true,crimsonKraken:true});
  }
  const leave=v=>owner('/rooms/'+v.code+'/leave',envelope(v));
  const count=(table)=>db.sql.prepare('SELECT COUNT(*) AS n FROM '+table+' WHERE user_id=?').get(id).n;
  let v=await start(1600,false);
  assert.equal(v.match.kraken,undefined); assert.equal(v.seats,3);await leave(v);
  // A first-time 1500-rated account has never seen either tier.
  const waiting=await lobby(1500), req={...envelope(waiting),fillCpu:true}, path='/rooms/'+waiting.code;
  db.failBatch(1);
  assert.equal((await owner(path+'/start',req)).status,503);
  assert.equal(count('crimson_kraken_encounters'),0);
  assert.equal((await owner(path)).status,'waiting');
  v=await owner(path+'/start',req);
  assert.equal(v.match.crimsonKraken,true);assert.equal(rolls,0);
  assert.equal(v.match.seats,4);assert.equal(v.match.round.players.length,4);assert.equal(v.seats,4);
  assert.deepEqual(v.members.slice(1).map(x=>x.name),['右腕','主腕','左腕']);
  assert.deepEqual(v.match.opponentRatings,[1500,1500,1500]);
  assert.equal((await owner(path+'/start',req)).match.crimsonKraken,true);
  assert.equal((await owner(path)).match.crimsonKraken,true);
  assert.equal(count('crimson_kraken_encounters'),1);assert.equal(count('kraken_encounters'),0);
  await leave(v);
  // Dropping below 1500 does not consume the normal guarantee, or reset the red one.
  v=await start(1499);assert.equal(v.match.kraken,true);assert.equal(v.match.crimsonKraken,undefined);
  assert.equal(v.seats,3);assert.equal(rolls,0);await leave(v);
  for (const [r,chance] of [[1500,.1],[1550,.25],[1600,.275],[1650,.30],[2000,.30]]) {
    roll=chance;
    v=await start(r);assert.equal(v.match.kraken,undefined);assert.equal(v.seats,3);await leave(v);
    roll=chance-.0000001;
    v=await start(r);assert.equal(v.match.crimsonKraken,true);assert.equal(v.seats,4);await leave(v);
  }
  assert.equal(rolls,10);
  // A separate ordinary veteran with past wins but no red encounter still gets a guaranteed red.
  db.sql.prepare('INSERT INTO kraken_encounters(user_id,code,defeated) VALUES(?,?,1)').run('veteran','legacy');
  const veteran=client(db,'veteran',{krakenRandom:()=>assert.fail('red first must not roll')});
  const vv=await veteran('/rooms',{seats:3,ratedCpu:true});
  db.sql.prepare('UPDATE profiles SET rating=1500 WHERE user_id=?').run('veteran');
  const boss=await veteran('/rooms/'+vv.code+'/start',{...envelope(vv),fillCpu:true});
  assert.equal(boss.match.crimsonKraken,true);
  assert.equal((await veteran('/me')).user.crimsonKrakenDefeats,0);
  assert.equal((await veteran('/flag-loadout',{flagId:'crimson-kraken-slayer'})).status,409);
  assert.equal((await veteran('/flag-loadout',{flagId:'kraken-slayer'})).status,200);
});

test('rated Crimson finish credits only its own flag across a retried action',async t=>{
  const db=database(),id='crimson-victor',owner=client(db,id);
  t.after(()=>db.sql.close());
  await owner('/me');
  db.sql.prepare('UPDATE profiles SET rating=1500 WHERE user_id=?').run(id);
  const waiting=await owner('/rooms',{seats:3,ratedCpu:true});
  const path='/rooms/'+waiting.code;
  const start=await owner(path+'/start',{...envelope(waiting),fillCpu:true});
  assert.equal(start.match.crimsonKraken,true);
  assert.equal((await owner('/flag-loadout',{flagId:'crimson-kraken-slayer'})).status,409);
  const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
  const stored=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(start.code).state);
  const round=stored.match.round,deck=buildDeck(),cards=['wand-3','cup-4','coin-5','sword-6'].map(id=>deck.find(c=>c.id===id));
  round.players.forEach((player,seat)=>{player.hand=[cards[seat]];});
  Object.assign(round,{phase:'play',dealer:1,winner:null,openingWin:null,turn:0,drew:false,back:false,direction:1,passed:[],
    field:{kind:null,count:0,role:null,plays:[]},deck:deck.filter(c=>!cards.includes(c)),events:[]});
  Object.assign(stored.match,{roundIndex:stored.match.rounds-1,dealer:1,over:false,lastResult:null,chips:[1000,1000,1000,1000]});
  db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(stored),start.code);
  const finish={...envelope(await owner(path)),action:{type:'play',kind:'normal',ids:['wand-3']}};
  const result=await owner(path+'/action',finish);
  assert.equal(result.status,'finished');
  assert.equal(result.match.crimsonKrakenDefeats,1);
  assert.equal(result.match.krakenDefeats,undefined);
  assert.equal((await owner(path+'/action',finish)).match.crimsonKrakenDefeats,1);
  const profile=(await owner('/me')).user;
  assert.equal(profile.crimsonKrakenDefeats,1);
  assert.equal(profile.krakenDefeats,0);
  assert.equal((await owner('/flag-loadout',{flagId:'kraken-slayer'})).status,409);
  assert.equal((await owner('/flag-loadout',{flagId:'crimson-kraken-slayer'})).flagId,'crimson-kraken-slayer');
});

test('all leaderboard viewers see equipped TROY art without gaining the right to equip it', async t=>{
  const db=database();t.after(()=>db.sql.close());
  const add=db.sql.prepare('INSERT INTO profiles(user_id,name,rating,games) VALUES(?,?,?,?)');
  add.run('flag-owner','TROY',1400,9);add.run('flag-viewer','旅人',1100,2);add.run('flag-twin','TROY',1250,5);
  const equip=db.sql.prepare('INSERT INTO flag_loadouts(user_id,flag_id) VALUES(?,?)');
  equip.run('flag-owner','troy-private');equip.run('flag-twin','troy-private'); // Invalid historical loadout cannot impersonate the owner.
  const art=Uint8Array.of(1,2,3);
  async function raw(path,{id='flag-viewer',provider='guest',...options}={}) {
    return handleApi(new Request('https://game.test/api'+path),db,{
      identity:{id,provider},privateFlagOwnerId:'flag-owner',readTroyFlagArt:()=>art,...options
    });
  }
  const read=async options=>(await (await raw('/rating-leaderboard',options)).json()).entries;
  for(const options of [{},{id:'flag-owner',provider:'sites'},{id:'flag-twin',provider:'sites'}]){
    const board=await read(options);
    assert.deepEqual(board.filter(e=>e.publicTroyFlag).map(e=>e.currentRating),[1400]);
    assert.equal(board.find(e=>e.currentRating===1250).flagId,null);
    assert.ok(!JSON.stringify(board).includes('flag-owner'));
  }
  const asset='/troy-flag-art?leaderboard=1', image=await raw(asset);
  assert.equal(image.status,200);
  assert.equal(image.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()),art);
  assert.equal((await raw('/troy-flag-art')).status,404);
  assert.equal((await raw(asset,{hiddenLeaderboardProfileId:'flag-owner'})).status,404);
  assert.equal((await client(db,'flag-viewer',{privateFlagOwnerId:'flag-owner'})('/flag-loadout',{flagId:'troy-private'})).status,403);
  db.sql.prepare('DELETE FROM flag_loadouts WHERE user_id=?').run('flag-owner');
  assert.equal((await read()).some(e=>e.publicTroyFlag),false);
  assert.equal((await raw(asset)).status,404);
});

test('Christmas: priority, fixed 4 seats, one encounter per JST day, first/second awards and atomic retries',async()=>{
 const db=database();
 let now=Date.parse('2026-12-05T18:00:00+09:00');
 let santaRoll=.4999;
 let krakenRolls=0, santaRolls=0;
 const player=client(db,'holiday-captain',{christmasRandom:()=>{santaRolls++;return santaRoll;},christmasNow:()=>now,krakenRandom:()=>{krakenRolls++;return 0;}});
 await player('/me');
 db.sql.prepare('UPDATE profiles SET rating=1506 WHERE user_id=?').run('holiday-captain');
 const start=async()=>{
  const lobby=await player('/rooms',{seats:3,ratedCpu:true});
  return player('/rooms/'+lobby.code+'/start',{...envelope(lobby),fillCpu:true});
 };
 const finish=async(room,chips,pot=0)=>{
  await forceDeterministicFinish(db,room,4,chips,pot);
  const path='/rooms/'+room.code+'/action', action={...envelope(room),action:{type:'play',kind:'normal',ids:['cup-9']}};
  return {path,action};
 };
 const lobby=await player('/rooms',{seats:3,ratedCpu:true});
 const startPath='/rooms/'+lobby.code+'/start';
 const begin={...envelope(lobby),fillCpu:true};
 db.failBatch(1);
 assert.equal((await player(startPath,begin)).status,503);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM christmas_daily_encounters').get().n,0);
 const [first, duplicate]=await Promise.all([player(startPath,begin),player(startPath,{...begin,actionId:crypto.randomUUID()})]);
 assert.equal(duplicate.status,409);
 assert.equal(first.match.christmasEvent,true);
 assert.equal(first.match.kraken,undefined);
 assert.equal(first.seats,4);
 assert.deepEqual(first.members.slice(1).map(m=>[m.name,m.rating,m.christmasSeat]),[['海賊サンタ',1506,1],['赤鼻',1506,2],['青鼻',1506,3]]);
 assert.equal(krakenRolls,0);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM crimson_kraken_encounters').get().n,0);
 const win=await finish(first,[2570,1000,1000,1000],10);
 db.failBatch(1);
 assert.equal((await player(win.path,win.action)).status,503);
 assert.equal((await player('/avatar-shop')).gold,0);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM christmas_daily_bonuses').get().n,0);
 const won=await player(win.path,win.action);
 assert.equal(won.status,'finished');
 assert.equal(won.match.christmasBonus,100);
 assert.equal(won.match.earnedCoins,125);
 assert.equal((await player(win.path,win.action)).match.christmasBonus,100);
 assert.equal((await player('/avatar-shop')).gold,125);
 const rolls = santaRolls;
 const sameDay=await start();
 assert.equal(sameDay.match.christmasEvent,undefined);
 assert.equal(sameDay.match.crimsonKraken,true);
 assert.equal(santaRolls,rolls);
 await player('/rooms/'+sameDay.code+'/leave',envelope(sameDay));
 now=Date.parse('2026-12-06T23:59:59+09:00');
 const second=await start();
 assert.equal(second.match.christmasEvent,true);
 now=Date.parse('2026-12-07T00:00:00+09:00');
 const again=await finish(second,[1300,1500,1000,900]);
 const settled=await player(again.path,again.action);
 assert.equal(settled.match.christmasBonus,50);
 assert.equal(settled.match.earnedCoins,63);
 assert.equal((await player(again.path,again.action)).match.christmasBonus,50);
 assert.equal((await player('/avatar-shop')).gold,188);
 const tie=await start(), tied=await finish(tie,[1290,1500,1300,900],10);
 assert.equal(tie.match.christmasEvent,true);
 assert.equal((await player(tied.path,tied.action)).match.christmasBonus,undefined);
 now=Date.parse('2026-12-08T00:00:00+09:00');
 const left=await start();
 assert.equal(left.match.christmasEvent,true);
 await player('/rooms/'+left.code+'/leave',envelope(left));
 const afterLeave=await start();
 assert.equal(afterLeave.match.christmasEvent,undefined);
 await player('/rooms/'+afterLeave.code+'/leave',envelope(afterLeave));
 assert.deepEqual(db.sql.prepare('SELECT jst_day FROM christmas_daily_bonuses ORDER BY jst_day').all().map(r=>r.jst_day),['2026-12-05','2026-12-06']);
 assert.equal(db.sql.prepare('SELECT count(*) n FROM christmas_daily_encounters').get().n,4);
 assert.equal((await player('/me')).user.santaPlayedDay,'2026-12-08');
 now=Date.parse('2026-12-09T00:00:00+09:00');
 assert.equal((await player('/me')).user.santaPlayedDay,undefined);
 santaRoll=.50;
 const missed=await start();
 assert.equal(missed.match.christmasEvent,undefined);
 assert.equal((await player('/me')).user.santaPlayedDay,undefined);
 await player('/rooms/'+missed.code+'/leave',envelope(missed));
 santaRoll=0;
 assert.equal((await start()).match.christmasEvent,true);
 db.sql.close();
});

test('Christmas migration preserves legacy encounters, even if no bonus was paid',async()=>{
 const db=database({legacyChristmas:true});
 const put=db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,?)');
 const legacy={christmasEvent:true,ratedCpuEntry:true,status:'finished',forfeited:true,members:[{id:'old-captain'}]};
 put.run('111111','initial',JSON.stringify(legacy),10);
 put.run('222222','initial',JSON.stringify(legacy),20);
 put.run('333333','initial',JSON.stringify({...legacy,christmasEvent:false}),30);
 db.sql.exec(readFileSync(new URL('../drizzle/0013_christmas_daily_encounters.sql', import.meta.url), 'utf8'));
 assert.deepEqual(db.sql.prepare('SELECT * FROM christmas_daily_encounters').all().map(r=>({...r})),
   [{user_id:'old-captain',jst_day:'2026-12-05',code:'111111'}]);
 db.sql.close();
});

test('Christmas flag stays secret until the first outright win, including earlier legitimate wins',async()=>{
  const db=database(), id='santa-flag-captain';
  const now=Date.parse('2026-12-24T12:00:00+09:00');
  const player=client(db,id,{christmasNow:()=>now,christmasRandom:()=>0});
  await player('/me');
  const state={christmasEvent:true,ratedCpuEntry:true,members:[{id},{id:null},{id:null},{id:null}],
    status:'finished',match:{over:true,chips:[1500,1000,900,800]}};
  const room=db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,?)');
  const rating=db.sql.prepare('INSERT INTO rating_results(code,user_id,previous,rating) VALUES(?,?,1000,1010)');
  for(let i=0;i<4;i++){
    const code=String(400000+i), data=structuredClone(state);
    if(i===0)data.match.chips[1]=1600;
    if(i===1)data.match.chips[1]=1500;
    if(i===2)data.forfeited=true;
    if(i===3)data.ratedCpuEntry=false;
    room.run(code,'old',JSON.stringify(data),now);rating.run(code,id);
  }
  assert.equal((await player('/me')).user.christmasWins,undefined);
  const eq={flagId:'pirate-santa-flag'};
  assert.equal((await player('/flag-loadout',eq)).status,409);
  const lobby=await player('/rooms',{seats:3,ratedCpu:true});
  const match=await player('/rooms/'+lobby.code+'/start',{...envelope(lobby),fillCpu:true});
  await forceDeterministicFinish(db,match,4,[1500,1000,900,800]);
  const path='/rooms/'+match.code+'/action';
  const action={...envelope(match),action:{type:'play',kind:'normal',ids:['cup-9']}};
  const won=await player(path,action);
  assert.equal(won.match.christmasFlagUnlocked,true);
  await player(path,action);
  assert.equal((await player('/me')).user.christmasWins,1);
  assert.equal((await player('/flag-loadout')).flagId,null);
  assert.equal((await player('/flag-loadout',eq)).flagId,eq.flagId);
  const legacy='legacy-winner';
  await client(db,legacy)('/me');
  room.run('499999','old',JSON.stringify({...state,members:[{id:legacy},...state.members.slice(1)]}),now);
  rating.run('499999',legacy);
  const legacyPlayer=client(db,legacy,{christmasNow:()=>now,christmasRandom:()=>0});
  assert.equal((await legacyPlayer('/flag-loadout',eq)).flagId,eq.flagId);
  db.sql.close();
});

test('Christmas ship is granted for ten outright wins and not the leaderboard or a purchase',async()=>{
  const db=database(),now=Date.parse('2026-12-24T12:00:00+09:00');
  const options={christmasNow:()=>now,christmasRandom:()=>0};
  const id='pirate-santa-ship',name='ten-win-captain',leaderId='leader-only';
  const player=client(db,name,options), leader=client(db,leaderId,{christmasNow:()=>Date.parse('2026-12-26T00:00:00+09:00')});
  await player('/me');await leader('/me');
  db.sql.prepare('INSERT INTO christmas_leaderboard_peaks(user_id,peak_rating) VALUES(?,?)').run(leaderId,9999);
  await leader('/rating-leaderboard');
  assert.equal((await leader('/ship-shop')).ownedShipIds.includes(id),false);
  const put=db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,?)');
  const result=db.sql.prepare('INSERT INTO rating_results(code,user_id,previous,rating) VALUES(?,?,1000,1010)');
  const add=(who,num,chips,extra={})=>{
    const code=String(num);
    const state={christmasEvent:true,ratedCpuEntry:true,status:'finished',members:[{id:who},{id:null},{id:null},{id:null}],match:{over:true,chips},...extra};
    put.run(code,'earlier',JSON.stringify(state),now);result.run(code,who);
  };
  for(let i=0;i<9;i++)add(name,420000+i,[1600,1200,900,800]);
  add(name,420009,[1600,1600,900,800]);
  add(name,420010,[1200,1500,900,800]);
  add(name,420011,[1600,1200,900,800],{forfeited:true});
  add(name,420012,[1600,1200,900,800],{christmasEvent:false});
  assert.equal((await player('/me')).user.christmasWins,9);
  assert.equal((await player('/ship-shop')).ownedShipIds.includes(id),false);
  assert.equal((await player('/ship-shop',{action:'buy',shipId:id,expectedPrice:0})).status,403);
  assert.equal((await player('/ship-shop',{action:'equip',shipId:id})).status,409);
  const lobby=await player('/rooms',{seats:3,ratedCpu:true});
  const started=await player('/rooms/'+lobby.code+'/start',{...envelope(lobby),fillCpu:true});
  await forceDeterministicFinish(db,started,4,[1600,1200,900,800]);
  const url='/rooms/'+started.code+'/action';
  const action={...envelope(started),action:{type:'play',kind:'normal',ids:['cup-9']}};
  db.failBatch(1);assert.equal((await player(url,action)).status,503);
  assert.equal(db.sql.prepare('SELECT count(*) n FROM ship_ownership WHERE user_id=? AND ship_id=?').get(name,id).n,0);
  assert.equal((await player(url,action)).status,'finished');
  assert.equal(db.sql.prepare('SELECT count(*) n FROM ship_ownership WHERE user_id=? AND ship_id=? AND applied=1').get(name,id).n,1);
  await player(url,action);
  assert.equal((await player('/me')).user.christmasWins,10);
  assert.equal((await player('/ship-shop')).ownedShipIds.includes(id),true);
  assert.equal((await player('/ship-shop',{action:'equip',shipId:id})).equippedShipId,id);
  assert.equal(db.sql.prepare('SELECT COUNT(*) n FROM ship_ownership WHERE ship_id=?').get(id).n,1);
  assert.equal((await leader('/ship-shop')).ownedShipIds.includes(id),false);
  // Existing legitimate wins carry across the reward-rule change.
  for(let i=0;i<10;i++)add(leaderId,430000+i,[1600,1200,900,800]);
  assert.equal((await leader('/ship-shop')).ownedShipIds.includes(id),true);
  db.sql.close();
});

test('Christmas switches on and off at JST midnight and validates the 50 percent boundary',async()=>{
 const {christmasEncounter,CHRISTMAS_BEGIN,CHRISTMAS_END}=await import('../server/christmas-event.mjs');
 const never=()=>assert.fail('Do not roll outside the event');
 assert.equal(christmasEncounter(CHRISTMAS_BEGIN-1,never),false);
 assert.equal(christmasEncounter(CHRISTMAS_BEGIN,()=>0),true);
 assert.equal(christmasEncounter(CHRISTMAS_END-1,()=>.4999),true);
 assert.equal(christmasEncounter(CHRISTMAS_END-1,()=>.50),false);
 assert.equal(christmasEncounter(CHRISTMAS_END,never),false);
});

test('a missed Christmas roll can retry but an encounter already recorded for today never rolls',async()=>{
 const {christmasStartDay,CHRISTMAS_BEGIN,japanDay}=await import('../server/christmas-event.mjs');
 const db=database(),day=japanDay(CHRISTMAS_BEGIN);
 try{
  assert.equal(await christmasStartDay(db,'santa-test',CHRISTMAS_BEGIN,()=>.50),null);
  assert.equal(await christmasStartDay(db,'santa-test',CHRISTMAS_BEGIN,()=>.4999),day);
  db.sql.prepare('INSERT INTO christmas_daily_encounters (user_id,jst_day,code) VALUES(?,?,?)').run('santa-test',day,'SANTA1');
  assert.equal(await christmasStartDay(db,'santa-test',CHRISTMAS_BEGIN,()=>assert.fail('already met today')),null);
 }finally{db.sql.close();}
});

test('captain profile can set both fields before play without charging or affecting another account',async()=>{
  const db=database(), me=client(db,'new-captain'), peer=client(db,'other');
  assert.equal((await me('/me')).user.name,'旅人');
  assert.equal((await me('/profile',{name:'海賊',starterAvatarId:4},'https://evil.test')).status,403);
  assert.equal((await client(db,null)('/profile',{name:'海賊'})).status,401);
  assert.equal((await me('/profile',{name:'海賊',starterAvatarId:7})).status,400);
  assert.equal((await me('/me')).user.name,'旅人');
  assert.equal((await me('/profile',{name:'長'.repeat(17)})).status,400);
  const saved=await me('/profile',{name:'  海賊ミナ  ',starterAvatarId:4});
  assert.deepEqual(saved,{status:200,name:'海賊ミナ',avatarId:4});
  assert.equal((await me('/avatar-shop')).gold,0);
  assert.equal((await me('/profile',{name:'別人',starterAvatarId:5})).status,409);
  assert.equal((await me('/me')).user.name,'海賊ミナ');
  assert.equal((await peer('/me')).user.avatarId,null);
  const room=await me('/rooms',{seats:4,name:'',ratedCpu:true});
  assert.equal(room.members[0].name,'海賊ミナ');
  assert.equal(room.members[0].avatarId,4);
});

test('name-only and avatar-only setup keep the other field and roll back a failed bundle',async()=>{
  const db=database(), me=client(db,'name-first'), a=client(db,'atomic');
  assert.equal((await me('/profile',{name:'見習い'})).name,'見習い');
  assert.equal((await me('/profile',{starterAvatarId:0})).avatarId,0);
  assert.equal((await me('/me')).user.name,'見習い');
  await a('/me');
  db.failBatch(3);
  assert.equal((await a('/profile',{name:'船長',starterAvatarId:6})).status,503);
  const after=(await a('/me')).user;
  assert.equal(after.name,'旅人');
  assert.equal(after.avatarId,null);
  assert.equal((await a('/profile',{name:'船長',starterAvatarId:6})).name,'船長');
  const room=await me('/rooms',{seats:3,name:'既存'});
  const joined=await a('/rooms/'+room.code+'/join',{actionId:crypto.randomUUID()});
  assert.equal(joined.members[0].name,'船長');
});

for (const mode of ['beginner','standard','legacy']) test('online host chooses one shared deck, through refresh, next round and rematch: '+mode,async()=>{
  const db=database(),host=client(db,'host'),guest=client(db,'guest');
  const state=code=>JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  const save=room=>db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(room),room.code);
  const checkDeck=(code,rule)=>{
    const round=state(code).match.round;
    const all=new Map();
    JSON.parse(JSON.stringify(round),(_key,value)=>{if(value && typeof value.major==='boolean' && value.id)all.set(value.id,value);return value;});
    assert.equal(all.size,rule==='beginner'?56:78);
    assert.equal([...all.values()].filter(c=>c.major).length,rule==='beginner'?0:22);
  };
  const rule=mode==='legacy'?'standard':mode;
  try {
    const created=await host('/rooms',{seats:3,...(mode==='legacy'?{}:{deckRule:mode})});
    assert.equal(created.deckRule,rule);
    const path='/rooms/'+created.code;
    if (mode==='legacy') { const old=state(created.code);delete old.deckRule;save(old); }
    assert.equal((await guest(path+'/join',{actionId:crypto.randomUUID(),deckRule:rule==='beginner'?'standard':'beginner'})).status,400);
    const joined=await guest(path+'/join',{actionId:crypto.randomUUID()});
    assert.equal(joined.deckRule,rule);
    const waiting=await host(path);
    assert.equal(waiting.soloDeckRule,undefined);
    assert.equal((await host(path+'/start',{...envelope(waiting),fillCpu:true,deckRule:'standard'})).status,400);
    const started=await host(path+'/start',{...envelope(waiting),fillCpu:true});
    assert.equal(started.deckRule,rule);assert.equal((await guest(path)).deckRule,rule);checkDeck(created.code,rule);
    const nextRound=state(created.code); nextRound.match.round.phase='over';nextRound.match.over=false;save(nextRound);
    const next=await host(path+'/next',envelope(started));assert.equal(next.deckRule,rule);checkDeck(created.code,rule);
    const finished=await finishForRematch(db,next,host,3);
    await host(path+'/rematch',envelope(finished));
    const vote=await guest(path+'/rematch',envelope(await guest(path)));
    assert.ok(vote.rematch.nextCode);
    assert.equal((await host('/rooms/'+vote.rematch.nextCode)).deckRule,rule);
    checkDeck(vote.rematch.nextCode,rule);
  } finally {db.sql.close();}
});

test('invalid deck choices fail; only online PvP chooses, while a solo CPU table follows rating',async()=>{
  const db=database(),host=client(db,'host');
  try {
    for (const deckRule of [null,false,42,'no','',{}])
      assert.equal((await host('/rooms',{seats:3,deckRule})).status,400);
    assert.equal((await host('/rooms',{seats:3,ratedCpu:true,deckRule:'beginner'})).status,400);
    assert.equal(db.sql.prepare('SELECT count(*) AS n FROM rooms').get().n,0);
    for (const [rating,choice,actual] of [[1099,'full','beginner'],[1100,'full','limited'],[1199,'full','limited'],[1200,'full','standard']]){
      db.sql.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(rating,'host');
      const room=await host('/rooms',{seats:3,deckRule:choice}), path='/rooms/'+room.code;
      assert.equal(room.deckRule,'standard');assert.equal(room.soloDeckRule,actual);
      const playing=await host(path+'/start',{...envelope(room),fillCpu:true});
      assert.equal(playing.deckRule,actual);assert.equal(Boolean(playing.match.minorOnly),actual==='beginner');
      await host(path+'/leave',envelope(playing));
    }
  } finally {db.sql.close();}
});

test('online automatic deck follows the lowest human rating; full override ignores it', async () => {
  for (const [rating, choice, expected, majorNums] of [
    [1099,'auto','beginner',[]],
    [999,undefined,'standard',Array.from({length:22},(_,i)=>i)],
    [1100,'auto','limited',Array.from({length:14},(_,i)=>i+2)],
    [1199,'auto','limited',Array.from({length:14},(_,i)=>i+2)],
    [1200,'auto','standard',Array.from({length:22},(_,i)=>i)],
    [999,'full','standard',Array.from({length:22},(_,i)=>i)],
  ]) {
    const db=database(),host=client(db,'host'),guest=client(db,'guest');
    const room=await host('/rooms',{seats:3,...(choice?{deckRule:choice}:{})});
    await guest('/me');
    const set=(id,num)=>db.sql.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(num,id);
    set('host',1330);set('guest',rating);
    const path='/rooms/'+room.code;
    const joined=await guest(path+'/join',{actionId:crypto.randomUUID()});
    const live=await host(path+'/start',{...envelope(joined),fillCpu:true});
    assert.equal(live.deckRule,expected);
    assert.equal((await guest(path)).deckRule,expected);
    const full=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
    const majors=new Set(), minor=new Set();
    JSON.parse(JSON.stringify(full.match.round),(_key,v)=>{
      if(v?.major===true)majors.add(v.num);
      if(v?.major===false && v.suit && v.id)minor.add(v.id);
      return v;
    });
    assert.equal(minor.size,56);
    assert.deepEqual([...majors].sort((a,b)=>a-b),majorNums);
    set('guest',1400);
    assert.equal((await guest(path)).deckRule,expected);
    db.sql.close();
  }
});

function referralFixture() {
  const db=database();
  db.sql.exec(readFileSync(new URL('../drizzle/0028_friend_referrals.sql',import.meta.url),'utf8'));
  let now=Date.parse('2026-12-31T14:59:59Z');
  const options={referralMode:'on',referralNow:()=>now};
  const player=(id,extra={})=>client(db,id,{...options,...extra});
  const enter=async(id,code,extra={})=>{
    const headers={origin:'https://game.test','x-kt-referral':code};
    const resp=await handleApi(new Request('https://game.test/api/me',{headers}),db,{
      ...options,identity:{id,provider:'chatgpt'},...extra,
    });
    assert.equal(resp.status,200);
    return player(id,extra);
  };
  const receipt=id=>db.sql.prepare('SELECT * FROM referral_claims WHERE origin=?').get(id);
  const balance=id=>db.sql.prepare('SELECT gold FROM avatar_wallets WHERE user_id=?').get(id)?.gold??0;
  const final=async(p,room)=>{
    await forceDeterministicFinish(db,room,3,[900,1500,600]);
    const path='/rooms/'+room.code;
    const view=await p(path);
    const body={...envelope(view),action:{type:'play',kind:'normal',ids:['cup-9']}};
    return ()=>p(path+'/action',body);
  };
  const cpu=async(p,rated=true)=>{
    let room=await p('/rooms',{seats:3,...(rated?{ratedCpu:true}:{})});
    assert.equal(room.status,'waiting');
    room=await p('/rooms/'+room.code+'/start',{...envelope(room),fillCpu:true});
    assert.equal(room.status,'playing');
    return room;
  };
  return {db,player,enter,receipt,balance,final,cpu,options,setClock:v=>now=Date.parse(v)};
}

test('referrals: fresh profile only, first attribution, own link, origin, guest transfer and signed login',async()=>{
  const {db,player,enter,receipt,options}=referralFixture();
  const [a,b]=await Promise.all([player('a')('/referrals/code',{}),player('b')('/referrals/code',{})]);
  assert.match(a.code,/^[a-f0-9]{32}$/);assert.notEqual(a.code,b.code);
  assert.equal((await player('a')('/referrals/code',{})).code,a.code);
  assert.equal((await player('a')('/referrals/code',{},'https://other.test')).status,403);
  assert.equal((await player('visitor',{identity:{id:'visitor',provider:'guest'}})('/referrals/code',{})).status,403);
  await enter('a',a.code);assert.equal(receipt('a'),undefined);
  await player('returning')('/me');await enter('returning',a.code);assert.equal(receipt('returning'),undefined);
  await enter('invalid','0'.repeat(32));await enter('invalid',a.code);assert.equal(receipt('invalid'),undefined);
  await Promise.all([enter('new',a.code),enter('new',b.code)]);
  assert.equal(receipt('new').inviter,'a');
  const {createGuestSession,readGuestIdentity}=await import('../server/guest-session.mjs');
  const {handleGuestTransfer}=await import('../server/guest-transfer.mjs');
  db.sql.exec(readFileSync(new URL('../drizzle/0007_loose_yellow_claw.sql',import.meta.url),'utf8'));
  const base='https://game.test';
  async function fresh(code) {
    const req=new Request(base+'/api/guest-session',{method:'POST',headers:{origin:base,...(code?{'x-kt-referral':code}:{})}});
    const response=await createGuestSession(req,db,null,true);assert.equal(response.status,201);
    const cookie=response.headers.get('set-cookie').split(';')[0];
    const read=()=>readGuestIdentity(new Request(base,{headers:{cookie}}),db,{browserLinks:true});
    return {read,id:(await read()).id};
  }
  const transfer=(id,op,body={})=>handleGuestTransfer(new Request(base+'/api/guest-transfer/'+op,{
    method:'POST',headers:{origin:base},body:JSON.stringify(body)}),db,id);
  const guest=await fresh(b.code),dest=await fresh();
  const token=await (await transfer(await guest.read(),'issue')).json();
  assert.equal((await transfer(await dest.read(),'receive',{code:token.code})).status,200);
  assert.equal((await dest.read()).id,guest.id);
  await enter('new-signed',a.code,{readReferralGuest:dest.read});
  assert.equal(receipt(guest.id).player,'new-signed');assert.equal(receipt(guest.id).inviter,'b');
  await enter('second-login',a.code,{readReferralGuest:dest.read});assert.equal(receipt('second-login'),undefined);
  const self=await fresh(a.code);
  await enter('a',b.code,{readReferralGuest:self.read});assert.equal(receipt(self.id).closed,1);
  const old=await fresh(b.code);
  await enter('returning',a.code,{readReferralGuest:old.read});assert.equal(receipt(old.id).closed,1);
  const idle=await fresh(a.code);
  await enter('fresh-while-draining',b.code,{...options,referralMode:'drain',readReferralGuest:idle.read});
  assert.equal(receipt(idle.id).player,'fresh-while-draining');
  await enter('drain-late',b.code,{referralMode:'drain'});assert.equal(receipt('drain-late'),undefined);
  assert.equal((await player('a',{referralMode:'drain'})('/referrals/code',{})).status,403);
  db.sql.close();
});

test('referrals: concurrent rated CPU results, losses, JST cap and rollover, retry, unchanged chip rewards',async()=>{
  const {db,player,enter,receipt,balance,final,cpu,setClock}=referralFixture();
  const inviter='captain', {code}=await player(inviter)('/referrals/code',{});
  db.sql.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES(?,?)').run(inviter,57);
  const runs=[];
  for(let i=0;i<7;i++){
    const id='sailor-'+i,p=await enter(id,code),room=await cpu(p);
    runs.push({id,p,room,finish:await final(p,room)});
  }
  // Abort after the joint referral wallet UPSERT, before its receipt is sealed.
  db.sql.exec(`CREATE TRIGGER fail_referral_test BEFORE UPDATE OF credited ON referral_claims
    WHEN NEW.credited=1 BEGIN SELECT RAISE(ABORT,'injected fault'); END`);
  assert.equal((await runs[0].finish()).status,503);
  assert.equal(balance(inviter),57);assert.equal(balance(runs[0].id),0);
  assert.equal(receipt(runs[0].id).mutation,null);
  assert.equal((await runs[0].p('/rooms/'+runs[0].room.code)).status,'playing');
  db.sql.exec('DROP TRIGGER fail_referral_test');
  const status=()=>player(inviter)('/referrals/code',{});
  assert.equal((await status()).remaining,5);
  const outcomes=await Promise.all(runs.slice(0,6).map(r=>r.finish()));
  assert.ok(outcomes.every(r=>r.status==='finished'));
  assert.equal(balance(inviter),557);
  assert.deepEqual(runs.slice(0,6).map(r=>receipt(r.id).inviter_points).sort(),[0,100,100,100,100,100]);
  for(const r of runs.slice(0,6)){
    assert.equal(receipt(r.id).month,'2026-12');assert.equal(receipt(r.id).credited,1);
    const chip=db.sql.prepare('SELECT gold FROM avatar_chip_rewards WHERE user_id=? AND code=?').get(r.id,r.room.code);
    assert.equal(balance(r.id),chip.gold+100);assert.equal((await r.finish()).status,'finished');
  }
  assert.equal(balance(inviter),557);
  assert.equal((await status()).remaining,0);
  setClock('2026-12-31T15:00:00Z');
  assert.equal((await status()).remaining,5);
  assert.equal((await runs[6].finish()).status,'finished');
  assert.equal(receipt(runs[6].id).month,'2027-01');assert.equal(balance(inviter),657);
  const again=await cpu(runs[6].p);
  assert.equal((await (await final(runs[6].p,again))()).status,'finished');
  assert.equal(receipt(runs[6].id).match_code,runs[6].room.code);assert.equal(balance(inviter),657);
  db.sql.close();
});

test('referrals: forfeits and ordinary solo fill do not consume first completion; drain settles admitted seats',async()=>{
  const {db,player,enter,receipt,balance,cpu,final}=referralFixture();
  const {code}=await player('i')('/referrals/code',{}),p=await enter('invitee',code);
  let room=await cpu(p);const path='/rooms/'+room.code;
  assert.equal((await p(path+'/leave',envelope(room))).left,true);
  assert.equal(receipt('invitee').credited,0);
  room=await cpu(p,false);assert.equal((await (await final(p,room))()).status,'finished');
  assert.equal(receipt('invitee').credited,0);assert.equal(balance('i'),0);
  const draining=player('invitee',{referralMode:'drain'});
  room=await cpu(draining);assert.equal((await (await final(draining,room))()).status,'finished');
  assert.equal(receipt('invitee').credited,1);assert.equal(balance('i'),100);
  db.sql.close();
});

test('referrals: two distinct manual online seats, timeout handoff, actual result and reconnect',async()=>{
  for(const away of [false,true]){
    const {db,player,enter,receipt,balance,final}=referralFixture();
    const {code}=await player('inviter')('/referrals/code',{});
    const host=await enter('host',code),guest=await enter('guest',code);
    let room=await host('/rooms',{seats:3});
    const path='/rooms/'+room.code;
    await guest(path+'/join',{actionId:crypto.randomUUID()});
    room=await host(path);room=await host(path+'/start',{...envelope(room),fillCpu:true});
    const {buildDeck}=await import('../public/js/kingdomTable/rules.js');
    const card=id=>buildDeck().find(c=>c.id===id);
    const edit=fn=>{
      const saved=JSON.parse(db.sql.prepare('SELECT state FROM rooms WHERE code=?').get(room.code).state);
      fn(saved);db.sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(saved),room.code);
    };
    function playable(r) {
      Object.assign(r.match.round,{turn:1,last:1,phase:'play',openingWin:null,back:false,lock:null,
        cut:false,passed:[],field:{kind:null,count:0,role:null,plays:[]},events:[]});
      r.match.round.players[1].hand=[card('cup-4'),card('cup-6'),card('cup-7')];
      r.turnAt=Date.now();
    }
    edit(playable);
    let view=await guest(path);
    view=await guest(path+'/action',{...envelope(view),action:{type:'play',kind:'normal',ids:['cup-4']}});
    assert.equal(view.status,'playing');
    if(away){
      edit(r=>{playable(r);r.turnAt=Date.now()-90000;});
      assert.equal((await host(path+'/tick',envelope(await host(path)))).status,'playing');
    }
    const finish=await final(host,room);
    assert.equal((await finish()).status,'finished');
    assert.equal((await guest(path)).status,'finished');
    assert.equal(receipt('host').credited,1);assert.equal(receipt('guest').credited,away?0:1);
    assert.equal(balance('inviter'),away?100:200);
    assert.equal((await finish()).status,'finished');
    assert.equal(balance('inviter'),away?100:200);
    db.sql.close();
  }
});

test('referrals: guest login during an active match carries that match only; balances remain separate',async()=>{
  const {db,player,enter,receipt,balance,final,cpu}=referralFixture();
  const {code}=await player('sponsor')('/referrals/code',{});
  await enter('guest-key',code);
  const guest=player('guest-key',{identity:{id:'guest-key',provider:'guest'}});
  const room=await cpu(guest);
  await enter('signed-footprint',code,{readReferralGuest:()=>({id:'guest-key',provider:'guest'})});
  assert.equal(receipt('guest-key').carry_match,room.code);
  const finish=await final(guest,room);assert.equal((await finish()).status,'finished');
  assert.equal(receipt('guest-key').match_code,room.code);
  assert.equal(balance('signed-footprint'),100);assert.equal(balance('sponsor'),100);
  const chip=db.sql.prepare('SELECT gold FROM avatar_chip_rewards WHERE code=? AND user_id=?').get(room.code,'guest-key');
  assert.equal(balance('guest-key'),chip.gold);
  await enter('other-guest',code);
  await enter('other-signed',code,{readReferralGuest:()=>({id:'other-guest',provider:'guest'})});
  const old=player('other-guest',{identity:{id:'other-guest',provider:'guest'}});
  const later=await cpu(old);assert.equal((await (await final(old,later))()).status,'finished');
  assert.equal(receipt('other-guest').credited,0);assert.equal(balance('other-signed'),0);
  db.sql.close();
});

test('referrals: composer checks current recipient terms and guest, drain or lost quota data falls back to URL only',async()=>{
  const {db,player,options}=referralFixture();
  const base='https://game.test', canonical='https://tarot-kingdom-online.bar-troy2011.chatgpt.site/tarot-kingdom-table?openExternalBrowser=1';
  async function draft(id,lang='ja',mode='on'){
    const response=await handleApi(new Request(base+'/api/referrals/share?lang='+lang),db,
      {...options,referralMode:mode,identity:id ? {id,provider:'chatgpt'} : null});
    assert.equal(response.status,302);assert.match(response.headers.get('cache-control'),/no-store/);
    return new URL(response.headers.get('location')).searchParams.get('text');
  }
  const send=player('host');assert.equal(await draft('host'),canonical);
  const status=await send('/referrals/code',{}),url=canonical+'&ref='+status.code;
  assert.deepEqual([status.points,status.remaining,status.limit],[100,5,5]);
  assert.equal((await draft('host')).split('\n').at(-1),url);
  assert.match(await draft('host'),/ふたりに100P/);
  assert.equal((await send('/referrals/code')).remaining,5);
  const prior=db.sql.prepare(`INSERT INTO referral_claims(origin,player,inviter,month,inviter_points,player_points,credited,mutation)
    VALUES(?,?,'host','2026-12',?,?,1,?)`);
  for(let i=0;i<5;i++)prior.run('past-'+i,'past-'+i,i===0?20:100,i===0?20:100,'receipt-'+i);
  assert.equal((await send('/referrals/code')).remaining,0);
  const full=await draft('host');assert(!full.includes('ふたりに'));assert(full.includes('あなたに100P')&&full.endsWith(url));
  assert.match(await draft('host','en'),/to earn 100P/);
  assert.equal(await draft(null),canonical);assert.equal(await draft('host','ja','drain'),canonical);
  db.sql.exec('DROP TABLE referral_claims');
  assert.equal(await draft('host'),canonical);
  db.sql.close();
});

test('guest invitations share one ordinary room with existing accounts, private aliases and no profile overwrite',async()=>{
  const db=database(), host=client(db,'host');
  const newGuest=id=>client(db,id,{identity:{id,provider:'guest'},guestAvailable:true});
  const create=await host('/rooms',{seats:4,inviteRoom:true});
  assert.equal(create.inviteRoom,true);const path='/rooms/'+create.code;
  const ready=async id=>{await client(db,id)('/me'); return newGuest(id);};
  const [a,b,c]=await Promise.all(['a','b','c'].map(ready));
  for(const [idx,p] of [a,b,c].entries()){
    const joined=await p(path+'/join',{invitation:true,actionId:crypto.randomUUID()});
    assert.equal(joined.members[0].guestNumber,idx+1);assert.equal(joined.members[0].name,'ゲスト'+(idx+1));
  }
  const full=await client(db,'another')(path+'/join',{invitation:true,actionId:crypto.randomUUID()});assert.equal(full.status,409);
  assert.equal((await b(path+'/leave',envelope(await b(path)))).left,true);
  const signed=client(db,'existing');await signed('/profile',{name:'灯台船長'});await signed('/avatar-shop',{action:'starter',avatarId:2});
  const joined=await signed(path+'/join',{invitation:true,name:'request name',actionId:crypto.randomUUID()});
  assert.equal(joined.members[0].name,'灯台船長');assert.equal(joined.members[0].avatarId,2);assert.equal(joined.members[0].guestNumber,undefined);
  assert.equal((await a('/me')).user.name,'旅人');
  assert.equal((await c(path+'/join',{invitation:true,actionId:crypto.randomUUID()})).members[0].guestNumber,3);
  const closed=await host(path+'/leave',envelope(await host(path)));assert.equal(closed.left,true);
  assert.equal((await b(path+'/join',{invitation:true,actionId:crypto.randomUUID()})).status,409);
  const std=await client(db,'ordinary')('/rooms',{seats:3});assert.equal(std.inviteRoom,undefined);
  const human=await ready('ordinary-guest');
  const direct=await human('/rooms/'+std.code+'/join',{actionId:crypto.randomUUID(),name:'別名'});
  assert.equal(direct.members[0].guestNumber,undefined);assert.equal(direct.members[0].name,'別名');
  db.sql.close();
});
