import {createRaidJackpotPresentation} from './raidJackpotPresentation.js?v=defeat-at-sea-winner-landing-1';
import {compactRaidCue,raidCueGuidance} from './raidCueCopy.js';
import {createRaidSchool} from './raidFishCues.js?v=3';
import {raidCampaignTitle,raidCampaignStory} from './raidCampaignCopy.js?v=harbor-recovery';
import {tabletopRelease} from './tableRelease.js?v=1';
import {cardSelectionCopy} from './cardSelectionCopy.js?v=magician-colors-v1';
import {selectionGuide} from './selectionGuide.js?v=magician-colors-v1';
import {christmasSlayerFlag} from './christmasPrizes.js?v=1-santa-secret-flag-v1-santa-painted-art-v1';
import {guideFirefly,lastCardGuide} from './guideFirefly.js?v=5-last-card-loop';
import {withdrawFieldPile} from './fieldPile.js?v=2-cpu-order';
import {doubloonSalvo} from './clearSalvo.js?v=2';
import { roleFlags, matchFlagCount, krakenSlayerFlag, crimsonKrakenSlayerFlag } from './roleFlags.js?v=raid-victory-flag-v1-tide-alpha-v1';
import { getCpuRosterEntry } from './cpuRoster.js?v=fixed-v2-official-names-v1';
import { getCpuPortrait } from './cpuPortraits.js?v=goby-webbed-v1-bundle-v160';
import { chooseKrakenAction } from './krakenAI.js?v=180-fool-after-number';
import { createKrakenLighting, isKrakenMove } from './krakenLighting.js?v=1-bundle-v160';
import { KRAKEN_ART, KRAKEN_ARMS, krakenArmForSeat, krakenDefeated } from './krakenEncounter.js?v=arms-v3-grips';
import { holidayGrips, tavernGrips } from './portraitGrips.js?v=santa-grips-v2';
import {humanDockWinner,playFinalDock} from './finalDock.js?v=2-christmas-prizes-v1-santa-secret-flag-v1-santa-painted-art-v1';
import {installFlagShop} from './flagShop.js?v=raid-victory-flag-v1-tide-alpha-v1-copy-v2-record-label';
import {captainBanner,onlineWinnerBanner,unlockBanner,findFlag,practiceFlag,crossedFlags} from './flagPresentation.js?v=raid-flags-v1-tide-alpha-v1';
import {backArt} from './cardBacks.js?v=1';
import {installShopStock} from './shopStock.js?v=10-fixed-balance-v1-lore-only-v2-almendra-shop-detail-title-v4-hull-range-v4-muzzles-v1-nameless-v1-canvas-v5-fleet-fresh-v2-ranger-weathered-v1-one-line-title-v1-ranger-flush-gap-v2-mast-flag-v1-crew-dialogue-v1-ocean-fullwidth-v1-role-voyages-v2-hull-clearance-v1-ship-pass-gate-v1-fleet-foley-v1-final-dock-v1-christening-grog-v1-whole-hand-grips-v2-pirate-code-v1-clear-salvo-v1-mighty-clear-v1-bundle-v160-christmas-prizes-v1-santa-painted-art-v1-ten-santa-wins-v1-raid-fleet-v1-short-copy-firepower-v1-english-audit-v1-ship-cache-v1';
import { createTableStaticLocale } from './tableMainStatic.js?v=6-christening-grog-v1-pirate-code-v1-mighty-clear-v1-bundle-v160-english-audit-v1';
import { translateTable as tr, translateTableTemplate as trf } from './tableLocale.js?v=english-audit-v1';
import { resolveTableLanguage, getTableLanguage, activeTableLanguage, setTableLanguage, formatScoreHan, localizedLabel, displayPlayerName } from './tableLocale.js?v=english-audit-v1';
import { createTutorialMode, tutorialIndex, tutorialNames } from './tutorialMode.js?v=skip-pass-v1';
import { FIRST_VOYAGE_KEY, firstVoyageDeck, collectVoyageLessons, preferVoyageEffect, voyageLessonCopy } from './firstVoyage.js?v=skip-pass-v1';
import { multiCutBeatMs, renderRuleProps, revealRuleProp, flashRuleProp, cancelRulePropAnimations } from './ruleProps.js?v=raid-rear-shoal-4';
import { installTavernMenu } from './tavernMenu.js?v=match-return-cpu-v1-full-locale-v1-christening-grog-v1-pirate-code-v1-mighty-clear-v1-bundle-v160-shop-fade-v1-harbor-v1';
import { tableSeatCues } from './turnOrder.js?v=field-owner-v1';
import { cardInspectDetails } from './cardAbility.js?v=174-dual-color';
import { installHandInspect } from './handInspect.js?v=hand-inspect-v1';
import { choiceFocusState, choiceTitle, renderChoiceFocus } from './choiceFocus.js?v=quiet-abilities-v2-almendra-christening-grog-v1-pirate-code-v1';
import { ABILITY, playAbility } from './abilityNames.js?v=pirate-ability-finish-han-v1-christening-grog-v1-pirate-code-v1';
import {deathReapBatches,DEATH_REAP_MS,fieldOmen,judgementOmen,showDeathReap} from './deathReap.js?v=5-reaping-group-v1';
import {ABILITY_FAN_TRANSFER_MS,ABILITY_TRANSFER_MS,KNIGHT_VANISH_MS,showAbilityTransfer,showKnightVanish,showElementalLanding} from './abilityTransfer.js?v=8-grave-candle-out-resurrection-choir-v1-placement-foley-v2-readable-card-zones';
import {DEVIL_SOUL_MS,showDevilSouls} from './devilSouls.js?v=1';
import {roleFace} from './roleCinematic.js?v=sites-role-timing-v1-cutin-chime-v1';
// Tarot Kingdom, table version: the screen. You sit at seat 0; the other seats are computer players.
import * as Rules from './rules.js?v=skip-pass-v1';
import { roleName as ruleRoleName, rolePlayHan } from './rules.js?v=skip-pass-v1';
import { arcanaTierForRating, HAN_CHIP, poolAmounts, startPoolRound, syncHanPool, settlePoolRound } from './roundPool.js?v=last-dealer-top-out-v1';
import { createMatch, ranking, seatHan, roundLabel, raidRoundProgress, settlementHanBreakdown, formatHanEntry } from './match.js?v=one-dealer-cycle-v1';
import { chooseAction, cpuActionDelay, isCpuOpening, CPU_OPENING_MS } from './ai.js?v=180-fool-after-number';
import { PIRATE_TAROT_ARTWORK_VERSION } from '../../assets/pirate-tarot/version.js?v=cup9-painterly-20261130-v1';
import * as Fx from './effects.js?v=field-pose-v1-coin-impact-v1-almendra-v1-special-title-v1-pass-display-v1-table-foley-v1-title-fit-v1-call-landing-v1-cutin-chime-v1-deal-retrieve-order-readable-card-zones';
import {releasedSuitLocks, specialRoleFoley} from './tableFoley.js?v=2';
import {specialRoleTitle} from './specialRoleTitles.js?v=1-pirate-code-v1';
import {raidImpactBeats,showRaidImpact,showRaidFlight,showRaidDamageNumber} from './raidImpact.js?v=raid-aim-v200';
import {createRoleLadder,replyGuide} from './roleLadder.js?v=180-fool-after-number';
import {layoutRole,makeRoleJuice} from './roleJuicePlan.js?v=173-death-1';
import {initShipShop,shipStock,showRoleShip,preloadShip,retireRoleShip,STARTER_SHIP_ID,currentShipId} from './roleShip.js?v=role-ship-v14-human-crew-almendra-top-title-v1-hull-range-v4-muzzles-v1-nameless-v1-canvas-v5-fleet-fresh-v2-ranger-weathered-v1-one-line-title-v1-ranger-flush-gap-v2-mast-flag-v1-ocean-fullwidth-v1-role-voyages-v2-hull-clearance-v1-ship-pass-gate-v1-fleet-foley-v1-final-dock-v1-christening-grog-v1-pirate-code-v1-clear-salvo-v1-mighty-clear-v1-role-names-v1-bundle-v160-play-v1-christmas-prizes-v1-santa-painted-art-v1-raid-lane-v1-english-audit-v1';
import {animateRole} from './roleJuice.js?v=173-death-1-ship-cache-v1';
import {roleCheers} from './cheerPlan.js?v=viewer-cheers-opponent-reply-v1';
import { previewCrowdPlan } from './roleCrowd.js?v=173-death-1';
import {roleAccentKey} from './roleAccents.js?v=173-death-1';
import { createMusic, BGM_PREFERENCE, RAID_MUSIC_KEY } from './bgm.js?v=raid-jackpot-v1-loop-frame';
import {showWorldHush} from './worldHush.js?v=1';
import * as Sfx from './sfx.js?v=deck-shot-sounds';
import {raidRushWaveDelayMs} from './raidRushTiming.js';
import {createRaidSceneAudioTracker} from './raidSceneAudio.js?v=3';
import {installRaidVortexPresentation} from './raidVortexPresentation.js?v=1';
import { updateAcquisition, updateTurns, queuedPassFieldKey } from './tableFeedback.js?v=4-queued-pass-field';
import { skipsViewer, showSelfSkip, nextSkipStamps, hasSkipPassStamp } from './selfSkip.js?v=4';
import { sortByNumber, displayHand, moveCard, installHandDrag } from './handOrder.js?v=suit-cycle-v1';
import { calculateRating, calculateKrakenRating, makeOpponents, RATING_RULES } from './rating.js?v=kraken-rated-v1';
import * as tableHostAdapter from './online.js?v=raid-collection-v2-next-raid-english-audit-v1-line-transfer-v2-home-news-fit-santa-v2-entry-v4-panel-lessons-ship-cache-v1';
import { resolveTableHost } from './tableHost.js?v=table-shared-core-v1';
import {guestName,guestSeatArt} from './roomInvite.js?v=1';
import { getAvatar, avatarImage, createLocalAvatar, fitOpponentFanWidth, avatarGripClip } from './avatarArt.js?v=raid-portrait-ready';
import { activeAvatarId, refreshHomeShopBalance } from './avatarShop.js?v=avatar-chip-rewards-v1-full-locale-v1-ship-stock-guest-v1-christening-grog-v1-whole-hand-grips-v2-pirate-code-v1-mighty-clear-v1-role-names-v1-bundle-v160-home-wallet-short-copy-english-audit-v1';
import { addPracticeRecords, readPracticeRecords, setupRoleRecords } from './roleRecords.js?v=173-death-1-record-label';
import { openingRoleName as ruleOpeningRoleName } from './roleRecordKey.js?v=173-death-1';

const refreshBaseLocale = createTableStaticLocale();
function refreshStaticLocale() {
    refreshBaseLocale();
    const en = activeTableLanguage() === 'en';
    const label = en ? 'Graveyard' : '墓地';
    const trigger = document.getElementById('ktGrave');
    trigger.setAttribute('aria-label', label);
    trigger.title = label;
    document.getElementById('ktGraveTitle').textContent = label;
    document.getElementById('ktGraveClose').setAttribute('aria-label', en ? 'Close graveyard' : '墓地を閉じる');
}
refreshStaticLocale();

const Music = createMusic({
    makeContext: () => new (window.AudioContext || window.webkitAudioContext)(),
    fetchAsset: url => fetch(url),
    hidden: () => document.hidden,
    read: () => localStorage.getItem(BGM_PREFERENCE),
    write: value => localStorage.setItem(BGM_PREFERENCE, value),
    base: new URL('../../assets/tarot-kingdom-table/bgm-v1/', import.meta.url)
});
let endingMusic = null;

let NAMES = ['あなた', 'カイ', 'ミナ', 'ロウ'];
const SUIT_NAME = { wand: 'ワンド', sword: 'ソード', cup: 'カップ', coin: 'ペンタクル' };
const MAJOR = ['愚者', '魔術師', '女教皇', '女帝', '皇帝', '法王', '恋人', '戦車', '力', '隠者', '運命', '正義',
    '吊人', '死神', '節制', '悪魔', '塔', '星', '月', '太陽', '審判', '世界'];
const ME = 0;
const krakenSeatArm = seat => match?.kraken && (!online.view?.raid || online.view.members[seat]?.cpu) ? krakenArmForSeat(seat,match.seats) : null;
const krakenSeatName = seat => {
    const arm = KRAKEN_ARMS[krakenSeatArm(seat)];
    return arm ? poolCopy(arm.ja,arm.en) : poolCopy('クラーケン','Kraken');
};
const cpuMemberAt = seat => {
    const member = online.view?.members?.[seat];
    return member?.cpu && getCpuRosterEntry(member.cpuRosterId) ? member : null;
};
const holidayOpponents = Object.freeze([
    null,
    {en:'Pirate Santa', file:'santa', eyes:[[110,45],[133,45]]},
    {en:'Red Nose', file:'red-nose', eyes:[[103,44],[131,43]]},
    {en:'Blue Nose', file:'blue-nose', tableVersion:4, eyes:[[106,45],[132,44]]},
]);
const holidayOpponent = seat => match?.christmasEvent ? holidayOpponents[online.view?.members?.[seat]?.christmasSeat] : null;
const holidayPortrait = (entry, atTable = false) => '/assets/tarot-kingdom-table/christmas-2026/' + entry.file + (atTable ? '-table-v' + (entry.tableVersion ?? 3) : '-cut-v2') + '.webp';
const nameAt = (seat, compact=false) => {
    const holiday = holidayOpponent(seat);
    if (holiday) return activeTableLanguage()==='en' ? (compact === true && holiday.file==='santa' ? 'Santa' : holiday.en) : NAMES[seat];
    if (seat !== ME && krakenSeatArm(seat)) return krakenSeatName(seat);
    const cpu = cpuMemberAt(seat);
    if (cpu) {
        const entry = getCpuRosterEntry(cpu.cpuRosterId);
        return activeTableLanguage()==='en' ? entry.nameEn : entry.name;
    }
    if (seat !== ME && guestSeat(seat)) return guestName(online.view.members[seat],activeTableLanguage()==='en');
    return seat === ME || !online.view || online.view.members?.[seat]?.cpu ? tr(NAMES[seat]) : displayPlayerName(NAMES[seat]);
};
const PORTRAIT_ART = 'assets/tarot-kingdom-table/tavern-v2';
const SEAT_PORTRAITS = { 1: 'rogue', 2: 'captain', 3: 'sailor' };
const OPPONENT_PORTRAIT_INK = {"avatar-0":[0.05,0.96406],"avatar-1":[0,1],"avatar-2":[0.01406,0.98125],"avatar-3":[0.02031,0.975],"avatar-4":[0,1],"avatar-5":[0.09375,0.90469],"avatar-6":[0.025,0.975],"avatar-7":[0.07344,0.92656],"avatar-8":[0.05937,0.83594],"avatar-9":[0.06406,0.93594],"avatar-10":[0.14063,0.86875],"avatar-11":[0.07813,0.92031],"avatar-12":[0.07813,0.92031],"avatar-13":[0.075,0.925],"avatar-14":[0.13906,0.86094],"avatar-15":[0.08438,0.91406],"avatar-16":[0.09844,0.90781],"avatar-17":[0.03831,0.98992],"avatar-18":[0.14531,0.85313],"avatar-19":[0.17969,0.90469],"avatar-20":[0.08281,0.91406],"avatar-21":[0.12656,0.86406],"captain":[0.14844,0.85469],"rogue":[0.07187,0.9625],"sailor":[0.025,1]};
const OPPONENT_FAN = { minWidth: 12, maxWidth: 21, portraitWidthRatio: 0.14, angleStep: 8, spacingRatio: 0.16, plateOverlap: 7 };
const HAND_FAN_ANGLE_STEP = 1.5;
const HAND_FAN_CURVE_STEP = 2;
const VISIBLE_FIELD_PLAYS = 6;
// Base CPU pacing is shared with the server. Field sweep and winning-card holds are separate.
const WIN_CARD_HOLD_MS = 3000;
let pendingAgari=null;
let pendingDock=null, cancelDock=null;
let pendingSpecialRole=null;
// Han at or above these values get a bigger presentation.
const BIG_HAN = 4;
const LEGEND_HAN = 10;

// Pirate Tarot artwork, as served for the rest of the app (same version and delivery revision, so the cache is shared).
const ART_QUERY = `?v=${PIRATE_TAROT_ARTWORK_VERSION}&delivery=20261025`;
import {selectedCardEffect} from './selectedCardEffect.js?v=skip-pass-v1';

const ART_SUIT = { wand: 'wand', sword: 'sword', cup: 'cup', coin: 'pentacle' };
const ART_FACE = { 11: 'page', 12: 'knight', 13: 'queen', 14: 'king', 15: '1' };
const artId = (card) => (card.major ? `major-${card.num}` : `${ART_SUIT[card.suit]}-${ART_FACE[card.num] || card.num}`);
const artUrl = (card, size) => `assets/pirate-tarot/${size}/${artId(card)}.webp${ART_QUERY}`;
const BACK_URL = `assets/pirate-tarot/back.webp${ART_QUERY}`;

import {firstCpuCardLesson, readCpuCardLessons, rememberCpuCardLesson} from './cpuCardCoach.js?v=174-dual-color';

const $ = (id) => document.getElementById(id);
const { online, send, sendAction, returnToLobby, waitForCpuPresentation } =
    resolveTableHost(document.documentElement.dataset.tabletopHost, tableHostAdapter);
const localPortrait = createLocalAvatar(BACK_URL);
let practiceAvatar = null;
let displayedOnlineVictory = null;
let displayedRaidTreasure = null;
let displayedRaidClockRetreat = null;
let privateDeckFish = null;
let washedDeckReveal=null;
let liveVictoryRound = null;
let restoredFinishedRound = null;
const resultIdentity = () => online.view ? `${online.view.code}:${match.played}` : match.round;
const displayedPracticeVictories = new WeakSet();
const seatShip = seat => {
    if (!online.view) return seat === ME ? undefined : null;
    const member=online.view.members[seat];
    return member?.cpu===false ? (member.shipId ?? STARTER_SHIP_ID) : null;
};
const seatFlag = seat => online.view ? findFlag(online.view.members[seat]?.flagId,online.view.code) : seat===ME ? practiceFlag() : null;
const guestSeat = seat => Number.isInteger(online.view?.members[seat]?.guestNumber);
const seatAvatar = seat => online.view ? (guestSeat(seat) ? null : getAvatar(online.view.members[seat]?.avatarId)) : seat === ME ? practiceAvatar : null;
const params = new URLSearchParams(location.search);
const krakenPreview = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) && params.get("kraken-preview") === "1" && !params.has("room") && !params.has("rating-preview");
const tutorialChapter = tutorialIndex(params);
const voyageParam = params.get('first-sail');
let voyage = null;
let tutorial = null;
const ratingPreview = params.has('rating-preview');
let playerRating = RATING_RULES.initial;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const seatObserver = new ResizeObserver((entries) => {
    for (const { target } of entries) { positionOpponentHand(target); fitOpponentName(target); }
});

const HINTS_KEY = 'tarot-kingdom-table:turn-hints';
let turnHints = false;
try { turnHints = localStorage.getItem(HINTS_KEY) === 'on'; } catch { /* Device storage can be blocked. */ }

let match = null;
let selected = new Set();
let manualHandOrder = null;
let arranging = false;
let movingCard = null;
let timer = 0;
const cpuCardStorage = (()=>{ try {return window.localStorage;} catch {return null;} })();
const cpuCardsExplained = readCpuCardLessons(cpuCardStorage);
let cpuCardPause = null;
function clearCpuCardPause() {
    if (!cpuCardPause) return;
    clearTimeout(cpuCardPause.reveal);
    cpuCardPause.light?.cancel();
    const previousFocus = cpuCardPause.previousFocus;
    const restoreFocus = document.activeElement === $('ktCpuCardDismiss');
    cpuCardPause = null;
    online.cardLessonPaused = false;
    $('ktCpuCardCoach').hidden = true;
    $('ktCpuCardText').textContent = '';
    delete $('ktTable').dataset.cpuCardLesson;
    if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
}
function placeCpuCardCoach() {
    const coach=$('ktCpuCardCoach');
    if (coach.hidden) return;
    const height=document.documentElement.clientHeight;
    const shown=[...$('ktFieldCards').querySelectorAll('.kt-field-top .kt-card')]
        .map(node=>node.getBoundingClientRect()).filter(rect=>rect.width>0 && rect.height>0);
    const cardBottom=Math.max(0,...shown.map(rect=>rect.bottom));
    const preferredTop=Math.max(height*.49,cardBottom+12);
    // Keep clear of both the face-up card and the lower action buttons.
    coach.style.setProperty('--kt-cpu-lesson-top', Math.min(height-coach.offsetHeight-12,preferredTop)+'px');
}
window.addEventListener('resize',placeCpuCardCoach,{passive:true});
function pauseForCpuCard(lesson) {
    clearTimeout(timer);timer=0;
    const pause = {round:match.round, room:online.view?.code, previousFocus:document.activeElement};
    cpuCardPause = pause;
    if (online.view) online.cardLessonPaused = true;
    $('ktTable').dataset.cpuCardLesson = '';
    const duration = render();
    // Stop the next move before animation. Leave the lesson open until dismissed.
    pause.reveal = setTimeout(()=>{
        if (cpuCardPause !== pause) return;
        if (!match || online.view?.code !== pause.room || (!online.view && match.round !== pause.round)) {
            clearCpuCardPause(); return;
        }
        const coach=$('ktCpuCardCoach'), line=$('ktCpuCardText'), card=lesson.card;
        const copy=poolCopy(...lesson.copy);
        coach.hidden=false;
        line.textContent=copy;
        const dismiss = $('ktCpuCardDismiss');
        dismiss.textContent=poolCopy('タップで再開','Tap to resume');
        placeCpuCardCoach();
        dismiss.focus({preventScroll:true});
        rememberCpuCardLesson(cpuCardsExplained, lesson.id, cpuCardStorage);
        if (lesson.also) rememberCpuCardLesson(cpuCardsExplained, lesson.also, cpuCardStorage);
        const field=$('ktFieldCards');
        const from=[...field.querySelectorAll('.kt-field-top [data-card]')].find(node=>node.dataset.card===card) ?? field;
        pause.light=guideFirefly(coach.querySelector('.kt-guide-firefly'),{from});
    },Math.min(650, Math.max(0, duration)));
}
function dismissCpuCardLesson() {
    const pause = cpuCardPause;
    if (!pause || $('ktCpuCardCoach').hidden) return;
    clearCpuCardPause();
    if (match && online.view?.code === pause.room) after();
}
// Consume the entire gesture, not just the press. A tap to close a hint
// must never also select a card, pass, or open another screen.
for (const type of ['pointerdown','pointerup','click']) document.addEventListener(type,event=>{
    if (!cpuCardPause) return;
    event.stopImmediatePropagation();
    if (type === 'click') {
        event.preventDefault();
        dismissCpuCardLesson();
    }
},true);
document.addEventListener('keydown',event=>{
    if (!cpuCardPause) return;
    const dismiss = $('ktCpuCardDismiss');
    if (event.key === 'Tab') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!$('ktCpuCardCoach').hidden) dismiss.focus({preventScroll:true});
    } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        dismissCpuCardLesson();
    } else if ((event.key === ' ' || event.key === 'Enter') && event.target !== dismiss) {
        event.preventDefault();
        event.stopImmediatePropagation();
    }
},true);
let pendingCpuAction = null;
let fieldSweep = null;
// The rules may commit forced passes in the play's own snapshot, before the first frame.
const pendingCpuPasses = new Map();
let skipStampSeats = [];
let pendingPassMessage = null;
let resultTimer = 0;
let resultRoundKey = null;
let cpuExitPrompt = false;
let fast = false;
let bossEntrance = null;
let openingBossDeal = null;
let releaseBossDeal = null;
const KRAKEN_ENTRANCE_MS = 3190;
const SANTA_ENTRANCE_MS = 2010;
const SANTA_SEEN_ROOM = "troy:kingdom-table:santa-entrance";
const krakenLighting = createKrakenLighting({setFlicker: on => $('ktApp').classList.toggle('is-kraken-flickering', on)});
const KRAKEN_SEEN_ROOM = 'troy:kingdom-table:kraken-entrance';
let seenEvents = 0;
let hint = '';
let rejectedSelection = null;
let acquisition = null;
let turnFeedback = null;
let feedbackGeneration = 0;
let propVisibilityGeneration = 0;
let fieldKey = '';
let zoomTrigger = null;
let inspectTrigger = null;
let graveTrigger = null;
// Where your played cards were in the hand, so they can fly from there to the field.
let playOrigins = new Map();

// `?seed=` fixes the shuffle so a hand can be replayed.
function makeRng(salt = 0) {
    if (!params.has('seed')) return Math.random;
    let seed = (Number(params.get('seed')) ^ salt) >>> 0;
    return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
}

const tableLanguage = () => resolveTableLanguage(getTableLanguage(), navigator.languages?.[0] || navigator.language);
const roleName = role => localizedLabel(ruleRoleName(role), tableLanguage());
const openingRoleName = parity => localizedLabel(ruleOpeningRoleName(parity), tableLanguage());
const justiceName = () => localizedLabel(tr('パイレーツ・コード'), tableLanguage());
const temperanceName = () => tr(ABILITY.clearance);

const rankText = card => !card.major && card.num === 15 ? 'A' : String(card.num);
const cardName = (card) => (card.major ? trf`大札${card.num} ${tr(MAJOR[card.num])}` : (tableLanguage() === 'en' ? rankText(card) + ' of ' + tr(SUIT_NAME[card.suit]) : SUIT_NAME[card.suit] + 'の' + rankText(card)));
const sortHand = sortByNumber;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function artImage(src, className) {
    const image = el('img', className);
    image.src = src;
    image.alt = '';
    image.decoding = 'async';
    image.draggable = false;
    // The rank overlay stays readable if the picture cannot load.
    image.addEventListener('error', () => image.remove(), { once: true });
    return image;
}

// Fill the frame with artwork and keep only a compact rank over its top-left corner.
function cardNode(card, tag = 'div') {
    const node = el(tag, 'kt-card');
    node.dataset.suit = card.major ? 'major' : card.suit;
    // Use the rule engine's suit membership, including the magician's four suits.
    const suits = Rules.suitsOf(card);
    node.dataset.suits = suits.join(' ');
    node.dataset.suitCount = String(suits.length);
    node.dataset.card = card.id;
    const image = artImage(artUrl(card, 'thumbs'), 'kt-card-art');
    image.width = 160;
    image.height = 240;
    const rank = el('span', 'kt-card-rank');
    const value = el('span', 'kt-card-value');
    if (card.major && card.num >= 16 && card.num <= 19) {
        value.append(el('span', 'kt-card-major-digit', '1'), String(card.num % 10));
    } else value.textContent = rankText(card);
    rank.append(value);
    node.append(image, rank);
    if (tag === 'button') node.type = 'button';
    node.setAttribute('aria-label', cardName(card));
    node.title = cardName(card);
    return node;
}

function openZoom(card, trigger) {
    const zoom = $('ktZoom');
    zoomTrigger = trigger;
    const name = cardName(card);
    zoom.replaceChildren(artImage(artUrl(card, 'cards'), 'kt-zoom-art'), el('span', 'kt-zoom-name', name));
    zoom.setAttribute('aria-label', trf`${name}を閉じる`);
    zoom.hidden = false;
    zoom.focus({ preventScroll: true });
}

// A public card you can tap to see the full artwork.
function zoomableCard(card) {
    const node = cardNode(card, 'button');
    node.classList.add('is-zoomable');
    node.setAttribute('aria-label', trf`${cardName(card)}を大きく見る`);
    node.addEventListener('click', () => openZoom(card, node));
    return node;
}

function closeZoom() {
    $('ktZoom').hidden = true;
    const fallback = !$('ktGraveDialog').hidden ? $('ktGraveClose')
        : !$('ktDialog').hidden ? $('ktDialogActions').querySelector('button')
        : $('ktFieldCards').querySelector('button');
    (zoomTrigger?.isConnected ? zoomTrigger : fallback)?.focus({ preventScroll: true });
    zoomTrigger = null;
}

function openHandInspector(card, trigger) {
    const dialog = $('ktHandInspector');
    const details = $('ktInspectDetails');
    const { effects, flavor } = cardInspectDetails(card);
    inspectTrigger = trigger;
    $('ktInspectTitle').textContent = cardName(card);
    $('ktInspectArt').replaceChildren(artImage(artUrl(card, 'cards'), 'kt-inspect-image'));
    const rows = el('dl', 'kt-inspect-effects');
    for (const { label, text } of effects) {
        const row = el('div', 'kt-inspect-row');
        row.append(el('dt', 'kt-inspect-label', localizedLabel(label, tableLanguage()) + '：'), el('dd', 'kt-inspect-effect', text));
        rows.append(row);
    }
    details.replaceChildren(effects.length ? rows : el('p', 'kt-inspect-effect', tr('固有効果なし')));
    if (flavor) details.append(el('p', 'kt-inspect-flavor', flavor));
    dialog.showModal();
    details.scrollTop = 0;
}

$('ktInspectClose').addEventListener('click', () => $('ktHandInspector').close());
$('ktHandInspector').addEventListener('close', () => {
    if ($('ktHandInspector').open) return;
    const fallback = !$('ktDialog').hidden ? $('ktDialogActions').querySelector('button')
        : !$('ktGraveDialog').hidden ? $('ktGraveClose') : $('ktHand').querySelector('button') ?? $('ktArrange');
    (inspectTrigger?.isConnected && $('ktDialog').hidden && $('ktGraveDialog').hidden
        ? inspectTrigger : fallback)?.focus({ preventScroll: true });
    inspectTrigger = null;
});

function resetPassPresentation() {
    pendingCpuPasses.clear();
    skipStampSeats = [];
    pendingPassMessage = null;
}
function resetDrawFeedback() {
    resetPassPresentation();
    acquisition = null;
    turnFeedback = null;
    feedbackGeneration++;
    $("ktSelfSkipNotice").textContent = "";
    for (const node of document.querySelectorAll('[data-kt-feedback]')) delete node.dataset.ktFeedback;
}

const drawnCard = () => match.round.players[ME].hand.find(card => card.id === acquisition?.id);
const acquiredCardLabel = () => ({ give: tr('受け取った札'), devilCardTransfer: tr('交換で受け取った札'),
    exchange: tr('交換で引いた札'), retrieve: tableLanguage()==='ja'?'回収した札':'Recovered card' })[acquisition?.source] ?? tr('引いた札');

function describe(event) {
    const who = event.by === undefined ? '' : nameAt(event.by);
    const dramatic = (event.type === 'cut' || event.type === 'back' || event.type === 'clear') ? namedConsequence(match?.round.events ?? [], event) : null;
    switch (event.type) {
    case 'deal': return tr('最初の手札を配りました');
    case 'start': return trf`最初の場札は ${cardName(event.cards[0])}`;
    case 'play': {
        if (event.kind === 'call') return trf`${who} がコール：${roleName(event.role)}`;
        if (event.kind === 'role') return trf`${who} が ${roleName(event.role)}`;
        return trf`${who} が ${event.cards.map(cardName).join(tableLanguage() === 'en' ? ', ' : '、')}`;
    }
    case 'pass': return trf`${who} はパス`;
    case 'draw': return event.by === ME && drawnCard() ? trf`引いた札：${cardName(drawnCard())}` : trf`${who} が1枚引いた`;
    case 'cede': return trf`${who} は初手を出せず、親を渡した`;
    case 'clear': return trf`${dramatic ? tr(dramatic.label) + '：' : ''}場が流れ、${who} が親`;
    case 'han': return trf`${who} の${roleName(event.role)}が通って +${event.add}Đ`;
    case 'justiceHan': return `${who}：${justiceName()} +${formatScoreHan(event.add, tableLanguage())}`;
    case 'temperanceHan': return `${who}：${temperanceName()} +${formatScoreHan(event.add, tableLanguage())}`;
    case 'tripletHan': return `${who}：${localizedLabel(tr('スリーカード'), tableLanguage())} +${formatScoreHan(event.add, tableLanguage())}`;
    case 'fiveCardFinishHan': return `${who}：${localizedLabel(tr('フルセイル'), tableLanguage())} +${formatScoreHan(event.add, tableLanguage())}`;
    case 'majorClear': return trf`${who} の大札${event.num}が場を流して +${event.add}Đ`;
    case 'exchange': return event.by === ME && drawnCard() ? trf`交換で引いた札：${cardName(drawnCard())}` : trf`${who} が手札1枚を捨てて交換`;
    case 'devil': return trf`${who} の悪魔が通って +${event.add}Đ`;

    case 'back': return dramatic ? tr(dramatic.label) + (event.on ? tr('：強弱が逆に') : tr('：強弱を元に戻す')) : event.on ? tr('11バック：強弱が逆に') : tr('11バック解除');
    case 'lock': return trf`スートロック：${Rules.lockSuits(event.suit).map(suit => tr(SUIT_NAME[suit])).join('・')}`;
    case 'unlock': return tr('ロック解除');
    case 'reset': return temperanceName() + tr('：効果をリセット');
    case 'cut': return dramatic ? tr(dramatic.label) + tr('：場を確実に流す') : tr('8カット：中央の8を奪うかパス');
    case 'skip': {
        const count = trf`スキップ ${event.count}人`;
        return isGrogSkip(match?.round.events ?? [], event) ? tr(ABILITY.grog) + '：' + count : count;
    }
    case 'deathSwapStart': return trf`${who} が${event.devil ? tr(ABILITY.devil) : tr('死神の交換')}を発動`;
    case 'deathSwapComplete': return (event.devil ? tr(ABILITY.devil) : tr('死神の交換')) + tr('が終了');
    case 'deathDecree': return trf`${tr(ABILITY.death)}：${nameAt(event.from)} が${cardName(event.card)}を捨てた`;
    case 'devilCardTransfer': return event.from===ME&&event.card ? poolCopy(`${cardName(event.card)} を ${nameAt(event.to)} へ`,`Sent ${cardName(event.card)} to ${nameAt(event.to)}`) : '';
    case 'devilHanTransfer': return trf`悪魔：${nameAt(event.from)} から ${who} へ1Đ`;
    case 'give': return event.by===ME&&event.card ? poolCopy(`${cardName(event.card)} を ${nameAt(event.to)} へ`,`Sent ${cardName(event.card)} to ${nameAt(event.to)}`) : event.by===ME||event.to===ME ? trf`${tr(ABILITY.hang)}：${who} が ${nameAt(event.to)} に手札1枚を渡した` : '';
    case 'trash': return event.toGrave&&event.card?poolCopy(`${who} が ${cardName(event.card)} を墓地へ`,`${who} discarded ${cardName(event.card)}`):trf`${who} が手札1枚を除外`;
    case 'retrieve': return event.card?poolCopy(`${who} が ${cardName(event.card)} を回収`,`${who} recovered ${cardName(event.card)}`):trf`${tr(ABILITY.resurrection)}：${who} が ${nameAt(event.from)} の墓地から1枚回収`;
    case 'win': return event.openingWin ? trf`${who} の${openingRoleName(event.openingWin)}` : event.method === 'give' ? trf`${who} が札を渡して上がり` : event.method === 'trash' ? (match?.round.lastPlay?.toGrave?poolCopy(`${who} が捨てて上がり`,`${who} went out by discarding`):trf`${who} が除外で上がり`) : trf`${who} が上がり${event.lastCardHan ? trf`：切札 +${event.lastCardHan}Đ` : ''}`;
    case 'drawn': return tr('全員が出せず、引き分け');
    default: return '';
    }
}

