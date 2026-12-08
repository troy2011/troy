import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetCannonFiles, fleetCannonPlan, barrageFlashesMs} from '../public/js/kingdomTable/shipCannonPlan.js';
import {shipStock} from '../public/js/kingdomTable/roleShip.js';
import {shipSizeFactor} from '../public/js/kingdomTable/shipScale.js';

test('larger ships have louder shots for the same role weight and pitch character changes by hull',()=>{
    const ships=shipStock().map(({id})=>id).sort((a,b)=>shipSizeFactor(a)-shipSizeFactor(b));
    const loudness=ships.map(shipId=>fleetCannonPlan({shipId,weight:'medium'}).volume);
    assert.ok(loudness.every((v,i)=>i===0||v>=loudness[i-1]));
    assert.ok(loudness.at(-1)/loudness[0]>1.6);
    const takes=['nameless','ranger','vasa','constitution'].map(shipId=>fleetCannonPlan({shipId,weight:'small'}));
    assert.equal(new Set(takes.map(({cue})=>cue)).size,4);
    for(const take of takes)assert.ok(fleetCannonFiles[take.cue]);
});
test('the role still distinguishes a light shot from a grand shot; the optional finale ends before the voyage',()=>{
    const light=fleetCannonPlan({shipId:'vasa',weight:'small'});
    const strong=fleetCannonPlan({shipId:'vasa',weight:'grand',finale:'chain',remainingMs:930});
    assert.ok(light.volume<strong.volume);
    assert.equal(light.cue,strong.cue);
    assert.equal(light.finale,undefined);
    assert.equal(strong.finale.cue,'ship-cannon-chain');
    assert.ok(strong.finale.delay+strong.finale.tail<.93);
    assert.equal(fleetCannonPlan({shipId:'vasa',weight:'grand',finale:'impact',remainingMs:200}).finale,undefined);
});

test('payout barrage also gets deeper and louder on a larger ship',()=>{
    const small=fleetCannonPlan({shipId:'nameless',weight:'grand',burstMs:940});
    const large=fleetCannonPlan({shipId:'constitution',weight:'grand',burstMs:940});
    assert.equal(small.cue,'ship-cannon-chain');
    assert.equal(large.cue,'ship-cannon-chain');
    assert.ok(small.rate>large.rate);
    assert.ok(small.volume<large.volume);
    for(const shipId of ['nameless','constitution']){
      const trim=fleetCannonPlan({shipId,weight:'grand',burstMs:638});
      assert.equal(trim.tail*trim.rate,.638);
      assert.equal(trim.release,.045);
    }
});

test('barrage light follows only audible impact onsets at the hull playback rate',()=>{
    for(const [cut,count] of [[443,4],[542,5],[638,6],[750,7],[940,8]]){
        for(const shipId of ['nameless','constitution']){
          const shot={shipId,weight:'grand',burstMs:cut};
          const flashes=barrageFlashesMs(shot);
          const {rate}=fleetCannonPlan(shot);
          assert.equal(flashes.length,count);
          assert.equal(flashes[0],0);
          assert.ok(flashes.every(ms=>ms*rate<cut));
          if(count>1)assert.equal(flashes[1],90/rate);
        }
    }
    assert.deepEqual(barrageFlashesMs({shipId:'constitution',weight:'grand'}),[]);
});
