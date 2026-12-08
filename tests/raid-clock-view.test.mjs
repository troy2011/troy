import {test} from 'node:test';
import assert from 'node:assert/strict';
import {anchorRaidClock,raidClockDisplay} from '../public/js/kingdomTable/raidClockView.js';

test('ship clock resumes after a shared server animation window without resetting its pool',()=>{
    const a=anchorRaidClock({totalMs:240000,remainingMs:180000,serverNowMs:20000,resumeAtMs:20700,running:false},1000);
    assert.equal(raidClockDisplay(a,1650).digits,'3:00');
    assert.equal(raidClockDisplay(a,1650).paused,true);
    assert.equal(raidClockDisplay(a,2700).digits,'2:59');
    assert.equal(raidClockDisplay(a,2700).paused,false);
});
test('ship clock drives distance continuously, not by round; CPU pause holds steady',()=>{
    const a=anchorRaidClock({totalMs:240000,remainingMs:24000,running:true},1000);
    assert.ok(raidClockDisplay(a,1900).approach>raidClockDisplay(a,1000).approach);
    assert.equal(raidClockDisplay(a,90000).leftMs,0);
    assert.equal(raidClockDisplay(a,90000).stage,5);
    const b=anchorRaidClock({totalMs:240000,remainingMs:23900,running:false},1000);
    assert.equal(raidClockDisplay(b,29000).leftMs,23900);
});

test('distance maps to the shared pool and the extra approach does not reach zero early',()=>{
    const a=anchorRaidClock({totalMs:240000,remainingMs:240000,running:true},5000);
    assert.equal(raidClockDisplay(a,5000).distanceM,480);
    assert.equal(raidClockDisplay(a,65000).distanceM,360);
    assert.equal(raidClockDisplay(a,65000,'approaching').distanceM,280);
    assert.equal(raidClockDisplay(a,65000,'held').distanceM,320);
    assert.equal(raidClockDisplay(a,244999,'approaching').distanceM,1);
    assert.equal(raidClockDisplay(a,245000,'approaching').distanceM,0);
});

test('only an earned hold or JP closes the eyes, and grace is not a hold',()=>{
    const base={totalMs:300000,remainingMs:90000,serverNowMs:20000,running:false};
    const grace=anchorRaidClock({...base,resumeAtMs:20700},1000);
    assert.equal(raidClockDisplay(grace,1300).stopped,false);
    const idle=anchorRaidClock(base,1000);
    assert.equal(raidClockDisplay(idle,5000).stopped,false);
    const hold=anchorRaidClock({...base,resumeAtMs:29600,distanceHoldMs:5000},1000);
    assert.equal(raidClockDisplay(hold,5599).stopped,false);
    assert.equal(raidClockDisplay(hold,5600).stopped,true);
    assert.equal(raidClockDisplay(hold,10599).stopped,true);
    assert.equal(raidClockDisplay(hold,10600).stopped,false);
    const jackpot=anchorRaidClock({...base,jpPaused:true},1000);
    assert.equal(raidClockDisplay(jackpot,20000).stopped,true);
    const ended=anchorRaidClock({...base,remainingMs:0},1000);
    assert.equal(raidClockDisplay(ended,1000).stopped,false);
});
