// Local, reproducible HTTP + isolated SQLite trial. Usage:
// node scripts/raid-playtest.mjs count thinkSeconds humans firstSeed output standard|cue
import assert from 'node:assert/strict';

import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {handleApi} from '../server/api.mjs';

function setup(initialWins=10) {
  const db=new DatabaseSync(':memory:');
  for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())
    db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  const addWins=(start,end)=>{
    for(let n=start;n<=end;n++)db.prepare('INSERT INTO kraken_encounters VALUES(?,?,1)').run('hunter-'+n%3,'win-'+n);
  };
  addWins(1,initialWins);
  let now=BASE;

  const api={prepare(query){
    return {bind(...values){this.values=values;return this;}, execute(method){
      const args=this.values??[];
      return db.prepare(query)[method](...(query.includes('?1')?[Object.fromEntries(args.map((v,i)=>['?'+(i+1),v]))]:args));
    },first(){return this.execute('get')??null;},all(){return {results:this.execute('all')};},run(){
      return this.execute('run');
    },batchResult(){
      return /^SELECT/i.test(query.trim())?this.all():{meta:{changes:Number(this.run().changes)}};
    }};
  },async batch(statements){
    db.exec('BEGIN');
    try{
      const result=statements.map(s=>s.batchResult());
      db.exec('COMMIT');return result;
    }catch(error){db.exec('ROLLBACK');throw error;}
  }};
  const call=async (user,path,body,extra={})=>{
    const r=await handleApi(new Request('https://game.example/api'+path,{
      method:body?'POST':'GET',headers:{origin:'https://game.example'},body:body?JSON.stringify(body):undefined
    }),api,{identity:user?{id:user,provider:'chatgpt'}:null,raidPreview:true,raidNow:()=>now,...extra});
    return {statusCode:r.status,...await r.json()};
  };
  const stored=code=>JSON.parse(db.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  return {db,call,stored,setTime:x=>{now=x}};
}
import {chooseAction} from '../public/js/kingdomTable/ai.js';
import {deathSwapCanChoose,listMoves,play,numberKey} from '../public/js/kingdomTable/rules.js';
import {viewRoom} from '../server/game.mjs';

