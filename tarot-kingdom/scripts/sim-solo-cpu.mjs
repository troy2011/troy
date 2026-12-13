// Offline regression sample, not estimates of human player win rates. Run:
// node scripts/sim-solo-cpu.mjs [matches per cell, multiple of 12] [1000,1200,1300] [3,4]
import assert from 'node:assert/strict';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
import * as R from '../public/js/kingdomTable/rules.js';
import { createMatch } from '../public/js/kingdomTable/match.js';
import { startPoolRound, syncHanPool, settlePoolRound } from '../public/js/kingdomTable/roundPool.js';
import { soloCpuRatings, SOLO_CPU_POLICY, cpuActionRating } from '../server/cpu-calibration.mjs';
const count = Number(process.argv[2] || 120), targets=(process.argv[3]||'1000,1200,1300').split(',').map(Number);
assert.ok(Number.isInteger(count)&&count>0&&count%12===0);
const rng = seed => () => { seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296; };
const fork = (i,salt) => rng((Math.imul(0x9e3779b1,i+12989)^salt)>>>0);
// Snapshot of v112's ENTRY, LEARNING and EXPERT lineups, before shuffle.
const old = {3:{1000:[880,1040],1200:[930,1040],1300:[1140,1140]},
             4:{1000:[870,960,1060],1200:[880,980,1070],1300:[1140,1140,1140]}};
function run(i,seats,center,mode) {
  const pick = fork(i,0x18ab423), deckRng = fork(i,0x9308d71), p = i%seats;
  const list = mode === 'new' ? soloCpuRatings(center,seats,pick) : [...old[seats][center]];
  if(mode==='old')for(let i=list.length-1;i>0;i--){const j=Math.floor(pick()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  const room = mode === 'new' ? {cpuPolicy:SOLO_CPU_POLICY} : {};
  const bots=Array.from({length:seats},(_,seat)=>seat===p?{id:'proxy',rating:1000}:{rating:list.shift()});
  const perSeat=bots.map((_,seat)=>fork(i,Math.imul(seat+1,0x8627cbb)));
  const match = createMatch({players:seats,rng:deckRng});
  while(!match.over){
    const st=startPoolRound(match);
    for(let steps=0;st.phase!=='over';steps++){
      assert.ok(steps<3000);const seat=st.turn, random=perSeat[seat];
      const a=chooseAction(st,seat,{rating:cpuActionRating(room,bots[seat],random),random});
      const res=a.type==='play'?R.play(st,seat,a.ids,a.kind):(['pass','cede','draw'].includes(a.type)?R[a.type](st,seat):R[a.type](st,seat,a.id));
      assert.equal(res.ok,true,JSON.stringify(a));syncHanPool(match);
    }
    settlePoolRound(match);
  }
  assert.equal(match.chips.reduce((a,b)=>a+b,0),seats*1000);
  const us=match.chips[p], others=match.chips.filter((_,j)=>j!==p), best=Math.max(...match.chips);
  return [us===best?1/match.chips.filter(c=>c===best).length:0,others.reduce((n,c)=>n+(us>c?1:us===c?.5:0),0)/others.length];
}
for(const seats of (process.argv[4]||'3,4').split(',').map(Number))for(const center of targets){
  const runs={old:[],new:[]};
  for(let i=0;i<count;i++)for(const mode of ['old','new'])runs[mode].push(run(i,seats,center,mode));
  const out=v=>Math.round(v*1000)/10,avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const result={seats,center,count};
  for(const [key,values] of Object.entries(runs))result[key]={firstPct:out(avg(values.map(a=>a[0]))),pairPct:out(avg(values.map(a=>a[1])))};
  const differences=runs.new.map((b,i)=>b[0]-runs.old[i][0]),mu=avg(differences);
  result.deltaFirstPp=out(mu);result.paired95HalfWidthPp=out(1.96*Math.sqrt(differences.reduce((s,v)=>s+(v-mu)**2,0)/((count-1)*count)));
  console.log(JSON.stringify(result));
}
