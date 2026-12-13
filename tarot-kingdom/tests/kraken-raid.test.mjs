import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {handleApi} from '../server/api.mjs';
import {serveRaidGuide} from '../server/raid-guide.mjs';
import {raidDamage,creditRaidCannon} from '../server/kraken-raid.mjs';

function setup(initialWins=10,competition=false,throughV185=false) {
  const db=new DatabaseSync(':memory:');
  for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')&&(!throughV185||!f.startsWith('0025_'))).sort())
    db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  const addWins=(start,end)=>{
    for(let n=start;n<=end;n++)db.prepare('INSERT INTO kraken_encounters VALUES(?,?,1)').run('hunter-'+n%3,'win-'+n);
  };
  addWins(1,initialWins);
  let now=Date.parse('2026-12-07T14:59:00Z');
  let failBatch=false;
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
      const result=statements.map((s,index)=>{
        const r=s.batchResult();
        if(failBatch&&index===1){failBatch=false;throw new Error('Injected failure');}
        return r;
      });
      db.exec('COMMIT');return result;
    }catch(error){db.exec('ROLLBACK');throw error;}
  }};
  const call=async (user,path,body,extra={})=>{
    const r=await handleApi(new Request('https://game.example/api'+path,{
      method:body?'POST':'GET',headers:{origin:'https://game.example'},body:body?JSON.stringify(body):undefined
    }),api,{identity:user?{id:user,provider:'chatgpt'}:null,raidPreview:true,raidCompetition:competition,raidNow:()=>now,raidDamageRandom:()=>.5,...extra});
    return {statusCode:r.status,...await r.json()};
  };
  const stored=code=>JSON.parse(db.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
  const put=room=>db.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(room),room.code);
  function finalMove(view,openingChips) {
    const r=stored(view.code), round=r.match.round;
    // Drive an actual last-card action through the production validator/settlement.
    round.phase='play';round.players[0].hand=[{id:'test-final',num:7,suit:0,major:false}];
    round.turn=0;round.field={plays:[]};
    round.passed=[];round.trashBy=null;round.giveTo=null;round.lockSuit=null;
    if(r.raid){
      const seat=1;
      openingChips[0]+=openingChips[seat]-1;openingChips[seat]=1;
      round.players[seat].hand=[{id:'fixture-last-opponent',num:6,suit:1,major:false}];
    }else r.match.played=r.match.rounds*r.match.rules.maxRoundsFactor-1;
    r.match.lastResult=null;r.match.over=false;r.match.chips.splice(0,4,...openingChips);
    put(r);
    return {revision:view.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids:['test-final']}};
  }
  function openingMove(view,{big=false,keep=true}={}) {
    const r=stored(view.code), round=r.match.round;
    const nums=big?[3,4,5,6,7]:[8];
    const cards=nums.map((num,i)=>({id:'test-'+num,num,suit:i%4,major:!big}));
    round.phase='play';round.players[0].hand=keep?[...cards,{id:'spare',num:13,suit:2,major:false}]:cards;
    round.turn=0;round.field={plays:[]};
    round.passed=[];round.trashBy=null;round.giveTo=null;round.lockSuit=null;
    round.cut=false;round.back=false;round.events=[];round.lastPlay=null;round.openingWin=null;
    put(r);
    return {revision:view.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:big?'role':'normal',ids:cards.map(c=>c.id)}};
  }
  return {db,api,call,stored,put,addWins,finalMove,openingMove,setTime:x=>{now=x;},failNext:()=>{failBatch=true;}};
}
const raid='/kraken-raid';

test('raid codes reject the biased tail, retry occupied codes and retain leading zeros',async(t)=>{
  const f=setup();
  try{
    const occupied='999999';
    f.db.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,0)').run(occupied,'previous','{}');
    const values=[0xffffffff,4_293_999_999,123];
    const original=crypto.getRandomValues.bind(crypto);
    t.mock.method(crypto,'getRandomValues',array=>{
      if(values.length&&array instanceof Uint32Array&&array.length===1){array[0]=values.shift();return array;}
      return original(array);
    });
    const lobby=await f.call('new-raid-captain',raid,{mode:'coop'});
    assert.equal(lobby.code,'000123');assert.equal(values.length,0);
    assert.equal(f.db.prepare('SELECT mutation FROM rooms WHERE code=?').get(occupied).mutation,'previous');
    assert.equal((await f.call('crew','/rooms/000123/join',{actionId:crypto.randomUUID()})).code,'000123');
    const solo=await f.call('solo-captain',raid,{mode:'solo'});
    assert.match(solo.code,/^[0-9]{6}$/);
  }finally{f.db.close();}
});

test('a saved alphanumeric raid accepts its old invite and resumes with the original code',async()=>{
  const f=setup();
  try{
    const lobby=await f.call('legacy-host',raid,{mode:'coop'});
    const room=f.stored(lobby.code),code='RAJD27';
    room.code=code;
    f.db.prepare('UPDATE rooms SET code=?,state=? WHERE code=?').run(code,JSON.stringify(room),lobby.code);
    const path='/rooms/'+code;
    const joined=await f.call('legacy-guest',path+'/join',{actionId:crypto.randomUUID()});
    assert.equal(joined.code,code);
    const started=await f.call('legacy-host',path+'/start',{revision:joined.revision,actionId:crypto.randomUUID(),fillCpu:true});
    assert.equal(started.status,'playing');
    assert.equal((await f.call('legacy-guest',raid,{mode:'coop'})).code,code);
    assert.equal((await f.call('legacy-host',path)).code,code);
  }finally{f.db.close();}
});


test('ship bonus applies to accumulated shots',()=>{
  assert.equal(raidDamage(120,110),132);
  assert.equal(raidDamage(0,110),0);
  assert.equal(raidDamage(1,200),2);assert.equal(raidDamage(3,200),6);
});

test('the community unlocks one raid for every ten unique ordinary Kraken wins',async t=>{
  const f=setup(9);t.after(()=>f.db.close());
  f.db.prepare("INSERT INTO kraken_encounters VALUES('A','unfinished',0),('A','legacy-crimson',1),('B','win-1',1)").run();
  f.db.prepare("INSERT INTO crimson_kraken_encounters VALUES('A','red-win',1),('A','legacy-crimson',1)").run();
  const quiet=await f.call('A',raid);
  assert.equal(quiet.waiting,true);assert.equal(quiet.day,null);
  assert.equal((await f.call('A',raid,{})).statusCode,409);
  f.addWins(10,10);
  const [a,b]=await Promise.all([f.call('A',raid),f.call('B',raid)]);
  assert.equal(a.day,'raid-lv-1');assert.equal(a.closesAt,b.closesAt);
  for(const key of ['normalDefeats','nextMilestone','winsPerRaid','crimsonDefeats','nextCrimsonMilestone','queued','milestone']){
    assert.ok(!(key in quiet)&&!(key in a),key+' is not public');
  }
  assert.equal((await f.call('A',raid+'?day=raid-10')).statusCode,404);
  assert.equal(a.callerName,undefined,'legacy victories never guess a name');
  const voyage=await f.call('A',raid,{});
  f.setTime(Date.parse('2026-12-07T15:01:00Z'));
  assert.equal((await f.call('A',raid,{})).code,voyage.code,'midnight is not a new raid');
  f.addWins(11,20);
  assert.equal((await f.call('B',raid)).day,'raid-lv-1','do not replace an active boss');
  f.db.prepare("UPDATE kraken_raid_runs SET cannon_damage=15000 WHERE code=?").run(voyage.code);
  const next=await f.call('B',raid);
  assert.equal(next.day,'raid-lv-2');assert.equal(next.totalDamage,0);assert.equal(next.level,2);assert.equal(next.maxHp,20000);
  assert.equal((await f.call('A',raid+'?day=raid-lv-1')).totalDamage,15000);
  assert.notEqual((await f.call('A',raid,{})).code,voyage.code);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_milestones').get().n,2);
});

test('a genuine tenth ordinary defeat opens the raid in the same accepted room write',async t=>{
  const f=setup(9);t.after(()=>f.db.close());
  const player='normal-boss-winner';
  await f.call(player,'/me');
  f.db.prepare("UPDATE profiles SET rating=1300,name=? WHERE user_id=?").run('キャプテン・レイ',player);
  const room=await f.call(player,'/rooms',{ratedCpu:true,seats:3});
  const path='/rooms/'+room.code;
  const started=await f.call(player,path+'/start',{actionId:crypto.randomUUID(),revision:room.revision,fillCpu:true},{christmasRandom:()=>.99});
  assert.equal(started.statusCode,200,started.error);
  assert.equal(f.stored(room.code).kraken,true);
  assert.equal(f.stored(room.code).crimsonKraken,undefined);
  const move=f.finalMove(started,[2998,1,1]);
  f.failNext();
  assert.equal((await f.call(player,path+'/action',move)).statusCode,503);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_callers').get().n,0);
  const later='queued-captain';
  await f.call(later,'/me');
  f.db.prepare("UPDATE profiles SET rating=1300,name=? WHERE user_id=?").run('ミナ',later);
  const second=await f.call(later,'/rooms',{ratedCpu:true,seats:3});
  const secondPath='/rooms/'+second.code;
  const secondStart=await f.call(later,secondPath+'/start',{actionId:crypto.randomUUID(),revision:second.revision,fillCpu:true},{christmasRandom:()=>.99});
  const finished=await f.call(player,path+'/action',move);
  assert.equal(finished.status,'finished',finished.error);
  assert.equal(f.db.prepare('SELECT threshold FROM kraken_raid_milestones').get().threshold,10);
  assert.equal(f.db.prepare('SELECT display_name FROM kraken_raid_callers').get().display_name,'キャプテン・レイ');
  f.db.prepare("UPDATE profiles SET name='Renamed' WHERE user_id=?").run(player);
  const entrance=await f.call('another-viewer',raid+'?entrance=1');
  assert.equal(entrance.open,true);
  assert.equal(entrance.callerName,'キャプテン・レイ');
  assert.deepEqual(Object.keys(entrance).sort(),['callerName','closesAt','crimson','level','open','statusCode']);
  assert.equal((await f.call('another-viewer',raid)).callerName,'キャプテン・レイ');
  assert.equal((await f.call('another-viewer',raid+'?entrance=1',null,{raidPreview:false})).statusCode,404);
  assert.equal((await f.call(player,path+'/action',move)).status,'finished');
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_milestones').get().n,1);
  f.addWins(11,15);
  // Two ranked players yield six wins for the next target (10+6).
  // A regular encounter already underway may finish, but new ones cannot appear.
  const secondFinish=await f.call(later,secondPath+'/action',f.finalMove(secondStart,[2998,1,1]));
  assert.equal(secondFinish.status,'finished');
  assert.equal((await f.call('another-viewer',raid+'?entrance=1')).callerName,'キャプテン・レイ');
  f.setTime(entrance.closesAt+1);
  assert.equal((await f.call('another-viewer',raid+'?entrance=1')).callerName,'ミナ');
});

test('next normal raid pins three times the live ranked player count and preserves the active raid',async t=>{
  const f=setup(20);t.after(()=>f.db.close());
  f.db.prepare('UPDATE kraken_raid_launch SET baseline_threshold=10 WHERE id=1').run();
  const addProfile=(id,games)=>f.db.prepare('INSERT INTO profiles(user_id,name,games) VALUES(?,?,?)').run(id,id,games);
  for(let n=1;n<=6;n++)addProfile('ranked-'+n,1);
  addProfile('old-peak',0);
  f.db.prepare("INSERT INTO rating_results VALUES('rating-fixture','old-peak',1000,1010)").run();
  addProfile('unranked',0);
  addProfile('hidden',1);
  const options={hiddenLeaderboardProfileId:'hidden'};
  const [board,open]=await Promise.all([f.call('reader','/rating-leaderboard',null,options),f.call('reader',raid,null,options)]);
  assert.equal(board.entries.length,7);
  assert.deepEqual([open.level,open.maxHp,open.hp,open.closed],[1,15000,15000,false]);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_normal_targets').get().n,0);
  f.addWins(21,30);
  assert.equal((await f.call('reader',raid,null,options)).day,'raid-lv-1');
  f.setTime(open.closesAt);
  const closed=await f.call('reader',raid,null,options);
  assert.deepEqual([closed.day,closed.outcome],['raid-lv-1','fallen']);
  assert.equal(f.db.prepare('SELECT next_threshold FROM kraken_raid_normal_targets WHERE previous_threshold=20').get().next_threshold,41);
  addProfile('joins-later',1);
  f.addWins(31,40);
  assert.equal((await f.call('reader',raid,null,options)).day,'raid-lv-1');
  f.addWins(41,41);
  const fresh=await f.call('reader',raid,null,options);
  assert.deepEqual([fresh.day,fresh.maxHp,fresh.hp,fresh.crimson],['raid-lv-2',20000,20000,false]);
  assert.equal(f.db.prepare('SELECT MAX(threshold) threshold FROM kraken_raid_milestones').get().threshold,41);
  assert.ok(!JSON.stringify(fresh).includes('nextThreshold'));
});

test('isolated preview, simultaneous entry, pause/resume, and immutable ship',async t=>{
  const f=setup(); t.after(()=>f.db.close());
  assert.equal((await f.call('A',raid,{}, {raidPreview:false})).statusCode,404);
  assert.equal((await f.call(null,raid)).statusCode,401);
  await f.call('A','/me');
  f.db.prepare("INSERT INTO ship_ownership(user_id,ship_id,mutation,applied) VALUES('A','dutchman','test',1)").run();
  f.db.prepare("INSERT INTO ship_loadouts VALUES('A','dutchman')").run();
  const [a,b]=await Promise.all([f.call('A',raid,{}),f.call('A',raid,{damage:999999})]);
  assert.equal(a.statusCode,200);assert.equal(a.code,b.code);
  assert.equal(a.raid.multiplier,undefined);assert.equal(a.raid.damage,0);
  assert.equal(f.db.prepare('SELECT multiplier FROM kraken_raid_runs WHERE code=?').get(a.code).multiplier,200);
  assert.equal(a.members.length,4);assert.equal(a.members[0].shipId,'dutchman');
  assert.equal((await f.call('B','/rooms/'+a.code)).statusCode,403);
  assert.equal((await f.call('A','/rooms/'+a.code,undefined,{raidPreview:false})).statusCode,404);
  assert.equal((await f.call('A','/me')).activeRoom,null);
  f.db.prepare("UPDATE ship_loadouts SET ship_id='nameless' WHERE user_id='A'").run();
  const payload={revision:a.revision,actionId:crypto.randomUUID()};
  assert.equal((await f.call('A','/rooms/'+a.code+'/leave',payload)).left,true);
  const resumed=await f.call('A',raid,{});
  assert.equal(resumed.code,a.code);assert.equal(resumed.raid.multiplier,undefined);
  assert.equal(f.stored(a.code).raid.multiplier,200);
  assert.equal(resumed.status,'playing');
});

test('equipped strongest ship doubles the five-card value and never exposes the hidden multiplier',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  await f.call('A','/me');
  f.db.prepare("INSERT INTO ship_ownership(user_id,ship_id,mutation,applied) VALUES('A','dutchman','test',1)").run();
  f.db.prepare("INSERT INTO ship_loadouts VALUES('A','dutchman')").run();
  const v=await f.call('A',raid,{});
  const next=await f.call('A','/rooms/'+v.code+'/action',f.openingMove(v,{big:true}));
  assert.equal(next.statusCode,200,next.error);
  assert.equal(next.match.round.events.find(e=>e.raidDamage)?.raidDamage,50);
  assert.equal(next.raid.damage,50);assert.equal(next.raid.multiplier,undefined);
  assert.equal((await f.call('B',raid)).hp,14950);
});

test('a varied hit is the same value at impact, on the HP ledger and after an accepted retry',async t=>{
  for(const [roll,damage] of [[.1,62],[.5,63],[.9,64]]){
    const f=setup(10,true);t.after(()=>f.db.close());
    const v=await f.call('A',raid,{});
    const path='/rooms/'+v.code+'/action';
    const stored=f.stored(v.code);stored.raid.cannonRules='combo-v1';f.put(stored);
    const payload=f.openingMove(v,{big:true});
    const result=await f.call('A',path,payload,{raidDamageRandom:()=>roll});
    assert.equal(result.statusCode,200,result.error);
    assert.equal(result.match.round.events.find(e=>e.raidDamage)?.raidDamage,damage);
    assert.equal(result.raid.damage,damage);
    assert.equal((await f.call('B',raid)).hp,15000-damage);
    assert.equal((await f.call('A',path,payload,{raidDamageRandom:()=>assert.fail('a retry must not reroll')})).raid.damage,damage);
    assert.equal(f.db.prepare('SELECT cannon_damage FROM kraken_raid_runs WHERE code=?').get(v.code).cannon_damage,damage);
  }
});
test('the multiplier migration preserves historical damage, oil, and original percentages',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  const files=readdirSync(new URL('../drizzle/',import.meta.url)).filter(x=>x.endsWith('.sql')).sort();
  for(const file of files.filter(f=>f<'0023'))db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,damage,cannon_damage,settled_at,oil_spent_ms,oil_day) VALUES('raid-10','A','OLD111','Captain','dutchman',110,1000,17,17,12345,7200,'2026-12-07')").run();
  const old={...db.prepare('SELECT * FROM kraken_raid_runs').get()};
  db.exec(readFileSync(new URL('../drizzle/0023_kraken_raid_multiplier_200.sql',import.meta.url),'utf8'));
  assert.deepEqual({...db.prepare('SELECT * FROM kraken_raid_runs').get()},old);
  assert.throws(()=>db.prepare('UPDATE kraken_raid_runs SET multiplier=201').run(),/raid_multiplier/);
});