const BASE=Date.parse('2026-12-07T14:59:00Z');
let now=BASE;
Date.now=()=>now;
function rng(seed){return ()=>{let t=seed+=0x6d2b79f5;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
let nr=rng(1),pr=rng(2);
Math.random=()=>pr();
Object.defineProperty(crypto,'getRandomValues',{value:a=>{for(let i=0;i<a.length;i++)a[i]=(nr()*2**32)>>>0;return a}});
function catalog(o,r){const p=r.encounterPlan;if(p?.dynamic)o.events[p.id]={id:p.id,kind:p.kind,state:p.state,round:p.round,enemy:p.enemy??false,early:p.early??false}}
// Optional, forecast-aware proxy: only the viewer's visible cue and legal cards
// determine the candidate. The engine dry-runs actions to confirm their effects.
function pilot(room,view,seat,policy){
  const baseline=chooseAction(view.match.round,0,{rating:1100,random:pr});
  const cue=view.raid?.encounter, jp=view.raid?.jackpot;
  if(policy!=='cue'||room.match.round.phase!=='play'||
      !(cue&&['pending','partial'].includes(cue.state))&&jp?.state!=='pending')return baseline;
  const choices=listMoves(view.match.round,0);
  let best, most=0;
  for(const m of choices){
    const ids=m.cards.map(c=>c.id);
    const round=structuredClone(room.match.round), before=round.events.length;
    if(!play(round,seat,ids,m.type).ok)continue;
    const generated=round.events.slice(before);
    const role=m.type==='role'||m.type==='call';
    const cut=m.type==='normal'&&m.cards.every(c=>c.num===8&&!c.major)&&generated.some(e=>e.type==='cut'||e.type==='clear'&&e.by===seat);
    const back=m.type==='normal'&&m.cards.every(c=>c.num===11)&&generated.some(e=>e.type==='back'&&e.on);
    const lock=generated.find(e=>e.type==='lock');
    const skip=generated.find(e=>e.type==='skip');
    const won=generated.some(e=>e.type==='win'&&e.by===seat);
    let w=0;
    if(jp?.state==='pending'&&(jp.lastMark==='role'?(cut||back||lock):jp.lastMark?role:(role||cut||back||lock)))w+=10;
    if(cue&&['pending','partial'].includes(cue.state)){
      const partial=cue.state==='pending'?1:0;
      w+=({
        surge:cut?3:role?partial:0, current:back?3:role?partial:0, school:lock?.suit===cue.suit?3:lock?partial:0,
        eye:m.type==='call'?3:role?partial:0, bell:skip?.count>=2?3:skip?partial:0,
        gold:m.type==='normal'&&m.cards.length>1&&m.cards.every(c=>numberKey(c)===numberKey(m.cards[0]))?(m.cards.length===3?3:partial):0,
        lamps:cue.state==='pending'?1:0, still:won?(role?3:partial):0,
      })[cue.kind]??0;
    }
    if(w>most){most=w;best={type:'play',kind:m.type,ids};}
  }
  return best??baseline;
}
async function tour(seed,nh,ms,policy){
 now=BASE;nr=rng(seed);pr=rng((seed^348126)>>>0);
 const f=setup();f.setTime(now);
 const init=await f.call('H0','/kraken-raid',nh===1?{}:{mode:'coop'});assert.equal(init.statusCode,200,init.error);
 const path='/rooms/'+init.code;
 const call=(u,op,p={})=>f.call(u,path+'/'+op,{actionId:crypto.randomUUID(),...p});
 if(nh===4){for(let i=1;i<4;i++)assert.equal((await call('H'+i,'join')).statusCode,200);const v=await f.call('H0',path);const s=await call('H0','start',{revision:v.revision});assert.equal(s.statusCode,200,s.error)}
 let steps=0,stats={events:{}},auto=0,moves=0;

 for(;;){
  const pre=f.stored(init.code);catalog(stats,pre.raid);
  if(pre.status==='finished'){
   const runs=f.db.prepare('SELECT user_id,cannon_damage,oil_spent_ms,multiplier FROM kraken_raid_runs ORDER BY user_id').all();
   const ws=f.db.prepare('SELECT user_id,gold FROM avatar_wallets ORDER BY user_id').all();
   const z={seed,nh,ms,steps,moves,auto,events:Object.values(stats.events),realBest:pre.raid.rewardPoints??0,oil:pre.raid.oil.filter(v=>v!==null),timeOut:!!pre.raid.clockExpired,runs,ws,wall:now-BASE,jp:pre.raid.jackpot??null,jpPoints:pre.raid.jackpotPoints??0,jpDrawn:pre.raid.heat.jpDrawn??false};f.db.close();return {...z,policy};
  }
  if(++steps>1300)throw new Error('max steps '+JSON.stringify([pre.turnAt,pre.raid.clock,now,pre.match.round.phase,pre.match.round.turn]));
  const rev=f.db.prepare('SELECT revision FROM rooms WHERE code=?').get(init.code).revision;
  const r=pre.match.round;let seat=r.turn,who='H0',op,action;
  if(r.phase==='deathSwap')seat=pre.members.findIndex((m,i)=>m.id&&pre.raid.oil[i]!==0&&deathSwapCanChoose(r,i));
  const hostLive=pre.members.find((m,i)=>m.id&&pre.raid.oil[i]!==0)?.id??'H0';
  if(r.phase==='over'){op='next';who=hostLive;now+=50}
  else if(seat>=0&&pre.members[seat].id&&pre.raid.oil[seat]!==0){
   who=pre.members[seat].id;
   const v=viewRoom(pre,who,rev,undefined,now);
   op='action';action=pilot(pre,v,seat,policy);if(action.type==='deathSwap')action.window=v.deathSwapWindow;
   now=Math.max(now,pre.raid.clock.anchorMs??now)+ms;
   moves++;
  }else{
   who=hostLive;op='tick';now=Math.max(now+50,pre.turnAt+(pre.cpuPlan?.delay??1200)+2);auto++;
  }
  f.setTime(now);const v=await call(who,op,{revision:rev,action});
  if(v.statusCode===409&&v.error?.includes('更新'))continue;
  assert.equal(v.statusCode,200,JSON.stringify({op,phase:r.phase,seat,who,action,err:v.error}));

 }
}
const [num='2',secs='4',mode='1',start='14000',out='/tmp/raid-playtest.json',policy='standard']=process.argv.slice(2);const trials=[];
for(let i=0;i<Number(num);i++){trials.push(await tour(Number(start)+i,Number(mode),Number(secs)*1000,policy));if(i===0||i%10===9){console.error('done',i+1,'/',num,'steps',trials.at(-1).steps);writeFileSync(out,JSON.stringify(trials))}}
writeFileSync(out,JSON.stringify(trials));
