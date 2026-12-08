// Server-only raid events. Small human plays raise the next chance;
// public views never contain a private cue or another player's hand.
import {raidRoundProgress} from '../public/js/kingdomTable/match.js';
import {numberKey,SUITS} from '../public/js/kingdomTable/rules.js';

const TYPES=['surge','current','school','eye','bell','gold','lamps','still'];
function plan(raid) {
  if (!raid) return null;
  const p=raid.encounterPlan;
  // Previously saved trials only had surgeRound / surgeStopped.
  if (Number.isInteger(raid.surgeRound) && (p?.kind!=='surge'||p.round!==raid.surgeRound))
    return {kind:'surge',round:raid.surgeRound,state:raid.surgeStopped?'great':'pending'};
  return p ?? null;
}

export const RAID_VOYAGE_REWARD_MAX=150;
export const RAID_JACKPOT_POINTS=300; // Preview tuning only, separate from the normal cap.
// One draw after two different great responses. With the two-deal window
// this keeps successful JP rare while leaving a real chance once signaled.
export const RAID_JACKPOT_CHANCE=.12;
export const RAID_FISH_HAND_MAX=5;
const score=state=>state==='great'?50:state==='partial'?20:0;
const roundNumber=room=>room.match && raidRoundProgress(room.match)?.number;
export function activeEncounter(room) {
  const p=plan(room.raid);
  return p && room.status==='playing' && room.match?.round.phase!=='over' && roundNumber(room)===p.round ? p : null;
}

export function publicEncounter(room) {
  const p=plan(room.raid), n=roundNumber(room);
  if (!p || !n || n<p.round || (p.dynamic && n>p.round)) return null;
  const ended=n>p.round || room.status==='finished' || room.match.round.phase==='over';
  const state=p.state==='pending'&&ended?'missed':p.state;
  return {kind:p.kind,round:p.round,state,points:score(state),...(p.dynamic?{id:p.id}:{}),...(p.enemy?{enemy:true}:{}),...(p.previewing&&!ended?{previewing:true}:{}),...(p.early?{early:true}:{}),...(p.kind==='lamps'?{lit:(p.lit??[]).length,crew:p.crew??room.members.filter(m=>m.id).length}:{}),...(p.kind==='school'?{suit:p.suit,targetSeat:Number.isInteger(p.targetSeat)?p.targetSeat:room.members.findIndex(m=>m.id)}:{})};
}
export function recordEncounterPlay(room,p,seat,events) {
  if (!p || !room.members[seat]?.id || p.state==='great') return;
  const play=events.find(e=>e.type==='play' && e.by===seat);
  const won=events.some(e=>e.type==='win'&&e.by===seat);
  if (!play && !(p.kind==='still'&&won)) return;
  let outcome;
  if(p.kind==='eye'){
    if(play.kind==='call')outcome='great';
    else if(play.kind==='role')outcome='partial';
  }else if(p.kind==='bell'){
    if(play.kind==='normal'&&events.some(e=>e.type==='skip')){
      if(play.cards.some(c=>c.num===5&&c.major))outcome='great';
      else if(play.cards.some(c=>c.num===5&&!c.major))outcome='partial';
    }
  }else if(p.kind==='gold'){
    const group=play.kind==='normal'&&[2,3].includes(play.cards.length)&&play.cards.every(c=>numberKey(c)===numberKey(play.cards[0]));
    if(group)outcome=play.cards.length===3?'great':'partial';
  }else if(p.kind==='lamps'){
    const crew=room.members.flatMap((m,i)=>m.id&&room.raid.oil?.[i]!==0?[i]:[]);
    const lit=[...new Set([...(p.lit??[]),seat])].filter(i=>crew.includes(i));
    p={...p,lit,crew:crew.length};room.raid.encounterPlan=p;
    if(lit.length===crew.length)outcome='great';
    else if(lit.length)outcome='partial';
  }else if(p.kind==='still'){
    if(won)outcome=play&&['role','call'].includes(play.kind)?'great':'partial';
  }else if (p.kind==='school') {
    const lock=events.find(e=>e.type==='lock');
    if (lock) outcome=lock.suit===p.suit?'great':'partial';
  } else {
    if (play.kind==='role'||play.kind==='call') outcome='partial';
    else if (play.kind==='normal' && play.cards.length) {
      if (p.kind==='surge' && play.cards.every(c=>!c.major && c.num===8) && events.some(e=>e.type==='cut'||e.type==='clear'&&e.by===seat)) outcome='great';
      if (p.kind==='current' && play.cards.every(c=>c.num===11) && events.some(e=>e.type==='back' && e.on===true)) outcome='great';
    }
  }
  if (outcome && score(outcome)>score(p.state)) {
    room.raid.encounterPlan={...p,state:outcome,previewing:false,...(p.previewing&&outcome==='great'?{early:true}:{})};
    if(p.dynamic && room.raid.heat){
      const heat=room.raid.heat;
      // An upgrade adds only the difference; a second event adds its own full reward.
      heat.bank=Math.min(RAID_VOYAGE_REWARD_MAX,(heat.bank??Math.max(heat.best??0,score(p.state)))+score(outcome)-score(p.state));
    }
    if(p.dynamic && outcome==='great' && room.raid.heat){
      const heat=room.raid.heat;
      heat.greatKinds=[...new Set([...(heat.greatKinds??[]),p.kind])];
    }
    if (p.kind==='surge' && outcome==='great') room.raid.surgeStopped=true;
  }
}


