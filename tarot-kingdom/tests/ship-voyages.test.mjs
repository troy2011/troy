import test from 'node:test';
import assert from 'node:assert/strict';
import {roleShipKeyframes,roleShipRecoil,shipSalvo,shipVoyageMs,shipFinale,roleShipHullClearance} from '../public/js/kingdomTable/roleShip.js';

function point(rank,at,height=220){
    const row=roleShipKeyframes(rank,undefined,height,1).reduce((a,b)=>Math.abs(b.offset-at)<Math.abs(a.offset-at)?b:a);
    const [,x,y,pitch,scale]=row.transform.match(/translate\(([\d.-]+)%, ([\d.-]+)px\) rotate\(([\d.-]+)deg\) scale\(([\d.-]+)\)/);
    return {x:+x,y:+y,pitch:+pitch,scale:+scale};
}
test('all eight voyages have ordered keyframes, end faded, and never shrink the hull',()=>{
    for(let rank=1;rank<=8;rank++){
        const frames=roleShipKeyframes(rank,undefined,220,1);
        assert.equal(frames[0].offset,0);
        assert.equal(frames.at(-1).offset,1);
        assert.equal(frames.at(-1).opacity,0);
        assert.ok(frames.every((f,i)=>i===0||f.offset>frames[i-1].offset));
        assert.ok(frames.every(f=>!f.transform.includes('NaN') && f.opacity>=0 && f.opacity<=1));
        let x=-Infinity,scale=0;
        for(const {offset} of frames){const p=point(rank,offset);assert.ok(p.x>=x&&p.scale>=scale);x=p.x;scale=p.scale;}
        assert.equal(point(rank,1).scale,1);
    }
});
test('straight waits for the breeze; flush keeps the gentle sway at fixed size',()=>{
    assert.ok(point(1,.42).x-point(1,0).x<15);
    assert.ok(point(1,.94).x-point(1,.60).x>38);
    assert.equal(point(1,.3).scale,1);
    assert.equal(point(2,.3).scale,1);
    assert.ok(point(2,.25).y < -4);
    assert.ok(point(2,.65).y > 4);
    assert.equal(shipSalvo(1).length,0);
    assert.equal(shipSalvo(2).length,0);
});
test('full house sinks on the big gun; four kicks four times; five keeps its momentum',()=>{
    const small=roleShipRecoil(3,undefined,'small',0),big=roleShipRecoil(3,undefined,'large',1);
    assert.equal(small.frames[1].translate,'-2.1px 2.6px');
    assert.equal(big.frames[1].translate,'-4.4px 8px');
    assert.ok(big.duration>small.duration*2);
    assert.equal(shipSalvo(3).length,2);
    assert.equal(shipSalvo(4).length,4);
    assert.equal(shipSalvo(7).length,5);
    for(let i=0;i<5;i++)assert.equal(roleShipRecoil(7,undefined,'medium',i).frames[1].translate,'-1.25px 0.5px');
    for(let i=0;i<4;i++)assert.equal(roleShipRecoil(4,undefined,'small',i).frames[1].translate,'-4.1px 0.7px');
});
test('world slows at center; straight flush crests before bolting; royal keeps the biggest pose',()=>{
    assert.ok(point(5,.63).x-point(5,.36).x<6);
    assert.ok(point(5,.36).x-point(5,0).x>40);
    assert.ok(point(6,.57).y<-12 && point(6,.57).pitch<-2.5);
    assert.ok(point(6,.94).x-point(6,.57).x>60);
    assert.ok(point(8,.18).scale<point(6,.18).scale);
    assert.equal(point(8,.70).scale,point(8,1).scale);
    assert.equal(shipSalvo(8).at(-1)[1],'grand');
});

test('upper voyages gain 800/1500ms while the lower five keep their tempo',()=>{
    assert.deepEqual(Array.from({length:8},(_,i)=>shipVoyageMs(i+1)),[1750,1750,1750,1750,1750,2550,2550,3250]);
    for(const rank of [6,7,8]){
        const end=shipSalvo(rank).at(-1)[0];
        assert.ok(shipVoyageMs(rank)-end>=600);
    }
    assert.ok(shipSalvo(6).at(-1)[0]>shipVoyageMs(6)*.57);
    assert.ok(point(8,.58).x-point(8,.38).x<6);
    assert.equal(point(8,.38).scale,1);
});
test('rank four through royal have distinct closing light only on their last shot',()=>{
    for(const rank of [4,5,6,7,8]){
        const shots=shipSalvo(rank);
        for(let i=0;i<shots.length-1;i++)assert.equal(shipFinale(rank,undefined,i),null);
        const [tint,opacity,ms]=shipFinale(rank,undefined,shots.length-1);
        assert.equal(tint,{4:'amber',5:'gold',6:'ice',7:'amber',8:'gold'}[rank]);
        assert.ok(opacity>0&&opacity<1&&shots.at(-1)[0]+ms<shipVoyageMs(rank));
    }
    assert.equal(shipFinale(4,'quad',3),null);
    assert.equal(shipFinale(3,undefined,1),null);
});


test('voyage frame reserves increasing visible water below the ship without moving the panel',()=>{
    assert.equal(roleShipHullClearance(58),14);
    assert.equal(roleShipHullClearance(140),14);
    assert.equal(roleShipHullClearance(200),20);
    assert.equal(roleShipHullClearance(238),24);
});