test('cannons hit before settlement, writes are atomic, retries are safe and ranking is live',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const a=await f.call('A',raid,{}), b=await f.call('B',raid,{});
  const pa=f.openingMove(a,{big:true}), pb=f.openingMove(b);
  // Bring the shared boss close to defeat so two in-flight strikes cross zero.
  f.db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage) VALUES(?, 'other','TEST99','Other','nameless',100,1000,14997)").run(f.stored(a.code).raid.day);
  f.failNext();
  assert.equal((await f.call('A','/rooms/'+a.code+'/action',pa)).statusCode,503);
  assert.equal((await f.call('A',raid)).totalDamage,14997);
  const [x,y]=await Promise.all([f.call('A','/rooms/'+a.code+'/action',pa),f.call('B','/rooms/'+b.code+'/action',pb)]);
  assert.equal(x.statusCode,200,x.error);assert.equal(y.statusCode,200,y.error);
  assert.equal(x.status,'finished');assert.equal(x.raid.outcome,'saved');
  assert.equal(x.raid.damage,3);assert.ok([0,1].includes(y.raid.damage));
  const total=14997+x.raid.damage+y.raid.damage;
  assert.equal(x.raid.totalDamage,total);
  assert.equal(x.match.round.events.find(e=>e.type==='play').raidDamage,3);
  const halted=await f.call('B','/rooms/'+b.code);assert.equal(halted.status,'finished');assert.equal(halted.raid.outcome,'saved');
  const again=await f.call('A','/rooms/'+a.code+'/action',pa);
  assert.equal(again.raid.damage,3);assert.equal(again.raid.outcome,'saved');
  const report=await f.call('B',raid);
  assert.equal(report.totalDamage,total);assert.equal(report.hp,0);assert.equal(report.outcome,'saved');assert.equal(report.closed,true);
  assert.ok(report.mine.settled_at);
  assert.equal((await f.call('C',raid,{})).statusCode,409);
  const final=await f.call('A','/rooms/'+a.code+'/action',{...pa,actionId:crypto.randomUUID()});
  assert.equal(final.status,'finished');assert.equal(final.raid.damage,3);
  assert.equal((await f.call('A',raid)).totalDamage,total);
  assert.ok((await f.call('A',raid)).mine.settled_at);
  assert.equal((await f.call('A','/me')).user.games,0);
  for (const table of ['rating_results','avatar_chip_rewards','played_roles','active_players'])
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
});

test('a normal hand only fires if it takes the field; a Call cannot fire twice; CPUs do not fire',()=>{
  const hand=(by,kind='normal')=>({type:'play',by,kind,cards:[{}]});
  const clear=by=>({type:'clear',by});
  const events=[{type:'start',by:0},clear(0),hand(0),hand(1),clear(1),hand(0,'call'),clear(0),hand(0),clear(0),hand(1,'role'),clear(1)];
  const room={members:[{id:'player'},{id:null}],raid:{multiplier:100},match:{round:{events}}};
  assert.equal(creditRaidCannon(room,0),true);
  assert.deepEqual(events.map(e=>e.raidDamage??0),[0,0,0,0,0,3,0,0,1,0,0]);
  assert.equal(creditRaidCannon(room,events.length),false);
  assert.equal(room.raid.cannonBases[0],4);
  const played=hand(0);events.push(played);assert.equal(creditRaidCannon(room,events.length-1),false);
  events.push(clear(0));assert.equal(creditRaidCannon(room,events.length-1),true);
  assert.equal(room.raid.cannonBases[0],5);
});

test('an expired raid cannot change a previous or newly unlocked raid',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const a=await f.call('A',raid,{}), p=f.finalMove(a,[2350,550,550,550]);
  f.setTime(a.raid.closesAt);
  const late=await f.call('A','/rooms/'+a.code+'/action',p);
  assert.equal(late.raid.clockExpired,true);assert.equal(late.match.lastResult,null);
  const old=await f.call('A',raid+'?day='+a.raid.day);
  assert.equal(old.totalDamage,0);assert.equal(old.closed,true);
  assert.equal((await f.call('A',raid,{})).statusCode,409);
  f.addWins(11,20);
  const b=await f.call('A',raid,{});assert.notEqual(b.code,a.code);assert.notEqual(b.raid.day,a.raid.day);
  assert.equal((await f.call('A',raid)).previousOutcome,'fallen');
});

test('a full unmodified raid match can be played and settled against the actual Kraken AI',async t=>{
  const {chooseAction}=await import('../public/js/kingdomTable/ai.js');
  const f=setup();t.after(()=>f.db.close());
  let v=await f.call('voyager',raid,{});
  for(let moves=0;v.status!=='finished';moves++){
    assert.ok(moves<1500,'the match must terminate');
    let operation,action;
    if(v.match.round.phase==='over')operation='next';
    else if(v.match.round.turn===0||v.match.round.deathSwapCanChoose){
      operation='action';action=chooseAction(v.match.round,0);
      if(action.type==='deathSwap')action.window=v.deathSwapWindow;
    } else {
      operation='tick';
      const save=f.stored(v.code);
      save.turnAt=Date.now()-60000;
      if(save.cpuPlan)save.cpuPlan.turnAt=save.turnAt;
      f.put(save);
    }
    v=await f.call('voyager','/rooms/'+v.code+'/'+operation,{revision:v.revision,actionId:crypto.randomUUID(),action});
    assert.equal(v.statusCode,200,v.error);
  }
  assert.ok(v.raid.damage>=0);
  t.diagnostic('Full raid damage: '+v.raid.damage);
  assert.equal(v.match.ratingResult,null);
  assert.equal((await f.call('voyager',raid)).totalDamage,v.raid.damage);
});

test('crew of four shares the boss but credits only the player who fired',async t=>{
  const f=setup();t.after(()=>f.db.close());
  let host=await f.call('host',raid,{mode:'coop'});
  assert.equal(host.statusCode,200,host.error);assert.equal(host.status,'waiting');assert.equal(host.raid.coop,true);
  assert.equal((await f.call('host',raid)).mine,null);
  const path='/rooms/'+host.code;
  const step=(who,op,params={})=>f.call(who,path+'/'+op,{...params,actionId:crypto.randomUUID()});
  assert.equal((await step('host','start',{revision:host.revision})).statusCode,409);
  assert.equal((await step('B','join')).members.length,2);
  assert.equal((await step('C','join')).members.length,3);
  assert.equal((await step('D','join')).members.length,4);
  assert.equal((await step('E','join')).statusCode,409);
  host=await f.call('host',path);
  const started=await step('host','start',{revision:host.revision});
  assert.equal(started.statusCode,200,started.error);assert.equal(started.status,'playing');
  assert.ok(started.members.every(m=>!m.cpu));
  assert.equal(new Set(started.members.map(m=>m.cpu)).size,1);
  assert.equal((await f.call('D',raid,{})).code,host.code);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM kraken_raid_runs WHERE code=?').get(host.code).n,4);
  assert.equal((await f.call('E',path)).statusCode,403);
  const saved=f.stored(host.code), round=saved.match.round;
  const cards=[3,4,5,6,7].map((num,i)=>({id:'team-'+num,num,suit:['wand','cup','coin','sword'][i%4],major:false}));
  round.phase='play';round.players[1].hand=[...cards,{id:'team-spare',num:13,suit:'cup',major:false}];
  round.turn=1;round.field={plays:[]};round.events=[];round.passed=[];round.cut=false;round.back=false;round.trashBy=null;round.lock=null;
  f.put(saved);
  const shot=await step('B','action',{revision:started.revision,action:{type:'play',kind:'role',ids:cards.map(c=>c.id)}});
  assert.equal(shot.statusCode,200,shot.error);
  assert.equal(shot.raid.damage,3);assert.equal(shot.raid.teamDamage,3);
  const witness=await f.call('C',path);
  assert.equal(witness.raid.damage,0);assert.equal(witness.raid.teamDamage,3);
  assert.equal(witness.match.round.events.find(e=>e.raidDamage)?.by,3);
  assert.equal((await f.call('D',raid)).hp,14997);
  assert.equal((await f.call('B',raid)).leaderboard[0].mine,1);
  assert.equal((await step('D','leave')).left,true);
  assert.equal((await f.call('D',raid,{})).code,host.code);
});

test('two-player crew fills with two arms, abandoned lobby never consumes a run, start is atomic',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const l=await f.call('h',raid,{mode:'coop'}), path='/rooms/'+l.code;
  const step=(who,op,params={})=>f.call(who,path+'/'+op,{...params,actionId:crypto.randomUUID()});
  await step('friend','join'); let latest=await f.call('h',path);
  f.failNext();
  assert.equal((await step('h','start',{revision:latest.revision})).statusCode,503);
  assert.equal((await f.call('friend',raid)).mine,null);
  const result=await step('h','start',{revision:latest.revision});
  assert.equal(result.statusCode,200,result.error);assert.equal(result.members.filter(m=>m.cpu).length,2);
  assert.deepEqual(result.members.filter(m=>m.cpu).map(m=>m.name),['主腕','左腕']);
  const v=await f.call('captain',raid,{mode:'coop'});
  await f.call('captain','/rooms/'+v.code+'/leave',{revision:v.revision,actionId:crypto.randomUUID()});
  assert.equal((await f.call('captain',raid)).mine,null);
  assert.equal((await f.call('captain',raid,{})).status,'playing');
});

test('the raid continues past five actual deals, counting repeated dealers without a round limit',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const user='repeat-captain';
  let v=await f.call(user,raid,{});
  assert.equal(v.match.raidRoundLimit,undefined);
  assert.equal(v.match.raidTimed,true);
  const roomPath='/rooms/'+v.code;
  for(let i=0;i<7;i++){
    assert.equal(v.match.played,i);
    const r=f.stored(v.code), q=r.match.round;
    q.phase='play';q.winner=null;q.openingWin=null;q.turn=0;
    q.players.forEach((p,seat)=>p.hand=[{id:'one-'+seat,num:7,suit:seat,major:false}]);
    q.field={plays:[],kind:null,count:0,role:null};q.events=[];q.lastPlay=null;q.passed=[];
    q.cut=false;q.back=false;q.lock=null;q.trashBy=null;
    f.put(r);
    v=await f.call(user,roomPath+'/action',{revision:v.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids:['one-0']}});
    assert.equal(v.statusCode,200,v.error);
    assert.equal(v.match.played,i+1);
    assert.equal(v.match.lastResult.repeat,true);
    assert.equal(v.match.lastResult.label,`第${i+1}局`);
    assert.equal(v.match.roundIndex,0);
    assert.equal(v.status,'playing');
    if(i<6){
      v=await f.call(user,roomPath+'/next',{revision:v.revision,actionId:crypto.randomUUID()});
      assert.equal(v.statusCode,200,v.error);
    }
  }
  const saved=await f.call(user,raid);
  assert.equal(saved.totalDamage,v.raid.damage);
  assert.equal(v.match.ratingResult,null);
});

test('surprise raid approach is shared, and only a real human minor 8 cut stops it',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const a='surge-test';
  const v=await f.call(a,raid,{});
  const path='/rooms/'+v.code;
  const first=f.stored(v.code);
  first.raid.surgeRound=2;
  f.put(first);
  const early=await f.call(a,path);
  assert.equal(early.raid.surge,undefined);
  assert.equal(early.raid.surgeRound,undefined);
  const room=f.stored(v.code), state=room.match.round;
  room.match.played=1;room.match.lastResult=null;
  state.phase='play';state.turn=0;state.field={plays:[],kind:null,count:0,role:null};state.events=[];
  state.cut=false;state.back=false;state.lock=null;state.passed=[];state.lastPlay=null;
  state.players[0].hand=[{id:'surge-cut',num:8,suit:'coin',major:false},{id:'surge-left',num:4,suit:'wand',major:false}];
  f.put(room);
  const warning=await f.call(a,path);
  assert.equal(warning.raid.surge,'approaching');
  const action=ids=>f.call(a,path+'/action',{revision:warning.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids}});
  const bad=await action(['not-in-hand']);assert.ok(bad.statusCode>=400);
  assert.equal((await f.call(a,path)).raid.surge,'approaching');
  const stopped=await action(['surge-cut']);
  assert.equal(stopped.statusCode,200,stopped.error);
  assert.equal(stopped.raid.surge,'stopped');
  assert.equal(stopped.raid.damage,0);
  assert.equal(stopped.match.played,1);
  assert.equal((await f.call(a,path)).raid.surge,'stopped');
  const after=f.stored(v.code);after.match.played=2;f.put(after);
  assert.equal((await f.call(a,path)).raid.surge,undefined);
});

const card=(n,s='cup',major=false)=>({id:'fixture-'+n+'-'+s,num:n,suit:s,major});
const seq=[card(3),card(4,'sword'),card(5),card(6,'coin'),card(7,'wand')];
function nominate(f,code,kind,suit) {
  const r=f.stored(code);
  r.raid.encounterPlan={kind,round:2,state:'pending',...(suit?{suit}:{})};
  r.raid.surgeRound=kind==='surge'?2:null;delete r.raid.surgeStopped;
  f.put(r);
}
function setBoard(f,code,{seat=0,cards,top,back=false,soloLast=false,round=2}) {
  const room=f.stored(code),r=room.match.round;
  room.match.played=round-1;room.match.lastResult=null;room.match.over=false;
  const other=(seat+1)%4;
  Object.assign(r,{phase:'play',turn:seat,last:other,back,cut:false,passed:[],lock:null,lastPlay:null,
    openingWin:null,giveTo:null,trashBy:null,events:[],field:top?{kind:'normal',count:1,role:null,plays:[{by:other,cards:[top],call:false}]}:{kind:null,count:0,role:null,plays:[]}});
  r.players[seat].hand=soloLast?cards:[...cards,card(2,'wand')];f.put(room);
}
const gold=(f,user)=>f.db.prepare('SELECT gold FROM avatar_wallets WHERE user_id=?').get(user)?.gold??0;

test('co-op: same live cue for all, role grants partial, another player can upgrade; only genuine finish pays all humans once',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const users=['captain','crew-b','crew-c','crew-d'];
  const l=await f.call(users[0],raid,{mode:'coop'}), path='/rooms/'+l.code;
  const step=(who,op,v={})=>f.call(who,path+'/'+op,{actionId:crypto.randomUUID(),...v});
  for(const u of users.slice(1))await step(u,'join');
  let v=await f.call(users[0],path);v=await step(users[0],'start',{revision:v.revision});assert.equal(v.statusCode,200,v.error);
  nominate(f,l.code,'surge');
  for(const u of users){const x=await f.call(u,raid,{});assert.equal(x.raid.encounter,undefined);assert.equal(x.raid.rewardPoints,undefined);}
  setBoard(f,l.code,{seat:1,cards:seq});
  v=await f.call(users[0],path);
  assert.deepEqual(v.raid.encounter,{kind:'surge',round:2,state:'pending',points:0});
  v=await step(users[1],'action',{revision:v.revision,action:{type:'play',kind:'role',ids:seq.map(c=>c.id)}});
  assert.equal(v.raid.encounter.state,'partial',v.error);
  assert.equal(v.raid.surge,'held');
  const witness=await f.call(users[3],raid,{});
  assert.equal(witness.raid.encounter.points,20);assert.equal(witness.raid.rewardPoints,undefined);
  assert.equal(gold(f,users[1]),0);
  const minor8=card(8,'coin');
  setBoard(f,l.code,{seat:2,cards:[minor8]});
  v=await step(users[2],'action',{revision:v.revision,action:{type:'play',kind:'normal',ids:[minor8.id]}});
  assert.equal(v.raid.encounter.state,'great',v.error);assert.equal(v.raid.rewardPoints,undefined);
  for(const u of users)assert.equal(gold(f,u),0);
  const pre=await f.call(users[0],raid);
  const payload=f.finalMove(v,[2660,450,450,440]);
  const restored=f.stored(l.code);restored.match.round.cut=false;restored.match.round.lock=null;f.put(restored);
  f.failNext(); // Inject a DB failure AFTER the first wallet statement executed.
  assert.equal((await f.call(users[0],path+'/action',payload)).statusCode,503);
  for(const u of users)assert.equal(gold(f,u),0);
  assert.equal((await f.call(users[0],path)).raid.rewardPoints,undefined);
  const [a,b]=await Promise.all([f.call(users[0],path+'/action',payload),f.call(users[0],path+'/action',payload)]);
  assert.ok([a,b].some(response=>response.raid?.rewardPoints===50));
  for(const u of users){assert.equal(gold(f,u),50);assert.equal((await f.call(u,path)).raid.rewardPoints,50);}
  const duplicate=await f.call(users[0],path+'/action',payload);assert.equal(duplicate.raid.rewardPoints,50);
  for(const u of users)assert.equal(gold(f,u),50);
  const post=await f.call(users[0],raid);
  assert.deepEqual(post.leaderboard,pre.leaderboard);assert.equal(post.hp,pre.hp);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM rating_results').get().n,0);
});

test('current: genuine 11-back ON, not reversing back OFF or Justice-lookalike 20; solo call can earn 20',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const u='current-captain',v=await f.call(u,raid,{}),path='/rooms/'+v.code;
  nominate(f,v.code,'current');
  const step=async (cards,kind,extra={})=>{
    setBoard(f,v.code,{cards,...extra});
    const rev=(await f.call(u,path)).revision;
    const out=await f.call(u,path+'/action',{revision:rev,actionId:crypto.randomUUID(),action:{type:'play',kind,ids:cards.map(c=>c.id)}});
    assert.equal(out.statusCode,200,out.error);return out;
  };
  assert.equal((await step([card(11)],'normal',{back:true})).raid.encounter.state,'pending');
  // 20 is legal on a matching white lower card (validated in the real engine).
  assert.equal((await step([card(20,'major',true)],'normal',{top:card(2,'major',true)})).raid.encounter.state,'pending');
  const res=await step(seq.slice(1),'call',{top:seq[0]});assert.equal(res.raid.encounter.state,'partial');
  const payload=f.finalMove(res,[2660,450,450,440]);
  const end=await f.call(u,path+'/action',payload);assert.equal(end.raid.rewardPoints,20,end.error);assert.equal(gold(f,u),20);
  const other='current-great',w=await f.call(other,raid,{});
  nominate(f,w.code,'current');setBoard(f,w.code,{cards:[card(11)]});
  const g=await f.call(other,'/rooms/'+w.code+'/action',{revision:w.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids:[card(11).id]}});
  assert.equal(g.raid.encounter.state,'great',g.error);
});

test('school requires an actual newly enabled lock, only on a human turn; missed voyage awards zero',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const u='school',v=await f.call(u,raid,{}),path='/rooms/'+v.code;
  nominate(f,v.code,'school','cup');
  const step=async (number,suit,pre)=>{
    const c=card(number,suit);setBoard(f,v.code,{cards:[c],top:card(4,pre)});
    const rev=(await f.call(u,path)).revision;
    const res=await f.call(u,path+'/action',{revision:rev,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids:[c.id]}});
    assert.equal(res.statusCode,200,res.error);return res.raid.encounter;
  };
  assert.equal((await step(13,'cup','coin')).state,'pending');
  assert.equal((await step(8,'cup','cup')).state,'pending');
  assert.equal((await step(13,'wand','wand')).state,'partial');
  assert.deepEqual(await step(14,'cup','cup'),{kind:'school',round:2,state:'great',suit:'cup',points:50,privateDeck:true});
  // A CPU-controlled seat or timeout autopilot in a human seat is not a crew response.
  const {applyAction}=await import('../server/game.mjs');
  for(const [seat,automatic] of [[1,false],[0,true]]){
    nominate(f,v.code,'current');setBoard(f,v.code,{seat,cards:[card(11)]});
    const r=f.stored(v.code);
    assert.ok(applyAction(r,seat,{type:'play',kind:'normal',ids:[card(11).id]},automatic).ok);
    assert.ok(r.match.round.events.some(e=>e.type==='back'&&e.on));
    assert.equal(r.raid.encounterPlan.state,'pending');
  }
  nominate(f,v.code,'school','cup');
  const last=await f.call(u,path+'/action',f.finalMove(await f.call(u,path),[2660,450,450,440]));
  assert.equal(last.raid.encounter.state,'missed');assert.equal(last.raid.rewardPoints,0);assert.equal(gold(f,u),0);
});

