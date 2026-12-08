import { translateTable as tr, translateTableTemplate as trf } from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
// The tavern menu: each choice is its own page in the browser history (#online, #cpu, #practice, #settings),
// so the browser's back button, the on-screen back button and a reload all agree on where you are.
const ROUTES = { online: 'online', cpu: 'rated', practice: 'practice', settings: 'settings' };
const HASH = Object.fromEntries(Object.entries(ROUTES).map(([hash, mode]) => [mode, hash]));
const TITLES = { online: 'オンライン対戦', rated: 'CPU対戦', practice: '練習' };

export function installTavernMenu(settings, onPageChange = () => {}) {
    const root = document.getElementById('ktSetup');
    const tabs = [...root.querySelectorAll('[data-tavern-mode]')];
    const back = root.querySelector('[data-tavern-back]');
    const seats = document.getElementById('ktTavernSeats');
    const cpu = document.getElementById('ktTavernCpu');
    const online = document.getElementById('ktTavernOnline');
    const room = document.getElementById('ktLobby');
    const caption = document.getElementById('ktCpuMode');
    const title = document.getElementById('ktPageTitle');
    const settingsButton = document.getElementById('ktTavernSettings');
    const practice = [...root.querySelectorAll('[data-tavern-practice]')];
    const rated = [...root.querySelectorAll('[data-tavern-rated]')];
    let current = '';

    const routeOf = () => {
        const route = location.hash.slice(1);
        return Object.hasOwn(ROUTES, route) ? ROUTES[route] : '';
    };

    // `focus`: true moves focus into the new page; a mode name returns focus to that menu button.
    function show(mode, focus = false) {
        // Settings is a dialog over the menu, so the page under it is the menu itself.
        const page = mode === 'settings' ? '' : mode;
        const previousPage = root.dataset.nvMode;
        if (mode === 'settings') {
            if (!settings.open) settings.showModal();
        } else if (settings.open && current === 'settings') settings.close();
        current = mode;
        root.dataset.nvMode = page;
        root.classList.toggle('nv-on-page', !!page);
        const isCpu = page === 'rated' || page === 'practice';
        online.hidden = page !== 'online';
        cpu.hidden = !isCpu;
        back.hidden = !page;
        seats.hidden = !page || (page === 'online' && !room.hidden);
        caption.textContent = page === 'practice' ? tr('練習') : tr('CPU対戦');
        title.textContent = page==='online' ? (document.documentElement.lang==='en'?'Harbor Tavern':'港の酒場') : tr(TITLES[page]) || '';
        practice.forEach(node => { node.hidden = page !== 'practice'; });
        rated.forEach(node => { node.hidden = page !== 'rated'; });
        tabs.forEach(tab => tab.setAttribute('aria-expanded', String(tab.dataset.tavernMode === page)));
        if (focus && page) (isCpu ? caption : document.getElementById('ktOnlineMode')).focus({ preventScroll: true });
        if (!page && typeof focus === 'string') {
            (focus === 'settings' ? settingsButton : tabs.find(tab => tab.dataset.tavernMode === focus))?.focus({ preventScroll: true });
        }
        // A new menu page starts at its top; never move the page while a game is on screen.
        if (document.getElementById('ktTable').hidden) {
            window.scrollTo(0, 0);
            if (previousPage !== undefined && previousPage !== page) onPageChange();
        }
    }

    // A new page: one history entry, so the browser's back returns to the menu.
    function go(mode) {
        if (mode === current) return;
        const url = new URL(location.href);
        url.hash = HASH[mode] || '';
        history.pushState({ nvMenu: mode, nvFrom: current }, '', url);
        show(mode, true);
    }

    // The on-screen back button does what the browser's back does, unless this page was opened directly.
    function leave() {
        const from = current;
        if (history.state && 'nvMenu' in history.state) history.back();
        else {
            history.replaceState(null, '', location.pathname + location.search);
            show('', from);
        }
    }

    tabs.forEach(tab => tab.addEventListener('click', () => go(tab.dataset.tavernMode)));
    back.addEventListener('click', leave);
    root.querySelector('#nvRoomBack').addEventListener('click', () => root.querySelector('#ktRoomLeave').click());
    settingsButton.addEventListener('click', () => go('settings'));
    // Escape or the settings page's own back button close the dialog: treat that as going back.
    settings.addEventListener('close', () => { if (current === 'settings') leave(); });
    window.addEventListener('popstate', () => {
        const from = current;
        show(room.hidden ? routeOf() : 'online', from);
    });

    // Joining or leaving a room switches the online page between the entry form and the waiting room.
    new MutationObserver(() => { if (!room.hidden || current === 'online') show('online'); })
        .observe(room, { attributes: true, attributeFilter: ['hidden'] });

    const params = new URLSearchParams(location.search);
    // A reload never reopens the settings dialog by itself: it starts on the menu.
    if (routeOf() === 'settings') history.replaceState(null, '', location.pathname + location.search);
    show(params.has('room') || !room.hidden ? 'online' : params.get('mode') === 'cpu' ? 'rated' : routeOf());

    return function showCpuLobbyAfterMatch() {
        const url = new URL(location.href);
        url.hash = HASH.rated;
        // Preserve ordinary CPU menu history, but not state inherited from an online route.
        const state = history.state?.nvMenu === 'rated' ? history.state : null;
        history.replaceState(state, '', url);
        show('rated', true);
    };
}
