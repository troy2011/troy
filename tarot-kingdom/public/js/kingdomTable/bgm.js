// Music is independent of table sound effects and movie audio.
const scenes = { title: 0.27, match: 0.19, kraken: 0.50, jackpot: 0.29, victory: 0.28, defeat: 0.25 };
// The quiet lead-in is skipped only at boss-scene entry, never at a loop point or resume.
const KRAKEN_ENTRY_CUE = 0.455;
const KRAKEN_ENTRY_FADE = 0.008;
// A band, not a switch at one pixel: tiny polling corrections must not retrigger the swell.
export const RAID_MUSIC_KEY = 'raid-kraken';
const NEAR_M = 120, CLEAR_M = 144, NEAR_RATE = 1.08, RAMP_SECONDS = 1.5;
function progress(curve, now) {
    const t = Math.max(0, now - curve.at), d = curve.ramp;
    const part = Math.min(d, t);
    const rate = d ? curve.from + (curve.to - curve.from) * (part / d) : curve.to;
    return {rate, seconds: curve.seconds + part * (curve.from + rate) / 2 + (t - part) * curve.to};
}
export const BGM_PREFERENCE = 'troy:kingdom-table:bgm';
export function musicTrack(entry, name, duration, sampleRate) {
    const loop = name === 'match' || name === 'kraken' || name === 'jackpot';
    const start = entry?.loopStart, end = entry?.loopEnd;
    // The decoded buffer has a whole number of frames. A manifest timestamp
    // rounding to its final frame is valid even if it is a few microseconds later.
    const sameFrame = Number.isFinite(sampleRate) && sampleRate > 0 &&
        Math.round(end * sampleRate) === Math.round(duration * sampleRate);
    const valid = loop && Number.isFinite(start) && Number.isFinite(end) &&
        start >= 0 && start < duration && end > start && (end <= duration || sameFrame);
    const gap = entry?.repeatGapMs;
    return {loop, start: valid ? start : 0, end: valid ? end : duration,
        gap: name === 'title' ? (Number.isInteger(gap) && gap >= 100 && gap <= 5000 ? gap : 400) : 0};
}
export function createMusic({makeContext, fetchAsset, hidden, read, write, base}) {
    let enabled = true;
    try { enabled = read() !== 'off'; } catch {}
    let context, master, active, pending, scene, manifest, repeatTimer, generation = 0, earliest = 0;
    let level = 1, raidNear = false;
    const rateFor = owner => owner?.name === 'kraken' && owner.key === RAID_MUSIC_KEY && raidNear ? NEAR_RATE : 1;
    function setRaidDistance(distanceM) {
        // null also covers JP, departure and results. Never touch gain, mute, or scene selection.
        const near = Number.isFinite(distanceM) && distanceM > 0 &&
            (raidNear ? distanceM < CLEAR_M : distanceM <= NEAR_M);
        if (near === raidNear) return;
        raidNear = near;
        if (active?.owner.key !== RAID_MUSIC_KEY || active.owner.name !== 'kraken') return;
        const param = active.source.playbackRate;
        const now = Math.max(active.t0, context.currentTime);
        const {rate, seconds} = progress(active.curve, now);
        const to = rateFor(active.owner);
        param.cancelScheduledValues(now);
        param.setValueAtTime(rate, now);
        param.linearRampToValueAtTime(to, now + RAMP_SECONDS);
        active.curve = {at: now, seconds, from: rate, to, ramp: RAMP_SECONDS};
    }
    const buffers = new Map();
    function setLevel(value) {
        const next = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
        if (level === next) return;
        level = next;
        if (!master) return;
        const now = context.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(level, now, .11);
    }
    const ready = () => enabled && !hidden() && context?.state === 'running' && scene?.name && !scene.done;
    function stop(preserve) {
        generation++;
        pending = null;
        clearTimeout(repeatTimer); repeatTimer = null;
        if (!active) return;
        const {source, gain, curve, track, owner} = active;
        active = null;
        const now = context.currentTime;
        if (preserve) {
            owner.offset += progress(curve, now).seconds;
            if (track.loop && owner.offset >= track.end) owner.offset = track.start + (owner.offset - track.end) % (track.end - track.start);
            if (!track.loop && owner.offset >= track.end) {
                if (track.gap) owner.offset = 0;
                else owner.done = true;
            }
        }
        try {
            gain.gain.cancelScheduledValues(now);
            gain.gain.setTargetAtTime(0, now, 0.012);
            earliest = now + 0.05;
            source.stop(earliest);
        } catch {}
    }
    function load(name) {
        manifest ??= Promise.resolve().then(() => fetchAsset(new URL('tracks.json', base)))
            .then(r => r?.ok ? r.json() : {}).catch(() => ({}));
        if (!buffers.has(name)) buffers.set(name, manifest.then(async data => {
            const entry = data?.[name];
            const file = typeof entry?.file === 'string' && /^[a-z0-9-]+\.(mp3|ogg|wav)$/.test(entry.file) ? entry.file : name + '.mp3';
            const response = await fetchAsset(new URL(file, base));
            if (!response.ok) return null;
            return {entry, buffer: await context.decodeAudioData(await response.arrayBuffer())};
        }).catch(() => null));
        return buffers.get(name);
    }
    async function sync() {
        if (!ready()) { if (active || pending || repeatTimer) stop(true); return; }
        if (active || pending || repeatTimer) return;
        const token = ++generation, owner = scene;
        pending = token;
        const loaded = await load(owner.name);
        if (pending === token) pending = null;
        if (token !== generation || scene !== owner || !ready() || !loaded) return;
        try {
            const {buffer, entry} = loaded, track = musicTrack(entry, owner.name, buffer.duration, buffer.sampleRate);
            const firstStart = owner.offset === null;
            owner.offset ??= owner.name === 'kraken' && buffer.duration > KRAKEN_ENTRY_CUE ? KRAKEN_ENTRY_CUE : 0;
            const source = context.createBufferSource(), gain = context.createGain();
            const t0 = Math.max(earliest, context.currentTime);
            source.buffer = buffer;
            source.loop = track.loop;
            if (track.loop) { source.loopStart = track.start; source.loopEnd = track.end; }
            source.connect(gain).connect(master);
            gain.gain.setValueAtTime(0, t0);
            gain.gain.linearRampToValueAtTime(scenes[owner.name], t0 + (owner.name === 'kraken' && firstStart ? KRAKEN_ENTRY_FADE : 0.18));
            const rate = rateFor(owner);
            if (rate !== 1) source.playbackRate.setValueAtTime(rate, t0);
            active = {source, gain, owner, t0, track, curve: {at:t0, seconds:0, from:rate, to:rate, ramp:0}};
            source.onended = () => {
                source.disconnect(); gain.disconnect();
                if (active?.source !== source) return;
                active = null;
                if (track.gap) {
                    owner.offset = 0;
                    repeatTimer = setTimeout(() => {
                        repeatTimer = null;
                        if (scene === owner) void sync();
                    }, track.gap);
                } else if (!track.loop) owner.done = true;
            };
            source.start(t0, owner.offset);
        } catch { active = null; }
    }
    function unlock() {
        if (!enabled) return;
        try {
            if (!context) {
                context = makeContext();
                master = context.createGain();
                master.gain.value = level;
                master.connect(context.destination);
            }
            if (context.state !== 'running') void context.resume().then(sync).catch(() => {});
            else void sync();
        } catch { /* Music must not prevent gameplay. */ }
    }
    function setScene(name, key = name) {
        name = Object.hasOwn(scenes, name) ? name : null;
        if (scene?.name === name && scene?.key === key) return;
        stop(false);
        scene = {name, key, offset: null, done: false};
        void sync();
    }
    function setOn(on) {
        enabled = !!on;
        try { write(enabled ? 'on' : 'off'); } catch {}
        if (enabled) unlock();
        else void sync();
    }
    return {
        isOn: () => enabled, setOn, setScene, setLevel, setRaidDistance, unlock, sync,
        prime(name) { if (enabled && context && Object.hasOwn(scenes, name)) void load(name); }
    };
}