// Each qualifying human action feeds the crew's shared buildup. A miss keeps
// the progress; the fifth qualifying point guarantees that a different cue appears.
export const chanceAt=level=>[0,0,.10,.23,.45,1][Math.min(5,Math.max(0,level))];
const smallResultEvents=new Set(['reset','trash','give','retrieve','exchange','deathDecree']);
const has=(events,type)=>events.some(e=>e.type===type);
function marksFor(seat,events){
  const play=events.find(e=>e.type==='play'&&e.by===seat);
  const marks=[];
  if(play&&['role','call'].includes(play.kind))marks.push('role');
  if(play?.kind==='normal'){
    if(play.cards.every(c=>c.num===8&&!c.major)&&
      events.some(e=>e.type==='cut'||e.type==='clear'&&e.by===seat))marks.push('cut');
    if(play.cards.every(c=>c.num===11)&&events.some(e=>e.type==='back'&&e.on===true))marks.push('back');
    if(has(events,'lock'))marks.push('lock');
  }
  return marks;
}

export function raidSmallActionValue(seat,events){
  const play=events.find(e=>e.type==='play'&&e.by===seat);
  const appliedChoice=events.some(e=>e.by===seat&&smallResultEvents.has(e.type));
  if(!play)return appliedChoice?1:0;
  if(play.kind==='role'||play.kind==='call')return 2;
  if(play.kind!=='normal')return 0;
  const group=[2,3].includes(play.cards.length)&&play.cards.every(c=>numberKey(c)===numberKey(play.cards[0]));
  const clearedEight=play.cards.every(c=>c.num===8)&&events.some(e=>e.type==='clear'&&e.by===seat);
  const hasEffect=appliedChoice||clearedEight||['skip','back','cut','lock'].some(k=>has(events,k));
  return Math.min(3,(group?play.cards.length-1:0)+(hasEffect?1:0));
}

const unresolved=(p,n)=>p&&p.round===n&&['pending','partial'].includes(p.state);
const liveHumans=room=>room.members.flatMap((m,i)=>m.id&&room.raid.oil?.[i]!==0?[i]:[]);
function openForecast(room,kind,random,extra={}){
  const raid=room.raid,heat=raid.heat, human=liveHumans(room);
  if(!human.length)return;
  if(kind==='school'){
    const targets=human.filter(i=>(room.match.round.players?.[i]?.hand?.length??Infinity)<=RAID_FISH_HAND_MAX);
    if(!targets.length)return;
    extra={suit:SUITS[Math.floor(random()*SUITS.length)],targetSeat:targets[Math.floor(random()*targets.length)]};
  }
  heat.previous=kind;
  raid.encounterPlan={kind,round:roundNumber(room),state:'pending',previewing:true,dynamic:true,id:++heat.sequence,
    ...(kind==='lamps'?{lit:[],crew:human.length}:{}),...extra};
  raid.surgeRound=kind==='surge'?raid.encounterPlan.round:null;
  raid.surgeStopped=false;
}

export function advanceRaidEncounter(room,seat,events,random,canOpen=true){
  const raid=room.raid,heat=raid?.heat,plan=raid?.encounterPlan;
  if(!heat || (plan&&!plan.dynamic))return;
  const gained=raidSmallActionValue(seat,events);
  if(!gained)return;
  heat.charge=Math.min(5,heat.charge+gained);
  const number=roundNumber(room);
  if(!canOpen||room.match.round.phase==='over'||unresolved(plan,number))return;
  if(heat.cooldown>0){heat.cooldown--;return;}
  const probability=chanceAt(heat.charge);
  // An enemy forecast already queued gets the next clear window.
  if(enemyCanOpen(room)||!probability||random()>=probability)return;
  const fishEligible=liveHumans(room).some(i=>(room.match.round.players?.[i]?.hand?.length??Infinity)<=RAID_FISH_HAND_MAX);
  const eligible=TYPES.filter(x=>x!==heat.previous&&(x!=='school'||fishEligible));
  const kind=eligible[Math.floor(random()*eligible.length)];
  heat.charge=0;heat.cooldown=2;
  openForecast(room,kind,random);
}

