import {raidRushWaveDelayMs} from './raidRushTiming.js';
import {fleetCannonFiles,fleetCannonPlan} from './shipCannonPlan.js?v=3-christmas-prizes-v1';
import { rulePropSoundBase, rulePropSounds, rulePropSoundKey } from './rulePropMaterials.js?v=whisky-v2';
import * as Real from './sfxReal.js?v=seat-feedback-v1-doubloon-v1-soft-boss-deal-last-card-bell-v1';
import {roleAccent, roleAccentClips} from './roleAccents.js?v=173-death-1';
import { readCrowdCatalog, readCrowdCategories, selectCrowdVoices, selectRoundVoice, roundOutTier } from './roleCrowd.js?v=173-death-1';
// Web Audio synthesizes the base sounds; four role completions add short recorded foley.
// The audio context is only created from a tap (browsers refuse to start it otherwise), and every failure is silent.

// The source is intentionally dark and quiet; boost only the ambience bus.
const AMBIENCE_GAIN = 2;
const tableFoleyBase = new URL('../../assets/tarot-kingdom-table/table-foley-v1/', import.meta.url);
const tableFoley = Object.freeze({
    'suit-unlock':[1.02,'snap'],'full-sail':[1.05,'slash'],'piece-of-eight':[1.02,'han'],
    broadside:[1.14,'four'],'double-broadside':[1.22,'legend'],
    'dock-approach':[1,null],'dock-contact':[1,'finish'],'self-skip':[1.08,'stamp'],
});
const salvoTitles = new Set(['broadside','double-broadside']);
const roleShipBase = new URL('../../assets/tarot-kingdom-table/role-ship-v1/', import.meta.url);

const STORAGE_KEY = 'troy:kingdom-table:sound';
const CHEER_STORAGE_KEY = 'troy:kingdom-table:cheers';

let context = null;
let master = null;
let shipCannonBus = null;
const recorded = new Map();
const scheduled = new Set();
let activeTable = false;
let stormTable = false;
let stormUnderMusic = false;
let stormIntroducing = false;
const STORM_REVEAL_GAIN = .22, STORM_MUSIC_GAIN = .095, STORM_ONLY_GAIN = .32;
let stormLoading = null;
const stormBase = new URL('../../assets/tarot-kingdom-table/kraken-storm-v1/', import.meta.url);
const cheers = new Set();
const cheerEnvelopes = new Map();
// These recordings still carry audible signal close to their decoded file end.
const clippedCheerTails = new Set([
    'preview-large-264377.mp3',
    'preview-opponent-open-medium-2.mp3',
    'preview-opponent-open-small-2.mp3',
    'preview-opponent-open-small.mp3',
    'preview-opponent-reply-neutral-2.mp3',
    'preview-opponent-reply-neutral-3.mp3',
    'preview-opponent-reply-neutral.mp3',
    'preview-self-open-big-2.mp3',
    'preview-self-open-big-3.mp3',
    'preview-self-open-big.mp3',
    'preview-self-open-medium.mp3',
    'preview-self-open-small.mp3',
    'preview-self-reply-big-2.mp3',
    'preview-self-reply-big.mp3',
    'preview-self-reply-climax.mp3',
    'preview-self-reply-medium-2.mp3',
    'preview-self-reply-medium-4.mp3',
    'preview-self-reply-small-2.mp3',
    'preview-self-reply-small.mp3',
]);
let cheerUntil = 0;
let roomTone = null;
let roleAccentUntil = 0;
let previewCategories = readCrowdCategories(null);
const previewTails = new Set();
let lastVoices = [];
let enabled = readPreference(STORAGE_KEY);
let cheerEnabled = readPreference(CHEER_STORAGE_KEY);

function readPreference(key) {
    try { return localStorage.getItem(key) !== 'off'; } catch { return true; }
}

export const isOn = () => enabled;
export const cheersOn = () => cheerEnabled;

export function setCheersOn(value) {
    cheerEnabled = !!value;
    if (!cheerEnabled) cancelCheers(true);
    try { localStorage.setItem(CHEER_STORAGE_KEY, cheerEnabled ? 'on' : 'off'); } catch { /* Keep it for this visit. */ }
}

