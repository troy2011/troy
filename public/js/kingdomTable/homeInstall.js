import {guideFirefly} from './guideFirefly.js?v=2';
const button = document.querySelector('#ktHomeInstall');
const dialog = document.querySelector('#ktHomeInstallHelp');
const title = document.querySelector('#ktHomeInstallTitle');
const steps = document.querySelector('#ktHomeInstallSteps');
const routeSteps = document.querySelector('#ktHomeInstallRouteSteps');
const firefly = button.querySelector('.kt-home-install-firefly');
const fallback = document.querySelector('#ktHomeInstallFallback');
const linkWrap = document.querySelector('#ktHomeInstallLinkWrap');
const link = document.querySelector('#ktHomeInstallLink');
const copy = document.querySelector('#ktHomeInstallCopy');
const status = document.querySelector('#ktHomeInstallStatus');
const close = dialog.querySelector('button[type="submit"]');
const display = matchMedia('(display-mode: standalone)');
const ipad = /iPad/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ios = ipad || /iPhone|iPod/i.test(navigator.userAgent);
const android = /Android/i.test(navigator.userAgent);
const instagram = /Instagram/i.test(navigator.userAgent);
const iosChrome = ios && /CriOS\//i.test(navigator.userAgent);
const androidChrome = android && /Chrome\//i.test(navigator.userAgent) && !/SamsungBrowser|EdgA|OPR|Firefox|; wv\)/i.test(navigator.userAgent);
const gameUrl = () => {
    const url = new URL('/tarot-kingdom-table.html', location.origin);
    if (document.documentElement.lang === 'en') url.searchParams.set('lang','en');
    return url.href;
};
let nativePrompt = null;
let installed = false;
let prompting = false;
let installOfferSeen = false;
let installOffer = null;
let homeOfferTimer = 0;
const installOfferKey = 'tarot-kingdom-table:home-install-invite-v1';
const homeOfferHost = document.querySelector('#ktHomeInstallInviteHost');
const setup = document.querySelector('#ktSetup');
const lobby = document.querySelector('#ktLobby');
const offerSupported = () => Boolean(ios || android || instagram || nativePrompt);
const isInstalled = () => installed || display.matches || navigator.standalone === true;
// One small welcome cue per route in this tab. No tracking parameters or forced handoff;
// Instagram and the destination browser keep independent storage. Never touch a room link.
let showArrival = false;
function cueFirstArrival() {
    const query=new URLSearchParams(location.search);
    if (button.hidden || !(instagram || ios || android) || location.hash ||
        ['room','first-sail','tutorial'].some(key=>query.has(key)) || !button.getClientRects().length) return;
    const key = 'tarot-kingdom-table:guide:' + (instagram ? 'external-browser' : 'home-add');
    try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key,'1');
    } catch { /* Without session storage, show at most once in this document. */ }
    showArrival = true;
    firefly.hidden = false;
    guideFirefly(firefly,{side:true,delay:420});
}

