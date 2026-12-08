import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import {chooseAction} from '../public/js/kingdomTable/ai.js';
import {chooseKrakenAction} from '../public/js/kingdomTable/krakenAI.js';
import {createMatch} from '../public/js/kingdomTable/match.js';
import {startPoolRound,syncHanPool,settlePoolRound} from '../public/js/kingdomTable/roundPool.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const count=Number(process.argv[2]||120), offset=Number(process.argv[3]||0), proxy=process.argv[4]||'admiral';
const timings=[];
function run(i,crimson){
  const seed=(Math.imul(i+12989,0x9e3779b1))>>>0;
  const random=rng(seed^0x8627cbb), match=createMatch({players:4,rng:rng(seed^0x9308d71)});
  match.dealer=i%4;
  let steps=0;
  while(!match.over){
    const s=startPoolRound(match);
    while(s.phase!=='over'){
      assert.ok(++steps<3500);
      const p=s.turn, t=performance.now();
      const a=p===0 && proxy==='admiral' ? chooseAction(s,p,{rating:1300,random})
        : chooseKrakenAction(s,p,{crimson:p!==0&&crimson});
      if(crimson&&p!==0) timings.push(performance.now()-t);
      const res=a.type==='play'?R.play(s,p,a.ids,a.kind):['pass','cede','draw'].includes(a.type)?R[a.type](s,p):R[a.type](s,p,a.id);
      assert.equal(res.ok,true,JSON.stringify({i,p,a}));syncHanPool(match);
    }
    settlePoolRound(match);
  }
  assert.equal(match.chips.reduce((a,b)=>a+b,0),4000);
  return Number(match.chips[0]>Math.max(...match.chips.slice(1)));
}
const n=[0,0], diffs=[];
for(let i=offset;i<offset+count;i++){
  const a=run(i,false),b=run(i,true);n[0]+=a;n[1]+=b;diffs.push(b-a);
}
const delta=(n[1]-n[0])/count;
const half=1.96*Math.sqrt(diffs.reduce((s,v)=>s+(v-delta)**2,0)/((count-1)*count));
timings.sort((a,b)=>a-b);
console.log(JSON.stringify({count,offset,proxy,normalWins:n[0],crimsonWins:n[1],deltaPp:delta*100,paired95HalfWidthPp:half*100,
  decisionP95ms:timings[Math.floor(timings.length*.95)],decisionP99ms:timings[Math.floor(timings.length*.99)],decisionMaxMs:timings.at(-1)}));
