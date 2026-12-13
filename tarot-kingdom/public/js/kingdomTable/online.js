import {setSantaPlayedDay} from './tavernSantaHat.js?v=2';
import {installHomeNews, setHomeRaidNewsReady} from './homeNews.js?v=3-lessons';
import {installLineBrowserTransfer} from './lineBrowserTransfer.js?v=2';
import {guestName,guestSeatArt,roomInviteUrl,roomLineUrl,drawRoomQr} from './roomInvite.js?v=1';
import {raidCampaignTitle,raidCampaignStory} from './raidCampaignCopy.js?v=harbor-recovery';
import {anchorRaidClock,raidClockDisplay} from './raidClockView.js?v=voyage-three-1';
import {tabletopRelease} from './tableRelease.js?v=1';
import {installCaptainProfile} from './captainProfile.js?v=2-profile-entry';
import {primeEquippedShip,shipStock} from './roleShip.js?v=role-ship-v14-human-crew-almendra-top-title-v1-hull-range-v4-muzzles-v1-nameless-v1-canvas-v5-fleet-fresh-v2-ranger-weathered-v1-one-line-title-v1-ranger-flush-gap-v2-mast-flag-v1-ocean-fullwidth-v1-role-voyages-v2-hull-clearance-v1-ship-pass-gate-v1-fleet-foley-v1-final-dock-v1-christening-grog-v1-pirate-code-v1-clear-salvo-v1-mighty-clear-v1-role-names-v1-bundle-v160-play-v1-christmas-prizes-v1-santa-painted-art-v1-raid-lane-v1-english-audit-v1';
import { translateTable as tr, translateTableTemplate as trf, activeTableLanguage, displayPlayerName } from './tableLocale.js?v=english-audit-v1';
import { tutorialIndex } from './tutorialMode.js?v=173-death-1';
// All game mutations go to the server. This module only transports actions and displays room membership.
import { options } from './rules.js?v=180-fool-after-number';
import { createRaidTurnHaptic, pulseRaidTurn } from './raidTurnHaptic.js?v=1';
import { activeAvatarId, setAvatarShopUser, waitForInitialAvatarChooser, clearHomeShopBalance } from './avatarShop.js?v=avatar-chip-rewards-v1-full-locale-v1-ship-stock-guest-v1-christening-grog-v1-whole-hand-grips-v2-pirate-code-v1-mighty-clear-v1-role-names-v1-bundle-v160-home-wallet-short-copy-english-audit-v1';
import { getAvatar, avatarImage } from './avatarArt.js?v=whole-hand-grips-v2';
export const kind = 'sites';
export const online = { view: null, busy: false, paused: false, cardLessonPaused: false, onView: () => {}, onExit: () => {} };
const $ = id => document.getElementById(id);
let pollTimer, user, activeRoom, pendingProfile;
let creating = false;
let resuming = false;
let homeResumeRoom = null;
let savedRoomKind = null;
let polling = false;
let cpuPresentation = null;
let deferredCpuView = null;
let followingRematch = null;
const raidCopy=(ja,en)=>activeTableLanguage()==='en'?en:ja;
let raidState=null,raidListLoading=false,raidClock,raidHudContext=null,raidHudAt=0,raidHudShipId=null,raidHudPending=null,raidHudDamage=0,raidHudCode=null,raidHudTicket=0;
let raidEntranceState=null,raidEntranceLoading=false,raidFeatureEnabled=false,raidEntranceRead;
let claimingRaidVictory=false, raidClaimEpoch=0;
const IDLE_POLL_MS = 1000;
const MIN_POLL_MS = 50;
const ROOM_CODE = /^(?:[0-9]{6}|[A-HJ-NP-Z2-9]{6})$/;
const isCpuMatch = view => !!view?.match && view.members?.length > 1 && view.members.slice(1).every(member => member.cpu);
const roomLabel = view => view.raid ? raidCopy('クラーケンレイド','Kraken Raid') : isCpuMatch(view) ? tr('CPUレート戦') : trf`部屋 ${view.code}`;
const exitMessage = rating => rating
  ? trf`CPU戦を途中終了しました。レート ${rating.previous} → ${rating.rating}（${rating.change > 0 ? '+' : ''}${rating.change}）。友人の部屋を作るか、参加できます。`
  : tr('部屋を退出しました。友人の部屋を作るか、参加できます。');
// Each viewer occupies seat zero. The gauge tracks the server deadline;
// its compositor animation is presentation only, not a second game clock.
let gaugeAnimation, gaugeDeadline;
const gauge = $('ktOwnTurnGauge');
const gaugeFill = gauge.querySelector('.kt-own-turn-fill');
function syncTurnGauge(view = online.view) {
  const round = view?.match?.round;
  const duration = view?.turnDurationMs;
  const remaining = Number.isFinite(view?.deadline) ? view.deadline - Date.now() : null;
  const active = !view?.raid && view?.status === 'playing' && round?.turn === 0 &&
    round.phase !== 'over' && round.phase !== 'deathSwap' &&
    Number.isFinite(duration) && duration > 0 && Number.isFinite(remaining) && remaining > 0;
  gauge.hidden = !active;
  if (!active) {
    gaugeAnimation?.cancel();
    gaugeAnimation = gaugeDeadline = undefined;
    return;
  }
  const elapsed = Math.max(0, duration - remaining);
  if (gaugeDeadline !== view.deadline || gaugeAnimation?.effect.getTiming().duration !== duration) {
    gaugeAnimation?.cancel();
    gaugeAnimation = gaugeFill.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
      { duration, fill: 'forwards', easing: 'linear' });
    gaugeDeadline = view.deadline;
    gaugeAnimation.currentTime = elapsed;
  } else if (Math.abs(gaugeAnimation.currentTime - elapsed) > 250) {
    gaugeAnimation.currentTime = elapsed;
  }
}
const observeRaidTurn = createRaidTurnHaptic();
let baselineAfterBackground = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) baselineAfterBackground = true;
  else syncTurnGauge();
});
function syncRaidTurn(view, silent = false) {
  const visible = document.visibilityState === 'visible';
  const entered = observeRaidTurn(view, silent || !visible || baselineAfterBackground);
  if (visible) baselineAfterBackground = false;
  if (!entered) return;
  const pulse = () => {
    if (online.view === view && !baselineAfterBackground && !online.paused && !online.cardLessonPaused &&
        !$('ktTable').inert && !$('ktActions').inert) pulseRaidTurn(navigator, document.visibilityState);
  };
  if ($('ktActions').inert && cpuPresentation) cpuPresentation.then(pulse);
  else pulse();
}
const updatePlayStatus = (view,text='') => {
  const banner=$('ktOnlinePlayStatus'), warning=view?.match && view.status==='playing' ? text : '';
  banner.hidden=!warning;
  if(banner.textContent!==warning)banner.title=banner.textContent=warning;
};
const status = (text,showInTable=false) => {
  $('ktOnlineStatus').textContent = text;
  if(showInTable)updatePlayStatus(online.view,text);
};
const shareLink = document.querySelector('.kt-home-line-share');
const plainShare = shareLink?.href;
let inboundReferral = new URL(location.href).searchParams.get('ref');
if (!/^[a-f0-9]{32}$/.test(inboundReferral ?? '')) inboundReferral = null;
async function request(path, body) {
  const headers = body ? { 'Content-Type': 'application/json' } : {};
  if (inboundReferral && (path === '/api/me' || path === '/api/guest-session')) headers['X-KT-Referral'] = inboundReferral;
  const response = await fetch(path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { cache: 'no-store', headers });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || tr('接続を確認してください。')), {status:response.status});
  return result;
}
const hasCpuTurn = view => view?.status === 'playing' && view.match?.round.phase !== 'over' && view.members[view.match?.round.turn]?.cpu;
const includesNewCpuPlay = (before, next) => before?.match && next.match?.round.events
  .slice(before.match.round.events.length).some(event => event.type === 'play' && next.members[event.by]?.cpu);