const wording = {
    ja: {
        label: 'ホーム画面に追加', caption: 'ホーム追加', close: '閉じる', copy: 'URLをコピー', url: 'ゲームのURL',
        openLabel: '外部ブラウザで開く', openCaption: 'ブラウザ\nで開く',
        instagram: 'ホーム画面に追加するなら、まずInstagramの外で開きます。このまま練習してもOKです。',
        route: ['この案内を閉じ、Instagramのブラウザ画面上部の「…」または「︙」をタップ。','「外部ブラウザーで開く」か「ブラウザーで開く」を選ぶ。「Safariで開く」「Chromeで開く」などが出ていれば、その項目を選ぶ。'],
        fallback: 'メニューに見つからないときは、下のボタンでURLをコピーして、{browser}のアドレス欄に貼り付けてください。',
        opened: 'ブラウザで開けたら、左上の「ホーム追加」から進めます。',
        ios: 'Safariの「共有」（四角から上向きの矢印）をタップ。見当たらなければページメニューの中の「共有」を開きます。下へスクロールして「ホーム画面に追加」をタップ。「Webアプリとして開く」または「ウェブアプリとして開く」が表示されたらオンにし、最後に「追加」をタップ。',
        ipadSafari: 'Safariのメニューから追加できます。',
        ipadSteps: [
            ['「共有」', 'Safari上部の四角に上向き矢印のボタンをタップ。'],
            ['「ホーム画面に追加」', '見当たらなければ「表示を増やす」をタップ。共有メニューの下の方も確認してください。'],
            ['「追加」', '「ウェブアプリとして開く」が表示されたらオンにしてからタップ。'],
        ],
        ipadDone: '次からは、ホーム画面にできたアイコンで開けます。',
        offerBenefit: '次はホーム画面のアイコンからすぐ遊べる。',
        offerLater: 'あとで',
        iosChrome: 'Chromeのアドレス欄の右にある「共有」をタップ。下へスクロールして「ホーム画面に追加」を選び、最後に「追加」をタップ。',
        iosOther: 'ブラウザの共有メニューに「ホーム画面に追加」があれば選びます。見つからなければSafariでこのゲームを開き、「共有」をタップ。',
        androidOther: 'ブラウザのメニューで「ホーム画面に追加」または「インストール」を探します。見つからなければ、Chromeでこのゲームを開いてください。',
        android: 'Chromeのアドレス欄の右にある「︙」をタップ。「インストールしてショートカットを作成」（または「ホーム画面に追加」）を選び、次の画面で「インストール」か「ショートカットを作成」をタップ。「アプリをインストール」が直接出たら、それを選びます。',
        other: 'スマホのブラウザからホーム画面に追加できます。この端末では、ブラウザのメニューからブックマークに登録できます。',
        copied: 'URLをコピーしました。{browser}を開いて、アドレス欄に貼り付けてください。', select: 'URLを長押ししてコピーしてください。',
    },
    en: {
        label: 'Add to Home Screen', caption: 'ADD HOME', close: 'Close', copy: 'Copy link', url: 'Game URL',
        openLabel: 'Open in external browser', openCaption: 'OPEN IN\nBROWSER',
        instagram: 'To add this game to your home screen, open it outside Instagram. You can also stay here and play practice.',
        route: ['Close this guide and tap the three-dot menu at the top of the Instagram browser.', 'Choose “Open in external browser” or “Open in browser.” If you see “Open in Safari” or “Open in Chrome,” choose that instead.'],
        fallback: 'If the option is missing, copy the link below and paste it into the address bar in {browser}.',
        opened: 'Once the game is open in your browser, tap Add to Home Screen at the top left.',
        ios: 'In Safari, tap “Share” (the square with an up arrow). If it is not visible, open the Page Menu and tap “Share.” Scroll down to “Add to Home Screen.” Turn on “Open as Web App” if shown, then tap “Add.”',
        ipadSafari: 'Add the game from the Safari menu.',
        ipadSteps: [
            ['Share', 'Tap the square with an up arrow at the top of Safari.'],
            ['Add to Home Screen', 'If it is missing, tap “View More”. You may also need to scroll down in the share menu.'],
            ['Add', 'First, turn on “Open as Web App” if shown.'],
        ],
        ipadDone: 'Next time, open the game from its icon on your Home Screen.',
        offerBenefit: 'Next time, launch the game right from your Home Screen.',
        offerLater: 'Later',
        iosChrome: 'In Chrome, tap “Share” to the right of the address bar. Scroll down, tap “Add to Home Screen,” then tap “Add.”',
        iosOther: 'Look for Add to Home Screen in the browser’s share menu. If you don’t see it, open the game in Safari and tap Share.',
        androidOther: 'Look for Add to Home screen or Install in your browser’s menu. If neither is available, open the game in Chrome.',
        android: 'In Chrome, tap the three dots to the right of the address bar. Tap “Install and create shortcut” (or “Add to Home screen”), then “Install” or “Create shortcut.” If “Install app” appears directly in the menu, tap it.',
        other: 'On a phone, you can add the game to your home screen. On this device, you can bookmark it from your browser menu.',
        copied: 'Link copied. Open {browser} and paste it into the address bar.', select: 'Select and copy the URL.',
    },
};
const browserHelp = instagram ? 'instagram' : iosChrome ? 'iosChrome'
    : ios ? (/Version\/.*Safari/i.test(navigator.userAgent) ? (ipad ? 'ipadSafari' : 'ios') : 'iosOther')
    : android ? (androidChrome ? 'android' : 'androidOther') : 'other';
