import test from 'node:test';
import assert from 'node:assert/strict';
import {krakenDefeated, KRAKEN_ARMS, KRAKEN_ART, krakenArmForSeat} from '../public/js/kingdomTable/krakenEncounter.js';
import {getAvatar} from '../public/js/kingdomTable/avatarArt.js';

test('the entire Kraken is defeated only by a single first-place player after a legendary match',()=>{
 const match={kraken:true,over:true,chips:[1400,700,900]};
 assert(krakenDefeated(match));
 assert(krakenDefeated({...match,chips:[1370,860,870,900]}));
 for(const m of [{...match,over:false},{...match,kraken:false},{...match,chips:[1400,1400,200]},{...match,chips:[1100,1400,500]},null])
    assert.equal(krakenDefeated(m),false);
});
test('the historical tentacles are encounter-only, with a foreground grip',()=>{
 assert.match(KRAKEN_ART,/16-kraken-three-arms/);
 assert.match(getAvatar(16).portrait,/shipwreck-captain/);
 assert.equal(new Set(Object.values(KRAKEN_ARMS).map(a=>a.portrait)).size,3);
 for(const arm of Object.values(KRAKEN_ARMS)) assert(arm.gripMask.length>10);
 assert.equal(KRAKEN_ARMS.main.angle,0);
 for(const arm of [KRAKEN_ARMS.left,KRAKEN_ARMS.right]) assert(arm.angle>=170&&arm.angle<=190);
 assert.deepEqual([1,2].map(i=>krakenArmForSeat(i,3)),['right','left']);
 assert.deepEqual([1,2,3].map(i=>krakenArmForSeat(i,4)),['right','main','left']);
});
