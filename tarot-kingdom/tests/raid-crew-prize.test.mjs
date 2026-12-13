import assert from 'node:assert/strict';
import {test} from 'node:test';
import {competitionReward,settleCrewPrize} from '../server/raid-competition.mjs';

function sortie(n,gross,code='000000'){
  return {code,members:Array.from({length:4},(_,i)=>({id:i<n?'s'+i:null})),match:{round:{dealer:0}},
    raid:{sharedPrize:true,oil:[100,100,100,100],competition:{normal:[gross,0,0,0],bonus:[0,0,0,0]}}};
}
test('one to four finishers preserve the scaled purse and smaller crews cannot raise the per-seat maximum',()=>{
  for(let gross=0;gross<=600;gross++){
    let max=0;
    for(let n=1;n<=4;n++){
      const room=sortie(n,gross);settleCrewPrize(room);
      const shares=room.raid.competition.normalShares;
      assert.equal(shares.reduce((a,b)=>a+b),Math.floor(gross*n/4));
      assert.ok(Math.max(...shares)>=max);max=Math.max(...shares);
      assert.ok(shares.slice(0,n).every(x=>x>=Math.floor(gross/4)));
      assert.ok(shares.slice(n).every(x=>x===0));
      if(gross===120)assert.ok(shares.slice(0,n).every(x=>x===30));
    }
  }
});
test('remainder rotates, oil-out sailors forfeit their bank, JP is personal, receipts are frozen',()=>{
  const recipients=[];
  for(let i=0;i<4;i++){
    const room=sortie(4,121);
    room.match.round.dealer=i;
    settleCrewPrize(room);recipients.push(room.raid.competition.normalShares.indexOf(31));
  }
  assert.deepEqual(recipients,[0,1,2,3]);
  const room=sortie(4,120),c=room.raid.competition;
  room.raid.oil[1]=0;c.normal[1]=100;c.bonus[2]=50;
  settleCrewPrize(room);
  assert.deepEqual([0,1,2,3].map(i=>competitionReward(room,i).total),[30,0,80,30]);
  c.normal[0]=0;settleCrewPrize(room);assert.deepEqual(c.normalShares,[30,0,30,30]);
  const old=sortie(3,120);delete old.raid.sharedPrize;
  settleCrewPrize(old);assert.equal(competitionReward(old,0).normal,120);
});
