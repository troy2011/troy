import {test} from 'node:test';
import assert from 'node:assert/strict';
import {raidImpactBeats,raidHitPose,raidStrikeProfile,raidFlightMs} from '../public/js/kingdomTable/raidImpact.js';
import {barrageFlashesMs} from '../public/js/kingdomTable/shipCannonPlan.js';

test('raid smoke follows each known in-game light beat, with travel time',()=>{
    assert.deepEqual(raidImpactBeats({shipId:'nameless',weight:'small',index:0}),[90]);
    const shot={shipId:'ranger',weight:'grand',index:2,burstMs:750};
    const hits=raidImpactBeats(shot);
    assert.ok(hits.length>3);
    assert.deepEqual(hits,barrageFlashesMs(shot).map(t=>t+90));
});

test('one displayed sea distance, not party size, determines flight time for all guns',()=>{
    assert.deepEqual([0,120,240,360,480].map(raidFlightMs),[90,185,280,375,470]);
    assert.deepEqual([undefined,NaN,Infinity,-1,900].map(raidFlightMs),[90,90,90,90,470]);
    const heavy={shipId:'constitution',weight:'grand',index:2,burstMs:750};
    const launch=barrageFlashesMs(heavy);
    for(const distance of [12,192,240,288,384,480]){
        const transit=raidFlightMs(distance);
        assert.deepEqual(raidImpactBeats(heavy,distance),launch.map(t=>t+transit));
        assert.deepEqual(raidImpactBeats({shipId:'nameless',weight:'small',index:0},distance),[transit]);
    }
});

test('shot charge and the same hull size used by the cannon audio set the reaction, not credited HP',()=>{
    const profile=(shipId,weight,pulse=0)=>raidStrikeProfile({shipId,weight},pulse);
    const light=profile('nameless','small'), medium=profile('ranger','medium'), heavy=profile('constitution','large');
    for(const key of ['amplitude','duration','smoke']){
        assert.ok(light[key]<profile('nameless','large')[key] && light[key]<profile('constitution','small')[key]);
        assert.ok(light[key]<medium[key] && medium[key]<heavy[key]);
        assert.ok(heavy[key]>profile('constitution','large',1)[key]);
    }
    assert.ok(heavy.amplitude>2*light.amplitude);
});
test('each hit briefly shakes the camera; volleys stay bounded and settle',()=>{
    const hit={at:0,side:-1,...raidStrikeProfile({shipId:'constitution',weight:'grand'})};
    assert.deepEqual(raidHitPose([hit],0),{x:0,y:0});
    const first=raidHitPose([hit],hit.duration*.13).x, second=raidHitPose([hit],hit.duration*.42).x;
    assert.ok(first < -4 && second > 1 && second < -first);
    const rapid=Array.from({length:8},(_,i)=>({...hit,at:i*90,side:i%2?1:-1}));
    for(let t=0;t<1400;t+=6){
        const {x,y}=raidHitPose(rapid,t);
        assert.ok(Math.abs(x)<=7&&Math.abs(y)<=3);
    }
    assert.deepEqual(raidHitPose(rapid,1500),{x:0,y:0});
});

test('a later raid voyage lowers its ship without passing the sea or field-card edge',async()=>{
    const {raidShipLaneOffset}=await import('../public/js/kingdomTable/roleShip.js');
    const space={height:210,bottom:380,seaBottom:490};
    assert.deepEqual([1,2,3,4,5].map(round=>raidShipLaneOffset(round,space)),[-8,-4,0,6,12]);
    assert.equal(raidShipLaneOffset(5,{height:100,bottom:380,seaBottom:490}),7);
    assert.equal(raidShipLaneOffset(5,{height:210,bottom:417,seaBottom:409}),5);
    assert.equal(raidShipLaneOffset(5,{height:210,bottom:430,seaBottom:407}),0);
});