export function waitForCpuPresentation(wait) {
  cpuPresentation = wait;
  wait.then(() => {
    if (cpuPresentation !== wait) return;
    cpuPresentation = null;
    const next = deferredCpuView;
    deferredCpuView = null;
    if (next) show(next);
    schedulePoll();
  });
}

function deckRuleLabel(apprentice) {
  return activeTableLanguage() === 'en' ? (apprentice ? 'Apprentice' : 'Standard') : (apprentice ? '見習い' : '通常');
}
async function showRoomInvite() {
  const view=online.view;
  if (!view || view.status!=='waiting' || view.raid) return;
  const dialog=$('ktRoomQr'), canvas=$('ktRoomQrImage'), en=activeTableLanguage()==='en';
  const invite=roomInviteUrl(location.origin,view.code), friends=view.seats-1;
  $('ktRoomQrCaption').textContent=en ? `Up to ${friends} people can join without signing up.` : `登録なしで、${friends}人まで参加できます。`;
  $('ktRoomQrClose').setAttribute('aria-label',en?'Close':'閉じる');
  $('ktRoomLine').href=roomLineUrl(invite,en);
  canvas.hidden=true;
  if (!dialog.open) dialog.showModal();
  try {
    await drawRoomQr(canvas,invite);
    if (online.view?.code===view.code && dialog.open) canvas.hidden=false;
  } catch {
    $('ktRoomQrCaption').textContent=en?'Use LINE or copy the room link.':'LINEまたは招待URLのコピーで誘えます。';
  }
}

// Each short quantity can move to a new line as a unit. Never parse player text as HTML.
function raidQuantity(text) {
  const part = document.createElement('span');
  part.className = 'kt-raid-quantity';
  part.textContent = text;
  return part;
}

function showRoomRules(view) {
  // Friend rooms show the host's choice. A human-only room with CPU fill
  // becomes a rated CPU match rather than overriding rating restrictions.
  $('ktLobby').toggleAttribute('data-raid-lobby',Boolean(view.raid));
  $('ktFillCpuChoice').hidden=!!view.raid;
  $('ktRoomQrOpen').hidden=!!view.raid || view.status!=='waiting';
  if ($('ktRoomQr').open && (view.raid || view.status!=='waiting')) $('ktRoomQr').close();
  $('ktWaitingTitle').textContent=view.raid?raidCopy('クラーケンレイド · 出航待ち','Kraken Raid · Crew Lobby'):tr('待機部屋');
  $('ktRoomStart').textContent=view.raid?raidCopy('出航する','Set sail'):tr('対戦を開始');
  const humans=view.members.filter(m=>!m.cpu).length;
  $('ktRoomStart').disabled=!!view.raid&&(humans<2||Date.now()>=view.raid.closesAt);
  if(view.raid){
    $('ktRoomRulesSummary').textContent=raidCopy('2〜4人で出航できます。2人のときは腕が加わります。','Set sail with 2–4 players. Kraken arms join a two-player crew.');
    return;
  }
  const apprentice = view.soloDeckRule && $('ktFillCpu').checked
    ? view.soloDeckRule !== 'standard'
    : view.deckPreference === 'apprentice';
  $('ktRoomRulesSummary').textContent = deckRuleLabel(apprentice);
}

