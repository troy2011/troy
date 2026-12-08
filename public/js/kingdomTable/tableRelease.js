// Check only on foreground / idle entry or explicit creation of a new room.
export const isRelease = value => Boolean(value && typeof value.id === 'string'
    && /^[a-f0-9]{12,40}$/.test(value.id) && Number.isSafeInteger(value.protocol) && value.protocol > 0);
export const needsProtocolUpdate = (installed, remote) =>
    isRelease(installed) && isRelease(remote) && remote.protocol > installed.protocol;

export function readTableRelease(doc = document) {
    const meta = doc.querySelector('meta[name="tk-table-release"]');
    const release = {id:meta?.content, protocol:Number(meta?.dataset.protocol)};
    return isRelease(release) ? release : null;
}

export function createTableReleaseCheck({installed, load, idle, reload, storage}) {
    let pending, lastRequested = '';
    const latest = () => {
        if (!installed) return Promise.resolve(null);
        pending ??= Promise.resolve().then(load).then(value=>isRelease(value)?value:null,()=>null)
            .finally(()=>{ pending=null; });
        return pending;
    };
    const requestReload = (release, manual = false) => {
        if (release.id === lastRequested) return false;
        const key = 'tk-table-release:attempt';
        try {
            if (!manual && (!storage || storage.getItem(key) === release.id)) return false;
            storage?.setItem(key,release.id);
        } catch { if (!manual) return false; }
        lastRequested = release.id;
        reload();
        return true;
    };
    return {
        async checkIdle() {
            if (!installed || !idle()) return false;
            const remote = await latest();
            return !!remote && remote.id !== installed.id && idle() && requestReload(remote);
        },
        async newerProtocol() {
            const remote = await latest();
            return needsProtocolUpdate(installed,remote) ? remote : null;
        },
        requestReload,
    };
}

let browserCheck, isIdle=()=>false;
export function tabletopRelease(idle) {
    // Online entry and UI share one in-flight request; only UI owns the idle predicate.
    if (typeof idle === 'function') isIdle=idle;
    let storage;
    try { storage=window.sessionStorage; } catch { /* no automatic reload without loop protection */ }
    browserCheck ??= createTableReleaseCheck({
        installed:readTableRelease(),
        load:async () => {
            const res=await fetch('/api/tabletop-release',{cache:'no-store',signal:AbortSignal.timeout(1800)});
            return res.ok ? res.json() : null;
        },
        idle:()=>isIdle(),
        reload:()=>location.reload(),
        storage,
    });
    return browserCheck;
}