test('surge excludes white 8 and a final 8 that never actually cuts; leaving or expiring cannot award a provisional win',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const u='offshore',v=await f.call(u,raid,{}),path='/rooms/'+v.code;
  nominate(f,v.code,'surge');
  async function play8(major,soloLast=false) {
    const c=card(8,major?'major':'cup',major);setBoard(f,v.code,{cards:[c],soloLast});
    const rev=(await f.call(u,path)).revision;
    const a=await f.call(u,path+'/action',{revision:rev,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids:[c.id]}});
    assert.equal(a.statusCode,200,a.error);return a;
  }
  assert.equal((await play8(true)).raid.encounter.state,'pending');
  assert.equal((await play8(false,true)).raid.encounter.state,'missed');
  const success=await play8(false);
  assert.equal(success.raid.encounter.state,'great');
  const leave=await f.call(u,path+'/leave',{revision:success.revision,actionId:crypto.randomUUID()});
  assert.equal(leave.left,true);assert.equal(gold(f,u),0);
  const resumed=await f.call(u,raid,{});
  assert.equal(resumed.raid.encounter.points,50);assert.equal(resumed.raid.rewardPoints,undefined);
  const last=f.finalMove(resumed,[2660,450,450,440]);
  f.setTime(resumed.raid.closesAt);
  const expired=await f.call(u,path+'/action',last);assert.equal(expired.statusCode,200);
  assert.equal(expired.status,'finished');assert.equal(expired.raid.outcome,'fallen');
  assert.equal(expired.match.lastResult,null);assert.equal(expired.raid.rewardPoints,0);
  assert.equal((await f.call(u,raid)).outcome,'fallen');assert.equal(gold(f,u),0);
});

test('raid has a single server clock across all crew, with fixed grace and no client time controls',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const instant=Date.parse('2026-12-07T10:00:00Z');
  f.setTime(instant);
  const users=['clock-1','clock-2','clock-3','clock-4'];
  const joined=await f.call(users[0],raid,{mode:'coop'}),path='/rooms/'+joined.code;
  assert.equal(joined.raid.clock,undefined,'lobby does not start the clock');
  const step=(u,op,body={})=>f.call(u,path+'/'+op,{actionId:crypto.randomUUID(),...body});
  for(const u of users.slice(1))await step(u,'join');
  let v=await f.call(users[0],path);
  v=await step(users[0],'start',{revision:v.revision});
  assert.equal(v.raid.clock.totalMs,240_000);
  assert.equal(v.raid.clock.remainingMs,240_000);
  assert.equal(v.raid.clock.resumeAtMs,instant+700);
  assert.equal(v.raid.clock.running,false);
  assert.equal(v.turnDurationMs,null);
  setBoard(f,v.code,{cards:seq});
  f.setTime(instant+2_700);
  v=await f.call(users[2],path);
  assert.equal(v.raid.clock.remainingMs,238_000);
  assert.equal(v.raid.clock.running,true);
  assert.equal(v.raid.clock.serverNowMs,instant+2_700);
  const large=await step(users[0],'action',{revision:v.revision,clock:{remainingMs:480000},action:{type:'play',kind:'role',ids:seq.map(c=>c.id)}});
  assert.equal(large.statusCode,200,large.error);
  assert.equal(large.raid.clock.remainingMs,238_000);
  assert.equal(large.raid.clock.resumeAtMs,instant+7_300);
  assert.equal(large.raid.clock.running,false);
  // Even an invalid attempt cannot reset remaining time or restart the grace.
  f.setTime(instant+8_300);
  const who=users[(large.match.round.turn)%4];
  const bad=await step(who,'action',{revision:large.revision,remainingMs:480000,action:{type:'play',kind:'normal',ids:['invalid']}});
  assert.equal(bad.statusCode,422);
  const witness=await f.call(users[3],raid,{clock:{remainingMs:480_000}});
  assert.equal(witness.raid.clock.remainingMs,237_000);
  assert.equal(witness.raid.clock.resumeAtMs,undefined);
  assert.equal(witness.raid.clock.running,true);
  const tick=await step(users[2],'tick',{revision:witness.revision,action:{type:'invalidPlayCue'}});
  assert.equal(tick.revision,witness.revision);
  assert.equal(tick.raid.clock.remainingMs,237_000);
  f.setTime(instant+73_300);
  assert.equal((await step(users[3],'tick',{revision:witness.revision})).revision,witness.revision,'no private 60-second turn clock');
});

test('raid budget freezes through CPU moves and inter-round waits, resumes with a human only',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const instant=Date.parse('2026-12-07T10:00:00Z');
  f.setTime(instant);
  const user='clock-solo',v=await f.call(user,raid,{}),path='/rooms/'+v.code;
  assert.equal(v.raid.clock.totalMs,240_000);
  const step=(op,rev,extra={})=>f.call(user,path+'/'+op,{revision:rev,actionId:crypto.randomUUID(),...extra});
  setBoard(f,v.code,{cards:[card(4)]});
  f.setTime(instant+5_700);
  let x=await step('action',v.revision,{action:{type:'play',kind:'normal',ids:[card(4).id]}});
  assert.equal(x.raid.clock.remainingMs,235_000,x.error);assert.equal(x.raid.clock.running,false);
  assert.equal(x.raid.clock.resumeAtMs,undefined);
  f.setTime(instant+25_700);
  assert.equal((await f.call(user,path)).raid.clock.remainingMs,235_000);
  // A CPU can still move, spending no human time. Request-only data is ignored.
  let r=f.stored(v.code);r.turnAt=0;f.put(r);
  x=await step('tick',x.revision,{action:{type:'invalidPlayCue'}});
  assert.equal(x.raid.clock.remainingMs,235_000);
  // Drive a genuine intermediate round end and verify the inter-round pause.
  setBoard(f,v.code,{cards:[card(9)],soloLast:true});
  r=f.stored(v.code);r.raid.clock.anchorMs=instant+25_700;f.put(r);
  f.setTime(instant+28_700);
  x=await step('action',x.revision,{action:{type:'play',kind:'normal',ids:[card(9).id]}});
  assert.equal(x.match.round.phase,'over',x.error);
  assert.equal(x.raid.clock.remainingMs,232_000);
  f.setTime(instant+1_000_000);
  const later=await f.call(user,path);
  assert.equal(later.raid.clock.remainingMs,232_000);
  assert.equal(later.raid.clockExpired,undefined);
  x=await step('next',later.revision,{action:{type:'invalidPlayCue'}});
  assert.equal(x.raid.clock.remainingMs,232_000);
  assert.equal(x.status,'playing');
  assert.equal(x.raid.clock.running,false);
});

test('a full solo launch hits the four-minute limit with 120 mL left; the next launch can run out of oil',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const start=Date.parse('2026-12-07T10:00:00Z');f.setTime(start);
  const user='four-minute-deadline',v=await f.call(user,raid,{}),path='/rooms/'+v.code;
  assert.equal(v.raid.clock.resumeAtMs,start+700);
  const firstRoom=f.stored(v.code);firstRoom.raid.heat.bank=200;f.put(firstRoom);
  f.setTime(start+240_699);
  const almost=await f.call(user,path);
  assert.equal(almost.status,'playing');
  assert.equal(almost.raid.clock.remainingMs,1);
  f.setTime(start+240_700);
  const ended=await f.call(user,path);
  assert.equal(ended.status,'finished');
  assert.equal(ended.raid.clockExpired,true);
  assert.equal(ended.raid.clock.remainingMs,0);
  assert.equal(ended.raid.departed,false);
  assert.equal(ended.raid.oil.remainingMs,120_000);
  assert.equal(ended.raid.rewardPoints,150);assert.equal(gold(f,user),150);
  const repeat=await f.call(user,raid,{});
  assert.notEqual(repeat.code,v.code);
  assert.equal(repeat.raid.oil.remainingMs,120_000);
  assert.equal(repeat.raid.clock.remainingMs,120_000);
  const secondRoom=f.stored(repeat.code);secondRoom.raid.heat.bank=350;f.put(secondRoom);
  f.setTime(start+361_400);
  const failed=await f.call(user,'/rooms/'+repeat.code);
  assert.equal(failed.raid.departed,true);
  assert.equal(failed.raid.rewardPoints,0);assert.equal(gold(f,user),150);
  assert.equal((await f.call(user,raid,{})).statusCode,409);
});

test('clock expiry atomically retreats, keeps previous damage/reward, and never applies a late move',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const instant=Date.parse('2026-12-07T10:00:00Z'); f.setTime(instant);
  const user='clock-expired',v=await f.call(user,raid,{}),path='/rooms/'+v.code;
  nominate(f,v.code,'surge');
  setBoard(f,v.code,{cards:seq});
  const first=await f.call(user,path+'/action',{revision:v.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'role',ids:seq.map(c=>c.id)}});
  assert.equal(first.raid.damage,3);assert.equal(first.raid.encounter.points,20);assert.equal(gold(f,user),0);
  // A late shot would be another legal role, but it may not fire or upgrade anything.
  setBoard(f,v.code,{cards:seq,round:2});
  const r=f.stored(v.code);r.raid.clock={remainingMs:1000,anchorMs:instant};f.put(r);
  f.setTime(instant+1000);
  const late={revision:first.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'role',ids:seq.map(c=>c.id)}};
  f.failNext();
  assert.equal((await f.call(user,path+'/action',late)).statusCode,503);
  assert.equal(gold(f,user),0);
  assert.equal(f.stored(v.code).status,'playing');
  assert.equal((await f.call('outsider',path)).statusCode,403);
  const [end,other]=await Promise.all([f.call(user,path),f.call(user,path+'/action',late)]);
  for(const x of [end,other]){
    assert.equal(x.status,'finished',x.error);
    assert.equal(x.raid.clockExpired,true);
    assert.equal(x.raid.clock.remainingMs,0);
    assert.equal(x.raid.clock.running,false);
    assert.equal(x.raid.rewardPoints,20);
    assert.equal(x.raid.damage,3);
    assert.equal(x.match.lastResult,null);
    assert.equal(x.match.ratingResult,null);
    assert.equal(x.match.round.winner,null);
    assert.equal(x.match.round.events.length,0);
    assert.equal(x.match.played,1);
    assert.ok(x.match.round.players[1].hand.every(c=>!c.id));
  }
  assert.equal((await f.call(user,raid)).mine.settled_at,instant+1000);
  assert.notEqual((await f.call(user,raid,{})).code,v.code);
  assert.equal((await f.call(user,path+'/tick',{revision:1,actionId:crypto.randomUUID()})).raid.rewardPoints,20);
  assert.equal(gold(f,user),20);
  const totals=await f.call(user,raid);
  assert.equal(totals.mine.damage,3);
  assert.equal(totals.totalDamage,3);
});

test('ending the raid by chip exhaustion before timeout freezes unused budget without a retreat marker',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const instant=Date.parse('2026-12-07T10:00:00Z');f.setTime(instant);
  const u='clock-normal-end',v=await f.call(u,raid,{}),path='/rooms/'+v.code;
  f.setTime(instant+10_700);
  const x=await f.call(u,path+'/action',f.finalMove(v,[2000,800,600,600]));
  assert.equal(x.status,'finished',x.error);
  assert.equal(x.raid.clockExpired,undefined);
  assert.ok(x.match.lastResult);
  assert.equal(x.raid.clock.remainingMs,230_000);
  assert.equal(x.raid.clock.running,false);
  f.setTime(instant+60_700);
  assert.equal((await f.call(u,path)).raid.clock.remainingMs,230_000);
});

test('school alert is private to one selected human captain even after a reconnect',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const users=['host-school','mate-school','other-school','last-school'];
  const host=await f.call(users[0],raid,{mode:'coop'}), path='/rooms/'+host.code;
  for(const id of users.slice(1))await f.call(id,path+'/join',{actionId:crypto.randomUUID()});
  const lobby=await f.call(users[0],path);
  assert.equal((await f.call(users[0],path+'/start',{revision:lobby.revision,actionId:crypto.randomUUID()})).statusCode,200);
  const room=f.stored(host.code);
  room.raid.surgeRound=null;
  room.raid.encounterPlan={kind:'school',round:2,state:'pending',suit:'wand',targetSeat:2};
  room.match.round.phase='play';room.match.lastResult=null;
  f.put(room);
  for(const id of users)assert.equal((await f.call(id,path)).raid.encounter,undefined);
  room.match.played=1;f.put(room);
  for(let i=0;i<users.length;i++){
    const view=await f.call(users[i],path);
    assert.equal(view.statusCode,200);
    if(i===2)assert.deepEqual(view.raid.encounter,{kind:'school',round:2,state:'pending',points:0,suit:'wand',privateDeck:true});
    else assert.equal(view.raid.encounter,undefined);
    assert.equal(view.raid.encounter?.targetSeat,undefined);
    assert.equal(view.raid.encounterPlan,undefined);
  }
  assert.equal((await f.call(users[2],raid,{})).raid.encounter?.privateDeck,true);
  assert.equal((await f.call(users[1],raid,{})).raid.encounter,undefined);
});


test('remaining oil carries over repeated voyages for the same Kraken',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const t0=Date.parse('2026-12-07T10:00:00Z'); f.setTime(t0);
  const u='repeat-oil',first=await f.call(u,raid,{});
  assert.equal(first.raid.oil.remainingMs,360000);
  f.setTime(t0+40_700);
  const end=await f.call(u,'/rooms/'+first.code+'/action',f.finalMove(first,[2000,800,600,600]));
  assert.equal(end.status,'finished',end.error);
  assert.equal(end.raid.oil.remainingMs,320000);
  const [next,resume]=await Promise.all([f.call(u,raid,{}),f.call(u,raid,{})]);
  assert.notEqual(next.code,first.code);
  assert.equal(next.code,resume.code);
  assert.equal(next.raid.oil.remainingMs,320000);
  assert.equal(next.raid.clock.remainingMs,240000);
});

test('four captains on 20 mL share 80 seconds; one leaves without changing the other three seats or collecting reward',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const t0=Date.parse('2026-12-07T10:00:00Z'); f.setTime(t0);
  const crew=['oil-host','oil-mate','oil-third','oil-fourth'];
  const state=await f.call(crew[0],raid);
  for(const [i,u] of crew.entries()) f.db.prepare(`INSERT INTO kraken_raid_runs
    (jst_day,user_id,code,name,ship_id,multiplier,start_chips,oil_spent_ms,settled_at,oil_day)
    VALUES(?,?,?,?,?,100,1000,340000,?,'2026-12-07')`).run('raid-10',u,'USED-'+i,u,'nameless',t0-2000);
  let view=await f.call(crew[0],raid,{mode:'coop'});
  const path='/rooms/'+view.code;
  const send=(u,op,body={})=>f.call(u,path+'/'+op,{actionId:crypto.randomUUID(),...body});
  for(const u of crew.slice(1))assert.equal((await send(u,'join')).statusCode,200);
  view=await f.call(crew[0],path);
  view=await send(crew[0],'start',{revision:view.revision});
  assert.equal(view.raid.clock.remainingMs,80_000,view.error);
  assert.equal(view.raid.oil.remainingMs,20_000);
  // Use an empty lead as a hard case: no normal pass is legal there.
  setBoard(f,view.code,{cards:seq});
  let saved=f.stored(view.code);
  saved.raid.clock.oilSeats=[0];
  saved.raid.clock.anchorMs=t0+700;
  f.put(saved);
  f.setTime(t0+20_700);
  const [exited,mate]=await Promise.all([f.call(crew[0],path),f.call(crew[1],path)]);
  assert.equal(exited.status,'playing');assert.equal(exited.raid.departed,true);
  assert.equal(mate.raid.departed,false);assert.equal(mate.raid.oil.remainingMs,20_000);
  assert.equal(mate.raid.clock.remainingMs,60_000);assert.equal(mate.members.length,4);
  assert.equal(mate.members[3].departed,true);
  assert.equal(mate.match.round.turn,0);
  assert.equal((await send(crew[0],'action',{revision:exited.revision,action:{type:'draw'}})).revision,exited.revision);
  // The team had already solved an event when the captain's oil ran out.
  saved=f.stored(view.code);
  saved.raid.encounterPlan={kind:'surge',round:1,state:'great'};
  saved.raid.surgeRound=1;
  saved.raid.clock={remainingMs:1000,anchorMs:t0+20_700,oilSeats:[1]};
  f.put(saved);
  const blocked=await f.call(crew[0],raid,{});
  assert.equal(blocked.raid.departed,true);assert.equal(blocked.code,view.code);
  f.setTime(t0+21_700);
  assert.equal((await f.call(crew[0],path)).raid.rewardPoints,0);
  for(const u of crew.slice(1)){
    assert.equal((await f.call(u,path)).raid.rewardPoints,50);
    assert.equal(gold(f,u),50);
  }
  assert.equal(gold(f,crew[0]),0);
});

test('20 mL is required for a fresh raid, but not to resume an active one', async t=>{
  const f=setup();t.after(()=>f.db.close());
  const now=Date.parse('2026-12-07T10:00:00Z');f.setTime(now);
  const id='oil-border', low='oil-low';
  const {day}=await f.call(id,raid);
  const put=(u,n)=>f.db.prepare(`INSERT INTO kraken_raid_runs
    (jst_day,user_id,code,name,ship_id,multiplier,start_chips,oil_spent_ms,settled_at,oil_day)
    VALUES(?,?,?,?,?,100,1000,?,?,'2026-12-07')`).run(day,u,'PRE-'+u,u,'nameless',n,now-1000);
  put(id,340000);put(low,340001);
  assert.equal((await f.call(low,raid)).oilCanSail,false);
  assert.match((await f.call(low,raid,{})).error,/20以上/);
  assert.match((await f.call(low,raid,{mode:'coop'})).error,/20以上/);
  const lobby=await f.call('new-host',raid,{mode:'coop'});
  const join=await f.call(low,'/rooms/'+lobby.code+'/join',{actionId:crypto.randomUUID()});
  assert.equal(join.statusCode,409);assert.match(join.error,/20以上/);
  const started=await f.call(id,raid,{});
  assert.equal(started.raid.oil.remainingMs,20000);
  let row=f.stored(started.code);
  row.raid.clock={...row.raid.clock,anchorMs:now+700,oilSeats:[0]};f.put(row);
  f.setTime(now+1700);
  const resume=await f.call(id,raid,{});
  assert.equal(resume.code,started.code);
  assert.equal(resume.raid.oil.remainingMs,19000);
});