function show(view, replace = false) {
  if (!replace && (!online.view || view.code !== online.view.code || view.revision < online.view.revision)) return;
  if (replace) { cpuPresentation = null; deferredCpuView = null; }
  // A second tab can advance the server before this client has swept its old cards.
  if (cpuPresentation && (hasCpuTurn(online.view) || includesNewCpuPlay(online.view, view)) && view.status !== 'cancelled' && view.revision > online.view.revision) {
    if (!deferredCpuView || view.revision >= deferredCpuView.revision) deferredCpuView = view;
    return;
  }
  online.view = view;
  syncResumeButtons();
  $('ktStart').disabled = true;
  $('ktRatedCpu').setAttribute('aria-disabled', 'true');
  $('ktLobby').hidden = view.status !== 'waiting';
  $('ktLobby').toggleAttribute('data-port-tavern',!view.raid && view.status==='waiting');
  $('ktApp').classList.toggle('kt-captains-hall',Boolean(view.match && !view.raid && view.members.filter(m=>!m.cpu).length>=2));
  $('ktRoomCode').textContent = view.code;
  showRoomRules(view);
  const capacity = $('ktRoomCapacity');
  const count = view.raid?raidCopy(`参加 ${view.members.length}/4人`,`Crew ${view.members.length}/4`):trf`${view.seats}人部屋 · 参加 ${view.members.length}/${view.seats}人`;
  if (capacity.textContent !== count) capacity.textContent = count;
  $('ktRoomMembers').replaceChildren(...Array.from({ length: view.seats }, (_, i) => {
    const member = view.members[i];
    const li = document.createElement('li');
    li.className = member ? 'nv-seat-occupied' : 'nv-seat-vacant';
    if (member) {
      const iconUrl = Number.isInteger(member.guestNumber) ? guestSeatArt : getAvatar(member.avatarId)?.icon;
      if (iconUrl) {
        const icon = avatarImage(iconUrl, 'nv-player-avatar');
        icon.addEventListener('error', () => { icon.remove(); li.classList.remove('nv-seat-with-icon'); }, { once: true });
        li.classList.add('nv-seat-with-icon');
        li.append(icon);
      }
    }
    const name = document.createElement('span');
    name.textContent = member ? displayPlayerName(view.raid ? member.name : guestName(member,activeTableLanguage()==='en')) : tr('空き');
    if (member && !view.raid) {
      const rating = document.createElement('bdi');
      rating.className = 'kt-room-rating';
      rating.textContent = `· R ${member.rating}`;
      name.append(' ', rating);
    }
    li.append(name);
    if (member) {
      const badge = document.createElement('small');
      badge.textContent = view.raid ? `R ${member.rating}` : tr('参加中');
      li.append(badge);
    }
    return li;
  }));
  $('ktRoomStart').hidden = !view.owner;
  updatePlayStatus(view);
  if (view.status === 'cancelled') { leaveView(); refreshProfile(); status(raidCampaignTitle(view.raid?.outcome,raidCopy) || (view.forfeited ? exitMessage(view.match?.ratingResult) : tr('部屋は閉じられました。'))); return; }
  online.onView(view);
  syncRaidTurn(view, replace && !view.raidStarted);
  drawRaidHud(view);
  void followRematch(view);
  syncTurnGauge(view);
  schedulePoll();
}
function leaveView() {
  observeRaidTurn(null);
  if ($('ktRoomQr').open) $('ktRoomQr').close();
  $('ktApp').classList.remove('kt-captains-hall');
  $('ktLobby').removeAttribute('data-port-tavern');
  cpuPresentation = null; deferredCpuView = null; followingRematch = null;
  syncTurnGauge(null);
  drawRaidHud(null);
  clearTimeout(pollTimer); online.view = null; online.paused = false; online.cardLessonPaused = false; activeRoom = null; homeResumeRoom = null; savedRoomKind = null; syncResumeButtons(); $('ktLobby').hidden = true; $('ktOnlinePlayStatus').hidden = true;
  $('ktStart').disabled = false;
  $('ktRatedCpu').removeAttribute('aria-disabled');
  const page = new URL(location.href); page.searchParams.delete('room');
  history.replaceState(history.state, '', page); online.onExit();
  void refreshRaidEntrance();
}
function schedulePoll(delay) {
  clearTimeout(pollTimer);
  if (!online.view) return;
  const view = online.view;
  const cpuTurn = !online.paused && !online.cardLessonPaused && hasCpuTurn(view);
  if (cpuTurn && cpuPresentation) return;
  const wait = delay ?? (cpuTurn && Number.isFinite(view.deadline) ? Math.min(IDLE_POLL_MS, Math.max(MIN_POLL_MS, view.deadline - Date.now() + 5)) : IDLE_POLL_MS);
  pollTimer = setTimeout(poll, wait);
}
async function poll() {
  if (!online.view || polling || (!online.paused && !online.cardLessonPaused && hasCpuTurn(online.view) && cpuPresentation)) return;
  polling = true;
  let failed = false;
  try {
    if (!online.busy) {
      const code = online.view.code, view = online.view;
      // A due CPU move needs just one POST. Revision/CAS resolves simultaneous viewers.
      if (!online.paused && !online.cardLessonPaused && view.status === 'playing' && view.match.round.phase !== 'over' && Number.isFinite(view.deadline) && Date.now() >= view.deadline) { if (!await send('tick')) failed = true; }
      else {
        const received = await request(`/api/rooms/${code}`);
        if (online.view?.code !== code) return;
        if (received.revision > online.view.revision) show(received);
        else if (received.raid) {
          drawRaidHud(received);
          if (baselineAfterBackground && received.revision === online.view.revision) syncRaidTurn(received, true);
        }
        if (!online.view || online.view.code !== code) return;
        void followRematch(online.view);
        const current = online.view;
        if (!online.paused && !online.cardLessonPaused && current.status === 'playing' && !current.raid?.departed && current.match.round.turn === 0 && options(current.match.round, 0).mustCede) await sendAction({ type: 'cede' });
      }
      if(!failed)updatePlayStatus(online.view);
    }
  } catch (error) { failed = true; status(trf`再接続中：${tr(error.message)}`,true); }
  finally { syncTurnGauge(); polling = false; schedulePoll(failed ? IDLE_POLL_MS : undefined); }
}
async function watch(view) {
  if (view.status==='waiting') {
    $('ktRoomCopyStatus').textContent='';
    $('ktJoinCode').removeAttribute('aria-invalid');
    status('');
  }
  clearTimeout(pollTimer); show(view, true);
  if (!online.view) return;
  // Keep the menu page (#online) and its history entry, so the browser's back still leads to the menu.
  const page = new URL(location.href); page.searchParams.set('room', view.code);
  if(view.raid?.coop&&view.status==='waiting') page.hash='online';
  history.replaceState(history.state, '', page);
}
async function followRematch(view) {
  const nextCode = view?.rematch?.nextCode;
  if (!ROOM_CODE.test(nextCode ?? '') || followingRematch || online.view?.code !== view.code) return;
  const hop = {from:view.code,nextCode};
  followingRematch = hop;
  try {
    const next = await request('/api/rooms/' + nextCode);
    if (followingRematch === hop && online.view?.code === hop.from) {
      followingRematch = null;
      await watch(next);
    }
  } catch { /* The next poll retries without discarding the result. */ }
  finally { if (followingRematch === hop) followingRematch = null; }
}
export async function send(operation, data = {}) {
  if (!online.view || online.busy || (online.cardLessonPaused && ['action','tick','next'].includes(operation))) return false;
  online.busy = true;
  const code = online.view.code;
  const path = `/api/rooms/${code}/${operation}`;
  const payload = { ...data, revision: online.view.revision, actionId: crypto.randomUUID() };
  if (operation === 'action' && data.action?.type === 'deathSwap') payload.action = {...data.action,window:online.view.deathSwapWindow};
  try {
    let view;
    for (let retry = 0;; retry++) {
      try { view = await request(path, payload); break; }
      catch (error) {
        const swapConflict = payload.action?.type === 'deathSwap' && error.status === 409;
        const rematchConflict = (operation === 'rematch' || (operation === 'leave' && online.view?.rematch)) && error.status === 409;
        if (retry >= 3 || (!(error instanceof TypeError && retry === 0) && !swapConflict && !rematchConflict)) throw error;
        if (rematchConflict) {
          const latest = await request(`/api/rooms/${code}`);
          if (latest.revision === payload.revision) throw error;
          if (latest.rematch?.nextCode) { view = latest; break; }
          payload.revision = latest.revision;
        }
        if (swapConflict) {
          const latest = await request(`/api/rooms/${code}`);
          if (latest.deathSwapWindow !== payload.action.window || !latest.match?.round.deathSwapCanChoose) {
            show(latest);
            return false;
          }
          payload.revision = latest.revision;
        }
        // Reuse the action ID for network retries and same-window revision conflicts.
      }
    }
    if (online.view?.code !== code) return true;
    if (view.left) {
      const wasRaid=!!online.view?.raid;
      const guestFinished=operation==='leave' && online.view?.status==='finished' && online.view.members[0]?.guestNumber>0;
      leaveView();
      const profile=await refreshProfile();
      if (!wasRaid) status(exitMessage(view.ratingResult));
      if (guestFinished && profile?.guest && !online.view && !$('ktGuestFarewell').open) $('ktGuestFarewell').showModal();
    } else show(view);
    return true;
  } catch (error) {
    if (online.view?.code !== code) return false;
    status(tr(error.message),true);
    if (error.status===410 && online.view?.raid) { leaveView(); void openRaid(); return false; }
    try { if (online.view) show(await request(`/api/rooms/${online.view.code}`)); } catch { /* Next poll reconnects. */ }
    return false;
  } finally { online.busy = false; schedulePoll(); }
}
export const sendAction = action => send('action', { action });
export function returnToLobby() { leaveView(); refreshProfile(); }
async function requireUpdatedTable(statusId) {
  if (online.view || activeRoom) return false;
  const release=tabletopRelease(), remote=await release.newerProtocol();
  if (!remote || online.view || activeRoom || resuming) return false;
  const en=activeTableLanguage()==='en';
  const button=document.createElement('button');
  button.type='button';
  button.className='kt-button';
  button.textContent=en?'Update game':'最新版に更新';
  button.onclick=()=>{if(!online.view && !activeRoom && !resuming) release.requestReload(remote,true);};
  $(statusId).replaceChildren((en?'Update before starting a new match.':'新しく対戦するには、最新版に更新してください。')+' ',button);
  return true;
}
async function create(ratedCpu = false, explicit = true, inviteRoom=false) {
  if (creating || resuming || online.view || online.busy) return;
  creating = true;
  $('ktRatedCpu').setAttribute('aria-disabled', 'true');
  try {
    if (explicit && await requireUpdatedTable(ratedCpu?'ktRatedCpuStatus':'ktOnlineStatus')) return;
    if (!await ensureProfile()) return;
    const seats = Number(document.querySelector('input[name="ktSeats"]:checked').value);
    const view = await request('/api/rooms', { seats, name: $('ktNickname').value, ...(ratedCpu ? {ratedCpu:true} : {...(inviteRoom ? {inviteRoom:true} : {}),deckRule:document.querySelector('input[name="ktDeckRule"]:checked').value}) });
    await watch(view);
    if (inviteRoom) await showRoomInvite();
    if (ratedCpu) await send('start', { fillCpu: true });
  } catch (error) {
    status(tr(error.message));
    if (ratedCpu) $('ktRatedCpuStatus').textContent = tr(error.message);
    if (error.status === 409) await refreshProfile();
  }
  finally { creating = false; if (!online.view) $('ktRatedCpu').removeAttribute('aria-disabled'); }
}
async function join(code, explicit = false, invitation=false) {
  try {
    if (explicit && await requireUpdatedTable('ktOnlineStatus')) return;
    if (!await ensureProfile()) return;
    const payload={...(invitation ? {invitation:true} : {name:$('ktNickname').value}),actionId:crypto.randomUUID()};
    for (let attempt=0;;attempt++) {
      try { await watch(await request(`/api/rooms/${code}/join`,payload)); break; }
      catch (error) {
        if (!invitation || attempt>=3 || error.status!==409 || error.message!=='状態が更新されました。もう一度操作してください。') throw error;
      }
    }
  } catch (error) { status(tr(error.message)); }
}
function syncResumeButtons() {
  const available = !!user && ROOM_CODE.test(activeRoom ?? '') && !online.view;
  const home = $('ktHomeResume'), nested = $('ktResume');
  home.hidden = !available || homeResumeRoom !== activeRoom;
  nested.hidden = !available || savedRoomKind !== 'online';
  const cpu = $('ktRatedCpu');
  cpu.textContent = available && savedRoomKind === 'cpu' ? tr('レート戦を再開') : tr('レート戦で遊ぶ');
  if (resuming || creating || online.view) cpu.setAttribute('aria-disabled', 'true');
  else cpu.removeAttribute('aria-disabled');
  home.disabled = nested.disabled = resuming;
}
function resumableMatch(view, code) {
  return view?.code === code && view.status === 'playing' && !!view.match?.round && !view.match.over;
}
function invalidateResume(code) {
  if (activeRoom !== code) return;
  activeRoom = null;
  homeResumeRoom = null;
  savedRoomKind = null;
  syncResumeButtons();
}
async function checkHomeResume(code) {
  if (!user || !ROOM_CODE.test(code ?? '') || online.view) return;
  const account = user;
  try {
    const view = await request('/api/rooms/' + code);
    if (user !== account || activeRoom !== code || online.view) return;
    if (resumableMatch(view, code)) {
      homeResumeRoom = code;
      savedRoomKind = isCpuMatch(view) ? 'cpu' : 'online';
    } else if (view?.status === 'waiting' && view.code === code) savedRoomKind = 'online';
    else invalidateResume(code);
  } catch (error) {
    if (user === account && [401, 403, 404, 410].includes(error.status)) invalidateResume(code);
  }
  syncResumeButtons();
}
async function resumeSavedRoom(entryPoint) {
  const fromHome = entryPoint === 'home', fromCpu = entryPoint === 'cpu';
  const cpuStatus = $('ktRatedCpuStatus');
  if (!user || resuming || creating || online.view || online.busy || !ROOM_CODE.test(activeRoom ?? '')) return;
  if (fromHome && homeResumeRoom !== activeRoom) return;
  const code = activeRoom, account = user;
  resuming = true;
  syncResumeButtons();
  $('ktHomeResumeStatus').textContent = '';
  if (fromCpu) cpuStatus.textContent = '';
  try {
    const view = await request('/api/rooms/' + code);
    if (user !== account || activeRoom !== code || online.view) return;
    const isPlaying = resumableMatch(view, code);
    if (isPlaying && entryPoint === 'online' && isCpuMatch(view)) {
      savedRoomKind = 'cpu';
      throw new Error(tr('CPU対戦から再開してください。'));
    }
    if (fromCpu && ((isPlaying && !isCpuMatch(view)) || (view?.code === code && view.status === 'waiting'))) {
      savedRoomKind = 'online';
      throw new Error(tr('参加中の部屋があります。オンライン対戦から戻ってください。'));
    }
    if (!isPlaying && (entryPoint !== 'online' || view?.status !== 'waiting' || view.code !== code)) {
      if (view?.status === 'waiting' && view.code === code) homeResumeRoom = null;
      else invalidateResume(code);
      throw new Error(tr('再開できる対戦はありません。'));
    }
    await watch(view);
  } catch (error) {
    if (user !== account) return;
    if ([401, 403, 404, 410].includes(error.status)) invalidateResume(code);
    status(tr(error.message));
    if (fromHome) $('ktHomeResumeStatus').textContent = tr(error.message);
    if (fromCpu) cpuStatus.textContent = tr(error.message);
  } finally {
    resuming = false;
    syncResumeButtons();
  }
}
const saveMessage = 'このブラウザで保存を有効にして、もう一度お試しください。';
const saveError = () => activeTableLanguage() === 'en' ? 'Allow browser storage and try again.' : saveMessage;
const guestCopies = [...document.querySelectorAll('[data-kt-guest-en]')].filter(node=>!node.closest('#ktTransfer')).map(node => [node, node.textContent]);
function translateGuestCopy() {
  for (const [node, ja] of guestCopies) node.textContent = activeTableLanguage() === 'en' ? node.dataset.ktGuestEn : ja;
}
translateGuestCopy();
const refreshLineTransfer = installLineBrowserTransfer({onLinked:()=>refreshProfile()});
const importingBrowserData = () => new URLSearchParams(location.search).get('line-import') === '1';
async function loadProfile(allowGuest) {
  let profile = await request(importingBrowserData()?'/api/me?line-import=1':'/api/me');
  if (profile.guestAvailable) document.documentElement.dataset.ktGuestMode = 'on';
  if (allowGuest && profile.guestAvailable && !profile.user) {
    const provision = async () => {
      // Another tab may have initialized this browser while this one waited.
      const existing = await request('/api/me');
      if (existing.user) return existing;
      await request('/api/guest-session', {});
      const saved = await request('/api/me');
      if (!saved.user) throw new Error(saveError());
      return saved;
    };
    profile = navigator.locks?.request ? await navigator.locks.request('kt-guest-session', provision) : await provision();
  }
  return profile;
}
let profileReadVersion = 0;
let shareReadVersion = 0, canRefreshShare = false;
const referralBonus = shareLink?.querySelector('.kt-referral-bonus');
const referralSlots = shareLink?.querySelector('.kt-referral-slots');
function resetShareLink() {
  ++shareReadVersion;
  if (!shareLink) return;
  shareLink.href = plainShare;
  shareLink.removeAttribute('aria-label');
  referralBonus.hidden = referralSlots.hidden = true;
}
async function updateShareLink(version,issue=true) {
  if (!shareLink) return;
  const read=++shareReadVersion;
  try {
    const status=await request('/api/referrals/code',issue ? {} : undefined);
    if (version!==profileReadVersion || read!==shareReadVersion) return;
    const {remaining,limit,points}=status ?? {};
    if (!Number.isInteger(remaining) || remaining<0 || remaining>limit ||
        limit!==referralSlots.children.length || !Number.isInteger(points) || points<=0) { resetShareLink(); return; }
    canRefreshShare=true;
    const en = activeTableLanguage() === 'en';
    shareLink.href = '/api/referrals/share?lang=' + (en ? 'en' : 'ja');
    shareLink.querySelector('.kt-referral-pouch').textContent = points+'P';
    shareLink.querySelector('.kt-referral-quota').textContent = remaining+'/'+limit;
    Array.from(referralSlots.children).forEach((slot,index)=>slot.classList.toggle('is-used',index>=remaining));
    shareLink.setAttribute('aria-label',en ? `Share game via LINE. ${points} points. ${remaining} of ${limit} referral rewards available this month.` : `LINEでゲームに誘う。${points}ポイント。今月の紹介枠は${limit}人中あと${remaining}人。`);
    referralBonus.hidden = referralSlots.hidden = false;
  } catch { if (version===profileReadVersion && read===shareReadVersion) resetShareLink(); }
}
function refreshVisibleShare() {
  if (canRefreshShare && !document.hidden && shareLink?.getClientRects().length) void updateShareLink(profileReadVersion,false);
}
window.setInterval(refreshVisibleShare,60_000);
window.addEventListener('focus',refreshVisibleShare);
function clearReferralFromAddress() {
  if (!inboundReferral) return;
  inboundReferral = null;
  const page = new URL(location.href);
  page.searchParams.delete('ref');
  history.replaceState(history.state,'',page);
}
async function applyProfile({allowGuest = false} = {}) {
  const version = ++profileReadVersion;
  canRefreshShare=false;
  resetShareLink();
  clearHomeShopBalance();
  try {
    const profile = await loadProfile(allowGuest);
    if (version !== profileReadVersion) return;
    user = profile.user;
    setSantaPlayedDay(user?.santaPlayedDay);
    if (user) clearReferralFromAddress();
    if (user && profile.referralSharing) void updateShareLink(version);
    raidFeatureEnabled=profile.raidPreview===true;
    primeEquippedShip(user?.shipId);
    activeRoom = user && ROOM_CODE.test(profile.activeRoom ?? '') ? profile.activeRoom : null;
    homeResumeRoom = savedRoomKind = null;
    const guest = profile.authProvider === 'guest';
    const currentParams = new URLSearchParams(location.search);
    const enteringInvite = currentParams.get('openExternalBrowser') === '1' && ROOM_CODE.test(currentParams.get('room')?.toUpperCase() ?? '');
    const importing=importingBrowserData();
    const avatarRead = setAvatarShopUser(user && Object.hasOwn(user, 'avatarId') ? user : null, {autoChoose: !guest && !enteringInvite && !importing});
    $('ktAccount').textContent = user ? trf`あなたのレート ${user.rating} · ${user.games}戦` : saveError();
    $('ktLegacyAccount').hidden = profile.authProvider === 'chatgpt' || profile.authProvider === 'line' || (!!user && !profile.guestAvailable);
    $('ktBrowserAccount').hidden = !guest;
    $('ktTroyAuth').hidden = !profile.lineAvailable;
    $('ktLineSignIn').hidden = profile.authProvider === 'line';
    $('ktLineSwitchButton').hidden = profile.authProvider !== 'line';
    if (Number.isSafeInteger(user?.krakenDefeats) && user.krakenDefeats > 0)
      $('ktAccount').textContent += activeTableLanguage() === 'en' ? ` · Krakens slain: ${user.krakenDefeats}` : ` · クラーケン討伐 ${user.krakenDefeats}回`;
    if (profile.authProvider === 'line') $('ktAccount').textContent += tr('・LINEで接続中');
    syncResumeButtons(); void checkHomeResume(activeRoom);
    const nickname = $('ktNickname');
    if (user && !nickname.value) nickname.value = user.name === '旅人' ? '' : user.name;
    refreshCaptainProfile();
    refreshLineTransfer(profile,importing);
    if(profile.raidPreview&&user)void refreshRaidEntrance();
    else {raidEntranceState=null;renderRaidEntrance();}
    return {avatarRead, guest, raidPreview:profile.raidPreview===true};
  } catch (error) { status(error.message === saveMessage ? saveError() : tr(error.message)); }
}
function refreshProfile() { return applyProfile(); }
window.addEventListener('pagehide', () => { ++profileReadVersion; resetShareLink(); });
window.addEventListener('pageshow', e => { if (e.persisted && !isLesson) void refreshProfile(); });
document.addEventListener('visibilitychange', () => {
  if (!shareLink || online.view || isLesson) return;
  if (document.hidden) { ++profileReadVersion; resetShareLink(); }
  else void refreshProfile();
});
async function ensureProfile() {
  if (user) return true;
  pendingProfile ??= applyProfile({allowGuest:true}).finally(() => { pendingProfile = null; });
  await pendingProfile;
  if (!user) status(saveError());
  return !!user;
}
const refreshCaptainProfile=installCaptainProfile({
  readUser:()=>user && {...user,...(Object.hasOwn(user,'avatarId')?{avatarId:activeAvatarId() ?? user.avatarId}:{})},
  ensureUser:ensureProfile, request,
  receive(result){
    if(!result)return refreshProfile();
    user={...user,...result};
    $('ktNickname').value=result.name==='旅人'?'':result.name;
    void setAvatarShopUser(user,{autoChoose:false});
  },
});
$('ktAvatarShop').addEventListener('close',refreshCaptainProfile);
$('ktCreateRoom').onclick = () => create(false);
$('ktInviteRoom').onclick = () => create(false,true,true);
$('ktRoomQrOpen').onclick = showRoomInvite;
$('ktRoomQrClose').onclick = () => $('ktRoomQr').close();
$('ktRoomQr').addEventListener('close',()=>{
  if (online.view?.status==='waiting' && !$('ktRoomQrOpen').hidden && !$('ktRoomQr').open)
    $('ktRoomQrOpen').focus();
});
async function enterRatedCpu(explicit = true) {
  if (creating || resuming || online.view || online.busy) return;
  $('ktRatedCpuStatus').textContent = '';
  if (activeRoom) await resumeSavedRoom('cpu');
  else await create(true,explicit);
}
$('ktRatedCpu').onclick = () => { void enterRatedCpu(); };
const entry = new URLSearchParams(location.search);
if (entry.get('mode') === 'cpu' && ['3', '4'].includes(entry.get('seats'))) {
  document.querySelector(`input[name="ktSeats"][value="${entry.get('seats')}"]`).checked = true;
}
const joinInput=$('ktJoinCode'), joinButton=$('ktJoinRoom');
joinInput.addEventListener('input',()=>{
  if (joinInput.hasAttribute('aria-invalid')) {
    joinInput.removeAttribute('aria-invalid');
    status('');
  }
});
joinInput.addEventListener('keydown',event=>{
  if (event.key!=='Enter' || event.isComposing || event.repeat) return;
  event.preventDefault();
  joinButton.click();
});
joinButton.onclick = async () => {
  if (creating || resuming || online.busy || online.view || joinButton.disabled) return;
  const code=joinInput.value.trim().toUpperCase();
  if (!ROOM_CODE.test(code)) {
    joinInput.setAttribute('aria-invalid','true');
    status(tr('6桁の部屋コードを入力してください。'));
    joinInput.focus({preventScroll:true});
    $('ktOnlineStatus').scrollIntoView({block:'nearest'});
    return;
  }
  joinInput.removeAttribute('aria-invalid');
  status('');
  joinButton.disabled=true;
  try {
    await join(code,true);
    if (!online.view && $('ktOnlineStatus').textContent) $('ktOnlineStatus').scrollIntoView({block:'nearest'});
  } finally { joinButton.disabled=false; }
};
$('ktResume').onclick = () => resumeSavedRoom('online');
$('ktHomeResume').onclick = () => resumeSavedRoom('home');
$('ktFillCpu').addEventListener('change', () => { if (online.view) showRoomRules(online.view); });
$('ktRoomStart').onclick = () => send('start', { fillCpu: $('ktFillCpu').checked });
$('ktRoomLeave').onclick = () => send('leave');
$('ktCopyRoom').onclick = async () => {
  const room=online.view;
  if (room?.status!=='waiting') return;
  const feedback=$('ktRoomCopyStatus');
  let message;
  try {
    await navigator.clipboard.writeText(room.raid ? `${location.origin}/tarot-kingdom-table.html?room=${room.code}` : roomInviteUrl(location.origin,room.code));
    message=tr('招待URLをコピーしました。');
  } catch { message=trf`部屋コード ${room.code} を友人に伝えてください。`; }
  if (online.view?.code!==room.code || online.view.status!=='waiting') return;
  feedback.textContent=message;
  feedback.scrollIntoView({block:'nearest'});
};
const isLesson = tutorialIndex(entry) !== null || ['1','major'].includes(entry.get('first-sail'));
// Lessons start with a visible setup node before the table is ready.
if (!isLesson) installHomeNews();
const code = isLesson ? null : entry.get('room')?.toUpperCase();
if (ROOM_CODE.test(code ?? '')) {
  $('ktLineSignIn').href = '/auth/troy/start?' + new URLSearchParams({ room: code });
}
const initialProfile = isLesson ? null : await applyProfile({allowGuest:true});
if (code && ROOM_CODE.test(code)) {
  $('ktJoinCode').value = code;
  void (async () => {
    const invitation = entry.get('openExternalBrowser') === '1';
    if (!invitation && !initialProfile?.guest && user?.avatarId === null) await waitForInitialAvatarChooser(initialProfile?.avatarRead);
    if (!online.view && initialProfile?.raidPreview) {
      try {
        const previous=await request('/api/rooms/' + code);
        if (previous.raid) {
          if(previous.status!=='finished'&&Date.now()>=previous.raid.closesAt) { leaveView(); void openRaid(); }
          else await watch(previous);
          return;
        }
      } catch { /* Normal invitations still use join. */ }
    }
    if (!online.view) await join(code,false,invitation);
  })();
} else if (!isLesson && user && entry.get('mode') === 'cpu') {
  void (async () => {
    if (!initialProfile?.guest && user?.avatarId === null) await waitForInitialAvatarChooser(initialProfile?.avatarRead);
    if (online.view) return;
    await enterRatedCpu(false);
  })();
}

