import {test} from 'node:test';
import assert from 'node:assert/strict';
import {doubloonSalvo,roleClearPayouts} from '../public/js/kingdomTable/clearSalvo.js';

test('one to five use exact shots; long payouts grow the barrage or its lead-in', ()=>{
    for(let pay=1;pay<=5;pay++){
        const {shots}=doubloonSalvo(pay);
        assert.equal(shots.length,pay);
        assert.ok(shots.every(shot=>!shot[3]));
    }
    assert.deepEqual(doubloonSalvo(2).shots.map(shot=>shot[1]),['small','large']);
    for(let pay=6;pay<=16;pay++){
        const {shots}=doubloonSalvo(pay);
        assert.equal(shots.length,3+Math.min(3,Math.max(0,pay-10)));
        assert.deepEqual(shots.filter(shot=>shot[3]),[shots.at(-1)]);
        assert.equal(shots.at(-1)[3],[443,542,638,750,940][Math.min(10,pay)-6]);
        assert.ok(shots.at(-1)[0]+1055<3250);
    }
});

test('clear uses the actual Call payout plus the same-clear Broadside, not unrelated gains or a losing play', ()=>{
    const play={type:'play',by:0,kind:'role',role:{rank:1}};
    const payout={type:'han',by:2,call:true,role:{rank:3,callWaits:2},add:1};
    const bonus={type:'broadsideHan',by:2,add:3};
    const clear={type:'clear',by:2};
    const result=roleClearPayouts([play,{type:'tripletHan',by:2,add:1},payout,bonus,clear]);
    assert.deepEqual([...result],[[clear,{by:2,role:payout.role,amount:4,bonus}]]);
    assert.equal(roleClearPayouts([payout,clear]).get(clear).amount,1);
    assert.equal(roleClearPayouts([play,clear]).size,0);
    assert.equal(roleClearPayouts([play,payout,{type:'fiveCardFinishHan',by:2,add:1},{type:'win',by:2}]).size,0);
    assert.equal(roleClearPayouts([payout,clear,{type:'clear',by:2}]).size,1);
});
