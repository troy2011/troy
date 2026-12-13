
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finishPracticeLastDealer} from '../public/tabletop-v65/js/kingdomTable/localTable.js';

test('practice ends only when the final dealer goes out and has the sole lead',()=>{
    for(const [roundIndex,chips,repeat,winner,alreadyOver,shouldEnd] of [
        [2,[350,320,330],true,0,false,true],
        [2,[350,350,300],true,0,false,false],
        [2,[320,350,330],true,0,false,false],
        [1,[350,320,330],true,0,false,false],
        [2,[350,320,330],false,0,false,false],
        [2,[350,320,330],false,null,false,false],
        [2,[350,320,0],true,0,true,false],
    ]){
        const match={rounds:3,roundIndex,chips,repeats:2,over:alreadyOver};
        const result={repeat,winner};
        finishPracticeLastDealer(match,result);
        finishPracticeLastDealer(match,result);
        assert.equal(match.over,alreadyOver||shouldEnd);
        assert.equal(match.repeats,shouldEnd?1:2);
        assert.equal(result.repeat,shouldEnd?false:repeat);
        assert.equal(Boolean(result.lastDealerTopOut),shouldEnd);
    }
});