document.addEventListener('table-language-change', () => { translateGuestCopy(); syncResumeButtons(); if (!isLesson) void refreshProfile(); if (online.view?.status === 'waiting') show(online.view); });

let shipClockAnchor=null, shipClockTick=null, oilAnchor=null, allowDistanceMusic=false;
function updateRaidOil() {
  const gauge=$('ktRaidOil');
  gauge.hidden=!oilAnchor;
  if(!oilAnchor)return;
  const art=gauge.querySelector('img');
  if(!art.hasAttribute('src'))art.src=art.dataset.src;
  const {capacityMs,remainingMs,anchorMs,serverNowMs,receivedAt,running,burnRate=1}=oilAnchor;
  const spent=running?Math.max(0,performance.now()-receivedAt-Math.max(0,anchorMs-serverNowMs)):0;
  const left=Math.max(0,remainingMs-spent*burnRate);
  const remaining=Math.ceil(left/1000);
  const digits=$('ktRaidOilNumber'), value=String(remaining);
  if(digits.textContent!==value)digits.textContent=value;
  const description=raidCopy('ランタンの残り油：','Lantern oil left: ')+remaining+' mL';
  if(gauge.getAttribute('aria-label')!==description)gauge.setAttribute('aria-label',description);
  gauge.dataset.empty=String(left===0);
  gauge.style.setProperty('--raid-oil-level',left/(capacityMs??360000));
}
const departDialog=$('ktRaidDepart');
departDialog.addEventListener('cancel',event=>event.preventDefault());
departDialog.addEventListener('close',()=>{if(online.view?.raid?.departed){leaveView();void openRaid();}});
function updateDeparture(view){
  if(!view?.raid?.departed||departDialog.open)return;
  $('ktRaidDepartTitle').textContent=raidCopy('ランタンの火が消えた','Your lantern went out');
  $('ktRaidDepartCopy').textContent=raidCopy('油が尽きたので、ここで離脱です。この出航の報酬はもらえません。','Your lantern ran out of oil. You lost this voyage and will not receive rewards.');
  $('ktRaidDepartExit').textContent=raidCopy('港へ戻る','Return to port');
  departDialog.showModal();
}
function updateShipClock() {
  updateRaidOil();
  const scene=$('ktRaidScene'), clock=$('ktRaidClock');
  if(!shipClockAnchor||scene.hidden){
    if(shipClockTick!==null)clearInterval(shipClockTick);
    shipClockTick=null;clock.hidden=true;delete scene.dataset.clock;
    delete scene.dataset.clockStage;
    delete scene.dataset.distanceM;
    scene.removeAttribute('data-boss-stopped');
    online.onRaidMusicDistance?.(null);
    scene.style.removeProperty('--raid-clock-size');scene.style.removeProperty('--raid-clock-depth');
    return;
  }
  const t=raidClockDisplay(shipClockAnchor,performance.now(),scene.dataset.surge);
  scene.dataset.clock='';
  scene.dataset.clockStage=String(t.stage);
  scene.dataset.distanceM=String(t.distanceM);
  scene.toggleAttribute('data-boss-stopped',t.stopped);
  online.onRaidMusicDistance?.(allowDistanceMusic ? t.distanceM : null);
  scene.style.setProperty('--raid-clock-size',(.62+t.approach*.51).toFixed(4));
  scene.style.setProperty('--raid-clock-depth',(-5.5+t.approach*7.9).toFixed(4)+'cqh');
  clock.hidden=false;
  const text=t.distanceM+'m',max=shipClockAnchor.startDistanceM??480;
  clock.style.setProperty('--raid-distance-fill',String(Math.max(0,Math.min(1,t.distanceM/max))));
  clock.setAttribute('aria-valuemax',String(Math.ceil(max)));clock.setAttribute('aria-valuenow',String(t.distanceM));
  clock.setAttribute('aria-label',raidCopy('クラーケンまでの距離','Distance to the Kraken'));
  clock.setAttribute('aria-valuetext',text);
  const distance=$('ktRaidDistance');
  if(distance.textContent!==text)distance.textContent=text;
  clock.dataset.urgent=String(t.distanceM>0&&t.distanceM<=60);
  clock.dataset.paused=String(t.paused&&t.leftMs>0);
}
function syncShipClock(clock){
  shipClockAnchor=anchorRaidClock(clock,performance.now());
  updateShipClock();
  if(shipClockAnchor&&shipClockTick===null)shipClockTick=setInterval(updateShipClock,180);
}