export function setOn(value) {
    enabled = !!value;
    if (!enabled) {
        roleAccentUntil = 0;
        cancelCheers();
        for (const source of scheduled) { try { source.stop(); } catch {} }
    }
    // The preference is a per-device convenience only.
    try { localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off'); } catch { /* Keep it for this visit. */ }
    if (enabled) unlock();
    syncAmbience();syncKnightHooves();
}

// Call from a tap or click.
export function unlock() {
    if (!enabled) return;
    try {
        if (!context) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            context = new AudioContext();
            master = context.createGain();
            master.gain.value = 0.7;
            master.connect(context.destination);
            if (context.createWaveShaper) {
                // Give overlapping salvos headroom without turning down the table or waves.
                shipCannonBus = context.createWaveShaper();
                shipCannonBus.curve = Float32Array.from({length:1025}, (_, i) => {
                    const x = i / 512 - 1;
                    return Math.abs(x) <= .56 ? x : Math.sign(x) * (.56 + .24 * Math.tanh((Math.abs(x) - .56) / .24));
                });
                shipCannonBus.oversample = '2x';
                shipCannonBus.connect(master);
            }
            Real.attach(context, master);
            primeRaidSceneAudio();
            void loadRoleAccents(context);
            for (const name of Object.keys(tableFoley)) void loadCueAsset(context, tableFoleyBase, name, name+'.ogg');
            void loadCheerAssets(context);
            void loadPreviewCrowd(context);
            void primeSantaEntrance(context);
            void loadImpactAssets(context);
            void loadCueAsset(context, knightBase, 'knight-hooves', 'knight-hooves.ogg').then(syncKnightHooves);
            void loadJudgementChoir(context);
            void loadCueAsset(context, knightBase, 'role-cutin-chime', 'role-cutin-chime-v2.ogg');
            for (const [cue] of Object.values(omenClips)) void loadCueAsset(context, knightBase, cue, cue+'.ogg');
            for (const cue of Object.keys(arcanaVolumes)) void loadCueAsset(context,knightBase,'arcana-'+cue,'arcana-'+cue+'-v'+(arcanaRevisions[cue]??1)+'.ogg');
            void loadCueAsset(context, roleShipBase, 'ship-foam-pass', 'foam-pass-slow.mp3?v=bow7');
            void loadCueAsset(context, roleShipBase, 'ship-cannon-close', 'cannon-close-v1.wav');
            for (const [cue,file] of Object.entries(fleetCannonFiles)) void loadCueAsset(context,roleShipBase,cue,file);
            for (const cue of rulePropSounds) void loadCueAsset(context, rulePropSoundBase, cue, cue + '.mp3');
            void loadCueAsset(context, new URL('../../assets/tarot-kingdom-table/turn-pass-v1/', import.meta.url), 'self-turn', 'self-turn.mp3');
        }
        if (context.state === 'suspended') void context.resume().then(()=>{syncAmbience();syncKnightHooves();}).catch(() => {});
        else {syncAmbience();syncKnightHooves();}
    } catch { context = null; }
}

function ready() {
    return enabled && context && context.state === 'running';
}

// Plays a named sound `at` seconds from now.
export function play(name, at = 0, ...args) {
    if (!ready()) return;
    try {
        if (name === 'turn' && playRecorded('self-turn', Math.max(0, at))) return;
        if (name !== 'win' || !playRecorded('bell', Math.max(0, at, roleAccentUntil - context.currentTime))) Real.play(name, Math.max(0, at), ...args);
    } catch { /* Sound is never essential. */ }
}

// A variant of the pickup sound, audible on the accepted card's launch.
// A short dry card tap under a resonant hull tone; no looping or flash.
const raidCardTones=Object.freeze({
    drift:[[196,.085,.11,.041]],
    deep:[[147,0,.18,.053],[218,.047,.15,.029]],
    signal:[[165,0,.19,.044],[247,.038,.20,.042]],
    jackpot:[[165,.11,.22,.047],[247,.16,.2,.026]],
});
export function playRaidCardOmen(kind){
    if(!ready()||document.hidden||(kind!=='wave'&&!Object.hasOwn(raidCardTones,kind)))return false;
    try{
        const now=context.currentTime;
        Real.play('card',0);
        if(kind==='wave'){
            if (playRecorded('raid-wave-omen',.016,1,null,.31)) return true;
            const duration=.32, buffer=context.createBuffer(1,Math.ceil(context.sampleRate*duration),context.sampleRate);
            const channel=buffer.getChannelData(0);
            for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
            const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain();
            source.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(970,now);
            filter.frequency.exponentialRampToValueAtTime(390,now+duration);
            gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.12,now+.09);
            gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
            source.connect(filter);filter.connect(gain);gain.connect(master);scheduled.add(source);
            source.onended=()=>{scheduled.delete(source);source.disconnect();filter.disconnect();gain.disconnect();};
            source.start(now);return true;
        }
        for(const [hz,wait,length,volume] of raidCardTones[kind]){
            const from=now+wait,node=context.createOscillator(),gain=context.createGain();
            node.type='triangle';
            node.frequency.setValueAtTime(hz*1.027,from);
            node.frequency.exponentialRampToValueAtTime(hz,from+.045);
            gain.gain.setValueAtTime(.0001,from);
            gain.gain.exponentialRampToValueAtTime(volume,from+.018);
            gain.gain.exponentialRampToValueAtTime(.0001,from+length);
            node.connect(gain);gain.connect(master);scheduled.add(node);
            node.onended=()=>{scheduled.delete(node);node.disconnect();gain.disconnect();};
            node.start(from);node.stop(from+length+.008);
        }
        return true;
    }catch{return false;}
}

