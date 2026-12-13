import test from 'node:test';
import assert from 'node:assert/strict';
import {humanDockWinner,DOCK_CONTACT_MS,DOCK_TOTAL_MS} from '../public/js/kingdomTable/finalDock.js';
test('dock only a sole human match winner, even for an opponent viewer',()=>{
    const order=[{seat:1,chips:1200},{seat:0,chips:1040},{seat:2,chips:760}];
    const humans=[{cpu:false},{cpu:false},{cpu:true}];
    assert.equal(humanDockWinner(order,humans,0),1);
    assert.equal(humanDockWinner(order,[{cpu:false},{cpu:true},{cpu:true}],0),null);
    assert.equal(humanDockWinner(order,undefined,0),null);
    assert.equal(humanDockWinner(order,humans,0,true),null);
    assert.equal(humanDockWinner([{seat:1,chips:1200},{seat:0,chips:1200}],humans,0),null);
    assert.equal(humanDockWinner([],humans,0),null);
    assert.equal(humanDockWinner([order[1],order[2]],undefined,0),0);
    assert.ok(DOCK_TOTAL_MS-DOCK_CONTACT_MS>=1400);
});