function seatSlots() {
    return match.seats === 4
        ? [[1, $('ktSeatRight')], [2, $('ktSeatTop')], [3, $('ktSeatLeft')]]
        : [[1, $('ktSeatRight')], [2, $('ktSeatLeft')]];
}

function seatRoleFace(seat) {
    if (guestSeat(seat)) return null;
    const holiday = holidayOpponent(seat);
    if (holiday) return {src:holidayPortrait(holiday),height:560,eyes:holiday.eyes};
    const cpu = cpuMemberAt(seat);
    if (cpu) {
        const visual = getCpuPortrait(cpu.cpuRosterId);
        return visual?.tavern ? roleFace(null, visual.tavern, PORTRAIT_ART) : null;
    }
    return roleFace(seatAvatar(seat), SEAT_PORTRAITS[seat], PORTRAIT_ART);
}

function badges(seat) {
    const round = match.round;
    const host = el('span', 'kt-badges');
    if (seat === ME && round.dealer === seat) host.append(el('span', 'kt-badge-dealer', tr('親')));
    const passed = round.passed.includes(seat);
    if (hasSkipPassStamp(round, seat, match.seats) || (!passed && skipStampSeats.includes(seat))) {
        const stamp = el('span', 'kt-pass-stamp kt-skip-stamp', 'SKIP');
        stamp.dataset.seatCue = 'skip';
        stamp.lang = 'en';
        host.append(stamp);
    } else if (passed && !pendingCpuPasses.has(seat)) {
        const pass = seatPlate(seat)?.querySelector('[data-seat-cue="pass"]') || el('span', 'kt-pass-stamp', 'PASS');
        pass.lang = 'en';
        pass.dataset.seatCue = 'pass';
        host.append(pass);
    }
    return host;
}

