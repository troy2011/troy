// The room result, referral receipt and both wallet credits share one D1 batch.
const POINTS = 100;
const MONTHLY_LIMIT = 5;
const GAME_URL = 'https://tarot-kingdom-online.bar-troy2011.chatgpt.site/tarot-kingdom-table?openExternalBrowser=1';
const jstMonth = now => new Date(now + 9*3600_000).toISOString().slice(0,7);
const VALID_CODE = /^[0-9a-f]{32}$/;
export const signedPlayer = identity => ['line','chatgpt'].includes(identity?.provider);

export function incomingReferral(request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return null;
  const explicit = request.headers.get('x-kt-referral');
  if (VALID_CODE.test(explicit ?? '')) return explicit;
  // Another same-origin profile request can precede the home module's /me.
  try {
    const page = new URL(request.headers.get('referer'));
    if (page.origin !== url.origin || !/^\/tarot-kingdom-table(?:\.html)?\/?$/.test(page.pathname)) return null;
    const code = page.searchParams.get('ref');
    return VALID_CODE.test(code ?? '') ? code : null;
  } catch { return null; }
}

export async function shareCode(db, inviter, now, issue = true) {
  const lookup = async () => {
    const row = await db.prepare(`SELECT code, (SELECT COUNT(*) FROM referral_claims
      WHERE inviter=c.inviter AND month=? AND inviter_points>0) AS used
      FROM referral_codes AS c WHERE c.inviter=?`).bind(jstMonth(now),inviter).first();
    return row && {code:row.code,remaining:Math.max(0,MONTHLY_LIMIT-row.used),limit:MONTHLY_LIMIT,points:POINTS};
  };
  const existing = await lookup();
  if (existing || !issue) return existing;
  for (let attempt=0; attempt<3; attempt++) {
    const code = crypto.randomUUID().replaceAll('-','');
    await db.prepare('INSERT INTO referral_codes(inviter,code) VALUES(?,?) ON CONFLICT DO NOTHING').bind(inviter,code).run();
    const row = await lookup();
    if (row) return row;
  }
  throw new Error('Could not allocate a referral code');
}

// A new tab checks the live quota before redirecting to LINE's composer.
// A database or authentication failure still leaves a normal URL to share.
export async function lineShareResponse(db, inviter, now, english) {
  const game = new URL(GAME_URL);
  let text = game.href;
  if (inviter) {
    let status;
    try { status = await shareCode(db,inviter,now,false); } catch { /* ordinary share */ }
    if (status) {
      game.searchParams.set('ref',status.code);
      const intro = english ? 'Play Tarot Kingdom with me!' : 'タロットキングダムで遊ぼう！';
      const condition = english ? 'New here? Finish your first rated CPU or online PvP match' : '新しく始めて、レートCPU戦かオンライン対人戦を初めて遊びきると、';
      const reward = status.remaining > 0
        ? (english ? ` and we each get ${POINTS}P. I can earn it for up to ${MONTHLY_LIMIT} friends per month.` : `ふたりに${POINTS}P。紹介する側は月${MONTHLY_LIMIT}人まで。`)
        : (english ? ` to earn ${POINTS}P.` : `あなたに${POINTS}P。`);
      text = intro + ' ' + condition + reward + '\n' + game.href;
    }
  }
  const destination = 'https://line.me/R/share?text=' + encodeURIComponent(text);
  return new Response(null,{status:302,headers:{Location:destination,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}

// Decide admission before inserting the profile, inside one transaction.
// A previous profile (even with zero games) cannot enroll later.
export async function provisionReferralProfile(db, player, insertProfile, code, guest=null) {
  if (!guest && !code) return insertProfile.run();
  const statements = [];
  if (guest) {
    statements.push(db.prepare(`UPDATE referral_claims SET closed=1
      WHERE origin=? AND player=origin AND closed=0 AND mutation IS NULL
        AND (inviter=? OR EXISTS(SELECT 1 FROM profiles WHERE user_id=?))`).bind(guest,player,player));
    statements.push(db.prepare(`UPDATE referral_claims SET player=?, carry_match=(SELECT code FROM active_players WHERE user_id=?)
      WHERE origin=? AND player=origin AND closed=0 AND mutation IS NULL AND inviter<>?
        AND NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=?)`).bind(player,guest,guest,player,player));
  } else {
    statements.push(db.prepare(`INSERT INTO referral_claims(origin,player,inviter)
      SELECT ?,?,inviter FROM referral_codes WHERE code=? AND inviter<>?
        AND NOT EXISTS (SELECT 1 FROM profiles WHERE user_id=?) ON CONFLICT DO NOTHING`)
      .bind(player,player,code,player,player));
  }
  await db.batch([...statements,insertProfile]);
}

export function recordReferralTurn(room, seat, manual) {
  if (room.raid || !room.members[seat]?.id || room.members.filter(m=>m.id).length<2) return;
  // Only real accepted choices establish human opposition. Someone who
  // returns after a timeout can finish the match normally.
  if (manual) (room.referralParticipation ??= {})[seat] = true;
  else if (room.referralParticipation?.[seat]) room.referralParticipation[seat] = false;
}

export function appendReferralRewards(statements, db, room, mutation, now) {
  if (!room.match?.over || room.forfeited || room.raid) return;
  const humans = room.members.filter(m=>m.id);
  const online = humans.length >= 2 && Object.keys(room.referralParticipation ?? {}).length >= 2;
  if (!(room.ratedCpuEntry && humans.length === 1) && !online) return;
  const month = jstMonth(now);
  for (const [seat,member] of room.members.entries()) {
    if (!member.id || (online && !room.referralParticipation[seat])) continue;
    statements.push(db.prepare(`UPDATE referral_claims AS claim
      SET match_code=?, mutation=?, month=?, player_points=?, inviter_points=CASE WHEN
      (SELECT COUNT(*) FROM referral_claims AS prior WHERE prior.inviter=claim.inviter
       AND prior.month=? AND prior.inviter_points>0) < ? THEN ? ELSE 0 END
      WHERE (player=? OR (origin=? AND carry_match=?)) AND closed=0 AND mutation IS NULL
        AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND mutation=?)`)
      .bind(room.code,mutation,month,POINTS,month,MONTHLY_LIMIT,POINTS,member.id,member.id,room.code,room.code,mutation));
  }
  const pending = ' FROM referral_claims WHERE match_code=? AND mutation=? AND credited=0';
  statements.push(db.prepare(`INSERT INTO avatar_wallets(user_id,gold)
    SELECT player,player_points${pending}
    UNION ALL SELECT inviter,inviter_points${pending} AND inviter_points>0
    ON CONFLICT(user_id) DO UPDATE SET gold=avatar_wallets.gold+excluded.gold`)
    .bind(room.code,mutation,room.code,mutation));
  statements.push(db.prepare('UPDATE referral_claims SET credited=1 WHERE match_code=? AND mutation=? AND credited=0')
    .bind(room.code,mutation));
}