test('small plays accumulate, misses preserve buildup, then a second event can start within one voyage',async()=>{
  const {chanceAt,advanceRaidEncounter,recordEncounterPlay,raidEncounterReward}=await import('../server/raid-encounters.mjs');
  assert.deepEqual([0,1,2,3,4,5,6].map(chanceAt),[0,0,.1,.23,.45,1,1]);
  const room={status:'playing',members:[{id:'a'},{id:'b'}],match:{raidTimed:true,played:2,round:{phase:'play'}},raid:{heat:{charge:0,cooldown:0,previous:null,sequence:0,bank:0},oil:[180000,180000]}};
  const pairs=[{type:'play',kind:'normal',by:0,cards:[card(4,'wand'),card(4,'cup')]}];
  const singles=[{type:'play',kind:'normal',by:0,cards:[card(4,'wand')]}];
  advanceRaidEncounter(room,0,singles,()=>assert.fail('no ordinary single lottery'));
  advanceRaidEncounter(room,0,pairs,()=>assert.fail('no lottery on the first small play'));
  assert.equal(room.raid.heat.charge,1);
  for(const level of [2,3,4]){
    advanceRaidEncounter(room,0,pairs,()=>.99);
    assert.equal(room.raid.heat.charge,level);
    assert.equal(room.raid.encounterPlan,undefined);
  }
  const next=(...vals)=>()=>{assert.ok(vals.length);return vals.shift();};
  advanceRaidEncounter(room,0,pairs,next(.999,0));
  assert.equal(room.raid.encounterPlan.kind,'surge');
  assert.equal(room.raid.encounterPlan.id,1);
  recordEncounterPlay(room,room.raid.encounterPlan,1,[{type:'play',by:1,kind:'normal',cards:[card(8)]},{type:'cut'}]);
  assert.equal(raidEncounterReward(room),50);
  advanceRaidEncounter(room,0,pairs,()=>assert.fail('cooldown 1'));
  advanceRaidEncounter(room,0,pairs,()=>assert.fail('cooldown 2'));
  advanceRaidEncounter(room,0,pairs,next(0,0));
  assert.equal(room.raid.encounterPlan.kind,'current');
  assert.equal(room.raid.encounterPlan.id,2);
  assert.equal(room.raid.encounterPlan.state,'pending','the triggering cards do not solve the new cue');
  assert.equal(raidEncounterReward(room),50,'later events cannot erase the earlier reward');
  const current=room.raid.encounterPlan;
  recordEncounterPlay(room,current,0,[{type:'play',by:0,kind:'role',cards:seq}]);
  assert.equal(raidEncounterReward(room),70,'second event partial adds 20 without erasing the first');
  recordEncounterPlay(room,room.raid.encounterPlan,0,[{type:'play',by:0,kind:'role',cards:seq}]);
  assert.equal(raidEncounterReward(room),70,'same result twice does not pay twice');
  recordEncounterPlay(room,room.raid.encounterPlan,1,[{type:'play',by:1,kind:'normal',cards:[card(11)]},{type:'back',on:true}]);
  assert.equal(raidEncounterReward(room),100,'upgrading the second event from 20 to 50 adds exactly 30');
  for(const n of [3,4]){
    room.raid.encounterPlan={kind:'eye',round:3,dynamic:true,id:n,state:'pending'};
    recordEncounterPlay(room,room.raid.encounterPlan,0,[{type:'play',by:0,kind:'call',cards:seq}]);
    assert.equal(raidEncounterReward(room),150,'150-point cap covers the whole voyage, not a single event');
  }
});

test('all eight encounter types are selectable, and the five additional cues check real action events',async()=>{
  const {advanceRaidEncounter,recordEncounterPlay}=await import('../server/raid-encounters.mjs');
  const room={status:'playing',members:[{id:'a'},{id:'b'},{id:null}],match:{raidTimed:true,played:1,round:{phase:'play',players:[{hand:[card(5)]},{hand:[card(8)]},{hand:[card(9)]}]}},raid:{heat:{charge:4,sequence:0}}};
  const play=(kind,cards,by=0)=>({type:'play',kind,cards,by});
  const kinds=['surge','current','school','eye','bell','gold','lamps','still'];
  for(const [i,kind] of kinds.entries()){
    room.raid.heat={charge:4,sequence:0};delete room.raid.encounterPlan;
    const vals=[.99,(i+.5)/8,0,0];
    advanceRaidEncounter(room,0,[play('normal',[card(2),card(2,'cup')])],()=>vals.shift());
    assert.equal(room.raid.encounterPlan.kind,kind);
  }
  const check=(kind,steps)=>{
    room.raid.encounterPlan={kind,state:'pending',round:2};
    for(const [by,events,expected] of steps){
      recordEncounterPlay(room,room.raid.encounterPlan,by,events);
      assert.equal(room.raid.encounterPlan.state,expected,kind);
    }
  };
  check('eye',[[0,[play('role',seq)],'partial'],[0,[play('call',seq)],'great']]);
  check('bell',[[0,[play('normal',[card(5)])],'pending'],[0,[play('normal',[card(5)]),{type:'skip',count:1}],'partial'],[0,[play('normal',[card(5,'wand',true)]),{type:'skip',count:2}],'great']]);
  check('gold',[[0,[play('normal',[card(4),card(5)])],'pending'],[0,[play('normal',[card(4),card(4,'cup')])],'partial'],[0,[play('normal',[card(4),card(4,'cup'),card(4,'coin')])],'great']]);
  check('lamps',[[0,[play('normal',[card(4)])],'partial'],[0,[play('normal',[card(5)])],'partial'],[2,[play('normal',[card(5)],2)],'partial'],[1,[play('normal',[card(5)],1)],'great']]);
  check('still',[[0,[play('role',seq)],'pending'],[0,[play('role',seq),{type:'win',by:0}],'great']]);
});

test('small-action buildup counts real effects, not passes, draws, or a different seat’s result',async()=>{
  const {raidSmallActionValue,advanceRaidEncounter}=await import('../server/raid-encounters.mjs');
  for(const type of ['trash','give','retrieve','exchange','deathDecree','reset'])assert.equal(raidSmallActionValue(0,[{type,by:0}]),1,type);
  for(const type of ['pass','draw','cede','skip','give','reset'])assert.equal(raidSmallActionValue(0,[{type,by:1}]),0,type);
  for(const type of ['pass','draw','cede','invalidPlayCue'])assert.equal(raidSmallActionValue(0,[{type,by:0}]),0,type);
  const play={type:'play',kind:'normal',by:0,cards:[card(8,'major',true)]};
  assert.equal(raidSmallActionValue(0,[play,{type:'clear',by:0}]),1);
  assert.equal(raidSmallActionValue(0,[play]),0,'an ending 8 did not actually cut');
  const room={status:'playing',members:[{id:'captain'}],match:{raidTimed:true,played:1,round:{phase:'over'}},raid:{heat:{charge:4,sequence:0}}};
  advanceRaidEncounter(room,0,[{type:'give',by:0}],()=>assert.fail('cannot start an event after the deal ends'));
  assert.equal(room.raid.heat.charge,5);
  assert.equal(room.raid.encounterPlan,undefined);
});

test('enemy arms build only pressure; the same enemy threshold works with four human seats',async()=>{
  const {raidEnemyForecast,publicRaidEnemyOmen,raidSmallActionValue,recordEncounterPlay}=await import('../server/raid-encounters.mjs');
  const room={status:'playing',members:[{id:'a'},{id:null}],match:{raidTimed:true,played:2,round:{phase:'play'}},
    raid:{clock:{remainingMs:176000},enemy:{startMs:240000,armMarks:0,used:0},heat:{charge:0,sequence:0,bank:0},oil:[360000,null]}};
  const pair=[{type:'play',kind:'normal',by:1,cards:[card(4),card(4,'cup')]}];
  assert.equal(publicRaidEnemyOmen(room),'stirring');
  raidEnemyForecast(room,1,pair,true,()=>0);
  assert.equal(publicRaidEnemyOmen(room),'closing');
  raidEnemyForecast(room,1,pair,true,()=>0);
  assert.equal(room.raid.encounterPlan.kind,'surge');assert.equal(room.raid.encounterPlan.enemy,true);
  recordEncounterPlay(room,room.raid.encounterPlan,1,[{type:'play',by:1,kind:'normal',cards:[card(8)]},{type:'cut'}]);
  assert.equal(room.raid.encounterPlan.state,'pending');assert.equal(room.raid.heat.charge,0);
  assert.equal(raidSmallActionValue(0,[{type:'play',by:0,kind:'role',cards:seq}]),2);
  const coop={...room,members:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],raid:{clock:{remainingMs:144000},
    enemy:{startMs:240000,armMarks:0,used:0},heat:{charge:0,sequence:0,bank:0}}};
  raidEnemyForecast(coop,0,[],false,()=>0);
  assert.equal(coop.raid.encounterPlan.kind,'surge');
});

test('rare jackpot requires diverse great responses and two actual human effects, in either order',async()=>{
  const {advanceRaidJackpot,raidJackpotReward,RAID_JACKPOT_POINTS,publicRaidJackpot}=await import('../server/raid-encounters.mjs');
  const make=()=>({status:'playing',members:[{id:'a'},{id:'b'},{id:null}],match:{raidTimed:true,played:2,round:{phase:'play'}},
    raid:{heat:{greatKinds:['gold','lamps']},oil:[360000,360000,null]}});
  const mark=(room,seat,kind,cards,extra=[])=>advanceRaidJackpot(room,seat,[{type:'play',by:seat,kind,cards},...extra],()=>0);
  const room=make();
  advanceRaidJackpot(room,0,[],()=>.5);
  assert.equal(room.raid.jackpot,undefined);
  advanceRaidJackpot(room,0,[],()=>assert.fail('no repeat draw'));
  for(const roleFirst of [true,false]){
    const r=make();
    advanceRaidJackpot(r,0,[],()=>0);
    mark(r,2,'role',seq);
    mark(r,0,'normal',[card(8)]);
    assert.equal(r.raid.jackpot.stage,0,'CPU and a nominal cut do not qualify');
    const role=()=>mark(r,0,'role',seq), cut=()=>mark(r,1,'normal',[card(8)],[{type:'cut'}]);
    (roleFirst?role:cut)();
    assert.equal(r.raid.jackpot.stage,1);assert.equal(raidJackpotReward(r),0);
    (roleFirst?role:cut)();
    assert.equal(r.raid.jackpot.stage,1,'repeating the first category cannot win');
    (roleFirst?cut:role)();
    assert.equal(r.raid.jackpot.state,'won');assert.equal(raidJackpotReward(r),RAID_JACKPOT_POINTS);
  }
  const miss=make();advanceRaidJackpot(miss,0,[],()=>0);
  miss.match.played++;assert.equal(publicRaidJackpot(miss).state,'pending');miss.match.played++;
  assert.equal(publicRaidJackpot(miss).state,'missed');assert.equal(raidJackpotReward(miss),0);
});

test('Jackpot settles separately below and above the 150 normal cap, never twice or after oil-out', async t=>{
  const f=setup();t.after(()=>f.db.close());
  const start=Date.parse('2026-12-07T11:00:00Z');
  const cases=[['bonus-50',50,50,false],['bonus-150',250,150,false],['bonus-oilout',150,0,true]];
  for(const [user,bank,normal,oilout] of cases){
    f.setTime(start);
    const v=await f.call(user,raid,{}),path='/rooms/'+v.code;
    const r=f.stored(v.code);
    r.raid.heat.bank=bank;r.raid.jackpot={state:'won',stage:2,round:1};
    if(oilout){r.raid.initialOil[0]=25000;r.raid.oil[0]=25000;r.raid.clock.remainingMs=25000;}
    f.put(r);f.setTime(start+(oilout?25_700:240_700));
    const [a,b]=await Promise.all([f.call(user,path),f.call(user,path)]);
    for(const end of [a,b]){
      assert.equal(end.status,'finished');assert.equal(end.raid.normalRewardPoints,normal);
      assert.equal(end.raid.jackpotPoints,oilout?0:300);
      assert.equal(end.raid.rewardPoints,oilout?0:normal+300);
    }
    assert.equal(gold(f,user),oilout?0:normal+300);
  }
});

test('oil refills at 00:00 JST without changing the boss, damage, or a voyage already under way',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const midnight=Date.parse('2026-12-07T15:00:00Z');
  f.setTime(midnight-60_000);
  const user='daily-captain',first=await f.call(user,raid,{});
  f.setTime(midnight-19_300);
  const early=await f.call(user,'/rooms/'+first.code+'/action',f.finalMove(first,[2000,800,600,600]));
  assert.equal(early.status,'finished',early.error);
  assert.equal(early.raid.oil.remainingMs,320_000);
  f.setTime(midnight-1);
  const inFlight=await f.call(user,raid,{});
  assert.equal(inFlight.raid.oil.remainingMs,320_000);
  const before=await f.call(user,raid);
  assert.equal(before.oilMl,320);
  f.setTime(midnight);
  const after=await f.call(user,raid);
  assert.equal(after.oilMl,360);
  assert.equal(before.day,after.day);assert.equal(before.totalDamage,after.totalDamage);
  const resumed=await f.call(user,raid,{});
  assert.equal(resumed.code,inFlight.code);assert.equal(resumed.raid.oil.remainingMs,320_000);
  f.setTime(midnight+20_699);
  const done=await f.call(user,'/rooms/'+inFlight.code+'/action',f.finalMove(resumed,[2000,800,600,600]));
  assert.equal(done.status,'finished',done.error);assert.equal(done.raid.oil.remainingMs,300_000);
  const next=await f.call(user,raid,{});
  assert.notEqual(next.code,inFlight.code);assert.equal(next.raid.oil.remainingMs,360_000);
  const rows=f.db.prepare('SELECT oil_day, SUM(oil_spent_ms) spent, COUNT(*) n FROM kraken_raid_runs WHERE user_id=? GROUP BY oil_day ORDER BY oil_day').all(user);
  assert.deepEqual(rows.map(r=>[r.oil_day,r.spent,r.n]),[['2026-12-07',60_000,2],['2026-12-08',0,1]]);
});

test('the final JST midnight refills oil but does not extend a rolling seven-day raid',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const start=Date.parse('2026-12-08T01:33:00Z');
  const midnight=Date.parse('2026-12-14T15:00:00Z');
  const expiry=Date.parse('2026-12-15T01:33:00Z');
  const user='last-morning-captain';
  f.setTime(start);
  const initial=await f.call(user,raid);
  assert.equal(initial.closesAt,expiry);
  f.setTime(midnight-60_000);
  const before=await f.call(user,raid,{});
  f.setTime(midnight-19_300);
  const settled=await f.call(user,'/rooms/'+before.code+'/action',f.finalMove(before,[2000,800,600,600]));
  assert.equal(settled.status,'finished',settled.error);
  f.setTime(midnight-1);
  assert.equal((await f.call(user,raid)).oilMl,320);
  f.setTime(midnight);
  const refill=await f.call(user,raid);
  assert.deepEqual([refill.day,refill.oilMl,refill.closesAt,refill.closed],[initial.day,360,expiry,false]);
  f.setTime(expiry-1);
  const lastVoyage=await f.call(user,raid,{});
  assert.equal(lastVoyage.status,'playing',lastVoyage.error);
  const lateShot=f.openingMove(lastVoyage,{big:true});
  f.setTime(expiry);
  const late=await f.call(user,'/rooms/'+lastVoyage.code+'/action',lateShot);
  assert.deepEqual([late.status,late.raid.outcome],['finished','fallen']);
  assert.equal(f.db.prepare('SELECT 1 FROM actions WHERE action_id=?').get(lateShot.actionId),undefined,'the late shot was not accepted');
  const ended=await f.call(user,'/rooms/'+lastVoyage.code);
  assert.deepEqual([ended.status,ended.raid.outcome],['finished','fallen']);
  assert.equal((await f.call(user,raid)).closed,true);
  assert.equal((await f.call('new-departure',raid,{})).statusCode,409);
});

test('two different bosses share one calendar day’s oil; another boss never grants a free refill',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const t0=Date.parse('2026-12-07T06:00:00Z'),u='same-day-across-boss';f.setTime(t0);
  const one=await f.call(u,raid,{});
  f.setTime(t0+65_700);
  const done=await f.call(u,'/rooms/'+one.code+'/action',f.finalMove(one,[2000,800,600,600]));
  assert.equal(done.status,'finished',done.error);
  f.db.prepare('UPDATE kraken_raid_runs SET cannon_damage=15000 WHERE code=?').run(one.code);
  f.addWins(11,20);
  const status=await f.call(u,raid);
  assert.equal(status.day,'raid-lv-2');assert.equal(status.oilMl,295);assert.equal(status.totalDamage,0);
  const second=await f.call(u,raid,{});
  assert.equal(second.raid.oil.remainingMs,295_000);assert.notEqual(second.code,one.code);
});

test('co-op launch across midnight uses the departure day for every seat, not the lobby creation day',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const midnight=Date.parse('2026-12-07T15:00:00Z');f.setTime(midnight-60_000);
  const crew=['midnight-host','midnight-mate'];
  for(const id of crew){const v=await f.call(id,raid,{});
    f.setTime(midnight-50_000);
    const done=await f.call(id,'/rooms/'+v.code+'/action',f.finalMove(v,[2000,800,600,600]));
    assert.equal(done.status,'finished',done.error);
    f.setTime(midnight-60_000);
  }
  const lobby=await f.call(crew[0],raid,{mode:'coop'}),path='/rooms/'+lobby.code;
  await f.call(crew[1],path+'/join',{actionId:crypto.randomUUID()});
  f.setTime(midnight+1);
  const rev=(await f.call(crew[0],path)).revision;
  const battle=await f.call(crew[0],path+'/start',{actionId:crypto.randomUUID(),revision:rev});
  assert.equal(battle.status,'playing',battle.error);
  for(const id of crew)assert.equal((await f.call(id,path)).raid.oil.remainingMs,360_000);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_runs WHERE code=? AND oil_day=?').get(lobby.code,'2026-12-08').n,2);
});