const poolCopy = (ja, en) => tableLanguage() === 'en' ? en : ja;
const raidJackpot = createRaidJackpotPresentation({
    table:$('ktTable'),scene:$('ktRaidScene'),field:$('ktTable').querySelector('.kt-field'),
    header:$('ktTable').querySelector('.kt-bar-status'),copy:poolCopy,
    moving:()=>Fx.moving()&&!reducedMotion(),sound:Sfx.playRaidJackpotCue,onMusic:()=>syncTableAudio()
});
const COMPETITIVE_CUE={
    wave:{hint:['札の音に波音が混じった。','A wave rustled over the card.'],call:['大波だ！ 5で手番を飛ばせ！','Big wave! Skip with a 5!'],success:['荒波を乗り越えた','Cleared the wave'],miss:['荒波で油を失った','The wave cost you oil']},
    rush:{hint:['クラーケンが片目を閉じた。','The Kraken closed one eye.'],call:['突撃だ！ 8カットか5枚役で止めろ！','Charge! Cut with an 8 or play five!'],success:['クラーケンがひるんだ！','The Kraken recoiled!'],miss:['大波だ！ クラーケンが迫る','A huge wave! The Kraken closed in']},
    undertow:{hint:['海面の下を魚影が走った。','Fish shadows darted beneath the surface.'],call:['渦だ！ 11バックで潮を返せ！','Whirlpool! Reverse the tide with an 11!'],success:['潮が返った','The tide turned'],miss:['この局のポイントが流された','The pot for this round washed away']},
    school:{hint:['甲板に魚が跳ね上がった。','A fish jumped onto your deck.'],success:['ロック成功！ 油を回収','Lock succeeded! Oil recovered'],miss:['魚が海に戻った','The fish slipped back into the sea']},
};
function levelTwoLine(event){
    const names={eyes:['両目を狙え！ 赤で右、黄で左！','Aim for both eyes! Red right, yellow left!'],
        arms:event.target==='rightArm'?['右腕を狙え！ 青だ！','Aim for the right arm! Blue!']:['左腕を狙え！ 緑だ！','Aim for the left arm! Green!'],
        rush:['突進だ！ 8カットか5枚役で止めろ！','Charge! Stop it with an 8-cut or five!'],
        wave:['大波だ！ 5でかわせ！','Big wave! Dodge with a 5!'],
        undertow:['渦だ！ 油消費2倍。11バックか大札20！','Whirlpool! Double oil. Reverse with 11 or play Major 20!']};
    if(event.state==='pending'){
        if(event.kind==='eyes'&&event.eyes?.length===1)
            return event.eyes[0]==='rightEye'?poolCopy('あと左目だ！ 黄色！','Left eye next! Yellow!'):poolCopy('あと右目だ！ 赤！','Right eye next! Red!');
        return poolCopy(...names[event.kind]);
    }
    if(event.state==='great'){
        if(['eyes','arms','rush'].includes(event.kind)){
            if(event.stagger)return poolCopy('ひるんだ！ 白札で追撃！','Staggered! Follow up with a white card!');
            return event.kind==='eyes'?poolCopy('両目に命中！','Both eyes hit!'):poolCopy('攻撃を止めた！','Attack stopped!');
        }
        return event.kind==='undertow'?poolCopy('クラーケンが浮上した','The Kraken surfaced'):poolCopy('大波をかわした！','Dodged the wave!');
    }
    return event.kind==='wave'?poolCopy('大波で油を失った','The wave cost you oil'):
        event.kind==='undertow'?poolCopy('クラーケンが浮上した','The Kraken surfaced'):'';
}
function competitionLine(raid,event,color){
    if(event?.lv2)return levelTwoLine(event);
    if(event?.afterRush){
        if(event.state==='pending')return poolCopy('クラーケンが近づいた！ 大波は5でかわせ！','The Kraken closed in! Dodge the wave with a 5!');
        if(event.state==='great')return poolCopy('大波をかわした！','Dodged the wave!');
        if(event.state==='missed')return poolCopy('大波が甲板を洗った！','The wave swept the deck!');
    }
    const copy=COMPETITIVE_CUE[event?.kind];
    if(event?.state==='great'&&event.kind==='school'&&event.matching)return poolCopy('同じ色でロック！ 油がたっぷり戻った','Matching suit locked! Recovered extra oil');
    if(event?.state==='great'&&copy)return (event.early?poolCopy('先読み成功！ ','Early counter! '):'')+poolCopy(...copy.success)+(event.crewReady?poolCopy('・連携準備',' · Crew ready'):'');
    if(event?.state==='missed'&&copy)return poolCopy(...copy.miss);
    if(event?.state==='pending'&&!event.previewing&&copy){
        if(event.kind==='school')return poolCopy(`${color[2]}魚だ！ ロックで全員の油回復`,`A ${color[1]} deck fish! Lock to recover oil.`);
        return poolCopy(...copy.call);
    }
    return '';
}
const RAID_CUE_COLORS={
    wand:['赤','Red','赤い'],cup:['青','Blue','青い'],sword:['緑','Green','緑の'],coin:['黄','Yellow','黄色い'],
};
let raidBellSeen=null;
// Fresh wins take the instruction lane briefly. A banked JP never masks
// later event instructions, including in restored/reconnected voyages.
let raidJPFlash=null, raidJPReplyTimer=null;
function raidJPOverlay(raid,scene){
    const jp=raid?.jackpot, scope=online.view?.code;
    const valid=!!scope&&['pending','won','missed'].includes(jp?.state);
    if(!valid||raidJPFlash?.scope!==scope){
        clearTimeout(raidJPReplyTimer);
        raidJPFlash={scope,state:null,until:0};
    }
    if(valid&&jp.state==='won'&&raidJPFlash.state==='pending'){
        raidJPFlash.until=performance.now()+2600;
        clearTimeout(raidJPReplyTimer);
        raidJPReplyTimer=setTimeout(()=>{
            if(match&&online.view?.code===scope)syncRaidEncounter(online.view.raid,raidRoundProgress(match));
        },2700);
    }
    raidJPFlash.state=valid?jp.state:null;
    // Show a pending challenge and a *new* win, not permanent fireworks.
    const show=valid&&(jp.state==='pending'||(jp.state==='won'&&performance.now()<raidJPFlash.until));
    if(show){scene.dataset.jackpot=jp.previewing?'hint':jp.state;scene.dataset.jackpotStage=String(jp.stage??0);}
    else{delete scene.dataset.jackpot;delete scene.dataset.jackpotStage;}
    return show?jp:null;
}
const compactRaidInstructions=window.matchMedia('(max-width:480px), (max-height:650px)');
function currentRaidCueContext(raid,progress){
    const event=raid?.encounter&&raid.encounter.round===progress?.number?raid.encounter:null;
    const color=RAID_CUE_COLORS[event?.suit]??['予告色','target color','光る'];
    const round=match?.round;
    return {event,color,back:round?.back,locked:!!round?.lock,
        solo:!raid?.coop,canSteal:round?.field?.kind==='normal'&&round.field.count===1};
}
function raidFooterGuidance(){
    if(!compactRaidInstructions.matches)return '';
    const raid=online.view?.raid;
    if(!raid)return '';
    const ctx=currentRaidCueContext(raid,raidRoundProgress(match));
    if(raid.competitive)return ''; // Show one call beneath the field, never a duplicate in the footer.
    const line=raidCueGuidance(ctx.event,{...ctx,jp:raid.jackpot},poolCopy);
    return (raid.jackpot?.state==='pending'&&line.jackpot)||
        (['pending','partial','great'].includes(ctx.event?.state)?line.ordinary:'');
}
const trackRaidSceneSound=createRaidSceneAudioTracker();
installRaidVortexPresentation($('ktRaidScene'),Sfx.playRaidSceneCue);
const raidReducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const raidSceneRoot=$('ktRaidScene').parentElement;
raidSceneRoot.style.setProperty('--raid-rush-wave-lead',raidRushWaveDelayMs(false)+'ms');
raidSceneRoot.style.setProperty('--raid-rush-wave-reduced-lead',raidRushWaveDelayMs(true)+'ms');
let barrelPresentation=null;
function syncBarrelPresentation(raid,progress){
    const art=$('ktRaidBarrel'), mission=raid?.barrel;
    if(!mission||mission.round!==progress?.number||raid.departed||raid.clockExpired){
        clearTimeout(barrelPresentation?.timer);barrelPresentation=null;
        art.hidden=true;delete art.dataset.state;return '';
    }
    const code=online.view?.code;
    if(!barrelPresentation||barrelPresentation.code!==code||barrelPresentation.id!==(mission.id??mission.round)){
        clearTimeout(barrelPresentation?.timer);
        barrelPresentation={code,id:mission.id??mission.round,seenPending:false,celebrate:false};
    }
    const state=barrelPresentation;
    if(mission.state==='pending')state.seenPending=true;
    else if(['great','swept'].includes(mission.state)&&state.seenPending&&!state.timer){
        state.celebrate=true;
        // This receipt is personal: the same pickup can fill one lamp and leave another at cap.
        const received=mission.refueled ?? mission.oilMl>0;
        if(mission.state==='great' && received && Fx.active() && !document.hidden){
            const flame=$('ktRaidOil').querySelector('.kt-raid-oil-flame');
            const frames=Fx.moving()
                ?[{scale:'1',filter:'brightness(1)'},{offset:.27,scale:'1.2 1.55',filter:'brightness(1.7)'},
                  {scale:'1',filter:'brightness(1)'}]
                :[{filter:'brightness(1.6)'},{filter:'brightness(1.6)'}];
            flame.animate(frames,{id:'kt-barrel-refuel',duration:680,easing:'ease-out'});
        }
        state.timer=setTimeout(()=>{
            if(barrelPresentation!==state)return;
            state.celebrate=false;
            if(match&&online.view?.code===code)syncRaidEncounter(online.view.raid,raidRoundProgress(match));
        },3400);
    }
    art.hidden=mission.state!=='pending'&&!state.celebrate;
    art.dataset.state=mission.state;
    if(mission.state==='swept'){
        art.dataset.sweptBy=mission.sweptBy;
        return state.celebrate?poolCopy('漂流樽が流された','The barrel was swept away'):'';
    }
    delete art.dataset.sweptBy;
    if(mission.state==='pending')return poolCopy('漂流樽だ！ ペアで拾えるぞ','Barrel adrift! Play a pair to salvage it');
    if(!state.celebrate)return '';
    const oil=mission.oilMl>0?poolCopy(` 油 +${mission.oilMl}`,` · Oil +${mission.oilMl}`):'';
    const pot=mission.points>0?poolCopy(` 賞金 +${mission.points}pt`,` · Pot +${mission.points} pt`):'';
    return poolCopy('樽を回収！','Barrel salvaged!')+oil+pot;
}
function syncRaidEncounter(raid,progress) {
    const competitive=!!raid?.competitive&&!raid.departed&&!raid.clockExpired;
    Sfx.prepareRaidSceneAudio(competitive,Boolean(raid));
    for (const cue of trackRaidSceneSound(online.view?.code,competitive?raid:null,progress?.number))
        if(cue!=='jp-open'&&cue!=='jp-win')Sfx.playRaidSceneCue(cue);
    const scene=$('ktRaidScene'), notice=$('ktRaidSurge');
    const event=raid?.encounter;
    const here=event?.kind && event.round===progress?.number;
    const state=here ? event.state : raid?.surge==='approaching'?'pending':raid?.surge?'great':raid?.omen?'omen':null;
    const kind=here ? event.kind : state==='omen'?'omen':state?'surge':null;
    if(progress)scene.dataset.approach=String(progress.number);
    else delete scene.dataset.approach;
    if(raid?.surge)scene.dataset.surge=raid.surge;
    else delete scene.dataset.surge;
    const jp=raidJPOverlay(raid?.competitive?null:raid,scene);
    const pot=$('ktRaidPot');
    const potText=raid?.competitive&&raid.jackpot?.state!=='active'&&!raid.roundAward&&raid.roundPot>0?poolCopy(`この局の賞金 ${raid.roundPot}pt`,`Round pot ${raid.roundPot}pt`):'';
    if(pot.textContent!==potText)pot.textContent=potText;
    pot.hidden=!potText;
    const enemy=raid?.enemyOmen;
    if(enemy==='closing'||enemy==='stirring')scene.dataset.enemyOmen=enemy;
    else delete scene.dataset.enemyOmen;
    const preview=!!here&&event.previewing===true&&state==='pending';
    if(preview)scene.dataset.forecast='hint';else delete scene.dataset.forecast;
    const hintSpeech=$('ktRaidHintSpeech');
    const color=RAID_CUE_COLORS[event?.suit]??['予告色','target color','光る'];
    const previewSounds={
        surge:['クラーケンが震えた。','The Kraken stirred.'],current:['左向きの魚影が見えた。','A fish shadow moved left.'],
        eye:['クラーケンが片目を閉じた。','The Kraken closed one eye.'],bell:['船の鐘が揺れた。','The ship bell swung.'],
        gold:['波間が金色に光った。','Gold glinted in the waves.'],lamps:['船べりに消えた灯りが並んだ。','Unlit lamps appeared by the rail.'],
        still:['波が静まった。','The sea fell calm.'],
    };
    const spoken=preview&&raid?.competitive&&event?.kind!=='school'&&COMPETITIVE_CUE[event?.kind]
        ?poolCopy(...COMPETITIVE_CUE[event.kind].hint)
        :preview&&event?.privateDeck
        ?poolCopy(`甲板に${color[2]}魚。`,`A ${color[1]} fish landed on your deck.`)
        :preview&&previewSounds[kind]?poolCopy(...previewSounds[kind])
        :jp?.previewing?poolCopy('海に細い金色の筋。','A thin golden streak appeared at sea.')
        :preview||enemy?poolCopy('海に変化の気配。','A change is stirring at sea.'):'';

    if(hintSpeech.textContent!==spoken)hintSpeech.textContent=spoken;
    if((kind==='current'||kind==='undertow')&&state==='pending'){
        const shoal=scene.querySelector('.kt-raid-current-hint');
        if(!shoal.firstChild)shoal.append(createRaidSchool());
    }
    const active=['pending','partial','great','omen'].includes(state);

    const lights=$('ktRaidEventLights');
    lights.hidden=kind!=='lamps'||!active;
    if(!lights.hidden){
        const count=event.crew??0, lit=event.lit??0;
        if(lights.childElementCount!==count)lights.replaceChildren(...Array.from({length:count},()=>el('i')));
        [...lights.children].forEach((v,i)=>v.classList.toggle('is-lit',i<lit));
    }
    scene.dataset.raidLevelTwo=String(raid?.levelTwoRules===true);
    if(competitive&&raid.krakenPose)scene.dataset.krakenPose=raid.krakenPose;
    else delete scene.dataset.krakenPose;
    scene.toggleAttribute('data-raid-stagger',!!event?.stagger);
    const hitEyes=event?.eyes??event?.otherEyes??[];
    for(const eye of ['rightEye','leftEye'])scene.toggleAttribute('data-'+(eye==='rightEye'?'right':'left')+'-eye-landed',hitEyes.includes(eye));
    scene.toggleAttribute('data-raid-submerged',event?.lv2===true&&kind==='undertow'&&state==='pending');
    if(kind)scene.dataset.encounter=kind;else delete scene.dataset.encounter;
    if(state)scene.dataset.encounterState=state;else delete scene.dataset.encounterState;
    if(event?.suit)scene.dataset.encounterSuit=event.suit;else delete scene.dataset.encounterSuit;
    notice.dataset.state=state==='great'?'stopped':state;
    if(kind==='bell'&&state==='pending'){
        const key=online.view?.code+':'+(event.id??event.round);
        if(raidBellSeen!==key){raidBellSeen=key;Sfx.playRaidBell();}
    }
    const ctx=currentRaidCueContext(raid,progress);
    const {ordinary,jackpot}=raidCueGuidance(ctx.event,{...ctx,jp},poolCopy);
    const main=$('ktRaidCueAction'), side=$('ktRaidCueJackpot');
    const compact=compactRaidInstructions.matches;
    const fish=raid?.deckFish;
    const fishShown=fish&&fish.round===progress?.number&&washedDeckReveal?.id===fish.id&&washedDeckReveal?.ready;
    const fishNotice=fishShown&&(!ctx.event||ctx.event.state==='missed')&&raid.jackpot?.state!=='active';
    const barrelLine=syncBarrelPresentation(raid,progress);
    const normalLine=fishNotice?competitionLine(raid,fish,RAID_CUE_COLORS[fish.suit]):competitionLine(raid,ctx.event,ctx.color);
    const hazardNeedsAttention=(ctx.event?.state==='pending'&&!ctx.event.previewing)||ctx.event?.state==='missed';
    const showBarrel=!!barrelLine&&!hazardNeedsAttention&&!fishNotice&&raid?.jackpot?.state!=='active';
    if(showBarrel)notice.dataset.state=$('ktRaidBarrel').dataset.state==='great'?'stopped':'barrel';
    const broadsideCall=raid?.broadsideReady&&ctx.event?.kind!=='undertow'?poolCopy('白札で一斉砲撃！','White card for a broadside!'):'';
    const primary=raid?.competitive?(showBarrel?barrelLine:normalLine||broadsideCall):(compactRaidCue(ctx.event,{...ctx,jp},poolCopy)||ordinary||jackpot);
    const detail=ordinary&&jackpot?jackpot:ordinary||jackpot;
    const carriedWave=ctx.event?.wavePending?levelTwoLine({kind:'wave',state:'pending'}):'';
    const carriedOther=ctx.event?.other?levelTwoLine({kind:ctx.event.other,state:'pending',target:ctx.event.otherTarget,eyes:ctx.event.otherEyes}):'';
    const secondary=carriedWave||carriedOther||(broadsideCall!==primary&&!primary.includes(poolCopy('白札','White card'))?broadsideCall:'')||(raid?.competitive?(!showBarrel&&barrelLine&&raid.jackpot?.state!=='active'?($('ktRaidBarrel').dataset.state==='pending'?poolCopy('樽：ペアで回収','Barrel: play a pair'):barrelLine):''):!compact&&detail!==primary?detail:'');
    notice.dataset.compact=compact?'true':'false';
    notice.hidden=!primary;
    if(main.textContent!==primary){
        main.textContent=primary;
        if(primary&&Fx.moving()&&!document.hidden){
            notice.getAnimations().forEach(animation=>animation.cancel());
            notice.animate([{opacity:.42,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],
                {duration:240,easing:'cubic-bezier(.2,.62,.34,1)'});
        }
    }
    if(side.textContent!==secondary)side.textContent=secondary;
    side.hidden=!secondary;
    requestRaidCommentaryFit();
}
// Keep the call in one breath: fit only when copy or lane width changes.
let raidCueFitKey='',raidCueFitFrame=0;
function requestRaidCommentaryFit(){
    if(raidCueFitFrame)return;
    raidCueFitFrame=requestAnimationFrame(()=>{
        raidCueFitFrame=0;
        const notice=$('ktRaidSurge');
        if(notice.hidden)return;
        const lane=notice.parentElement;
        const key=lane.clientWidth+':'+window.innerWidth+':'+notice.textContent+':'+$('ktRaidCueJackpot').hidden;
        if(key===raidCueFitKey)return;
        raidCueFitKey=key;notice.style.removeProperty('font-size');
        const style=getComputedStyle(notice),base=parseFloat(style.fontSize);
        const pad=parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);
        const room=notice.clientWidth-pad;
        // content-box width of the actual inline runs, including the JP separator
        const range=document.createRange();range.selectNodeContents(notice);
        const text=range.getBoundingClientRect().width;
        if(room>0&&text>room)notice.style.fontSize=(Math.floor(base*(room-.5)/text*10)/10)+'px';
    });
}
const raidCueLane=$('ktRaidSurge').parentElement;
if('ResizeObserver' in window)new ResizeObserver(requestRaidCommentaryFit).observe(raidCueLane);
window.addEventListener('resize',requestRaidCommentaryFit);
document.fonts?.ready.then(()=>{raidCueFitKey='';requestRaidCommentaryFit();});
function positionPrivateDeckFish() {
    const node=privateDeckFish?.node;
    if(!node?.isConnected)return;
    const hand=$('ktHand'), deck=node.parentElement;
    const handBox=hand.getBoundingClientRect(), deckBox=deck.getBoundingClientRect();
    const cards=[...hand.children].map(card=>card.getBoundingClientRect());
    const right=Math.max(...cards.map(card=>card.right)), fishWidth=node.offsetWidth;
    // Preserve a safe margin for the silhouette and its drop shadow. The
    // existing deck spot remains available with a full hand or while arranging.
    const left=right+14;
    const fits=!arranging&&cards.length>0&&fishWidth>0&&left+fishWidth+10<=handBox.right;
    if(!fits){delete node.dataset.dock;return;}
    node.style.setProperty('--raid-fish-left',Math.round(left-deckBox.left)+'px');
    node.style.setProperty('--raid-fish-top',Math.round(handBox.top+handBox.height*.57-deckBox.top)+'px');
    node.dataset.dock='hand';
}
new ResizeObserver(positionPrivateDeckFish).observe($('ktHand'));
function syncPrivateDeckFish(raid,progress) {
    const washed=raid?.deckFish;
    if(!washed||washed.round!==progress?.number||match?.over){
        if(washedDeckReveal)clearTimeout(washedDeckReveal.timer);
        washedDeckReveal=null;
    }else if(washedDeckReveal?.id!==washed.id||washedDeckReveal?.code!==online.view?.code){
        if(washedDeckReveal)clearTimeout(washedDeckReveal.timer);
        const sameWash=raid.encounter?.id===washed.waveId&&raid.encounter?.state==='missed';
        const reveal=washedDeckReveal={id:washed.id,code:online.view?.code,ready:!sameWash};
        if(sameWash)reveal.timer=setTimeout(()=>{
            if(washedDeckReveal!==reveal||online.view?.code!==reveal.code||
               online.view?.raid?.deckFish?.id!==reveal.id||!match||match.over)return;
            reveal.ready=true;
            const at=raidRoundProgress(match);
            syncPrivateDeckFish(online.view.raid,at);
            syncRaidEncounter(online.view.raid,at);
        // Give the fish to the deck while the front sheet still covers it,
        // not as a separate entrance after the wave has gone.
        },(raidReducedMotion.matches?950:1760)+
            (raid.encounter?.kind==='rush'?raidRushWaveDelayMs(raidReducedMotion.matches):0));
        else queueMicrotask(()=>{
            if(washedDeckReveal===reveal&&online.view?.code===reveal.code&&match&&!match.over)syncRaidEncounter(online.view.raid,raidRoundProgress(match));
        });
    }
    const event=washed??raid?.encounter;
    if(!event?.privateDeck||event.round!==progress?.number||
        !['pending','partial'].includes(event.state)||match?.over||(washed&&!washedDeckReveal?.ready)){
        privateDeckFish?.node.remove();privateDeckFish=null;return;
    }
    const key=`${online.view.code}:${event.id??event.round}:${event.suit}`;
    if(privateDeckFish?.key===key)return;
    privateDeckFish?.node.remove();
    const node=el('span','kt-raid-deck-fish');
    node.dataset.suit=event.suit;
    node.setAttribute('aria-hidden','true');
    const art=el('img','kt-raid-deck-fish-art');
    art.alt='';art.src='/assets/tarot-kingdom-table/kraken-raid-v1/lock-mackerel.webp';
    node.append(art);
    $('ktLocalPlayer').append(node);
    privateDeckFish={key,node};
    if(!washed&&Fx.moving()&&!document.hidden)art.animate([
        {transform:'translate(0,4px) rotate(-14deg)',opacity:0,offset:0},
        {transform:'translate(0,-12px) rotate(24deg)',opacity:1,offset:.22},
        {transform:'translate(0,-7px) rotate(-9deg)',opacity:1,offset:.57},
        {transform:'translate(0,1px) rotate(6deg)',offset:.80},
        {transform:'none',opacity:1,offset:1},
    ],{duration:720,easing:'ease-out'});
}
function raidReportTotals(raid, endingKey) {
    const totals=el('section','kt-raid-report-totals');
    const damage=el('div','kt-raid-report-damage');
    const amount=(raid.damage??0).toLocaleString();
    damage.append(el('span','',poolCopy('今回のダメージ','Voyage damage')),
        el('strong','kt-raid-total',poolCopy(`${amount} ダメージ`,`${amount} damage`)));
    const reward=raidTreasure(raid,endingKey);
    if(reward)totals.append(damage,reward);
    else {
        const points=el('div','kt-raid-report-points');
        points.append(el('span','',poolCopy('獲得アバターポイント','Avatar points')),el('strong','','0'));
        totals.append(damage,points);
    }
    return totals;
}
function raidTreasure(raid,endingKey) {
    const points=raid.rewardPoints;
    if(!Number.isSafeInteger(points)||points<=0)return null;
    const fresh=displayedRaidTreasure!==endingKey;
    displayedRaidTreasure=endingKey;
    const moving=fresh&&endingKey!==restoredFinishedRound&&Fx.moving()&&!document.hidden;
    const box=el('section','kt-raid-treasure'+(raid.encounter?.state==='great'?' is-great':''));
    const art=el('div','kt-raid-treasure-art');
    art.setAttribute('aria-hidden','true');
    const chest=el('img','kt-raid-treasure-chest');
    chest.src='/assets/tarot-kingdom-table/kraken-raid-v1/crew-chest.webp';chest.alt='';
    art.append(chest);
    if(moving){
        const coins=el('img','kt-raid-treasure-gif');
        coins.src='/assets/tarot-kingdom-table/kraken-raid-v1/chest-coins.gif';coins.alt='';
        art.append(coins);
    }
    const count=el('strong','kt-raid-treasure-value',`+${moving?'0':points.toLocaleString()}`);
    count.setAttribute('aria-hidden','true');
    const copy=el('div','kt-raid-treasure-copy');
    copy.append(el('p','kt-raid-treasure-title',(raid.sharedPrize?poolCopy('獲得賞金','Your prize'):raid.competitive?poolCopy('トップ獲得報酬','Round winner rewards'):poolCopy('仲間への分け前','Crew treasure'))),count,
        el('span','kt-raid-treasure-unit',poolCopy('アバターポイント','Avatar points')));
    if(raid.jackpotPoints>0){
        box.classList.add('has-jackpot');
        const breakdown=el('span','kt-raid-share-breakdown');
        const normal=raid.normalRewardPoints??(points-raid.jackpotPoints);
        breakdown.append(el('span','',poolCopy(`通常賞金 +${normal}`,`Ordinary prize +${normal}`)),
          el('b','',poolCopy(`ジャックポット +${raid.jackpotPoints}`,`Jackpot +${raid.jackpotPoints}`)));
        copy.append(breakdown);
    }
    box.setAttribute('aria-label',poolCopy(`アバターポイント ${points} 獲得`,`Earned ${points} avatar points`));
    box.append(art,copy);
    if(moving){
        const start=performance.now();
        const frame=now=>{
            if(!count.isConnected)return;
            const t=Math.max(0,Math.min(1,(now-start-120)/760));
            count.textContent=`+${Math.floor(points*(1-(1-t)**2)).toLocaleString()}`;
            if(t<1)requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    }
    return box;
}

let collectedPoolResult = null;
let poolWinnerHeldFor = null;

function renderPool(plate, seat) {
    const key = resultIdentity();
    const keepWinner = poolWinnerHeldFor === key && match.lastResult?.winner === seat;
    const amount = collectedPoolResult === key && match.lastResult?.hanPool?.collected && !keepWinner
        ? 0 : poolAmounts(match)[seat] ?? 0;
    const count = amount / HAN_CHIP;
    const prior = Number(plate.dataset.poolCount || 0);
    plate.dataset.poolCount = String(count);
    if (!count) return;
    const stack = el('span', 'kt-han-pool');
    const label = poolCopy(`プールチップ ${amount}点（10点チップ${count}枚）`, `Pool chips: ${amount} points (${count} ten-point chips)`);
    stack.setAttribute('role', 'img');
    stack.setAttribute('aria-label', label);
    stack.title = label;
    const icons = el('span', 'kt-han-pool-icons');
    icons.setAttribute('aria-hidden', 'true');
    const layers = Math.min(count, 10);
    icons.classList.toggle('is-tall', layers > 5);
    for (let n = layers - 1; n >= 0; n--) {
        const freshlyAdded = n === layers - 1 && count > prior && match.round.phase !== 'over' && Fx.moving();
        const coin = el('i', freshlyAdded ? 'is-new' : '');
        coin.style.zIndex = String(n);
        icons.append(coin);
    }
    stack.append(icons, el('span', 'kt-han-pool-count', '×' + count));
    plate.append(stack);
}

function collectPool(result, start) {
    const key = resultIdentity();
    if (!result?.hanPool?.collected || collectedPoolResult === key) return start;
    collectedPoolResult = key;
    const stacks = Array.from({ length: match.seats }, (_, p) => seatPlate(p)?.querySelector('.kt-han-pool'));
    const winner = rectOf(seatPlate(result.winner));
    if (!Fx.moving() || !winner || !stacks.some(Boolean)) {
        stacks.forEach(stack => { if (stack) stack.hidden = true; });
        return start;
    }
    poolWinnerHeldFor = key;
    const origins = stacks.map(stack => rectOf(stack?.querySelector('.kt-han-pool-icons')));
    const winnerTower = origins[result.winner];
    const destination = {
        x: winnerTower?.left ?? (result.winner === ME ? winner.right - 34 : winner.left + 5),
        y: winnerTower ? winnerTower.top - 4 : winner.top - 14
    };
    Fx.later(start, () => {
        if (!match || resultIdentity() !== key) return;
        const layer = document.querySelector('.kt-fx');
        const flights = [];
        stacks.forEach((stack, seat) => {
            const from = origins[seat];
            if (!from || seat === result.winner) return;
            stack.hidden = true;
            const count = Math.min(10, result.hanPool.bySeat[seat] / HAN_CHIP);
            for (let i = count - 1; i >= 0; i--) flights.push({from, seat, i, count});
        });
        const duration = 1050;
        let lastArrival = flights.length ? duration : 510;
        flights.sort((a,b) => Math.hypot(a.from.left - destination.x, a.from.bottom - destination.y)
            - Math.hypot(b.from.left - destination.x, b.from.bottom - destination.y) || a.i - b.i);
        flights.forEach(({from, seat, i, count}, index) => {
            const token = el('i', 'kt-han-pool-flight');
            const x = from.left, y = from.bottom - 14 - i * (count > 5 ? 3 : 4);
            token.style.left = `${x}px`;
            token.style.top = `${y}px`;
            layer.append(token);
            const dx = destination.x - x, dy = destination.y - y - Math.min(index, 7) * 3;
            const spread = (i % 2 === 0 ? -1 : 1) * (7 + (i * 11 + seat * 7) % 24);
            const scatterX = Math.max(3-x, Math.min(innerWidth-33-x, spread));
            const jumpY = -Math.max(6, Math.min(y-3, 20 + (i * 7 + seat * 3) % 16));
            const landY = (from.bottom-14-y) + (seat === ME ? -11 : 8) + (i * 7 + seat * 3) % 10;
            const rotate = scatterX * 2.4;
            const rest = `translate(${scatterX}px,${landY}px) rotate(${rotate}deg)`;
            const delay = Math.min(140, index * 13);
            const offset = t => (t + delay) / (duration + delay);
            const takeAt = duration + delay;
            lastArrival = Math.max(lastArrival, takeAt);
            const animation = token.animate([
                {transform:'translate(0,0) rotate(0deg)',offset:0,easing:'cubic-bezier(.12,.65,.36,1)'},
                {transform:`translate(${scatterX*.28}px,${jumpY}px) rotate(${rotate*.45}deg)`,offset:145/takeAt,easing:'cubic-bezier(.55,.02,.94,.74)'},
                {transform:`translate(${scatterX*.87}px,${landY-1}px) rotate(${rotate*.93}deg)`,offset:290/takeAt,easing:'ease-out'},
                {transform:`translate(${scatterX*.96}px,${landY-5}px) rotate(${rotate}deg)`,offset:340/takeAt,easing:'ease-in'},
                {transform:rest,offset:395/takeAt},
                {transform:rest,offset:offset(505),easing:'cubic-bezier(.42,0,.75,1)'},
                {transform:`translate(${scatterX+(dx-scatterX)*.85}px,${landY+(dy-landY)*.85-15}px) rotate(${rotate*.27}deg)`,offset:offset(870)},
                {transform:`translate(${dx}px,${dy}px) rotate(0deg)`,offset:1}
            ], {duration:takeAt,fill:'both'});
            // Soft clinks on the tabletop first, then distinct clinks at the winner.
            if (i === 0) Fx.later(285 + seat * 23, () => Sfx.play('chip'));
            if (index % Math.max(1, Math.ceil(flights.length / 5)) === 0 && index !== flights.length - 1) {
                Fx.later(takeAt, () => Sfx.play('chip'));
            }
            Fx.later(1620, () => { animation.cancel(); token.remove(); });
        });
        Fx.later(lastArrival, () => {
            if (!match || resultIdentity() !== key) return;
            if (flights.length) {
                Sfx.play('chip');
                Sfx.play('chip', .065);
            }
            const total = el('span','kt-han-pool-landed',`+${result.hanPool.collected}`);
            total.style.left = `${destination.x + 14}px`;
            total.style.top = `${destination.y - Math.min(flights.length, 8) * 3 - 5}px`;
            layer.append(total);
            total.animate([
                { transform:'translate(-50%, -50%) scale(.7)',opacity:0 },
                { transform:'translate(-50%, -86%) scale(1.12)',opacity:1,offset:.32 },
                { transform:'translate(-50%, -100%) scale(1)',opacity:1,offset:.75 },
                { transform:'translate(-50%, -112%) scale(.92)',opacity:0 }
            ], {duration:410,easing:'ease-out',fill:'both'}).finished.catch(() => {}).finally(() => total.remove());
        });
        Fx.later(flights.length ? 1620 : 940, () => {
            if (!match || resultIdentity() !== key || poolWinnerHeldFor !== key) return;
            poolWinnerHeldFor = null;
            const tower = seatPlate(result.winner)?.querySelector('.kt-han-pool');
            if (tower) tower.hidden = true;
        });
    });
    return start + 1660;
}

// Keep the live scores on the board until the winning card lands, even if a room poll has already settled the round.
let liveRoomScoreboard = null;
let roundChipCount = null;
const CHIP_HOLD_MS = 420, CHIP_ROLL_MS = 580, CHIP_FINAL_BEAT_MS = 140;

// Start from the balance the player actually saw, even if the last play pays a
// pool stake and collects it in the same update. Only presentation changes.
function prepareRoundChipCount() {
    const round = match.round;
    const key = resultIdentity();
    if (round.phase !== 'over' || roundChipCount?.key !== key) roundChipCount = null;
    if (roundChipCount || round.phase !== 'over' || document.hidden || !Fx.moving()) return;
    if (!round.events.slice(seenEvents).some(e => e.type === 'win' || e.type === 'drawn')) return;
    const to = match.chips.slice();
    const from = liveRoomScoreboard?.chips.slice() ?? to.map((amount, seat) => amount - (match.lastResult?.delta?.[seat] ?? 0));
    if (from.some((amount, seat) => amount !== to[seat])) {
        roundChipCount = { key, from, to, current: from, start: null };
    }
}

function paintRoundChipCount() {
    for (let seat = 0; seat < match.seats; seat++) {
        const chip = seatPlate(seat)?.querySelector('.kt-chip');
        const amount = String(boardChips(seat));
        if (chip && chip.textContent !== amount) chip.textContent = amount;
    }
}

function startRoundChipCount() {
    const plan = roundChipCount;
    if (!plan || plan.start !== null) return;
    plan.start = performance.now();
    const tick = now => {
        if (roundChipCount !== plan || match?.round.phase !== 'over' || resultIdentity() !== plan.key) return;
        const progress = document.hidden || !Fx.moving() ? 1 : Math.max(0, Math.min(1, (now - plan.start - CHIP_HOLD_MS) / CHIP_ROLL_MS));
        if (progress === 1) plan.current = plan.to;
        else if (progress > 0) {
            const eased = 1 - (1 - progress) ** 2;
            plan.current = plan.from.map((amount, seat) => Math.round(amount + (plan.to[seat] - amount) * eased));
        }
        paintRoundChipCount();
        if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}
function boardHan(seat) {
    return liveRoomScoreboard?.han[seat] ?? seatHan(match, seat, { preview: seat === ME });
}
function boardChips(seat) {
    return roundChipCount?.current[seat] ?? liveRoomScoreboard?.chips[seat] ?? match.chips[seat];
}
function revealRoomScoreboard() {
    if (!liveRoomScoreboard) return;
    liveRoomScoreboard = null;
    for (let seat = 0; seat < match.seats; seat++) {
        const plate = seatPlate(seat);
        const chips = plate?.querySelector('.kt-chip');
        const han = plate?.querySelector('.kt-seat-doubloons');
        if (chips) chips.textContent = String(boardChips(seat));
        if (han) han.replaceWith(hanPill(seat));
    }
}
function hanPill(seat) {
    const score = boardHan(seat);
    const pill = el('span', 'kt-seat-doubloons', String(score));
    pill.append(el('small', 'doubloon-mark', 'Đ'));
    return pill;
}

// Match the grip in the actual contained image, including the empty space around it.
function positionOpponentHand(host) {
    const portrait = host.querySelector('.kt-seat-portrait');
    if (!portrait?.naturalWidth || !host.clientWidth) return;
    const fan = host.querySelector('.kt-opponent-hand');
    const avatar = host.dataset.avatarId !== '' ? getAvatar(Number(host.dataset.avatarId)) : null;
    const pose = host.dataset.portrait==='guest-compass' ? {x:.5,y:.97,angle:0,fanScale:1} : KRAKEN_ARMS[host.dataset.krakenArm] ?? getCpuPortrait(host.dataset.cpuRosterId) ?? avatar ?? holidayGrips[host.dataset.holidayPose] ?? tavernGrips[host.dataset.portrait];
    if (!pose) return;
    const seat = host.getBoundingClientRect();
    const krakenArm = !!host.dataset.krakenArm;
    if (!krakenArm && getComputedStyle(host).getPropertyValue('--kt-seat-zoom-mode').trim() === '1') {
        const app = host.closest('.kt-app').getBoundingClientRect();
        const paintedWidth = Math.min(portrait.clientWidth, portrait.clientHeight * portrait.naturalWidth / portrait.naturalHeight);
        const spread = parseFloat(getComputedStyle(host).getPropertyValue('--kt-seat-art-spread')) || 0;
        const [inkLeft, inkRight] = pose.ink ?? OPPONENT_PORTRAIT_INK[host.dataset.portrait] ?? [0, 1];
        const lower = Math.max(0, app.left) + paintedWidth * (.5 - inkLeft) + 2;
        const upper = Math.min(document.documentElement.clientWidth, app.right) + paintedWidth * (.5 - inkRight) - 2;
        const center = Math.max(lower, Math.min(upper, seat.left + seat.width / 2 + spread));
        host.style.setProperty('--kt-art-center', (center - seat.left) + 'px');
    }
    const box = portrait.getBoundingClientRect();
    // A Kraken portrait rotates about its grip; use its untransformed layout for the fan and clip.
    const boxWidth = krakenArm ? portrait.clientWidth : box.width;
    const boxHeight = krakenArm ? portrait.clientHeight : box.height;
    const scale = Math.min(boxWidth / portrait.naturalWidth, boxHeight / portrait.naturalHeight);
    const width = portrait.naturalWidth * scale;
    const height = portrait.naturalHeight * scale;
    // The fan is revealed at the final pose; do not bake the animated translation into its anchor.
    const left = (krakenArm ? portrait.offsetLeft : box.left - seat.left) + (boxWidth - width) / 2;
    const top = (krakenArm ? portrait.offsetTop : box.top - seat.top) + boxHeight - height;
    const panel = host.querySelector('.kt-seat-panel');
    // The nameplate covers the lower grip; leave every card visible above that edge.
    const gripY = Math.min(top + height * pose.y, panel.offsetTop + OPPONENT_FAN.plateOverlap);
    const cardWidth = Math.max(OPPONENT_FAN.minWidth, Math.min(OPPONENT_FAN.maxWidth, (krakenArm ? Math.min(width, 151) : width) * OPPONENT_FAN.portraitWidthRatio));
    const gripX = left + width * pose.x;
    const angle = pose.angle;
    let fanWidth = cardWidth * pose.fanScale;
    if (host.classList.contains('kt-seat-right') || host.classList.contains('kt-seat-left')) {
        const app = host.closest('.kt-app').getBoundingClientRect();
        const right = host.classList.contains('kt-seat-right');
        const available = right ? Math.min(document.documentElement.clientWidth, app.right) - seat.left - gripX - 2
            : seat.left + gripX - Math.max(0, app.left) - 2;
        fanWidth = fitOpponentFanWidth(fanWidth, available, fan.children.length, right ? angle : -angle,
            pose.fanStep, pose.spacingRatio);
    }
    fan.style.left = `${gripX}px`;
    fan.style.top = `${gripY}px`;
    const fingers = host.querySelector('.kt-seat-grip');
    if (fingers && pose.gripMask) {
        fingers.style.clipPath = avatarGripClip(pose.gripMask, {
            x: (boxWidth - width) / 2, y: boxHeight - height, width, height, unit: 'px',
        });
    }
    fan.style.setProperty('--kt-grip-angle', `${angle}deg`);
    fan.style.setProperty('--kt-opponent-card-width', `${fanWidth}px`);
}

function renderOpponentHand(host, count, seat) {
    const artwork=seatBackArt(seat);
    const fan = host.querySelector('.kt-opponent-hand');
    const changed = fan.dataset.count !== String(count);
    if (changed) {
        const avatar = KRAKEN_ARMS[host.dataset.krakenArm] ?? getCpuPortrait(host.dataset.cpuRosterId) ?? (host.dataset.avatarId === '' ? null : getAvatar(Number(host.dataset.avatarId))) ?? holidayGrips[host.dataset.holidayPose] ?? tavernGrips[host.dataset.portrait];
        while (fan.children.length > count) fan.lastElementChild.remove();
        while (fan.children.length < count) {
            const back = artImage(artwork, 'kt-fan-card');
            back.width = 80;
            back.height = 120;
            fan.append(back);
        }
        [...fan.children].forEach((back, index) => {
            const offset = index - (count - 1) / 2;
            back.style.setProperty('--kt-fan-angle', `${offset * (avatar?.fanStep ?? OPPONENT_FAN.angleStep)}deg`);
            back.style.setProperty('--kt-fan-offset', String(offset * (avatar?.spacingRatio ?? OPPONENT_FAN.spacingRatio)));
        });
        fan.dataset.count = String(count);
    }
    if (fan.dataset.backArtwork !== artwork) {
        for(const back of fan.children) if(back.getAttribute('src')!==artwork) back.src=artwork;
        fan.dataset.backArtwork=artwork;
    }
    fan.hidden = count === 0;
    [...fan.children].forEach(card => card.classList.toggle('is-final-hand-card', count === 1 && match.round.phase !== 'over'));
    host.classList.toggle('is-last-card', count === 1);
    if (changed && (host.classList.contains('kt-seat-right') || host.classList.contains('kt-seat-left'))) positionOpponentHand(host);
}

function fitOpponentName(host) {
    const slot = host.querySelector('.kt-seat-name-slot');
    const name = slot?.querySelector('.kt-seat-name');
    if (!name || !slot.clientWidth) return;
    name.style.fontSize = '';
    const width = name.getBoundingClientRect().width;
    if (width > slot.clientWidth) name.style.fontSize = Math.max(10, Math.floor(12 * slot.clientWidth / width * 10) / 10) + 'px';
    const overflow = name.getBoundingClientRect().width > slot.clientWidth;
    name.classList.toggle('is-overflowing', overflow);
    slot.querySelector('.kt-seat-name-full').hidden = !overflow;
}

function renderSeat(seat, host) {
    const round = match.round;
    const count = round.players[seat].hand.length;
    if (host.hidden) host.hidden = false;
    host.classList.toggle('is-turn', round.phase !== 'deathSwap' && round.phase !== 'over' && round.turn === seat);
    host.dataset.seat = String(seat);
    const avatar = seatAvatar(seat);
    const cpu = cpuMemberAt(seat);
    const cpuArt = getCpuPortrait(cpu?.cpuRosterId);
    if (cpuArt) host.dataset.cpuRosterId = cpu.cpuRosterId;
    else delete host.dataset.cpuRosterId;
    const arm = krakenSeatArm(seat);
    if (arm) host.dataset.krakenArm = arm;
    else delete host.dataset.krakenArm;
    const holiday = holidayOpponent(seat);
    if (holiday) host.dataset.holidayPose=holiday.file; else delete host.dataset.holidayPose;
    const portraitKey = guestSeat(seat) ? 'guest-compass' : holiday ? 'holiday-'+holiday.file : arm ? 'kraken-' + arm : cpuArt ? (cpuArt.tavern || 'cpu-'+cpu.cpuRosterId) : avatar ? 'avatar-' + avatar.id : SEAT_PORTRAITS[seat];
    // Keep portraits through counter updates, but rebind a slot when the seat count changes.
    if (host.dataset.portrait !== portraitKey || !host.querySelector('.kt-seat-panel')) {
        const portrait = artImage((guestSeat(seat) ? guestSeatArt : holiday ? holidayPortrait(holiday, true) : arm ? KRAKEN_ARMS[arm].portrait : cpuArt?.portrait) ?? avatar?.portrait ?? `${PORTRAIT_ART}/${SEAT_PORTRAITS[seat]}.webp`, 'kt-seat-portrait');
        if (online.view?.raid) {
            portrait.decoding = 'sync';
            portrait.decode().then(() => portrait.classList.add('is-raid-portrait-ready'), () => {});
        }
        portrait.width = 640;
        portrait.height = 560;
        const fan = el('div', 'kt-opponent-hand');
        fan.setAttribute('aria-hidden', 'true');
        const fingers = avatarImage(portrait.getAttribute('src'), 'kt-seat-portrait kt-seat-grip');
        host.replaceChildren(portrait, fan, fingers, el('div', 'kt-seat-panel'));
        host.dataset.portrait = portraitKey;
        host.dataset.avatarId = avatar ? String(avatar.id) : '';
        portrait.addEventListener('load', () => positionOpponentHand(host), { once: true });
        seatObserver.observe(host);
    }
    const hand = el('span', 'kt-seat-hand');
    hand.append(el('span', 'kt-seat-hand-label', count === 1 ? tr('あと') : tr('手札')), el('strong', 'kt-seat-count', String(count)), el('span', '', tr('枚')));
    const identity = el('div', 'kt-seat-identity');
    const departed = online.view?.members[seat]?.departed===true;
    const suffix = departed ? poolCopy('（離脱）',' (left)') : '';
    host.classList.toggle('is-raid-departed',departed);
    const detailedName = nameAt(seat)+suffix;
    const name = el('strong', 'kt-seat-name', nameAt(seat, true)+suffix);
    if (name.textContent !== detailedName) name.title = detailedName;
    const fullName = el('button', 'kt-seat-name-full', tr('名前を表示'));
    fullName.type = 'button';
    fullName.hidden = true;
    fullName.setAttribute('aria-haspopup', 'dialog');
    fullName.setAttribute('aria-controls', 'ktSeatNameDialog');
    fullName.setAttribute('aria-label', (seat + 1) + tr('番席の名前を表示'));
    fullName.addEventListener('click', () => {
        $('ktSeatNameText').textContent = detailedName;
        $('ktSeatNameDialog').showModal();
    });
    const nameSlot = el('span', 'kt-seat-name-slot');
    nameSlot.append(name, fullName);
    if (round.dealer === seat) identity.append(el('span', 'kt-badge-dealer', tr('親')));
    identity.append(nameSlot);
    const details = el('div', 'kt-seat-details');
    details.append(el('span', 'kt-seat-chips kt-chip', String(boardChips(seat))), hanPill(seat));
    if (cpu && Number.isInteger(cpu.rating)) {
        const rate = el('span','kt-seat-fixed-rate',String(cpu.rating));
        rate.title = poolCopy('固定レート', 'Fixed rating');
        rate.setAttribute('aria-label', poolCopy('固定レート ', 'Fixed rating ') + cpu.rating);
        hand.classList.add('kt-seat-hand-with-rate');
        hand.append(rate);
    }
    host.querySelector('.kt-seat-panel').replaceChildren(identity, details, hand, badges(seat));
    renderPool(host.querySelector('.kt-seat-panel'), seat);
    fitOpponentName(host);
    renderOpponentHand(host, count, seat);
}

// Etched marks for active rules, with text so color never carries the meaning.
const FIELD_MARKS = {
    back: 'M5 3v10m-2-2 2 2 2-2M11 13V3m-2 2 2-2 2 2',
    lock: 'M8 5v8m-3-5h6M2 10c.5 2.8 2.8 4 6 4s5.5-1.2 6-4M2 10l2 1m10-1-2 1M9.5 3.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
    cut: 'M2 6h12M4 10h8M6 13h4',
};

function fieldMark(kind, text) {
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', '0 0 16 16');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', FIELD_MARKS[kind]);
    icon.append(path);
    const mark = el('span', 'kt-state-pill is-' + kind);
    mark.append(icon, el('span', 'kt-state-label', text));
    return mark;
}

function renderTableSeatCues(round) {
    const box = $('ktTurnOrder');
    const { current, owner } = tableSeatCues(round);
    for (const seat of [ME, ...seatSlots().map(([index]) => index)]) {
        const plate = seatPlate(seat);
        if (!plate) continue;
        // The active seat keeps the brighter cue if it also owns the field.
        const cue = seat === current ? 'current' : seat === owner ? 'owner' : '';
        if (cue && plate.dataset.turn !== cue) plate.dataset.turn = cue;
        else if (!cue && plate.hasAttribute('data-turn')) delete plate.dataset.turn;
    }
    const label = seat => nameAt(seat) || (seat + 1) + tr('番席');
    const message = [current === null ? '' : tr('手番：') + label(current),
        owner === null ? '' : tr('場の札：') + label(owner)].filter(Boolean).join('。');
    if (box.textContent !== message) box.textContent = message;
    box.hidden = !message;
}

const renderRoleLadder=createRoleLadder($('ktRoleLadder'),$('ktFelt'),$('ktTable'),localizedLabel);

function renderField(events) {
    const round = match.round;
    const host = $('ktFieldCards');
    const exileWin = round.phase === 'over' && round.lastPlay?.type === 'trash';
    // Show the final exiled card during the result pause without putting it back in the field state.
    const plays = exileWin ? [{ by: round.winner, cards: round.lastPlay.cards, exile: true, toGrave:round.lastPlay.toGrave }] : round.field.plays;
    const top = plays[plays.length - 1];
    const key = `${match.roundIndex}:${plays.length}:${top ? top.cards.map((c) => c.id).join(',') : ''}`;
    const omen = !exileWin && round.phase !== 'over' ? fieldOmen(top,round.field.kind,round.trashBy) : null;
    Sfx.setKnightOmen(omen==='knight'?key:null);
    const pending = judgementOmen(round) || round.phase==='retrieve';
    const candle = $('ktJudgementCandle');
    if (pending) candle.classList.remove('is-extinguishing');
    else if (events.some(event=>event.type==='retrieve') && candle.classList.contains('is-lit')) {
        candle.classList.add('is-extinguishing');
    }
    candle.classList.toggle('is-lit',pending);
    if (key !== fieldKey) {
        // Rebuilt only when the field changes, so the arrival movement plays once per play.
        fieldKey = key;
        // A called field card moves into that role; do not draw it twice underneath.
        const layers = plays.map((play, index) => ({
            cards: play.call && plays[index - 1]?.cards?.length === 1 ? [...plays[index - 1].cards, ...play.cards] : play.cards,
            index
        })).filter(({ index }) => !plays[index + 1]?.call).slice(-VISIBLE_FIELD_PLAYS);
        host.replaceChildren(...layers.map(({ cards, index }, layer) => {
            const current = index === plays.length - 1;
            const group = el('div', `kt-field-play ${current ? 'kt-field-top' : 'kt-field-past'}`);
            group.classList.toggle('is-wide', cards.length > 3);
            group.style.zIndex = String(layer);
            // Stable offsets keep a pile still while selecting a card or opening a dialog.
            const seed = cards.reduce((sum, card) => sum + card.num + (card.major ? 7 : Rules.SUITS.indexOf(card.suit)), 0);
            const depth = layers.length - layer - 1;
            const angle = current ? 0 : (seed % 7 - 3) * 0.45;
            group.style.setProperty('--kt-pile-angle', `${angle}deg`);
            group.style.setProperty('--kt-pile-x', `${current ? 0 : (seed * 7 % 11 - 5) * 1.4}px`);
            group.style.setProperty('--kt-pile-y', `${current ? 0 : depth * 1.5}px`);
            if (!current) group.setAttribute('aria-hidden', 'true');
            const role = cards.length===5 ? (current ? round.field.role : Rules.evaluateRole(cards)) : null;
            if (role) group.dataset.fieldFan = 'true';
            group.append(...layoutRole(cards,role).map(card => current ? zoomableCard(card) : cardNode(card)));
            return group;
        }));
        if (!layers.length) host.append(el('span', 'kt-field-empty', round.openingWin ? openingRoleName(round.openingWin) : tr('最初の札を出してください')));
    }
    const front=host.querySelector('.kt-field-top');
    if(front && front.dataset.fieldOmen!==omen) {
        if(omen)front.dataset.fieldOmen=omen;
        else if(front.dataset.fieldOmen)delete front.dataset.fieldOmen;
    }
    if (!plays.length) {
        const choosingEffect = { exchange: tr('交換する手札を1枚選んでください'), trash: round.trashKind==='death'?tr('除外する手札を1枚選んでください'):poolCopy('手放す札を1枚選んでください','Choose one card to give up'), give: tr('渡す手札を1枚選んでください'), deathSwap: tr('交換する手札を1枚選んでください'), retrieve: tr('墓地から回収する札を選んでください') };
        host.querySelector('.kt-field-empty').textContent = round.openingWin ? openingRoleName(round.openingWin) : choosingEffect[round.phase] || tr('最初の札を出してください');
    }
    if (!top) {
        $('ktFieldOwner').textContent = round.openingWin ? trf`${nameAt(round.winner)} の最初の手札で成立` : round.phase === 'over' ? '' : trf`${nameAt(round.turn)} の${round.phase === 'exchange' ? tr('交換') : round.phase === 'trash' ? tr('除外') : round.phase === 'give' ? tr('札渡し') : round.phase === 'deathSwap' ? (round.effectTriggerCard?.num === 15 ? tr(ABILITY.devil) : tr('死神の交換')) : round.phase === 'retrieve' ? tr('回収') : tr('初手')}`;
    } else {
        const lead = top.exile ? (top.toGrave?poolCopy(`${nameAt(top.by)} が捨てて上がり`,`${nameAt(top.by)} went out by discarding`):trf`${nameAt(top.by)} が除外して上がり`)
            : round.phase === 'over' && round.winner === top.by ? trf`${nameAt(top.by)} の上がり札`
            : top.start ? (voyage ? voyageCopy('最初の札','Opening card') : tr('最初の場札')) : trf`${nameAt(top.by)} の札`;
        const role = round.field.kind === 'role' ? round.field.role : null;
        const han = role ? rolePlayHan(role, top.call) : null;
        $('ktFieldOwner').textContent = role ? `${lead}：${roleName(role)}（${formatScoreHan(han, tableLanguage())}）` : lead;
    }
    const mayRespond = round.phase === 'play' && top && !top.exile;
    const cutCaption = mayRespond && round.cut && round.field.kind === 'normal' && round.field.count === 1
        && top.cards.length === 1 && !top.cards[0].major && top.cards[0].num === 8;
    const backCaption = mayRespond && round.back;
    const conditions = $('ktFieldConditions');
    const caption = [
        cutCaption && voyageCopy('奪うかパス','Take it or pass'),
        backCaption && voyageCopy('強弱が逆転中','Card ranks reversed')
    ].filter(Boolean).join('  ·  ');
    if (conditions.textContent !== caption) conditions.textContent = caption;
    conditions.hidden = !caption;
    renderRoleLadder(replyGuide(round,ME), tableLanguage());
    const state = [];
    if (round.phase !== 'over' && round.back) state.push(['back', tr('11バック')]);
    if (round.phase !== 'over' && round.lock) state.push(['lock', trf`ロック ${Rules.lockSuits(round.lock).map(suit => tr(SUIT_NAME[suit])).join('・')}`]);
    if (round.phase !== 'over' && round.cut) state.push(['cut', tr('8カット')]);
    const fieldState = $('ktFieldState');
    fieldState.replaceChildren(...state.map(([kind, text]) => fieldMark(kind, text)));
    fieldState.hidden = !state.length;
    fieldState.classList.toggle('kt-prop-state-only', Boolean(state.length));
    const live = Fx.active() && !document.hidden;
    const arriving = live ? events.filter(event => event.type === 'cut' || event.type === 'lock' || (event.type === 'back' && event.on)).map(event => event.type) : [];
    renderRuleProps($('ktRuleProps'), round, {raid:!!online.view?.raid,motion: live && Fx.moving(), arriving, fieldSize: host.querySelector('.kt-field-top')?.childElementCount || 0});
    $('ktGrave').disabled = round.phase === 'over';
}

function openGraveyard() {
    if (!match || !$('ktGraveDialog').hidden) return;
    cancelHandDrag();
    clearTimeout(timer);
    timer = 0;
    graveTrigger = document.activeElement;
    const round = match.round;
    const sections = [];
    function addSection(label, cards, zone) {
        const section = el('section', 'kt-grave-section');
        section.dataset.zone = zone;
        section.append(el('h3', '', trf`${label} · ${cards.length}枚`));
        if (cards.length) {
            const row = el('div', 'kt-grave-cards');
            row.append(...sortHand(cards).map(zoomableCard));
            section.append(row);
        } else section.append(el('p', 'kt-grave-empty', tr('まだありません')));
        sections.push(section);
    }
    round.players.forEach((player, seat) => addSection(trf`${nameAt(seat)}の墓地`, player.grave, `grave-${seat}`));
    addSection(tr('大札の除外'), round.aside, 'aside');
    round.players.forEach((player, seat) => {
        if (player.exiled.length) addSection(trf`${nameAt(seat)}が手札から除外`, player.exiled, `exiled-${seat}`);
    });
    $('ktGraveBody').replaceChildren(...sections);
    $('ktGraveDialog').hidden = false;
    $('ktTable').inert = true;
    $('ktDialog').inert = true;
    $('ktGraveClose').focus();
}

function closeGraveyard() {
    $('ktGraveDialog').hidden = true;
    $('ktTable').inert = false;
    $('ktDialog').inert = false;
    if (graveTrigger?.isConnected) graveTrigger.focus({ preventScroll: true });
    graveTrigger = null;
    if (tutorial) tutorial.refresh();
    else if (match && match.round.phase !== 'over') after();
}

// The play the current selection would make, with the reason when it is not allowed.
function selectionPlay() {
    const round = match.round;
    const cards = round.players[ME].hand.filter((c) => selected.has(c.id));
    if (!cards.length) return { cards, res: { ok: false, reason: '' }, kind: 'normal' };
    const kind = cards.length === 5 ? 'role' : cards.length === 4 ? 'call' : 'normal';
    const check = kind === 'role' ? Rules.checkRole : kind === 'call' ? Rules.checkCall : Rules.checkNormal;
    return { cards, kind, res: check(round, ME, cards) };
}

function selectionStamp(round,pick) {
    const top=round.field.plays.at(-1);
    return JSON.stringify([match.played,round.turn,round.events.length,round.back,round.cut,round.lock,top?.cards.map(c=>c.id),pick.cards.map(c=>c.id)]);
}

// The lamp is always available in free practice, without changing the saved setting.
const cardGlowEnabled = () => turnHints || (!online.view && !ratingPreview && tutorialChapter === null);
const voyageCalls = moves => moves.filter(move => move.type==='call');
function voyageCallMatches(calls) {
    return calls.filter(move => [...selected].every(id => move.cards.some(card => card.id===id)));
}

function renderHand(moves = cardGlowEnabled() ? Rules.listMoves(match.round, ME) : []) {
    const round = match.round;
    const myTurn = round.phase === 'deathSwap' ? Rules.deathSwapCanChoose(round,ME) : round.turn === ME && round.phase !== 'over';
    const choosing = myTurn && round.phase === 'play';
    const giving = myTurn && ['give', 'deathSwap'].includes(round.phase);
    const exiling = myTurn && round.phase === 'trash' && !arranging;
    const ferrying = myTurn && round.phase==='ferry';
    const exchanging = myTurn && round.phase === 'exchange' && !arranging;
    const selectingEffect = giving || exiling || exchanging || ferrying;
    const eligible = new Set(exiling ? Rules.trashCandidates(round, ME).map(card => card.id)
        : exchanging ? Rules.exchangeCandidates(round, ME).map(card => card.id)
        : giving ? round.players[ME].hand.map(card => card.id)
        : ferrying ? Rules.ferryCandidates(round,ME).map(card=>card.id) : []);
    const hand = displayHand(round.players[ME].hand, manualHandOrder);
    localPortrait.paint(seatAvatar(ME), hand.length, !!online.view?.raid);
    if (manualHandOrder) manualHandOrder = hand.map(card => card.id);
    if (round.phase === 'over' || round.phase === 'retrieve' || ferrying || giving) arranging = false;
    if (!arranging) cancelHandDrag();
    if (!hand.some(card => card.id === movingCard)) movingCard = null;
    const host = $('ktHand');
    const handKey = hand.map((card) => card.id).join(',');
    // Keep the actual buttons while selecting: replacing them drops keyboard focus
    // and restarts the card movement before the selection can be seen.
    if (host.dataset.cards !== handKey) {
        cancelHandDrag();
        const existing = new Map([...host.children].map(node => [node.dataset.card, node]));
        const focus = host.contains(document.activeElement) ? document.activeElement : null;
        host.replaceChildren(...hand.map(card => existing.get(card.id) || cardNode(card, 'button')));
        focus?.focus({ preventScroll: true });
        host.dataset.cards = handKey;
    }
    const playable = new Set();
    if (choosing && cardGlowEnabled() && !arranging) {
        // The first prompt teaches a single-card reply. Highlight only that class
        // of move; a legal four-card CALL remains selectable and actionable.
        const hinted = voyage && !voyage.firstMove ? moves.filter(move=>move.type==='normal' && move.cards.length===1) : moves;
        for (const move of hinted) for (const c of move.cards) playable.add(c.id);
    }
    const singleHint = new Set(voyage && choosing && !voyage.callHelp && !arranging && !selected.size
        ? moves.filter(move => move.type==='normal' && move.cards.length===1).map(move => move.cards[0].id)
        : []);
    const callHint = new Set(voyage?.callHelp && choosing && !arranging
        ? voyageCallMatches(voyageCalls(moves)).flatMap(move => move.cards.map(card => card.id))
        : []);
    [...host.children].forEach((node, index) => {
        const card = hand[index];
        const showCallHint = !selected.has(card.id) && callHint.has(card.id);
        node.classList.toggle('kt-voyage-call-hint', showCallHint);
        const showSingleHint = singleHint.has(card.id);
        node.classList.toggle('kt-voyage-single-hint', showSingleHint);
        const offset = index - (hand.length - 1) / 2;
        node.style.setProperty('--kt-card-angle', `${offset * HAND_FAN_ANGLE_STEP}deg`);
        node.style.setProperty('--kt-card-offset', `${Math.abs(offset) * HAND_FAN_CURVE_STEP}px`);
        node.style.setProperty('--kt-card-order', String(index));
        node.classList.toggle('is-drawn', card.id === acquisition?.id);
        node.setAttribute('aria-label', `${cardName(card)}${card.id === acquisition?.id ? '（' + acquiredCardLabel() + '）' : ''}${showSingleHint ? voyageCopy('（1枚で出せる）',' (Playable on its own)') : ''}${showCallHint ? voyageCopy('（中央の札を奪って役を作れる）',' (Can help take the center card to make a hand)') : ''}`);
        node.classList.toggle('is-selected', selected.has(card.id));
        node.classList.toggle('is-arrange-picked', arranging && movingCard === card.id);
        node.classList.toggle('is-ready', choosing && !arranging && !selected.size && !voyage?.callHelp && playable.has(card.id));
        node.classList.toggle('is-playable', playable.has(card.id) || selectingEffect && eligible.has(card.id));
        node.classList.toggle('is-dim', !arranging && (choosing && (voyage?.callHelp ? callHint.size>0 && !callHint.has(card.id) : !selected.size && playable.size>0 && !playable.has(card.id)) || selectingEffect && !eligible.has(card.id)));
        node.setAttribute('aria-pressed', String(arranging ? movingCard === card.id : selected.has(card.id)));
        // Keep visible own cards available to inspect even when ordinary play is unavailable.
        node.setAttribute('aria-disabled', String(round.phase === 'over' || round.phase === 'retrieve' || (!arranging && !myTurn) || selectingEffect && !eligible.has(card.id)));
        if (arranging) node.removeAttribute('aria-keyshortcuts');
        else node.setAttribute('aria-keyshortcuts', 'Shift+Enter');
    });
    $('ktHandCount').textContent = trf`${hand.length}枚`;
    host.classList.toggle('is-last-card', hand.length === 1 && round.phase !== 'over');
    const drawn = drawnCard();
    const drawNotice = !arranging && !selected.size && drawn;
    $('ktSelection').textContent = arranging ? tr('札を選び、横に移動') : selected.size ? trf`${selected.size}枚を選択中` : drawNotice ? `${acquiredCardLabel()}：${cardName(drawn)}` : myTurn ? '' : tr('相手の手番');
    $('ktSelection').classList.toggle('kt-draw-notice', !!drawNotice);
    $('ktSelection').classList.toggle('is-turn-note', !!tutorial || (!myTurn && !arranging && !selected.size && !drawNotice));
    if (tutorial) $('ktSelection').setAttribute('aria-hidden', 'true');
    else $('ktSelection').removeAttribute('aria-hidden');
    $('ktArrange').textContent = arranging ? tr('並べ替え完了') : tr('並べ替え');
    $('ktArrange').setAttribute('aria-pressed', String(arranging));
    $('ktArrange').disabled = round.phase === 'over' || round.phase === 'retrieve' || ferrying || giving;
    $('ktActions').hidden = arranging;
    $('ktArrangeActions').hidden = !arranging;
    const index = hand.findIndex(card => card.id === movingCard);
    $('ktMoveLeft').disabled = index <= 0;
    $('ktMoveRight').disabled = index < 0 || index >= hand.length - 1;
    positionPrivateDeckFish();
}

function moveHandCard(id, index) {
    const hand = displayHand(match.round.players[ME].hand, manualHandOrder);
    if (!arranging || !hand.some(card => card.id === id)) return;
    manualHandOrder = moveCard(hand, id, index);
    movingCard = id;
    renderHand();
}

const cancelHandDrag = installHandDrag($('ktHand'), {
    enabled: () => arranging,
    pick: id => { movingCard = id; renderHand(); },
    move: moveHandCard
});

installHandInspect($('ktHand'), {
    enabled: () => Boolean(match && !arranging && !$('ktHandInspector').open && $('ktZoom').hidden && $('ktDialog').hidden && $('ktGraveDialog').hidden),
    inspect: id => {
        const node = [...$('ktHand').children].find(card => card.dataset.card === id);
        const card = match?.round.players[ME].hand.find(owned => owned.id === id);
        if (!node || !card) return false;
        openHandInspector(card, node);
        return true;
    }
});

const DEVIL_TITLE = "DEAD MAN'S CHEST";
function renderAbilityFocus(round) {
    const host=$('ktChoiceFocus'), table=$('ktTable');
    renderChoiceFocus(round, table, host, choiceCardNode, round?.turn === ME);
    const active=round?.phase==='deathSwap'&&round.effectTriggerCard?.major&&round.effectTriggerCard.num===15;
    table.classList.toggle('is-devil-choice',Boolean(active));
    const label=active&&host.querySelector('.kt-choice-label');
    if(label&&label.textContent!==DEVIL_TITLE)label.textContent=DEVIL_TITLE;
}

function fitPlayerRating() {
    const panel=$('ktMe'), rating=panel.querySelector('.kt-player-rating');
    if(rating)rating.hidden=false;
    // Let the full label try first. Hide only the rank when the panel's
    // actual width (including name and avatar) cannot contain the row.
    panel.classList.remove('kt-player-name-fit');
    const width=panel.clientWidth;
    const tooWide=width>0 && (rating ? rating.getBoundingClientRect().right>panel.getBoundingClientRect().right-7 : panel.scrollWidth>width+1);
    if(rating)rating.hidden=tooWide;
    panel.classList.toggle('kt-player-name-fit',tooWide);
}
window.addEventListener('resize',fitPlayerRating);
void document.fonts?.ready.then(fitPlayerRating);

function renderMe() {
    const round = match.round;
    const name = el('strong', '', nameAt(ME));
    name.title = nameAt(ME);
    $('ktMe').replaceChildren(name, el('span', 'kt-me-chips kt-chip', `${boardChips(ME)}`), hanPill(ME), badges(ME));
    if (online.view) $('ktMe').append(el('span', 'kt-player-rating', trf`レート${match.ratingResult?.rating ?? match.startRating}`));
    else if (ratingPreview) $('ktMe').append(el('span', 'kt-player-rating', trf`レート${playerRating}`));
    $('ktMe').classList.toggle('is-turn', round.phase !== 'deathSwap' && round.phase !== 'over' && round.turn === ME);
    renderPool($('ktMe'), ME);
    const avatar = seatAvatar(ME);
    if (avatar || guestSeat(ME)) $('ktMe').prepend(avatarImage(avatar?.icon ?? guestSeatArt, 'kt-avatar-seat-icon'));
    $('ktMe').classList.remove('kt-player-name-fit');
    fitPlayerRating();
}

function startBossEntrance(roomCode = null) {
    const holiday = match?.christmasEvent === true;
    if ((!match?.kraken && !holiday) || match.over || match.round?.phase !== 'play' || !Fx.moving() || document.hidden) return;
    if (roomCode) {
        try {
            const storageKey = holiday ? SANTA_SEEN_ROOM : KRAKEN_SEEN_ROOM;
            if (sessionStorage.getItem(storageKey) === roomCode) return;
            sessionStorage.setItem(storageKey, roomCode);
        } catch { /* A fresh entry can still reveal. */ }
    }
    finishBossEntrance();
    releaseBossDeal?.();
    const table = $('ktTable'), hand = $('ktHand'), actions = $('ktActions');
    const reveal = {holiday, resolve:null, timer:0, cancelAudio:null, handWasInert:hand.inert, actionsWereInert:actions.inert};
    bossEntrance = reveal;
    if (!holiday) Music.prime('kraken');
    else Music.prime('match');
    table.classList.add(holiday ? 'is-santa-revealing' : 'is-kraken-revealing');
    hand.inert = actions.inert = true;
    if (holiday) reveal.cancelAudio = Sfx.playSantaEntrance();
    const wait = new Promise(resolve => { reveal.resolve = resolve; });
    reveal.timer = setTimeout(() => {
        finishBossEntrance();
        if ((holiday ? match?.christmasEvent : match?.kraken) && !match.over) {
            openingBossDeal = match.round;
            after();
        }
    }, holiday ? SANTA_ENTRANCE_MS : KRAKEN_ENTRANCE_MS);
    gateFieldSweep(wait);
}

function finishBossEntrance() {
    if (!bossEntrance) return;
    const {timer, resolve, cancelAudio, handWasInert, actionsWereInert} = bossEntrance;
    bossEntrance = null;
    clearTimeout(timer);
    cancelAudio?.();
    $('ktTable').classList.remove('is-kraken-revealing', 'is-santa-revealing');
    $('ktHand').inert = handWasInert;
    $('ktActions').inert = actionsWereInert;
    for (const host of $('ktTable').querySelectorAll('.kt-seat:is([data-kraken-arm],[data-holiday-pose]):not([hidden])')) positionOpponentHand(host);
    resolve();
}

// A one-turn, page-local reservation, not a standing auto-play setting.
let queuedPass = null;
function mayQueuePass(round) {
    return !tutorial && !voyage && !match.over && round.phase === 'play'
        && (!online.view || online.view.status === 'playing')
        && !round.passed.includes(ME) && !cpuExitPrompt && !online.paused;
}
function sameQueuedPassRound(q, round) {
    return q.roomRound ? !!online.view && q.roomRound === onlineRoundKey
        : !online.view && q.round === round;
}
function validateQueuedPass(round) {
    if (!queuedPass) return;
    // A server-side forced PASS or a turn already played in another tab spends it.
    const tookTurn = round.events.slice(queuedPass.after).some(event =>
        event.by === ME && ['pass','play','cede','draw'].includes(event.type));
    if (!sameQueuedPassRound(queuedPass,round) || !mayQueuePass(round) || tookTurn
        || queuedPass.fieldKey !== queuedPassFieldKey(round) || (round.turn === ME && !round.field.kind)) queuedPass = null;
}
function dispatchQueuedPass() {
    if (cpuCardPause) return;
    const q = queuedPass;
    if (!q || q.waiting || match.round.turn !== ME) return;
    q.waiting = true;
    const attempt = () => {
        q.waiting = false;
        if (queuedPass !== q || !match) return;
        const round = match.round;
        validateQueuedPass(round);
        if (queuedPass !== q || round.turn !== ME) return;
        if (cpuCardPause || bossEntrance || $('ktActions').inert || !$('ktGraveDialog').hidden) return;
        if (online.busy) {
            q.waiting = true;
            setTimeout(attempt,40);
            return;
        }
        // Clear before dispatch so later snapshots cannot submit the same pass.
        queuedPass = null;
        renderActions();
        if (!Rules.options(round,ME).canPass) return;
        if (online.view) { void sendAction({type:'pass',id:null}); return; }
        if (Rules.pass(round,ME).ok) { selected = new Set(); after(); }
    };
    if (fieldSweep) fieldSweep.then(() => queueMicrotask(attempt));
    else queueMicrotask(attempt);
}

function renderActions() {
    const round = match.round;
    const mine = round.phase === 'deathSwap' ? Rules.deathSwapCanChoose(round,ME) : round.turn === ME;
    $('ktTable').dataset.ownPlay = String(mine && round.phase === 'play');
    const play = $('ktPlay');
    delete play.dataset.invalid;
    play.removeAttribute('aria-disabled');
    const pass = $('ktPass');
    pass.removeAttribute('aria-pressed');
    pass.removeAttribute('title');
    delete pass.dataset.passQueued;
    const drawButton = $('ktDraw');
    drawButton.hidden = true;
    pass.hidden = false;
    if (mine && round.phase === 'ferry') {
        play.textContent=tr('追加で出す');
        play.disabled=selected.size!==1||!Rules.ferryCandidates(round,ME).some(card=>selected.has(card.id));
        pass.textContent=tr('見送る');pass.disabled=false;drawButton.disabled=true;
        return;
    }
    if (mine && round.phase === 'exchange') {
        play.textContent = tr('1枚交換する');
        play.disabled = selected.size !== 1 || !Rules.exchangeCandidates(round, ME).some(card => selected.has(card.id)) || !round.deck.length;
        pass.textContent = tr('交換しない'); pass.disabled = false; drawButton.disabled = true;
        return;
    }
    if (mine && round.phase === 'deathSwap') {
        play.textContent = tr('この札で参加');
        play.disabled = selected.size !== 1 || !round.players[ME].hand.some(card => selected.has(card.id));
        pass.textContent = tr('参加しない'); pass.disabled = false; drawButton.disabled = true;
        return;
    }
    if (mine && round.phase === 'give') {
        play.textContent = round.players[ME].hand.length === 1 ? tr('渡して上がる') : tr('1枚渡す');
        play.disabled = selected.size !== 1 || !round.players[ME].hand.some(card => selected.has(card.id));
        pass.textContent = tr('渡さない'); pass.disabled = false; drawButton.disabled = true;
        return;
    }
    if (mine && round.phase === 'trash') {
        const minor=round.trashKind!=='death'&&round.players[ME].hand.some(c=>selected.has(c.id)&&!c.major);
        play.textContent = minor?(round.players[ME].hand.length===1?poolCopy('捨てて上がる','Discard to win'):poolCopy('捨てる','Discard')):(round.players[ME].hand.length === 1 ? tr('除外して上がる') : tr('除外する'));
        play.disabled = selected.size !== 1 || !Rules.trashCandidates(round, ME).some(card => selected.has(card.id));
        pass.textContent = round.trashKind==='death'?tr('除外しない'):poolCopy('手放さない','Keep cards');
        pass.disabled = false;
        drawButton.disabled = true;
        return;
    }
    const opts = Rules.options(round, ME);
    const pick = selectionPlay();
    play.textContent = pick.kind === 'call' ? tr('コール') : pick.kind === 'role' ? tr('役を出す') : tr('出す');
    play.disabled = !(mine && round.phase === 'play' && pick.cards.length);
    if (!play.disabled && !pick.res.ok && rejectedSelection===selectionStamp(round,pick)) play.dataset.invalid = '';
    const advance = mayQueuePass(round) && !mine;
    pass.textContent = queuedPass ? poolCopy('パス予約中','Pass queued') : tr('パス');
    pass.disabled = !(opts.canPass || advance || queuedPass);
    if (advance || queuedPass) {
        pass.setAttribute('aria-pressed',String(!!queuedPass));
        pass.title = queuedPass ? poolCopy('もう一度押すと解除','Tap again to cancel')
            : poolCopy('次の自分の番にパスを予約','Queue a pass on your next turn');
    }
    if (queuedPass) pass.dataset.passQueued = '';
    const showDraw = !tutorial && opts.canDraw;
    drawButton.disabled = !showDraw;
    drawButton.hidden = !showDraw;
    pass.hidden = showDraw;
}

// Hold only newly forced CPU announcements. Polls may redraw seats from newer
// authoritative snapshots; they must not reveal the badge or log line ahead of the bubble.
function visiblePassEvents(events) {
    if (!events.length) return events;
    pendingPassMessage = null;
    if (!Fx.moving() || document.hidden) return events;
    let afterRole = !!fieldSweep, first = -1, last;
    for (const [index,event] of events.entries()) {
        if (event.type === 'play') afterRole = afterRole || (event.kind !== 'normal' && seatShip(event.by) !== null);
        if (!afterRole || event.type !== 'pass' || !event.auto || event.by === ME ||
            (online.view && !online.view.members[event.by]?.cpu)) continue;
        pendingCpuPasses.set(event.by, event);
        if (first < 0) first = index;
        last = event;
    }
    if (first < 0) return events;
    pendingPassMessage = {last,tail:events.slice(first)};
    return events.slice(0,first);
}

function revealCpuPass(event) {
    if (pendingCpuPasses.get(event.by) !== event || !match) return;
    pendingCpuPasses.delete(event.by);
    seatPlate(event.by)?.querySelector('.kt-badges')?.replaceWith(badges(event.by));
    if (pendingPassMessage?.last === event) {
        const {tail} = pendingPassMessage;
        pendingPassMessage = null;
        renderMessage(tail, turnHints ? Rules.listMoves(match.round, ME) : []);
    }
}

function renderMessage(events, moves) {
    const round = match.round;
    const practiceGuide = Boolean(voyage || (!tutorial && !online.view && !ratingPreview && !match.kraken));
    const fresh = events.map(describe).filter(Boolean);
    const box = $('ktMessage');
    if (fresh.length) box.dataset.last = fresh.slice(-2).join(' ／ ');
    let text = box.dataset.last || '', guidance = null;
    if (round.phase === 'deathSwap' && !Rules.deathSwapCanChoose(round,ME)) text = tr('選択済み。ほかの参加者の選択を待っています。');
    if (round.phase === 'deathSwap' ? Rules.deathSwapCanChoose(round,ME) : round.phase !== 'over' && round.turn === ME) {
        const pick = selectionPlay();
        if (round.phase === 'trash') text = round.trashKind === 'death'
            ? tr('死神の効果：コートカード（小札11〜14）を1枚だけ除外できます。最後の1枚も除外して上がれます。')
            : tr(ABILITY.banish) + poolCopy('：小札は墓地へ、大札は除外。最後の1枚でも上がれます。',': Discard a Minor or exile a Major. You can go out with your final card.');
        else if (round.phase === 'deathSwap') text = round.effectTriggerCard?.num === 15
            ? (round.deathSwap?.seats[0] === ME
                ? poolCopy('参加者で1枚交換。不参加の相手から、持っていれば1Đずつ受け取る。','Players who join swap one card. Collect 1Đ from each who skips and can pay.')
                : poolCopy('参加するなら札を1枚。見送ると、持っていれば悪魔に1Đ。','Choose 1 card to join. If you skip, pay the Devil 1Đ if you can.'))
            : tr('死神の交換：渡す手札を1枚選ぶか、参加しないを押してください。選んだ人だけで交換します。');
        else if (round.phase === 'give') text = trf`${tr(ABILITY.hang)}：${nameAt(round.giveTo)} に渡す手札を1枚選んでください。渡さないこともできます。`;
        else if (round.phase === 'exchange') text = tr('悪魔の効果：任意の手札を1枚捨て、山札から1枚引いて交換できます。見送ることもできます。');
        else if (round.phase==='ferry') {
            const next=Rules.ferryCandidates(round,ME).find(card=>selected.has(card.id));
            text=next&&round.players[ME].hand.length===1 ? tr('この大札で上がると、切札 +1Đ')
                : (next && selectedCardEffect(round,ME,[next],SUIT_NAME,{ferried:true})) || tr('死神：大札0〜12を1枚追加で出せます');
        }
        else if (round.phase === 'play' && pick.cards.length && !arranging) {
            if (!pick.res.ok && rejectedSelection===selectionStamp(round,pick)) {
                const completions = pick.cards.length >= 5 ? [] : (moves.length ? moves : Rules.listMoves(round, ME))
                    .filter(move => move.cards.length > pick.cards.length && pick.cards.every(card => move.cards.some(c => c.id === card.id)))
                    .sort((a,b) => a.cards.length - b.cards.length);
                guidance = selectionGuide({...pick,round,lang:tableLanguage(),completions,hand:round.players[ME].hand,
                    formatRank:Rules.numberKey,translate:tr});
                text = guidance;
            } else {
                text = cardSelectionCopy(pick.cards,{lang:tableLanguage(),
                    last:round.players[ME].hand.length===1});
                if(text===poolCopy('特別な効果はありません。','No special effect.'))
                    text=raidFooterGuidance()||text;
            }
        }
        else if (hint) text = tr(hint);
        else if (!pick.cards.length && round.phase === 'play' && !arranging) {
            const guide = !turnHints && !practiceGuide ? tr('札を選んでください')
                : moves.some(move => move.type==='normal' && move.cards.length === 1)
                    ? (voyage ? voyageCopy('✓の札は1枚で出せる。札を選んで「出す」。','Cards with a ✓ can be played on their own.') : tr('光っている札を選んで「出す」'))
                : voyage && moves.some(move => move.type==='call') ? voyageCopy('中央の札を奪い、手札4枚と合わせて5枚役を作れる。','Take the center card and use four of yours to make a five-card hand.')
                : moves.length ? tr('組み合わせで出せます。光っている札を選択')
                : round.field.kind ? (practiceGuide ? voyageCopy('今は出せる札がない。「パス」で次の人へ。','No cards can be played now. Tap Pass to hand over the turn.') : tr('返せる札がありません。パスできます'))
                : Rules.options(round, ME).canDraw ? tr('出せる札がありません。1枚引けます')
                : tr('出せる札がありません');
            // Keep fresh turn transitions and draw feedback, not stale descriptions.
            const context = drawnCard() && text ? text : events.filter(event => ['pass', 'clear', 'cede'].includes(event.type)).map(describe).at(-1);
            text = raidFooterGuidance() || (practiceGuide && !moves.length && round.field.kind ? guide : context ? `${context} ／ ${guide}` : guide);
        }
    }
    if(round.phase==='play'&&round.turn!==ME&&!arranging)text=raidFooterGuidance()||text;
    if (guidance) {
        box.replaceChildren(el('strong','kt-selection-verdict',guidance));
    } else box.textContent = text;
    if ($('ktMessageDialog').open) $('ktMessageFull').textContent = text;
    syncMessageDetails();
}

function syncMessageDetails() {
    const line = $('ktMessage');
    $('ktMessageMore').hidden = line.scrollHeight <= line.clientHeight;
}

new ResizeObserver(syncMessageDetails).observe($('ktMessage'));
$('ktMessageMore').addEventListener('click', () => {
    $('ktMessageFull').textContent = $('ktMessage').textContent;
    $('ktMessageDialog').showModal();
});

function renderTurnHints(events = []) {
    const moves = cardGlowEnabled() ? Rules.listMoves(match.round, ME) : [];
    renderHand(moves);
    renderMessage(events, moves);
}

// Draws the table and plays the effects for what happened since the last draw.
// Returns the presentation length for the result screen; CPU only waits for the field sweep.
function render() {
    online.view?.members?.forEach(m=>preloadShip(m.shipId));
    const round = match.round;
    if (round.phase === 'over' && !Fx.moving()) liveRoomScoreboard = null;
    if (round.phase !== 'over') {
        liveRoomScoreboard = {
            chips: match.chips.slice(),
            han: match.chips.map((_, seat) => seatHan(match, seat, { preview: seat === ME }))
        };
    }
    prepareRoundChipCount();
    syncTableAudio();
    // Keep the initial deal unconsumed until the opponents and room light are in place.
    const events = bossEntrance ? [] : round.events.slice(seenEvents);
    if (events.length) skipStampSeats = nextSkipStamps(skipStampSeats, round.events, seenEvents, match.seats);
    const visibleEvents = visiblePassEvents(events);
    const previousAcquisition = acquisition;
    acquisition = updateAcquisition(acquisition, round.players[ME].hand, ME, events, round.phase === 'over');
    const retrieved = events.findLast(event=>event.type==='retrieve'&&event.by===ME);
    if (retrieved && previousAcquisition?.owned && round.phase!=='over') {
        const added=round.players[ME].hand.filter(card=>!previousAcquisition.owned.has(card.id));
        if (added.length===1) acquisition={...acquisition,id:added[0].id,source:'retrieve'};
    }
    const transferOrigins=new Map();
    if(Fx.moving()) for(const event of events) if(event.type==='give') {
        const card=event.by===ME&&event.card?$('ktHand').querySelector('[data-card="'+event.card.id+'"]'):null;
        const origin=card?rectOf(card):rectOf(outerFanCard(event.by))??handBox(event.by);
        if(origin?.width&&origin.height)transferOrigins.set(event,origin);
    }
    const feedback = updateTurns(turnFeedback, round, ME, events);
    turnFeedback = feedback.state;
    if (!bossEntrance) seenEvents = round.events.length;
    const fieldBefore = events.some(e => e.type === 'clear' || (e.type === 'play' && e.kind === 'call')) ? captureField() : [];
    const deathBatches = deathReapBatches(events), deathOrigins = new Map();
    const swap=new Map(), trashOrigins=new Map();
    if (Fx.moving()) for(const event of events)if(event.type==='trash'){
        const handSize=new Set(round.players[ME].hand.map(card=>card.id));
        const lost=event.by===ME?[...$('ktHand').children].filter(node=>!handSize.has(node.dataset.card)):[];
        const origin=lost.length===1?rectOf(lost[0]):rectOf(outerFanCard(event.by))??handBox(event.by);
        if(origin?.width&&origin.height)trashOrigins.set(event,{origin,card:lost.length===1?lost[0].cloneNode(true):null});
    }
    if (Fx.moving() && events.some(event=>event.type==='deathSwapComplete'&&event.devil)) {
        const owned=new Set(round.players[ME].hand.map(card=>card.id));
        const lost=[...$('ktHand').children].filter(node=>!owned.has(node.dataset.card));
        if (lost.length===1) swap.set(ME,rectOf(lost[0]));
        for(const event of events)if(event.type==='devilCardTransfer'&&!swap.has(event.from))swap.set(event.from,handBox(event.from));
    }
    if (Fx.moving()) for (const targets of deathBatches.values()) for (const event of targets) {
        const card = event.from === ME ? $('ktHand').querySelector('[data-card="'+event.card.id+'"]') : null;
        const fan = card ? rectOf(card) : handBox(event.from);
        if (fan?.width && fan.height) deathOrigins.set(event, card ? fan : Fx.boxAt({
            x:fan.left+fan.width/2,y:fan.top+fan.height/2,
        },30,45));
    }
    $('ktTable').classList.toggle('kt-crimson-kraken', match.crimsonKraken === true);
    const krakenTitle = $('ktKrakenTitle');
    krakenTitle.hidden = !match.kraken && !match.christmasEvent;
    krakenTitle.classList.toggle('kt-holiday-title',match.christmasEvent === true);
    if (match.christmasEvent) krakenTitle.textContent=poolCopy('クリスマス特別卓','Christmas Special Table');
    else if (online.view?.raid) krakenTitle.textContent=poolCopy('海上レイド','High Seas Raid');
    else if (match.kraken) krakenTitle.textContent = match.crimsonKraken
        ? poolCopy('伝説戦：紅クラーケン', 'Legendary Encounter: Crimson Kraken')
        : poolCopy('伝説戦：クラーケン', 'Legendary Encounter: Kraken');
    // Once the last round is settled the label stays on it.
    const raidProgress=online.view?.raid ? raidRoundProgress(match) : null;
    syncRaidEncounter(online.view?.raid,raidProgress);
    const jpView=online.view;
    raidJackpot.sync({code:jpView?.code,raid:jpView?.raid,number:raidProgress?.number,
        over:round.phase==='over',freshDeal:!round.events.some(event=>['play','pass','draw'].includes(event.type)),
        near:round.players.some((p,i)=>!jpView?.members?.[i]?.cpu&&p.hand.length===1)});
    raidJackpot.prepareFinishing(events.some(event=>event.type==='win'));
    $('ktRound').textContent = raidProgress
        ? (match.over ? poolCopy(`全${match.played}局`, `${match.played} rounds played`)
            : poolCopy(`第${raidProgress.number}局`,`Round ${raidProgress.number}`))
        : voyage ? poolCopy('1局だけ','One round') : match.over ? trf`全${match.rounds}局` : `${roundLabel(match, tableLanguage())} / ${match.rounds}`;
    $('ktDeck').textContent = String(round.deck.length);
    $('ktDeck').setAttribute('aria-label', tr('山札 ') + round.deck.length + tr('枚'));
    // Hiding a live seat restarts the card-back fade on each room snapshot.
    const top = $('ktSeatTop');
    const hideTop = match.seats !== 4;
    if (top.hidden !== hideTop) top.hidden = hideTop;
    for (const [seat, host] of seatSlots()) renderSeat(seat, host);
    if(round.phase!=='over')for(const node of $('ktTable').querySelectorAll('.is-thrown'))node.classList.remove('is-thrown');
    renderField(events);
    renderAbilityFocus(round);
    renderMe();
    syncPrivateDeckFish(online.view?.raid,raidProgress);
    for (const mark of document.querySelectorAll('.kt-last-card-guide')) {
        if (round.phase === 'over' || round.players[Number(mark.dataset.seat)]?.hand.length !== 1) mark.remove();
    }
    renderTableSeatCues(round);
    renderTurnHints(visibleEvents);
    validateQueuedPass(round);
    renderActions();
    renderSessionControls();
    if (tutorial) tutorial.paint();
    else if (voyage) renderVoyageCoach();
    const duration = playEffects(events, fieldBefore, feedback, deathBatches, deathOrigins, transferOrigins, swap, trashOrigins);
    if (roundChipCount && match.lastResult?.winner === null) startRoundChipCount();
    dispatchQueuedPass();
    return duration;
}

function devilResult(events, complete) {
    // Each swap resolves atomically, so these events are in the same batch as completion.
    const previous = events.slice(0, events.indexOf(complete)).findLastIndex(event => event.type === 'deathSwapComplete');
    const deltas = events.slice(previous + 1, events.indexOf(complete)).filter(event => event.by === complete.by);
    return {
        cards: deltas.filter(event => event.type === 'devilCardTransfer'),
        han: deltas.filter(event => event.type === 'devilHanTransfer')
    };
}

// ---- Effects -------------------------------------------------------------

const rectOf = (node) => node?.getBoundingClientRect();

function seatHost(seat) {
    return seatSlots().find(([s]) => s === seat)?.[1] || null;
}

// The name plate of a seat: where bubbles, stamps and chips go.
function seatPlate(seat) {
    return seat === ME ? $('ktMe') : seatHost(seat)?.querySelector('.kt-seat-panel');
}

function seatHanPill(seat) {
    return seatPlate(seat)?.querySelector('.kt-seat-doubloons');
}

// Where a seat's cards come from: your hand, or the backs an opponent is holding.
function outerFanCard(seat) {
    return seat===ME?null:seatHost(seat)?.querySelector('.kt-opponent-hand .kt-fan-card:last-child');
}

function handBox(seat) {
    if (seat === ME) return rectOf($('ktHand'));
    const fan = seatHost(seat)?.querySelector('.kt-opponent-hand');
    return fan && !fan.hidden ? rectOf(fan) : rectOf(seatPlate(seat));
}

function captureField() {
    if (!Fx.moving()) return [];
    return [...$('ktFieldCards').querySelectorAll('.kt-card')].map(node => {
        const ghost = node.cloneNode(true);
        ghost.classList.remove('is-arriving','is-landed');
        return {node:ghost,rect:Fx.fieldCardPose(node)};
    });
}

const fieldCentre = () => {
    const rect = rectOf($('ktFieldCards'));
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};
// Stamps sit low on the field so they do not cover the cards.
const stampPoint = () => {
    const rect = rectOf($('ktFieldState'));
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

// Cards leave the deck as a small card, not at the size of the deck label.
function deckBox() {
    const rect = rectOf($('ktDeck'));
    return Fx.boxAt({ x: rect.left + 10, y: rect.top + rect.height / 2 }, 16, 24);
}

function seatBackArt(seat){
    return backArt(online.view?.members?.[seat]?.cardBackId,BACK_URL);
}

function backCard(seat) {
    const back = artImage(seatBackArt(seat), 'kt-fx-back');
    back.width = 80;
    back.height = 120;
    return back;
}

// Cards of one play fly from the hand or seat to the field. When the field was cleared by the same play
// (two eights, the World) they land on screen only and are swept away with the rest.
function measureTransientPlay(cards, fan) {
    const field = $('ktFieldCards');
    const group = el('div', 'kt-field-play kt-field-top kt-field-measure');
    group.setAttribute('aria-hidden', 'true');
    if (fan) group.dataset.fieldFan = 'true';
    group.append(...cards.map(card=>cardNode(card)));
    field.append(group);
    const slots = [...group.children].map(Fx.fieldCardPose);
    group.remove();
    return slots;
}

const elementalSound = Object.freeze({16:'tower',17:'star',18:'moon',19:'sun'});

// A same-response CALL and auto-pass can leave the final field empty.
// Recover the already-public center card from the plays up to this CALL.
function callCardBefore(history, index, fieldBefore) {
    for(let i=index-1;i>=0;i--){
        const e=history[i];
        if(e.type==='clear')return null;
        if(e.type==='play'||e.type==='start'){
            return e.kind!=='call' && e.cards?.length===1 ? e.cards[0] : null;
        }
    }
    const candidate=fieldBefore.findLast(({node})=>node.dataset.card)?.node.dataset.card;
    return candidate ? Rules.buildDeck().find(c=>c.id===candidate) ?? null : null;
}

function flyPlay(event, at, floating, sweepBefore, finishing=false, accent = false, onWinningLanding, playArcana, called, fieldBefore, mighty = false) {
    const cards=called?[...event.cards,called]:event.cards;
    const fanOrder=called?layoutRole(cards,event.role):cards;
    const nodes = cards.map((card) => $('ktFieldCards').querySelector(`[data-card="${card.id}"]`));
    const fan = event.by === ME ? null : handBox(event.by);
    const source = fan ? Fx.boxAt({x:fan.left+fan.width/2,y:fan.top+fan.height/2},30,45) : null;
    const centre = fieldCentre();
    const transient = Fx.moving() && nodes.some(node=>!node) ? measureTransientPlay(fanOrder,cards.length===5) : [];
    const fieldWidth = rectOf($('ktFieldCards').querySelector('.kt-field-top .kt-card'))?.width || 56;
    const arrivals=[];
    let cardTop=Infinity;
    const jackpotFinish=finishing && raidJackpot.beat()==='waiting';
    const last=finishing&&Fx.moving()?event.cards.length-1:-1;
    let impactUntil=null;
    const singleWin=finishing && event.kind==='normal' && event.cards.length===1;
    const paperLanding=!finishing && !online.view?.raid && event.kind==='normal'
        && event.cards.every(card=>!card.major && card.num!==8);
    cards.forEach((card, index) => {
        const node = nodes[index];
        const slot=fanOrder.indexOf(card);
        const isCalled=card===called;
        const offset = (slot - (cards.length - 1) / 2) * (fieldWidth * 0.75);
        const to = (node && Fx.moving() ? Fx.fieldCardPose(node) : rectOf(node)) || transient[slot] || Fx.boxAt({ x: centre.x + offset, y: centre.y }, fieldWidth, fieldWidth * 1.5);
        const oldPos=isCalled ? fieldBefore.find(({node})=>node.dataset.card===card.id)?.rect : null;
        const lingering=isCalled ? floating.find(({node})=>node.dataset.card===card.id) : null;
        const from = oldPos || lingering?.rect || (!isCalled && ((event.by === ME && playOrigins.get(card.id)) || source)) || to;
        if (node) node.classList.add('is-arriving');
        cardTop=Math.min(cardTop,to.top);
        const ghost = cardNode(card);
        const agari=index===last;
        const launch=(delay)=>{
            if(isCalled){
                const take=wait=>{
                    Fx.later(wait,()=>Sfx.roleSound('take'));
                    return Fx.take(ghost,from,to,{liftAt:wait,hold:wait+150,duration:220,keep:!node});
                };
                if(!lingering)return take(delay);
                // When the play and CALL were batched, move the original
                // center card from its landing instead of showing two copies.
                return Fx.untilPresentationReady(done=>Fx.later(delay,()=>{
                    lingering.node.remove();
                    take(0).then(done);
                }));
            }
            if(agari && jackpotFinish)
                return Fx.fly(ghost,from,to,{duration:240,delay,keep:!node});
            if(agari){
                ghost.classList.add('kt-fx-agari-slam');
                Fx.later(delay+Fx.AGARI_SLAM_MS-160,()=>Sfx.roleSound('finishWindup'));
                return Fx.slam(ghost,from,to,{...Fx.AGARI_FLIGHT,duration:Fx.AGARI_SLAM_MS,delay,spin:-8,keep:!node});
            }
            return Fx.fly(ghost,from,to,{duration:240,delay,keep:!node,spin:event.by===ME?0:-12});
        };
        const finish = () => {
            if (node?.isConnected) {
                node.classList.remove('is-arriving');
                node.classList.add('is-landed');
            }
            const landed=node?.isConnected?node:ghost;
            if(paperLanding && Fx.moving() && landed.isConnected && !document.hidden)
                landed.animate([{scale:'1.045'},{scale:'1'}],{duration:95,easing:'ease-out',id:'kt-paper-landing'});
            if(agari&&!jackpotFinish&&(node?.isConnected||ghost.isConnected)){
                Fx.agariStrike(to,$('ktFelt'),$('ktApp'),event.by===ME,undefined,!!match.lastResult?.hanPool?.collected);
                if (accent) impactUntil = Sfx.playTableImpact('role');
                else if (!singleWin) Sfx.roleSound('finish');
            }
            if (!document.hidden && event.kind==='normal' && event.cards.length===1 && card.major && elementalSound[card.num]) {
                if (!finishing) playArcana(elementalSound[card.num]);
                if(Fx.moving()&&(node?.isConnected||ghost.isConnected)){
                    showElementalLanding({layer:document.querySelector('.kt-fx'),card:rectOf(node?.isConnected?node:ghost)||to,number:card.num,later:Fx.later});
                }
            }
            if (agari && singleWin && !jackpotFinish) Sfx.playTableImpact('single', { finishCoins: !match.lastResult?.hanPool?.collected });
            if (agari && !called) onWinningLanding?.();
        };
        const delay = at + (isCalled ? 200 : index * 20) + (agari&&!jackpotFinish?Fx.AGARI_PAUSE_MS:0);
        arrivals.push(sweepBefore
            ? Fx.untilPresentationReady(resolve=>Fx.after(delay,sweepBefore,()=>launch(0).then(finish).then(resolve))) : launch(delay).then(finish));
        if (!node) {
            if(lingering)floating.splice(floating.indexOf(lingering),1);
            floating.push({ node: ghost, rect: to, pending: true });
        }
    });
    const landing = at + (called ? 570 : (last<0||jackpotFinish?240:Fx.AGARI_PAUSE_MS+Fx.AGARI_SLAM_MS) + (event.cards.length - 1) * 20);
    const strong = mighty || event.kind !== 'normal' || event.cards.length >= 2;
    if(last<0&&!jackpotFinish)Fx.after(landing, sweepBefore, () => {
        if (!paperLanding) Fx.impact(nodes[0] ? rectOf(nodes[0]) : Fx.boxAt(centre, fieldWidth, fieldWidth * 1.5), { strong });
        if (strong && !mighty && !paperLanding) Fx.shake($('ktFelt'), event.kind === 'normal' ? 4 : 7);
        if (singleWin) Sfx.playTableImpact('single');
    });
    if(last<0&&!jackpotFinish&&!accent&&!singleWin&&!event.raidTone)Sfx.play('card', landing / 1000);
    const arrived=Promise.all(arrivals);
    if (finishing && called) Fx.after(0, arrived, onWinningLanding);
    return { landing, cardTop, arrived, impactUntil:()=>impactUntil };
}

function revisedRolePlay(event,at,sweepBefore,fieldBefore,finishing,cheer,onWinningLanding) {
    const plays=match.round.field.plays;
    const top=plays.at(-1);
    if(!top || top.by!==event.by || top.cards.length!==event.cards.length || !event.cards.every(card=>top.cards.some(c=>c.id===card.id)))return null;
    const taken=event.kind==='call'?plays.at(-2)?.cards[0]:null;
    const cards=taken?[taken,...event.cards]:event.cards;
    const plan=makeRoleJuice(event,cards,taken);
    if(!plan)return null;
    const nodes=new Map([...$('ktFieldCards').querySelectorAll('.kt-field-top .kt-card')].map(node=>[node.dataset.card,node]));
    if(!cards.every(card=>nodes.has(card.id)))return null;
    const borrowedFrom=taken?fieldBefore.find(({node})=>node.dataset.card===taken.id)?.rect:null;
    const mine=event.by===ME;
    // Resolve card origins now: the renderer can clear the hand map while a previous sweep finishes.
    const origins=new Map(playOrigins);
    const alreadyPaced=online.view ? online.view.members[event.by]?.cpu===true : !mine;
    const effect=animateRole(plan,{fx:Fx,sound:Sfx,nodes,alreadyPaced,table:$('ktFelt'),cardNode,mine,suppressCannon:seatShip(event.by)!==null,source:mine?null:handBox(event.by),
        origin:card=>mine?origins.get(card.id):null,borrowedFrom,at,sweepBefore,legacy:(playSound)=>roleBanner(event,0,playSound),finishing,app:$('ktApp'),
        cheer,onWinningLanding,tableOnlyImpact:!!match.lastResult?.hanPool?.collected,face:krakenSeatArm(event.by) ? null : seatRoleFace(event.by)});
    if(effect.ready)gateFieldSweep(effect.ready);
    return effect;
}

function roleBanner(event, at, playSound = true) {
    const han = rolePlayHan(event.role, event.kind === 'call');
    const tier = han >= LEGEND_HAN ? 'legend' : han >= BIG_HAN ? 'big' : 'normal';
    const role = tr(ruleRoleName(event.role), 'en').toUpperCase();
    const player = nameAt(event.by);
    const sub = event.kind === 'call' ? 'CALL · ' + player : player;
    Fx.later(at, () => {
        const length = Fx.banner(role, rectOf($('ktFelt')), tier, sub, {title:true});
        if (tier !== 'normal') Fx.later(120, () => Fx.flash(tier === 'legend' ? 'white' : 'gold'));
        return length;
    });
    if(playSound)Sfx.play(tier === 'legend' ? 'legend' : 'role', at / 1000);
    return tier === 'legend' ? 1300 : 950;
}

const STAMPS = {
    cut: [tr('8カット'), 'red', 'slash'],
    back: [tr('11バック'), 'purple', 'stamp'],
    skip: [tr('スキップ'), 'blue', 'stamp'],
    lock: [tr('ロック'), 'gold', 'stamp'],
    unlock: [tr('ロック解除'), 'gold', 'stamp'],
    reset: [tr('効果リセット'), 'gold', 'stamp'],
    trash: [tr('除外'), 'red', 'stamp'],
    deathSwapStart: [tr('交換'), 'purple', 'stamp']
};

function gateFieldSweep(wait) {
    if (!wait) return;
    const sweep = fieldSweep ? Promise.all([fieldSweep, wait]) : wait;
    fieldSweep = sweep;
    sweep.then(() => { if (fieldSweep === sweep) fieldSweep = null; });
    if (online.view) waitForCpuPresentation(sweep);
}

// Original losing-hand throw, with only local visible faces and cosmetic opponent backs.
function throwAgariHands(winner) {
    if(!Fx.moving())return;
    const thrown=[],round=match.round;
    for(let seat=0;seat<match.seats;seat++){
        if(seat===winner||!round.players[seat].hand.length)continue;
        if(seat===ME){
            const hand=$('ktHand');
            for(const node of hand.querySelectorAll('.kt-card'))thrown.push({node:node.cloneNode(true),rect:rectOf(node)});
            hand.classList.add('is-thrown');
            continue;
        }
        const box=handBox(seat);
        if(!box)continue;
        const count=Math.min(8,round.players[seat].hand.length);
        for(let i=0;i<count;i++){
            const x=box.left+box.width/2+(i-(count-1)/2)*7;
            thrown.push({node:backCard(seat),rect:Fx.boxAt({x,y:box.top+box.height/2},30,45)});
        }
        seatHost(seat)?.querySelector('.kt-opponent-hand')?.classList.add('is-thrown');
    }
    Fx.toss(thrown);
}

// Plays the effects of one batch of events in order and returns the total time.
const abilityEventBoundary = new Set(['play','pass','draw','cede','start','deathSwapComplete']);
function isGrogSkip(events, event) {
    const index = events.indexOf(event);
    if (index < 1) return false;
    const cause = events.slice(0,index).findLast(e => abilityEventBoundary.has(e.type));
    return cause?.type === 'play' && cause.kind === 'normal' && cause.cards.some(card => card.major && card.num === 5);
}
function playConsequences(events, start) {
    const end = events.findIndex((event, index) => index >= start && abilityEventBoundary.has(event.type));
    return events.slice(start, end < 0 ? events.length : end);
}
// Use the clear event to announce instant abilities; also recognize old saved cut events.
function namedConsequence(events, event) {
    const index = events.indexOf(event);
    if (index <= 0) return null;
    const cause = events.slice(0, index).findLastIndex(e => abilityEventBoundary.has(e.type));
    if (cause < 0) return null;
    const consequences = playConsequences(events, cause + 1);
    const { label } = playAbility(events[cause], consequences) || {};
    const first = type => consequences.find(e => e.type === type);
    const cue = label === ABILITY.mighty ? first('cut') || first('clear')
        : label === ABILITY.clearance ? first('reset')
        : label === ABILITY.world ? first('clear') : null;
    if (event === cue) return { label, announce: true };
    return null;
}

// Mighty Cut already cleared the rules state. Hold the visible pile briefly,
// without moving the table, playing another sound, or changing the ruling.
function holdStrengthPile(items, ready) {
    if (!items.length || !Fx.moving() || document.hidden) return ready;
    return Fx.untilPresentationReady(done => Fx.after(0, ready, () => {
        if (!Fx.moving() || document.hidden) { done(); return; }
        const tremors = items.filter(({node}) => node.isConnected).map(({node}, index) => {
            const side = index % 2 ? -1 : 1;
            const frames = [0, -3, 2.4, -1.5, .7, 0].map(x => ({translate: (x*side)+'px 0'}));
            const motion = node.animate(frames,{duration:280,easing:'ease-out',id:'kt-strength-pile-charge'});
            return motion.finished.catch(() => {});
        });
        Promise.all(tremors).then(done);
    }));
}

function ruleImpactAnchors(play, floating) {
    return play.cards.map(card => {
        const settled = $('ktFieldCards').querySelector('[data-card="' + card.id + '"]');
        return settled || floating.find(({node})=>node.dataset.card === card.id)?.rect;
    }).filter(Boolean);
}

function dealBossOpening() {
    const hands = [
        [ME, [...$('ktHand').children]],
        ...seatSlots().map(([seat,host])=>[seat,[...host.querySelectorAll('.kt-fan-card')]]),
    ];
    const origin = deckBox(), jobs = [], covered = [];
    const laps = Math.max(...hands.map(([,cards])=>cards.length));
    const duration = 285, stride = 25;
    const withMusic = Music.isOn();
    const leadIn = withMusic ? 255 : 105;
    let finishAt = 0;
    for (let lap = 0, index = 0; lap < laps; lap++) {
        Sfx.play('deal', (leadIn + index * stride) / 1000, withMusic ? .45 : 1);
        for (const [seat,hand] of hands) {
            const card = hand[lap];
            if (!card) continue;
            const delay = leadIn + index++ * stride;
            const back = backCard(seat);
            back.classList.add('kt-kraken-deal-card');
            const target = rectOf(card);
            if (!target?.width) continue;
            covered.push(card.animate([{opacity:0},{opacity:0}],{delay:delay+duration,duration:1,fill:'backwards'}));
            jobs.push(Fx.fly(back,origin,target,{duration,delay}));
            finishAt = delay + duration;
        }
    }
    const hand = $('ktHand'), actions = $('ktActions');
    const handWasInert = hand.inert, actionsWereInert = actions.inert;
    hand.inert = actions.inert = true;
    const wait = Fx.untilPresentationReady(done=>{
        Promise.all(jobs).then(done);
        Fx.later(finishAt + 80,done);
    });
    gateFieldSweep(wait);
    const release = () => {
        if (releaseBossDeal !== release) return;
        releaseBossDeal = null;
        $('ktTable').classList.remove('is-kraken-dealing');
        covered.forEach(animation=>animation.cancel());
        hand.inert = handWasInert;
        actions.inert = actionsWereInert;
    };
    releaseBossDeal = release;
    $('ktTable').classList.add('is-kraken-dealing');
    wait.then(release);
    return {ms:finishAt,ready:wait};
}

function playEffects(events, fieldBefore, feedback, deathBatches, deathOrigins, transferOrigins, swap, trashOrigins) {
    if (!events.length || !Fx.active()) return 0;
    const round = match.round;
    const lightingMatch = match;
    const floating = [];
    const propVisibility = propVisibilityGeneration;
    const skipGeneration = feedbackGeneration;
    const batchStart = round.events.length - events.length;
    const liveProp = () => propVisibility === propVisibilityGeneration && !document.hidden;
    const released = releasedSuitLocks(round.events, round.events.length - events.length);
    const playRelease = event => {
        if (released.has(event) && liveProp() && Fx.active()) Sfx.playTableFoley('suit-unlock');
    };
    const playArcana = key => { if (liveProp()) Sfx.playArcanaResolution(key); };
    let at = 0;
    let sweepBefore = fieldSweep;
    let ordinaryFieldClear=false;
    let arrived = null;
    let callReady = null;
    const win=events.find(event=>event.type==='win');
    const jpWin=!!win&&raidJackpot.beat()==='waiting';
    const finisher=win&&!win.openingWin&&!['trash','give'].includes(win.method)
        ? events.findLast(event=>event.type==='play'&&event.by===win.by) : null;
    // The last card's physical landing, not the later winner banner, owns this beat.
    const winKey = win ? resultIdentity() : null;
    const order = match.over ? ranking(match) : [];
    const endKey=resultIdentity();
    let dock=null;
    if (!tutorial && Fx.moving() && !document.hidden && endKey!==restoredFinishedRound
        && (win || events.some(e=>e.type==='drawn'))) {
        const winner=humanDockWinner(order,online.view?.members,ME,online.view?.forfeited);
        const shipId=winner==null ? null : seatShip(winner) ?? currentShipId();
        const ship=shipStock().find(item=>item.id===shipId);
        if(ship) pendingDock=dock={key:endKey,winner,ship,flag:seatFlag(winner),normalWinner:win?.by};
    }
    const tossHands=winner=>{throwAgariHands(winner);Sfx.roleSound('toss');};
    let winningLandingPlayed = false;
    const onWinningLanding = () => {
        if (!win || winningLandingPlayed || !match
            || round.phase !== 'over' || resultIdentity() !== winKey) return;
        winningLandingPlayed = true;
        raidJackpot.land({winner:win.by,name:nameAt(win.by),target:seatPlate(win.by),
            strike:finisher?()=>Sfx.playTableImpact('single',{finishCoins:false}):null});
        revealRoomScoreboard();
        startRoundChipCount();
        if (!Fx.moving()) return;
        if (!dock&&!jpWin) tossHands(win.by);
        collectPool(match.lastResult, 0);
    };
    const ownVictory = order[0]?.seat === ME && order[0].chips > (order[1]?.chips ?? -Infinity);
    const willPlayMatchCheer = ownVictory && resultIdentity() !== restoredFinishedRound;
    if (willPlayMatchCheer && (win || events.some(event=>event.type==='drawn'))) liveVictoryRound = resultIdentity();
    const cheerArgs = {from:round.events.length - events.length, silent:finisher?.kind === 'role' ? finisher : null, viewer:ME};
    const cheers = roleCheers(round.events, cheerArgs);
    const preview = previewCrowdPlan(round.events, cheerArgs);
    const cheerFor = event => preview?.get(event) ?? cheers.get(event);
    const roleShips = [];
    const coveredSalvos = new Set();
    let winningShip = null;
    const raidViewAtPlay=online.view;
    function raidContact(shot,event,live,code) {
        if(!shot||!code)return;
        if(shot.index===0&&event.by!==ME&&Fx.moving()){
            seatPlate(event.by)?.animate([{filter:'brightness(1)'},{filter:'brightness(1.5)',offset:.2},{filter:'brightness(1)'}],{duration:520,easing:'ease-out'});
        }
        const distanceM=Number($('ktRaidScene').dataset.distanceM);
        const beats=raidImpactBeats(shot,distanceM),flightMs=beats[0];
        const current=()=>live()&&online.view?.code===code;
        for(const [pulse,contactAt] of beats.entries()){
            Fx.later(contactAt-flightMs,()=>{
                if(current()&&Fx.moving())showRaidFlight({creature:$('ktRaidCreature'),layer:document.querySelector('.kt-fx'),shot,pulse,flightMs});
            });
            Fx.later(contactAt,()=>{
                if(!current())return;
                const creature=$('ktRaidCreature'),layer=document.querySelector('.kt-fx');
                Sfx.playRaidCannonContact(shot,pulse);
                const moving=Fx.moving();
                const first=shot.index===0&&pulse===0;
                const point=showRaidImpact({creature,layer,shot,pulse,moving});
                if(first){
                    const label=event.raidCrewBonus&&!event.raidIntercept?poolCopy('連携砲撃','Crew shot'):'';
                    showRaidDamageNumber({creature,point,damage:event.raidDamage,label,enhanced:!!(event.raidIntercept||event.raidShipPerk||event.raidBroadside),moving});
                    tableHostAdapter.revealRaidHit(code,raidViewAtPlay?.raid?.teamDamage);
                }
            });
        }
    }
    function fireDeckShot(event,ready,start=0,cards=event.cards){
        if(event.raidDamage>0&&online.view?.raid){
            const code=online.view.code;
            const enhanced=Boolean(event.raidShipPerk||event.raidIntercept||event.raidBroadside);
            const small={shipId:seatShip(event.by),weight:'small',index:0,deck:true,side:enhanced?1:-1,targetCards:cards};
            Fx.after(start,ready,()=>{
                if(!liveProp()||online.view?.code!==code)return;
                launchDeckCannon(small,enhanced);
                raidContact(small,event,liveProp,code);
            });
        }
    }
    function launchPlayShip(event, ready, at, cardTop) {
        if((event.raidIntercept||event.raidLv2PursuitOnly)&&event.raidDamage>0){
            fireDeckShot(event,ready,at);
            return;
        }
        const shipId = seatShip(event.by);
        if (!event.role || event.kind === 'normal' || shipId === null) return;
        const eventIndex = events.indexOf(event);
        const nextPlay = events.findIndex((e, index) => index > eventIndex && e.type === 'play');
        const extras = events.slice(eventIndex + 1, nextPlay < 0 ? events.length : nextPlay);
        const bonuses = extras.filter(e => e.by === event.by &&
            (e.type === 'broadsideHan' || (event === finisher && e.type === 'fiveCardFinishHan')));
        bonuses.forEach(e => coveredSalvos.add(e));
        // On a non-finisher this is the role's potential payout, not a score award.
        const amount = rolePlayHan(event.role, event.kind === 'call') + bonuses.reduce((total, e) => total + e.add, 0);
        const flag = seatFlag(event.by);
        const wait = Fx.untilPresentationReady(done => Fx.after(at, ready, () => {
            const live = () => liveProp() && Fx.active() && match && resultIdentity() === endKey;
            if (!live()) { done(); return; }
            const table = $('ktFelt'), cards = rectOf($('ktFieldCards')), felt = rectOf(table);
            const top = Number.isFinite(cardTop) && cardTop > felt.top + 65 ? cardTop
                : cards?.top > felt.top + 65 ? cards.top : felt.top + 205;
            const raidCode=event.raidDamage>0?online.view?.code:null;
            const gun=shot=>{
                // A raid lands its impact sample on contact, not in the muzzle finale.
                Sfx.playRoleShip(raidCode&&shot?.finale==='impact'?{...shot,finale:null}:shot);
                raidContact(raidCode&&shot?{...shot,heavyImpact:true}:shot,event,live,raidCode);
            };
            if (showRoleShip({
                rank:Rules.roleRank(event.role), high:event.role.high, mine:event.by===ME,
                shipId, flag, table, cards:{top}, fx:Fx, sound:gun, onEnd:done,
                doubloons:amount, showPayout:event === finisher,
                raidRound:raidCode ? (Number($('ktRaidScene').dataset.clockStage)||raidRoundProgress(match)?.number) : null,
            })) {
                for (const banner of document.querySelectorAll('.kt-fx-banner:has(.kt-effect-title)')) banner.remove();
                return;
            }
            const {shots} = doubloonSalvo(amount);
            const first = shots[0][0]-115;
            shots.forEach(([ms,weight,,burstMs],index)=>Fx.later(ms-first,()=>{
                if(live()) gun({weight,index,burstMs,shipId});
            }));
            Fx.later(shots.at(-1)[0]-first,done);
        }));
        if(event.raidDamage>0)tableHostAdapter.holdRaidImpact(raidViewAtPlay,wait);
        roleShips.push(wait);
        if (event === finisher) winningShip = wait;
    }
    for (const event of events) {
        if (lightingMatch.kraken && Fx.moving() && isKrakenMove(event,ME)) {
            Fx.after(at,sweepBefore,() => {
                if (liveProp() && Fx.moving() && !bossEntrance && !match?.over && match?.round === round
                    && !online.view?.raid && $('ktApp').classList.contains('kt-kraken-storm')) krakenLighting.move();
            });
        }
        switch (event.type) {
        case 'deal':
        case 'start': {
            const bossOpening = openingBossDeal === round && Fx.moving() && !document.hidden;
            if (openingBossDeal === round) openingBossDeal = null;
            const hands = Array.from({length:match.seats},()=>[]);
            hands[ME]=[...$('ktHand').children];
            for(const [seat,host] of seatSlots()) hands[seat]=[...host.querySelectorAll('.kt-fan-card')];
            const ordered=[];
            const laps=Math.max(...hands.map(cards=>cards.length));
            for(let lap=0;lap<laps;lap++){
                for(let step=0;step<match.seats;step++){
                    const card=hands[(round.dealer+step)%match.seats][lap];
                    if(card)ordered.push(card);
                }
            }
            const dealt = bossOpening ? dealBossOpening() : Fx.deal(ordered, deckBox());
            if (!bossOpening) for(let lap=0;lap<laps;lap++) Sfx.play('deal', (120 + lap*match.seats*22) / 1000);
            const first = $('ktFieldCards').querySelector('.kt-field-top .kt-card');
            if (first && Fx.moving()) {
                first.classList.add('is-arriving');
                const pose=Fx.fieldCardPose(first);
                arrived=Fx.untilPresentationReady(done=>Fx.after(0,dealt.ready,()=>{
                    const back=backCard();back.dataset.openingField='true';
                    Fx.fly(back,deckBox(),pose,{duration:320}).then(()=>{
                        first.classList.remove('is-arriving');
                        first.classList.add('is-landed');
                        Sfx.play('card');
                        done();
                    });
                }));
                gateFieldSweep(arrived);
                sweepBefore=fieldSweep;
            } else if(first) Sfx.play('card');
            at = Math.max(at, dealt.ms + 360);
            if (event.type === 'start' && online.view?.members[round.turn]?.cpu && isCpuOpening(round)) {
                gateFieldSweep(Fx.untilPresentationReady(done => Fx.after(0, arrived, () => Fx.later(CPU_OPENING_MS, done))));
                sweepBefore=fieldSweep;
            }
            break;
        }
        case 'play': {
            callReady=null;
            Fx.after(at,sweepBefore,()=>{
                retireRoleShip();
                if(event.raidTone)Sfx.playRaidCardOmen(event.raidTone);
                const n=raidRoundProgress(match)?.number;
                if(online.view?.raid?.competitive&&n<=3&&!online.view.members[event.by]?.cpu
                   &&['role','call'].includes(event.kind)&&event.cards.length===5)
                    Sfx.playRaidJackpotCue('omen',n);
                playRelease(event);
                for(const banner of document.querySelectorAll('.kt-fx-banner:has(.kt-effect-title)'))banner.remove();
            });
            const settlingJackpot=jpWin && event===finisher;
            const revised=event.kind!=='normal' && !settlingJackpot?revisedRolePlay(event,at,sweepBefore,fieldBefore,event===finisher,cheerFor(event),onWinningLanding):null;
            if(revised!==null){
                launchPlayShip(event, revised.ready || sweepBefore, revised.ready ? 0 : at);
                at=Math.max(at,revised.span);sweepBefore=fieldSweep;arrived=revised.ready;break;
            }
            const accent=!settlingJackpot && event.kind!=='normal' && roleAccentKey(event.role);
            const borrowed=event.kind==='call' && Fx.moving()
                ? callCardBefore(round.events,batchStart+events.indexOf(event),fieldBefore) : null;
            const mighty = event.kind==='normal' && event!==finisher && event.cards.some(card=>card.major && card.num===8);
            const flight=flyPlay(event,at,floating,sweepBefore,event===finisher,accent,onWinningLanding,playArcana,borrowed,fieldBefore,mighty);
            arrived=flight.arrived;
            if(borrowed){
                // Leave a beat to see all five cards before any automatic PASS/sweep.
                callReady=Fx.untilPresentationReady(done=>Fx.after(0,flight.arrived,()=>Fx.later(180,done)));
                arrived=callReady;
            }
            if (event!==finisher && event.kind==='normal') {
                const first=event.cards[0];
                if (event.cards.length===1 && first?.major && first.num===20) Fx.after(0,flight.arrived,()=>{
                    if (liveProp()) Sfx.playJudgementFanfare();
                });
            }
            if(!settlingJackpot && event.kind!=='normal' && event.role) Fx.after(0,flight.arrived,()=>roleBanner(event,0,!accent));
            if(accent)void flight.arrived.then(()=>Sfx.completeRole(event.role,flight.impactUntil(),cheerFor(event),seatShip(event.by)!==null));
            launchPlayShip(event, arrived, 0, flight.cardTop);
            at=Math.max(at,flight.landing);
            break;
        }
        case 'pass':
            Fx.after(at,callReady || sweepBefore,()=>{
                revealCpuPass(event);
                const plate = seatPlate(event.by);
                const pass = plate?.querySelector('[data-seat-cue="pass"]');
                if (pass && Fx.moving()) {
                    pass.animate([{opacity:0,transform:'translateY(4px) scale(.72)'},{opacity:1,transform:'translateY(0) scale(1)'}],
                        {duration:135,easing:'ease-out'});
                } else if (plate && !pass) {
                    // A final pass can clear the field in the same snapshot. Announce it once.
                    Fx.bubble('PASS',rectOf(plate),{treatment:'pass'});
                }
                Sfx.play('pass', 0, event.by === ME);
            });
            break;
        case 'cede':
            Fx.after(at,sweepBefore,()=>{ const plate=rectOf(seatPlate(event.by)); if(plate)Fx.bubble(tr('親を渡す'),plate); });
            break;
        case 'draw': {
            const drawn = event.by === ME ? drawnCard() : null;
            const target = drawn ? $('ktHand').querySelector(`[data-card="${drawn.id}"]`) : null;
            const to = target ? rectOf(target) : handBox(event.by);
            const flyDraw=delay=>{ if(Fx.moving()&&to)Fx.fly(drawn?cardNode(drawn):backCard(),deckBox(),target?to:Fx.boxAt({x:to.left+to.width/2,y:to.top+to.height/2},30,45),{duration:300,delay}); Sfx.play('deal',delay/1000); };
            if(sweepBefore) Fx.after(at,sweepBefore,()=>flyDraw(0));
            else flyDraw(at);
            at += 220;
            break;
        }
        case 'clear': {
            if (released.has(event)) Fx.after(at, arrived || sweepBefore, () => playRelease(event));
            const named = namedConsequence(events, event);
            const world = named?.label === ABILITY.world;
            // The World wind and loss of colour share the same landing cue.
            if (world) {
                const cardRect = floating.find(({node})=>node.dataset.card==='major-21')?.rect ?? null;
                Fx.after(0, arrived || sweepBefore, () => {
                    playArcana('world-impact');
                    if (Fx.active() && !document.hidden)
                        showWorldHush({layer:document.querySelector('.kt-fx'),point:cardRect ? {x:cardRect.left+cardRect.width/2,y:cardRect.top+cardRect.height/2} : fieldCentre(),moving:Fx.moving()});
                });
            }
            const mighty = named?.label === ABILITY.mighty;
            if (mighty) Fx.after(0, arrived || sweepBefore, () => playArcana('strength'));
            if (named?.announce) Fx.after(0, arrived || sweepBefore, () => {
                Fx.stamp(tr(named.label, 'en').toUpperCase(), stampPoint(), 'gold', {ruleCue:true, compact:true,title:true});
            });
            const cause = events.slice(0,events.indexOf(event)).findLast(c=>abilityEventBoundary.has(c.type));
            const minorCut = cause?.type === 'play' && cause.kind === 'normal' && cause.cards.length > 0 && cause.cards.every(card=>!card.major && card.num === 8);
            const raid = Boolean(online.view?.raid);
            const cutSweep = minorCut && (cause.cards.length >= 2 || raid);
            if (cutSweep) {
                const anchors = ruleImpactAnchors(cause, floating);
                const ready = arrived || sweepBefore;
                const contact = () => { if (liveProp()) Sfx.playRuleProp('cut'); };
                if (Fx.moving()) {
                    arrived = Fx.untilPresentationReady(done=>Fx.after(0,ready,()=>{
                        const finish = liveProp() ? flashRuleProp($('ktRuleProps'), anchors, contact, {raid}) : null;
                        if (finish) finish.then(done); else done();
                    }));
                } else for (let i = 0; i < cause.cards.length; i++) Fx.after(i * multiCutBeatMs,ready,contact);
            }
            const reap = deathBatches.get(event);
            const reapStart = at, reapReady = arrived || sweepBefore;
            const leaving = [...fieldBefore.filter(({ node }) => !floating.some((f) => f.node.dataset.card === node.dataset.card)), ...floating];
            fieldBefore = [];
            floating.length = 0;
            const paperClear=!raid && !reap && !named && !mighty && !world &&
                (minorCut || cause?.type==='pass' && round.phase==='play');
            ordinaryFieldClear ||= paperClear;
            if (paperClear && leaving.length) {
                // Keep human input live; CPU and any batched incoming flight wait for the last old card.
                gateFieldSweep(withdrawFieldPile(leaving, Fx, at, arrived || sweepBefore));
                sweepBefore=fieldSweep;
            } else if (leaving.length) {
                const ready = arrived || sweepBefore;
                const sweepReady = mighty ? holdStrengthPile(leaving, ready) : ready;
                const retrieving=round.phase==='retrieve'&&round.events.findLast(e=>e.type==='clear')===event;
                const sweep=Fx.queueSweep(leaving, at, sweepReady, retrieving);
                gateFieldSweep(sweep);
                sweepBefore = fieldSweep;
                if (!world && !mighty && !cutSweep && !reap) Fx.after(at, ready, () => Sfx.play('clear'));
                at += Fx.sweepDuration(leaving.length, retrieving);
            }
            const clearFrom=round.events.indexOf(event);
            const clearingPlay=round.events.slice(0,clearFrom).findLast(e=>e.type==='play'&&e.by===event.by);
            fireDeckShot(event,fieldSweep??reapReady,0,clearingPlay?.cards);
            const clearIndex=events.indexOf(event);
            const paid=events[clearIndex-1];
            if(paid?.type==='majorClear'&&paid.num>=16&&paid.num<=19)Fx.after(0,fieldSweep??reapReady,()=>{
                if(!liveProp())return;
                Fx.orb(trf`+${paid.add}Đ`,Fx.boxAt(fieldCentre(),10,10),seatHanPill(paid.by),'gold');
                Sfx.play('chip');
            });
            if (reap) {
                const show = moving => {
                    if (!liveProp()) return false;
                    if (!moving) playArcana('death');
                    showDeathReap({
                        layer:document.querySelector('.kt-fx'), table:rectOf($('ktFelt')), field:rectOf($('ktFieldCards')), grave:rectOf($('ktGrave')),
                        moving, later:Fx.later,
                        sound:name=>{if(name==='slash')playArcana('death');else if(liveProp())Sfx.play(name);},
                        cards:moving ? reap.map(discard=>({
                            from:deathOrigins.get(discard) || handBox(discard.from), face:cardNode(discard.card), back:backCard(discard.from),
                        })) : [],
                    });
                    return true;
                };
                if (Fx.moving()) {
                    gateFieldSweep(Fx.untilPresentationReady(done=>Fx.after(reapStart,reapReady,()=>{
                        if (show(Fx.moving())) Fx.later(DEATH_REAP_MS,done); else done();
                    })));
                    sweepBefore=fieldSweep;
                    arrived=null;
                    at=Math.max(at,reapStart+DEATH_REAP_MS);
                } else Fx.after(reapStart,reapReady,()=>show(false));
            }
            break;
        }
        case 'give':
        case 'retrieve': {
            const giving=event.type==='give';
            const kind=giving?'hang':'resurrection', target=giving?event.to:event.by;
            const label=giving?'HANGED OVER':'RESURRECTION';
            if(giving&&event.by!==ME&&target!==ME)break;
            const ownCard=event.card??(!giving&&target===ME&&acquisition?.source==='retrieve'?drawnCard():null);
            const ready=arrived||sweepBefore;
            const show=moving=>{
                if(!liveProp())return false;
                const box=(rect,width,height)=>rect?.width&&rect.height?Fx.boxAt({
                    x:rect.left+rect.width/2,y:rect.top+rect.height/2,
                },width,height):null;
                const from=giving?(transferOrigins.get(event)??rectOf(outerFanCard(event.by))??box(handBox(event.by),28,42)):box(rectOf($('ktGrave')),23,34);
                const actualTarget=target===ME&&ownCard&&$('ktHand').querySelector('[data-card="'+ownCard.id+'"]');
                const fanCard=outerFanCard(target);
                const to=actualTarget?rectOf(actualTarget):(fanCard?rectOf(fanCard):box(handBox(target),35,52));
                showAbilityTransfer({layer:document.querySelector('.kt-fx'),table:rectOf($('ktFelt')),from,to,
                    card:ownCard?cardNode(ownCard):backCard(giving?event.by:target),kind,label,moving,later:Fx.later,fly:Fx.fly,
                    landingBack:fanCard?backCard(target):null,landingNode:fanCard,
                    sourceBack:giving&&event.by!==ME&&ownCard?backCard(event.by):null,
                    onResurrect:giving?null:()=>{if(liveProp())Sfx.playJudgementResurrection();},
                    onHanged:giving?action=>{
                        if(action==='tug')playArcana('hanged');
                        else if(liveProp())Sfx.play('card',0,2);
                    }:null});
                return true;
            };
            if(Fx.moving()){
                const beat=target===ME?ABILITY_TRANSFER_MS:ABILITY_FAN_TRANSFER_MS;
                gateFieldSweep(Fx.untilPresentationReady(done=>Fx.after(at,ready,()=>{
                    if(show(Fx.moving()))Fx.later(beat,done);else done();
                })));
                sweepBefore=fieldSweep;
                arrived=null;
                at+=beat;
            }else Fx.after(at,ready,()=>show(false));
            break;
        }
        case 'trash': {
            const p=event.by, saved=trashOrigins.get(event);
            const trigger=events.slice(0,events.indexOf(event)).findLast(item=>item.type==='clear');
            if(!saved && trigger && trigger.by!==p)break;
            if(event.toGrave&&event.card){
                const r=rectOf($('ktGrave')), from=saved?.origin??handBox(p);
                const ready=arrived||sweepBefore;
                if(r&&from&&Fx.moving()){
                    const target=Fx.boxAt({x:r.left+r.width/2,y:r.top+r.height/2},32,48);
                    const wait=Fx.untilPresentationReady(done=>Fx.after(at,ready,()=>{
                        if(!liveProp() || !Fx.moving()){done();return;}
                        void Fx.fly(cardNode(event.card),from,target,{duration:780,readable:true,emerge:true,sourceBack:p===ME?null:backCard(p)});
                        // Keep the existing pacing for the next action; the face can linger without blocking it.
                        Fx.later(400,done);
                    }));
                    gateFieldSweep(wait);
                    sweepBefore=fieldSweep;arrived=null;at+=400;
                }
                break;
            }
            const start=()=>{
                showKnightVanish({
                    layer:document.querySelector('.kt-fx'),table:rectOf($('ktFelt')),
                    from:saved?.origin??handBox(p),card:saved?.card??backCard(p),
                    label:'BANISH',later:Fx.later,moving:Fx.moving(),onVanish:()=>playArcana('knight'),
                });
            };
            const ready=arrived||sweepBefore;
            if (Fx.moving()) {
                gateFieldSweep(Fx.untilPresentationReady(done=>Fx.after(at,ready,()=>{
                    if(!liveProp()){done();return;}
                    start();Fx.later(KNIGHT_VANISH_MS,done);
                })));
                sweepBefore=fieldSweep;arrived=null;at+=KNIGHT_VANISH_MS;
            } else Fx.after(at,ready,()=>{if(liveProp())start();});
            break;
        }
        case 'deathSwapComplete': {
            if (!event.devil) break;
            const {cards, han} = devilResult(events, event);
            const cue = () => {
                if(!liveProp())return;
                const stages=Fx.moving(), center=fieldCentre();
                if(stages){
                    const rect=rectOf($('ktFelt'));
                    const contract=el('div','kt-devil-resolution',DEVIL_TITLE);
                    Object.assign(contract.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',paddingTop:rect.height*.34+'px'});
                    document.querySelector('.kt-fx').append(contract);
                    Fx.later(1210,()=>contract.remove());
                } else Fx.stamp(DEVIL_TITLE, stampPoint(), 'legend', {ruleCue:true,title:true});
                if (cards.length || han.length) playArcana('devil');
                const incoming=acquisition?.source==='devilCardTransfer' ? drawnCard() : null;
                const inbound=incoming && $('ktHand').querySelector('[data-card="'+incoming.id+'"]');
                const point=(box,width=44,height=66)=>box?.width&&box.height?Fx.boxAt({
                    x:box.left+box.width/2,y:box.top+box.height/2,
                },width,height):null;
                if(stages) cards.forEach(({from,to,card},index)=>{
                    const source=point(swap.get(from)||handBox(from));
                    const landing=to===ME && inbound ? rectOf(inbound) : point(handBox(to));
                    if(!source||!landing)return;
                    const midpoint=Fx.boxAt({x:center.x+(index-(cards.length-1)/2)*49,y:center.y-7},49,72);
                    const flight=from===ME&&card?cardNode(card):backCard(from);
                    flight.classList.add('kt-devil-swap-back');
                    if(to===ME&&inbound)inbound.classList.add('is-devil-inbound');
                    const finish=()=>{
                        if(to===ME&&inbound){
                            inbound.classList.remove('is-devil-inbound');
                            if(inbound.isConnected&&liveProp()){
                                inbound.classList.add('is-devil-arrival');
                                Fx.later(500,()=>inbound.classList.remove('is-devil-arrival'));
                                Sfx.play('snap');
                            }
                        }
                    };
                    // Only the local sender sees its face in flight; recipients see it on arrival.
                    void Fx.fly(flight,source,midpoint,{duration:310,delay:120+index*18,keep:true,spin:index%2?7:-7}).then(()=>{
                        if(!flight.isConnected){finish();return;}
                        return Fx.fly(flight,midpoint,landing,{duration:300,delay:145,spin:index%2?-5:5}).then(finish,finish);
                    },finish);
                    if(to===ME&&inbound) setTimeout(()=>inbound.classList.remove('is-devil-inbound'),1250);
                });
                showDevilSouls({
                    layer:document.querySelector('.kt-fx'),
                    target:{x:center.x,y:Math.max((rectOf($('ktFelt'))?.top ?? 0)+30,center.y-78)},
                    losses:han.map(({from})=>({
                        portrait:rectOf(from===ME?seatPlate(from)?.querySelector('.kt-avatar-seat-icon'):seatHost(from)?.querySelector('.kt-seat-portrait:not(.kt-seat-grip)')),
                        pill:rectOf(seatHanPill(from) || seatPlate(from)),
                    })),
                    later:Fx.later,moving:stages,fallback:box=>Fx.bubble(tr('−1Đ'),box),
                });
            };
            const dependencies = arrived && sweepBefore ? Promise.all([arrived,sweepBefore]) : arrived || sweepBefore;
            if (Fx.moving()) {
                gateFieldSweep(Fx.untilPresentationReady(done => Fx.after(at, dependencies, () => {
                    cue();
                    Fx.later(DEVIL_SOUL_MS, done);
                })));
                sweepBefore = fieldSweep;
                arrived = fieldSweep;
            } else Fx.after(at, dependencies, cue);
            break;
        }
        case 'justiceHan':
        case 'temperanceHan':
        case 'tripletHan':
        case 'fiveCardFinishHan': {
            const show = () => {
                Fx.orb('+' + formatScoreHan(event.add, tableLanguage()), Fx.boxAt(fieldCentre(), 10, 10), seatHanPill(event.by), 'gold');
                Sfx.play('han');
            };
            Fx.after(at, arrived || sweepBefore, show);
            break;
        }
        case 'majorClear':
            // 16–19 use their clear's completion so the payout follows the field sweep.
            if(event.num>=16&&event.num<=19)break;
        case 'devil':
        case 'han': {
            const tier = event.add >= LEGEND_HAN ? 'legend' : event.add >= BIG_HAN ? 'big' : 'gold';
            // The swept field is empty now, so the han rises from its middle and flies to the seat.
            Fx.later(at, () => Fx.orb(trf`+${event.add}Đ`, Fx.boxAt(fieldCentre(), 10, 10), seatHanPill(event.by), tier));
            Sfx.play('han', at / 1000, Math.min(4, 1 + Math.ceil(event.add / 3)));
            at += 1000;
            break;
        }
        case 'win': {
            // Also cover wins without a live landing node and keep score reveal independent of the ship.
            if (finisher) Fx.after(0, arrived || sweepBefore, onWinningLanding);
            // Capture final score and ordinal now, before delayed presentation or a room update.
            const winnerHan = match.lastResult?.winner === event.by ? match.lastResult.winnerHan : undefined;
            const cheerVariant = match.played + event.by;
            const moving=Fx.moving();
            const dependencies=arrived&&sweepBefore?Promise.all([arrived,sweepBefore]):arrived||sweepBefore;
            const beat={at:null,promise:null};
            const announce=()=>{
                const plate=rectOf(seatPlate(event.by));
                if(!dock && plate&&!jpWin)Fx.stamp(tableLanguage()==='en'?'YoHo！':'ヨーホー！',{x:plate.left+plate.width/2,y:plate.top-6},event.by===ME?'legend':'gold',{big:true});
                // Cardless wins keep their original flash and shake.
                if (!finisher) {
                    if(event.by===ME)Fx.flash('gold');
                    Fx.shake($('ktFelt'),6);
                }
                // For the actual match winner, the result's J replaces this one round cheer.
                if (!willPlayMatchCheer && !dock&&!jpWin) Sfx.playRoundVictory(event.by === ME, cheerVariant, winnerHan);
                // Fallback for cardless wins or a snapshot with no live landing node.
                if (!winningLandingPlayed) Fx.later(moving && !finisher ? 260 : 0, onWinningLanding);
                beat.at=performance.now();
            };
            if(moving){
                pendingAgari=beat;
                beat.promise=Fx.untilPresentationReady(done=>Fx.after(finisher?.kind==='normal'?0:at,dependencies,()=>{
                    announce();
                    if (winningShip) winningShip.then(done); else done();
                }));
            }else Fx.later(at,announce);
            at+=moving?1250:700;
            break;
        }
        case 'drawn':
            Fx.later(at, () => Fx.banner(tr('引き分け'), rectOf($('ktFelt')), 'normal'));
            at += 950;
            break;
        default: {
            const stamp = STAMPS[event.type];
            if (!stamp) break;
            const grog = event.type === 'skip' && isGrogSkip(round.events, event);
            const ownSkip = event.type === 'skip' && skipsViewer(round.events, batchStart + events.indexOf(event), match.seats, ME);
            const label=event.type==='deathSwapStart'&&event.devil?ABILITY.devil:event.type==='back'&&!event.on?tr('11バック解除'):event.type==='reset'?ABILITY.clearance:grog?ABILITY.grog:stamp[0];

            const display=onDone=>{
                const named = ['cut','back','reset'].includes(event.type) && namedConsequence(events, event);
                const propKind = ['cut','lock','back'].includes(event.type) && named?.label !== ABILITY.mighty ? event.type : null;
                const cause = event.type === 'back' ? events.slice(0, events.indexOf(event)).findLast(e => abilityEventBoundary.has(e.type)) : null;
                const justiceBack = cause?.type === 'play' && cause.kind === 'normal' && cause.cards.some(card => card.major && card.num === 11);
                const arcana = named?.label === ABILITY.mighty ? 'strength'
                    : justiceBack ? 'justice'
                    : event.type === 'reset' ? 'temperance'
                    : grog ? 'skip' : null;
                if (propKind && (propKind !== 'back' || event.on) && revealRuleProp($('ktRuleProps'), propKind, {motion: !document.hidden && Fx.moving()})) {
                    if (liveProp() && !arcana) {
                        if (online.view?.raid && propKind === 'back') Sfx.play('stamp');
                        else if (!online.view?.raid || propKind !== 'lock') Sfx.playRuleProp(propKind, Rules.lockSuits(event.suit));
                    }
                }
                if ((propKind && !named?.announce) || named?.announce === false || (event.type === 'deathSwapStart' && event.devil)) {
                    if (onDone) Fx.later(380, onDone);
                } else Fx.stamp(tr(named?.label || label, 'en').toUpperCase(),stampPoint(),stamp[1],{ruleCue:true,compact:!!named,title:true,onDone});
                playRelease(event);
                const personal = ownSkip && liveProp() && Fx.active() && skipGeneration === feedbackGeneration
                    && match && match.round.phase !== 'over' && resultIdentity() === endKey
                    && showSelfSkip($('ktHand'), $('ktSelfSkipNotice'), poolCopy('あなたの手番が飛ばされました', 'Your turn was skipped'),
                        poolCopy('手番スキップ', 'TURN SKIPPED'), Fx.later);
                // Double Grog uses its tankards as the cue, even for the skipped viewer.
                if (personal && !grog) Sfx.playTableFoley('self-skip');
                if (arcana === 'justice' && online.view?.raid && liveProp()) Sfx.play('stamp');
                else if (arcana) playArcana(arcana);
                else if (!personal && !propKind && !(event.type==='deathSwapStart' && event.devil)) Sfx.play(stamp[2]);
            };
            const dependencies=arrived&&sweepBefore?Promise.all([arrived,sweepBefore]):arrived||sweepBefore;
            if(Fx.moving()){
                // Rules are already applied. Show the readable cue after the physical landing and
                // retire it before the next CPU action; no wait for unrelated decorative animations.
                gateFieldSweep(Fx.untilPresentationReady(done=>Fx.after(at,dependencies,()=>display(done))));
                sweepBefore=fieldSweep;
            }else Fx.after(0,dependencies,()=>display());
            at += 380;
        }
        }
    }
    // Present once per genuine transition; do not block ordinary actions or the CPU.
    const generation = feedbackGeneration;
    const current = () => feedbackGeneration === generation && match && !document.hidden && Fx.active();
    const pulse = (node, cue) => {
        if (!node) return;
        node.dataset.ktFeedback = cue;
        Fx.later(750, () => { if (node.dataset.ktFeedback === cue) delete node.dataset.ktFeedback; });
    };
    // Let the Star's landing effect read before showing the last-card firefly.
    const starPlayed = events.some(event=>event.type==='play' && event.kind==='normal'
        && event.cards.length===1 && event.cards[0].major && event.cards[0].num===17);
    if (feedback.lastSeats.length) Fx.after(0, arrived || sweepBefore, () => Fx.later(starPlayed ? 510 : 0, () => {
        if (!current() || match.round.phase === 'over') return;
        const seats = feedback.lastSeats.filter(seat => match.round.players[seat]?.hand.length === 1);
        if (!seats.length) return;
        const source = $('ktFieldCards').querySelector('.kt-field-top .kt-card') || $('ktFieldCards');
        for (const seat of seats) {
            const card = seat === ME ? $('ktHand').querySelector('.kt-card')
                : seatHost(seat)?.querySelector('.kt-opponent-hand .is-final-hand-card');
            if (!card) continue;
            lastCardGuide(document.querySelector('.kt-fx'), source, card, Fx.later, seat);
        }
    }));
    if (feedback.ownEntered) {
        // An ordinary clear leaves the hand live. Its detached pile needs no extra turn delay or flash.
        const turnAt = ordinaryFieldClear ? at : at + (feedback.lastSeats.length ? 240 : 0)
            + (events.some(event => event.type === 'pass' && event.by !== ME) ? 115 : 0);
        Fx.after(turnAt, sweepBefore, () => {
            if (!current() || match.round.phase !== 'play' || match.round.turn !== ME) return;
            if (!ordinaryFieldClear) {
                pulse($('ktMe'), 'own-turn');
                if (Fx.moving()) Fx.sweepLight(rectOf($('ktHand')));
            }
            Sfx.play('turn');
        });
    }
    const titles=(jpWin?[]:events).map(event=>({title:specialRoleTitle(event), sound:coveredSalvos.has(event)?null:specialRoleFoley(event)})).filter(({title})=>title);
    if(titles.length) {
        const key=resultIdentity(), previous=pendingSpecialRole?.key===key?pendingSpecialRole.wait:null;
        const prerequisites=Promise.all([arrived,sweepBefore,previous]);
        const titleWait=Fx.untilPresentationReady(done=>Fx.after(at,prerequisites,()=>{
            const started=performance.now();
            let index=0;
            function showNext(){
                if(!match || resultIdentity()!==key || !liveProp() || !Fx.active()) { done(); return; }
                if(index===titles.length) { done(); return; }
                if(document.querySelector('.kt-role-ship, .kt-role-cutin, .kt-fx-banner:has(.kt-effect-title)')){
                    if(performance.now()-started>=3600) { done(); return; }
                    Fx.later(40,showNext); return;
                }
                const cards=rectOf($('ktFieldCards')), table=rectOf($('ktFelt'));
                if(!cards?.width || !table?.width) { done(); return; }
                const {title,sound}=titles[index++];
                void Fx.specialRoleCaption(title,cards,table,()=>{ if (sound) Sfx.playTableFoley(sound); }).then(showNext,done);
            }
            showNext();
        }));
        pendingSpecialRole={key,wait:titleWait};
        gateFieldSweep(titleWait);
    }
    if (roleShips.length) gateFieldSweep(Promise.all(roleShips));
    playOrigins = new Map();
    return at;
}

// Keep the chip shower as a visual cue, without rolling the settled numbers back.
function playSettlement(result, start) {
    if (result.winner === null || !Fx.moving()) return start;
    const winnerPlate = rectOf(seatPlate(result.winner));
    let end = start;
    result.payments.forEach((pay, index) => {
        if (!pay.paid) return;
        const from = rectOf(seatPlate(pay.from));
        const delay = start + index * 160;
        const coinsEnd = Fx.coins(from, winnerPlate, Math.min(12, Math.max(3, Math.round(pay.paid / 40))), delay);
        for (let i = 0; i < 4; i += 1) Sfx.play('chip', (delay + 300 + i * 90) / 1000);
        end = Math.max(end, coinsEnd);
    });
    Fx.later(end, () => Fx.pop(seatPlate(result.winner)?.querySelector('.kt-chip')));
    return end + 250;
}

const VICTORY_MOVIE_IDS = new Set([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21]);
// Only these already-published IDs required a second immutable rendition.
const FULL_HEIGHT_MOVIE_V2 = new Set([4,5,6,7,8,9,10,11]);
const VICTORY_MOVIE_DIR = '/assets/tarot-kingdom-table/victory-media';
function victoryMovie(avatar, still, beginMusic) {
    const id = String(avatar.id).padStart(2, '0');
    const version = avatar.id === 1 ? 'v3'
        : avatar.id === 16 || FULL_HEIGHT_MOVIE_V2.has(avatar.id) ? 'v2' : 'v1';
    const file = VICTORY_MOVIE_DIR + '/victory-' + id + '-' + version;
    const block = el('section', 'kt-victory-video');
    const frame = el('div', 'kt-victory-frame');
    const poster = avatarImage(file + '.webp', 'kt-victory-poster', avatar.name + tr('の勝利'));
    poster.addEventListener('error', () => { poster.src = still; }, { once: true });
    const state = el('span', 'kt-victory-media-status');
    state.setAttribute('role', 'status');
    const inResult = () => block.isConnected && !$('ktDialog').hidden;
    frame.append(poster);
    block.append(frame, state);
    queueMicrotask(() => {
        if (!inResult()) return;
        if (reducedMotion() || document.hidden) { beginMusic(); return; }
        const player = el('video', 'kt-victory-player');
        player.playsInline = true;
        player.volume = 0.28;
        player.muted = !Sfx.isOn();
        player.setAttribute('aria-label', avatar.name + tr('の勝利ムービー'));
        const active = () => inResult() && frame.contains(player);
        const startMusic = () => { if (active()) beginMusic(); };
        const waitLimit = setTimeout(startMusic, 2000);
        const show = () => {
            clearTimeout(waitLimit);
            if (!active()) return;
            if (document.hidden) player.pause();
            else { poster.hidden = true; beginMusic(); }
        };
        const restore = () => {
            clearTimeout(waitLimit);
            if (!active()) return;
            beginMusic();
            player.pause();
            player.remove();
            poster.hidden = false;
            state.textContent = tr('動画を再生できませんでした。');
        };
        player.addEventListener('playing', show, { once: true });
        player.addEventListener('error', restore, { once: true });
        player.addEventListener('volumechange', () => {
            if (!Sfx.isOn() && !player.muted) player.muted = true;
        });
        frame.append(player);
        player.src = file + '.mp4';
        void player.play().then(show, async () => {
            if (!active()) return;
            if (!player.muted && !document.hidden) {
                player.muted = true;
                try { await player.play(); show(); return; } catch { /* Keep the still when autoplay fails. */ }
            }
            restore();
        });
    });
    return block;
}

function pauseVictoryMovie() { $('ktDialogBody').querySelector('.kt-victory-player')?.pause(); }
window.addEventListener('pagehide', () => { pauseVictoryMovie(); finishBossEntrance(); krakenLighting.clear(); });
window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener('change', event => {
    if (event.matches) {
        const endedEntrance = !!bossEntrance;
        finishBossEntrance(); krakenLighting.clear();
        if (endedEntrance && match) after();
        else syncTableAudio();
    }
});
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    pauseVictoryMovie();
    const endedEntrance = !!bossEntrance;
    finishBossEntrance();
    krakenLighting.clear();
    if (endedEntrance && match) {
        seenEvents = match.round.events.length;
        after();
    }
    propVisibilityGeneration++;
    cancelRulePropAnimations($('ktRuleProps'), true);
});

function closeDialog() {
    $('ktDialog').classList.remove('is-kraken-result');
    pauseVictoryMovie();
    $('ktDialog').hidden = true;
    $('ktDialog').classList.remove('is-retrieve', 'is-victory', 'is-round-result', 'is-match-loss', 'is-match-tie', 'is-match-place-win');
}

function openDialog(title, body, actions, mode = '', context = '') {
    $('ktDialog').classList.toggle('is-retrieve', mode === 'retrieve');
    $('ktDialog').classList.toggle('is-victory', mode === 'victory');
    $('ktDialog').classList.toggle('is-raid-report', mode === 'raid-result');
    const scrollBody = $('ktDialogBody');
    $('ktDialog').classList.toggle('is-round-result', mode === 'round-result');
    for (const attr of ['tabindex', 'role', 'aria-label']) scrollBody.removeAttribute(attr);
    if (mode === 'round-result') {
        scrollBody.tabIndex = 0;
        scrollBody.setAttribute('role', 'region');
        scrollBody.setAttribute('aria-label', tr('局結果の明細'));
    }
    $('ktDialog').classList.toggle('is-match-loss', mode === 'match-loss');
    $('ktDialog').classList.toggle('is-match-place-win', mode === 'match-place-win');
    $('ktDialog').classList.toggle('is-match-tie', mode === 'match-tie');
    $('ktDialogTitle').textContent = title;
    if (context) $('ktDialogTitle').append(el('small', 'kt-round-context', context));
    pauseVictoryMovie();
    $('ktDialogBody').replaceChildren(...body);
    $('ktDialogActions').replaceChildren(...actions.map(([label, run, main]) => {
        const button = el('button', main ? 'kt-button kt-button-main' : 'kt-button', label);
        button.type = 'button';
        button.addEventListener('click', run);
        return button;
    }));
    $('ktDialog').hidden = false;
    $('ktDialogActions').querySelector('button')?.focus({ preventScroll: true });
    $('ktDialog').querySelector('.kt-dialog-box').scrollTop = 0;
    $('ktDialogBody').scrollTop = 0;
}

function trapRoundResultTab(event) {
    const dialog = $('ktDialog');
    if (event.key !== 'Tab' || dialog.hidden || !dialog.classList.contains('is-round-result')) return;
    const stops = [...dialog.querySelectorAll('button:not([disabled]), summary, [tabindex="0"]')].filter(node => node.getClientRects().length);
    const first = stops.at(0), last = stops.at(-1);
    const next = event.shiftKey && event.target === first ? last : !event.shiftKey && event.target === last ? first : null;
    if (next) { event.preventDefault(); next.focus(); }
}
$('ktDialog').addEventListener('keydown', trapRoundResultTab);

const voyageCopy = (ja,en) => poolCopy(ja,en);
const voyagePracticeFinishKey='tarot-kingdom-table:first-voyage-practice-next';
function guideVoyageButton(button,delay=250) {
    if (!button || button.hidden || button.querySelector('.kt-voyage-button-light')) return;
    const mark=el('span','kt-guide-firefly kt-voyage-button-light');
    mark.setAttribute('aria-hidden','true');
    button.classList.add('kt-voyage-guide-anchor');
    button.append(mark);
    guideFirefly(mark,{side:true,delay});
}
const firstVoyageUrl = (major = false) => {
    const url = new URL(location.pathname,location.origin);
    url.searchParams.set('first-sail',major?'major':'1');
    if (params.has('lang')) url.searchParams.set('lang',params.get('lang'));
    return url.pathname+url.search;
};
const voyagePracticeHref = () => location.pathname+(params.has('lang')?'?lang='+encodeURIComponent(params.get('lang')):'')+'#practice';
function renderVoyageCoach() {
    if (!voyage) return;
    const round=match.round, current=voyage.lesson;
    const coach=$('ktTutorialCoach'), line=$('ktTutorialText'), play=$('ktPlay');
    const mine=round.turn===ME && round.phase==='play' && !arranging;
    const help=$('ktVoyageCallHelp');
    const calls=mine && !voyage.usedCall ? voyageCalls(Rules.listMoves(round,ME)) : [];
    if (!calls.length) voyage.callHelp=false;
    const callHelp=Boolean(voyage.callHelp);
    help.hidden=!calls.length || (selected.size>0 && !callHelp);
    help.setAttribute('aria-pressed',String(callHelp));
    help.textContent=callHelp ? voyageCopy('ヒントを閉じる','Close hint') : voyageCopy('4枚のヒント','Hint: four cards');
    const firstPick = mine && !voyage.playedCard && selected.size ? selectionPlay() : null;
    const submitHint = Boolean(firstPick?.res.ok && !play.disabled);
    play.classList.toggle('kt-voyage-submit-hint', submitHint);
    play.setAttribute('aria-describedby', submitHint ? 'ktTutorialText' : 'ktMessage');
    let copy = '', playWhy = '', cue = 'opening';
    if (!current && mine && !voyage.firstMove) {
        if (!selected.size) copy=voyageCopy('先に手札をなくせば勝ち。✓の札は1枚で出せる。','Be first to empty your hand. Cards with a ✓ can be played on their own.');
        else if (selected.size===1) {
            const pick=selectionPlay();
            const card=pick.cards[0], top=round.field.plays.at(-1)?.cards[0];
            if (card && top && !card.major && !top.major && card.num===top.num) {
                if (pick.res.ok) playWhy=voyageCopy('同じ4でも、水は火に返せる。','Water can answer Fire of the same rank. ');

            } else if (card && top && !card.major && !top.major && pick.res.ok) {
                playWhy=voyageCopy(`${top.num}より${card.num}が強い。`,`${card.num} beats ${top.num}. `);
            }
        }
    }
    if (callHelp) {
        const compatible=voyageCallMatches(calls).length>0;
        cue=!compatible ? 'call-invalid' : selected.size===4 ? 'call-ready' : 'call-picking';
        if (!compatible) copy=voyageCopy('選んだ札は、もう一度タップすると外せる。','Tap a selected card again to remove it.');
        else if (selected.size===4) copy=voyageCopy('中央の札を奪う準備ができたよ。「コール」を押そう。','Ready to take the center card. Tap Call.');
        else copy=voyageCopy(
            `中央の札を奪おう。＋の札からあと${4-selected.size}枚選ぼう。`,
            `Take the center card. Pick ${4-selected.size} more marked with +.`);
    } else if (!help.hidden && !current) {
        cue=voyage.firstMove?'call-available':'opening';
        copy=!voyage.firstMove
            ? voyageCopy('先に手札をなくせば勝ち。✓は1枚で出せる。中央の札を奪う手もある。','Be first to empty your hand. Play a ✓ card on its own, or take the center card.')
            : voyageCopy('中央の札を奪い、手札4枚と合わせて出せる。','Take the center card and combine it with four cards from your hand.');
    }
    if (current && !callHelp) {
        cue='effect:'+current.key;
        copy=voyageLessonCopy(current, tableLanguage()==='en', nameAt);
    }
    if (submitHint) {
        cue='submit:'+firstPick.kind;
        copy = firstPick.kind === 'call'
            ? (callHelp ? voyageCopy('中央の札を奪って5枚役。「コール」を押そう。','Take the center card for a five-card hand. Tap Call.')
            : voyageCopy('「コール」を押して出そう。','Tap Call to play those cards.'))
            : (playWhy || voyageCopy('選んだ札は出せるよ。','You can play those cards. ')) + voyageCopy('「出す」を押そう。','Tap Play.');
    }
    coach.hidden = !copy;
    $('ktMessage').hidden = Boolean(copy);
    if (copy) $('ktMessageMore').hidden = true;
    if (copy && line.textContent!==copy) line.textContent=copy;
    // A reminder returning after a selection, a count changing inside a hint,
    // and ordinary renders must not beckon again. Never steal focus or game time.
    if (copy && !voyage.shownCues.has(cue)) {
        voyage.shownCues.add(cue);
        const mark=coach.querySelector('.kt-voyage-reading-light');
        voyage.readingLight?.cancel();
        const field=$('ktFieldCards');
        const source=cue.startsWith('effect:') ? (
            [...field.querySelectorAll('.kt-field-top [data-card]')].find(card=>card.dataset.card===current.card)
            ?? field.querySelector('.kt-field-top .kt-card')
            ?? field) : null;
        voyage.readingLight=guideFirefly(mark,{from:source});
    }
    $('ktTutorialDetail').hidden = true;
    const focusCard = current?.card || (callHelp ? round.field.plays.at(-1)?.cards[0]?.id : null);
    for (const node of $('ktFieldCards').querySelectorAll('[data-card]'))
        node.classList.toggle('kt-voyage-effect',Boolean(focusCard && node.dataset.card===focusCard));
}
// Keep effect explanations readable independently of the turn timer. A new
// player can read along or keep playing; no confirmation interrupts the round.
function advanceVoyageCoach(round) {
    const session = voyage;
    session.lesson = session.pending.shift() ?? null;
    if (!session.lesson) return;
    const copy = voyageLessonCopy(session.lesson, tableLanguage()==='en', nameAt);
    const duration = Math.min(6500, Math.max(3600, 2200 + Array.from(copy).length * 55));
    session.coachTimer = setTimeout(() => {
        session.coachTimer = 0;
        if (voyage !== session || match?.round !== round || round.phase === 'over') return;
        advanceVoyageCoach(round);
        renderVoyageCoach();
    }, duration);
}

function watchVoyageEffects(round) {
    if (!voyage) return;
    if (round.phase === 'over') {
        clearTimeout(voyage.coachTimer);
        voyage.coachTimer = 0;
        voyage.lesson = null;
        voyage.pending.length = 0;
        return;
    }
    voyage.pending.push(...collectVoyageLessons(round,round.events.slice(seenEvents),voyage.seen));
    if (!voyage.lesson && voyage.pending.length) advanceVoyageCoach(round);
}

function isRatedCpuMatch(view) {
    return view?.match && view.owner && view.members.length > 1
        && view.members.slice(1).every(member => member.cpu);
}

function canExitCpu() {
    if (!match || tutorial || voyage || choiceFocusState(match.round).active) return false;
    if (!online.view) return !match.over;
    const view = online.view;
    return view.status === 'playing' && view.owner && view.members.slice(1).every(member => member.cpu);
}

function renderSessionControls() {
    const allowed = canExitCpu();
    $('ktArrange').hidden = !!tutorial || !!voyage;
    $('ktExitCpu').hidden = !allowed;
    $('ktExitCpu').textContent = online.view?.raid ? poolCopy('酒場へ戻る','Return to tavern') : online.view ? tr('CPU戦を終了') : tr('練習を終了');
}

function cpuExitActions() {
    return canExitCpu() ? [[online.view?.raid ? poolCopy('酒場へ戻る','Return to tavern') : online.view ? tr('CPU戦を終了') : tr('練習を終了'), requestCpuExit]] : [];
}

// Cover the cut without postponing dealing, networking, input or audio.
let screenVeil = null;
function showTableScreen(playing) {
    const table = $('ktTable');
    const changed = table.hidden === playing;
    table.hidden = !playing;
    $('ktSetup').hidden = playing;
    if (changed) fadeTavernScreen();
}

function fadeTavernScreen(duration=310, opacity=.94) {
    screenVeil?.remove();
    screenVeil = null;
    if (document.hidden || reducedMotion() || !Element.prototype.animate) return;
    const veil = el('div', 'kt-screen-veil');
    veil.setAttribute('aria-hidden', 'true');
    $('ktApp').append(veil);
    screenVeil = veil;
    const fade = veil.animate([{ opacity }, { opacity: 0 }], {
        duration, easing: 'cubic-bezier(.2,.65,.35,1)', fill: 'forwards'
    });
    const clear = () => {
        veil.remove();
        if (screenVeil === veil) screenVeil = null;
    };
    fade.finished.then(clear, clear);
}

function leaveTable() {
    clearCpuCardPause();
    queuedPass = null;
    finishBossEntrance();
    releaseBossDeal?.();
    krakenLighting.reset();
    liveVictoryRound = null; restoredFinishedRound = null; Sfx.cancelCheers();
    resetDrawFeedback();
    clearTimeout(timer); timer = 0;
    cancelResultPresentation(); Fx.cancelAll(); cancelRulePropAnimations($("ktRuleProps")); cancelHandDrag();
    cpuExitPrompt = false; online.paused = false; closeDialog();
    selected.clear(); match = null; onlineRoundKey = ''; liveRoomScoreboard = null; roundChipCount = null;
    $('ktOnlinePlayStatus').hidden = true; $('ktExitCpu').hidden = true; $('ktArrange').hidden = true;
    showTableScreen(false);
    raidJackpot.reset();
}

function requestCpuExit() {
    if (!canExitCpu() || cpuExitPrompt) return;
    if (online.view?.raid) { if(!online.busy)returnToLobby(); return; }
    cpuExitPrompt = true; online.paused = true; resetPassPresentation();
    clearTimeout(timer); timer = 0; cancelResultPresentation(); Fx.cancelAll(); cancelRulePropAnimations($("ktRuleProps"), true);
    const rated = !!online.view;
    const body = [el('p', '', match.kraken ? match.krakenRated
        ? poolCopy('降参はクラーケンへの敗北としてレートを更新します。討伐数は変わりません。','Surrender counts as a loss to the Kraken. Your defeat count will not change.')
        : poolCopy('クラーケン戦を終了します。討伐数とレートは変わりません。','Leave the Kraken battle. Your defeat count and rating will not change.') : rated
        ? tr('CPU全員への敗北としてレートを更新し、この対戦を終了します。退出後は友人の部屋を作成・参加できます。')
        : tr('練習を終了して戻ります。レートは変わりません。'))];
    if (rated && (!match.kraken || match.krakenRated)) {
        const preview = match.kraken
          ? calculateKrakenRating(match.startRating, 0, match.opponentRatings.map(() => 1))
          : calculateRating({ playerRating: match.startRating, opponentRatings: match.opponentRatings,
            playerChips: 0, opponentChips: match.opponentRatings.map(() => 1) });
        body.push(el('p', 'kt-dialog-label', trf`レート ${preview.previous} → ${preview.rating}（${preview.change > 0 ? '+' : ''}${preview.change}）`));
    }
    const notice = el('p', ''); notice.setAttribute('role', 'status'); body.push(notice);
    openDialog(rated ? tr('CPU戦を途中終了しますか？') : tr('練習を終了しますか？'), body, [
        [tr('対戦を続ける'), () => { cpuExitPrompt = false; online.paused = false; closeDialog(); after(); }],
        [rated ? tr('降参して退出') : tr('終了して戻る'), async () => {
            if (!rated) { leaveTable(); return; }
            if (online.busy) { notice.textContent = tr('通信中です。少し待ってから、もう一度押してください。'); return; }
            const buttons = [...$('ktDialogActions').querySelectorAll('button')]; buttons.forEach(button => { button.disabled = true; });
            const left = await send('leave');
            if (left && !online.view) { showCpuLobbyAfterMatch(); return; }
            if (cpuExitPrompt && online.view) {
                notice.textContent = left ? tr('状態が更新されました。もう一度操作してください。') : tr('退出できませんでした。接続を確認して、もう一度お試しください。');
                buttons.forEach(button => { button.disabled = false; });
            }
        }, true]
    ]);
}

function choiceCardNode(card) {
    const node = cardNode(card);
    node.querySelector('.kt-card-art').src = artUrl(card, 'cards');
    node.setAttribute('role', 'img');
    return node;
}

let queuedRetrieve = null;
function showRetrieve() {
    const round = match.round;
    if (fieldSweep) {
        if (queuedRetrieve === fieldSweep) return;
        const pending = queuedRetrieve = fieldSweep, code = online.view?.code;
        const currentMatch = match, deal = match.played, sequence = round.events.length;
        pending.then(() => {
            if (queuedRetrieve !== pending) return;
            queuedRetrieve = null;
            const current = match?.round;
            if ($('ktTable').hidden || bossEntrance || cpuExitPrompt ||
                (code ? online.view?.code !== code || match?.played !== deal : match !== currentMatch || current !== round) ||
                current?.phase !== 'retrieve' || current.turn !== ME || current.events.length !== sequence) return;
            showRetrieve();
        });
        return;
    }
    if (!$('ktDialog').hidden && $('ktDialog').classList.contains('is-retrieve')) return;
    const hand = el('section', 'kt-retrieve-hand');
    hand.setAttribute('aria-label', tr('現在の手札'));
    const handCards = el('div', 'kt-dialog-cards');
    handCards.append(...displayHand(round.players[ME].hand, manualHandOrder).map(zoomableCard));
    hand.append(el('p', 'kt-dialog-label', trf`現在の手札（${round.players[ME].hand.length}枚）`), handCards);
    const choices = el('section', 'kt-retrieve-options');
    choices.setAttribute('aria-label', tr('墓地の回収候補'));
    const body = [el('p', 'kt-retrieve-description', tr('審判の効果です。手札を確認しながら、ほかの人の墓地から小札を1枚選べます。')), hand, choices];
    const { trigger, label } = choiceFocusState(round);
    if (trigger) {
        const focalCard = el('div', 'kt-retrieve-trigger');
        focalCard.append(choiceCardNode(trigger));
        if (label) {
            const title=el('strong','kt-choice-label',choiceTitle(label));
            title.lang='en'; focalCard.append(title);
        }
        body.unshift(focalCard);
    }
    round.players.forEach((player, seat) => {
        if (seat === ME || !player.grave.some(card => !card.major)) return;
        choices.append(el('p', 'kt-dialog-label', trf`${nameAt(seat)} の墓地`));
        const row = el('div', 'kt-dialog-cards');
        row.append(...sortHand(player.grave.filter(card => !card.major)).map((card) => {
            const node = cardNode(card, 'button');
            node.addEventListener('click', () => {
                closeDialog();
                if (online.view) { sendAction({ type: 'retrieve', id: card.id }); return; }
                Rules.retrieve(round, ME, card.id);
                after();
            });
            return node;
        }));
        choices.append(row);
    });
    openDialog(tr('回収する札を選ぶ'), body, [[tr('回収しない'), () => { closeDialog(); if (online.view) { sendAction({ type: 'retrieve', id: null }); return; } Rules.retrieve(round, ME, null); after(); }]], 'retrieve');
}

function cancelResultPresentation() {
    pendingAgari=null;
    pendingDock=null;
    cancelDock?.(); cancelDock=null;
    pendingSpecialRole=null;
    clearTimeout(resultTimer);
    resultTimer = 0;
    resultRoundKey = null;
}

function queueResult(result, effects) {
    const key = resultIdentity();
    // A room refresh must neither cancel this pause nor start it over.
    if (resultRoundKey === key) return;
    const beat=pendingAgari;
    const dock=pendingDock?.key===key ? pendingDock : null;
    const titles=pendingSpecialRole?.key===key ? pendingSpecialRole.wait : null;
    cancelResultPresentation();
    resultRoundKey = key;
    if (match.over && ranking(match)[0]?.seat === ME) Music.prime('victory');
    const pause = result.winner === null ? effects : Math.max(WIN_CARD_HOLD_MS, effects);
    const start=performance.now();
    const schedule=()=>{
        if(resultRoundKey!==key)return;
        const due=Math.max(start+pause,beat?.at==null?0:beat.at+WIN_CARD_HOLD_MS);
        const present=()=>{
            resultTimer=0;
            const current=()=>resultRoundKey===key&&match?.round.phase==='over'&&resultIdentity()===key;
            if(!current())return;
            if (roundChipCount?.key === key) {
                if (document.hidden || !Fx.moving()) {
                    roundChipCount = null;
                    revealRoomScoreboard();
                    paintRoundChipCount();
                } else {
                    revealRoomScoreboard();
                    startRoundChipCount(); // Draw/refund or a finish without a card flight.
                    const remaining = roundChipCount.start + CHIP_HOLD_MS + CHIP_ROLL_MS + CHIP_FINAL_BEAT_MS - performance.now();
                    if (remaining > 0) { resultTimer = setTimeout(present, remaining); return; }
                    roundChipCount = null;
                    paintRoundChipCount();
                }
            }
            if(!dock){showResult(match.lastResult);return;}
            const fallback=()=>{
                if(!document.hidden&&Fx.moving()&&dock.normalWinner!=null){
                    throwAgariHands(dock.normalWinner);Sfx.roleSound('toss');
                }
            };
            if(document.hidden||!Fx.moving()){showResult(match.lastResult); return;}
            cancelDock=playFinalDock({
                ...dock,table:$('ktFelt'),name:nameAt(dock.winner),heading:tr('勝者'),stillCurrent:current,
                shipCaption:poolCopy(dock.ship.ja+' / '+dock.ship.en.toUpperCase(),dock.ship.en.toUpperCase()),
                onStart:()=>Sfx.playTableFoley('dock-approach'),
                onContact:()=>{
                    Sfx.playTableFoley('dock-contact');
                    throwAgariHands(dock.winner);
                    Sfx.roleSound('toss');
                    if(liveVictoryRound===key)liveVictoryRound=null;
                    Sfx.playMatchVictory();
                },
                done:shown=>{
                    cancelDock=null;
                    if(!current())return;
                    if(!shown)fallback();
                    showResult(match.lastResult,shown);
                }
            });
        };
        resultTimer=setTimeout(present, Math.max(0,due-performance.now()));
    };
    if(beat?.promise || titles) Promise.all([beat?.promise,titles]).then(schedule);
    else schedule();
}

function syncRematchControls(view) {
    const status = $('ktRematchStatus'), button = $('ktRematchReady');
    if (!button || !status || !view?.rematch) return;
    const {ready, total, mine, closed, nextCode} = view.rematch;
    status.textContent = closed ? poolCopy('退出した人がいるため、連戦できません。', 'Someone left. A rematch is no longer available.')
        : nextCode ? poolCopy('次の試合を開いています…', 'Opening the next match…')
        : activeTableLanguage() === 'en' ? `Ready: ${ready}/${total}` : `連戦の準備：${ready}/${total}人`;
    button.disabled = closed || mine || !!nextCode;
    button.textContent = mine ? poolCopy('準備完了','Ready') : view.inviteRoom || view.members.some(m=>Number.isInteger(m.guestNumber)) ? poolCopy('もう一戦','Play again') : poolCopy('同じメンバーで連戦','Rematch with this group');
}
const practiceUnlocks = new Set();
const announcedRatedFlags = new Set();
const ratedNoticeKey = 'tarot-kingdom-table:rated-flag-notice:v1';
let unlockRoom = null, resumedUnlockKey = null;
function recordFlagProgress(events) {
    const previous=readPracticeRecords();
    if(addPracticeRecords(events,ME))
        for(const f of crossedFlags(previous,readPracticeRecords()))practiceUnlocks.add(f);
}
function appendFlagUnlocks() {
    if (match.kraken) return;
    const release = flags => {
        if (!flags.length) return;
        $('ktDialogBody').prepend(unlockBanner(flags,poolCopy));
    };
    if (!online.view) {
        release([...practiceUnlocks]); practiceUnlocks.clear();
        return;
    }
    if (online.view.forfeited) return;
    const {code}=online.view, key=resultIdentity();
    if(resumedUnlockKey===key)return;
    if(unlockRoom!==code){
        unlockRoom=code;announcedRatedFlags.clear();
        try {
            const saved=JSON.parse(localStorage.getItem(ratedNoticeKey)??'null');
            if(saved?.room===code&&Array.isArray(saved.flags))
                for(const id of saved.flags)if(findFlag(id))announcedRatedFlags.add(id);
        } catch { /* A blocked save does not affect the match. */ }
    }
    const local=readPracticeRecords();
    void (async()=>{
        try {
            const response=await fetch('/api/flag-role-records?room='+encodeURIComponent(code),{cache:'no-store'});
            if(!response.ok)return;
            const {cpuBeforeRoom,cpu,onlineBeforeRoom,online:onlineCounts}=await response.json();
            if(!cpuBeforeRoom||!cpu||online.view?.code!==code||resultIdentity()!==key||$('ktDialog').hidden)return;
            const before={cpu:cpuBeforeRoom,online:onlineBeforeRoom}, after={cpu,online:onlineCounts};
            const existing=roleFlags.filter(flag=>{
                const old=matchFlagCount(flag,before), current=matchFlagCount(flag,after);
                const practice=local[flag.id]??0;
                return (old<flag.goal && current>=flag.goal) ||
                    (old+practice<flag.goal && current+practice>=flag.goal);
            });
            const secretKeys=match.round.events.filter(event=>event.type==='secretAchievement'&&event.by===ME).map(event=>event.secretId);
            const sum=(a,b)=>Object.fromEntries(secretKeys.map(id=>[id,(a[id]??0)+(b[id]??0)]));
            const secret=onlineBeforeRoom&&onlineCounts ? crossedFlags(sum(cpuBeforeRoom,onlineBeforeRoom),sum(cpu,onlineCounts),local).filter(f=>f.secret&&secretKeys.includes(f.id)) : [];
            const fresh=[...existing,...secret].filter(f=>!announcedRatedFlags.has(f.id));
            if(!fresh.length)return;
            for(const f of fresh)announcedRatedFlags.add(f.id);
            try{localStorage.setItem(ratedNoticeKey,JSON.stringify({room:code,flags:[...announcedRatedFlags]}));}catch{}
            release(fresh);
        } catch { /* Result and controls remain usable if records cannot be loaded. */ }
    })();
}

function offerHomeInstallAfterPlay() {
    if (voyage || tutorial || !match.played) return;
    const freePractice = !online.view && !ratingPreview && !match.kraken;
    if (!match.over && !(freePractice && match.played === 1)) return;
    if (online.view && resultIdentity() === restoredFinishedRound) return;
    $('ktDialogActions').dispatchEvent(new Event('kt-install-offer-eligible', { bubbles:true }));
}

function showResult(result, dockShown = false) {
    revealRoomScoreboard();
    const round = match.round;
    const rules = match.rules;
    const body = [];
    // Where the summary ends: the chip totals go right after it, above the card-by-card details, so they are seen without scrolling.
    let summaryEnd = 0;
    if (result.winner === null) {
        body.push(el('p', '', tr('全員が初手を出せず、引き分けです。')));
        if (result.hanPool?.carried) body.push(el('p', 'kt-pool-result',
            poolCopy(`プールチップ ${result.hanPool.carried}点を次局へ`, `Pool chips carried over: ${result.hanPool.carried} points`)));
        if (result.hanPool?.refunded) body.push(el('p', 'kt-pool-result',
            poolCopy(`プールチップ ${result.hanPool.refunded}点を返却`, `Pool chips refunded: ${result.hanPool.refunded} points`)));
        summaryEnd = body.length;
    } else {
        const w = result.winner;
        const notes = el('ul', 'kt-result-note kt-han-breakdown');
        const language = tableLanguage();
        notes.lang = language;
        notes.setAttribute('aria-label', language === 'en' ? 'Đ breakdown' : tr('Đの内訳'));
        notes.append(...settlementHanBreakdown(match, result).map(entry => el('li', '', formatHanEntry(entry, language))));
        const exileWin = round.lastPlay?.type === 'trash' && round.lastPlay.by === w;
        const giftWin = round.lastPlay?.type === 'give' && round.lastPlay.by === w;
        const head = el('p', 'kt-result-head');
        const finish = round.openingWin ? openingRoleName(round.openingWin) : exileWin ? (round.lastPlay.toGrave?poolCopy('捨てて上がり','Discard finish'):tr('除外上がり')) : giftWin ? tr('札渡しで上がり') : tr('上がり');
        const heading = language==='en' && w===ME
            ? (round.openingWin || exileWin || giftWin ? `Your ${finish}` : 'You went out')
            : trf`${nameAt(w)} の${finish}`;
        head.append(el('strong', '', heading), el('span', 'kt-han-pill kt-han-pill-big', `${formatScoreHan(result.winnerHan, language)}`));
        body.push(head, notes);
        if (result.hanPool?.collected) body.push(el('p', 'kt-pool-result',
            poolCopy(`プールチップ +${result.hanPool.collected}点`, `Pool chips: +${result.hanPool.collected} points`)));
        summaryEnd = body.length;
        const finalPlay = round.field.plays.at(-1);
        const proof = round.openingWin ? round.players[w].hand : exileWin ? round.lastPlay.cards : finalPlay?.by === w ? finalPlay.cards : null;
        if (proof) {
            const winningCards = el('section', '');
            winningCards.setAttribute('aria-label', round.openingWin ? tr('配札上がりの手札') : tr('上がり札'));
            const cards = el('div', 'kt-dialog-cards');
            cards.append(...proof.map(zoomableCard));
            winningCards.append(el('p', 'kt-dialog-label', round.openingWin ? trf`${openingRoleName(round.openingWin)}・数字の重複なし（${proof.length}枚）` : exileWin ? (round.lastPlay.toGrave?poolCopy('捨てた上がり札','Discarded winning card'):tr('除外した上がり札')) : tr('上がり札')), cards);
            body.push(winningCards);
        }
        for (const pay of result.payments) {
            const extra = [];
            if (pay.noQuarter) extra.push(tr('ノー・クォーター') + ' +1');
            if (pay.aces) extra.push(trf`A${pay.aces}枚 +${pay.aces * rules.aceHan}`);
            if (round.dealer === pay.from) extra.push(trf`親 +${rules.dealerHan}`);
            const row = el('div', 'kt-result-row');
            const text = el('p', '', trf`${nameAt(pay.from)}：${pay.cards}枚 × ${pay.han}Đ${extra.length ? `（${extra.join('、')}）` : ''} × ${rules.cardRate} ＝ `);
            text.append(el('strong', 'kt-chip', `${pay.paid}`));
            if (pay.paid < pay.owed) text.append(trf`（持ち分まで）`);
            const left = el('div', 'kt-dialog-cards');
            const losingHand = round.players[pay.from].hand;
            const visible = losingHand.filter(card => card.id && (pay.from === ME || !round.privateGifts?.includes(card.id)));
            left.append(...sortHand(visible).map(zoomableCard));
            for (let masked = visible.length; masked < losingHand.length; masked++) left.append(backCard());
            row.append(text, left);
            body.push(row);
        }
    }
    const table = el('ul', 'kt-score');
    match.chips.forEach((chips, seat) => {
        const delta = result.delta[seat];
        const item = el('li', '', nameAt(seat));
        item.append(el('span', 'kt-chip', `${chips}`));
        if (delta) item.append(el('span', delta > 0 ? 'kt-delta kt-delta-up' : 'kt-delta kt-delta-down', `${delta > 0 ? '+' : ''}${delta}`));
        table.append(item);
    });
    // The match-end screen adds pictures above everything, so remember what the summary follows.
    const anchor = body[summaryEnd - 1];
    const roundStart = body[0];
    const summary = [table];
    // The changes count up from zero once the dialog is open.
    Fx.later(150, () => table.querySelectorAll('.kt-delta').forEach((node) => {
        const value = Number(node.textContent);
        Fx.countUp(node, 0, value, 650, (n) => `${n > 0 ? '+' : ''}${n}`);
    }));
    if (!match.over || voyage) {
        if (result.repeat && !voyage) summary.push(el('p', 'kt-dialog-label', tr('親の上がりで、連荘します。')));
        const hero = el('section', 'kt-round-hero');
        hero.append(...body.slice(0, summaryEnd));
        const award=online.view?.raid?.roundAward;
        if(award&&online.view?.raid?.sharedPrize){
            if(award.normal)hero.append(el('p','kt-dialog-label',poolCopy(`通常賞金に +${award.normal}pt`,`Ordinary pot +${award.normal}pt`)));
            if(award.bonus)hero.append(el('p','kt-dialog-label',poolCopy(`JP：${nameAt(award.winner)} +${award.bonus}pt`,`Jackpot: ${nameAt(award.winner)} +${award.bonus}pt`)));
        }else if(award&&award.normal+award.bonus>0){
            const amount=award.normal+award.bonus;
            hero.append(el('p','kt-dialog-label',poolCopy(`${nameAt(award.winner)} が +${amount}pt${award.bonus?`（JP +${award.bonus}）`:''}`,`${nameAt(award.winner)} takes +${amount}pt${award.bonus?` (JP +${award.bonus})`:''}`)));
        }
        const ledger = el('section', 'kt-round-ledger');
        ledger.append(el('h3', '', tr('チップ残高')), ...summary);
        if (result.winner !== null) table.children[result.winner]?.classList.add('is-round-winner');
        const proof = body[summaryEnd]?.tagName === 'SECTION' ? body[summaryEnd] : null;
        proof?.classList.add('kt-round-proof');
        const detailNodes = body.slice(summaryEnd).filter(node => node !== proof);
        const details = detailNodes.length ? el('details', 'kt-round-details') : null;
        details?.append(el('summary', '', tr('得点の内訳・残り手札')), ...detailNodes);
        const carryForward = voyage && el('p','kt-result-note',voyageCopy(
            '次の練習は手札が変わるよ。中央の札を見て、光る札から選ぼう。出せなければパス。',
            'Practice deals a new hand. Check how many cards are on the table, then choose from the glowing cards.'
        ));
        const roundLedger = carryForward ? [hero, carryForward, ledger] : [hero, ledger];
        if (proof) roundLedger.push(proof);
        if (details) roundLedger.push(details);
        openDialog(tr('局の結果'), roundLedger, [
            voyage ? [voyageCopy('今度は自分で一局','Play a practice round'), () => {
                try { sessionStorage.setItem(voyagePracticeFinishKey,'1'); } catch { /* Optional cue. */ }
                location.replace(voyagePracticeHref());
            }, true]
                : [result.repeat ? tr('連荘：次へ') : tr('次の局へ'), () => { closeDialog(); beginRound(); }, true],
            [poolCopy('墓地を見る', 'View graveyard'), openGraveyard],
            ...cpuExitActions()
        ], 'round-result', voyage ? voyageCopy('はじめての一局','First round') : online.view?.raid ? tr(result.label) : trf`${tr(result.label)} / 全${match.rounds}局`);
        if (voyage && !voyage.resultCue) {
            voyage.resultCue=true;
            guideVoyageButton($('ktDialogActions').querySelector('.kt-button-main'));
        }
        appendFlagUnlocks();
        offerHomeInstallAfterPlay();
        return;
    }
    const order = ranking(match);
    const avatar = seatAvatar(ME);
    const room = online.view?.code;
    const humanOnline = !!online.view && online.view.members.filter(m=>!m.cpu).length>=2;
    const leaders = order.filter(({ chips }) => chips === order[0]?.chips);
    const tiedLead = leaders.length > 1;
    const ownLead = leaders.some(({ seat }) => seat === ME);
    const soleVictory = ownLead && !tiedLead;
    const viewerRank = order.findIndex(({ chips }) => chips === match.chips[ME]) + 1;
    // Second place gets the compact victory result; the movie is still exclusive to a sole winner.
    const secondPlace = viewerRank === 2;
    const victoryResult = soleVictory || (!match.kraken && secondPlace);
    const slain = krakenDefeated(match);
    const raid=online.view?.raid;
    const clashTitle = raid ? raidCampaignTitle(raid.outcome,poolCopy)||poolCopy('レイド戦果','Raid report') : match.kraken ? (slain ? (match.crimsonKraken ? poolCopy('紅クラーケン討伐','Crimson Kraken Slain') : poolCopy('クラーケン討伐','Kraken Slain')) : ownLead ? tr('同率1位') : poolCopy('討伐ならず','Kraken Survives'))
        : victoryResult ? tr('勝利') : ownLead ? tr('同率1位') : tr('敗北');
    const clashMode = raid ? 'raid-result' : soleVictory ? 'victory' : secondPlace && !match.kraken ? 'match-place-win' : ownLead ? 'match-tie' : 'match-loss';
    const endingKey = resultIdentity();
    // A finished room restored by refresh is not a new match ending.
    const newVictoryPresentation = !match.kraken && !humanOnline && avatar && soleVictory &&
        (room ? displayedOnlineVictory !== room : !displayedPracticeVictories.has(match));
    const waitForMovie = newVictoryPresentation && VICTORY_MOVIE_IDS.has(avatar.id) && !reducedMotion();
    const resultMusic = {name: raid || endingKey === restoredFinishedRound || ownLead && !soleVictory ? null : victoryResult ? 'victory' : 'defeat', key: endingKey};
    if (endingMusic?.key !== endingKey) {
        endingMusic = {...resultMusic, name: waitForMovie ? null : resultMusic.name};
    }
    const beginVictoryMusic = () => {
        if (endingMusic?.key !== endingKey || !match?.over || resultIdentity() !== endingKey) return;
        endingMusic = resultMusic;
        syncTableAudio();
    };
    syncTableAudio();
    if (newVictoryPresentation) {
        if (room) displayedOnlineVictory = room;
        else displayedPracticeVictories.add(match);
        const still = avatar.victoryStill ?? avatar.portrait;
        body.unshift(VICTORY_MOVIE_IDS.has(avatar.id) ? victoryMovie(avatar, still, beginVictoryMusic)
            : avatarImage(reducedMotion() ? still : avatar.victory, 'kt-avatar-victory', avatar.name + tr('の勝利')));
    }
    const reward = online.view && Number.isSafeInteger(match.earnedCoins) && match.earnedCoins > 0
        ? el('p', 'kt-avatar-earned', trf`アバターコイン +${match.earnedCoins}枚`) : null;
    if (reward && soleVictory) body.unshift(reward);
    const christmasBonus = match.christmasEvent && Number.isSafeInteger(match.christmasBonus) ? match.christmasBonus : 0;
    if (christmasBonus > 0) {
        const gift = el('p','kt-holiday-reward'+(endingKey!==restoredFinishedRound?' is-new':''));
        const icon = el('span','kt-holiday-gift','🎁');
        icon.setAttribute('aria-hidden','true');
        gift.append(icon, document.createTextNode(poolCopy(`海賊サンタの贈り物 ＋${christmasBonus}ポイント`, `Pirate Santa’s gift: +${christmasBonus} points`)));
        body.unshift(gift);
    }
    if (match.christmasEvent && match.christmasFlagUnlocked && endingKey!==restoredFinishedRound)
        body.unshift(unlockBanner([christmasSlayerFlag],poolCopy));
    const endReason = match.chips.some(c => c <= 0) ? tr('チップが尽きた人が出たので、ここで終了です。')
        : result.lastDealerTopOut ? poolCopy('最後の親が単独1位で上がり、対戦終了。','The final dealer went out and finished alone in first place.')
        : '';
    const ending = endReason ? [el('p', 'kt-dialog-label kt-victory-complete', endReason)] : [];
    const final = el('ol', 'kt-score kt-score-final');
    for (const entry of order) {
        const item = el('li', !soleVictory && entry.seat === ME ? 'kt-final-own' : '', soleVictory ? nameAt(entry.seat) : '');
        if (!soleVictory) {
            const place = order.findIndex(({ chips }) => chips === entry.chips) + 1;
            item.append(el('span', 'kt-final-place', trf`${place}位`), el('span', 'kt-final-name', nameAt(entry.seat)));
        }
        item.append(el('span', 'kt-chip', `${entry.chips}`));
        final.append(item);
    }
    ending.push(final);
    if (!soleVictory) {
        const overview = el('div', 'kt-final-overview');
        const leadersLabel = leaders.map(({ seat }) => nameAt(seat)).join('、');
        overview.append(el('p', 'kt-final-viewer-rank', trf`あなたの順位：${viewerRank}位`),
            el('p', 'kt-final-leaders', `${tiedLead ? tr('同率1位') : secondPlace ? tr('1位') : tr('勝者')}${poolCopy('：',': ')}${leadersLabel}`));
        ending.unshift(overview);
        final.setAttribute('aria-label', tr('最終順位'));
    }
    const settlement = !soleVictory && (reward || match.ratingResult) ? el('div', 'kt-final-settlement') : null;
    if (reward && settlement) settlement.append(reward);
    if (match.ratingResult) {
        const change = match.ratingResult.change;
        const rating = el('p', 'kt-rating-result', `${online.view ? tr('レート') : tr('仮レート')} ${match.ratingResult.previous} → ${match.ratingResult.rating}`);
        rating.append(el('strong', change >= 0 ? 'kt-delta-up' : 'kt-delta-down', `（${change > 0 ? '+' : ''}${change}）`));
        if (settlement) settlement.append(rating);
        else ending.push(rating);
    }
    if (settlement) ending.push(settlement);
    if (raid) {
        const report=el('div','kt-kraken-result');
        const shot=el('div','kt-raid-shot'+(raid.crimson?' kt-raid-shot-crimson':''));
        const hull=shipStock().find(x=>x.id===raid.shipId);
        if(hull)shot.append(avatarImage(hull.image,'kt-raid-ship',''));
        shot.append(avatarImage('/assets/tarot-kingdom-table/kraken-raid-v1/kraken-mantle.webp','kt-raid-boss',''));
        report.append(raidReportTotals(raid,endingKey),shot);
        const award=raid.roundAward;
        if(raid.jackpot?.state==='won' && Number.isInteger(raid.jackpot.round) && award?.bonus>0){
            const winnerName=online.view.members[award.winner]?.name;
            if(winnerName)report.append(el('p','kt-dialog-label kt-raid-jp-recipient',
                poolCopy(`JP獲得：${winnerName}（+${award.bonus}pt）`,`Jackpot: ${winnerName} (+${award.bonus}pt)`)));
        }
        if(raid.clockExpired)report.append(el('p','kt-dialog-label',
            poolCopy('クラーケンに船まで迫られ、敗北。与えたダメージは記録に残ります。','The Kraken reached the ship. You lost this voyage, but your damage still counts.')));
        else if(match.chips.some(chips=>chips<=0))
            report.append(el('p','kt-dialog-label',
                poolCopy('チップが尽きたプレイヤーがいたため、対戦終了です。','The battle ended when a seat ran out of chips.')));
        ending.unshift(report);
    } else if (match.kraken) {
        const report = el('div','kt-kraken-result');
        report.append(avatarImage(KRAKEN_ART,'kt-kraken-result-art'));
        const crimson = match.crimsonKraken === true;
        if (crimson) report.classList.add('kt-crimson-kraken');
        const defeats = crimson ? match.crimsonKrakenDefeats : match.krakenDefeats;
        report.append(el('p','',slain ? (crimson ? poolCopy('単独1位。紅クラーケンを討伐した！','First place outright. The Crimson Kraken is slain!')
                : poolCopy('単独1位。クラーケンを討伐した！','First place outright. The Kraken is slain!'))
                : poolCopy('単独1位で討伐。','Defeat it by finishing first outright.')));
        if (Number.isInteger(defeats)) report.append(el('p','kt-kraken-count', crimson
            ? poolCopy(`紅クラーケン討伐：累計${defeats}回`,`Crimson Krakens slain: ${defeats}`)
            : poolCopy(`クラーケン討伐：累計${defeats}回`,`Krakens slain: ${defeats}`)));
        if (slain && defeats === 1 && endingKey !== restoredFinishedRound)
            report.append(unlockBanner([crimson ? crimsonKrakenSlayerFlag : krakenSlayerFlag],poolCopy));
        ending.unshift(report);
    }
    if (!raid && !tiedLead && !online.view?.forfeited) {
        const seat = leaders[0]?.seat, member = online.view?.members?.[seat];
        const flag = online.view ? findFlag(member?.flagId,online.view.code) : seat===ME ? practiceFlag() : null;
        // Online viewers all receive the same winning seat from the final chip standings.
        // Never substitute the viewer's own avatar or invent a flag for an unequipped player.
        if (humanOnline && member && !member.cpu) {
            const ship=shipStock().find(item=>item.id===seatShip(seat));
            ending.unshift(onlineWinnerBanner({name:guestName(member,activeTableLanguage()==='en'),avatar:seatAvatar(seat),flag:dockShown?null:flag,ship:dockShown?null:ship,copy:poolCopy}));
        } else if (!match.kraken && !dockShown && !humanOnline && soleVictory && flag && !newVictoryPresentation) {
            // Keep the standalone flag only when no victory movie or portrait is shown.
            ending.unshift(captainBanner({name:member?.name??nameAt(seat),portrait:seatAvatar(seat)?.icon,flag,copy:poolCopy}));
        }
    }
    body.splice(body.indexOf(anchor) + 1, 0, ...summary);
    // The match's outcome first; the last round's own result follows under its own rule.
    roundStart.classList.add('kt-result-last');
    const roundAt = body.indexOf(roundStart);
    if (!soleVictory || avatar) {
        const lastRound = el('details', soleVictory ? 'kt-victory-last-round' : 'kt-final-last-round');
        lastRound.append(el('summary', '', tr('最終局の内訳')), ...body.splice(roundAt));
        body.push(lastRound);
    }
    body.splice(roundAt, 0, ...ending);
    if (Fx.active() && !raid) {
        if (soleVictory) {
            Fx.confetti();
            if (liveVictoryRound === resultIdentity()) { liveVictoryRound = null; Sfx.playMatchVictory(); }
        } else if (!ownLead && !secondPlace) Sfx.play('lose', 0.1);
    }
    if (online.view) {
        const rematch = online.view.rematch;
        const rematchStatus = rematch ? el('p','kt-dialog-label','') : null;
        if (rematchStatus) {
            rematchStatus.id = 'ktRematchStatus';
            rematchStatus.setAttribute('role','status');
            body.splice(body.indexOf(ending[0])+1,0,rematchStatus);
        }
        openDialog(clashTitle, body, [
            ...(rematch ? [[poolCopy('同じメンバーで連戦', 'Rematch with this group'), async () => {
                const button = $('ktRematchReady');
                if (!button || online.busy) return;
                button.disabled = true;
                const ok = await send('rematch');
                syncRematchControls(online.view);
                if (!ok && $('ktRematchStatus') && !online.view?.rematch?.closed)
                    $('ktRematchStatus').textContent = $('ktOnlineStatus').textContent;
            }, true]] : []),
            [tr('ロビーへ戻る'), () => {
                if (rematch) { if (!online.busy) void send('leave'); return; }
                const ratedCpu = !raid && isRatedCpuMatch(online.view);
                closeDialog(); returnToLobby();
                if (ratedCpu) showCpuLobbyAfterMatch();
            }, !rematch],
            [poolCopy('墓地を見る', 'View graveyard'), openGraveyard]
        ], clashMode);
        $('ktDialog').classList.toggle('is-kraken-result', !!match.kraken);
        appendFlagUnlocks();
        if (rematch) {
            $('ktDialogActions').firstElementChild.id = 'ktRematchReady';
            syncRematchControls(online.view);
        }
        offerHomeInstallAfterPlay();
        return;
    }
    openDialog(clashTitle, body, [
        [tr('もう一度'), () => { closeDialog(); begin(match.seats, {kraken:match.kraken}); }, true],
        [tr('人数を選び直す'), () => { closeDialog(); showTableScreen(false); }],
        [poolCopy('墓地を見る', 'View graveyard'), openGraveyard]
    ], clashMode);
    $('ktDialog').classList.toggle('is-kraken-result', !!match.kraken);
    appendFlagUnlocks();
    offerHomeInstallAfterPlay();
}

function act(seat, action) {
    const round = match.round;
    if (action.type === 'play') return Rules.play(round, seat, action.ids, action.kind);
    if (action.type === 'pass') return Rules.pass(round, seat);
    if (action.type === 'draw') return Rules.draw(round, seat);
    if (action.type === 'cede') return Rules.cede(round, seat);
    if (action.type === 'exchange') return Rules.exchange(round, seat, action.id);
    if (action.type === 'ferry') return Rules.ferry(round,seat,action.id);
    if (action.type === 'deathSwap') return Rules.deathSwap(round, seat, action.id);
    if (action.type === 'give') return Rules.give(round, seat, action.id);
    if (action.type === 'trash') return Rules.trash(round, seat, action.id);
    return Rules.retrieve(round, seat, action.id);
}

function practiceCpuAction(round) {
    if (!pendingCpuAction || pendingCpuAction.round !== round || pendingCpuAction.turn !== round.turn
        || pendingCpuAction.phase !== round.phase || pendingCpuAction.eventCount !== round.events.length) {
        const seat = round.turn;
        const taught = voyage ? preferVoyageEffect(round,seat,voyage.seen) : null;
        const action = taught ?? (match.kraken ? chooseKrakenAction(round, seat) : chooseAction(round, seat, match.opponentRatings ? { rating: match.opponentRatings[seat - 1], random: match.cpuRandom } : {}));
        pendingCpuAction = { round, turn: seat, phase: round.phase, eventCount: round.events.length, action,
            delay: cpuActionDelay(action, round, seat) };
    }
    return pendingCpuAction.action;
}

function step() {
    if (online.view) return;
    timer = 0;
    if (cpuCardPause) return;
    if (cpuExitPrompt || !$('ktGraveDialog').hidden) return;
    const round = match.round;
    if (round.phase === 'over') return;
    const seat = round.turn;
    if (fieldSweep && (seat !== ME || bossEntrance)) {
        fieldSweep.then(() => { if (match?.round === round && !timer && !online.view) step(); });
        return;
    }
    if (seat === ME) {
        // The only forced move you have: handing the lead on when you cannot open.
        if (Rules.options(round, ME).mustCede) { Rules.cede(round, ME); after(); }
        return;
    }
    act(seat, practiceCpuAction(round));
    pendingCpuAction = null;
    after();
}

function after() {
    const round = match.round;
    selected = new Set([...selected].filter((id) => round.players[ME].hand.some((c) => c.id === id)));
    if (round.phase === 'trash' && round.turn === ME) selected = new Set([...selected].filter(id => Rules.trashCandidates(round, ME).some(card => card.id === id)));
    if (round.phase==='ferry' && round.turn===ME) selected=new Set([...selected].filter(id=>Rules.ferryCandidates(round,ME).some(card=>card.id===id)));
    if (cpuExitPrompt || bossEntrance) { render(); return; }
    if (cpuCardPause) return;
    if (!document.hidden && !voyage && !tutorial && !match.kraken && !match.christmasEvent) {
        const lesson=firstCpuCardLesson(round.events.slice(seenEvents),cpuCardsExplained,match.arcanaTier,{
            cpu: !online.view || isRatedCpuMatch(online.view), playing:round.phase!=='over',
            playerRating: match.startRating,
        });
        if (lesson) { pauseForCpuCard(lesson); return; }
    }
    if (online.view) {
        if ($('ktDialog').classList.contains('is-retrieve') && (round.phase !== 'retrieve' || round.turn !== ME)) closeDialog();
        const oldSeen = seenEvents;
        const effects = render();
        if (round.phase === 'over') {
            const freshWin = round.events.slice(oldSeen).some(event => event.type === 'win');
            if (freshWin && !Fx.moving()) collectPool(match.lastResult, 0);
            queueResult(match.lastResult, effects);
        } else if (round.turn === ME && round.phase === 'retrieve') showRetrieve();
        else if (round.turn === ME && Rules.options(round, ME).mustCede) sendAction({ type: 'cede' });
        return;
    }
    if (voyage) watchVoyageEffects(round);
    if (round.phase === 'over') {
        const alreadySettled = !!match.lastResult;
        const eventStart = round.events.length;
        const result = settlePoolRound(match);
        if (!voyage && !match.kraken && !ratingPreview && !alreadySettled) recordFlagProgress(round.events.slice(eventStart).concat(round.events.filter(e => e.type === 'broadsideHan')));
        if (ratingPreview && match.over && !match.ratingResult) {
            match.ratingResult = calculateRating({ playerRating: match.startRating, opponentRatings: match.opponentRatings,
                playerChips: match.chips[ME], opponentChips: match.chips.slice(1) });
            playerRating = match.ratingResult.rating;
            $('ktRatingValue').textContent = String(playerRating);
        }
        const effects = render();
        if (!Fx.moving()) collectPool(result, 0);
        const shown = playSettlement(result, effects);
        // Keep the final play visible, including in fast and reduced-motion modes.
        queueResult(result, shown);
        return;
    }
    syncHanPool(match);
    const dealing = round.events.slice(seenEvents).some(event => event.type === 'deal' || event.type === 'start');
    const effects = render();
    if (round.turn === ME) {
        if (round.phase === 'retrieve') { showRetrieve(); return; }
        if (round.phase === 'play' && !Rules.options(round, ME).mustCede) return;
        if (['trash','exchange','ferry','give','deathSwap'].includes(round.phase)) return;
    }
    clearTimeout(timer);
    if (round.turn !== ME) practiceCpuAction(round);
    const pause = fast ? 60 : round.turn === ME ? 500 : pendingCpuAction.delay;
    const openingResponse = !fast && dealing && round.turn !== ME && isCpuOpening(round);
    timer = setTimeout(step, openingResponse ? effects + pause : dealing ? Math.max(pause, effects) : pause);
}

function beginRound({revealKraken = false} = {}) {
    queuedPass = null;
    resetDrawFeedback();
    cancelResultPresentation();
    if (online.view) { send('next'); return; }
    cancelHandDrag();
    manualHandOrder = null;
    arranging = false;
    movingCard = null;
    selected = new Set();
    seenEvents = 0;
    hint = '';
    rejectedSelection = null;
    fieldKey = '';
    delete $('ktMessage').dataset.last;
    collectedPoolResult = null;
    poolWinnerHeldFor = null;
    liveRoomScoreboard = null;
    roundChipCount = null;
    const round = startPoolRound(match, voyage ? firstVoyageDeck(voyage.major) : undefined);
    if (revealKraken) startBossEntrance();
    if (!voyage && !match.kraken && !ratingPreview && round?.openingWin) recordFlagProgress(round.events);
    after();
}

function begin(seats, {kraken = false} = {}) {
    finishBossEntrance();
    releaseBossDeal?.();
    krakenLighting.reset();
    practiceUnlocks.clear();
    practiceAvatar = getAvatar(activeAvatarId());
    NAMES = ['あなた', 'カイ', 'ミナ', 'ロウ'];
    clearTimeout(timer);
    Fx.cancelAll(); cancelRulePropAnimations($("ktRuleProps"));
    match = createMatch({ players: seats, rng: makeRng() });
    if (!kraken && !voyage?.major) {
        match.arcanaTier = ratingPreview ? arcanaTierForRating(playerRating) : 'beginner';
        if (match.arcanaTier === 'beginner') match.minorOnly = true;
    }
    if (kraken) match.kraken = true;
    else if (!voyage) match.lastDealerTopOut = true;
    if (ratingPreview) {
        match.startRating = playerRating;
        match.cpuRandom = makeRng(0x6b746162);
        match.opponentRatings = makeOpponents(playerRating, seats, match.cpuRandom);
        match.ratingResult = null;
    }
    showTableScreen(true);
    $('ktFelt').dataset.seats = String(seats);
    beginRound({revealKraken:kraken});
}

$('ktRatingSetup').hidden = !ratingPreview;
setupRoleRecords();

$('ktZoom').addEventListener('click', closeZoom);
$('ktGrave').addEventListener('click', openGraveyard);
$('ktGraveClose').addEventListener('click', closeGraveyard);
$('ktGraveDialog').addEventListener('click', event => {
    if (event.target === $('ktGraveDialog')) closeGraveyard();
});

const settingsDialog = $('ktSettingsDialog');
const localeSetting = $('ktTableLanguage');
localeSetting.value = getTableLanguage();
localeSetting.addEventListener('change', () => {
    if (setTableLanguage(localeSetting.value)) {
        refreshStaticLocale();
        document.dispatchEvent(new Event('table-language-change'));
        if (match && !$('ktTable').hidden) {
            if (!pendingPassMessage) $('ktMessage').dataset.last = match.round.events.slice(-8).map(describe).filter(Boolean).slice(-2).join(' / ');
            render();
        }
    }
});
const cheerSetting = $('ktCheerSetting');
cheerSetting.checked = Sfx.cheersOn();
cheerSetting.addEventListener('change', () => Sfx.setCheersOn(cheerSetting.checked));
const turnHintsInput = $('ktTurnHints');
turnHintsInput.checked = turnHints;
$('ktSettings').addEventListener('click', () => settingsDialog.showModal());
const practiceEntry = $('ktSetup').querySelector('[data-tavern-mode=practice]');
const practiceFirstBadge = practiceEntry.querySelector('.kt-practice-beginner-mark');
function practiceVisited() {
    const legacy = localStorage.getItem('tarot-kingdom-tutorial:done');
    return Boolean(localStorage.getItem(FIRST_VOYAGE_KEY) || (legacy && legacy !== '[]'));
}
function syncPracticeFirstBadge() {
    try { practiceFirstBadge.hidden = practiceVisited(); }
    catch { practiceFirstBadge.hidden = true; }
}
syncPracticeFirstBadge();
if (!practiceFirstBadge.hidden && !voyageParam && tutorialChapter===null && !location.hash &&
    !params.has('room') && !/Instagram/i.test(navigator.userAgent)) {
    const installCue=document.querySelector('#ktHomeInstall[data-route="install"] .kt-home-install-firefly:not([hidden])');
    guideVoyageButton(practiceEntry,installCue?1680:570);
}
window.addEventListener('pageshow', syncPracticeFirstBadge);
practiceEntry.addEventListener('click', event => {
    let prior;
    try {
        prior = practiceVisited();
        localStorage.setItem(FIRST_VOYAGE_KEY,'1');
        practiceFirstBadge.hidden = true;
    } catch { return; }
    if (prior) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(firstVoyageUrl());
});
const releaseIdle = () => !document.hidden && !online.view && !online.busy &&
    $('ktTable').hidden && !$('ktSetup').hidden && !$('ktSetup').dataset.nvMode && $('ktLobby').hidden &&
    !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]:not([hidden])') &&
    !location.hash && !['room','mode','first-sail','tutorial','rating-preview'].some(key=>params.has(key));
