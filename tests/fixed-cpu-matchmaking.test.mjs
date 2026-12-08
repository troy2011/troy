import assert from 'node:assert/strict';
import test from 'node:test';
import { CPU_ROSTER, getCpuRosterEntry, selectCpuRoster } from '../public/js/kingdomTable/cpuRoster.js';
import { cpuActionRating, SOLO_CPU_POLICY, soloCpuLevelIndex } from '../server/cpu-calibration.mjs';
import { forfeitCpuGame, startGame, viewRoom } from '../server/game.mjs';

function seeded(seed = 42351) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
test('the ordinary roster contains exactly the fixed unique crew in strength order', () => {
  const expected = [
    ['harbor-thug',1000],['goby-lookout',1020],['hermit-crab-porter',1045],['navy-apprentice',1065],
    ['rogue',1085],['princess',1105],['king',1130],['captain',1150],
    ['sailor',1170],['moray-smuggler',1195],['traitor-first-mate',1215],['reef-mermaid',1235],
    ['blackfang',1255],['hammerhead-commodore',1280],['admiral',1300],
    ['fishman-veteran',1400],['skeleton-zombie',1475],
  ];
  assert.deepEqual(CPU_ROSTER.map(c => [c.id,c.rating]), expected);
  assert.ok(Object.isFrozen(CPU_ROSTER));
  for (const [i,c] of CPU_ROSTER.entries()) {
    assert.strictEqual(getCpuRosterEntry(c.id),c);
    assert.ok(Object.isFrozen(c) && c.name && c.nameEn);
    if(i>0 && c.rating<=1300) assert.ok(soloCpuLevelIndex(CPU_ROSTER[i-1].rating)<soloCpuLevelIndex(c.rating));
  }
  const gaps = CPU_ROSTER.slice(1,15).map((cpu,i) => cpu.rating - CPU_ROSTER[i].rating);
  assert.ok(gaps.every(gap => gap === 20 || gap === 25));
  assert.equal(getCpuRosterEntry('king').rating,1130);
  assert.equal(getCpuRosterEntry('princess').rating,1105);
  assert.equal(getCpuRosterEntry('kraken'),null);
  assert.equal(getCpuRosterEntry('fishman-veteran').name,'魚人の老兵');
  assert.equal(getCpuRosterEntry('skeleton-zombie').nameEn,'Zombie');
});
test('bounded weighted draws stay unique, varied, reproducible and roster-backed at every player rating', () => {
  const random=seeded();
  for(const rating of [100,...Array.from({length:476},(_,i)=>1000+i),3000])
    for(const seats of [3,4]) {
      const center=Math.max(1000, Math.min(1475,rating));
      const window=CPU_ROSTER.filter(c=>Math.abs(center-c.rating)<=75);
      const eligible=window.length>=4?window:[...window,...CPU_ROSTER.filter(c=>c.rating<center-75).reverse().slice(0,4-window.length)];
      const all=new Set(), groups=new Set();
      for(let i=0;i<(center>1300?600:120);i++) {
        const bots=selectCpuRoster(rating,seats,random);
        const set=new Set(bots);
        assert.equal(bots.length,seats-1); assert.equal(set.size,bots.length);
        for(const c of bots) {
          assert.strictEqual(c,getCpuRosterEntry(c.id)); assert.ok(eligible.includes(c)); assert.ok(c.rating<=center+75);
          all.add(c.id);
        }
        groups.add([...set].map(c=>c.id).sort().join('/'));
      }
      assert.ok(all.size>=4 && groups.size>=4, 'rating '+rating+', seats '+seats+', IDs '+all.size+', lineups '+groups.size);
    }
  assert.deepEqual(selectCpuRoster(500,4,seeded()),selectCpuRoster(1000,4,seeded()));
  assert.deepEqual(selectCpuRoster(2500,4,seeded()),selectCpuRoster(1475,4,seeded()));
  assert.throws(()=>selectCpuRoster(1000,2), RangeError);
});
test('public ID, own-policy difficulty and settlement all derive from the stored lineup, which survives reload', () => {
  const room={code:'123456',owner:'viewer',seats:4,status:'waiting',members:[{id:'viewer',name:'User',rating:1100,avatarId:4}]};
  startGame(room);
  assert.equal(room.cpuPolicy,SOLO_CPU_POLICY);
  const saved=JSON.parse(JSON.stringify(room));
  const output=viewRoom(saved,'viewer',2);
  assert.equal(output.members[0].cpuRosterId,undefined);
  for(const [i,seat] of saved.members.slice(1).entries()) {
    const record=getCpuRosterEntry(seat.cpuRosterId);
    assert.ok(record); assert.equal(seat.name,record.name); assert.equal(seat.rating,record.rating);
    assert.equal(seat.id,null); assert.equal(seat.strategyRating,undefined);
    assert.deepEqual(output.members[i+1].cpuRosterId,seat.cpuRosterId);
    assert.equal(output.members[i+1].avatarId,null);
    const botRoll=()=>0.48;
    assert.equal(cpuActionRating(saved,seat,botRoll),cpuActionRating({cpuPolicy:SOLO_CPU_POLICY},{rating:record.rating},botRoll));
  }
  const ratings=saved.members.slice(1).map(m=>m.rating);
  assert.deepEqual(output.match.opponentRatings,ratings);
  assert.ok(forfeitCpuGame(saved,0).ok);
  assert.deepEqual(saved.results[0].comparisons.map(c=>c.rating),ratings);
});
test('legacy saved rooms retain the former CPU identities and ratings without inventing roster IDs', () => {
  const room={code:'456789',owner:'viewer',seats:3,status:'waiting',turnAt:1234567,members:[
    {id:'viewer',name:'User',rating:1000,avatarId:3,cpuRosterId:'admiral'},
    {id:null,name:'カイ',rating:962},{id:null,name:'ミナ',rating:1028}
  ]};
  const view=viewRoom(room,'viewer',0);
  assert.deepEqual(view.members.map(m=>m.cpuRosterId),[undefined,undefined,undefined]);
  assert.deepEqual(view.members.map(m=>m.rating),[1000,962,1028]);
});

test('each newcomer enters only within the upper 75-point reach; high-end normal tables keep variety',()=>{
  function candidates(rating) {
    const random=seeded(99287), ids=new Set();
    for(let i=0;i<512;i++) for(const c of selectCpuRoster(rating,4,random)) ids.add(c.id);
    return ids;
  }
  assert.equal(candidates(1324).has('fishman-veteran'),false);
  assert.equal(candidates(1325).has('fishman-veteran'),true);
  assert.equal(candidates(1399).has('skeleton-zombie'),false);
  assert.equal(candidates(1400).has('skeleton-zombie'),true);
  assert.deepEqual(candidates(1600),new Set(['hammerhead-commodore','admiral','fishman-veteran','skeleton-zombie']));
});

test('roster-backed saved seats expose the new official name without modifying stored identities', () => {
  const oldName='シュモクザメの船団長';
  const room={code:'456789',owner:'viewer',seats:3,status:'waiting',turnAt:1234567,members:[
    {id:'viewer',name:oldName,rating:1000},
    {id:null,name:oldName,rating:1280,cpuRosterId:'hammerhead-commodore'},
    {id:null,name:'ミナ',rating:1028}
  ]};
  const view=viewRoom(room,'viewer',0);
  assert.deepEqual(view.members.map(m=>m.name),[oldName,'サメ船団長','ミナ']);
  assert.equal(view.members[1].cpuRosterId,'hammerhead-commodore');
  assert.equal(view.members[1].rating,1280);
  assert.equal(room.members[1].name,oldName);
});
