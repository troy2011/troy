const lineKey = /^troy:line:[A-Za-z0-9_-]{43}$/;
const guestKey = /^tarot:guest:[a-f0-9]{64}$/;
const minute = 60_000;
const encoder = new TextEncoder();
const reply = (body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail = (error,status=409)=>reply({error},status);
const linkFor = (db,id)=>db.prepare('SELECT guest_id FROM line_browser_links WHERE line_id=?').bind(id).first();
const currentMatch = (db,line,guest)=>db.prepare('SELECT 1 FROM active_players WHERE user_id IN (?,?) LIMIT 1').bind(line,guest).first();
const validLine = identity=>identity?.provider==='line'&&lineKey.test(identity.id);
const originalBrowser = identity=>identity?.provider==='guest'&&identity.id===identity.sessionId&&guestKey.test(identity.id);

// Starter rows alone do not need an overwrite confirmation. Real progress does.
const noLineData = `
  NOT EXISTS (SELECT 1 FROM profiles WHERE user_id=?1 AND (name<>'旅人' OR rating<>1000 OR games<>0))
  AND NOT EXISTS (SELECT 1 FROM avatar_wallets WHERE user_id=?1 AND (gold<>0 OR starter_avatar_id IS NOT NULL OR equipped_avatar_id IS NOT NULL))
  AND NOT EXISTS (SELECT 1 FROM ship_ownership WHERE user_id=?1 AND NOT (ship_id='ranger' AND mutation='starter-ranger-legacy-v1' AND applied=1))
  AND NOT EXISTS (SELECT 1 FROM referral_claims WHERE origin=?1 OR player=?1 OR inviter=?1)
  AND NOT EXISTS (SELECT 1 FROM referral_codes WHERE inviter=?1)
  ${['rating_results','avatar_ownership','avatar_match_rewards','avatar_chip_rewards','ship_loadouts',
     'card_back_ownership','card_back_loadouts','flag_loadouts','played_roles','kraken_encounters',
     'crimson_kraken_encounters','christmas_daily_bonuses','christmas_daily_encounters','christmas_leaderboard_peaks',
     'kraken_raid_runs','kraken_raid_top_finishes','kraken_raid_victory_claims']
    .map(table=>`AND NOT EXISTS (SELECT 1 FROM ${table} WHERE user_id=?1)`).join(' ')}
`;
const lineUnused = (db,id)=>db.prepare('SELECT 1 WHERE '+noLineData).bind(id).first();
const lineSummary = `json_array(
  COALESCE((SELECT name FROM profiles WHERE user_id=?1),'旅人'),
  COALESCE((SELECT rating FROM profiles WHERE user_id=?1),1000),
  COALESCE((SELECT games FROM profiles WHERE user_id=?1),0),
  COALESCE((SELECT gold FROM avatar_wallets WHERE user_id=?1),0)
)`;
async function confirmation(lineId,guestId,slot,summary){
  const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(['kt-line-browser-transfer-v2',lineId,guestId,slot,summary])));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function resolveLineBrowserProfile(db,identity){
  if(!validLine(identity))return identity;
  const row=await linkFor(db,identity.id);
  return row ? {id:row.guest_id,provider:'line',linkedBrowser:true} : identity;
}

export async function handleLineBrowserTransfer(request,db,line,browser,now=Date.now()){
  const url=new URL(request.url), submit=request.method==='POST';
  if(!submit&&request.method!=='GET')return fail('method',405);
  if(submit&&request.headers.get('origin')!==url.origin)return fail('origin',403);
  if(!validLine(line))return fail('line_required',403);
  const id=line.id, linked=await linkFor(db,id);
  if(linked){
    if(!submit||originalBrowser(browser)&&browser.id===linked.guest_id)return reply({linked:true});
    return fail('line_has_data');
  }
  if(!browser)return fail('browser_required');
  if(!originalBrowser(browser))return fail('original_browser_required');
  const guest=browser.id, slot=Math.floor(now/minute);
  const state=async()=>{
    if(await currentMatch(db,id,guest))return 'active_match';
    if(await db.prepare('SELECT 1 FROM line_browser_links WHERE guest_id=?').bind(guest).first())return 'browser_already_linked';
    return null;
  };
  const blocker=await state();
  if(blocker)return fail(blocker);
  const summary=(await lineUnused(db,id)) ? null
    : (await db.prepare(`SELECT ${lineSummary} AS data`).bind(id).first()).data;
  if(!submit){
    const profile=await db.prepare('SELECT name,rating,games FROM profiles WHERE user_id=?').bind(guest).first();
    if(!profile)return fail('browser_required');
    const replaced=summary===null?null:JSON.parse(summary);
    return reply({profile,confirmation:await confirmation(id,guest,slot,summary),
      ...(replaced?{replace:{name:replaced[0],rating:replaced[1],games:replaced[2],points:replaced[3]}}:{})});
  }
  const wantsOverwrite=request.headers.get('X-KT-Link-Intent')==='overwrite';
  if(wantsOverwrite!==(summary!==null))return fail('confirm_again',400);
  const proof=request.headers.get('X-KT-Link-Confirmation');
  if(!/^[a-f0-9]{64}$/.test(proof??'')||
    (proof!==await confirmation(id,guest,slot,summary)&&proof!==await confirmation(id,guest,slot-1,summary)))return fail('confirm_again',400);

  // Switch the LINE account's active profile; keep past records intact without merging.
  const changed=await db.prepare(`INSERT INTO line_browser_links(line_id,guest_id,linked_at)
    SELECT ?1,?2,?3 WHERE EXISTS (SELECT 1 FROM profiles WHERE user_id=?2)
      AND NOT EXISTS (SELECT 1 FROM active_players WHERE user_id IN (?1,?2))
      AND (CASE WHEN (${noLineData}) THEN ?4 IS NULL
                ELSE ?4 IS NOT NULL AND ${lineSummary} = ?4 END)
    ON CONFLICT DO NOTHING`).bind(id,guest,now,summary).run();
  if(changed.meta.changes===1||(await linkFor(db,id))?.guest_id===guest)return reply({linked:true});
  return fail(await state()??'confirm_again');
}