const release = tabletopRelease(releaseIdle);
const checkRelease = () => { void release.checkIdle(); };
const showCpuLobbyAfterMatch = installTavernMenu(settingsDialog, () => { fadeTavernScreen(230,.72); checkRelease(); refreshHomeShopBalance(); });
window.addEventListener('pageshow', checkRelease);
document.addEventListener('visibilitychange', checkRelease);
new MutationObserver(checkRelease).observe($('ktTable'),{attributes:true,attributeFilter:['hidden']});
checkRelease();
if (location.hash==='#practice') {
    try {
        if (sessionStorage.getItem(voyagePracticeFinishKey)) {
            sessionStorage.removeItem(voyagePracticeFinishKey);
            guideVoyageButton($('ktStart'),350);
        }
    } catch { /* Normal practice works without the decorative cue. */ }
}
turnHintsInput.addEventListener('change', () => {
    turnHints = turnHintsInput.checked;
    try { localStorage.setItem(HINTS_KEY, turnHints ? 'on' : 'off'); } catch { /* Apply for this visit. */ }
    if (match) renderTurnHints();
});

// The same interpolated meters as the HUD; this callback does not start audio or advance game time.
online.onRaidMusicDistance = meters => Music.setRaidDistance(reducedMotion() ? null : meters);
function syncTableAudio() {
    const playing = !$('ktTable').hidden && !!match?.round;
    const seaRaid=!!online.view?.raid;
    const storm = playing && !!match.kraken && !match.over && !fast;
    const calm=playing && seaRaid && !match.over && match.round.phase!=='over' && online.view.raid.encounter;
    const jp=playing&&online.view?.raid?.competitive&&online.view.raid.jackpot?.state==='active'
        && !online.view.raid.departed&&!online.view.raid.clockExpired&&!online.view.raid.outcome;
    const jpBeat=playing&&raidJackpot.beat();
    const jpHush=jpBeat==='opening'||jpBeat==='waiting'||jpBeat==='claim';
    Music.setLevel(jpHush?0:calm?.kind==='still' && calm.state==='pending' ? .82 : 1);
    if(playing&&seaRaid&&raidRoundProgress(match)?.number===3)Music.prime('jackpot');
    if (!playing) {
        endingMusic = null;
        Music.setScene('title');
    } else if (!match.over) {
        endingMusic = null;
        const musicScene = bossEntrance ? null : jp ? 'jackpot' : (storm || seaRaid) ? 'kraken' : 'match';
        Music.setScene(musicScene, musicScene==='kraken' && seaRaid ? RAID_MUSIC_KEY : musicScene);
    } else {
        Music.setScene(endingMusic?.name ?? null, endingMusic?.key ?? 'awaiting-final-result');
    }
    $('ktApp').classList.toggle('kt-kraken-storm', storm && !document.hidden);
    if (!storm || seaRaid || document.hidden) krakenLighting.clear();
    Sfx.setTableAudio(playing && !bossEntrance?.holiday && !match.over && (storm || match.round.phase !== 'over'), {storm:storm&&!jp&&!jpHush, underMusic:Music.isOn() && !bossEntrance, introducing:!!bossEntrance});
}
const musicSetting = $('nvMusicSetting');
musicSetting.checked = Music.isOn();
musicSetting.addEventListener('change', () => { Music.setOn(musicSetting.checked); syncTableAudio(); });
const unlockMusic = event => {
    if (!event.isTrusted || event.target === musicSetting || event.target.closest?.('label:has(#nvMusicSetting)')) return;
    Music.unlock();
};
document.addEventListener('click', unlockMusic, {capture: true});
document.addEventListener('visibilitychange', () => { if(document.hidden)raidJackpot.hide(); Music.sync(); syncTableAudio(); });
window.addEventListener('pageshow', () => Music.sync());
syncTableAudio();
new MutationObserver(syncTableAudio).observe($('ktTable'),{attributes:true,attributeFilter:['hidden']});

