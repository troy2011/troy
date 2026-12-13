import { translateTable as tr, translateTableTemplate as trf, activeTableLanguage } from './tableLocale.js?v=english-audit-v1';
import {avatars, getAvatar, avatarImage} from './avatarArt.js?v=whole-hand-grips-v2';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
};
const gold = amount => new Intl.NumberFormat('ja-JP').format(amount) + tr(' 枚');
let profile = null, state = null, loading = false, busy = false, selected = null, confirm = null, generation = 0;
let requestVersion = 0;
let autoOpened = false, autoChoose = true;
const dialog = $('ktAvatarShop');
const trigger = $('ktAvatarShopOpen');
const panel = $('ktAvatarShopPanel');
const close = $('ktAvatarShopClose');
const message = text => { $('ktAvatarShopStatus').textContent = text; };

const homeBalance = $('ktHomeShopBalance');
let walletRead = 0, walletSuspended = false;

export function clearHomeShopBalance() {
    if (homeBalance) {
        homeBalance.hidden = true;
        homeBalance.textContent = '';
    }
    return ++walletRead;
}

export function refreshHomeShopBalance() {
    const setup = $('ktSetup');
    if (homeBalance && !setup.hidden && !setup.dataset.nvMode && !walletSuspended && !document.hidden)
        void request().catch(() => {}); // The pending or unavailable balance stays hidden.
}

function suspendWallet() {
    walletSuspended = true;
    clearHomeShopBalance();
}
function resumeWallet() {
    if (!walletSuspended || document.hidden) return;
    walletSuspended = false;
    refreshHomeShopBalance();
}
window.addEventListener('pagehide', suspendWallet);
window.addEventListener('pageshow', resumeWallet);
window.addEventListener('blur', suspendWallet);
window.addEventListener('focus', resumeWallet);
document.addEventListener('visibilitychange', () => document.hidden ? suspendWallet() : resumeWallet());