test('daily-oil migration dates old receipts without changing their damage, oil or wallet',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  const folder=new URL('../drizzle/',import.meta.url);
  for(const file of readdirSync(folder).filter(f=>/^00[01]\d_.*\.sql$/.test(f)).sort())db.exec(readFileSync(new URL(file,folder),'utf8'));
  const midnight=Date.parse('2026-12-07T15:00:00Z');
  db.prepare('INSERT INTO kraken_raid_milestones(threshold,opened_at) VALUES(10,?)').run(midnight-400_000);
  db.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES(?,0,?,?,?)').run('ACTIVE','test','{}',midnight+1000);
  for(const [id,code,at] of [['u','DONE',midnight-1],['v','ACTIVE',null]])
    db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,oil_spent_ms,cannon_damage,settled_at) VALUES('raid-10',?,?,'','','100',1000,14000,17,?)").run(id,code,at);
  db.prepare("INSERT INTO avatar_wallets(user_id,gold) VALUES('u',87)").run();
  db.exec(readFileSync(new URL('0020_kraken_raid_daily_oil.sql',folder),'utf8'));
  assert.equal(db.prepare("SELECT gold FROM avatar_wallets WHERE user_id='u'").get().gold,87);
  assert.deepEqual(db.prepare('SELECT oil_day,oil_spent_ms,cannon_damage FROM kraken_raid_runs ORDER BY user_id').all().map(r=>Object.values(r)),[['2026-12-07',14000,17],['2026-12-08',14000,17]]);
});


test('the campaign deadline closes a waiting crew and freezes an active table without changing accounts',async t=>{
  const f=setup();t.after(()=>f.db.close());const h='harbor-crew';
  const lobby=await f.call(h,raid,{mode:'coop'}),v=await f.call('at-sea',raid,{});
  const room=f.stored(v.code);room.raid.clock={remainingMs:80_000};f.put(room);
  const before=await f.call('at-sea','/me');
  f.setTime(room.raid.closesAt);
  const loss=await f.call('at-sea','/rooms/'+v.code);
  assert.equal(loss.raid.outcome,'fallen');assert.equal(loss.status,'finished');
  assert.equal(loss.match.round.phase,'over');assert.equal(loss.match.round.winner,null);
  assert.equal(loss.raid.clockExpired,undefined,'not the per-voyage limit');
  assert.ok(loss.match.round.players[1].hand.every(c=>!c.id),'hidden hands remain hidden');
  const c=await f.call(h,'/rooms/'+lobby.code);assert.equal(c.status,'cancelled');assert.equal(c.raid.outcome,'fallen');
  const lateJoin=await f.call('outsider','/rooms/'+lobby.code+'/join',{revision:0,actionId:crypto.randomUUID()});
  assert.notEqual(lateJoin.statusCode,200);
  const after=await f.call('at-sea','/me');assert.equal(after.user.rating,before.user.rating);assert.equal(after.user.games,before.user.games);
});

test('actual accepted five-card play and actual eight-cut win a pending jackpot through HTTP',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const user='visible-jackpot',v=await f.call(user,raid,{}),path='/rooms/'+v.code;
  const a=f.openingMove(v,{big:true});
  let r=f.stored(v.code);
  r.raid.jackpot={state:'pending',stage:0,round:1};
  f.put(r);
  const first=await f.call(user,path+'/action',a);
  assert.equal(first.statusCode,200,first.error);
  assert.deepEqual(first.raid.jackpot,{state:'pending',stage:1,lastMark:'role'});
  const b=f.openingMove(first);
  r=f.stored(v.code);
  r.match.round.players[0].hand.find(c=>c.num===8).major=false;
  f.put(r);
  const second=await f.call(user,path+'/action',b);
  assert.equal(second.statusCode,200,second.error);
  assert.deepEqual(second.raid.jackpot,{state:'won',stage:2,lastMark:'cut'});
  assert.equal(second.raid.jackpotPoints,undefined,'pending result is not a wallet payout');
});

test('private fish sail tone is visible only to the selected seat without removing the actual play',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const users=['sound-captain','sound-mate'];
  const v=await f.call(users[0],raid,{mode:'coop'}),path='/rooms/'+v.code;
  await f.call(users[1],path+'/join',{actionId:crypto.randomUUID()});
  const lobby=await f.call(users[0],path);
  const start=await f.call(users[0],path+'/start',{revision:lobby.revision,actionId:crypto.randomUUID()});
  assert.equal(start.statusCode,200,start.error);
  const room=f.stored(v.code);
  room.match.round.events.push({type:'play',by:0,kind:'normal',cards:[card(9)],raidTone:'signal',raidToneFor:1});
  f.put(room);
  for(const [seat,u] of users.entries()){
    const see=await f.call(u,path);
    const e=see.match.round.events.at(-1);
    assert.equal(e.type,'play');
    assert.equal(e.raidTone,seat===1?'signal':undefined);
    assert.equal(e.raidToneFor,undefined);
  }
});

test('a private color forecast accepts the right lock BEFORE instructions and never reveals it to the crew',async t=>{
  const f=setup();t.after(()=>f.db.close());
  const users=['early-lock','early-teammate'];
  const v=await f.call(users[0],raid,{mode:'coop'}),path='/rooms/'+v.code;
  await f.call(users[1],path+'/join',{actionId:crypto.randomUUID()});
  const lobby=await f.call(users[0],path);
  const current=await f.call(users[0],path+'/start',{revision:lobby.revision,actionId:crypto.randomUUID()});
  const r=f.stored(v.code), q=r.match.round;
  const first=card(9,'wand'), answer=card(13,'wand');
  q.phase='play';q.turn=0;q.last=1;q.back=false;q.lock=null;q.cut=false;q.trashBy=null;q.passed=[];
  q.events=[];q.field={plays:[{by:1,cards:[first]}],count:1,kind:'normal',num:9};
  q.players[0].hand=[answer,card(14,'cup')];
  r.raid.encounterPlan={kind:'school',round:1,state:'pending',previewing:true,dynamic:true,id:1,targetSeat:0,suit:'wand'};
  f.put(r);
  const self=await f.call(users[0],path),other=await f.call(users[1],path);
  assert.equal(self.raid.encounter.previewing,true);
  assert.equal(other.raid.encounter,undefined);
  const played=await f.call(users[0],path+'/action',{revision:current.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids:[answer.id]}});
  assert.equal(played.statusCode,200,played.error);
  assert.equal(played.raid.encounter.state,'great');
  assert.equal(played.raid.encounter.early,true);
  assert.equal(played.raid.encounter.previewing,undefined);
  assert.equal(f.stored(v.code).raid.heat.bank,50);
  assert.equal((await f.call(users[1],path)).raid.encounter,undefined);
});

test('a real cue survives a missed first response and the full instructions do not consume the event',async()=>{
  const {unveilRaidEncounter,recordEncounterPlay}=await import('../server/raid-encounters.mjs');
  const p={id:7,kind:'school',round:2,state:'pending',previewing:true,dynamic:true,targetSeat:0,suit:'wand'};
  const room={members:[{id:'host'},{id:'mate'},{id:null}],raid:{encounterPlan:p,heat:{bank:0}}};
  unveilRaidEncounter(room,p,2,'play');unveilRaidEncounter(room,p,1,'play');unveilRaidEncounter(room,p,0,'draw');
  assert.equal(p.previewing,true);
  unveilRaidEncounter(room,p,0,'pass');
  assert.equal(p.previewing,false);assert.equal(p.state,'pending');
  recordEncounterPlay(room,p,1,[{type:'play',by:1,kind:'normal',cards:[card(13,'wand')]},{type:'lock',suit:'wand'}]);
  assert.equal(room.raid.encounterPlan.state,'great');assert.equal(room.raid.encounterPlan.early,undefined);
});


test('JP draws once at a twelve-percent cutoff after two distinct successes', async()=>{
  const {advanceRaidJackpot,RAID_JACKPOT_CHANCE}=await import('../server/raid-encounters.mjs');
  assert.equal(RAID_JACKPOT_CHANCE,.12);
  for(const [u,signal] of [[.11999,true],[.12,false]]){
    const room={status:'playing',members:[{id:'a'}],match:{raidTimed:true,played:0,round:{phase:'play'}},
      raid:{heat:{greatKinds:['eye']},oil:[360000]}};
    advanceRaidJackpot(room,0,[],()=>assert.fail('not qualified'));
    room.raid.heat.greatKinds.push('gold');
    advanceRaidJackpot(room,0,[],()=>u);
    assert.equal(!!room.raid.jackpot,signal);
    advanceRaidJackpot(room,0,[],()=>assert.fail('must not reroll'));
  }
});

test('jackpot holds the first mark through a deal, counts the closing play, and gives no third deal',async()=>{
  const {advanceRaidJackpot,publicRaidJackpot,raidJackpotReward,RAID_JACKPOT_POINTS}=await import('../server/raid-encounters.mjs');
  const seed=()=>({status:'playing',members:[{id:'a'}],match:{raidTimed:true,played:1,round:{phase:'play'}},
    raid:{heat:{greatKinds:['gold','lamps']},oil:[360000]}});
  const cut=[{type:'play',by:0,kind:'normal',cards:[card(8)]},{type:'cut'}];
  const role=[{type:'play',by:0,kind:'role',cards:seq}];
  const r=seed(),never=()=>assert.fail('no repeat draw');
  advanceRaidJackpot(r,0,[],()=>0);
  assert.equal(publicRaidJackpot(r).nextDeal,true);
  advanceRaidJackpot(r,0,cut,never);
  r.match.round.phase='over';
  advanceRaidJackpot(r,0,[],never);
  assert.equal(publicRaidJackpot(r).state,'pending');
  r.match.played++;r.match.round.phase='play';
  assert.deepEqual(publicRaidJackpot(r),{state:'pending',stage:1,nextDeal:false,lastMark:'cut'});
  r.match.round.phase='over';advanceRaidJackpot(r,0,role,never);
  assert.equal(publicRaidJackpot(r).state,'won');
  assert.equal(raidJackpotReward(r),RAID_JACKPOT_POINTS);
  const late=seed();
  advanceRaidJackpot(late,0,[],()=>0);advanceRaidJackpot(late,0,cut,never);
  late.match.played+=2;advanceRaidJackpot(late,0,role,never);
  assert.equal(publicRaidJackpot(late).state,'missed');
  assert.equal(raidJackpotReward(late),0);
  const ended=seed();
  advanceRaidJackpot(ended,0,[],()=>0);ended.status='finished';
  assert.equal(publicRaidJackpot(ended).state,'missed');
});

test('competitive raid: actual accepted major final play shares ordinary prize with the crew, atomically once',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const users=['captain','second','third','fourth'];
  const lobby=await f.call(users[0],raid,{mode:'coop'}), path='/rooms/'+lobby.code;
  for(const user of users.slice(1))assert.equal((await f.call(user,path+'/join',{actionId:crypto.randomUUID()})).statusCode,200);
  let view=await f.call(users[0],path);
  view=await f.call(users[0],path+'/start',{revision:view.revision,actionId:crypto.randomUUID()});
  assert.equal(view.raid.competitive,true);
  const move=f.finalMove(view,[30,30,30,30]),room=f.stored(view.code);
  room.match.round.players[0].hand[0].major=true;
  room.match.round.players[0].hand[0].suit='arcana';
  room.raid.competition.pot=20;
  f.put(room);
  f.failNext();
  assert.equal((await f.call(users[0],path+'/action',move)).statusCode,503);
  assert.ok(users.every(u=>gold(f,u)===0));
  const done=await f.call(users[0],path+'/action',move);
  assert.equal(done.statusCode,200,done.error);
  assert.equal(done.raid.roundAward.normal,25);
  const shares=f.stored(view.code).raid.competition.normalShares;
  assert.deepEqual([...shares].sort(),[6,6,6,7]);
  assert.equal(done.raid.normalRewardPoints,shares[0]);
  assert.equal((await f.call(users[1],path)).raid.rewardPoints,shares[1]);
  await f.call(users[0],path+'/action',move);
  assert.deepEqual(users.map(u=>gold(f,u)),shares);
});

test('accepted 8 counters a charge; a crewmate reconnects and fires one boosted shot after a failed write',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const lobby=await f.call('host',raid,{mode:'coop'}),path='/rooms/'+lobby.code;
  await f.call('mate',path+'/join',{actionId:crypto.randomUUID()});
  let v=await f.call('host',path);
  v=await f.call('host',path+'/start',{revision:v.revision,actionId:crypto.randomUUID()});
  const counter=f.openingMove(v),r=f.stored(v.code);
  r.match.round.players[0].hand[0].major=false;r.match.round.players[0].hand[0].suit='cup';
  r.raid.counterAssists=true;delete r.raid.interceptCannon; // A saved crew-assist voyage.
  r.raid.competition.event={kind:'rush',state:'pending',sequence:1,previewing:true};f.put(r);
  v=await f.call('host',path+'/action',counter);assert.equal(v.statusCode,200,v.error);
  const mate=await f.call('mate',path);assert.ok(mate.raid.encounter.crewReady);
  const shot=f.openingMove(mate,{big:true}),s=f.stored(v.code),round=s.match.round;
  round.players[1].hand=round.players[0].hand;
  round.players[0].hand=[{id:'spare-host',num:13,suit:'cup',major:false}];
  // openingMove normally clears the history. Preserve the authoritative counter index.
  round.events=v.match.round.events;round.turn=1;f.put(s);
  f.failNext();assert.equal((await f.call('mate',path+'/action',shot)).statusCode,503);
  await Promise.all([f.call('mate',path+'/action',shot),f.call('mate',path+'/action',shot)]);
  const end=f.stored(v.code),hits=end.match.round.events.filter(e=>e.raidCrewBonus);
  assert.equal(hits.length,1);assert.equal(hits[0].by,1);
  assert.equal(end.raid.cannonTotals[1],hits[0].raidDamage);
  assert.equal(end.raid.competition.armedAfter[1],undefined);
});

test('competitive online launch deals three human seats and no Kraken arm',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const lobby=await f.call('h',raid,{mode:'coop'}),path='/rooms/'+lobby.code;
  for(const user of ['b','c'])assert.equal((await f.call(user,path+'/join',{actionId:crypto.randomUUID()})).statusCode,200);
  const latest=await f.call('h',path);
  const active=await f.call('h',path+'/start',{revision:latest.revision,actionId:crypto.randomUUID()});
  assert.equal(active.statusCode,200,active.error);
  assert.deepEqual([active.seats,active.raid.clock.totalMs,active.raid.clock.startDistanceM],[3,252000,403.2]);
  const partner=await f.call('b',path);
  assert.equal(partner.raid.clock.startDistanceM,active.raid.clock.startDistanceM);
});

test('the campaign lasts seven full days; a fallen harbor repairs itself without a rematch',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const day=86_400_000, start=Date.parse('2026-12-08T03:00:00Z');
  f.setTime(start);
  const first=await f.call('A',raid);
  assert.equal(first.closesAt,start+7*day);
  f.setTime(start+day+1);
  assert.equal((await f.call('A',raid)).closed,false);
  // Another 10 wins while still open must not replace the active week.
  f.addWins(11,20);
  f.setTime(start+7*day-1);
  assert.equal((await f.call('A',raid)).day,'raid-lv-1');
  f.setTime(start+7*day);
  const rebuilt=await f.call('A',raid+'?entrance=1');
  assert.equal(rebuilt.open,true,'the next raid can coexist with reconstruction');
  assert.equal(rebuilt.recovery.phase,'damaged');
  assert.equal((await f.call('A',raid+'?day=raid-lv-1')).outcome,'fallen');
  f.setTime(start+8*day);assert.equal((await f.call('A',raid+'?entrance=1')).recovery.phase,'repairing');
  f.setTime(start+10*day);assert.equal((await f.call('A',raid+'?entrance=1')).recovery,undefined);
  assert.equal(f.db.prepare("SELECT name FROM profiles WHERE user_id='A'").get().name,'旅人');
});

test('an independently paused raid rejects new departures but preserves access to a voyage and normal tables',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const a=await f.call('A',raid,{});
  const pause={raidEntryPaused:true};
  const status=await f.call('B',raid,undefined,pause);
  assert.equal(status.entryPaused,true);
  const blocked=await f.call('B',raid,{},pause);
  assert.equal(blocked.statusCode,409);assert.match(blocked.error,/新規出航を一時休止中/);
  assert.equal((await f.call('A',raid,{},pause)).code,a.code,'existing voyager resumes');
  assert.equal((await f.call('A','/rooms/'+a.code,undefined,pause)).code,a.code);
  assert.equal((await f.call('B','/rooms',{seats:4},pause)).statusCode,201);
});

test('one Crimson win cannot unlock an ordinary raid; two simultaneous normal wins name only the accepted tenth',async t=>{
  const f=setup(9,true);t.after(()=>f.db.close());
  async function start(id,name,rating){
    await f.call(id,'/me');
    f.db.prepare('UPDATE profiles SET name=?,rating=? WHERE user_id=?').run(name,rating,id);
    const room=await f.call(id,'/rooms',{seats:3,ratedCpu:true});
    const path='/rooms/'+room.code;
    const playing=await f.call(id,path+'/start',{revision:room.revision,actionId:crypto.randomUUID(),fillCpu:true},{christmasRandom:()=>.99});
    assert.equal(playing.statusCode,200,playing.error);
    assert.equal(f.stored(room.code).kraken,true);
    return {path,room,playing};
  }
  const red=await start('red','紅の船長',1500);
  assert.equal(f.stored(red.room.code).crimsonKraken,true);
  const redResult=await f.call('red',red.path+'/action',f.finalMove(red.playing,[3997,1,1,1]));
  assert.equal(redResult.status,'finished');
  const waiting=await f.call('X',raid);
  assert.equal(waiting.waiting,true);
  const alpha=await start('normal-a','ジャック',1300);
  const beta=await start('normal-b','ミナ',1300);
  const moveA=f.finalMove(alpha.playing,[2998,1,1]);
  const moveB=f.finalMove(beta.playing,[2998,1,1]);
  const both=await Promise.all([f.call('normal-a',alpha.path+'/action',moveA),f.call('normal-b',beta.path+'/action',moveB)]);
  assert.deepEqual(both.map(r=>r.status),['finished','finished']);
  const first=f.db.prepare('SELECT user_id FROM actions WHERE action_id IN (?,?) ORDER BY rowid LIMIT 1').get(moveA.actionId,moveB.actionId).user_id;
  const live=await f.call('X',raid);
  assert.equal(live.callerName,first==='normal-a'?'ジャック':'ミナ');
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_milestones').get().n,1);
});