function renderSoundButton() {
    const on = Sfx.isOn();
    $('nvSoundSetting').checked = on;
}
renderSoundButton();
// Unlock before the async rated request so the storm can start with the first frame.
for (const id of ['ktRatedCpu','ktHomeResume','ktRaidSail']) {
    $(id).addEventListener('click', event => { if (event.isTrusted) Sfx.unlock(); }, {capture:true});
}
// Online audio, like practice audio, requires a trusted user gesture.
$('ktTable').addEventListener('click',()=>{if(Fx.active())Sfx.unlock();},{capture:true});
$('ktDialog').addEventListener('click',event=>{
    if(event.isTrusted&&Fx.active()&&$('ktDialog').classList.contains('is-retrieve'))Sfx.unlock();
},{capture:true});
$('nvSoundSetting').addEventListener('change', event => setSoundOn(event.target.checked));
function setSoundOn(on) {
    Sfx.setOn(on);
    renderSoundButton();
    Sfx.play('chip');
}

document.addEventListener('keydown', (event) => {
    if ($('ktHandInspector').open) return; // The native modal handles Escape and focus.
    if (event.key === 'Escape' && !$('ktZoom').hidden) {
        event.preventDefault();
        closeZoom();
        return;
    }
    if (event.key === 'Escape' && !$('ktGraveDialog').hidden) {
        event.preventDefault();
        closeGraveyard();
        return;
    }
    if (event.key === 'Escape' && cpuExitPrompt) {
        event.preventDefault(); $('ktDialogActions').querySelector('button')?.click(); return;
    }
    const modal = !$('ktZoom').hidden ? $('ktZoom') : !$('ktGraveDialog').hidden ? $('ktGraveDialog') : !$('ktDialog').hidden ? $('ktDialog') : null;
    if (event.key !== 'Tab' || !modal) return;
    const buttons = modal.id === 'ktZoom' ? [modal] : [...modal.querySelectorAll('button:not(:disabled)')];
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        event.preventDefault();
        last?.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        event.preventDefault();
        first?.focus();
    }
});