function activate(text, fn, prominent = false) {
    const button = el('button', prominent ? 'kt-avatar-shop-primary' : 'kt-avatar-shop-action', text);
    button.type = 'button';
    button.disabled = busy || loading;
    button.addEventListener('click', fn);
    return button;
}
async function request(action, avatarId, expectedPrice) {
    const read = clearHomeShopBalance();
    const response = await fetch('/api/avatar-shop', {credentials:'same-origin', cache:'no-store', method:action ? 'POST' : 'GET',
        ...(action ? {headers:{'Content-Type':'application/json'},body:JSON.stringify({action,avatarId,expectedPrice})} : {})});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (read === walletRead && (response.status === 401 || response.status === 403))
            homeBalance?.removeAttribute('data-wallet-space');
        if (response.status === 401 || response.status === 403) throw new Error((document.documentElement.dataset.ktGuestMode ? (activeTableLanguage() === 'en' ? 'Allow browser storage and try again.' : 'このブラウザで保存を有効にして、もう一度お試しください。') : tr('もう一度ログインしてからお試しください。')));
        if (response.status === 409) throw new Error(tr('所持コインやアバターが更新されました。内容を確認してください。'));
        throw new Error(tr('アバター情報に接続できませんでした。時間をおいてお試しください。'));
    }
    if (!Number.isSafeInteger(data.gold) || data.gold < 0 || !Array.isArray(data.ownedAvatarIds) || !Array.isArray(data.catalog))
        throw new Error(tr('アバター情報を読み込めませんでした。'));
    if (homeBalance && read === walletRead && !walletSuspended && !document.hidden) {
        homeBalance.setAttribute('data-wallet-space','');
        homeBalance.textContent = data.gold.toLocaleString('en-US') + 'P';
        homeBalance.setAttribute('aria-label',activeTableLanguage() === 'ja' ? '所持アバターポイント' : 'Avatar points');
        homeBalance.hidden = false;
    } else if (action && read !== walletRead) refreshHomeShopBalance();
    return data;
}
function renderTrigger() {
    trigger.hidden = trigger.hasAttribute('aria-hidden') || !profile;
    const login=$("ktAvatarShopLogin");
    if(login)login.hidden=login.hasAttribute('aria-hidden')||!!profile;
    if (!profile) return;
    const avatar = getAvatar(state?.equippedAvatarId ?? profile.avatarId);
    const title = activeTableLanguage()==='ja'?'仲間を見る':'Browse crew';
    trigger.replaceChildren(
        avatar ? avatarImage(avatar.icon,'kt-avatar-shop-icon') : el('span','kt-avatar-shop-token','◈'),
        el('strong','',title),
        ...(state ? [el('span','kt-avatar-shop-wallet',gold(state.gold))] : [])
    );
}
async function refresh() {
    if (!profile || busy) return;
    const stamp = generation, version = ++requestVersion;
    loading = true;
    render();
    try {
        const next = await request();
        if (stamp !== generation || version !== requestVersion) return;
        state = next;
        renderTrigger();
        if (autoChoose && !autoOpened && profile.avatarId === null && next.equippedAvatarId === null && next.starterClaimed === false) {
            autoOpened = true;
            openShop();
        }
    } catch (error) {
        if (stamp === generation && version === requestVersion) message(tr(error.message));
    } finally {
        if (stamp === generation && version === requestVersion) { loading = false; render(); }
    }
}
export function setAvatarShopUser(user, options = {}) {
    autoChoose = options.autoChoose !== false;
    if ((profile?.id ?? null) !== (user?.id ?? null) || !user !== !profile) {
        generation++;
        autoOpened = false;
        if (dialog.open) dialog.close();
        state = null; loading = false; busy = false; selected = null; confirm = null;
        message('');
    }
    profile = user;
    homeBalance?.toggleAttribute('data-wallet-space', !!profile);
    if (!profile) clearHomeShopBalance();
    if (!profile && dialog.open) dialog.close();
    renderTrigger();
    if (profile) return refresh();
}
export const activeAvatarId = () => state?.equippedAvatarId ?? profile?.avatarId ?? null;
async function mutate(action, id) {
    if (busy || !profile || !state) return;
    const stamp = generation;
    ++requestVersion;
    busy = true; loading = false; confirm = null;
    message(tr('更新中…')); render();
    try {
        const next = await request(action, id, action === 'buy' ? state.catalog.find(item => item.id === id)?.price : undefined);
        if (stamp !== generation) return;
        state = next;
        renderTrigger();
        message(action === 'starter' ? tr('仲間に加わり、使用するアバターに設定しました。')
            : action === 'buy' ? tr('入手しました。「このアバターを使う」で切り替えられます。') : tr('使用するアバターを変更しました。'));
    } catch (error) {
        if (stamp !== generation) return;
        message(tr(error.message));
        busy = false;
        await refresh();
    } finally {
        if (stamp === generation) {
            busy = false;
            render();
            panel.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
        }
    }
}
function render() {
    if (!dialog.open) return;
    const scroll = panel.querySelector('.kt-avatar-shop-grid')?.scrollTop || 0;
    panel.replaceChildren();
    const starter = state && !state.starterClaimed;
    $('ktAvatarShopTitle').textContent = starter ? tr('アバターを選ぶ') : tr('アバターショップ');
    if (!state) {
        panel.append(el('p','kt-avatar-shop-note',loading ? tr('読み込み中…') : tr('アバター情報を表示できませんでした。')));
        if (!loading) panel.append(activate(tr('もう一度読み込む'),refresh));
        return;
    }
    const meta = el('div','kt-avatar-shop-meta');
    const balance = el('strong','',gold(state.gold));
    balance.id = 'ktAvatarGold';
    meta.append(el('span','',starter ? tr('7人の中から1人。最初の1人は無料です。') : tr('集めたコインで、新しい仲間を迎えられます。')),balance);
    panel.append(meta);
    const prices = new Map(state.catalog.filter(a => Number.isSafeInteger(a.price)&&a.price>0).map(a=>[a.id,a.price]));
    const visible = avatars.filter(a => starter ? a.id <= 6 : prices.has(a.id) || state.ownedAvatarIds.includes(a.id));
    if (!visible.some(a=>a.id===selected)) selected = visible.find(a=>a.id===state.equippedAvatarId)?.id ?? visible[0]?.id ?? null;
    const list = el('div','kt-avatar-shop-grid');
    for (const avatar of visible) {
        const tile = activate('', () => {
            selected = avatar.id; confirm = null; message(''); render();
            panel.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
        });
        tile.classList.add('kt-avatar-shop-tile');
        tile.dataset.avatar = String(avatar.id);
        tile.setAttribute('aria-pressed', String(avatar.id === selected));
        const owned = state.ownedAvatarIds.includes(avatar.id);
        tile.append(avatarImage(avatar.icon,'kt-avatar-shop-icon','',true),el('strong','',tr(avatar.name)),
            el('small','',starter ? tr('無料') : owned ? state.equippedAvatarId===avatar.id ? tr('使用中') : tr('入手済み') : gold(prices.get(avatar.id))));
        list.append(tile);
    }
    panel.append(list);
    list.scrollTop = scroll;
    const avatar = getAvatar(selected);
    if (avatar) {
        const detail = el('section','kt-avatar-shop-detail');
        const info = el('div');
        info.append(el('h3','',tr(avatar.name)));
        const owned = state.ownedAvatarIds.includes(selected);
        const price = prices.get(selected);
        const active = state.equippedAvatarId === selected;
        const action = starter ? 'starter' : owned ? 'equip' : 'buy';
        if (confirm === selected) {
            info.append(el('p','',starter ? tr('無料で選べるのは一度だけです。この仲間で始めますか？') : gold(price)+tr('のコインで、この仲間を入手しますか？')),
                activate(starter ? tr('無料で選ぶ') : tr('入手を確定'),()=>mutate(action,selected),true),
                activate(tr('戻る'),()=>{confirm=null;render();panel.querySelector('[data-action]')?.focus();}));
        } else {
            const primary = activate(starter ? tr('この仲間を選ぶ') : active ? tr('使用中') : owned ? tr('このアバターを使う') : gold(price)+tr('で入手'),()=>{
                if (action === 'equip') return void mutate(action,selected);
                confirm=selected;render();panel.querySelector('.kt-avatar-shop-primary')?.focus();
            },true);
            primary.dataset.action = action;
            primary.disabled ||= !!(!starter && (active || !owned && state.gold < price));
            info.append(primary);
            if (!starter && !owned && state.gold < price) info.append(el('small','',tr('あと ')+gold(price-state.gold)+tr('必要です')));
        }
        detail.append(avatarImage(avatar.portrait,'kt-avatar-shop-portrait','',true),info);
        panel.append(detail);
    }
    panel.append(el('p','kt-avatar-shop-note',activeTableLanguage()==='ja'
        ? 'レート戦・オンライン対戦を最後まで遊ぶと、終了時の持ちコイン100枚につきアバターポイント1ポイントを獲得します。練習・途中退出では増えません。ポイントはこのサイトのアバターと船に使えます。課金・譲渡はできません。'
        : 'Earn one avatar point per 100 chips you have at the end of a completed rated CPU or online match. Practice and early exits do not earn points. Spend them on avatars and ships on this site. They cannot be purchased or transferred.'));
}
function openShop() {
    if (!profile || dialog.open) return false;
    if (profile.avatarId === null) autoOpened = true;
    confirm=null;message('');
    dialog.showModal(); render(); close.focus({preventScroll:true});
    return true;
}
globalThis.addEventListener('kt-cosmetic-wallet-updated',()=>{ if(profile)void refresh(); });
trigger.addEventListener('click',()=>{ if (openShop()) void refresh(); });
export async function waitForInitialAvatarChooser(profileRead) {
    await profileRead;
    if (autoOpened && dialog.open) await new Promise(resolve => dialog.addEventListener('close',resolve,{once:true}));
}
close.addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{if(!trigger.hidden)trigger.focus({preventScroll:true});});
