// A real move by a tentacle can rattle the lights. Forced passes, rule messages
// and repeated snapshots aren't separate movements.
const movements = new Set(['play','draw','pass','exchange','give','trash','retrieve']);
export function isKrakenMove(event, viewer = 0) {
    return Number.isInteger(event?.by) && event.by !== viewer && !event.auto && movements.has(event.type);
}

export function createKrakenLighting({setFlicker, random = Math.random, now = () => performance.now(),
    schedule = setTimeout, cancel = clearTimeout, chance = .18} = {}) {
    let last = -Infinity, timeout = null;
    function clear() {
        if (timeout !== null) cancel(timeout);
        timeout = null;
        setFlicker(false);
    }
    return {
        move() {
            const time = now();
            if (time - last < 3600 || random() >= chance) return false;
            last = time;
            setFlicker(true);
            timeout = schedule(clear, 790);
            return true;
        },
        clear,
        reset() { clear(); last = -Infinity; },
    };
}