$('ktHand').addEventListener('click', (event) => {
    const node = event.target.closest('.kt-card');
    if (!node || node.getAttribute('aria-disabled') === 'true') return;
    const id = node.dataset.card;
    if (tutorial && !tutorial.selectAllowed(id)) return;
    if (arranging) { movingCard = id; renderHand(); return; }
    if (['trash','exchange','ferry','give','deathSwap'].includes(match.round.phase)) selected = new Set(selected.has(id) ? [] : [id]);
    else if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    hint = '';
    rejectedSelection = null;
    render();
});

$('ktArrange').addEventListener('click', () => {
    if (settingsDialog.open) settingsDialog.close();
    if (!match?.round) return;
    cancelHandDrag();
    arranging = !arranging;
    movingCard = null;
    renderHand();
    (arranging ? $('ktHand').querySelector('button') : $('ktSettings'))?.focus({preventScroll:true});
});
$('ktArrangeDone').addEventListener('click', () => $('ktArrange').click());
$('ktSortHand').addEventListener('click', () => {
    cancelHandDrag();
    manualHandOrder = null;
    renderHand();
});
function shiftMovingCard(direction) {
    const hand = displayHand(match.round.players[ME].hand, manualHandOrder);
    const index = hand.findIndex(card => card.id === movingCard);
    if (index >= 0) moveHandCard(movingCard, index + direction);
}
$('ktMoveLeft').addEventListener('click', () => shiftMovingCard(-1));
$('ktMoveRight').addEventListener('click', () => shiftMovingCard(1));
$('ktHand').addEventListener('keydown', event => {
    if (!arranging) return;
    if (event.key === 'Escape') { event.preventDefault(); $('ktArrange').click(); $('ktSettings').focus(); return; }
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const node = event.target.closest('.kt-card');
    if (!node || node.disabled) return;
    event.preventDefault();
    movingCard = node.dataset.card;
    shiftMovingCard(event.key === 'ArrowLeft' ? -1 : 1);
    node.focus({ preventScroll: true });
});