const raidSceneBase=new URL('../../assets/tarot-kingdom-table/kraken-raid-v1/audio/',import.meta.url);
const raidSceneFiles=['wave-omen','wave-break','hull-creak','deep-bubbles','vortex-current','deck-splash','deck-wave-hit'];
// [asset, delay, pitch, volume, maximum length]. Ordinary table sounds and
// cannon contact keep their existing paths, instead of being played twice.
const raidScenePlan={
    'wave-reveal':[['raid-wave-break',0,1.09,.35,.82]],
    'wave-missed':[['raid-wave-break',.18,1,.57],['raid-deck-wave-hit',1.55,1,.89]],
    'wave-great':[['raid-wave-omen',.07,1.13,.36]],
    'rush-hint':[['raid-hull-creak',.02,.96,.24]],
    'rush-reveal':[['raid-hull-creak',0,.78,.64]],
    'rush-missed':[['raid-wave-break',.18,.94,.59],['raid-deck-wave-hit',1.55,.95,.89]],
    'rush-great':[['raid-deep-bubbles',.12,.81,.33,.75]],
    'undertow-hint':[['raid-deep-bubbles',0,1,.14,.46]],
    'undertow-reveal':[['raid-deep-bubbles',.08,.95,.45]],
    'undertow-emerge':[['raid-vortex-current',0,1,.36]],
    'undertow-swallow':[['raid-vortex-current',0,.79,.66]],
    'undertow-great':[['raid-wave-omen',.04,1.17,.32]],
    'school-hint':[['raid-deck-splash',.13,1,.65]],
    'school-reveal':[['raid-deck-splash',.13,1,.65]],
    'school-great':[['raid-deck-splash',.07,1.16,.48,.50]],
    'school-missed':[],
    'barrel-show':[['raid-wave-omen',.05,1.07,.23,.56]],
    'barrel-great':[['raid-deck-splash',.04,.94,.33,.55],['role-cutin-chime',.18,1.03,.28,.6]],
    'jp-open':[['raid-wave-break',0,.92,.32,1.05],['role-cutin-chime',.20,.98,.62]],
    'jp-win':[['role-cutin-chime',.17,1.13,.61]],
};
const jackpotCoinBase=new URL('../../assets/tarot-kingdom-table/rule-prop-foley-v1/',import.meta.url);
let sceneAudioOn=false,loadedRaidAudioContext=null;
let deckAudioOn=false,loadedDeckAudioContext=null;
function primeRaidSceneAudio(){
    if(deckAudioOn&&context&&loadedDeckAudioContext!==context){
        loadedDeckAudioContext=context;
        for(const gun of ['normal','special'])
            void loadCueAsset(context,raidSceneBase,'ship-cannon-deck-'+gun,'deck-'+gun+'.mp3');
    }
    if (!sceneAudioOn||!context||loadedRaidAudioContext===context) return;
    loadedRaidAudioContext=context;
    for(const name of raidSceneFiles)void loadCueAsset(context,raidSceneBase,'raid-'+name,name+'.mp3');
    void loadCueAsset(context,roleShipBase,'jp-chain','fleet-chain-v1.ogg');
    void loadCueAsset(context,jackpotCoinBase,'jp-coin','mug-coin.mp3');
}
export function prepareRaidSceneAudio(active,deckActive){
    sceneAudioOn=Boolean(active);
    deckAudioOn=Boolean(deckActive);
    if(sceneAudioOn||deckAudioOn)primeRaidSceneAudio();
}
export function playRaidSceneCue(name){
    if(!ready()||document.hidden||!Object.hasOwn(raidScenePlan,name))return;
    try {
        for(const [asset,delay,pitch,volume,cap] of raidScenePlan[name]){
            // Follow the overtopping frame in the full sweep. Reduced motion
            // shows a short static wash instead, so its hit lands earlier.
            const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const lead=name==='rush-missed'?raidRushWaveDelayMs(reduced)/1000:0;
            const when=lead+(asset==='raid-deck-wave-hit'&&reduced ? .39 : delay);
            playRecorded(asset,when,pitch,null,volume,false,false,cap??Infinity,0,cap ? .14 : 0);
        }
    }catch{/* Missing audio must not delay an encounter. */}
}