// Presentation holds only delay painting already-authoritative HP. They never credit a hit.
const raidImpactWaits=new WeakMap();
export function holdRaidImpact(view,wait) {
  if(!view?.raid||!wait)return;
  raidImpactWaits.set(view,wait);
  if(raidHudPending?.code===view.code&&raidHudPending.damage===view.raid.teamDamage)raidHudPending.wait=wait;
}
function drawRaidHud(view) {
  const sailing=!!view?.raid&&!!view.match;
  $('ktRaidHud').hidden=!sailing;
  const scene=$('ktRaidScene');
  scene.hidden=!sailing;
  scene.toggleAttribute('data-crimson-raid',sailing&&view.raid.crimson===true);
  oilAnchor=sailing&&view.raid.oil?{...view.raid.oil,receivedAt:performance.now()}:null;
  allowDistanceMusic = sailing && !view.match.over && !view.raid.outcome && !view.raid.clockExpired &&
    !view.raid.departed && !view.raid.clock?.jpPaused && view.raid.jackpot?.state!=='active' && view.raid.jackpot?.state!=='won';
  syncShipClock(sailing?view.raid.clock:null);
  updateDeparture(view);
  if(sailing){
    const body=scene.querySelector('.kt-raid-mantle img');
    if(!body.hasAttribute('src'))body.src='/assets/tarot-kingdom-table/kraken-raid-v1/kraken-mantle.webp';
    for(const art of $('ktApp').querySelectorAll('img[data-raid-water-src]:not([src])')) art.src=art.dataset.raidWaterSrc;
  }
  $('ktApp').classList.toggle('kt-sea-raid',sailing);
  $('ktApp').classList.toggle('kt-raid-crew-four',sailing&&view.members.every(m=>!m.cpu));
  raidHudContext=sailing?view.raid:null;
  if(!raidHudContext){
    raidHudAt=0;raidHudPending=null;raidHudCode=null;raidHudDamage=0;raidHudTicket++;return;
  }
  if(raidHudShipId!==raidHudContext.shipId){
    raidHudShipId=raidHudContext.shipId;
    const art=shipStock().find(x=>x.id===raidHudShipId);
    const image=$('ktRaidHudShip');image.hidden=!art;
    if(art)image.src=art.image;
  }
  if(raidState?.day!==raidHudContext.day){
    $('ktRaidHudCopy').textContent=raidCopy('本体 HP','BOSS HP')+'  …';
  }
  if(raidHudCode!==view.code){
    raidHudCode=view.code;raidHudDamage=view.raid.teamDamage;raidHudPending=null;
    refreshRaidHud();
  }else if(view.raid.teamDamage>raidHudDamage){
    raidHudDamage=view.raid.teamDamage;
    const hit=raidHudPending={code:view.code,damage:raidHudDamage,total:view.raid.totalDamage,wait:raidImpactWaits.get(view)};
    raidHudTicket++;
    // If a presentation is skipped (background tab, fast mode or reconnect),
    // reconcile anyway. This does not award or repeat a strike.
    setTimeout(()=>{
      if(raidHudPending!==hit)return;
      const reconcile=()=>{if(raidHudPending===hit)revealRaidHit(hit.code,hit.damage);};
      if(!hit.wait||document.hidden){reconcile();return;}
      // Let a visible role cut-in and its last projectile finish first. Aborted
      // presentations still reconcile (including a visibility/seat change).
      hit.wait.then(()=>setTimeout(reconcile,500),reconcile);
      setTimeout(reconcile,5000);
    },2800);
  }else if(!raidHudPending&&Date.now()-raidHudAt>6000)refreshRaidHud();
  renderRaidHud();
}
function refreshRaidHud(){
  if(!raidHudContext)return;
  const day=raidHudContext.day,ticket=++raidHudTicket;
  raidHudAt=Date.now();
  void request('/api/kraken-raid?day='+encodeURIComponent(day)).then(data=>{
    if(raidHudContext?.day!==day||ticket!==raidHudTicket||raidHudPending)return;
    if(raidState?.day===day&&raidState.totalDamage>data.totalDamage)return;
    raidState=data;renderRaidHud();
  }).catch(()=>{});
}
export function revealRaidHit(code,expectedDamage){
  const hit=raidHudPending;
  if(!hit||hit.code!==code||raidHudCode!==code||!raidHudContext||
     (Number.isFinite(expectedDamage)&&hit.damage!==expectedDamage))return;
  raidHudPending=null;
  if(Number.isFinite(hit.total)){
    const {day,maxHp}=raidHudContext;
    const totalDamage=Math.max(raidState?.day===day?raidState.totalDamage:0,hit.total);
    raidState={...raidState,day,maxHp,totalDamage,hp:Math.max(0,maxHp-totalDamage),defeated:totalDamage>=maxHp};
    renderRaidHud();
  }
  refreshRaidHud();
}
function renderRaidHud() {
  if(!raidHudContext || raidState?.day!==raidHudContext.day)return;
  $('ktRaidHudCopy').textContent=(raidHudContext.crimson?raidCopy('紅','Crimson'):raidCopy('本体','Boss'))+' Lv'+(raidHudContext.level??1)+' · HP '+raidState.hp.toLocaleString()+' / '+raidState.maxHp.toLocaleString();
  const meter=$('ktRaidHudMeter');meter.max=raidState.maxHp;meter.value=raidState.hp;
  meter.setAttribute('aria-label',raidCopy('クラーケンの残りHP','Kraken HP'));
}
function raidBossName(crimson) {
  return crimson?raidCopy('紅クラーケン','Crimson Kraken'):raidCopy('クラーケン','Kraken');
}
function raidEntranceOpen(state){return raidFeatureEnabled&&state?.open===true&&state.closesAt>Date.now();}
function raidVictoryNews(state){return raidFeatureEnabled&&state?.victoryNotice ? state.victoryNotice : null;}
function renderRaidEntrance() {
  const state=raidEntranceState, label=$('ktRaidEntryCaller'), button=$('ktRaidOpen');
  const open=raidEntranceOpen(state), victory=open?null:raidVictoryNews(state);
  const leader=$('ktRaidEntryLeader');
  $('ktRaidEntry').hidden=!open&&!victory;
  const prepare=raidFeatureEnabled&&!open&&state?.awaitingNextRaid===true;
  setHomeRaidNewsReady(prepare);
  const copy=open?(state.callerName?raidCopy(`犯人：${state.callerName}`,`Culprit: ${displayPlayerName(state.callerName)}`)
    :raidCopy('港に迫っている！','Closing in on the harbor!'))
    :victory?.finisher?raidCopy(`とどめ：${victory.finisher}`,`Final blow: ${displayPlayerName(victory.finisher)}`):'';
  label.title=copy;
  if(label.textContent!==copy)label.textContent=copy;
  label.hidden=!copy;
  const leaders=victory?.topNames?.map(name=>displayPlayerName(name)).join(raidCopy('、',', '));
  const suffix=victory?.topCount>victory?.topNames?.length?raidCopy(' ほか',' and others'):'';
  const rank=leaders?raidCopy(victory.topCount>1?'ダメージ同率1位：':'ダメージ1位：',victory.topCount>1?'Top damage (tie): ':'Top damage: ')+leaders+suffix:'';
  leader.title=rank;leader.textContent=rank;leader.hidden=!rank;
  button.toggleAttribute('data-raid-alert',Boolean(open));
  button.toggleAttribute('data-crimson-raid',open&&state.crimson===true);
  button.querySelector('strong').textContent=victory?raidCopy(raidBossName(victory.crimson)+'討伐！',raidBossName(victory.crimson)+' Defeated!'):open&&state.level ? raidCopy(raidBossName(state.crimson)+'襲来',raidBossName(state.crimson)+' Raid')+' · Lv'+state.level : raidCopy('クラーケン襲来','Kraken Raid');
  const phase=state?.recovery?.phase, labelHarbor=$('ktHarborRecovery');
  const damaged=phase==='damaged', repairing=phase==='repairing';
  if(damaged||repairing)$('ktSetup').dataset.harbor=phase;
  else delete $('ktSetup').dataset.harbor;
  labelHarbor.hidden=!damaged&&!repairing;
  if(!labelHarbor.hidden)labelHarbor.textContent=damaged
    ?raidCopy('港は壊れた。酒場の灯りは消えていない。','The harbor is battered. The tavern still shines.')
    :raidCopy('港を再建中。桟橋に船が戻り始めた。','Rebuilding the harbor. Boats are returning to the pier.');
}
async function refreshRaidEntrance() {
  if(!raidFeatureEnabled||document.hidden||!user||online.view||!$('ktTable').hidden)return;
  if(raidEntranceLoading)return raidEntranceRead;
  const account=user, claimEpoch=raidClaimEpoch;
  raidEntranceLoading=true;
  raidEntranceRead=(async()=>{
    try{
      const state=await request('/api/kraken-raid?entrance=1');
      if(user===account&&raidClaimEpoch===claimEpoch){raidEntranceState=state;renderRaidEntrance();}
    }catch{renderRaidEntrance();}
    finally{raidEntranceLoading=false;raidEntranceRead=null;}
  })();
  return raidEntranceRead;
}
function princessVictoryQuote(notice,copy) {
  const last=displayPlayerName(notice?.finisher);
  const leaders=notice?.topNames?.map(name=>displayPlayerName(name)).join(copy('、',', '));
  const tie=notice?.topCount>1;
  const names=leaders+(notice?.topCount>notice?.topNames?.length?copy(' ほか',' and others'):'');
  if(!last&&!leaders)return copy('「港を守ってくださって、ありがとう。」','Thank you for saving our harbor.');
  const ja=[last?`${last}がとどめを刺しました。`:'',leaders?`ダメージ${tie?'同率':''}1位は${names}です。`:''].filter(Boolean).join(' ');
  const en=[last?`${last} landed the final blow!`:'',leaders?`Top damage${tie?' (tie)':''}: ${names}.`:''].filter(Boolean).join(' ');
  return copy('「'+ja+' 港を守ってくださって、ありがとう。」',en+' Thank you for saving our harbor.');
}
function renderRaidDialog() {
  $('ktRaidGuideLink').href='/tarot-kingdom-raid-guide.html?lang='+activeTableLanguage();
  const sail=$('ktRaidSail'), state=raidState;
  if(!state)return;
  const won=state.outcome==='saved';
  const portrait=$('ktRaidRoyalPortrait');
  const src=won?portrait.dataset.princess:portrait.dataset.king;
  if(portrait.getAttribute('src')!==src)portrait.setAttribute('src',src);
  $('ktRaidKingAppealSpeaker').hidden=won;
  $('ktRaidKingAppeal').hidden=won;
  $('ktRaidKingVictorySpeaker').hidden=!won;
  $('ktRaidKingVictory').hidden=!won;
  if(won)$('ktRaidKingVictory').textContent=princessVictoryQuote(state.victoryNotice,raidCopy);
  $('ktRaidTitle').textContent=raidBossName(state.crimson);
  $('ktRaidLevel').textContent=state.level?'Lv'+state.level:'';
  $('ktRaidDialog').toggleAttribute('data-crimson-raid',state.crimson===true);
  raidEntranceState={open:!state.waiting&&!state.closed,awaitingNextRaid:won,closesAt:state.closesAt,level:state.level,crimson:state.crimson,callerName:state.callerName,recovery:state.recovery,entryPaused:state.entryPaused,victoryNotice:state.victoryNotice};
  renderRaidEntrance();
  const minutes=Math.max(0,Math.ceil((state.closesAt-Date.now())/60000));
  const days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24;
  const left=days>0?raidCopy(`残り ${days}日${hours}時間`,`${days}d ${hours}h left`)
    :minutes?raidCopy(`残り ${hours}時間${minutes%60}分`,`${hours}h ${minutes%60}m left`):raidCopy('締切','Closed');
  const finisher=state.victoryNotice?.finisher;
  const raidStatus=$('ktRaidStatus');
  if (!finisher && !state.waiting && !state.outcome) {
    raidStatus.replaceChildren(raidQuantity(raidCopy('本体 HP','Boss HP')+' '+state.hp.toLocaleString()+' / '+state.maxHp.toLocaleString()), ' ', raidQuantity('· '+left));
  } else raidStatus.textContent=finisher?raidCopy(`とどめ：${finisher}`,`Final blow: ${displayPlayerName(finisher)}`):state.waiting ? raidCopy('クラーケンの気配はまだない','No sign of the Kraken yet')
    : raidCampaignTitle(state.outcome,raidCopy)+'。'+raidCampaignStory(state.outcome,raidCopy);
  const meter=$('ktRaidMeter');meter.hidden=!!state.waiting;meter.max=state.maxHp;meter.value=state.hp;
  meter.setAttribute('aria-label',raidCopy('クラーケンの残りHP','Kraken HP'));
  const contributed=state.mine?.damage;
  const oil=$('ktRaidOwn');
  oil.replaceChildren();
  if (!state.waiting) {
    const stats=document.createElement('span');
    stats.append(raidQuantity(raidCopy('ランタンの油：','Lantern oil: ')+(state.oilMl??360)+' mL'));
    if (contributed!=null) stats.append(' ',raidQuantity(raidCopy('／ 自分のダメージ：','· Your damage: ')+contributed.toLocaleString()));
    oil.append(stats);
  }
  const active=!state.closed&&Boolean(state.mine?.code);
  const lowOil=state.oilCanSail===false;
  if(!active&&lowOil&&!state.waiting&&!state.defeated&&minutes){
    $('ktRaidOwn').append(raidCopy(' ／ 油が足りません（出航に必要：20 mL）',' · Not enough oil (20 mL needed to sail)'));
  }
  if(state.entryPaused&&!active&&!state.closed&&!state.waiting)$('ktRaidOwn').append(raidCopy(' ／ 新規出航は一時休止中',' · New departures paused'));
  sail.disabled=creating||state.closed||state.waiting||!minutes||(!active&&(state.defeated||lowOil||state.entryPaused));
  sail.textContent=state.outcome?raidCopy('レイド終了','Raid ended'):active?raidCopy('対戦を再開','Resume battle'):lowOil?raidCopy(state.oilMl===0?'油切れ':'油が足りない',state.oilMl===0?'Out of oil':'Not enough oil'):raidCopy('ひとりで出航','Sail solo');
  const prize=won?state.victoryReward:null;
  const claim=$('ktRaidVictoryClaim');
  const canClaim=Number.isSafeInteger(prize?.points)&&prize.points>0&&!prize.claimed;
  claim.hidden=!canClaim;
  claim.disabled=!canClaim||claimingRaidVictory;
  claim.textContent=canClaim?raidCopy(`${prize.points}P${prize.flag?'と海賊旗':''}を受け取る`,`Claim ${prize.points}P${prize.flag?' and flag':''}`):'';
  sail.hidden=won;
  const coop=$('ktRaidCoop');coop.hidden=active||won;coop.disabled=sail.disabled;coop.textContent=raidCopy('仲間を招待','Invite crew');
  let previousDamage, place=0;
  const rows=state.leaderboard.map((entry,index)=>{
    const li=document.createElement('li'), label=document.createElement('span'), damage=document.createElement('b');
    if(entry.damage!==previousDamage)place=index+1;
    previousDamage=entry.damage;li.value=place;
    label.textContent=displayPlayerName(entry.name)+(entry.mine?raidCopy('（自分）',' (you)'):'');damage.textContent=entry.damage.toLocaleString();
    li.append(label,damage);return li;
  });
  if(!rows.length){const row=document.createElement('li');row.className='kt-raid-empty';row.textContent=raidCopy('まだ記録はありません。','No damage recorded yet.');rows.push(row);}
  $('ktRaidRanks').replaceChildren(...rows);
}
const raidDialogActive=state=>state&&!state.closed&&!state.waiting&&state.closesAt>Date.now();
async function refreshRaidDialog({reveal=false}={}) {
  if(raidListLoading)return;
  raidListLoading=true;
  const dialog=$('ktRaidDialog'), claimEpoch=raidClaimEpoch;
  try {
    const data=await request('/api/kraken-raid');
    if(raidClaimEpoch!==claimEpoch)return;
    if(!raidDialogActive(data)&&(data.outcome!=='saved'||data.victoryReward?.claimed)){
      if(dialog.open)dialog.close();
      raidState=null;raidEntranceState={open:false,awaitingNextRaid:data.outcome==='saved',recovery:data.recovery};renderRaidEntrance();return;
    }
    raidState=data;
    renderRaidDialog();
    if(reveal&&!dialog.open)dialog.showModal();
  } catch(error) {
    if(dialog.open)$('ktRaidStatus').textContent=raidCopy(error.message,'Could not load the raid. Reopen to retry.');
  } finally{raidListLoading=false;}
}
async function openRaid() {
  if(!raidFeatureEnabled||!user)return;
  if(!raidEntranceOpen(raidEntranceState)&&!raidVictoryNews(raidEntranceState))await refreshRaidEntrance();
  if(!raidEntranceOpen(raidEntranceState)&&!raidVictoryNews(raidEntranceState))return;
  await refreshRaidDialog({reveal:true});
  clearInterval(raidClock);
  if($('ktRaidDialog').open)raidClock=setInterval(()=>{if(!document.hidden)void refreshRaidDialog();},12000);
}
async function receiveRaidVictoryPrize(){
  const state=raidState;
  if(claimingRaidVictory||state?.outcome!=='saved'||!state.victoryReward?.points||state.victoryReward.claimed)return;
  claimingRaidVictory=true;$('ktRaidVictoryClaim').disabled=true;
  const account=user;
  try{
    await request('/api/kraken-raid/claim',{level:state.level});
    if(user!==account)return;
    raidClaimEpoch++;
    if(raidEntranceState?.victoryNotice?.level===state.level)raidEntranceState={...raidEntranceState,victoryNotice:null};
    renderRaidEntrance();
    $('ktRaidDialog').close();raidState=null;
    void refreshProfile();
  }catch(error){$('ktRaidStatus').textContent=raidCopy(error.message,'Could not claim the reward. Please try again.');}
  finally{claimingRaidVictory=false;const claim=$('ktRaidVictoryClaim');claim.disabled=claim.hidden;}
}
$('ktRaidVictoryClaim').onclick=()=>void receiveRaidVictoryPrize();
$('ktRaidOpen').onclick=()=>void openRaid();
$('ktRaidDialog').addEventListener('close',()=>clearInterval(raidClock));
async function sailRaid(coop){
  if(creating||resuming||online.view||online.busy)return;
  creating=true;$('ktRaidSail').disabled=$('ktRaidCoop').disabled=true;
  try {
    const view=await request('/api/kraken-raid',coop?{mode:'coop'}:{});
    $('ktRaidDialog').close();await watch(view);
  }catch(error){await refreshRaidDialog();$('ktRaidStatus').textContent=raidCopy(error.message,'Could not set sail. Try again.');}
  finally{creating=false;if($('ktRaidDialog').open&&raidState)renderRaidDialog();}
}
$('ktRaidSail').onclick=()=>void sailRaid(false);
$('ktRaidCoop').onclick=()=>void sailRaid(true);
document.addEventListener('table-language-change',()=>{if($('ktRaidDialog').open)renderRaidDialog();renderRaidHud();renderRaidEntrance();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshRaidEntrance();});
if(!isLesson){
  setInterval(()=>{if(!$('ktRaidDialog').open)void refreshRaidEntrance();},20000);
  setInterval(()=>{if(raidEntranceState?.open&&!raidEntranceOpen(raidEntranceState))renderRaidEntrance();},1000);
}
if(initialProfile?.raidPreview&&!code&&entry.get('raid')==='1')void openRaid();