$('ktExitCpu').addEventListener('click', () => { if (settingsDialog.open) settingsDialog.close(); requestCpuExit(); });

$('ktStart').addEventListener('click', () => {
    fast = $('ktFast').checked || params.has('fast');
    // Fast play skips every effect, sound included.
    Fx.setQuiet(fast);
    if (!fast) Sfx.unlock();
    begin(Number(document.querySelector('input[name="ktSeats"]:checked').value));
});

const krakenEntry = $('ktKrakenStart');
krakenEntry.hidden = !krakenPreview;
if (krakenPreview) {
    const labelKraken = () => { krakenEntry.textContent = poolCopy('伝説戦：クラーケン（試作）', 'Legendary Encounter: Kraken (Preview)'); };
    labelKraken();
    const setup = $('ktSetup');
    const refreshKrakenEntry = () => { krakenEntry.hidden = setup.dataset.nvMode !== 'practice'; };
    new MutationObserver(refreshKrakenEntry).observe(setup,{attributes:true,attributeFilter:['data-nv-mode']});
    refreshKrakenEntry();
    document.addEventListener('table-language-change', labelKraken);
    krakenEntry.addEventListener('click', () => {
        if (online.view || $('ktSetup').dataset.nvMode !== 'practice') return;
        fast = $('ktFast').checked || params.has('fast');
        Fx.setQuiet(fast);
        if (!fast) Sfx.unlock();
        begin(Number(document.querySelector('input[name="ktSeats"]:checked').value), {kraken:true});
    });
}
const invalidHandMotions = new WeakMap();
function showInvalidHandPlay(hand) {
    if (!hand?.children.length || !Fx.active() || reducedMotion()) return;
    invalidHandMotions.get(hand)?.cancel();
    invalidHandMotions.set(hand, hand.animate(
        ['0px', '-5px', '5px', '-3px', '3px', '0px'].map(translate => ({ translate })),
        { duration: 260, easing: 'ease-out' }
    ));
}