export function playRaidJackpotCue(kind, round=1){
    if(!ready()||document.hidden)return;
    try {
        if(kind==='omen') playRecorded('jp-chain',.11,1.10-round*.07,null,.10+round*.042,false,false,.28,.017,.08);
        if(kind==='open'){
            if(!playRecorded('ship-cannon-close',0,.91,null,.65,false,false,.70,.006,.10))Real.play('thud',0);
            playRecorded('jp-chain',.035,1.04,null,.44,false,false,.68,0,.12);
        }
        if(kind==='coin')playRecorded('jp-coin',0,1.17,null,.11,false,false,.20,.01,.09);
        if(kind==='claim'){
            for(let i=0;i<7;i++)playRecorded('jp-coin',i*.086,1.01+i*.055,null,.12,false,false,.19,0,.05);
            playRecorded('role-cutin-chime',.37,1.14,null,.52);
        }
    } catch { /* Presentation audio never blocks the round. */ }
}

export function playRaidBell(){
    if(!ready()||document.hidden)return;
    try{Real.playTake('lose','b');}catch{/* The text cue remains visible. */}
}

// Win titles can still be on screen after the round ambience has stopped.
export function playTableFoley(name) {
    if (!ready() || document.hidden || !Object.hasOwn(tableFoley, name)) return false;
    const [volume,fallback] = tableFoley[name];
    try {
        if (playRecorded(name,0,1,null,volume)) return true;
        if(fallback)play(fallback);
    } catch { /* FX are optional. */ }
    return false;
}

const santaBase=new URL('../../assets/tarot-kingdom-table/christmas-2026/',import.meta.url);
let santaLoading=null;
function primeSantaEntrance(ctx) {
    return santaLoading ??= loadCueAsset(ctx,santaBase,'santa-three-bells','sleigh-three-v1.ogg');
}
export function playSantaEntrance() {
    if (!enabled || !context || document.hidden) return null;
    let active=true, playing=null;
    const began=performance.now();
    const playOnce=()=>{
        if (active && ready() && !document.hidden && performance.now()-began<180)
            playing=playRecorded('santa-three-bells',0,1,null,1.05,true);
    };
    if (recorded.has('santa-three-bells') && ready()) playOnce();
    else void primeSantaEntrance(context).then(playOnce);
    return ()=>{active=false;try {playing?.source.stop();} catch { /* Already ended. */ }};
}

const knightBase=new URL('../../assets/tarot-kingdom-table/ability-audio-v1/',import.meta.url);
const arcanaVolumes=Object.freeze({
    strength:1.03,death:.98,devil:.97,hanged:.60,temperance:.95,'world-impact':1,
    tower:1.04,star:.96,moon:.98,sun:.98,justice:.98,skip:.94,knight:.97,
});
const arcanaRevisions=Object.freeze({star:3,hanged:3,moon:2,sun:4,knight:2,temperance:2,skip:2,'world-impact':2});
const elementalOmen=Object.freeze({tower:16,star:17,moon:18});
export function playRoleCutinChime() {
    return ready() && !document.hidden ? playRecorded('role-cutin-chime',0,1,null,.32) : false;
}
export function playArcanaResolution(cue) {
    if (!ready() || document.hidden || !Object.hasOwn(arcanaVolumes,cue))return false;
    if(playRecorded('arcana-'+cue,0,1,null,arcanaVolumes[cue]))return true;
    if(elementalOmen[cue])return playMajorOmen(elementalOmen[cue]);
    if(cue==='strength'||cue==='justice')return playRuleProp(cue==='strength'?'cut':'back');
    if(cue!=='world-impact')play(cue==='death'||cue==='knight'?'slash':'stamp');
    return false;
}
let choirBytes=null;
function preloadJudgementChoir() {
    if(!choirBytes)choirBytes=fetch(new URL('judgement-choir-v1.ogg',knightBase)).then(res=>res.ok?res.arrayBuffer():null)
        .catch(()=>null).then(bytes=>{if(!bytes)choirBytes=null;return bytes;});
    return choirBytes;
}
async function loadJudgementChoir(ctx) {
    try {
        const bytes=await preloadJudgementChoir();
        if(!bytes)return;
        const clip=await ctx.decodeAudioData(bytes.slice(0));
        if(context===ctx)recorded.set('judgement-choir',clip);
    }catch{}
}
let knightKey=null, knightVoice=null;
const omenClips={12:['hanged-rope',.64],13:['death-wind',.68],15:['devil-chain',.62],
    16:['tower-thunder',.64],17:['star-glint',.43],18:['moon-haze',.48]};