test('release retains 12 historical wins but opens level 1 at the next real multiple, 20',async t=>{
  const f=setup(12);t.after(()=>f.db.close());
  // Reapply just the actual launch-baseline INSERT over a v182-like win ledger.
  f.db.exec('DELETE FROM kraken_raid_launch');
  const sql=readFileSync(new URL('../drizzle/0024_kraken_raid_levels.sql',import.meta.url),'utf8');
  f.db.exec(sql.split('--> statement-breakpoint').find(x=>x.includes('INSERT INTO kraken_raid_launch')));
  assert.equal(f.db.prepare('SELECT baseline_threshold FROM kraken_raid_launch').get().baseline_threshold,10);
  const idle=await f.call('visitor',raid);
  assert.equal(idle.waiting,true);
  f.addWins(13,20);
  const live=await f.call('visitor',raid);
  assert.deepEqual([live.day,live.level,live.hp,live.crimson],['raid-lv-1',1,15000,false]);
});

test('active raid suppresses new regular encounters but not documented Crimson progression',async t=>{
  const f=setup(10);t.after(()=>f.db.close());
  const live=await f.call('visitor',raid);
  const start=async (player,rating)=>{
    await f.call(player,'/me');
    f.db.prepare('UPDATE profiles SET rating=? WHERE user_id=?').run(rating,player);
    const room=await f.call(player,'/rooms',{ratedCpu:true,seats:4});
    const path='/rooms/'+room.code;
    const view=await f.call(player,path+'/start',{actionId:crypto.randomUUID(),revision:room.revision,fillCpu:true},{christmasRandom:()=>.99});
    assert.equal(view.statusCode,200,view.error);
    return {path,view,room:f.stored(room.code)};
  };
  const suppressed=await start('regular-blocked',1300);
  assert.equal(!!suppressed.room.kraken,false);
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM kraken_encounters WHERE user_id='regular-blocked'").get().n,0);

  for(let n=1;n<=4;n++)f.db.prepare('INSERT INTO crimson_kraken_encounters VALUES(?,?,1)').run('fixture','red-'+n);
  const red=await start('red-tenth',1500);
  assert.equal(red.room.crimsonKraken,true);
  await f.call('red-tenth',red.path+'/action',f.finalMove(red.view,[2997,1,1,1]));
  const queued=await f.call('visitor',raid);
  assert.deepEqual([queued.day,queued.crimson],[live.day,false]);
  f.setTime(live.closesAt);
  const next=await f.call('visitor',raid);
  assert.deepEqual([next.crimson,next.level,next.maxHp],[true,2,20000]);
  assert.ok(next.callerName,'genuine fifth Crimson victory names the caller');
  const sailing=await f.call('visitor',raid,{});
  assert.deepEqual([sailing.raid.crimson,sailing.raid.level,sailing.raid.maxHp],[true,2,20000]);
  f.db.prepare('UPDATE kraken_raid_runs SET cannon_damage=15000 WHERE code=?').run(sailing.code);
  assert.equal((await f.call('visitor',raid)).hp,5000);
  assert.equal((await start('regular-still-blocked',1300)).room.kraken,undefined);
  f.db.prepare('UPDATE kraken_raid_runs SET cannon_damage=20000 WHERE code=?').run(sailing.code);
  assert.equal((await f.call('visitor',raid)).defeated,true);
  assert.equal((await start('regular-can-return',1300)).room.kraken,true);
  f.addWins(11,20);
  const third=await f.call('visitor',raid);
  assert.deepEqual([third.day,third.crimson,third.level,third.hp],['raid-lv-3',false,3,25000]);
  assert.notEqual((await f.call('visitor',raid,{})).code,sailing.code,'past Crimson receipt does not block a later ordinary voyage');
});

test('the detailed guide refuses direct and cached pre-raid access and closes at expiry',async t=>{
  const f=setup(9);t.after(()=>f.db.close());
  const db=f.api;
  const request=new Request('https://game.example/tarot-kingdom-raid-guide.html?lang=en');
  let now=1796691000000;
  const options={enabled:true,identity:{id:'guest'},now:()=>now,readGuide:()=>'<h1>Guide</h1>'};
  const before=await serveRaidGuide(request,db,options);
  assert.equal(before.status,302);assert.equal(before.headers.get('Location'),'/tarot-kingdom-table.html?raid=1&lang=en');
  assert.equal(await before.text(),'');
  f.addWins(10,10);
  assert.equal((await serveRaidGuide(request,db,{...options,identity:null})).status,302);
  const open=await serveRaidGuide(request,db,options);
  assert.equal(open.status,200);assert.equal(await open.text(),'<h1>Guide</h1>');
  assert.match(open.headers.get('Cache-Control'),/no-store/);
  now+=7*86400000;
  assert.equal((await serveRaidGuide(request,db,options)).status,302);
});
test('a sailed-out seat cannot stall Devil exchange after every other captain answered',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const users=['captain','mate-1','out-of-oil','mate-3'];
  let view=await f.call(users[0],raid,{mode:'coop'}),path='/rooms/'+view.code;
  for(const user of users.slice(1))await f.call(user,path+'/join',{actionId:crypto.randomUUID()});
  view=await f.call(users[0],path);
  view=await f.call(users[0],path+'/start',{revision:view.revision,actionId:crypto.randomUUID()});
  const room=f.stored(view.code),r=room.match.round;
  // Reproduce the saved state after an oil penalty hits a pending choice:
  // an empty lantern, three answers, and no remaining running oil clock.
  room.raid.oil=[13500,27500,0,44000];
  room.raid.clock={totalMs:300000,remainingMs:111500};
  room.deathSwapWindow='pending-exchange';
  r.players.forEach((player,i)=>{player.hand=[{id:'picked-'+i,num:3+i,suit:'wand',major:false}];});
  Object.assign(r,{phase:'deathSwap',turn:2,last:3,winner:null,events:[],
    field:{kind:null,count:0,plays:[]},deathSwap:{mode:'devil',seats:[3,0,1,2],choices:{0:'picked-0',1:'picked-1',3:'picked-3'}}});
  f.put(room);

  const pending=await f.call(users[0],path);
  assert.equal(pending.turnDurationMs,0,'polling clients must schedule an automatic tick for the pending departed seat');
  const updated=await f.call(users[0],path+'/tick',{revision:pending.revision,actionId:crypto.randomUUID()});
  assert.equal(updated.statusCode,200,updated.error);
  assert.equal(updated.revision,pending.revision+1);
  assert.equal(updated.match.round.phase,'play');
  const after=f.stored(view.code);
  assert.equal(after.match.round.phase,'play','the completed exchange must persist');
  assert.equal(after.match.round.players[2].hand[0].id,'picked-2','the departed seat did not participate');
  assert.equal(after.match.round.events.filter(e=>e.type==='deathSwapComplete').length,1);
  assert.equal((await f.call(users[1],path)).revision,updated.revision);
});

test('saved combo-version raid shots scale by frozen ship and rating, advance only their own capped round combo, and reset on next deal',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const user='rapid-crew';
  await f.call(user,'/me');
  f.db.prepare('UPDATE profiles SET rating=1400 WHERE user_id=?').run(user);
  let v=await f.call(user,raid,{}),path='/rooms/'+v.code;
  const opened=f.stored(v.code);opened.raid.cannonRules='combo-v1';f.put(opened);
  assert.equal(opened.raid.cannonRatings[0],1400);
  assert.equal(v.raid.cannonRatings,undefined);
  f.db.prepare('UPDATE profiles SET rating=1000 WHERE user_id=?').run(user);
  for(const [index,expected] of [[0,88],[1,92],[2,97],[3,96]]){
    const payload=f.openingMove(v,{big:true});
    v=await f.call(user,path+'/action',payload);
    assert.equal(v.statusCode,200,v.error);
    const hit=v.match.round.events.find(e=>e.raidDamage);
    assert.equal(hit.raidDamage,expected);
    assert.equal(hit.raidCombo,index===0?undefined:index+1);
    const retry=await f.call(user,path+'/action',payload,{raidDamageRandom:()=>assert.fail('retry must not reroll a shot')});
    assert.equal(retry.raid.damage,v.raid.damage);
  }
  assert.equal(v.raid.damage,373);
  const staged=f.stored(v.code);staged.match.round.phase='over';f.put(staged);
  const next=await f.call(user,path+'/next',{revision:v.revision,actionId:crypto.randomUUID()});
  assert.equal(next.statusCode,200,next.error);
  assert.equal(f.stored(v.code).raid.cannonStreaks,undefined);
  const hit=await f.call(user,path+'/action',f.openingMove(next,{big:true}));
  assert.equal(hit.match.round.events.find(e=>e.raidDamage)?.raidCombo,undefined);
  assert.equal(hit.raid.damage,462);
});

test('per-cannon cap applies after variance; base, rating endpoints and small-cannon combo stay distinct',async()=>{
  const {raidAttackRating,raidHitDamage,RAID_CANNON_V2}=await import('../server/raid-damage.mjs');
  assert.deepEqual([900,1000,1100,1200,1400,1500].map(raidAttackRating),[1000,1000,1100,1200,1400,1400]);
  assert.deepEqual([raidHitDamage(998,()=>.9),raidHitDamage(999,()=>.9),raidHitDamage(1400,()=>.1)],[999,999,999]);
  const light=by=>[{type:'play',by,kind:'normal',cards:[{}]},{type:'clear',by}];
  const events=[...light(0),...light(1),...light(0),...light(2),...light(0),...light(0)];
  const room={members:[{id:'captain'},{id:'mate'},{id:null}],raid:{cannonRules:RAID_CANNON_V2,multiplier:100,competition:true,cannonRatings:[1000,1200,1400]},match:{round:{events}}};
  assert.equal(creditRaidCannon(room,0,()=>.5),true);
  assert.deepEqual(events.filter(e=>e.raidDamage).map(e=>[e.by,e.raidDamage,e.raidCombo]),[[0,21,undefined],[1,25,undefined],[0,24,2],[0,27,3],[0,27,4]]);
  assert.deepEqual(room.raid.cannonTotals,[99,25,0]);
  assert.equal(creditRaidCannon(room,events.length,()=>.5),false);
});

test('field cannon: role replies shoot immediately; the final clearer gets only the unspent cards',()=>{
  const hit=(by,kind,nums)=>({type:'play',by,kind,cards:nums.map(num=>({num,id:crypto.randomUUID()}))});
  const events=[hit(0,'normal',[5]),hit(1,'normal',[7]),hit(0,'normal',[9]),
    hit(1,'call',[6,7,8,10]),hit(2,'role',[8,9,10,11,12]),{type:'clear',by:2}];
  const room={members:[{id:'a'},{id:'b'},{id:'c'}],raid:{cannonRules:'field-sum-v1',multiplier:100,competitive:true},
    match:{round:{events}}};
  // Feed each event like separate accepted actions, preserving older event receipts.
  const history=[...events];events.length=0;
  for(const [i,event] of history.entries()){events.push(event);creditRaidCannon(room,i);}
  assert.deepEqual(events.map(e=>e.raidDamage??0),[0,0,0,40,50,12]);
  assert.deepEqual(room.raid.cannonTotals,[0,40,62]);
  assert.equal(creditRaidCannon(room,events.length),false);
});

test('field cannon: splitting the same normal cards into pass clears produces no extra damage',()=>{
  function run(split){
    const events=[];
    for(const [i,num] of [2,5,7,9].entries()){
      events.push({type:'play',by:0,kind:'normal',cards:[{id:'shot-'+i,num}]});
      if(split)events.push({type:'clear',by:0});
    }
    if(!split)events.push({type:'clear',by:0});
    const room={members:[{id:'human'}],raid:{competitive:true,cannonRules:'field-sum-v1',multiplier:116,cannonRatings:[1400]},match:{round:{events}}};
    assert.equal(creditRaidCannon(room,0,()=>assert.fail('splitting may not buy more damage rolls')),true);
    return room.raid.cannonTotals[0];
  }
  assert.equal(run(true),run(false));
});

test('launching into a pre-update campaign preserves its HP and legacy cannon rules',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  f.db.prepare('INSERT INTO kraken_raid_milestones(threshold,opened_at,level,max_hp) VALUES(10,?,1,3000)').run(Date.parse('2026-12-07T03:00:00Z'));
  const old=await f.call('A',raid,{});
  assert.equal(old.statusCode,200,old.error);
  assert.equal(old.raid.maxHp,3000);
  assert.equal(f.stored(old.code).raid.cannonRules,undefined);
  const hit=await f.call('A','/rooms/'+old.code+'/action',f.openingMove(old,{big:true}),{raidDamageRandom:()=>.5});
  assert.equal(hit.raid.damage,3);
  assert.equal((await f.call('B',raid)).hp,2997);
});

test('v185 in-flight raid: cumulative tied leaders, no backfill, and replay-safe equipment',async t=>{
  const f=setup(10,false,true);t.after(()=>f.db.close());
  const a=await f.call('A',raid,{}), b=await f.call('B',raid,{});
  const day=f.stored(a.code).raid.day, shots=[f.openingMove(a,{big:true}),f.openingMove(b)];
  const record=f.db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage,settled_at,oil_spent_ms,oil_day) VALUES(?,?,?,?,'nameless',100,1000,?,12345,7200,'2026-12-07')");
  for(const [user,code,n] of [['X','OLD001',7000],['X','OLD002',450],['Y','OLD003',7450],['Z','OLD004',97]])
    record.run(day,user,code,user,n);
  const opened=f.db.prepare('SELECT opened_at FROM kraken_raid_milestones WHERE threshold=10').get().opened_at;
  f.db.prepare('INSERT INTO kraken_raid_milestones(threshold,opened_at,defeated_at) VALUES(1,?,?),(2,?,NULL)').run(opened-2e9,opened-1.9e9,opened-1.8e9);
  record.run('raid-1','old','PAST01','old',15000);record.run('raid-2','failed','PAST02','failed',14000);
  const snapshot=()=>Object.fromEntries(['rooms','kraken_raid_milestones','kraken_raid_runs','avatar_wallets','active_players','kraken_raid_launch','kraken_raid_callers'].map(name=>[name,f.db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all()]));
  const status=await f.call('A',raid), before=snapshot();
  assert.equal(status.maxHp,15000);assert.equal(status.hp,3);
  f.db.exec(readFileSync(new URL('../drizzle/0025_kraken_raid_top_finishes.sql',import.meta.url),'utf8'));
  assert.deepEqual(snapshot(),before);assert.deepEqual(await f.call('A',raid),status);
  const awards=()=>f.db.prepare('SELECT user_id,threshold FROM kraken_raid_top_finishes ORDER BY user_id').all().map(r=>[r.user_id,r.threshold]);
  assert.deepEqual(awards(),[]);
  assert.equal((await f.call('X','/flag-loadout',{flagId:'raid-gyotaku'})).statusCode,409);
  const hit=(who,view,shot)=>f.call(who,'/rooms/'+view.code+'/action',shot);
  f.failNext();assert.equal((await hit('A',a,shots[0])).statusCode,503);assert.deepEqual(awards(),[]);
  const results=await Promise.all([hit('A',a,shots[0]),hit('B',b,shots[1])]);
  assert.ok(results.every(r=>r.statusCode===200));assert.equal((await f.call('A',raid)).outcome,'saved');
  assert.deepEqual(awards(),[['X',10],['Y',10]]);
  await Promise.all([hit('A',a,shots[0]),hit('B',b,shots[1])]);
  await f.call('old',raid+'?day=raid-1');await f.call('failed',raid+'?day=raid-2');
  assert.deepEqual(awards(),[['X',10],['Y',10]]);
  // Simulate installing the new claim feature after this migration-era award.
  f.db.exec('UPDATE kraken_raid_victory_policy SET legacy_through_level=1');
  for(const who of ['X','Y']){
    assert.equal((await f.call(who,'/flag-loadout?raidFlags=1')).raidTopFinishes,1);
    assert.equal((await f.call(who,'/flag-loadout',{flagId:'raid-gyotaku'})).flagId,'raid-gyotaku');
  }
  for(const who of ['A','B','Z','old','failed'])
    assert.equal((await f.call(who,'/flag-loadout',{flagId:'raid-gyotaku'})).statusCode,409);
});

test('a saved dealer-cycle voyage keeps its fourth-deal JP and fifth-deal homecoming',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const users=['crew-a','crew-b','crew-c','crew-d'];
  const lobby=await f.call(users[0],raid,{mode:'coop'}),path='/rooms/'+lobby.code;
  const step=(who,op,body={})=>f.call(who,path+'/'+op,{actionId:crypto.randomUUID(),...body});
  for(const user of users.slice(1))await step(user,'join');
  let v=await f.call(users[0],path);
  v=await step(users[0],'start',{revision:v.revision});
  let payout=0;
  for(const [n,winner] of [0,1,2,3,0].entries()){
    const r=f.stored(v.code),m=r.match,q=m.round,c=r.raid.competition;
    assert.equal(r.raid.dealerCycle,true);
    if(n===0){delete r.raid.sharedPrize;delete r.raid.finalDealerJackpot;} // persisted 5786494 voyage
    assert.equal(c.round,n+1);
    assert.equal(q.dealer,[0,0,1,2,3][n]);
    Object.assign(q,{phase:'play',winner:null,openingWin:null,turn:winner,field:{plays:[]},events:[],lastPlay:null,passed:[],cut:false,back:false,lock:null,trashBy:null});
    q.players.forEach((p,i)=>p.hand=[{id:'cycle-'+i,num:7,suit:'cup',major:false}]);
    if(n===3){c.jp='active';c.jpPot=30;}
    if(n===4){assert.equal(c.jp,'won');assert.equal(c.jpPot,0);}
    c.pot=10;f.put(r);
    const request={revision:v.revision,actionId:crypto.randomUUID(),action:{type:'play',kind:'normal',ids:['cycle-'+winner]}};
    v=await f.call(users[winner],path+'/action',request);
    assert.equal(v.statusCode,200,v.error);assert.equal(v.match.played,n+1);
    assert.equal(v.match.lastResult.repeat,n===0);
    assert.equal(v.raid.roundAward.normal,10);
    assert.equal(v.raid.roundAward.bonus,n===3?35:0);
    payout+=v.raid.roundAward.normal+v.raid.roundAward.bonus;
    assert.equal(v.status,n===4?'finished':'playing');
    const rejoined=await f.call(users[0],path);
    assert.equal(rejoined.status,v.status);assert.equal(rejoined.match.played,n+1);
    await f.call(users[winner],path+'/action',request);
    if(n<4)v=await step(users[0],'next',{revision:v.revision});
  }
  assert.equal(payout,85);
  assert.deepEqual(users.map(u=>gold(f,u)),[20,10,10,45]);
  assert.equal((await step(users[0],'next',{revision:v.revision})).statusCode,409);
});

