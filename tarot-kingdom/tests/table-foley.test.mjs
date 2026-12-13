import test from 'node:test';
import assert from 'node:assert/strict';
import {releasedSuitLocks,specialRoleFoley} from '../public/js/kingdomTable/tableFoley.js';

const lock={type:'lock',suit:'cup'}, clear={type:'clear'}, reset={type:'reset'}, call={type:'play',kind:'call',by:0};
test('only a present lock can release, and old releases never replay',()=>{
    assert.deepEqual([...releasedSuitLocks([clear,lock,clear,reset],0)],[clear]);
    assert.deepEqual([...releasedSuitLocks([lock,clear,lock,reset],2)],[reset]);
    assert.deepEqual([...releasedSuitLocks([lock,clear],2)],[]);
    assert.deepEqual([...releasedSuitLocks([lock,{type:'deal'},clear],0)],[]);
});
test('an ordinary call releases a lock once; a finishing call skips the reset',()=>{
    assert.deepEqual([...releasedSuitLocks([lock,call,clear],1)],[call]);
    const finish=[{type:'han',by:0},{type:'broadsideHan',by:0},{type:'fiveCardFinishHan',by:0},{type:'win',by:0}];
    assert.deepEqual([...releasedSuitLocks([lock,call,...finish],0)],[]);
});
test('only the specified special titles have the new role foley',()=>{
    assert.equal(specialRoleFoley({type:'fiveCardFinishHan'}),'full-sail');
    for(const parity of ['odd','even']) assert.equal(specialRoleFoley({type:'win',openingWin:parity}),'piece-of-eight');
    assert.equal(specialRoleFoley({type:'win'}),null);
    assert.equal(specialRoleFoley({type:'broadsideHan',add:3}),'broadside');
    assert.equal(specialRoleFoley({type:'broadsideHan',add:6}),'double-broadside');
    assert.equal(specialRoleFoley({type:'broadsideHan'}),null);
});