export function playMajorOmen(number) {
    if (!ready() || !activeTable || document.hidden || !omenClips[number]) return false;
    const [cue,volume]=omenClips[number];
    try { return playRecorded(cue,0,1,null,volume); } catch { return false; }
}
const stopKnightHooves=()=>{
    if(!knightVoice)return;
    const {source,gain}=knightVoice,now=context.currentTime;
    knightVoice=null;
    if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(now);
    else gain.gain.cancelScheduledValues(now);
    gain.gain.linearRampToValueAtTime(0,now+.10);
    try{source.stop(now+.105);}catch{}
};

function syncKnightHooves() {
    if(!knightKey || !ready() || !activeTable || document.hidden){stopKnightHooves();return;}
    const buffer=recorded.get('knight-hooves');
    if(knightVoice || !buffer)return;
    try{
        const now=context.currentTime, source=context.createBufferSource();
        const gain=context.createGain(), filter=context.createBiquadFilter();
        source.buffer=buffer;source.loop=true;
        filter.type='lowpass';filter.Q.value=.60;
        filter.frequency.setValueAtTime(360,now);
        filter.frequency.exponentialRampToValueAtTime(1330,now+4.4);
        gain.gain.setValueAtTime(0,now);
        gain.gain.linearRampToValueAtTime(.24,now+.50);
        gain.gain.linearRampToValueAtTime(.64,now+4.4);
        source.connect(filter).connect(gain).connect(master);
        knightVoice={source,gain};
        source.onended=()=>{if(knightVoice?.source===source)knightVoice=null;source.disconnect();filter.disconnect();gain.disconnect();};
        source.start(now);
    }catch{}
}

export function setKnightOmen(key) {
    if(key!==knightKey){stopKnightHooves();knightKey=key;}
    syncKnightHooves();
}

// Only a successful retrieval calls this; the fanfare remains the initial card cue.
export function playJudgementResurrection() {
    if (!ready() || !activeTable || document.hidden) return false;
    return playRecorded('judgement-choir',0,1,null,.86);
}

// A short, breath-shaped horn. An isolated cue, never a BGM change.
export function playJudgementFanfare() {
    if (!ready() || !activeTable || document.hidden) return;
    try {
        const t=context.currentTime;
        const wave=context.createPeriodicWave(new Float32Array(6),Float32Array.of(0,1,.43,.14,.08,.025));
        for(const [offset,hz,length,peak] of [[0,392,.12,.12],[.15,392,.13,.13],[.31,523.25,.42,.145]]){
            const start=t+offset, end=start+length, oscillator=context.createOscillator();
            const gain=context.createGain(), filter=context.createBiquadFilter();
            oscillator.setPeriodicWave(wave);
            oscillator.frequency.setValueAtTime(hz*.984,start);
            oscillator.frequency.linearRampToValueAtTime(hz,start+.033);
            oscillator.frequency.setValueAtTime(hz,end-.035);
            oscillator.frequency.linearRampToValueAtTime(hz*.991,end);
            filter.type='lowpass'; filter.Q.value=.74;
            filter.frequency.setValueAtTime(1220,start);
            filter.frequency.linearRampToValueAtTime(2240,start+.052);
            filter.frequency.exponentialRampToValueAtTime(880,end+.06);
            gain.gain.setValueAtTime(.0001,start);
            gain.gain.linearRampToValueAtTime(peak,start+.029);
            gain.gain.exponentialRampToValueAtTime(peak*.52,end-.025);
            gain.gain.exponentialRampToValueAtTime(.0001,end+.077);
            oscillator.connect(filter).connect(gain).connect(master);
            scheduled.add(oscillator);
            oscillator.onended=()=>{scheduled.delete(oscillator);oscillator.disconnect();filter.disconnect();gain.disconnect();};
            oscillator.start(start);oscillator.stop(end+.079);
        }
    } catch { /* FX are optional. */ }
}

// A quiet, short thud at the boss. The much louder ship sound stays at the muzzle.
export function playRaidCannonContact(shot,pulse=0) {
    if(!activeTable||document.hidden||!ready())return;
    const gain=({small:.15,medium:.19,large:.24,grand:.28})[shot.weight]??.15;
    playRecorded('ship-cannon-impact',0,.88,null,gain*(pulse>0?.58:1),false,true,.21,0,.055);
}

