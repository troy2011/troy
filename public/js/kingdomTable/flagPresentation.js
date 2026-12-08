import {appendWinnerPortrait} from './winnerPortrait.js?v=2';
import {shipSizeFactor} from './shipScale.js?v=5-christmas-prizes-v1';
import {roleFlags,collectibleFlags,secretRoleFlags} from './roleFlags.js?v=3-christening-grog-v1-kraken-v1-pirate-code-v1-secret-flags-v1-davy-locker-v1-weigh-anchor-v1-pirate-flags-v2-against-tide-v1-crimson-reward-v1-secret-crimson-v1-christmas-prizes-v1-santa-secret-flag-v1-santa-painted-art-v1';
import {troyFlag} from './privateFlags.js?v=1';
const lookup = new Map(collectibleFlags.map(flag => [flag.id,flag]));
const practiceLookup = new Map([...roleFlags,...secretRoleFlags].map(flag => [flag.id,flag]));
const localKey = 'tarot-kingdom-table:practice-equipped-flag:v1';
export const findFlag = (id,roomCode) => id===troyFlag.id
    ? (roomCode ? {...troyFlag,image:troyFlag.image+'?room='+encodeURIComponent(roomCode)} : troyFlag)
    : lookup.get(id) ?? null;
export function practiceFlag() {
    try { return practiceLookup.get(localStorage.getItem(localKey)) ?? null; } catch { return null; }
}
export function savePracticeFlag(id) {
    if(id!==null&&!practiceLookup.has(id))return false;
    try { if(id===null) localStorage.removeItem(localKey); else localStorage.setItem(localKey,id); return true; } catch { return false; }
}
export function crossedFlags(before, after, practice = {}) {
    return [...roleFlags,...secretRoleFlags].filter(({id,goal}) => (before[id]??0)+(practice[id]??0)<goal && (after[id]??0)+(practice[id]??0)>=goal);
}
function node(tag, cls, content) {
    const n=document.createElement(tag); n.className=cls;
    if(content!==undefined)n.textContent=content;
    return n;
}
function flagArt(flag) {
    const img=node('img','kt-flag-banner-art');
    img.src=flag.image; img.alt=''; return img;
}
export function captainBanner({name, portrait, flag, copy}) {
    const section=node('section','kt-captain-banner');
    section.dataset.flag=flag?.id??'';
    section.setAttribute('aria-label',copy('勝者の船長','Winning captain'));
    const upper=node('div','kt-captain-banner-crest');
    if(portrait) { const img=node('img','kt-captain-banner-portrait'); img.src=portrait; img.alt=''; upper.append(img); }
    else { const mark=node('span','kt-captain-banner-placeholder','✧'); mark.setAttribute('aria-hidden','true'); upper.append(mark); }
    const identity=node('div','kt-captain-banner-identity');
    identity.append(node('span','kt-captain-banner-caption','VICTORIOUS CAPTAIN'),node('strong','kt-captain-banner-name',name));
    upper.append(identity); section.append(upper);
    if(flag) section.append(flagArt(flag),node('span','kt-captain-banner-flag-name',copy(flag.ja,flag.en)));
    return section;
}
export function onlineWinnerBanner({name, avatar, flag, ship, copy}) {
    const section=node('section','kt-captain-banner kt-online-winner');
    section.dataset.flag=flag?.id??'';
    section.dataset.ship=ship?.id??'';
    section.setAttribute('aria-label',copy('勝者','Winner'));
    const identity=node('div','kt-captain-banner-identity');
    identity.append(node('span','kt-captain-banner-caption','WINNER'),node('strong','kt-captain-banner-name',name));
    const stage=node('div','kt-winner-stage');
    if(flag) stage.append(flagArt(flag));
    appendWinnerPortrait(stage,avatar);
    if(ship) {
        const vessel=node('figure','kt-winner-ship');
        vessel.style.setProperty('--kt-winner-ship-width',((.27+.365*shipSizeFactor(ship.id))*100)+'%');
        const art=node('img','kt-winner-ship-art'); art.src=ship.image; art.alt='';
        const label=node('figcaption','kt-winner-ship-name',ship.en.toUpperCase()); label.lang='en';
        vessel.append(art,label); stage.append(vessel);
    }
    section.append(identity,stage);
    return section;
}
export function unlockBanner(flags, copy) {
    const region=node('section','kt-flag-unlock-banner');
    region.setAttribute('aria-label',copy('海賊旗の初解放','New pirate flags'));
    region.setAttribute('aria-live','polite');
    region.append(node('p','kt-captain-banner-caption','COLORS UNLOCKED'),node('h3','',copy('新しい海賊旗を解放！','New pirate flag unlocked!')));
    for(const flag of flags) {
        const entry=node('figure','kt-flag-unlock-item');
        entry.append(flagArt(flag),node('figcaption','kt-captain-banner-flag-name',copy(flag.ja,flag.en)));
        if(flag.secret)entry.append(node('small','',copy('隠し実績を達成','Secret achievement unlocked')));
        region.append(entry);
    }
    return region;
}
