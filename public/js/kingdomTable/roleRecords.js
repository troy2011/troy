import { roleRecordDetails } from './roleRecordDetails.js?v=173-death-1';
import { sitesMatchSpecialRoleKey } from './againstTide.js?v=173-death-1';
import { translateTable as tr, translateTableTemplate as trf } from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import {activeTableLanguage} from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import { roleRecordKey, openingRoleKey, LEGACY_ROLE_RECORD, PIECE_OF_EIGHT_KEY, namedHanRoleKey, NO_QUARTER_WIN_KEY } from './roleRecordKey.js?v=173-death-1';

import { roleFlags, secretRoleFlags } from './roleFlags.js?v=3-christening-grog-v1-kraken-v1-pirate-code-v1-secret-flags-v1-davy-locker-v1-weigh-anchor-v1-pirate-flags-v2-against-tide-v1-christmas-prizes-v1-santa-secret-flag-v1-santa-painted-art-v1';
const hiddenRows=secretRoleFlags.map(({id,ja,en,pvpOnly,conditionJa,conditionEn})=>({key:id,label:ja,en,pvpOnly,detail:[conditionJa,conditionEn]}));
const practiceHiddenRows=hiddenRows.filter(row=>!row.pvpOnly);

const PRACTICE_KEY = 'tarot-kingdom-table:practice-role-records:v1';
// v55 tabs overwrite the old object with their known keys, so the opening counter lives beside it.
const ISOLATED_PRACTICE_KEYS = [PIECE_OF_EIGHT_KEY, NO_QUARTER_WIN_KEY,...practiceHiddenRows.map(({key})=>key)];
function isolatedStorageKey(key) { return PRACTICE_KEY + ':' + key; }
const FORMAT = new Intl.NumberFormat('ja-JP');

// Use the same labels as the flag shop while keeping the exact existing record IDs and order.
const recordIds = ['1','2','3','4','5','7','6','8',PIECE_OF_EIGHT_KEY,'justice-execution','temperance-clear',
    'triplet','five-card-finish','broadside','double-broadside',NO_QUARTER_WIN_KEY,'plunder-and-burn','final-trump','careening'];
const flagNames = new Map(roleFlags.map(({id,ja,en})=>[id,Object.freeze({key:id,label:ja,en})]));
export const recordRows = Object.freeze(recordIds.map(id=>flagNames.get(id)));

let unsaved = {};
function cleanCounts(value) {
    const counts = {};
    for (const {key} of [...recordRows,...hiddenRows]) {
        const score = value?.[key];
        if (Number.isSafeInteger(score) && score > 0) counts[key] = score;
    }
    for (const [legacy,key] of Object.entries(LEGACY_ROLE_RECORD)) {
        const n = value?.[legacy];
        if (Number.isSafeInteger(n) && n > 0) counts[key] = Math.min(Number.MAX_SAFE_INTEGER, (counts[key] ?? 0) + n);
    }
    return counts;
}

function storage() {
    try { return globalThis.localStorage; } catch { return null; }
}

export function readPracticeRecords(store = storage()) {
    let saved = {};
    try { saved = cleanCounts(JSON.parse(store?.getItem(PRACTICE_KEY) ?? '{}')); } catch { /* A fresh record is safe. */ }
    for (const key of ISOLATED_PRACTICE_KEYS) {
        try {
            const count = Number(store?.getItem(isolatedStorageKey(key)));
            if (Number.isSafeInteger(count) && count > 0) saved[key] = Math.max(count, saved[key] ?? 0);
        } catch { /* Keep the other records available. */ }
    }
    for (const [key, count] of Object.entries(unsaved)) saved[key] = Math.min(Number.MAX_SAFE_INTEGER, (saved[key] ?? 0) + count);
    return saved;
}