export function playRoleShip(shot) {
    if (document.hidden || !ready()) return;
    // One panning rush follows the ship. The title has no sound of its own.
    try {
        if(shot?.deck){
            const dedicated=shot.side===1;
            playRecorded(dedicated?'ship-cannon-deck-special':'ship-cannon-deck-normal',0,1,null,dedicated ? .84 : .76);
            return;
        }
        if(!shot)playRecorded('ship-foam-pass',0,1,null,.284088,false,false,Infinity,.55,.40);
        else {
            const take=fleetCannonPlan(shot);
            if(playRecorded(take.cue,0,take.rate,null,take.volume,false,false,take.tail,0,take.release)) {
                const end=take.finale;
                if(end)playRecorded(end.cue,end.delay,1,null,end.gain,false,false,end.tail);
                return;
            }
            if(shot.burstMs && playTableFoley('broadside'))return;
            const [rate,volume,tail]={
                small:[1.24,.66,.30],medium:[1.06,.80,.35],
                large:[.88,.96,.44],grand:[.77,1.05,.52],
            }[shot.weight];
            const shotRate=rate*(1+((shot.index%3)-1)*.017);
            // This close mix brings the initial crack into the small-speaker range
            // without turning up the sub-bass or boosting the rest of the table.
            const gain=volume*2.9414;
            if(!playRecorded('ship-cannon-close',0,shotRate,null,gain,false,false,tail)) {
                playRecorded('cannon',0,shotRate,null,gain,false,false,tail);
            }
        }
    } catch {}
}

// Never queue a prop cue into a future room, mute/unmute, or focus restoration.
export function playRuleProp(kind, suits = []) {
    if (!ready() || !activeTable || document.hidden) return false;
    const cue = rulePropSoundKey(kind, suits);
    return !!cue && playRecorded(cue, 0);
}

// The sounds of the five-card role path and the end of a round, played now.
export function roleSound(name, ...args) {
    play(name, 0, ...args);
}

async function loadRoleAccents(ctx) {
    const base = new URL('../../assets/tarot-kingdom-table/role-foley-v1/', import.meta.url);
    await Promise.allSettled(roleAccentClips.map(async key => {
        const response = await fetch(new URL(key + '.mp3', base));
        if (!response.ok) return;
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        if (context === ctx) { recorded.set(key, buffer); if (key === 'ambience') syncAmbience(); }
    }));
}

const cheerBase = new URL('../../assets/tarot-kingdom-table/cheers-v1/', import.meta.url);
async function loadCueAsset(ctx, base, key, file) {
    try {
        const response = await fetch(new URL(file, base));
        if (!response.ok) return;
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        if (context === ctx) recorded.set(key, buffer);
    } catch { /* Leave failed audio optional. */ }
}
async function loadCheerAssets(ctx) {
    await Promise.all(['a','d','e','j','r'].map(key => loadCueAsset(ctx, cheerBase, 'cheer-' + key, key + '.mp3')));
}
const previewBase = new URL('../../assets/tarot-kingdom-table/role-crowd-v1/', import.meta.url);
async function loadPreviewCrowd(ctx) {
    let catalog = null;
    try {
        const res = await fetch(new URL('catalog.json', previewBase), { cache: 'no-store' });
        if (res.ok) catalog = await res.json();
    } catch { /* Default names still work if the preview has no manifest. */ }
    const sanitized = readCrowdCatalog(catalog);
    const categories = readCrowdCategories(catalog);
    if (context === ctx) previewCategories = categories;
    const files = new Set([...Object.values(sanitized).flat(),...Object.values(categories.groups).flat(),...Object.values(categories.roundOut).flat()]);
    await Promise.allSettled([...files].map(file => loadCueAsset(ctx, previewBase, 'preview-' + file, file)));
}
function playPreviewCrowd(cue, earliest) {
    if (document.hidden) return true;
    const {primary, backing} = selectCrowdVoices(cue, file=>recorded.has('preview-' + file),previewCategories,lastVoices);
    const now = context.currentTime;
    const start = Math.max(now + earliest, cheerUntil - .16);
    // Never queue a new reaction behind older crowds. Cancel pending sympathy from an
    // interrupted play and let an audible old voice release into the next hit.
    for (const tail of previewTails) {
        if (tail.until <= now + earliest || tail.retired) continue;
        tail.retired = true;
        if (tail.far && tail.start >= now + earliest) {
            try { tail.source.stop(now + earliest); } catch {}
        } else {
            const fade = Math.max(now + earliest, tail.start + (tail.far ? 0 : .145));
            tail.gain.gain.setTargetAtTime(0, fade, .018);
            try { tail.source.stop(fade + .065); } catch {}
        }
    }
    const at = Math.min(start - now, earliest + .055);
    let until = now + at;
    const playVoice = (file, offset, level, far = false) => {
        if (!file) return false;
        const id = 'preview-' + file;
        const voice = playRecorded(id, offset, 1, cheers, level, true, far);
        if (!voice) return false;
        const end = now + offset + recorded.get(id).duration;
        previewTails.add({...voice, start:now + offset, until:end, far});
        until = Math.max(until,end);
        return true;
    };
    const first = playVoice(primary, at, cue.level);
    const second = first && backing && playVoice(backing, at + cue.backing.offset, cue.backing.level, true);
    lastVoices = [first && primary, second && backing].filter(Boolean);
    if (first || second) cheerUntil = until + .025;
    return first;
}
const impactBase = new URL('../../assets/tarot-kingdom-table/impacts-v1/', import.meta.url);
async function loadImpactAssets(ctx) {
    await Promise.all(['role','single'].map(key => loadCueAsset(ctx, impactBase, 'impact-' + key, key + '.mp3')));
}