const words = () => wording[document.documentElement.lang === 'en' ? 'en' : 'ja'];
const forDevice = (text) => text.replace('{browser}', android ? 'Chrome' : document.documentElement.lang === 'en' ? 'Safari or Chrome' : 'SafariやChrome');
const refresh = () => {
    button.dataset.route = instagram ? 'browser' : (ios || android || nativePrompt) ? 'install' : 'standard';
    button.setAttribute('aria-label', instagram ? words().openLabel : words().label);
    button.querySelector('.kt-home-install-caption').textContent = instagram ? words().openCaption : words().caption;
    firefly.hidden = !showArrival;
    button.hidden = isInstalled();
    if (button.hidden) hideInstallOffer();
    if (button.hidden && dialog.open) dialog.close();
};

function showHelp() {
    const current = words();
    title.textContent = instagram ? current.openLabel : current.label;
    close.textContent = current.close;
    copy.textContent = current.copy;
    linkWrap.querySelector('span').textContent = current.url;
    link.value = gameUrl();
    steps.textContent = current[browserHelp];
    const ipadSafari = browserHelp === 'ipadSafari';
    const instructions = instagram ? current.route : ipadSafari ? current.ipadSteps : [];
    routeSteps.replaceChildren(...instructions.map(line => {
        const item = document.createElement('li');
        if (Array.isArray(line)) {
            const label = document.createElement('strong');
            label.textContent = line[0];
            item.append(label, ' ', line[1]);
        } else item.textContent = line;
        return item;
    }));
    routeSteps.hidden = !instructions.length;
    const after = document.querySelector('#ktHomeInstallAfter');
    after.hidden = !(instagram || ipadSafari);
    after.textContent = instagram ? current.opened : ipadSafari ? current.ipadDone : '';
    fallback.textContent = forDevice(current.fallback);
    fallback.hidden = linkWrap.hidden = copy.hidden = !instagram;
    status.hidden = true;
    if (!dialog.open) {
        dialog.showModal();
        dialog.scrollTop = 0;
    }
}

window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (instagram || ios) return;
    nativePrompt = event;
    refresh();
    if (homeOfferHost) scheduleHomeOffer();
});
window.addEventListener('appinstalled', () => {
    markInstallOfferSeen();
    installed = true;
    nativePrompt = null;
    if (dialog.open) dialog.close();
    refresh();
});
display.addEventListener('change', refresh);
new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

async function startInstall() {
    if (prompting) return;
    if (offerSupported()) markInstallOfferSeen();
    showArrival = false;
    firefly.hidden = true;
    const event = nativePrompt;
    if (!event || instagram || ios) return showHelp();
    nativePrompt = null;
    prompting = true;
    try {
        await event.prompt();
    } catch {
        if (!installed) showHelp();
    } finally {
        prompting = false;
    }
}
button.addEventListener('click', startInstall);

function hideInstallOffer(restoreFocus = false) {
    if (!installOffer?.isConnected) return;
    const host = installOffer.parentElement;
    const target = host === homeOfferHost ? button : host.querySelector('.kt-button-main');
    const hadFocus = installOffer.contains(document.activeElement);
    installOffer.remove();
    installOffer = null;
    if (restoreFocus && hadFocus) target?.focus({ preventScroll: true });
}

