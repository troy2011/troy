// Same shuffled decks, pilot seat and first dealer for each of the three full
// matches in a block. Compare each pilot against three identical Admirals.
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import {createMatch} from '../public/js/kingdomTable/match.js';
import {startPoolRound,syncHanPool,settlePoolRound} from '../public/js/kingdomTable/roundPool.js';
import {chooseCrewAction} from '../server/crew-ai.mjs';
import {SOLO_CPU_POLICY} from '../server/cpu-calibration.mjs';
import {getCpuRosterEntry} from '../public/js/kingdomTable/cpuRoster.js';
const count=Number(process.argv[2]||128), offset=Number(process.argv[3]||0);
assert.ok(Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(offset)&&offset>=0);
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const policies=['admiral','fishman-veteran','skeleton-zombie'];
const rows=[],timings=Object.fromEntries(policies.map(p=>[p,[]]));
function simulate(i,policy) {
    const seed=Math.imul(i+89719,0x9e3779b1)>>>0, pilot=i%4, rand=rng(seed^0x1087dcab);
    const room={cpuPolicy:SOLO_CPU_POLICY,members:Array.from({length:4},(_,p)=>{
        const entry=getCpuRosterEntry(p===pilot?policy:'admiral');return {id:null,cpuRosterId:entry.id,rating:entry.rating};
    })};
    const match=createMatch({players:4,rng:rng(seed^0x1932971)});
    match.dealer=Math.floor(i/4)%4;
    let steps=0;
    while(!match.over){
        const r=startPoolRound(match);
        while(r.phase!=='over'){
            assert.ok(++steps<3500);
            const p=r.turn,start=p===pilot?performance.now():0,a=chooseCrewAction(r,p,room,rand);
            if(p===pilot) timings[policy].push(performance.now()-start);
            const res=a.type==='play'?R.play(r,p,a.ids,a.kind):R[a.type](r,p,a.id);
            assert.ok(res.ok,JSON.stringify({i,p,policy,a}));syncHanPool(match);
        }
        settlePoolRound(match);
    }
    assert.equal(match.chips.reduce((a,b)=>a+b,0),4000);
    const others=match.chips.filter((_,p)=>p!==pilot),mine=match.chips[pilot];
    return {win:Number(mine>Math.max(...others)),comparisons:others.reduce((v,c)=>v+(mine>c?1:mine===c?.5:0),0)/3};
}
for(let i=offset;i<offset+count;i++)rows.push(policies.map(p=>simulate(i,p)));
const mean=v=>v.reduce((x,y)=>x+y,0)/v.length;
const values=(a,x)=>rows.map(r=>r[a][x]);
const delta=(a,b,x)=>{const d=values(a,x).map((v,i)=>v-rows[i][b][x]),m=mean(d);
    return {pp:100*m,paired95HalfWidthPp:196*Math.sqrt(d.reduce((n,v)=>n+(v-m)**2,0)/((count-1)*count))};};
console.log(JSON.stringify({count,offset,policies,pilotFirsts:policies.map((_,k)=>values(k,'win').reduce((a,b)=>a+b)),meanOpponentPoints:policies.map((_,k)=>mean(values(k,'comparisons'))),
    decisionMs:Object.fromEntries(policies.map(p=>{const times=timings[p].sort((a,b)=>a-b);
        return [p,{p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],max:times.at(-1)}];})),
    pairedFirstPlaceDifferences:[[1,0],[2,0],[2,1]].map(([a,b])=>delta(a,b,'win')),
    ...(process.env.CREW_SIM_ROWS?{rows}: {})}));