// Return the end of this exact play's impact, not a shared time from another play.
export function playTableImpact(kind, { finishCoins = true } = {}) {
    if (!ready()) return null;
    const key = 'impact-' + kind;
    try {
        if (playRecorded(key, 0)) {
            const end = context.currentTime + recorded.get(key).duration;
            if (kind === 'single') {
                if (finishCoins) Real.playFinishCoins(0.14);
                roleAccentUntil = Math.max(roleAccentUntil, end + 0.08);
            }
            return end;
        }
        Real.play('finish', 0);
    } catch { /* The card presentation must continue. */ }
    return context.currentTime;
}
export function cancelCheers(release = false) {
    for (const cue of cheers) {
        try {
            const envelope = release && cheerEnvelopes.get(cue);
            const now = context?.currentTime ?? 0;
            if (envelope && envelope.begin < now && envelope.end > now + .012) {
                const param = envelope.gain.gain;
                const end = Math.min(now + .10, envelope.end);
                if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
                else {
                    const current = param.value;
                    param.cancelScheduledValues(now);
                    param.setValueAtTime(current, now);
                }
                param.linearRampToValueAtTime(0, end);
                cue.stop(end);
            } else cue.stop();
        } catch {}
    }
    cheers.clear();
    cheerUntil = 0;
    previewTails.clear();
    lastVoices = [];
}
function playCheer(key, earliest, gain = 1) {
    if (!key || document.hidden) return;
    const name = 'cheer-' + key;
    const at = Math.max(earliest, cheerUntil - context.currentTime);
    if (playRecorded(name, at, 1, cheers, gain)) cheerUntil = context.currentTime + at + recorded.get(name).duration + 0.06;
}
export function playRoundVictory(own, variant = 0, winnerHan) {
    if (!ready() || document.hidden) return;
    // The round-only pool is distinct from the match-only J.
    // Do not wait behind a long preceding role crowd.
    const at = Math.max(.12, Math.min(.40, cheerUntil - context.currentTime));
    const requestedTier = roundOutTier(winnerHan);
    const file = selectRoundVoice(variant, name=>recorded.has('preview-' + name),previewCategories,lastVoices,requestedTier);
    const tier = Object.entries(previewCategories.roundOut).find(([,files])=>files.includes(file))?.[0] ?? 'short';
    const key = file ? 'preview-' + file : 'cheer-d';
    const levels = tier === 'exceptional' ? [1,.78] : tier === 'applause' ? [.86,.65] : [.68,.53];
    const cap = tier === 'short' ? .95 : Infinity;
    if (playRecorded(key, at, 1, cheers, levels[own?0:1],false,false,cap)) {
        lastVoices = file ? [file] : [];
        cheerUntil = Math.max(cheerUntil, context.currentTime + at + Math.min(cap,recorded.get(key).duration) + .06);
    }
}
export function playMatchVictory() {
    if (!ready()) return;
    cancelCheers(true);
    playCheer('j', Math.max(0.12, roleAccentUntil - context.currentTime));
}
export function completeRole(role, impactUntil = null, cheer, shipShown = false) {
    const foley = roleAccent(role);
    if (!foley || !ready()) return;
    try {
        const end = impactUntil ?? playTableImpact('role') ?? context.currentTime;
        if (cheer?.crowdPreview) {
            if (!cheer.cue) return; // A finishing role has its own round or match cheer.
            if (cheerEnabled && playPreviewCrowd(cheer.cue, Math.max(.08, end - context.currentTime + cheer.cue.offset))) return;
            // A missing recording must not quiet a play: old accent + one suitable legacy voice.
        }
        const accentAt = Math.max(foley[1], end - context.currentTime);
        if(shipShown && (foley[0]==='cannon'||foley[0]==='gun')){
            playCheer(cheer?.crowdPreview ? cheer.cue.fallback : cheer, accentAt+.32, cheer?.crowdPreview ? cheer.cue.level : 1);
            return;
        }
        const clip = recorded.get(foley[0]);
        const played = playRecorded(foley[0], accentAt, foley[2]);
        const length = played ? clip.duration / foley[2] : 0.24;
        if (played) roleAccentUntil = Math.max(roleAccentUntil, context.currentTime + accentAt + length + 0.08);
        else Real.play('step', accentAt, 0); // Missing recordings use the same dry wood, never an old chord.
        playCheer(cheer?.crowdPreview ? cheer.cue.fallback : cheer, accentAt + length + 0.08, cheer?.crowdPreview ? cheer.cue.level : 1);
    } catch { /* Sound is optional; the table interaction must keep going. */ }
}