// Arms can build the enemy's pressure, never the players' heat, responses or JP.
// Four-person rooms have no arms: the shared clock also builds pressure there.
const ENEMY_STEP_MS=24_000, ENEMY_START_MS=64_000, ENEMY_SPACING_MS=80_000;
const enemyElapsed=room=>Math.max(0,room.raid.enemy.startMs-(room.raid.clock?.remainingMs??room.raid.enemy.startMs));
const enemyGate=enemy=>enemy.lastAt==null?ENEMY_START_MS:enemy.lastAt+ENEMY_SPACING_MS;
function enemyCanOpen(room){
  const enemy=room.raid?.enemy;
  return !!enemy && (enemy.count??0)<2 && enemyElapsed(room)>=enemyGate(enemy) && enemyCharge(room)>=4;
}
function enemyCharge(room){
  const raid=room.raid, enemy=raid?.enemy;
  if(!enemy)return 0;
  const spent=enemyElapsed(room);
  return Math.max(0,Math.floor(spent/ENEMY_STEP_MS)+(enemy.armMarks??0)-(enemy.used??0));
}
export function raidEnemyForecast(room,seat,events,automatic,random){
  const raid=room.raid;
  if(!raid?.heat||raid.encounterPlan&&!raid.encounterPlan.dynamic)return;
  const enemy=raid.enemy??={startMs:raid.clock?.remainingMs??0,armMarks:0,used:0};
  if(automatic&&!room.members[seat]?.id&&raidSmallActionValue(seat,events)>0)
    enemy.armMarks=Math.min((enemy.armMarks??0)+1,Math.floor(enemyElapsed(room)/24_000));
  const charge=enemyCharge(room);
  if(!enemyCanOpen(room)||unresolved(raid.encounterPlan,roundNumber(room))||room.match.round.phase==='over')return;
  enemy.used=(enemy.used??0)+charge;
  enemy.count=(enemy.count??0)+1;
  enemy.lastAt=enemyElapsed(room);
  openForecast(room,'surge'!==raid.encounterPlan?.kind?'surge':'current',random,{enemy:true});
}
export function publicRaidEnemyOmen(room){
  const charge=enemyCharge(room), p=plan(room.raid);
  const enemy=room.raid?.enemy;
  if(!enemy||enemy.count>=2||room.status!=='playing'||unresolved(p,roundNumber(room))||charge<2)return null;
  const until=enemyGate(enemy)-enemyElapsed(room);
  return until<=0&&charge>=3?'closing':until<=24_000?'stirring':null;
}

// Rules are live from the first physical cue. After an eligible person's
// first chance, reveal the instructions. A private cue waits for its viewer.
export function unveilRaidEncounter(room,opened,seat,action){
  const current=room.raid?.encounterPlan;
  if(!room.members[seat]?.id||!opened?.previewing||!current?.previewing||current.id!==opened.id||
      !['play','pass'].includes(action)||(opened.kind==='school'&&opened.targetSeat!==seat))return;
  current.previewing=false;
}

export function canDrawRaidJackpot(heat) {
  return !heat?.jpDrawn && (heat?.greatKinds?.length??0)>=2;
}
const jpLastRound=p=>p.lastRound??p.round;
export function advanceRaidJackpot(room,seat,events,random){
  if(!room.members[seat]?.id||room.raid.oil?.[seat]===0)return;
  const raid=room.raid, heat=raid.heat;
  if(!heat)return;
  const n=roundNumber(room), p=raid.jackpot;
  if(p?.state==='pending'){
    if(n>jpLastRound(p)){p.state='missed';return;}
    const marks=marksFor(seat,events);
    if(events.some(e=>['play','pass'].includes(e.type)&&e.by===seat))p.previewing=false;
    // At most one step per move. A role/call and one truly activated
    // control effect can be supplied in either order, even in solo.
    const useful=marks.find(k=>!p.lastMark||(p.lastMark==='role'?k!=='role':k==='role'));
    if(useful){
      p.stage++;
      p.lastMark=useful;
      if(p.stage===2)p.state='won';
    }
    if(p.state==='pending'&&n>=jpLastRound(p)&&room.match.round.phase==='over')p.state='missed';
    return;
  }
  if(canDrawRaidJackpot(heat)&&room.match.round.phase!=='over'){
    heat.jpDrawn=true;
    if(random()<RAID_JACKPOT_CHANCE)raid.jackpot={state:'pending',stage:0,round:n,lastRound:n+1,previewing:true};
  }
}
export function publicRaidJackpot(room) {
  const p=room.raid?.jackpot;
  if(!p)return null;
  const n=roundNumber(room), last=jpLastRound(p);
  const ended=room.status==='finished'||n>last||n===last&&room.match.round.phase==='over';
  const pending=p.state==='pending'&&!ended;
  return {state:p.state==='pending'&&ended?'missed':p.state,stage:p.stage,
    ...(pending&&p.lastRound!=null?{nextDeal:n<last}:{}),
    ...(p.previewing&&pending?{previewing:true}:{}),...(p.lastMark?{lastMark:p.lastMark}:{})};
}
export const raidJackpotReward=room=>room.raid?.jackpot?.state==='won'?RAID_JACKPOT_POINTS:0;

export function raidEncounterReward(room){
  const heat=room.raid?.heat;
  return Math.min(RAID_VOYAGE_REWARD_MAX,Math.max(heat?.bank??heat?.best??0,publicEncounter(room)?.points??0));
}