// Call once when a local round is created or on an accepted action, with only its new engine events.
export function addPracticeRecords(events, seat, store = storage()) {
    const keys = events.filter(event => event.by === seat).map(event => event.type === 'play'
        && (event.kind === 'role' || event.kind === 'call') ? roleRecordKey(event.role) : openingRoleKey(event) || namedHanRoleKey(event) || sitesMatchSpecialRoleKey(event))
        .filter(key => recordRows.some(row => row.key === key) || practiceHiddenRows.some(row => row.key === key));
    if (!keys.length) return false;
    const counts = readPracticeRecords(store);
    for (const key of keys) counts[key] = Math.min(Number.MAX_SAFE_INTEGER, (counts[key] ?? 0) + 1);
    const storageGroup = key => ISOLATED_PRACTICE_KEYS.includes(key) ? key : null;
    for (const isolatedKey of new Set(keys.map(storageGroup))) {
        const group = keys.filter(key => storageGroup(key) === isolatedKey);
        try {
            if (!store) throw new Error('Device storage unavailable');
            if (isolatedKey) store.setItem(isolatedStorageKey(isolatedKey), String(counts[isolatedKey]));
            else {
                const ordinary = Object.fromEntries(Object.entries(counts).filter(([key]) => !storageGroup(key)));
                // Retain former loss counts on disk, but do not interpret them as earned wins.
                let oldLossCount;
                try { oldLossCount = JSON.parse(store.getItem(PRACTICE_KEY) ?? '{}')?.['no-quarter']; } catch { /* Recover from malformed saves. */ }
                if (Number.isSafeInteger(oldLossCount) && oldLossCount > 0) ordinary['no-quarter'] = oldLossCount;
                store.setItem(PRACTICE_KEY, JSON.stringify(ordinary));
            }
            for (const key of Object.keys(unsaved)) {
                if (storageGroup(key) === isolatedKey) delete unsaved[key];
            }
        } catch {
            for (const key of group) unsaved[key] = (unsaved[key] ?? 0) + 1;
        }
    }
    return true;
}

export function setupRoleRecords(doc = document, request = fetch) {
    const node = id => doc.getElementById(id);
    const dialog = node('ktRoleRecords');
    const matchButton = node('ktRoleRecordsMatch');
    const practiceButton = node('ktRoleRecordsPractice');
    const status = node('ktRoleRecordsStatus');
    const table = node('ktRoleRecordsTable');
    const list = node('ktRoleRecordsList');
    const summary = node('ktRoleRecordsSummary');
    const login = node('ktRoleRecordsLogin');
    let active = null;

    function render(counts) {
        const checked = cleanCounts(counts);
        let total = 0;
        list.replaceChildren(...[...recordRows,...hiddenRows.filter(({key})=>checked[key]>0)].map(({key,label,en,detail=roleRecordDetails[key]}) => {
            const row = doc.createElement('tr');
            row.dataset.roleId = key;
            const name = doc.createElement('th');
            const count = doc.createElement('td');
            name.scope = 'row';
            const english = activeTableLanguage()==='en';
            const disclosure = doc.createElement('details');
            disclosure.className = 'kt-role-record-detail';
            const title = doc.createElement('summary');
            title.textContent = english ? en : label;
            const explanation = doc.createElement('p');
            explanation.textContent = detail[english ? 1 : 0];
            disclosure.append(title, explanation);
            name.append(disclosure);
            const value = checked[key] ?? 0;
            total += value;
            count.textContent = FORMAT.format(value) + tr('回');
            if (!value) row.className = 'is-unplayed';
            row.append(name, count);
            return row;
        }));
        summary.textContent = tr('合計 ') + FORMAT.format(total) + tr('回');
        table.hidden = false;
    }

    async function show(mode) {
        active?.abort();
        active = null;
        matchButton.setAttribute('aria-pressed', String(mode === 'match'));
        practiceButton.setAttribute('aria-pressed', String(mode === 'practice'));
        login.hidden = true;
        table.hidden = true;
        summary.textContent = '';
        if (mode === 'practice') {
            status.textContent = tr('このブラウザでの練習だけを集計します。');
            render(readPracticeRecords());
            return;
        }
        status.textContent = tr('対戦の記録を読み込み中…');
        const controller = new AbortController();
        active = controller;
        const {signal} = controller;
        try {
            const response = await request('/api/role-records', { cache: 'no-store', signal });
            if (signal.aborted) return;
            if (response.status === 401 && !doc.documentElement.dataset.ktGuestMode) {
                status.textContent = tr('ログインすると、オンライン対戦とCPUレート戦の記録が見られます。');
                login.hidden = false;
                return;
            }
            if (!response.ok) throw new Error('Failed to load role records');
            const {counts} = await response.json();
            if (signal.aborted) return;
            if (!counts || typeof counts !== 'object' || Array.isArray(counts)) throw new Error('Invalid role records');
            status.textContent = tr('オンライン対戦とCPUレート戦で成立した自分の役の記録です。');
            render(counts);
        } catch {
            if (!signal.aborted) status.textContent = tr('記録を読み込めませんでした。「対戦」を押して再読み込みできます。');
        }
    }

    node('ktRoleRecordsOpen').addEventListener('click', () => {
        dialog.showModal();
        void show('match');
    });
    dialog.addEventListener('close', () => { active?.abort(); active = null; });
    matchButton.addEventListener('click', () => { void show('match'); });
    practiceButton.addEventListener('click', () => { void show('practice'); });
}