async function finalDealerFixture(t,roll){
  const f=setup(10,true);t.after(()=>f.db.close());
  const users=['final-a','final-b','final-c','final-d'];
  const code=(await f.call(users[0],raid,{mode:'coop'})).code,path='/rooms/'+code;
  const op=(user,which,body={})=>f.call(user,path+'/'+which,{actionId:crypto.randomUUID(),...body});
  for(const user of users.slice(1))await op(user,'join');
  let v=await f.call(users[0],path);
  v=await op(users[0],'start',{revision:v.revision});
  const original=crypto.getRandomValues.bind(crypto);
  t.mock.method(crypto,'getRandomValues',array=>{
    if(array instanceof Uint32Array && array.length===1){array[0]=Math.floor(roll()*2**32);return array;}
    return original(array);
  });
  const stored=()=>f.stored(code);
  const next=async()=>{
    const request={actionId:crypto.randomUUID(),revision:v.revision};
    v=await f.call(users[0],path+'/next',request);
    assert.equal(v.statusCode,200,v.error);
    const replay=await f.call(users[0],path+'/next',request);
    assert.equal(replay.revision,v.revision);
    assert.deepEqual(replay.raid.jackpot,v.raid.jackpot);
    return v;
  };
  const win=async(seat,role=false)=>{
    const r=stored(),q=r.match.round;
    q.players.forEach((p,i)=>p.hand=[card(7,['cup','wand','coin','sword'][i])]);
    const hand=role?seq:[card(7,'arcana',true)];
    q.players[seat].hand=hand;
    Object.assign(q,{phase:'play',winner:null,turn:seat,field:{plays:[]},events:[],lastPlay:null,
      openingWin:null,passed:[],cut:false,back:false,lock:null,trashBy:null});
    f.put(r);
    const request={actionId:crypto.randomUUID(),revision:v.revision,action:{type:'play',kind:role?'role':'normal',ids:hand.map(c=>c.id)}};
    v=await f.call(users[seat],path+'/action',request);
    assert.equal(v.statusCode,200,v.error);
    const replay=await f.call(users[seat],path+'/action',request);
    assert.equal(replay.revision,v.revision);
    return v;
  };
  return {f,users,code,path,stored,win,next,view:()=>v};
}
for(const [label,hit,winner] of [['dealer wins',true,3],['nondealer wins',true,0],['miss and repeat',false,3]]){
  test('final-dealer-only JP, '+label,async t=>{
    let roll=hit ? .01 : .99;
    const g=await finalDealerFixture(t,()=>roll);
    for(const [i,seat] of [0,1,2,3].entries()){
      const r=g.stored();
      assert.equal(r.raid.finalDealerJackpot,true);
      assert.equal(r.raid.competition.round,i+1);assert.equal(r.raid.competition.jp,undefined);
      assert.equal(r.match.round.dealer,[0,0,1,2][i]);
      await g.win(seat,i===3);await g.next();
    }
    let r=g.stored(),c=r.raid.competition;
    assert.equal(c.roles,1);assert.equal(c.jpRound,5);
    assert.equal(r.match.round.dealer,3);assert.equal(c.jp,hit?'active':'missed');
    assert.equal(g.view().raid.clock.jpPaused===true,hit);
    assert.deepEqual((await g.f.call(g.users[0],g.path)).raid.jackpot,g.view().raid.jackpot);
    assert.equal(g.view().raid.jackpot.round,5);
    let done=await g.win(winner);
    if(!hit){
      assert.equal(done.status,'playing');assert.equal(done.match.lastResult.repeat,true);
      roll=0;await g.next();r=g.stored();c=r.raid.competition;
      assert.equal(c.jpRound,5);assert.equal(c.jp,'missed');assert.equal(c.round,6);
      assert.equal(r.match.round.dealer,3);assert.equal(g.view().raid.jackpot,undefined);
      done=await g.win(0);
    }
    assert.equal(done.status,'finished');assert.equal(done.match.lastResult.repeat,false);
    assert.equal(done.raid.roundAward.normal,5);assert.equal(done.raid.roundAward.bonus,hit?5:0);
    const sums=g.users.map((_,i)=>g.stored().raid.competition.normalShares[i]+g.stored().raid.competition.bonus[i]);
    assert.deepEqual(g.users.map(u=>gold(g.f,u)),sums);
    assert.equal(sums.reduce((a,b)=>a+b,0),25);
    assert.equal((await g.f.call(g.users[0],g.path+'/next',{actionId:crypto.randomUUID(),revision:done.revision})).statusCode,409);
  });
}
test('eight deals before the final dealer end without a JP draw',async t=>{
  const g=await finalDealerFixture(t,()=>0);
  for(let i=1;i<=8;i++){
    const v=await g.win(0,i===4);
    assert.equal(v.status,i===8?'finished':'playing');
    assert.equal(g.stored().raid.competition.jp,undefined);
    assert.equal(g.stored().raid.competition.jpRound,undefined);assert.equal(g.stored().match.round.dealer,0);
    if(i<8)await g.next();
  }
  assert.equal(g.stored().raid.competition.roles,1);
});
test('a voyage lost to oil during active final JP never pays the unfinished pot',async t=>{
  const g=await finalDealerFixture(t,()=>0);
  for(const [i,seat] of [1,2,3].entries()){await g.win(seat,i===0);await g.next();}
  const r=g.stored(),at=Date.parse('2026-12-07T14:59:00Z');
  assert.equal(r.raid.competition.jpRound,4);assert.equal(r.raid.competition.jp,'active');
  r.raid.competition.jpPot=50;r.raid.competition.pot=10;r.raid.oil=[1000,0,0,0];
  r.raid.clock={totalMs:300000,remainingMs:20000,jpPaused:true,anchorMs:at,oilSeats:[0]};g.f.put(r);
  g.f.setTime(at+2000);
  const lost=await g.f.call(g.users[0],g.path);assert.equal(lost.status,'finished');
  assert.equal(lost.raid.clockExpired,true);assert.equal(lost.raid.jackpotPoints,0);assert.equal(lost.raid.rewardPoints,0);
  assert.equal(g.stored().raid.competition.lastSettled,3);
  assert.deepEqual(g.users.map(u=>gold(g.f,u)),[0,0,0,0]);
});

test('the final dealer can draw for the first time on the eighth actual deal',async t=>{
  const g=await finalDealerFixture(t,()=>0);
  for(const [i,seat] of [0,0,0,0,1,2,3].entries()){
    assert.equal(g.stored().raid.competition.jp,undefined);
    await g.win(seat,i===3);await g.next();
  }
  assert.equal(g.stored().raid.competition.jpRound,8);
  assert.equal(g.view().raid.jackpot.state,'active');
  const end=await g.win(3);
  assert.equal(end.status,'finished');assert.equal(end.match.played,8);
  assert.equal(end.match.lastResult.repeat,false);assert.equal(end.raid.jackpotPoints,5);
});

test('fleet version is pinned at launch inside the same campaign and stays private',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const now=Date.parse('2026-12-07T14:59:00Z');
  f.db.prepare('INSERT INTO kraken_raid_milestones(threshold,opened_at,level,max_hp) VALUES(?,?,?,?)').run(10,now,1,15000);
  const lobby=await f.call('cap',raid,{mode:'coop'}),path='/rooms/'+lobby.code;
  assert.equal(f.stored(lobby.code).raid.fleetVersion,undefined);
  await f.call('crew',path+'/join',{actionId:crypto.randomUUID()});
  const view=await f.call('cap',path);
  const started=await f.call('cap',path+'/start',{actionId:crypto.randomUUID(),revision:view.revision});
  assert.equal(started.status,'playing');
  assert.equal(f.stored(lobby.code).raid.fleetVersion,1);assert.equal(f.stored(lobby.code).raid.finalDealerJackpot,true);
  assert.equal(started.raid.fleetVersion,undefined);
  for(const url of [raid,raid+'?entrance=1'])assert.equal((await f.call('viewer',url)).fleetVersion,undefined);
  assert.equal((await f.call('viewer',raid)).hp,15000);
});

test('room action rolls back or commits one shared barrel across a race and reconnect',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const lobby=await f.call('picker',raid,{mode:'coop'}),path='/rooms/'+lobby.code;
  await f.call('mate',path+'/join',{actionId:crypto.randomUUID()});
  const latest=await f.call('picker',path);
  const view=await f.call('picker',path+'/start',{revision:latest.revision,actionId:crypto.randomUUID()});
  const move=f.openingMove(view),room=f.stored(view.code);
  const cards=[0,1].map(suit=>({id:'barrel-'+suit,num:7,suit,major:false}));
  room.match.round.players[0].hand=[...cards,{id:'spare',num:13,suit:2,major:false}];
  room.raid.oil=[100000,110000];room.raid.initialOil=[140000,115000];
  room.raid.competition.barrel={state:'pending',born:1};f.put(room);
  move.action.ids=cards.map(card=>card.id);
  f.failNext();
  assert.equal((await f.call('picker',path+'/action',move)).statusCode,503);
  assert.deepEqual(f.stored(view.code).raid.oil,[100000,110000]);
  await Promise.all([f.call('picker',path+'/action',move),f.call('picker',path+'/action',{...move,actionId:crypto.randomUUID()})]);
  assert.deepEqual(f.stored(view.code).raid.oil,[112000,115000]);
  assert.equal((await f.call('mate',path)).raid.barrel.oilMl,5);
  await f.call('picker',path+'/action',move);
  assert.equal(f.stored(view.code).raid.competition.pot,15);
  assert.deepEqual(f.stored(view.code).raid.oil,[112000,115000]);
});

test('new voyage counters once through the room API, pays only the counterer and shows the same right shot after reconnect',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const lobby=await f.call('lookout',raid,{mode:'coop'}),path='/rooms/'+lobby.code;
  await f.call('mate',path+'/join',{actionId:crypto.randomUUID()});
  let v=await f.call('lookout',path);
  v=await f.call('lookout',path+'/start',{revision:v.revision,actionId:crypto.randomUUID()});
  const move=f.openingMove(v),room=f.stored(v.code),q=room.match.round;
  assert.ok(room.raid.interceptCannon);
  q.players[0].hand[0]={id:'wave5',num:5,suit:'cup',major:false};move.action.ids=['wave5'];
  room.raid.competition.event={kind:'wave',state:'pending',sequence:1,previewing:true};f.put(room);
  f.failNext();assert.equal((await f.call('lookout',path+'/action',move)).statusCode,503);
  assert.ok(!f.stored(v.code).raid.cannonTotals?.[0]);
  await Promise.all([f.call('lookout',path+'/action',move),f.call('lookout',path+'/action',move)]);
  const saved=f.stored(v.code),events=saved.match.round.events.filter(e=>e.raidIntercept);
  assert.equal(events.length,1);assert.equal(events[0].by,0);assert.ok(events[0].raidDamage>0);
  assert.equal(saved.raid.cannonTotals[0],events[0].raidDamage);assert.equal(saved.raid.cannonTotals[1],0);
  for(const user of ['mate','lookout']){
    const view=await f.call(user,path),shots=view.match.round.events.filter(e=>e.raidIntercept);
    assert.equal(shots.length,1);assert.equal(view.members[shots[0].by].name,view.members.find(m=>m.name===room.members[0].name)?.name);
    assert.equal(shots[0].raidDamage,events[0].raidDamage);
  }
});

async function launchThreeSailors(f) {
  const people=['captain','mate','sailor'];
  const lobby=await f.call(people[0],raid,{mode:'coop'}), path='/rooms/'+lobby.code;
  for(const id of people.slice(1)) await f.call(id,path+'/join',{actionId:crypto.randomUUID()});
  const ready=await f.call(people[0],path);
  const started=await f.call(people[0],path+'/start',{revision:ready.revision,actionId:crypto.randomUUID()});
  assert.equal(started.statusCode,200);
  return {path,code:started.code,people};
}

// Set the hand and pile, then use real plays/passes to enter the effect.
function setupChoiceHand(room,phase){
  const card=(id,num,major=false)=>({id,num,suit:major?null:'cup',major});
  const q=room.match.round;
  q.phase='play';q.turn=0;q.passed=[];q.drew=false;q.back=false;q.cut=false;q.lock=null;
  q.field={plays:[]};q.trashBy=null;q.giveTo=null;q.judgement=false;q.openingWin=null;q.lastPlay=null;
  q.players[0].hand=[card('trigger',phase==='retrieve'?20:phase==='deathSwap'?15:12,phase!=='trash'),card('keep',3),card('other',6)];
  q.players[1].hand=[card('mate-card',4),card('mate-card2',5)];
  q.players[2].hand=[card('third-card',6),card('third-card2',7)];
  q.players[1].grave=[card('pickup',9)];
  room.match.lastResult=null;room.match.over=false;room.status='playing';
  room.raid.clock={totalMs:252000,remainingMs:240000,oilSeats:[0],anchorMs:0};
}

for(const phase of ['trash','retrieve','give','deathSwap']){
  for(const ending of ['select','decline','timeout']){
    test('voyage card-choice pause: '+phase+' / '+ending,async t=>{
      const f=setup(10,true);t.after(()=>f.db.close());
      let now=Date.UTC(2026,11,7,3);f.setTime(now);
      const {path,code,people}=await launchThreeSailors(f);
      const room=f.stored(code);setupChoiceHand(room,phase);room.raid.clock.anchorMs=now;f.put(room);
      const act=async(seat,action)=>{
        const latest=await f.call(people[seat],path);
        const response=await f.call(people[seat],path+'/action',{revision:latest.revision,actionId:crypto.randomUUID(),action});
        assert.equal(response.statusCode,200,response.error);return response;
      };
      f.setTime(++now);
      await act(0,{type:'play',ids:['trigger'],kind:'normal'});
      for(let n=0;n<2 && f.stored(code).match.round.phase==='play';n++){
        const seat=f.stored(code).match.round.turn;
        assert.notEqual(seat,0);await act(seat,{type:'pass'});
      }
      const entered=f.stored(code);
      assert.equal(entered.match.round.phase,phase);
      assert.equal(entered.raid.clock.choiceUntilMs,now+60000);
      const initial=await f.call(people[0],path);
      now+=14000;f.setTime(now);
      const getAll=()=>Promise.all(people.map(id=>f.call(id,path)));
      const during=await getAll();
      for(const v of during){
        assert.equal(v.raid.clock.remainingMs,initial.raid.clock.remainingMs);
        assert.equal(v.raid.clock.running,false);
        assert.equal(v.raid.oil.running,false);
        assert.equal(v.deadline,initial.deadline);
      }
      assert.equal(during[0].raid.oil.remainingMs,initial.raid.oil.remainingMs);
      assert.deepEqual(f.stored(code).raid.oil,entered.raid.oil);
      if(ending==='timeout'){
        f.setTime(now=initial.deadline+5000);
        if(phase==='trash'){
          f.failNext();
          assert.equal((await f.call(people[0],path)).statusCode,503);
          assert.equal(f.stored(code).match.round.phase,'trash');
        }
        await getAll();
        const a=f.stored(code);await getAll();assert.deepEqual(f.stored(code),a);
      }else if(phase==='deathSwap'){
        const window=entered.deathSwapWindow;
        for(const seat of entered.match.round.deathSwap.seats){
          await act(seat,{type:phase,window,id:ending==='select'?entered.match.round.players[seat].hand[0].id:null});
          if(f.stored(code).match.round.phase==='deathSwap')
            assert.equal(f.stored(code).raid.clock.choiceUntilMs,initial.deadline);
        }
      }else{
        await act(0,{type:phase,id:ending==='select'?(phase==='retrieve'?'pickup':'other'):null});
      }
      const resolved=f.stored(code);
      assert.equal(resolved.match.round.phase,'play');
      assert.equal(resolved.raid.clock.choiceUntilMs,undefined);
      const actor=resolved.match.round.turn;
      const before=await f.call(people[actor],path);
      f.setTime(now+8000);const resumed=await f.call(people[actor],path);
      assert.ok(resumed.raid.clock.remainingMs<before.raid.clock.remainingMs);
      assert.ok(resumed.raid.oil.remainingMs<before.raid.oil.remainingMs);
    });
  }
}

test('ordinary raid play, opening ships, and ships already under way keep independent clocks',async t=>{
  for (const humans of [1,2,3,4]){
    const f=setup(10,true);t.after(()=>f.db.close());
    let v=await f.call('0',raid,humans===1?{}:{mode:'coop'});
    const path='/rooms/'+v.code;
    if(humans>1){
      for(let n=1;n<humans;n++)await f.call(String(n),path+'/join',{actionId:crypto.randomUUID()});
      v=await f.call('0',path);v=await f.call('0',path+'/start',{revision:v.revision,actionId:crypto.randomUUID()});
    }
    const seats=humans===3?3:4, room=f.stored(v.code);
    assert.equal(room.match.seats,seats);assert.equal(room.match.rounds,seats);
    assert.equal(room.match.round.players.length,seats);assert.equal(room.members.filter(m=>!m.id).length,seats-humans);
    assert.equal(v.raid.clock.totalMs,(humans+1)*63000);
    assert.ok(Math.abs(v.raid.clock.startDistanceM/1.6-v.raid.clock.totalMs/1000)<1e-9);
    assert.equal(room.raid.clock.choiceUntilMs,undefined);
    if(humans===2){
      // Reconnect a saved v198 three-human/four-seat table after the change.
      delete room.raid.voyageClockVersion;room.members[2]={...room.members[1],id:'old-third'};
      room.raid.clock={totalMs:240000,remainingMs:101000};
      f.put(room);const old=await f.call('0',path);assert.equal(old.seats,4);
      assert.equal(old.members.filter(m=>m.cpu).length,1);
      assert.equal(old.raid.clock.totalMs,240000);assert.equal(old.raid.clock.remainingMs,101000);
    }
  }
});


