import {troyFlag} from './privateFlags.js?v=1';
import { translateTable as tr, activeTableLanguage } from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import { getAvatar, avatarImage } from './avatarArt.js?v=whole-hand-grips-v2';
import {shipStock} from './roleShip.js?v=role-ship-v14-human-crew-almendra-top-title-v1-hull-range-v4-muzzles-v1-nameless-v1-canvas-v5-fleet-fresh-v2-ranger-weathered-v1-one-line-title-v1-ranger-flush-gap-v2-mast-flag-v1-ocean-fullwidth-v1-role-voyages-v2-hull-clearance-v1-ship-pass-gate-v1-fleet-foley-v1-final-dock-v1-christening-grog-v1-pirate-code-v1-clear-salvo-v1-mighty-clear-v1-role-names-v1-bundle-v160-play-v1-christmas-prizes-v1-santa-painted-art-v1';
import {collectibleFlags} from './roleFlags.js?v=3-christening-grog-v1-kraken-v1-pirate-code-v1-secret-flags-v1-davy-locker-v1-weigh-anchor-v1-pirate-flags-v2-against-tide-v1-crimson-reward-v1-secret-crimson-v1-christmas-prizes-v1-santa-secret-flag-v1-santa-painted-art-v1';

const get = id => document.getElementById('ktRatingLeaderboard' + id);
const dialog = get(''), open = get('Open'), list = get('List');
const status = get('Status'), login = get('Login'), retry = get('Retry');
const profile = document.getElementById('ktRatingProfile');
const profileNode = id => document.getElementById('ktRatingProfile' + id);
const L = (ja,en) => activeTableLanguage() === 'en' ? en : ja;
const number = value => Number.isSafeInteger(value) ? value.toLocaleString(activeTableLanguage()) : '—';
let pending, profileTrigger;
function field(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = value;
    return node;
}
const ships = new Map(shipStock().map(ship => [ship.id, ship]));
const publicFlags = new Map(collectibleFlags.map(flag => [flag.id, flag]));
const rankingTroyFlag = {...troyFlag,image:troyFlag.image+'?leaderboard=1'};
function gearItem(label, item, kind) {
    const card = field('figure','kt-rating-profile-slot','');
    const title = field('span','kt-rating-profile-gear-label',label);
    const caption = document.createElement('figcaption');
    const name = field('span', item ? 'kt-rating-profile-gear-name' : 'kt-rating-profile-gear-empty',
        item ? L(item.ja,item.en) : L('未装備','Not equipped'));
    caption.append(title,name);
    if (item) {
        const img = document.createElement('img');
        img.className = 'kt-rating-profile-gear-art kt-rating-profile-gear-' + kind;
        img.alt = ''; img.src = item.image;
        card.append(img);
    }
    card.append(caption);
    return card;
}
function showProfile(entry, trigger) {
    if (profile.open) return;
    const {name, avatarId, rank, currentRating, peakRating, games} = entry;
    profileNode('Title').textContent = L('プレイヤー詳細','Player profile');
    const back = profileNode('Back');
    back.textContent = L('ランキングに戻る','Back to rankings');
    profileNode('Name').textContent = name;
    const art = profileNode('Avatar'), avatar = getAvatar(avatarId);
    art.replaceChildren();
    if (avatar) art.append(avatarImage(avatar.icon,'kt-rating-profile-icon',''));
    else { const monogram = field('span','',Array.from(String(name).trim())[0] || '·'); monogram.setAttribute('aria-hidden','true'); art.append(monogram); }
    profileNode('Gear').replaceChildren(
        gearItem(L('船','Ship'),ships.get(entry.shipId),'ship'),
        gearItem(L('海賊旗','Pirate flag'),entry.publicTroyFlag === true ? rankingTroyFlag : publicFlags.get(entry.flagId),'flag')
    );
    const stats = profileNode('Stats');
    stats.replaceChildren();
    for (const [label, value] of [[L('ランキング順位','Rank'),rank],[L('現在のレート','Current rating'),currentRating],
        [L('最高レート','Peak rating'),peakRating],[L('レート戦の対戦数','Rated matches'),games]]) {
        const item = document.createElement('div');
        item.append(field('dt','',label),field('dd','',number(value)));
        stats.append(item);
    }
    profileTrigger = trigger;
    profile.showModal();
    back.focus({preventScroll:true});
}
profile.addEventListener('close', () => {
    if (!profile.open && dialog.open && profileTrigger?.isConnected) profileTrigger.focus({preventScroll:true});
    if (!profile.open) profileTrigger = null;
});
async function load() {
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    status.textContent = tr('ランキングを読み込み中…');
    list.hidden = login.hidden = retry.hidden = true;
    list.tBodies[0].replaceChildren();
    try {
        const response = await fetch('/api/rating-leaderboard', { cache: 'no-store', signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401 && !document.documentElement.dataset.ktGuestMode) {
            status.textContent = tr('ランキングを見るにはログインしてください。');
            login.hidden = false;
            return;
        }
        if (!response.ok) throw new Error('unavailable');
        const { entries } = await response.json();
        if (controller.signal.aborted) return;
        if (!Array.isArray(entries)) throw new Error('invalid response');
        for (const entry of entries) {
            const {rank, name, avatarId, peakRating} = entry;
            const row = document.createElement('tr');
            const position = field('td', 'kt-rating-board-rank', rank + tr('位'));
            const player = field('th', 'kt-rating-board-player', '');
            player.scope = 'row';
            const button = field('button','kt-rating-board-details','');
            button.type = 'button';
            button.setAttribute('aria-haspopup','dialog');
            button.setAttribute('aria-controls',profile.id);
            button.setAttribute('aria-label',L(name+'の詳細を見る','View profile: '+name));
            const avatar = getAvatar(avatarId);
            if (avatar) button.append(avatarImage(avatar.icon, 'kt-rating-board-avatar', '', true));
            button.append(field('span', 'kt-rating-board-name', name));
            const details = field('span','kt-rating-board-action-label',L('詳細','Details'));
            details.setAttribute('aria-hidden','true');
            button.append(details);
            player.append(button);
            row.append(position, player, field('td', 'kt-rating-board-value', number(peakRating)));
            // The real button is the sole keyboard tab stop; the whole row is also tappable.
            row.addEventListener('click', () => showProfile(entry,button));
            list.tBodies[0].append(row);
        }
        status.textContent = entries.length ? '' : tr('まだレート戦の記録がありません。');
        list.hidden = entries.length === 0;
    } catch {
        if (controller.signal.aborted) return;
        status.textContent = tr('ランキングを表示できません。接続を確認して再試行してください。');
        retry.hidden = false;
    }
}
open.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
    void load();
});
retry.addEventListener('click', () => void load());
dialog.addEventListener('close', () => {
    if (dialog.open) return;
    pending?.abort();
    open.focus();
});