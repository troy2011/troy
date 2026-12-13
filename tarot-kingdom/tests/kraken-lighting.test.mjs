import test from 'node:test';
import assert from 'node:assert/strict';
import {createKrakenLighting,isKrakenMove} from '../public/js/kingdomTable/krakenLighting.js';
test('only committed voluntary moves by a tentacle can rattle the lantern',()=>{
    for (const type of ['play','draw','pass','exchange','give','trash','retrieve']) {
        assert.equal(isKrakenMove({type,by:2}),true);
        assert.equal(isKrakenMove({type,by:0}),false);
    }
    for (const type of ['deal','start','clear','han','win','skip','cede']) assert.equal(isKrakenMove({type,by:2}),false);
    assert.equal(isKrakenMove({type:'pass',by:2,auto:true}),false);
    assert.equal(isKrakenMove({type:'play'}),false);
});
test('rolls once per eligible move, controls local dips and clears on exit',()=>{
    let clock=0, timeout, rolls=0;
    const trace=[], outcomes=[.8,.17,.16,.15];
    const lighting=createKrakenLighting({
        setFlicker:on=>trace.push(on), now:()=>clock, random:()=>{rolls++;return outcomes.shift();},
        schedule:(fn,ms)=>{assert.equal(ms,790);timeout=fn;return 1;},cancel:()=>{timeout=null;},
    });
    assert.equal(lighting.move(),false);
    assert.equal(lighting.move(),true);
    assert.deepEqual(trace,[true]);
    clock=790;timeout();
    clock=3599;assert.equal(lighting.move(),false);assert.equal(rolls,2);
    clock=3600;assert.equal(lighting.move(),true);
    lighting.reset(); assert.equal(timeout,null);assert.equal(trace.at(-1),false);
    assert.equal(lighting.move(),true);
});