function playRecorded(key, offset, rate = 1, group = null, volume = 1, asPreview = false, far = false, cap = Infinity, attack = 0, naturalRelease = 0) {
    if (group === cheers && !cheerEnabled) return false;
    const buffer = recorded.get(key);
    if (!buffer) return false;
    const cue = context.createBufferSource();
    cue.buffer = buffer;
    cue.playbackRate.value = rate;
    const isCheer = group === cheers;
    const output = (key.startsWith('ship-cannon-') || salvoTitles.has(key)) && shipCannonBus ? shipCannonBus : master;
    const gain = volume === 1 && !asPreview && !isCheer ? null : context.createGain();
    const filter = far ? context.createBiquadFilter() : null;
    if (filter) { filter.type = 'lowpass'; filter.frequency.value = 3100; filter.Q.value = .45; filter.connect(output); }
    if (gain) { gain.gain.value = volume; cue.connect(gain); gain.connect(filter || output); }
    else cue.connect(output);
    scheduled.add(cue);
    group?.add(cue);
    cue.onended = () => { scheduled.delete(cue); group?.delete(cue); cheerEnvelopes.delete(cue); cue.disconnect(); gain?.disconnect(); filter?.disconnect(); for (const tail of previewTails) if (tail.source === cue) previewTails.delete(tail); };
    const begin = context.currentTime + offset;
    const duration = buffer.duration / rate;
    const capped = cap < duration;
    const end = begin + Math.min(cap, duration);
    if (isCheer) cheerEnvelopes.set(cue, {gain, begin, end});
    const release = capped ? (naturalRelease || .22) : isCheer && clippedCheerTails.has(key) ? .16 : naturalRelease;
    if (gain && attack > 0) {
        const fade = Float32Array.from({length: 65}, (_, i) => volume * (1 - Math.cos(Math.PI * i / 64)) / 2);
        gain.gain.setValueCurveAtTime(fade, begin, Math.min(attack, Math.max(.001, end - begin - release - .001)));
    }
    if (gain && release) {
        gain.gain.setValueAtTime(volume, Math.max(begin, end - release));
        gain.gain.linearRampToValueAtTime(0, end);
    }
    cue.start(begin);
    if (gain && capped) cue.stop(end);
    return asPreview ? {source: cue, gain} : true;
}

function syncAmbience() {
    const audible = activeTable && !document.hidden && ready();
    const key = stormTable ? 'kraken-storm' : 'ambience';
    const buffer = recorded.get(key);
    if (audible && stormTable && !buffer && !stormLoading) {
        stormLoading = loadCueAsset(context, stormBase, key, 'rain-wind-thunder-v2.ogg').then(() => {
            if (recorded.has(key)) syncAmbience();
        });
    }
    if (!audible || !buffer || roomTone?.key !== key) {
        if (roomTone) {
            const {source,gain} = roomTone;
            roomTone = null;
            const now = context.currentTime;
            if (gain.gain.cancelAndHoldAtTime) gain.gain.cancelAndHoldAtTime(now);
            else { gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now); }
            gain.gain.linearRampToValueAtTime(0, now + 0.1);
            source.stop(now + 0.12);
        }
    }
    if (!audible || !buffer) return;
    const level = !stormTable ? AMBIENCE_GAIN : stormIntroducing ? STORM_REVEAL_GAIN
        : stormUnderMusic ? STORM_MUSIC_GAIN : STORM_ONLY_GAIN;
    if (roomTone) {
        if (roomTone.level !== level) {
            const gain = roomTone.gain.gain, now = context.currentTime;
            if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
            else { gain.cancelScheduledValues(now); gain.setValueAtTime(gain.value,now); }
            gain.linearRampToValueAtTime(level, now + (stormUnderMusic ? .055 : .45));
            roomTone.level = level;
        }
        return;
    }
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(master);
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(level, context.currentTime + 0.25);
    roomTone = {source,gain,key,level};
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start();
}

export function setTableAudio(active, {storm = false, underMusic = false, introducing = false} = {}) {
    activeTable = active;
    stormTable = active && storm;
    stormUnderMusic = stormTable && underMusic;
    stormIntroducing = stormTable && introducing;
    if(active&&enabled&&!recorded.has('judgement-choir'))void preloadJudgementChoir();
    syncAmbience();syncKnightHooves();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) cancelCheers(); syncAmbience();syncKnightHooves(); });