$('ktPlay').addEventListener('click', () => {
    const round = match?.round;
    if (!round || $('ktPlay').disabled || online.busy) return;
    if (round.phase === 'deathSwap' ? !Rules.deathSwapCanChoose(round,ME) : round.turn !== ME) return;
    const pick = selectionPlay();
    if (round.phase === 'play' && !pick.res.ok) {
        if (pick.cards.length) {
            rejectedSelection = selectionStamp(round,pick);
            renderActions();
            renderMessage([],[]);
            showInvalidHandPlay($('ktHand'));
            if (!tutorial && online.view?.members.some((member, seat) => seat !== ME && !member.cpu)) {
                void sendAction({ type: 'invalidPlayCue', ids: pick.cards.map(card => card.id) });
            }
        }
        return;
    }
    rejectedSelection = null;
    if (tutorial) { tutorial.act('play'); return; }
    if (online.view) {
        const origins = new Map((pick?.cards || []).map(card=>[card.id,rectOf($('ktHand').querySelector('[data-card="'+card.id+'"]'))]));
        playOrigins = origins;
        void sendAction(['trash', 'exchange', 'ferry', 'give', 'deathSwap'].includes(round.phase) ? { type: round.phase, id: [...selected][0] } : { type: 'play', ids: pick.cards.map(c => c.id), kind: pick.kind }).then(ok=>{ if (!ok && playOrigins === origins) playOrigins = new Map(); });
        return;
    }
    if (['trash','exchange','ferry','give','deathSwap'].includes(round.phase)) {
        if(round.phase==='ferry')playOrigins=new Map([...selected].map(id=>[id,rectOf($('ktHand').querySelector('[data-card="'+id+'"]'))]));
        const res = Rules[round.phase](round, ME, [...selected][0]);
        if (!res.ok) { hint = res.reason; render(); return; }
        selected = new Set();
        after();
        return;
    }
    const origins = new Map(pick.cards.map((card) => [card.id, rectOf($('ktHand').querySelector(`[data-card="${card.id}"]`))]));
    const eventStart = round.events.length;
    const res = Rules.play(round, ME, pick.cards.map((c) => c.id), pick.kind);
    if (!res.ok) { hint = res.reason; render(); return; }
    if (voyage) {
        voyage.firstMove=true;
        voyage.playedCard=true;
        voyage.callHelp=false;
        if (pick.kind==='call') voyage.usedCall=true;
    }
    if (!voyage && !match.kraken && !ratingPreview) recordFlagProgress(round.events.slice(eventStart).filter(e => e.type !== 'broadsideHan'));
    playOrigins = origins;
    selected = new Set();
    after();
});

$('ktPass').addEventListener('click', () => {
    if (tutorial) { tutorial.act('pass'); return; }
    const round = match.round;
    if (queuedPass) { queuedPass = null; renderActions(); return; }
    if (round.turn !== ME && mayQueuePass(round)) {
        queuedPass = {round,roomRound:online.view ? onlineRoundKey : '',after:round.events.length,fieldKey:queuedPassFieldKey(round),waiting:false};
        renderActions();
        return;
    }
    if (round.phase === 'deathSwap' ? !Rules.deathSwapCanChoose(round,ME) : round.turn !== ME) return;
    if (online.view) { sendAction({ type: ['trash', 'exchange', 'ferry', 'give', 'deathSwap'].includes(round.phase) ? round.phase : 'pass', id: null }); return; }
    const res = ['trash', 'exchange', 'ferry', 'give', 'deathSwap'].includes(round.phase) ? Rules[round.phase](round, ME, null) : Rules.pass(round, ME);
    if (!res.ok) return;
    if (voyage) { voyage.firstMove=true; voyage.callHelp=false; }
    selected = new Set();
    after();
});

$('ktDraw').addEventListener('click', () => {
    if (tutorial) return;
    if (online.view) { sendAction({ type: 'draw' }); return; }
    if (Rules.draw(match.round, ME).ok) after();
});

function showRaidClockRetreat(view) {
    const key=view.code+':'+(view.raid.outcome??'retreat');
    if(displayedRaidClockRetreat===key)return;
    displayedRaidClockRetreat=key;
    const raid=view.raid;
    const report=el('div','kt-kraken-result');
    if(raid.outcome){
        const harbor=el('img','kt-raid-story-harbor');
        harbor.src='/assets/tarot-kingdom-table/kingdom-scenes-v1/harbor.webp';
        harbor.alt='';harbor.dataset.outcome=raid.outcome;report.append(harbor);
    }
    report.prepend(raidReportTotals(raid,view.code+':clock'));
    report.append(el('p','kt-dialog-label',raidCampaignStory(raid.outcome,poolCopy)||poolCopy('クラーケンが船に到達しました。与えたダメージは残ります。',
            'The Kraken reached the ship. Your damage still counts.')));
    openDialog(raidCampaignTitle(raid.outcome,poolCopy)||poolCopy('クラーケン到達：敗北','The Kraken reached the ship: Defeat'),[report],[
        [tr('ロビーへ戻る'),()=>{closeDialog();returnToLobby();},true]
    ],'raid-result');
}

function launchDeckCannon(small,enhanced){
    const gun=$(enhanced?'ktRaidGunRight':'ktRaidGunLeft');
    const layer=document.querySelector('.kt-fx'),port=rectOf(gun?.querySelector('.kt-raid-gun-port')),plane=rectOf(layer);
    if(Fx.moving()&&layer&&port?.width&&plane?.width){
        const flash=el('span','kt-raid-deck-muzzle');
        flash.dataset.gun=enhanced?'right':'left';
        small.muzzle=flash;
        flash.style.left=(port.left+port.width*.5-plane.left)+'px';
        flash.style.top=(port.top+port.height*.5-plane.top)+'px';
        layer.append(flash);flash.addEventListener('animationend',()=>flash.remove(),{once:true});
        Fx.later(255,()=>flash.remove());
        // Deck-sprite motion only: sharp initial slip, deceleration,
        // one catch, then a slow reset. No pogo bounce or camera kick here.
        const side=enhanced?1:-1;
        const scale=Math.max(.66,Math.min(1.16,gun.offsetWidth/108));
        const travel=(enhanced?24:17)*scale;
        const pose=(amount,pitch=0)=>({
            transform:`translate(${side*amount*travel*.24}px,${amount*travel}px) rotate(${side*pitch}deg)`
        });
        gun.getAnimations().forEach(a=>a.cancel());
        gun.animate([
            {...pose(0),offset:0,easing:'cubic-bezier(.06,.74,.28,1)'},
            {...pose(.82,-1.1),offset:.064,easing:'cubic-bezier(.12,.52,.3,1)'},
            {...pose(1,-.48),offset:.19,easing:'ease-out'},
            {...pose(.94,.14),offset:.27,easing:'ease-in'},
            {...pose(.94),offset:.34,easing:'cubic-bezier(.37,0,.28,1)'},
            {...pose(.18),offset:.82,easing:'ease-out'},
            {...pose(0),offset:1}
        ],{duration:enhanced?900:780});
    }
    Sfx.playRoleShip(small);
}

let victoryKey='';
function syncVictoryAtSea(view,continuing){
    const scene=$('ktRaidScene'), victory=view.raid?.victory;
    if(!victory){
        victoryKey='';
        delete scene.dataset.victory;
        return;
    }
    const key=view.code+':'+victory.at;
    if(victoryKey===key)return;
    victoryKey=key;
    if(!continuing||document.hidden||view.status!=='playing'){
        scene.dataset.victory='gone';
        return;
    }
    scene.dataset.victory='flight';
    const {hit}=victory, moving=Fx.moving();
    const creature=$('ktRaidCreature'),layer=document.querySelector('.kt-fx');
    const shot={shipId:seatShip(hit.by),weight:'small',index:0,deck:true,side:hit.dedicated?1:-1,heavyImpact:hit.roleImpact,targetCards:hit.impactCard?[hit.impactCard]:[]};
    const [flightMs]=raidImpactBeats(shot,Number(scene.dataset.distanceM));
    launchDeckCannon(shot,hit.dedicated);
    if(moving)showRaidFlight({creature,layer,shot,pulse:0,flightMs});
    const current=()=>victoryKey===key&&online.view?.code===view.code;
    setTimeout(()=>{
        if(!current())return;
        Sfx.playRaidCannonContact(shot,0);
        const point=showRaidImpact({creature,layer,shot,pulse:0,moving});
        showRaidDamageNumber({creature,point,damage:hit.damage,enhanced:hit.dedicated,moving});
        tableHostAdapter.revealRaidHit(view.code,view.raid.teamDamage);
        scene.dataset.victory=moving?'sinking':'gone';
        if(moving)setTimeout(()=>{if(current())scene.dataset.victory='gone';},620);
    },flightMs);
}
let onlineRoundKey = '';
let seenInvalidPlayCue = 0;
online.onView = view => {
    if (tutorialChapter !== null || voyage || voyageParam || !view.match) return;
    const continuingRoom = onlineRoundKey.startsWith(view.code + ':');
    if (cpuCardPause && (!continuingRoom || view.status !== 'playing')) clearCpuCardPause();
    if (!continuingRoom) {
        finishBossEntrance();
        releaseBossDeal?.();
        krakenLighting.reset();
        seenInvalidPlayCue = 0;
        if (fast) { fast = false; Fx.setQuiet(false); }
    }
    if (cpuExitPrompt && view.status !== 'playing') { cpuExitPrompt = false; online.paused = false; closeDialog(); }
    clearTimeout(timer);
    match = view.match;
    if (view.status === 'finished' && !onlineRoundKey.startsWith(view.code + ':')) restoredFinishedRound = resultIdentity();
    NAMES = view.members.map((member, index) => index === 0 ? 'あなた' : member.name);
    const roundKey = `${view.code}:${match.played - (match.round.phase === 'over' && !view.raid?.clockExpired ? 1 : 0)}`;
    if (onlineRoundKey !== roundKey) {
        // A reload renders the current board; never replay old field sweeps or hold up the CPU.
        const resumed = !onlineRoundKey.startsWith(view.code + ':') && (match.round.phase === 'over' || match.round.events.some(event =>
            ['play', 'pass', 'draw', 'cede', 'exchange', 'trash', 'give', 'deathSwapComplete', 'retrieve'].includes(event.type)));
        Fx.cancelAll(); cancelRulePropAnimations($("ktRuleProps"));
        resetDrawFeedback();
        onlineRoundKey = roundKey;
        liveRoomScoreboard = null;
        roundChipCount = null;
        cancelResultPresentation();
        selected.clear(); manualHandOrder = null; seenEvents = resumed ? match.round.events.length : 0;
        resumedUnlockKey = resumed && match.round.phase==='over' ? resultIdentity() : null;
        if (resumed && match.lastResult?.hanPool?.collected) collectedPoolResult = resultIdentity();
        fieldKey = ''; if (!cpuExitPrompt) closeDialog();
    }
    showTableScreen(true);
    $('ktFelt').dataset.seats = String(match.seats);
    // The first card itself can reverse ranks, cut, or instantly clear. None
    // of these effects is a player move or makes a fresh room a resumed one.
    if (!continuingRoom && view.status === 'playing' && match.played === 0
        && match.round.events.some(event => event.type === 'start')
        && match.round.events.every(event => ['deal','start','back','cut','clear'].includes(event.type))) startBossEntrance(view.code);
    if (view.raid?.outcome || view.raid?.clockExpired && !match.lastResult) {
        render();syncTableAudio();showRaidClockRetreat(view);return;
    }
    syncVictoryAtSea(view,continuingRoom);
    after();
    syncRematchControls(view);
    const cue = view.invalidPlayCue;
    if (cue && cue.at > seenInvalidPlayCue) {
        seenInvalidPlayCue = cue.at;
        if (continuingRoom && cue.by !== ME && !cpuExitPrompt && !document.hidden) {
            showInvalidHandPlay(seatHost(cue.by)?.querySelector('.kt-opponent-hand:not([hidden])'));
        }
    }
};
online.onExit = leaveTable;
// A shared-link room can arrive while this module is loading.
if (online.view?.match) online.onView(online.view);

if ((voyageParam === '1' || voyageParam === 'major') && tutorialChapter === null) {
    voyage={major:voyageParam==='major',seen:new Set(),shownCues:new Set(),pending:[],lesson:null,coachTimer:0,firstMove:false,playedCard:false};
    if (!voyage.major) try { localStorage.setItem(FIRST_VOYAGE_KEY,'1'); } catch { /* Play without storage. */ }
    $('ktTutorialHeader').hidden=false;
    $('ktTable').classList.add('kt-first-voyage');
    $('ktTutorialProgress').textContent=voyage.major? voyageCopy('大アルカナ編','Major Arcana') : voyageCopy('はじめての一局','First round');
    $('ktTutorialProgress').tabIndex=-1;
    $('ktTutorialRestart').textContent=voyageCopy('やり直す','Restart');
    $('ktTutorialExit').textContent=voyageCopy('練習へ','Practice');
    $('ktVoyageCallHelp').addEventListener('click', () => {
        if (match.round.turn!==ME || match.round.phase!=='play' || arranging) return;
        voyage.callHelp=!voyage.callHelp;
        render();
        if ($('ktVoyageCallHelp').hidden) $('ktHand').querySelector('.is-selected')?.focus({preventScroll:true});
    });
    $('ktTutorialRestart').addEventListener('click',()=>location.reload());
    $('ktTutorialExit').addEventListener('click',()=>location.replace(voyagePracticeHref()));
    begin(3);
}

if (tutorialChapter !== null) {
    tutorial = createTutorialMode({
        loadMatch: scripted => {
            clearTimeout(timer); timer = 0;
            Fx.cancelAll(); cancelRulePropAnimations($("ktRuleProps"));
            cancelResultPresentation();
            resetDrawFeedback();
            selected = new Set();
            arranging = false;
            manualHandOrder = null;
            fieldKey = '';
            seenEvents = scripted.round.events.length;
            match = scripted;
            NAMES = tutorialNames('ja');
            practiceAvatar = getAvatar(null);
            showTableScreen(true);
            $('ktTable').classList.add('kt-live-tutorial');
            $('ktFelt').dataset.seats = String(match.seats);
            $('ktTutorialHeader').hidden = false;
            $('ktTutorialCoach').hidden = false;
            $('ktArrange').hidden = true;
            $('ktOnlinePlayStatus').hidden = true;
            $('ktExitCpu').hidden = true;
            $('ktMessage').hidden = true;
            $('ktMessageMore').hidden = true;
            $('ktTable').querySelector('.kt-bar-status').hidden = true;
            $('ktHand').setAttribute('aria-describedby','ktHandStatus ktTutorialText');
            for (const id of ['ktPass','ktPlay']) $(id).setAttribute('aria-describedby','ktTutorialText');
        },
        render, openDialog, closeDialog,
        selection: () => [...selected],
        applyOrigins: ids => {
            playOrigins = new Map(ids.map(id=>[id,rectOf($('ktHand').querySelector('[data-card="'+id+'"]'))]));
        },
        clearSelection: () => { selected = new Set(); }
    });
    tutorial.launch(tutorialChapter);
}

async function shipShopRequest(body){
    const response=await fetch('/api/ship-shop',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'}:{cache:'no-store'});
    if(response.status===401)throw new Error((activeTableLanguage()==='ja'?'船ショップを使うにはログインしてください。':'Sign in to use the Ship Shop.'));
    if(!response.ok){
        const data=await response.json().catch(()=>null);
        throw new Error(activeTableLanguage()==='ja'&&data?.error?data.error:(activeTableLanguage()==='ja'?'船ショップを読み込めませんでした。':'Could not load the Ship Shop.'));
    }
    const data=await response.json();
    if(!Number.isSafeInteger(data.gold)||data.gold<0||!Array.isArray(data.catalog)||!Array.isArray(data.ownedShipIds))
        throw new Error(activeTableLanguage()==='ja'?'船ショップを読み込めませんでした。':'Could not load the Ship Shop.');
    return data;
}
// The visible shipyard uses installShopStock. Building the hidden legacy grid
// here would download the entire fleet on the home screen. The profile already
// primes the equipped ship independently in online.js.
const shipShopAdapter={read:()=>shipShopRequest(),change:body=>shipShopRequest(body)};
const legacyShop=$('ktShipShopOpen');
if (params.get('shipShopPreview')==='1' || !legacyShop?.hasAttribute('aria-hidden')) {
    initShipShop(shipShopAdapter);
} else {
    legacyShop.addEventListener('click',()=>{
        initShipShop(shipShopAdapter);
        legacyShop.onclick?.();
    },{once:true});
}

// Native top-layer dialogs sit above the table veil. Fade the destination
// directly, so the shop and its back button remain usable throughout.
const destinationFades = new WeakMap();
function fadeDestination(dialog) {
    destinationFades.get(dialog)?.cancel();
    if (!dialog.open || document.hidden || reducedMotion() || !Element.prototype.animate) return;
    const fade=dialog.animate([{opacity:.30},{opacity:1}],{
        id:'kt-destination-fade',duration:245,easing:'cubic-bezier(.2,.65,.35,1)'
    });
    destinationFades.set(dialog,fade);
    const clear=()=>{ if(destinationFades.get(dialog)===fade) destinationFades.delete(dialog); };
    fade.finished.then(clear,clear);
}
const scopeDestination = ['ktShopHub','ktCrewRoom','ktShipyardRoom','ktCardBackRoom','ktFlagRoom',
    'ktAvatarShop','ktShipShop','ktRatingLeaderboard','ktRoleRecords'].map($);
for (const dialog of scopeDestination) new MutationObserver(()=>{
    if (dialog.open) fadeDestination(dialog);
    else destinationFades.get(dialog)?.cancel();
}).observe(dialog,{attributes:true,attributeFilter:['open']});

const shopHub=$('ktShopHub'),shopEntry=$('ktShopOpen');
shopEntry.onclick=()=>{refreshShopHubLanguage();shopHub.showModal();};
// Mobile browsers can snap a near-miss tap to a neighboring button. Keep the
// raw touch position aligned with the painted plaque; keyboard activation remains native.
let offPlaqueTouch=null;
shopHub.addEventListener('pointerdown',event=>{
    offPlaqueTouch=null;
    if(event.pointerType!=='touch')return;
    const button=event.target.closest('#ktShopHubClose, [data-shop-destination]');
    if(!button)return;
    const box=button.getBoundingClientRect();
    if(event.clientX<box.left||event.clientX>=box.right||event.clientY<box.top||event.clientY>=box.bottom)
        offPlaqueTouch=button;
},true);
shopHub.addEventListener('pointercancel',()=>{offPlaqueTouch=null;},true);
shopHub.addEventListener('click',event=>{
    const button=event.target.closest('#ktShopHubClose, [data-shop-destination]');
    const ignore=button&&button===offPlaqueTouch&&event.detail!==0;
    offPlaqueTouch=null;
    if(ignore){event.preventDefault();event.stopImmediatePropagation();}
},true);
shopHub.addEventListener('close',()=>{
    shopEntry.focus({preventScroll:true});
    if (!shopHub.open && !document.querySelector('dialog[open]')) fadeTavernScreen(225,.65);
});
function refreshShopHubLanguage(){
    const ja=activeTableLanguage()==='ja';
    shopEntry.title=shopEntry.textContent=$('ktShopHubTitle').querySelector('.kt-shop-a-label').textContent=ja?'ショップ':'Shop';
    shopEntry.setAttribute('aria-label',shopEntry.title);
    $('ktShopHubClose').querySelector('.kt-shop-a-label').textContent=ja?'戻る':'Back';
    $('ktCrewRoomTitle').textContent=ja?'仲間の酒場':'Crew Tavern';
    $('ktShipyardRoomTitle').textContent=ja?'造船所':'Shipyard';
    $('ktFlagRoomTitle').textContent=ja?'海賊旗':'Pirate Flags';
    $('ktCardBackRoomTitle').textContent=ja?'カード裏面':'Card Backs';
    for(const src of document.querySelectorAll('[data-shop-en-source]'))src.media=ja?'not all':'all';
    for(const b of document.querySelectorAll('[data-shop-back]'))b.textContent=ja?'戻る':'Back';
    for(const b of shopHub.querySelectorAll('[data-shop-destination]')){
        const labels={ktCrewRoom:['アバター','Avatars'],ktShipyardRoom:['船','Ships'],ktCardBackRoom:['カード裏面','Card Backs'],ktFlagRoom:['海賊旗','Pirate Flags']};
        if(labels[b.dataset.shopDestination])b.querySelector('.kt-shop-a-label').textContent=labels[b.dataset.shopDestination][ja?0:1];
    }
}
refreshShopHubLanguage();
const openShopStock=installShopStock();
const openFlagShop=installFlagShop($('ktFlagRoom'),$('ktFlagItem'));
for(const sign of shopHub.querySelectorAll('[data-shop-destination]')){
    const room=$(sign.dataset.shopDestination);
    if(!room)continue;
    sign.addEventListener('click',()=>{
        if(room.open)return;
        room.showModal();
        room.scrollTop=0;
        const stock=room.querySelector('[data-shop-stock]');
        if(stock)stock.scrollTop=0;
        if(room.id==='ktFlagRoom'){room.querySelector('.kt-shop-stock').scrollTop=0;void openFlagShop();}
        else void openShopStock(room);
    });
    room.addEventListener('close',()=>{
        if(shopHub.open && !room.open && !scopeDestination.some(panel=>panel!==shopHub && panel.open)) {
            sign.focus({preventScroll:true});
            fadeDestination(shopHub);
        }
    });
}