for(const boundary of ['ordinary','already-jp','naturally-settled','legacy-competitive']){
  test('finishing cannon enters a distinct final JP and protects exactly the already-open peer JP: '+boundary,async t=>{
    const f=setup(10,true);t.after(()=>f.db.close());
    const users=['attacker','witness'];
    f.db.prepare('INSERT INTO profiles(user_id,name) VALUES(?,?)').run(users[0],'砲手');
    const create=async(leader,crew=[])=>{
      const v=await f.call(leader,raid,{mode:'coop'});
      for(const user of crew)await f.call(user,'/rooms/'+v.code+'/join',{actionId:crypto.randomUUID()});
      const path='/rooms/'+v.code,wait=await f.call(leader,path);
      const start=await f.call(leader,path+'/start',{actionId:crypto.randomUUID(),revision:wait.revision});
      assert.equal(start.status,'playing',start.error);
      return {v:start,path};
    };
    const a=await create(users[0],[users[1]]),b=await create('jp',['j2']),d=await create('ordinary',['o2']);
    const waiting=await f.call('waiting',raid,{mode:'coop'});
    function jp(code){
      const r=f.stored(code),c=r.raid.competition;
      Object.assign(c,{jp:'active',jpRound:c.round,jpPot:20});r.raid.clock.jpPaused=true;f.put(r);
    }
    jp(b.v.code);
    if(boundary==='already-jp')jp(a.v.code);
    const prior=f.stored(a.v.code);
    if(boundary==='legacy-competitive'){
      delete prior.raid.finalDealerJackpot;delete prior.raid.cannonRules;
      const peer=f.stored(b.v.code);delete peer.raid.finalDealerJackpot;
      peer.match.played=3;peer.raid.competition.round=4;f.put(peer);
    }
    prior.raid.competition.normal[0]=40;f.put(prior);
    const shot=f.openingMove(a.v,{big:boundary==='naturally-settled',keep:boundary!=='naturally-settled'});
    f.db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage) VALUES(?, 'past','HISTORY','Past','nameless',100,1000,?)").run(prior.raid.day,prior.raid.maxHp-1);
    f.failNext();assert.equal((await f.call(users[0],a.path+'/action',shot)).statusCode,503);
    assert.equal(f.db.prepare('SELECT finishing_room FROM kraken_raid_milestones').get().finishing_room,null);
    const hit=await f.call(users[0],a.path+'/action',shot);
    assert.equal(hit.status,'playing',hit.error);assert.equal(hit.raid.jackpot?.state,'active',JSON.stringify(hit.raid));
    assert.ok(hit.raid.victory.hit.damage>0);
    assert.equal(hit.match.played,1);assert.equal(hit.raid.jackpot.round,2);
    assert.equal(f.stored(a.v.code).raid.competition.normal[0]>=40,true);
    assert.equal(f.stored(a.v.code).raid.competition.lastSettled===1,boundary==='naturally-settled');
    assert.equal(hit.match.lastResult,null);
    const witness=await f.call(users[1],a.path);
    assert.equal(witness.raid.victory.at,hit.raid.victory.at);
    assert.equal(witness.raid.totalDamage,hit.raid.totalDamage);assert.ok(witness.raid.totalDamage>=prior.raid.maxHp);
    assert.notEqual(witness.raid.victory.hit.by,hit.raid.victory.hit.by);
    assert.equal(gold(f,users[0]),0);
    assert.equal((await f.call(users[0],a.path+'/action',shot)).revision,hit.revision);
    assert.equal(f.db.prepare('SELECT finishing_room FROM kraken_raid_milestones').get().finishing_room,a.v.code);
    const news=await f.call(users[1],raid+'?entrance=1');
    assert.equal(news.open,false);
    assert.equal(news.awaitingNextRaid,true);
    assert.deepEqual(news.victoryNotice,{level:1,crimson:false,finisher:'砲手',topNames:['Past'],topCount:1});
    const report=await f.call(users[1],raid+'?day=raid-lv-1');
    assert.deepEqual(report.victoryNotice,news.victoryNotice);
    assert.equal((await f.call('attacker','/flag-loadout?raidFlags=1')).raidTopFinishes,0);
    assert.equal((await f.call('past','/flag-loadout?raidFlags=1')).raidTopFinishes,0);
    const eligible=(await f.call('attacker',raid)).victoryReward;
    assert.ok(eligible.flag&&eligible.points>0&&!eligible.claimed);
    assert.equal((await f.call('witness',raid+'/claim',{level:1})).statusCode,409);
    assert.equal((await f.call('attacker',raid+'/claim',{level:999})).statusCode,409);
    const claimed=await Promise.all([f.call('attacker',raid+'/claim',{level:1,points:999}),f.call('attacker',raid+'/claim',{level:1,points:999})]);
    assert.ok(claimed.every(c=>c.points===eligible.points&&c.flag));
    assert.equal(gold(f,'attacker'),eligible.points);
    const afterClaim=await f.call('attacker',raid+'?entrance=1');
    assert.equal(afterClaim.victoryNotice,undefined);
    assert.equal(afterClaim.awaitingNextRaid,true);
    assert.ok((await f.call('witness',raid+'?entrance=1')).victoryNotice);
    assert.equal((await f.call('attacker','/flag-loadout',{flagId:'raid-gyotaku'})).flagId,'raid-gyotaku');
    const leader=await f.call('past',raid+'/claim',{level:1});
    assert.equal(leader.points,99);assert.equal(leader.flag,true);
    assert.equal((await f.call('past','/flag-loadout?raidFlags=1')).raidTopFinishes,1);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_victory_claims WHERE flag=1').get().n,2);
    const sum=()=>f.db.prepare('SELECT SUM(cannon_damage) n FROM kraken_raid_runs').get().n,total=sum();
    assert.equal((await f.call('ordinary',d.path)).status,'finished');
    assert.equal((await f.call('waiting','/rooms/'+waiting.code)).status,'cancelled');
    assert.equal((await f.call('late',raid,{})).statusCode,409);
    const peer=await f.call('jp',b.path);assert.equal(peer.status,'playing');assert.equal(peer.raid.victory,undefined);
    assert.equal(peer.raid.jackpot.round,boundary==='legacy-competitive'?4:1);assert.equal(peer.raid.jackpot.points,20);
    for(const [table,user,winner] of [[a,users[1],1],[b,'jp',0]]){
      const r=f.stored(table.v.code),q=r.match.round;
      const payoutBase=r.raid.competition.jpPot;
      const hand=[card(7,'arcana',true)];q.players[winner].hand=hand;
      Object.assign(q,{phase:'play',winner:null,turn:winner,field:{plays:[]},events:[],lastPlay:null,openingWin:null,passed:[],cut:false,back:false,lock:null,trashBy:null});
      f.put(r);
      const v=await f.call(user,table.path);
      const move={actionId:crypto.randomUUID(),revision:v.revision,action:{type:'play',kind:'normal',ids:hand.map(c=>c.id)}};
      const end=await f.call(user,table.path+'/action',move);
      assert.equal(end.status,'finished',end.error);
      assert.equal(end.match.lastResult.repeat,false);
      assert.equal(end.raid.jackpotPoints,payoutBase+5);
      const paid=gold(f,user);assert.ok(paid>=payoutBase+5);
      assert.equal((await f.call(user,table.path+'/action',move)).revision,end.revision);
      assert.equal(gold(f,user),paid);assert.equal(sum(),total);
    }
    assert.equal((await f.call(users[0],a.path)).raid.jackpotPoints,0);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM kraken_raid_runs WHERE code IN (?,?) AND settled_at IS NULL').get(a.v.code,b.v.code).n,0);
  });
}

test('concurrent competitive last shots fix a single room and cannot add post-defeat damage',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const users=['east','west'];
  const boats=await Promise.all(users.map(u=>f.call(u,raid,{mode:'solo'})));
  const moves=boats.map(v=>f.openingMove(v));
  const r=f.stored(boats[0].code);
  f.db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage) VALUES(?,'previous','OTHER1','Past','nameless',100,1000,?)").run(r.raid.day,r.raid.maxHp-1);
  const shoot=(v,i)=>f.call(users[i],'/rooms/'+v.code+'/action',moves[i]);
  await Promise.all(boats.map(shoot));
  const read=(v,i)=>f.call(users[i],'/rooms/'+v.code);
  const views=await Promise.all(boats.map(read));
  const victor=views.filter(v=>v.raid.victory),side=views.filter(v=>!v.raid.victory);
  assert.equal(victor.length,1);assert.equal(victor[0].raid.jackpot.state,'active');
  assert.equal(side[0].status,'finished');assert.equal(side[0].raid.damage,0);
  const marker=()=>f.db.prepare('SELECT finishing_room,defeated_at FROM kraken_raid_milestones').get();
  const first=marker();assert.equal(first.finishing_room,victor[0].code);
  const before=views.map(v=>v.raid.damage);await Promise.all(boats.map(shoot));
  assert.deepEqual(marker(),first);assert.deepEqual((await Promise.all(boats.map(read))).map(v=>v.raid.damage),before);
});

for(const distance of [45000,7000]){
  test('three-player HTTP charge failure fixes distance and follows the shared wave rules at '+distance,async t=>{
    const f=setup(10,true);t.after(()=>f.db.close());
    const {path,code,people}=await launchThreeSailors(f);
    const room=f.stored(code),q=room.match.round;
    setupChoiceHand(room,'trash');
    q.players[0].hand=[card(3,'cup'),card(5,'sword'),card(9,'wand')];
    room.raid.clock={totalMs:252000,remainingMs:distance};q.events=[];
    Object.assign(room.raid.competition,{event:{kind:'rush',sequence:1,state:'pending',untilClear:true},sequence:1,barrel:{state:'pending',born:1}});
    f.put(room);
    const action=async(who,move)=>{
      const v=await f.call(who,path),req={revision:v.revision,actionId:crypto.randomUUID(),action:move};
      const out=await f.call(who,path+'/action',req);assert.equal(out.statusCode,200,out.error);
      assert.equal((await f.call(who,path+'/action',req)).revision,out.revision);
      return out;
    };
    await action(people[0],{type:'play',kind:'normal',ids:[q.players[0].hand[0].id]});
    for(let i=0;i<2&&f.stored(code).raid.competition.event.kind==='rush';i++){
      const turn=f.stored(code).match.round.turn;await action(people[turn],{type:'pass'});
    }
    const close=await f.call(people[1],path);
    if(distance===7000){
      assert.equal(close.status,'finished');assert.equal(close.raid.clockExpired,true);assert.equal(close.raid.encounter,undefined);
      assert.equal(f.stored(code).raid.competition.barrel.state,'pending');
      return;
    }
    assert.equal(close.raid.encounter.afterRush,true);
    assert.equal(close.raid.clock.remainingMs,distance-8000);
    const wake=await action(people[0],{type:'play',kind:'normal',ids:[q.players[0].hand[1].id]});
    assert.equal(wake.raid.encounter.state,'great');assert.equal(wake.raid.clock.remainingMs,distance-8000);
    assert.equal(wake.raid.barrel.state,'pending');assert.ok(f.stored(code).match.round.events.some(e=>e.type==='skip'));
    const other=await f.call(people[2],path);assert.equal(other.raid.encounter.id,wake.raid.encounter.id);
    assert.equal(other.raid.encounter.state,'great');
  });
}

test('victory extra without a verifiable last hitter shows tied damage leaders, not a guessed finisher',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const entrance=await f.call('viewer',raid+'?entrance=1');
  assert.equal(entrance.open,true);
  assert.equal(entrance.victoryNotice,undefined);
  const m=f.db.prepare('SELECT threshold,max_hp FROM kraken_raid_milestones').get();
  const day='raid-'+m.threshold;
  const add=f.db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage) VALUES(?,?,?,?, 'nameless',100,1000,?)");
  add.run(day,'uno','t1','一番手',m.max_hp);
  add.run(day,'dos','t2','二番手',m.max_hp);
  const data=await f.call('viewer',raid+'?entrance=1');
  assert.equal(data.open,false);
  assert.deepEqual(data.victoryNotice,{level:1,crimson:false,topNames:['二番手','一番手'],topCount:2});
  assert.equal((await f.call('viewer',raid+'?entrance=1',null,{hiddenLeaderboardProfileId:'dos'})).victoryNotice.topCount,1);
});

test('raid prize caps at 100 and rewards precisely one damage-leader seat when tied',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  await f.call('crew',raid);
  const m=f.db.prepare('SELECT threshold,max_hp FROM kraken_raid_milestones').get();
  const add=f.db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,cannon_damage) VALUES(?,?,?,?, 'nameless',100,1000,?)");
  for(const [id,code,damage] of [['a','test1',m.max_hp+500],['b','test2',m.max_hp+500],['c','test3',1]])
    add.run('raid-'+m.threshold,id,code,id,damage);
  assert.equal((await f.call('a',raid+'/claim',{level:1})).statusCode,409,'a verified defeat is required');
  f.db.prepare('UPDATE kraken_raid_milestones SET defeated_at=opened_at+100').run();
  const a=await f.call('a',raid+'/claim',{level:1}),b=await f.call('b',raid+'/claim',{level:1}),c=await f.call('c',raid+'/claim',{level:1});
  assert.deepEqual([a.points,a.flag,b.points,b.flag,c.points,c.flag],[100,true,100,false,1,false]);
  assert.equal((await f.call('b','/flag-loadout?raidFlags=1')).raidTopFinishes,0);
});

test('a new Lv2 room uses the new hazard rules through the authoritative action and next-deal endpoints',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const warmup=await f.call('observer',raid);
  assert.equal(warmup.level,1,warmup.error);
  f.db.prepare('UPDATE kraken_raid_milestones SET level=2,max_hp=20000 WHERE threshold=10').run();
  const captain='lv2-captain', v=await f.call(captain,raid,{mode:'solo'});
  assert.equal(v.statusCode,200,v.error);
  assert.equal(v.raid.level,2);assert.equal(v.raid.levelTwoRules,true);
  const room=f.stored(v.code),c=room.raid.competition,path='/rooms/'+v.code;
  c.lv2.hadCue=true;
  c.lv2.primary={kind:'eyes',sequence:1,state:'pending',lastRound:2,eyes:[]};
  c.sequence=1;
  const action=f.finalMove(v,[1000,1000,1000,1000]);
  const seeded=f.stored(v.code);
  seeded.raid.competition=c;
  seeded.match.chips=[1000,1000,1000,1000];
  seeded.match.round.players[0].hand[0].suit='wand';
  f.put(seeded);
  const ended=await f.call(captain,path+'/action',action);
  assert.equal(ended.statusCode,200,ended.error);
  assert.deepEqual(f.stored(v.code).raid.competition.lv2.primary.eyes,['rightEye']);
  assert.equal(f.stored(v.code).raid.competition.lv2.forceVortex,true);
  const next=await f.call(captain,path+'/next',{revision:ended.revision,actionId:crypto.randomUUID()});
  assert.equal(next.statusCode,200,next.error);
  assert.equal(next.raid.encounter.kind,'undertow');
  assert.equal(next.raid.encounter.other,'eyes');
  const shot=f.openingMove(next,{big:true});
  const after=await f.call(captain,path+'/action',shot);
  assert.equal(after.statusCode,200,after.error);
  assert.equal(after.raid.damage,next.raid.damage);
  assert.equal(after.raid.encounter.kind,'undertow');
});

test('collection keeps the same firepower with different equipped ships and pins the real raid receipts',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const a='collection-a', b='collection-b';
  await f.call('observer',raid);
  f.db.prepare("UPDATE raid_collection_policy SET start_day='2026-12-06'").run();
  f.db.prepare('UPDATE kraken_raid_milestones SET level=2,max_hp=20000 WHERE threshold=10').run();
  for(const u of [a,b]){
    f.db.prepare("INSERT INTO ship_ownership(user_id,ship_id,mutation,applied) VALUES(?,'dutchman',?,1),(?,'ranger',?,1)").run(u,u+'d',u,u+'r');
    f.db.prepare("INSERT INTO ship_loadouts(user_id,ship_id) VALUES(?,?)").run(u,u===a?'ranger':'dutchman');
    f.db.prepare("INSERT INTO avatar_ownership(user_id,avatar_id,mutation,applied,raid_oil_earned_day) VALUES(?,21,?,1,'2026-12-05'),(?,1,?,1,'2026-12-05')").run(u,u+'w',u,u+'m');
    f.db.prepare("INSERT INTO kraken_encounters VALUES(?,?,1)").run(u,'win-'+u);
  }
  const lobby=await f.call(a,raid,{mode:'coop'});
  const path='/rooms/'+lobby.code;
  const joined=await f.call(b,path+'/join',{actionId:crypto.randomUUID()});
  const game=await f.call(a,path+'/start',{revision:joined.revision,actionId:crypto.randomUUID()});
  assert.equal(game.statusCode,200,game.error);
  const {raid:r}=f.stored(lobby.code);
  assert.deepEqual(r.multipliers,[210,210]);
  assert.deepEqual(r.collectionFlags,[1,1]);
  assert.deepEqual(r.oilCapacity,[382000,382000]);
  assert.equal(game.raid.oil.remainingMs,382000);
  const receipts=f.db.prepare('SELECT user_id,multiplier,collection_multiplier FROM kraken_raid_runs ORDER BY user_id').all();
  assert.deepEqual(receipts.map(row=>[row.user_id,row.multiplier,row.collection_multiplier]),[[a,110,210],[b,200,210]]);
});

test('oil adds 360mL without filling the avatar capacity after an empty day or charging twice',async t=>{
  const f=setup(10,true);t.after(()=>f.db.close());
  const u='collector';await f.call('observer',raid);
  f.db.prepare("UPDATE raid_collection_policy SET start_day='2026-12-05'").run();
  f.db.prepare("INSERT INTO avatar_ownership(user_id,avatar_id,mutation,applied,raid_oil_earned_day) VALUES(?,21,'fixture',1,'2026-12-06')").run(u);
  const insert=f.db.prepare("INSERT INTO kraken_raid_runs(jst_day,user_id,code,name,ship_id,multiplier,start_chips,oil_day,oil_spent_ms,oil_spent_extra_ms,settled_at) VALUES('raid-10',?,?,'test','nameless',100,1000,?,?,?,1)");
  insert.run(u,'empty-7','2026-12-07',360000,21000);
  f.setTime(Date.parse('2026-12-07T15:00:00Z'));
  assert.equal((await f.call(u,raid)).oilMl,360);
  insert.run(u,'short-8','2026-12-08',350000,0);
  f.setTime(Date.parse('2026-12-08T15:00:00Z'));
  assert.equal((await f.call(u,raid)).oilMl,370);
  f.setTime(Date.parse('2026-12-09T15:00:00Z'));
  assert.equal((await f.call(u,raid)).oilMl,381);
});
