import {CHRISTMAS_BEGIN, CHRISTMAS_END} from './christmasPrizes.js?v=christmas-window-2026';

const entrance = document.querySelector('#ktSetup [data-tavern-mode="rated"]');
const dayMs = 86_400_000, japanOffset = 9*3_600_000;
let playedDay, boundaryTimer;

export function setSantaPlayedDay(day) {
    playedDay = day;
    syncHat();
}

function syncHat() {
    clearTimeout(boundaryTimer);
    const now = Date.now();
    const today = new Date(now+japanOffset).toISOString().slice(0,10);
    entrance?.toggleAttribute('data-santa-hat', now >= CHRISTMAS_BEGIN && now < CHRISTMAS_END && playedDay !== today);
    if (entrance && now < CHRISTMAS_END) {
        const nextDay = (Math.floor((now+japanOffset)/dayMs)+1)*dayMs-japanOffset;
        const boundary = now < CHRISTMAS_BEGIN ? CHRISTMAS_BEGIN : Math.min(nextDay,CHRISTMAS_END);
        boundaryTimer = setTimeout(syncHat, Math.min(boundary - now, 2_147_483_647));
    }
}
syncHat();
window.addEventListener('pageshow', syncHat);
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncHat(); });
