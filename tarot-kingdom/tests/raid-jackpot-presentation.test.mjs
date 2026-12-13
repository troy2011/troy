import assert from 'node:assert/strict';
import {test} from 'node:test';
import {jackpotTransition} from '../public/js/kingdomTable/raidJackpotPresentation.js';
import {musicTrack} from '../public/js/kingdomTable/bgm.js';
const f=(number,state,info={})=>({code:'room-a',number,freshDeal:true,raid:{competitive:true,jackpot:state?{state,points:info.points??0}:undefined,...info}});
test('intro plays on a fresh fourth round from a live third round, not when joining or polling',()=>{
    const third=jackpotTransition(null,f(3));
    assert.equal(jackpotTransition(third,f(4,'active')).open,true);
    const joined=jackpotTransition(null,f(4,'active'));
    assert.equal(joined.open,false);
    assert.equal(jackpotTransition(joined,f(4,'active')).open,false);
    assert.equal(jackpotTransition(third,{...f(4,'active'),freshDeal:false}).open,false);
    assert.equal(jackpotTransition(third,{...f(4,'active'),code:'room-b'}).open,false);
});
test('live pot increments only from the authoritative ledger and a new result names the rotated winner',()=>{
    const live=jackpotTransition(null,f(4,'active',{points:45}));
    const n=jackpotTransition(live,{...f(4,'active',{points:50}),near:true});
    assert.equal(n.delta,5);assert.equal(n.near,true);
    const win=f(4,'won',{roundAward:{winner:2,bonus:55,normal:20}});
    const ended=jackpotTransition(n,win);
    assert.equal(ended.claim,true);assert.equal(ended.winner,2);assert.equal(ended.total,55);
    assert.equal(jackpotTransition(ended,win).claim,false);assert.equal(jackpotTransition(null,win).claim,false);
});
test('no win for misses or expired voyages; soundtrack loops only as configured',()=>{
    const live=jackpotTransition(null,f(4,'active'));
    assert.equal(jackpotTransition(live,f(4,'missed')).claim,false);
    for(const guard of ['departed','clockExpired','outcome'])assert.equal(jackpotTransition(live,f(4,'active',{[guard]:true})),null);
    assert.deepEqual(musicTrack({loopStart:0,loopEnd:22.56},'jackpot',22.56),{loop:true,start:0,end:22.56,gap:0});
});

test('a fifth-deal jackpot opens once and settles the correct player after an earlier repeat',()=>{
 const fourth=jackpotTransition(null,f(4));
 const live=f(5,'active',{jackpot:{state:'active',points:0,round:5}});
 const started=jackpotTransition(fourth,live);
 assert.equal(started.active,true);assert.equal(started.open,true);
 assert.equal(jackpotTransition(null,live).open,false);
 assert.equal(jackpotTransition(started,live).open,false);
 const win=f(5,'won',{jackpot:{state:'won',points:0,round:5},roundAward:{bonus:15,winner:0}});
 assert.equal(jackpotTransition(started,win).claim,true);
 assert.equal(jackpotTransition(null,win).claim,false);
 assert.equal(jackpotTransition(fourth,{...live,number:4}).active,false);
});