function hasSeenInstallOffer() {
    try { return installOfferSeen || localStorage.getItem(installOfferKey) === '1'; }
    catch { return installOfferSeen; }
}

function markInstallOfferSeen() {
    installOfferSeen = true;
    clearTimeout(homeOfferTimer);
    homeOfferTimer = 0;
    try { localStorage.setItem(installOfferKey,'1'); } catch { /* Once for this page when storage is unavailable. */ }
}

function canOfferInstall() {
    return offerSupported() && !isInstalled() && !hasSeenInstallOffer() && !dialog.open;
}

function showInstallOffer(host) {
    if (!host || document.hidden || !canOfferInstall()) return;
    const current = words();
    const prompt = document.createElement('section');
    prompt.className = 'kt-home-install-invite';
    prompt.setAttribute('aria-labelledby', 'ktHomeInstallInviteNote');
    const note = document.createElement('p');
    note.id = 'ktHomeInstallInviteNote';
    note.textContent = current.offerBenefit;
    const action = document.createElement('button');
    const later = document.createElement('button');
    action.type = later.type = 'button';
    action.className = 'kt-home-install-accept';
    action.textContent = instagram ? current.openLabel : current.label;
    later.textContent = current.offerLater;
    action.addEventListener('click', startInstall);
    later.addEventListener('click', () => hideInstallOffer(true));
    prompt.append(note, action, later);
    host.append(prompt);
    installOffer = prompt;
    markInstallOfferSeen();
}

function offerResultInstall(event) {
    const actions = event.target;
    if (actions?.id !== 'ktDialogActions' || !canOfferInstall()) return;
    if (document.hidden) {
        const resultButton = actions.firstElementChild;
        document.addEventListener('visibilitychange', () => {
            if (resultButton?.isConnected && !actions.closest('#ktDialog')?.hidden) offerResultInstall(event);
        }, {once:true});
        return;
    }
    showInstallOffer(actions);
}
document.addEventListener('kt-install-offer-eligible', offerResultInstall);

function onHomeScreen() {
    return !setup.hidden && !setup.dataset.nvMode && lobby.hidden && !location.hash &&
        !['room','mode','first-sail','tutorial','rating-preview'].some(key => new URLSearchParams(location.search).has(key));
}
function homeCanShowOffer() {
    return !document.hidden && onHomeScreen() && !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]:not([hidden])');
}
function scheduleHomeOffer() {
    if (installOffer?.parentElement === homeOfferHost && !onHomeScreen()) hideInstallOffer();
    if (!homeCanShowOffer() || !canOfferInstall()) {
        clearTimeout(homeOfferTimer);
        homeOfferTimer = 0;
        return;
    }
    if (homeOfferTimer) return;
    homeOfferTimer = setTimeout(() => {
        homeOfferTimer = 0;
        if (homeCanShowOffer()) showInstallOffer(homeOfferHost);
    }, 8000);
}
if (homeOfferHost && setup && lobby) {
    const watcher = new MutationObserver(scheduleHomeOffer);
    watcher.observe(setup, {attributes:true,attributeFilter:['hidden','data-nv-mode']});
    for (const overlay of document.querySelectorAll('dialog, [role="dialog"][aria-modal="true"], #ktLobby'))
        watcher.observe(overlay, {attributes:true,attributeFilter:['open','hidden']});
    for (const name of ['popstate','hashchange','pageshow']) window.addEventListener(name,scheduleHomeOffer);
    document.addEventListener('visibilitychange',scheduleHomeOffer);
    scheduleHomeOffer();
}

copy.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(link.value);
        status.textContent = forDevice(words().copied);
    } catch {
        link.focus();
        link.select();
        status.textContent = words().select;
    }
    status.hidden = false;
});
refresh();
cueFirstArrival();
