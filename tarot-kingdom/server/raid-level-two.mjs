import {openBroadside,markBroadside} from './raid-broadside.mjs';
import {suitsOf} from '../public/js/kingdomTable/rules.js';
export const RAID_LV2_TUNING=Object.freeze({rushExtraMs:35000,rushRate:3,pursuitRate:3,vortexMoves:8,firstCueMoves:3,vortexChance:.22,forcedVortexPlays:5,counterRetreatMs:10000});
export const startsRaidLv2=raid=>raid?.competitive===true && raid.crimson!==true && raid.level===2;
const active=e=>e?.state==='pending';
const suits={rightEye:'wand',leftEye:'sword',rightArm:'cup',leftArm:'coin'};
const make=(c,kind,extra={})=>({kind,sequence:++c.sequence,state:'pending',previewing:false,...extra});
const eyes=c=>make(c,'eyes',{lastRound:c.round+1,eyes:[]});
const arms=(c,rng)=>make(c,'arms',{lastRound:c.round+1,target:rng()<.5?'rightArm':'leftArm'});
const canCue=raid=>!raid?.finale&&raid?.competition?.jp!=='active';
export const raidLv2IsSubmerged=raid=>active(raid?.competition?.lv2?.vortex)&&canCue(raid);
export const raidLv2OilRate=raid=>raidLv2IsSubmerged(raid)?2:1;
export function startLevelTwoRound(room,c,rng){
  if(room.raid.levelTwoRules!==1)return;
  const s=c.lv2??={successes:0,moves:0};
  s.successes=0;s.moves=0;
  if(s.opening?.through<c.round)delete s.opening;
  if(!canCue(room.raid)){
    for(const k of ['primary','wave','vortex','forceVortex','stagger','rushExtraMs','opening','stock'])delete s[k];
    s.hadCue=false;return;
  }
  for(const k of ['primary','wave','vortex'])if(!active(s[k]))delete s[k];
  const forced=!!s.forceVortex&&room.raid.levelTwoTactics===1;
  if(forced){delete s.stock;delete s.opening;}
  if(!s.vortex&&(s.forceVortex||c.round>1&&rng()<RAID_LV2_TUNING.vortexChance))
    s.vortex=make(c,'undertow',{moves:forced?RAID_LV2_TUNING.forcedVortexPlays:RAID_LV2_TUNING.vortexMoves,
      ...(forced?{crewOnly:true}:{})});
  delete s.forceVortex;
  if(!s.primary&&!s.wave&&!s.vortex&&c.round>1){
    s.primary=s.lastPrimary==='eyes'?arms(c,rng):eyes(c);
    s.lastPrimary=s.primary.kind;
  }
  s.hadCue=['primary','wave','vortex'].some(k=>active(s[k]));
}
export function recordLevelTwoMove(room,c,events,play,{eight=false,five=false,random=Math.random}={}){
  const s=c.lv2;
  if(!s||!canCue(room.raid))return [];
  const has=t=>events.some(e=>e.type===t);
  const turn=!!play||events.some(e=>['play','pass','cede'].includes(e.type));
  const submerged=raidLv2IsSubmerged(room.raid), priorStagger=s.stagger;
  const p=s.primary,w=s.wave,v=s.vortex, stopped=[];
  if(submerged)for(const e of events)e.raidSubmerged=true;
  const counter=e=>{e.state='great';s.successes++;stopped.push(e.kind);};
  const white=!!play&&play.cards.some(c=>c.major&&suitsOf(c).length===0);
  if(play){
    const color=key=>play.cards.some(card=>!card.major&&card.suit===suits[key]);
    if(active(p)){
      if(p.kind==='eyes'){
        for(const eye of ['rightEye','leftEye'])if(color(eye)&&!p.eyes.includes(eye))p.eyes.push(eye);
        if(p.eyes.length===2){counter(p);s.stagger={clears:0};}
      }else if(p.kind==='arms'&&color(p.target)){
        counter(p);s.stagger={clears:0};
      }else if(p.kind==='rush'&&(eight||five)){
        counter(p);s.rushExtraMs=0;s.stagger={clears:0};
      }
    }
    if(active(w)&&play.cards.some(c=>c.num===5)&&has('skip'))counter(w);
    if(active(v)&&(play.cards.some(c=>c.major&&c.num===20)||(play.cards.every(c=>c.num===11)&&has('back'))))counter(v);
    if(priorStagger&&!submerged&&white){
      play.raidLv2Followup=true;
      if(play.kind==='normal')play.raidLv2PursuitOnly=true;
    }
  }
  if(stopped.length)openBroadside(s,c.round,room);
  if(room.raid.levelTwoTactics===1&&stopped.includes('undertow')){
    // The accepted counter surfaces the boss first; only its follow-up shot lands.
    delete play.raidSubmerged;
    play.raidBroadside=true;
    play.raidLv2PursuitOnly=true;
    play.raidLv2Followup=true;
  }
  if(room.raid.levelTwoTactics===1&&stopped.some(k=>['eyes','arms','rush'].includes(k)))
    c.tacticalRetreat=Math.max(c.tacticalRetreat??0,RAID_LV2_TUNING.counterRetreatMs);
  markBroadside(room,s,c.round,play,events,submerged,white&&!stopped.length);
  if(priorStagger&&s.stagger===priorStagger&&has('clear')&&++s.stagger.clears>=2)delete s.stagger;
  if(active(v)&&turn&&(!v.crewOnly||play)&&--v.moves<=0)v.state='missed';
  if(turn)s.moves++;
  // Once a dive ends, the same deal can still surface its first main cue.
  if(room.match.round.phase!=='over'&&!s.primary&&!active(s.wave)&&!active(s.vortex)&&
      turn&&s.moves>=RAID_LV2_TUNING.firstCueMoves){
    s.primary=s.lastPrimary==='eyes'?arms(c,random):eyes(c);
    s.lastPrimary=s.primary.kind;s.hadCue=true;
  }
  return stopped;
}
export function finishLevelTwoRound(room,c,waveOilMs){
  const s=c.lv2;
  if(!s||!canCue(room.raid))return;
  if(s.hadCue&&s.successes===0&&!active(s.vortex))s.forceVortex=true;
  const p=s.primary,w=s.wave;
  if(active(w)&&c.round>=w.lastRound){w.state='missed';c.oilDelta=(c.oilDelta??0)-waveOilMs;}
  if(active(p)&&p.lastRound!=null&&c.round>=p.lastRound){
    if(p.kind==='eyes'){s.primary=make(c,'rush');s.rushExtraMs=RAID_LV2_TUNING.rushExtraMs;}
    else if(p.kind==='arms'){p.state='missed';s.wave=make(c,'wave',{lastRound:c.round+2});}
  }
  delete s.stagger;
}
export function spendLevelTwoRush(raid,spent){
  const s=raid?.competition?.lv2;
  if(!s||!active(s.primary)||s.primary.kind!=='rush')return 0;
  s.rushExtraMs=Math.max(0,(s.rushExtraMs??0)-(spent??0));
  if(!s.rushExtraMs)s.primary.state='missed';
  return s.rushExtraMs;
}
export const levelTwoRushMs=raid=>canCue(raid)?raid?.competition?.lv2?.rushExtraMs??0:0;
export function levelTwoEncounterView(c){
  const s=c.lv2;
  if(!s)return null;
  const list=[s.vortex,s.wave,s.primary];
  const e=list.find(active)??list.filter(Boolean).sort((a,b)=>b.sequence-a.sequence)[0];
  if(!e)return null;
  return {kind:e.kind,state:e.state,round:c.round,id:e.sequence,lv2:true,
    ...(e.eyes?{eyes:e.eyes}:{}),...(e.target?{target:e.target}:{}),
    ...(active(s.wave)&&s.wave!==e?{wavePending:true}:{}),
    ...(active(s.primary)&&s.primary!==e?{other:s.primary.kind,otherTarget:s.primary.target,otherEyes:s.primary.eyes}:{}),
    ...(s.stagger?{stagger:true}:{})};
}
