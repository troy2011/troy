import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createJackpotPresentation} from '../public/js/kingdomTable/raidJackpotPresentation.js';
const view=(details={})=>({competitive:true,...details});
const active=points=>view({jackpot:{state:'active',points}});
const result=view({jackpotResult:{round:4,winner:2,points:145}});
test('real fourth deal entry and pot increments; a settled award supersedes the last pot',()=>{
    const jp=createJackpotPresentation();
    assert.deepEqual(jp('a',view(),3),{mode:'none'});
    assert.deepEqual(jp('a',active(0),4),{mode:'active',entered:true,points:0,added:0});
    assert.deepEqual(jp('a',active(25),4),{mode:'active',entered:false,points:25,added:25});
    assert.equal(jp('a',active(25),4).added,0);
    assert.deepEqual(jp('a',result,4),{mode:'settled',key:'a:4',payout:result.jackpotResult,celebrate:true});
    assert.equal(jp('a',result,4).celebrate,false);
    assert.equal(jp('a',active(25),4).mode,'none');
});
test('missed result snapshot and reconnect display the settled amount without duplicate payoff',()=>{
    const jp=createJackpotPresentation();
    assert.equal(jp('a',active(125),4).entered,false);
    assert.equal(jp('a',result,5).celebrate,true);
    assert.equal(jp('a',result,5).celebrate,false);
    const reconnect=createJackpotPresentation();
    assert.equal(reconnect('a',result,5).celebrate,false);
    assert.equal(reconnect('a',result,5).payout.winner,2);
    assert.equal(reconnect('b',view({jackpot:{state:'missed'}}),4).mode,'none');
    assert.equal(jp('c',view({jackpot:{state:'won',points:124}}),4).mode,'none');
});
