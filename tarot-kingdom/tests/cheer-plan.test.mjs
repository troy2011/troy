import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleCheers } from '../public/js/kingdomTable/cheerPlan.js';
const play=(kind='role',by=0)=>({type:'play',kind,by,role:{}});
test('role cheers follow authoritative history across batches, call override and real clears',()=>{
    const events=[play(),{type:'reset'},play(),play(),{type:'pass'},play(),{type:'clear'},play('call'),play(),play()];
    assert.deepEqual([...roleCheers(events).values()],['d','d','r','r','a','d','r']);
    assert.deepEqual([...roleCheers(events,{from:3}).values()],['r','r','a','d','r']);
    assert.deepEqual([...roleCheers(events,{silent:events.at(-1)}).values()],['d','d','r','r','a','d']);
    assert.deepEqual([...roleCheers(events,{from:events.length}).values()],[]);
});

test('a real role is classified by the viewer; opposite call remains disappointment',()=>{
    const e=[play('role',1),play('call',1),play('role',0),{type:'clear'},play('role',0)];
    assert.deepEqual([...roleCheers(e,{viewer:0}).values()],['e','e','r','d']);
    assert.deepEqual([...roleCheers(e,{viewer:1}).values()],['d','a','e','e']);
});

test('third answer is R locally, E from a spectator, and Call keeps A',()=>{
 const e=[play('role',1),play('role',2),play(),play('call'),play('role',1)];
 assert.deepEqual([...roleCheers(e).values()],['e','r','a','e']);
 assert.deepEqual([...roleCheers(e,{viewer:1,from:2}).values()],['e','r']);
});

test('same opponent reply is silent as spectator, but E for the previous player',()=>{
 const first=play('role',1),reply=play('role',2),next=play('role',2), own=play('role',0), fresh=play('role',3);
 const events=[first,{type:'pass',by:3},{type:'reset'},reply,next,own,{type:'clear'},fresh];
 assert.equal(roleCheers(events,{viewer:0}).get(reply),undefined);
 assert.equal(roleCheers(events,{viewer:1}).get(reply),'e');
 assert.equal(roleCheers(events,{viewer:3,from:3}).get(reply),undefined);
 assert.equal(roleCheers(events,{viewer:0}).get(next),'e');
 assert.equal(roleCheers(events,{viewer:0}).get(own),'r');
 assert.equal(roleCheers(events,{viewer:0}).get(fresh),'e');
 assert.equal(roleCheers([first,{type:'play',kind:'normal',by:3},play('call',2)]).size,2);
});
